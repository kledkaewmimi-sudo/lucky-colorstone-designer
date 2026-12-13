module.exports = function liffConfigHandler(request, response) {
  const uatLiffId = String(process.env.UAT_LIFF_ID || '').trim();
  const productionLiffId = String(process.env.PRODUCTION_LIFF_ID || '2010525799-qImIuhla').trim();
  const host = String(request?.headers?.host || '').toLowerCase();
  const isUatHost = host === 'uat.customize.luckycolorstone.com'
    || host.includes('lucky-colorstone-uat')
    || host.endsWith('.lucky-colorstone.vercel.app');
  const environment = (isUatHost || uatLiffId) ? 'uat' : 'production';
  const liffId = environment === 'uat' ? uatLiffId : productionLiffId;
  response.setHeader('Cache-Control', 'no-store');
  response.status(200).json({
    environment,
    liffId,
    configured: Boolean(liffId)
  });
};
