const { buildUatSupabaseAuthHeaders, normalizeUatSupabaseKey } = require('./uat-supabase-auth.js');
const { getUatLineChannelId, isValidIdTokenShape, verifyUatLineIdToken } = require('./line-id-token-verifier.js');
const { UAT_ALLOWED_ORIGIN } = require('./uat-origin-policy.js');
const crypto = require('crypto');

const BUCKET = 'customer-design-previews';
const MAX_CONFIG_BYTES = 64 * 1024;
const MAX_PREVIEW_BYTES = 480 * 1024;

function send(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.statusCode = status;
  res.end(JSON.stringify(payload));
}

function getConfig() {
  const url = String(process.env.UAT_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = normalizeUatSupabaseKey(process.env.UAT_SUPABASE_SERVICE_ROLE_KEY || '');
  return { url, key, configured: Boolean(url && key) };
}

async function supabaseFetch(path, { method = 'GET', body, headers = {} } = {}) {
  const { url, key, configured } = getConfig();
  if (!configured) throw new Error('UAT storage is not configured.');
  const response = await fetch(new URL(path, url), {
    method,
    headers: {
      ...buildUatSupabaseAuthHeaders(key),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...headers
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const raw = await response.text();
  let result = null;
  try { result = raw ? JSON.parse(raw) : null; } catch { result = null; }
  if (!response.ok) throw new Error('UAT persistence request failed: ' + response.status);
  return result;
}

function parsePreview(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:image\/(webp|png|jpeg);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mime = 'image/' + match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.length > MAX_PREVIEW_BYTES) return null;
  return { mime, extension: match[1] === 'jpeg' ? 'jpg' : match[1], buffer };
}

function validConfig(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  try { return Buffer.byteLength(JSON.stringify(value), 'utf8') <= MAX_CONFIG_BYTES; }
  catch { return false; }
}

async function saveDesign(req, res, body) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed.' });
  if (String(req.headers.origin || '') !== UAT_ALLOWED_ORIGIN) return send(res, 403, { error: 'UAT origin required.' });
  if (!body || !isValidIdTokenShape(body.idToken) || !validConfig(body.designConfig)) return send(res, 400, { error: 'Invalid design payload.' });

  const verification = await verifyUatLineIdToken(body.idToken, { clientId: getUatLineChannelId() });
  if (!verification.verified || !verification.sub) return send(res, 401, { error: 'LINE authentication required.' });

  const preview = parsePreview(body.previewDataUrl);
  if (!preview) return send(res, 400, { error: 'A valid bracelet preview is required.' });
  const lineUserId = String(verification.sub);
  const designId = crypto.randomUUID();
  const objectPath = lineUserId + '/' + designId + '.' + preview.extension;
  const { url, key, configured } = getConfig();
  if (!configured) return send(res, 503, { error: 'Design storage unavailable.' });

  try {
    const upload = await fetch(new URL('/storage/v1/object/' + BUCKET + '/' + objectPath.split('/').map(encodeURIComponent).join('/'), url), {
      method: 'POST',
      headers: {
        ...buildUatSupabaseAuthHeaders(key),
        'Content-Type': preview.mime,
        'x-upsert': 'false',
        'Cache-Control': 'private, max-age=0'
      },
      body: preview.buffer
    });
    if (!upload.ok) throw new Error('Preview upload failed.');

    const customer = {
      line_user_id: lineUserId,
      display_name: typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 100) || null : null,
      updated_at: new Date().toISOString()
    };
    if (typeof body.marketingConsent === 'boolean') {
      customer.marketing_consent = body.marketingConsent;
      customer.marketing_opt_out = !body.marketingConsent;
      customer.consent_updated_at = new Date().toISOString();
    }
    await supabaseFetch('/rest/v1/line_customers?on_conflict=line_user_id', {
      method: 'POST',
      body: customer,
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }
    });

    const rows = await supabaseFetch('/rest/v1/customer_designs', {
      method: 'POST',
      body: {
        design_id: designId,
        line_user_id: lineUserId,
        design_config: body.designConfig,
        preview_image_url: objectPath,
        estimated_price: Number.isFinite(Number(body.estimatedPrice)) && Number(body.estimatedPrice) >= 0 ? Number(body.estimatedPrice) : null
      },
      headers: { Prefer: 'return=representation' }
    });
    return send(res, 201, { success: true, designId, createdAt: Array.isArray(rows) ? rows[0]?.created_at || null : null });
  } catch (error) {
    // Never log LINE IDs, tokens, design configuration, or preview data.
    console.warn('[customer-design-recovery] save failed:', String(error?.message || 'unknown').slice(0, 160));
    return send(res, 503, { error: 'Unable to save design right now.' });
  }
}

async function markPurchased(designId, orderId) {
  const normalizedDesignId = String(designId || '').trim();
  const normalizedOrderId = String(orderId || '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(normalizedDesignId) || !normalizedOrderId || normalizedOrderId.length > 128) return false;
  try {
    const rows = await supabaseFetch('/rest/v1/customer_designs?design_id=eq.' + encodeURIComponent(normalizedDesignId) + '&purchase_status=eq.not_purchased', {
      method: 'PATCH',
      body: { order_id: normalizedOrderId, purchase_status: 'purchased' },
      headers: { Prefer: 'return=representation' }
    });
    return Array.isArray(rows) && rows.length > 0;
  } catch (error) {
    console.warn('[customer-design-recovery] purchase link failed:', String(error?.message || 'unknown').slice(0, 160));
    return false;
  }
}

async function updateConsent(req, res, body) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed.' });
  if (String(req.headers.origin || '') !== UAT_ALLOWED_ORIGIN) return send(res, 403, { error: 'UAT origin required.' });
  if (!body || !isValidIdTokenShape(body.idToken) || typeof body.marketingConsent !== 'boolean') {
    return send(res, 400, { error: 'Invalid consent request.' });
  }
  const verification = await verifyUatLineIdToken(body.idToken, { clientId: getUatLineChannelId() });
  if (!verification.verified || !verification.sub) return send(res, 401, { error: 'LINE authentication required.' });
  try {
    const now = new Date().toISOString();
    await supabaseFetch('/rest/v1/line_customers?on_conflict=line_user_id', {
      method: 'POST',
      body: {
        line_user_id: String(verification.sub),
        marketing_consent: body.marketingConsent,
        marketing_opt_out: !body.marketingConsent,
        consent_updated_at: now,
        updated_at: now
      },
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }
    });
    return send(res, 200, { success: true, marketingConsent: body.marketingConsent });
  } catch (error) {
    console.warn('[customer-design-recovery] consent update failed:', String(error?.message || 'unknown').slice(0, 160));
    return send(res, 503, { error: 'Unable to update consent right now.' });
  }
}

async function handle(req, res, pathname, body) {
  if (pathname === '/api/customer-designs/consent') {\n    await updateConsent(req, res, body);\n    return true;\n  }\n  if (pathname === '/api/customer-designs/save') {
    await saveDesign(req, res, body);
    return true;
  }
  return false;
}

module.exports = { handle, markPurchased };
