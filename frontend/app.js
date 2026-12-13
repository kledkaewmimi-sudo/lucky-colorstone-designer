import { getStep3OnboardingController } from './lumi/onboarding/step3-onboarding-smooth.js';
import { STONES, CATEGORIES, CHARM_CATALOG, CHARM_PLACEHOLDER_IMAGE, refreshCatalog, refreshCharmCatalog, refreshSpacerCatalog, refreshCatalogLayoutOrder, getLegacyCharmCatalog, getSharedSpacerCatalog, seedCatalogFromBundledFiles, CHARM_RECORDS, adaptNormalizedCharmCatalogToLegacy, getSharedSettings, addSharedOrder, getSharedOrders, getStonePriceForSize, applyCatalogLayoutOrder, withCatalogImageVersion, getComponentTypeLabel, getCatalogAvailabilityState, getCatalogSizeAvailabilityState, getCatalogSizeStockQty, normalizeStockBySize, normalizeOutOfStockDisplayMode, normalizeLandingBraceletCount, LANDING_BRACELET_COUNT_FALLBACK } from './data.js';
import { BERYL_STONE_ID, getBerylVisualImage, getSequentialStoneVisualImage, getSequentialStoneVisualImages } from './beryl-visuals.js';
import { createBerylCatalogPreview, createBerylCatalogPreviewController, createMultiImageCatalogPreview, createMultiImageCatalogPreviewController, waitForBerylCatalogPreviewReady, waitForMultiImageCatalogPreviewReady } from './beryl-catalog-preview.js';
import { clearGuestDesignSnapshot as clearStoredGuestDesignSnapshot, reconcileGuestDesignSnapshot, restoreGuestDesignSnapshot as readGuestDesignSnapshot, saveGuestDesignSnapshot as writeGuestDesignSnapshot } from './guest-design-state.js';
import { MIXED_BEAD_SIZE_MODE, getMixedPlacementSizeForStone, normalizeBraceletSizeMode, normalizeMixedPlacingSize, normalizeMixedSizeFilter, setMixedPlacingSize as withMixedPlacingSize, stoneMatchesMixedSizeFilter, stoneSupportsSize, transitionBraceletSizeMode } from './mixed-size-state.js';
import { createBraceletGeometry, getBraceletCompletionEligibility, getComponentPhysicalLengthMm, getNextComponentPlacementEligibility, getPendantAttachmentAnchorInsetPx } from './bracelet-geometry.js';
import { aggregateStoneVariants, createStoneVariantPayload } from './mixed-order-model.js';
import { getProductCardBadge } from './product-card-badges.js';
import { trimTrailingOverflowAfterFixedConversion } from './mixed-size-transition-trim.js';
import { parseCustomizationLoginIntent, resolveDeferredLineLoginFlag } from './line-redirect-restore.js';
import { createDeferredStep3AuthBoundary } from './deferred-step3-auth-boundary.js';
import { establishLineIdentityBeforeDesign, isInitialLineIdentityCallback } from './line-identity-before-design.js';
import { invokeInitialLineAuthentication } from './initial-line-auth.js';
import { createLineCallbackRestoreGuard, planLineCallbackBootstrap, runDormantV2CallbackRestore } from './line-callback-bootstrap.js';
import { activateDeferredLoginQaSessionFromFragment, getValidatedDeferredLoginQaState } from './deferred-login-qa-client.js';
import { ANALYTICS_SESSION_TIMEOUT_MS, ANALYTICS_STAGE_RANK, createAnalyticsEventProperties, isCanonicalFunnelStage, normalizeAnalyticsContinuity, resolveAnalyticsSession, shouldTrackFunnelStage } from './analytics-tracking.js';
import { captureMetaAttribution, normalizeMetaAttribution, updateMetaAttribution } from './meta-attribution.js';
import { getBrowserPurchaseStorageKey, normalizeBrowserPurchaseTracking } from './meta-browser-purchase.js';
import { captureTikTokAttribution, normalizeTikTokAttribution, updateTikTokAttribution } from './tiktok-attribution.js';
import {
  TIKTOK_PRODUCT_CONTENT_ID,
  TIKTOK_PRODUCT_CONTENT_NAME,
  TIKTOK_PRODUCT_CONTENT_TYPE,
  getTikTokCompletePaymentStorageKey,
  getTikTokInitiateCheckoutEventId,
  getTikTokPageUrl,
  initializeTikTokPixel,
  normalizeTikTokCompletePayment,
  trackTikTokEvent
} from './tiktok-browser-tracking.js';
import { resolveLiffEnvironmentConfig } from './liff-environment-config.js';
import { detectBrowserContext, buildExternalDestination, buildAndroidChromeIntent, buildInstagramExternalBrowserUrl } from './instagram-browser-transition.js';
import { createLumiCatalogSnapshot } from './lumi/contracts/catalog-snapshot.js';
import { commitLumiStep3Import, prepareLumiStep3Import } from './lumi/import/step3-import.js';
import { isLumiEnabled } from './lumi/foundation/feature-flag.js';
import { createLumiUi } from './lumi/ui/lumi-ui.js';
import { createLumiAnalytics } from './lumi/analytics/lumi-analytics.js';
import { STEP3_ALL_CATEGORY, STEP3_GOAL_CATEGORIES, stoneMatchesGoalCategory } from './lumi/knowledge/stone-goal-taxonomy.js';
import { isDiscontinuedMaterial } from './lumi/knowledge/discontinued-materials.js';

// These photo assets already include their own natural edge treatment. Drawing the
// generic SVG color stroke over them creates a visible halo in the bracelet ring.
const CLEAN_EDGE_STONE_IDS = new Set([BERYL_STONE_ID, 'sunstone', 'green_jade']);

// Clear session helper for testing/debugging
const urlParams = new URLSearchParams(window.location.search);
const IS_UAT_HOST = window.location.hostname === 'uat.customize.luckycolorstone.com'
  || window.location.hostname.includes('lucky-colorstone-uat')
  || window.location.hostname.endsWith('.lucky-colorstone.vercel.app');
if (urlParams.has('clear') || urlParams.has('logout') || urlParams.has('clearStorage')) {
  localStorage.clear();
  sessionStorage.removeItem('lucky_colorstone_landing_dismissed');
  window.location.href = window.location.pathname;
}

const LANDING_DISMISSED_KEY = 'lucky_colorstone_landing_dismissed';
const CHECKOUT_SUMMARY_STORAGE_KEY = 'lucky_colorstone_checkout_summary';
const STRIPE_ORDER_PAYLOAD_STORAGE_KEY = 'lucky_colorstone_stripe_order_payload';
const CUSTOMIZATION_STATE_STORAGE_KEY = 'lucky_colorstone_state';
const CUSTOMIZATION_LOGIN_INTENT_KEY = 'lucky_colorstone_customize_login_intent';
const LINE_OA_FRIENDSHIP_RESUME_KEY = 'lucky_colorstone_line_oa_friendship_resume';
const LINE_OA_FRIENDSHIP_RESUME_FALLBACK_KEY = 'lucky_colorstone_line_oa_friendship_resume_fallback';
const LINE_OA_FRIENDSHIP_RESUME_TTL_MS = 20 * 60 * 1000;
const LINE_OA_HANDOFF_QUERY_KEY = 'line_oa_handoff';
const WRIST_PICKER_HINT_DISMISSED_KEY = 'lucky_colorstone_wrist_picker_hint_dismissed';
const STEP3_CATEGORY_HINT_SEEN_KEY = 'lucky_step3_category_hint_seen';
const STEP3_INFO_HINT_SEEN_KEY = 'lucky_step3_info_hint_seen';
const ANALYTICS_SESSION_ID_KEY = 'lucky_analytics_session_id';
const ANALYTICS_VISITOR_ID_KEY = 'lucky_colorstone_visitor_id';
const ANALYTICS_SOURCE_KEY = 'lucky_analytics_first_source';
const ANALYTICS_LATEST_SOURCE_KEY = 'lucky_analytics_latest_source';
const META_ATTRIBUTION_STORAGE_KEY = 'lucky_meta_attribution_v1';
const TIKTOK_ATTRIBUTION_STORAGE_KEY = 'lucky_tiktok_attribution_v1';
const ANALYTICS_STARTED_AT_KEY = 'lucky_analytics_started_at';
const ANALYTICS_LAST_SEEN_AT_KEY = 'lucky_analytics_last_seen_at';
const ANALYTICS_CURRENT_STAGE_KEY = 'lucky_analytics_current_stage';
const ANALYTICS_FUNNEL_STAGE_KEYS_KEY = 'lucky_analytics_funnel_v2_stage_keys';
const FORCE_STEP3_CATEGORY_HINT = urlParams.has('showStep3Hint1') || urlParams.get('showStep3Hint') === '1';
const FORCE_STEP3_INFO_HINT = urlParams.has('showStep3InfoHint') || urlParams.get('showStep3InfoHint') === '1';
// Production keeps the approved UAT customer runtime while retaining production
// integration identities and live transaction/analytics behavior.
const APP_ENV = IS_UAT_HOST ? 'uat' : 'production';
const IS_UAT_MODE = APP_ENV === 'uat';
// Every UAT-only diagnostic below evaluates to false in production, so the UAT debug
// panels can never activate on the live site. They are kept so the shared customer
// runtime stays a single code path between the two deployments.
const LINE_DEBUG_ENABLED = IS_UAT_MODE && urlParams.get('line_debug') === '1';
const DELETE_DEBUG_ENABLED = IS_UAT_MODE && urlParams.get('delete_debug') === '1';
const SLOT_DEBUG_ENABLED = IS_UAT_MODE && urlParams.get('slot_debug') === '1';
const SLOT_FORENSICS_ENABLED = IS_UAT_MODE && urlParams.get('slot_forensics') === '1';
const FORCE_SLOT_FORENSICS_CLIPBOARD_FAILURE = SLOT_FORENSICS_ENABLED && urlParams.get('force_clipboard_fail') === '1';
const STEP2_DEBUG_ENABLED = IS_UAT_MODE && urlParams.get('step2_debug') === '1';
const slotForensics = {
  actionSequence: 0,
  renderSequence: 0,
  pendingState: null,
  captures: {},
  history: [],
  exportStatus: {
    method: 'NONE',
    snapshotCount: 0,
    historyCount: 0,
    success: 'NO'
  },
  exportTrace: []
};
const step2Debug = {
  sequence: 0,
  renderSequence: 0,
  nextHandlerCalls: 0,
  clickedCard: null,
  lastTransitionResult: 'NONE',
  timings: null,
  events: []
};
const LINE_DEBUG_NO_NAVIGATION_MS = 1500;
const LINE_LOGIN_NAVIGATION_GUARD_MS = 10000;
const LINE_AUTH_STARTUP_RECOVERY_MS = 20000;
const LINE_MANUAL_RECOVERY_TEXT = 'LINE did not open in this browser. Use the page menu to open this page in Safari or Chrome, then try again.';
// The accepted UAT candidate ships without the temporary sticky debug overlay.
const STICKY_DEBUG_ENABLED = false;
let LIFF_ID = '2010525799-qImIuhla';
let liffConfigurationReason = 'LIFF_CONFIG_MISSING';
let lineIdentityFailureCode = '';
const STEP2_SUPPORT_ROTATION_MS = 3000;
// OPTIMIZATION 2026-10-09: 60s heartbeats on every open tab drove Supabase log ingestion and
// egress on the Free Plan. The keep-alive cadence is now 5 minutes and skipped while the tab is
// hidden. Funnel/stage events (which carry the real analytics meaning) are unchanged.
const ANALYTICS_HEARTBEAT_MS = 300000;
// TURN 10.2 (owner preference: remove unnecessary granular tracking): a single `item_added` /
// `category_changed` row per interaction is replaced by one `design_summary` event per editing burst.
// The dashboard's popular-item, popular-size and popular-category metrics are preserved because the
// summary carries per-item counts; the audit in reports/production/turn10/turn10-2-event-dependency-audit.md
// is the basis for the change. Legacy `item_added` / `category_changed` rows are still counted by the
// backend so historical dashboards are unaffected.
const ANALYTICS_DESIGN_FLUSH_MS = 20000;
// TURN 10.3 hardening. The quiet period alone is not enough: a customer who taps a bead every 15 s for five
// minutes would keep resetting the timer and delay the report indefinitely. The maximum wait guarantees a
// flush within one minute of the FIRST pending edit, which is also what keeps `last_seen_at` fresh for the
// dashboard's 30-minute active-session window while the customer is editing.
const ANALYTICS_DESIGN_MAX_WAIT_MS = 60000;
// One bounded retry if the transport fails, so a transient network error does not silently lose a burst.
const ANALYTICS_DESIGN_RETRY_MS = 4000;
const analyticsDesignAccumulator = {
  items: new Map(),      // key: `${itemType}:${itemId}` -> { itemType, itemId, sizeMm, count }
  categories: new Map(), // key: category label -> count
  startedAt: null,
  timer: null,
  // Idempotency key for the burst currently being accumulated. It travels with the summary so a retry, a
  // duplicate beacon delivery or a double flush cannot be counted twice by the backend.
  summaryId: null
};
function createAnalyticsSummaryId() {
  try {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  } catch { /* fall through to the manual form */ }
  return `ds-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
const LINE_CONNECT_RETRY_MESSAGE = 'ไม่สามารถเข้าสู่ระบบ LINE ได้ กรุณาลองใหม่อีกครั้ง';
const STARTUP_PERFORMANCE_DEBUG = urlParams.has('startupDebug');
const INSPIRATION_SAMPLE_IMAGES = Object.freeze([
  '/assets/sample/sp1.jpg',
  '/assets/sample/sp2.jpg',
  '/assets/sample/sp3.jpg',
  '/assets/sample/sp4.jpg'
]);
const CUSTOMER_COMPONENT_LABELS = {
  stone: getComponentTypeLabel('stone', 'th'),
  charm: getComponentTypeLabel('charm', 'th'),
  spacer: getComponentTypeLabel('spacer', 'th')
};

const APPROVED_THREADED_PENDANT_IDS = new Set([
  'phase27-gold-star-pendant',
  'phase27-gold-heart-pendant'
]);
// The Heart pendant's catalog width is a physical footprint. Its square source
// artwork needs the same visual frame width as the Star so it does not collapse
// into a tiny icon in the bracelet renderer.
const APPROVED_PENDANT_VISUAL_FRAME_WIDTH_MM = Object.freeze({
  'phase27-gold-heart-pendant': 7
});
const APPROVED_IRREGULAR_STONE_IDS = new Set([
  'phase27-freshwater-pearl'
]);
const PLANNER_BANNER_DEFAULT_MESSAGE = 'ออเดอร์จะถูกจัดส่งหลังจากวันที่...';
const PLANNER_BANNER_DEFAULTS = Object.freeze({
  enabled: false,
  message: PLANNER_BANNER_DEFAULT_MESSAGE,
  backgroundColor: '#f3e8fb',
  textColor: '#4f3260'
});
const PLANNER_BANNER_MAX_MESSAGE_LENGTH = 500;
const PLANNER_BANNER_HEX_PATTERN = /^#[0-9a-f]{6}$/i;
const PEARL_VISUAL_VARIANTS = 3;
const SPACER_TAB_CHARM_IDS = new Set([
  'phase27-gold-star-pendant',
  'phase27-gold-heart-pendant'
]);
const STOCK_UNAVAILABLE_TOAST = '\u0E2A\u0E34\u0E19\u0E04\u0E49\u0E32\u0E2B\u0E21\u0E14\u0E41\u0E25\u0E49\u0E27';
const DESIGNER_CATEGORY_RULES_BY_BEAD_SIZE = Object.freeze({
  '4': Object.freeze(['stones', 'charms', 'spacer']),
  '6': Object.freeze(['stones', 'charms', 'spacer']),
  '10': Object.freeze(['stones', 'charms', 'spacer'])
});

// ==========================================
// 1. Global Application State
// ==========================================
const State = {
  currentStep: 1,
  wristSize: 16.0,          // Default wrist size in cm
  beadSize: null,           // Explicit customer choice: '4', '6', '10', or mixed
  mixedPlacingSize: 6,      // Current catalog filter/placement size in mixed mode
  mixedSizeFilter: '6',     // Mixed-mode catalog filter only; never a physical size when 'all'
  ownerName: '',            // Personalized bracelet owner name
  lineUserId: '',           // LIFF profile user identifier
  shippingInfo: {
    recipientName: '',
    phoneNumber: '',
    addressLine: '',
    province: '',
    postalCode: ''
  },
  selectedCharmIds: [],     // Ordered charm IDs; legacy anchored charms retain their two-item limit
  approvedPendantAnchors: {}, // Approved pendant ID -> ordered per-instance anchor IDs
  selectedCharmId: null,    // Legacy primary charm alias for compatibility
  liffInitialized: false,   // Ready flag for LINE LIFF Login API
  landingDismissed: false,  // Keep landing visible until CTA is clicked
  selectedStones: [],       // Array of placed beads: { stoneId: string, size: number, uniqueId: number }
  pearlVariantCursor: 0,    // Next insertion index for the 01 -> 02 -> 03 pearl appearance cycle
  activeCategory: 'all',    // Current category filter in Step 3
  activeCatalogSection: 'stones', // Step 3 catalog type filter: stones, charms, spacer
  activeSlotIndex: null,    // Index of selected slot in Step 3 (-1 or null for append)
  uniqueCounter: 0,         // For generating unique IDs for animation keys
  newlyAddedIds: [],        // Track newly added bead unique IDs for pop animation
  orderDetailLoadError: '', // Friendly state for direct order summary links
  orderDetailSnapshot: null, // Saved order currently shown from ?orderId=
  orderDetailMode: false,
  paymentCompletedView: false,
  checkoutSummarySnapshot: null,
  braceletPreviewImage: '',
  discountEnabled: true,
  globalDiscountPercent: 20,
  showDiscountBanner: true,
  catalogBadgePresets: [],
  catalogItemBadges: {},
  plannerBanner: { ...PLANNER_BANNER_DEFAULTS },
  braceletPreviewKey: ''
};

// Keep the initialization overlay in place while a URL-based order/payment view is restored.
// The static markup defaults to Step 1, so exposing the app shell before the first Step 4 render
// would otherwise briefly show the wrong step.
let startupOrderReturnInProgress = false;
// Deferred LINE callbacks must keep the static landing/Step 1 markup hidden until the
// authenticated design restore has produced one final allowed render.
let callbackBootstrapHoldActive = false;
let deferredLoginQaActivationAttempted = false;
let deleteMutationSequence = 0;
const handledDeleteEvents = new WeakSet();
const deleteDebugEvents = [];

// Optional Step 3 3D viewer. The resolved 2D layout remains the single source of truth.
let bracelet3DEngine = null;
let bracelet3DLoadPromise = null;
let bracelet3DMode = '2d';
let bracelet3DPointer = null;
function getStep3ResolvedLayoutFor3D() {
  return createCurrentBraceletResolvedLayout();
}
async function setStep3BraceletView(mode) {
  const nextMode = mode === '3d' ? '3d' : '2d';
  const canvas = document.querySelector('#stepView3 .canvas-container');
  const viewport = document.getElementById('bracelet3DViewport');
  const svg = DOM.braceletSvg;
  const btn2d = document.getElementById('btnBraceletView2D');
  const btn3d = document.getElementById('btnBraceletView3D');
  if (!canvas || !viewport || !svg) return;
  if (nextMode === '2d') {
    bracelet3DMode = '2d';
    canvas.classList.remove('is-3d');
    viewport.hidden = true;
    svg.hidden = false;
    if (bracelet3DEngine) {
      bracelet3DEngine.dispose();
      bracelet3DEngine = null;
    }
    btn2d?.classList.add('is-active');
    btn3d?.classList.remove('is-active');
    btn2d?.setAttribute('aria-pressed', 'true');
    btn3d?.setAttribute('aria-pressed', 'false');
    return;
  }
  bracelet3DMode = '3d';
  canvas.classList.add('is-3d');
  svg.hidden = true;
  viewport.hidden = false;
  btn2d?.classList.remove('is-active');
  btn3d?.classList.add('is-active');
  btn2d?.setAttribute('aria-pressed', 'false');
  btn3d?.setAttribute('aria-pressed', 'true');
  try {
    if (!bracelet3DEngine) {
      if (!bracelet3DLoadPromise) {
        bracelet3DLoadPromise = import('./bracelet-3d-engine.js')
          .then(({ createBracelet3DEngine: createEngine }) => createEngine);
      }
      const createEngine = await bracelet3DLoadPromise;
      if (bracelet3DMode !== '3d') return;
      const initialLayout = getStep3ResolvedLayoutFor3D();
      bracelet3DEngine = await createEngine(viewport, initialLayout, { backgroundColor: 0xfaf8f4 });
      // Step 3 can change while the lazy Three.js module is downloading.
      // Re-read the canonical layout after initialization to avoid a stale first frame.
      if (bracelet3DMode === '3d' && bracelet3DEngine) {
        bracelet3DEngine.setLayout(getStep3ResolvedLayoutFor3D());
      }
    } else {
      bracelet3DEngine.setLayout(getStep3ResolvedLayoutFor3D());
    }
    if (bracelet3DMode !== '3d') {
      bracelet3DEngine?.dispose();
      bracelet3DEngine = null;
    }
  } catch (error) {
    console.error('[Step3 3D] Viewer initialization failed; restoring 2D.', error);
    bracelet3DEngine?.dispose();
    bracelet3DEngine = null;
    bracelet3DMode = '2d';
    canvas.classList.remove('is-3d');
    viewport.hidden = true;
    svg.hidden = false;
    btn2d?.classList.add('is-active');
    btn3d?.classList.remove('is-active');
    btn2d?.setAttribute('aria-pressed', 'true');
    btn3d?.setAttribute('aria-pressed', 'false');
    showToast('ไม่สามารถเปิดมุมมอง 3D ได้ กลับไปใช้ 2D แทน');
  }
}
function syncStep3Bracelet3DLayout(layout) {
  if (bracelet3DMode === '3d' && bracelet3DEngine && layout) {
    bracelet3DEngine.setLayout(layout);
  }
}
function setupStep3Bracelet3DControls() {
  document.getElementById('btnBraceletView2D')?.addEventListener('click', () => void setStep3BraceletView('2d'));
  document.getElementById('btnBraceletView3D')?.addEventListener('click', () => void setStep3BraceletView('3d'));
  document.getElementById('btnBracelet3DReset')?.addEventListener('click', () => bracelet3DEngine?.resetView());
  document.getElementById('btnBracelet3DAutoRotate')?.addEventListener('click', (event) => {
    const enabled = event.currentTarget.getAttribute('aria-pressed') !== 'true';
    event.currentTarget.setAttribute('aria-pressed', String(enabled));
    event.currentTarget.classList.toggle('is-active', enabled);
    bracelet3DEngine?.setAutoRotate(enabled);
  });
  const viewport = document.getElementById('bracelet3DViewport');
  if (!viewport) return;
  viewport.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    bracelet3DPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    viewport.setPointerCapture?.(event.pointerId);
    bracelet3DEngine?.setAutoRotate(false);
    const auto = document.getElementById('btnBracelet3DAutoRotate');
    auto?.setAttribute('aria-pressed', 'false');
    auto?.classList.remove('is-active');
  });
  viewport.addEventListener('pointermove', (event) => {
    if (!bracelet3DPointer || bracelet3DPointer.id !== event.pointerId) return;
    const dx = event.clientX - bracelet3DPointer.x;
    const dy = event.clientY - bracelet3DPointer.y;
    bracelet3DPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    bracelet3DEngine?.rotateBy(-dx * 0.009, -dy * 0.009);
  });
  const release = (event) => {
    if (bracelet3DPointer?.id === event.pointerId) bracelet3DPointer = null;
  };
  viewport.addEventListener('pointerup', release);
  viewport.addEventListener('pointercancel', release);
  window.addEventListener('pagehide', () => {
    bracelet3DEngine?.dispose();
    bracelet3DEngine = null;
  }, { once: true });
}

// ==========================================
// 2. DOM Elements Selection
// ==========================================
const DOM = {
  appContainer: document.querySelector('.app-container'),
  appContent: document.querySelector('.app-content'),
  // Stepper Elements
  stepNodes: [
    document.getElementById('stepNode1'),
    document.getElementById('stepNode2'),
    document.getElementById('stepNode3'),
    document.getElementById('stepNode4')
  ],
  stepProgressLine: document.getElementById('stepProgressLine'),
  stepIndicatorLabel: document.getElementById('stepIndicatorLabel'),
  
  // Step Views
  stepViews: [
    document.getElementById('stepView1'),
    document.getElementById('stepView2'),
    document.getElementById('stepView3'),
    document.getElementById('stepView4')
  ],
  
  // Navigation Buttons
  btnBack: document.getElementById('btnBack'),
  btnNext: document.getElementById('btnNext'),
  btnHome: document.getElementById('btnHome'),
  appFooter: document.querySelector('.app-footer'),
  headerLogo: document.getElementById('headerLogo'),
  
  // Step 1: Wrist Size
  braceletOwnerName: document.getElementById('braceletOwnerName'),
  visualWristSizeText: document.getElementById('visualWristSizeText'),
  displaySizeValue: document.getElementById('displaySizeValue'),
  
  // Step 2: Bead Size
  beadSizeCards: document.querySelectorAll('.bead-size-card'),
  estimationWristSizeText: document.getElementById('estimationWristSizeText'),
  estimationLengthText: document.getElementById('estimationLengthText'),
  estimationCapacityText: document.getElementById('estimationCapacityText'),
  charmSectionMount: document.getElementById('charmSectionMount'),
  
  // Step 3: Designer Workspace
  canvasPriceText: document.getElementById('canvasPriceText'),
  canvasBeadCountText: document.getElementById('canvasBeadCountText'),
  canvasSpaceText: document.getElementById('canvasSpaceText'),
  braceletSvg: document.getElementById('braceletSvg'),
  canvasCenterValue: document.getElementById('canvasCenterValue'),
  canvasCenterSub: document.getElementById('canvasCenterSub'),
  btnBackToSteps: document.getElementById('btnBackToSteps'),
  btnResetBracelet: document.getElementById('btnResetBracelet'),
  btnUndoBracelet: document.getElementById('btnUndoBracelet'),
  btnInspirationGallery: document.getElementById('btnInspirationGallery'),
  mixedSizeSelectorBar: document.getElementById('mixedSizeSelectorBar'),
  step3PreviewCard: document.getElementById('step3PreviewCard'),
  mixedToggleBtns: document.querySelectorAll('.mixed-toggle-btn'),
  catalogTypeFilter: document.getElementById('catalogTypeFilter'),
  catalogTypeTabs: document.querySelectorAll('.catalog-type-tab'),
  catalogFiltersContainer: document.getElementById('catalogFiltersContainer'),
  stoneCatalogGrid: document.getElementById('stoneCatalogGrid'),
  
  // Step 4: Summary & Billing
  summaryTitleText: document.getElementById('summaryTitleText'),
  summaryDateText: document.getElementById('summaryDateText'),
  specWristSize: document.getElementById('specWristSize'),
  specLength: document.getElementById('specLength'),
  specBeadSize: document.getElementById('specBeadSize'),
  specBeadsCount: document.getElementById('specBeadsCount'),
  billingItemsList: document.getElementById('billingItemsList'),
  priceSubtotal: document.getElementById('priceSubtotal'),
  priceDiscount: document.getElementById('priceDiscount'),
  priceTotal: document.getElementById('priceTotal'),
  meaningsList: document.getElementById('meaningsList'),
  shippingRecipientName: document.getElementById('shippingRecipientName'),
  shippingPhoneNumber: document.getElementById('shippingPhoneNumber'),
  shippingAddressLine: document.getElementById('shippingAddressLine'),
  shippingProvince: document.getElementById('shippingProvince'),
  shippingPostalCode: document.getElementById('shippingPostalCode'),
  shippingValidationMessage: document.getElementById('shippingValidationMessage'),
  btnPayWithStripe: document.getElementById('btnPayWithStripe'),
  
  // Modals & Popups
  stoneInfoModal: document.getElementById('stoneInfoModal'),
  modalStoneName: document.getElementById('modalStoneName'),
  modalStoneImg: document.getElementById('modalStoneImg'),
  modalStoneTitleTh: document.getElementById('modalStoneTitleTh'),
  modalStoneTitleEn: document.getElementById('modalStoneTitleEn'),
  modalStoneMeaning: document.getElementById('modalStoneMeaning'),
  modalStonePrice: document.getElementById('modalStonePrice'),
  btnModalClose: document.getElementById('btnModalClose'),
  btnModalAdd: document.getElementById('btnModalAdd'),
  btnModalFillAll: document.getElementById('btnModalFillAll'),
  confirmModal: document.getElementById('confirmModal'),
  confirmModalTitle: document.getElementById('confirmModalTitle'),
  confirmModalMessage: document.getElementById('confirmModalMessage'),
  btnConfirmClose: document.getElementById('btnConfirmClose'),
  btnConfirmCancel: document.getElementById('btnConfirmCancel'),
  btnConfirmOK: document.getElementById('btnConfirmOK'),
  inspirationGalleryModal: document.getElementById('inspirationGalleryModal'),
  inspirationGalleryGrid: document.getElementById('inspirationGalleryGrid'),
  btnInspirationGalleryClose: document.getElementById('btnInspirationGalleryClose'),
  btnInspirationGalleryBottomClose: document.getElementById('btnInspirationGalleryBottomClose'),
  toastMessage: document.getElementById('toastMessage'),
  
  // Landing Page & Loading selectors
  landingView: document.getElementById('landingView'),
  btnLandingLogin: document.getElementById('btnLandingLogin'),
  landingLoadReassurance: document.getElementById('landingLoadReassurance'),
  step1AuthStatus: document.getElementById('step1AuthStatus'),
  step1AuthStatusText: document.getElementById('step1AuthStatusText'),
  btnStep1LineConnect: document.getElementById('btnStep1LineConnect'),
  liffLoadingOverlay: document.getElementById('liffLoadingOverlay'),
  callbackBootstrapOverlay: document.getElementById('callbackBootstrapOverlay')
};

// ==========================================
// 3. Constants & Configuration
// ==========================================
const WRIST_SIZES = Array.from({ length: 13 }, (_, i) => 14.0 + i * 0.5); // 14.0, 14.5, ..., 20.0
const TOLERANCE_CM = 1.5; // Adding 1.5 cm standard padding for bracelets
const ALLOWED_BEAD_SIZES = Object.freeze(['4', '6', '10']);
const SHIPPING_FIELD_CONFIG = Object.freeze([
  { key: 'recipientName', label: 'ชื่อผู้รับ', domKey: 'shippingRecipientName' },
  { key: 'phoneNumber', label: 'เบอร์โทรศัพท์', domKey: 'shippingPhoneNumber' },
  { key: 'addressLine', label: 'ที่อยู่จัดส่ง', domKey: 'shippingAddressLine' },
  { key: 'province', label: 'จังหวัด', domKey: 'shippingProvince' },
  { key: 'postalCode', label: 'รหัสไปรษณีย์', domKey: 'shippingPostalCode' }
]);
let braceletShowcaseRenderKey = '';
let braceletShowcaseGenerationInFlight = false;
let berylCatalogPreviewController = null;
const catalogVariantPreviewControllers = [];
const braceletVariantPreviewControllers = [];
const CHARM_BOUNDS_ANALYSIS_MAX_PX = 224;
const CHARM_BOUNDS_ALPHA_THRESHOLD = 8;
const charmVisibleBoundsCache = new Map();
const charmVisibleBoundsPromiseCache = new Map();
let legacyCharmCatalogCache = [];
// null = not resolved yet. The CTA fails VISIBLE so Step 3 never shows a blank centre while
// the shared-settings request is in flight or unavailable; only an explicit false hides it.
let lumiFeatureEnabled = null;
let lumiUiController = null;
let step2ToStep3TransitionInProgress = false;
let step3ToStep4TransitionInProgress = false;
let step4AuthorizationInProgress = false;
let stripeCheckoutInProgress = false;
let braceletLayoutCache = null;
let liffLoginInProgress = false;
let landingStartInProgress = false;
let landingConnectPromptVisible = false;
let lineBootstrapFailureReason = '';
let step1AuthActionStarted = false;
let lineLoginNavigationGuardTimer = null;
let startupAuthRecoveryTimer = null;
let lineManualEntryAttempted = false;
let lineSessionRecoveryAttempted = false;
let landingPressTimer = null;
let landingRippleTimer = null;
let landingReassuranceDelayTimer = null;
let landingReassuranceVisibleTimer = null;
let landingReassuranceUnmountTimer = null;
let landingReassuranceGapTimer = null;
let landingReassuranceActive = false;
let customizationResumeInProgress = false;
const lineCallbackRestoreGuard = createLineCallbackRestoreGuard();
let deferredLoginQaEnabled = false;
let lineOaFriendshipRequired = false;
let lineOaFriendshipRecheckInFlight = false;
let lineOaFriendshipStep4ResumePending = false;
let lineOaFriendshipVerifiedForStep4 = false;
let resolveCustomerStartupBootstrap;
let rejectCustomerStartupBootstrap;
const customerStartupBootstrapPromise = new Promise((resolve, reject) => {
  resolveCustomerStartupBootstrap = resolve;
  rejectCustomerStartupBootstrap = reject;
});
let progressiveStartupEligible = false;
let lineBootstrapPromise = null;
let progressiveLineVerificationPromise = null;
let step1ToStep2AuthInProgress = false;
let step1AuthState = 'idle';
const LINE_AUTH_ATTEMPT_STATE_KEY = 'lucky_prod_line_auth_attempt_state';
const AUTOMATIC_PLAN_B_ATTEMPTED_KEY = 'lucky_prod_automatic_plan_b_attempted';
const LINE_TOKEN_REFRESH_ATTEMPTED_KEY = 'lucky_prod_line_token_refresh_attempted';
let lineAuthAttemptState = null;
let automaticPlanBAttempted = false;
let automaticPlanBInProgress = false;
let lineTokenRefreshAttempted = false;
let lineTokenRefreshStarted = false;
try {
  const rawAttempt = sessionStorage.getItem(LINE_AUTH_ATTEMPT_STATE_KEY);
  lineAuthAttemptState = rawAttempt ? JSON.parse(rawAttempt) : null;
  if (!lineAuthAttemptState || typeof lineAuthAttemptState !== 'object') lineAuthAttemptState = null;
} catch { lineAuthAttemptState = null; }
try {
  automaticPlanBAttempted = sessionStorage.getItem(AUTOMATIC_PLAN_B_ATTEMPTED_KEY) === '1';
  lineTokenRefreshAttempted = sessionStorage.getItem(LINE_TOKEN_REFRESH_ATTEMPTED_KEY) === '1';
} catch { automaticPlanBAttempted = false; lineTokenRefreshAttempted = false; }
let customerCatalogStartupPromise = null;
let customerCatalogRefreshPromise = null;
let customerCatalogRefreshEventsBound = false;
let customerCatalogLastRefreshAt = 0;
const CUSTOMER_CATALOG_RESUME_DEBOUNCE_MS = 5000;
const lineDebugStartedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
const lineDebugEvents = [];
let lineDebugOutput = null;
let lineDebugNoNavigationTimer = null;
let lineDebugLoginNavigationArmed = false;
let lineDebugNavigationObserved = false;
let inspirationGalleryCloseTimer = null;
let wristPickerHintTimer = null;
let isDraggingWristPicker = false;
let step3CategoryHintTimer = null;
let step3CategoryHintSequenceTimers = [];
let step3CategoryHintPlayedThisPage = false;
let step3InfoHintTimers = [];
let step3InfoHintPlayedThisPage = false;
let step3InfoHintModalOpen = false;
let step3InfoHintAutoClosing = false;
let step3InfoHintTarget = null;
let step3NextWasComplete = false;
let step3NextEnterTimer = null;
let step2SupportRotationTimer = null;
let step2SupportRotationFrame = 0;
let analyticsSessionId = '';
let analyticsVisitorId = '';
let analyticsFirstSource = null;
let metaAttribution = null;
let tiktokAttribution = null;
let analyticsStartedAt = '';
let analyticsLastSeenAt = '';
let analyticsCurrentStage = '';
let analyticsFunnelStageKeys = new Set();
let analyticsLastStep = null;
let analyticsStepEnteredAt = 0;
let analyticsHeartbeatTimer = null;
const SPACER_CATALOG = Object.freeze([
  {
    id: 'diamond_ball_orange',
    nameTh: 'ไดมอนด์บอล สีส้ม',
    nameEn: 'Diamond Ball Orange',
    type: 'ball',
    color: 'orange',
    image: '/assets/spacers/diamond-ball-orange-9mm.png',
    displaySizeMm: 9,
    effectiveLengthMm: 9,
    renderSizeMm: 9,
    price: 0
  },
  {
    id: 'diamond_ball_pink',
    nameTh: 'ไดมอนด์บอล สีชมพู',
    nameEn: 'Diamond Ball Pink',
    type: 'ball',
    color: 'pink',
    image: '/assets/spacers/diamond-ball-pink-9mm.png',
    displaySizeMm: 9,
    effectiveLengthMm: 9,
    renderSizeMm: 9,
    price: 0
  },
  {
    id: 'diamond_ball_purple',
    nameTh: 'ไดมอนด์บอล สีม่วง',
    nameEn: 'Diamond Ball Purple',
    type: 'ball',
    color: 'purple',
    image: '/assets/spacers/diamond-ball-purple-9mm.png',
    displaySizeMm: 9,
    effectiveLengthMm: 9,
    renderSizeMm: 9,
    price: 0
  },
  {
    id: 'diamond_ball_white',
    nameTh: 'ไดมอนด์บอล สีขาว',
    nameEn: 'Diamond Ball White',
    type: 'ball',
    color: 'white',
    image: '/assets/spacers/diamond-ball-white-9mm.png',
    displaySizeMm: 9,
    effectiveLengthMm: 9,
    renderSizeMm: 9,
    price: 0
  },
  {
    id: 'diamond-ball-blue-9mm',
    nameTh: '\u0e25\u0e01\u0e1a\u0e2d\u0e25\u0e04\u0e23\u0e2a\u0e15\u0e25\u0e2a\u0e1f\u0e32 9mm',
    nameEn: 'Diamond Ball Blue 9mm',
    type: 'ball',
    color: 'blue',
    image: 'assets/spacers/diamond-ball-blue-9mm.webp',
    displaySizeMm: 9,
    effectiveLengthMm: 9,
    renderSizeMm: 9,
    price: 120,
    stockQty: 20,
    inStock: true,
    isActive: true
  },
  {
    id: 'golden_ball',
    nameTh: 'โกลเด้นบอล',
    nameEn: 'Golden Ball',
    type: 'ball',
    color: 'gold',
    image: '/assets/spacers/golden-ball-7mm.png',
    displaySizeMm: 7,
    effectiveLengthMm: 7,
    renderSizeMm: 7,
    price: 0
  },
  {
    id: 'gold_flower',
    nameTh: 'ดอกไม้ทอง',
    nameEn: 'Gold Flower',
    type: 'flat-spacer',
    color: 'gold',
    image: '/assets/spacers/flower-gold-6mm.png',
    displaySizeMm: 6,
    effectiveLengthMm: 1,
    thicknessMm: 1,
    renderSizeMm: 6,
    price: 0
  },
  {
    id: 'silver_flower',
    nameTh: 'ดอกไม้เงิน',
    nameEn: 'Silver Flower',
    type: 'flat-spacer',
    color: 'silver',
    image: '/assets/spacers/flower-silver-6mm.png',
    displaySizeMm: 6,
    effectiveLengthMm: 1,
    thicknessMm: 1,
    renderSizeMm: 6,
    price: 0
  },
  {
    id: 'mallow',
    sku: 'SP-MALLOW',
    nameTh: '\u0E2D\u0E31\u0E0D\u0E21\u0E13\u0E35\u0E41\u0E2B\u0E48\u0E07\u0E40\u0E2A\u0E19\u0E48\u0E2B\u0E4C',
    nameEn: 'Mallow',
    type: 'hanging',
    presentation: 'hanging',
    color: 'gold',
    image: '/assets/spacers/Mallow.webp',
    displaySizeMm: 33.5,
    effectiveLengthMm: 4.2,
    renderSizeMm: 33.5,
    renderWidthMm: 17,
    renderHeightMm: 33.5,
    attachmentLoopMm: 4.2,
    price: 150,
    stockQty: 50,
    inStock: true,
    isActive: true,
    displayOrder: 80
  },
  {
    id: 'pony',
    sku: 'SP-PONY',
    nameTh: '\u0E21\u0E49\u0E32\u0E41\u0E2B\u0E48\u0E07\u0E1D\u0E31\u0E19',
    nameEn: 'Pony',
    type: 'hanging',
    presentation: 'hanging',
    color: 'pink',
    image: '/assets/spacers/Pony.webp',
    displaySizeMm: 30,
    effectiveLengthMm: 4.2,
    renderSizeMm: 30,
    renderWidthMm: 21,
    renderHeightMm: 30,
    attachmentLoopMm: 4.2,
    price: 150,
    stockQty: 50,
    inStock: true,
    isActive: true,
    displayOrder: 90
  }
]);
let spacerCatalogCache = SPACER_CATALOG.slice();
let SPACER_CATALOG_MAP = new Map(spacerCatalogCache.map((spacer) => [spacer.id, spacer]));

function normalizeStockQtyForCustomer(value) {
  if (value === undefined || value === null || value === '') return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(0, Math.trunc(numeric)) : null;
}

function getCustomerCatalogDisplayState(item, size = null) {
  // Owner rule 2026-10-08: a discontinued material is never selectable or displayed in Step 3,
  // regardless of bead size or goal category. The catalog record itself is kept (orders, CRM and
  // price history still reference it); only customer availability is withdrawn.
  if (isDiscontinuedMaterial(item?.id)) return 'hidden';
  if (size !== null && Number.isFinite(Number(size))) {
    return getCatalogSizeAvailabilityState(item, Number(size));
  }
  return getCatalogAvailabilityState(item);
}

function isCustomerCatalogItemAvailable(item) {
  return getCustomerCatalogDisplayState(item) === 'normal';
}

function isStoneAvailableForCurrentBeadSize(stone) {
  return stoneSupportsSize(stone, getCurrentBeadSizeMm());
}

function isStoneSelectableForSize(stone, size) {
  return stoneSupportsSize(stone, size) && getCatalogSizeAvailabilityState(stone, size) === 'normal';
}

function getSelectedStoneCountByIdAndSize(stoneId, size) {
  const normalizedId = String(stoneId || '').trim();
  const normalizedSize = Number(size);
  if (!normalizedId || !Number.isFinite(normalizedSize)) return 0;
  return getSelectedStoneItems().filter((item) => (
    String(item.stoneId || '').trim() === normalizedId && Number(item.size) === normalizedSize
  )).length;
}

function isStoneVisibleForCurrentSizeFilter(stone) {
  if (State.beadSize !== MIXED_BEAD_SIZE_MODE) return isStoneAvailableForCurrentBeadSize(stone);
  return stoneMatchesMixedSizeFilter(stone, State.mixedSizeFilter);
}

function adaptSpacerRecordForCustomer(record) {
  if (!record || typeof record !== 'object') return null;
  const stockQty = normalizeStockQtyForCustomer(record.stockQty ?? record.stock_qty ?? record.availability?.stockQty ?? record.availability?.stock_qty);
  return {
    id: record.id,
    nameTh: record.name?.th || record.nameTh || record.name?.en || record.nameEn || record.id,
    nameEn: record.name?.en || record.nameEn || record.name?.th || record.nameTh || record.id,
    type: record.type || 'spacer',
    presentation: record.presentation || 'inline',
    color: record.color || '',
    image: record.image?.primary || record.image || '',
    displaySizeMm: Number(record.business?.displaySizeMm || record.displaySizeMm || record.sizeMm || 0),
    effectiveLengthMm: Number(record.business?.effectiveLengthMm || record.effectiveLengthMm || record.footprintMm || record.business?.displaySizeMm || record.displaySizeMm || 0),
    packingLengthMm: Number(record.business?.packingLengthMm || record.packingLengthMm || record.business?.effectiveLengthMm || record.effectiveLengthMm || record.business?.displaySizeMm || record.displaySizeMm || 0),
    renderSizeMm: Number(record.business?.renderSizeMm || record.renderSizeMm || record.business?.displaySizeMm || record.displaySizeMm || 0),
    renderWidthMm: Number(record.business?.renderWidthMm || record.renderWidthMm || 0),
    renderHeightMm: Number(record.business?.renderHeightMm || record.renderHeightMm || 0),
    attachmentLoopMm: Number(record.business?.attachmentLoopMm || record.attachmentLoopMm || 0),
    thicknessMm: Number(record.business?.thicknessMm || record.thicknessMm || 0),
    visualBounds: Array.isArray(record.business?.visualBounds || record.visualBounds)
      ? [...(record.business?.visualBounds || record.visualBounds)].map((bounds) => ({ ...bounds }))
      : [],
    price: Number(record.pricing?.base || record.price || 0),
    displayOrder: Number(record.displayOrder || 0),
    inStock: record.availability?.inStock !== false && record.inStock !== false && (stockQty === null || stockQty > 0),
    isActive: record.availability?.isActive !== false && record.isActive !== false,
    stockQty
  };
}

async function refreshCustomerSpacerCatalog() {
  await refreshSpacerCatalog();
  const sharedSpacers = await getSharedSpacerCatalog();
  const adapted = (Array.isArray(sharedSpacers) && sharedSpacers.length > 0 ? sharedSpacers : SPACER_CATALOG)
    .map((record) => adaptSpacerRecordForCustomer(record))
    .filter(Boolean);
  spacerCatalogCache = adapted.length > 0 ? adapted : SPACER_CATALOG.slice();
  SPACER_CATALOG_MAP = new Map(spacerCatalogCache.map((spacer) => [spacer.id, spacer]));
  return spacerCatalogCache;
}

function normalizeBeadSizeOption(value) {
  return normalizeBraceletSizeMode(value);
}

function hasExplicitBeadSizeSelection(value = State.beadSize) {
  return ['4', '6', '10', MIXED_BEAD_SIZE_MODE].includes(String(value ?? ''));
}

function getCurrentBeadSizeMm() {
  const mode = normalizeBeadSizeOption(State.beadSize);
  return mode === MIXED_BEAD_SIZE_MODE
    ? normalizeMixedPlacingSize(State.mixedPlacingSize)
    : Number(mode);
}

function getAllowedDesignerCategories(beadSize = State.beadSize) {
  const mode = normalizeBeadSizeOption(beadSize);
  // The mixed filter controls stone visibility only; it must not hide the existing
  // charm/spacer tabs when the user browses a 4mm or 6mm stone subset.
  const normalizedSize = mode === MIXED_BEAD_SIZE_MODE ? '10' : mode;
  return DESIGNER_CATEGORY_RULES_BY_BEAD_SIZE[normalizedSize] || DESIGNER_CATEGORY_RULES_BY_BEAD_SIZE['10'];
}

function normalizeDesignerCategoryId(categoryId) {
  const normalizedCategory = String(categoryId || '').trim();
  if (normalizedCategory === 'stone') return 'stones';
  if (normalizedCategory === 'charm') return 'charms';
  return normalizedCategory;
}

function canUseCategoryForBeadSize(categoryId, beadSize = State.beadSize) {
  const normalizedCategory = normalizeDesignerCategoryId(categoryId);
  return getAllowedDesignerCategories(beadSize).includes(normalizedCategory);
}

function getUnavailableCategoryMessage(categoryId, beadSize = State.beadSize) {
  const normalizedSize = normalizeBeadSizeOption(beadSize);
  const normalizedCategory = normalizeDesignerCategoryId(categoryId);
      return '\u0E23\u0E32\u0E22\u0E01\u0E32\u0E23\u0E19\u0E35\u0E49\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E23\u0E2D\u0E07\u0E23\u0E31\u0E1A\u0E02\u0E19\u0E32\u0E14\u0E17\u0E35\u0E48\u0E40\u0E25\u0E37\u0E2D\u0E01';
}

function removeInvalidDesignerItemsForBeadSize({ showToastNotification = false } = {}) {
  const canUseCharms = canUseCategoryForBeadSize('charms');
  const canUseSpacers = canUseCategoryForBeadSize('spacer');
  let removedCharms = false;
  let removedSpacers = false;

  if (!canUseCharms && normalizeSelectedCharmIds(State.selectedCharmIds).length > 0) {
    State.selectedCharmIds = [];
    removedCharms = true;
  }

  const filteredLoopItems = State.selectedStones.filter((item) => {
    if (isSelectedCharmItem(item) && !canUseCharms) {
      removedCharms = true;
      return false;
    }
    if (isSelectedSpacerItem(item) && !canUseSpacers) {
      removedSpacers = true;
      return false;
    }
    return true;
  });

  if (filteredLoopItems.length !== State.selectedStones.length) {
    State.selectedStones = filteredLoopItems;
    State.activeSlotIndex = null;
    State.newlyAddedIds = [];
  }

  if (!canUseCategoryForBeadSize(State.activeCatalogSection)) {
    State.activeCatalogSection = 'stones';
  }

  syncSelectedCharmState();

  if (showToastNotification && (removedCharms || removedSpacers)) {
    showToast(getUnavailableCategoryMessage(removedSpacers ? 'spacer' : 'charms'));
  }

  return removedCharms || removedSpacers;
}

function ensureCurrentDesignMatchesBeadSize({ showToastNotification = false } = {}) {
  const changed = removeInvalidDesignerItemsForBeadSize({ showToastNotification });
  if (changed) {
    adjustBeadsToNewCapacity();
    updateEstimationText();
    saveState();
  }
  return changed;
}

function normalizeSelectedStoneSizes() {
  if (State.beadSize === MIXED_BEAD_SIZE_MODE) return;
  const normalizedBeadSize = getCurrentBeadSizeMm();
  State.selectedStones.forEach((item) => {
    if (isEmptyLoopSlot(item) || isSelectedSpacerItem(item) || isSelectedCharmItem(item)) return;
    item.size = normalizedBeadSize;
  });
}

function setCurrentMixedPlacingSize(size) {
  State.mixedPlacingSize = withMixedPlacingSize(State, size).mixedPlacingSize;
}

function setMixedStoneSizeFilter(size) {
  const nextFilter = normalizeMixedSizeFilter(size, State.mixedSizeFilter);
  State.mixedSizeFilter = nextFilter;
  if (nextFilter !== 'all') setCurrentMixedPlacingSize(nextFilter);
}

function applyBraceletSizeModeTransition(targetMode) {
  const previousMode = State.beadSize;
  const transition = transitionBraceletSizeMode(State, targetMode, STONES);
  if (!transition.ok) return transition;
  Object.assign(State, transition.state);
  if (State.beadSize === MIXED_BEAD_SIZE_MODE && previousMode !== MIXED_BEAD_SIZE_MODE) {
    State.mixedSizeFilter = String(State.mixedPlacingSize);
  }
  return transition;
}

function getSpacerCatalogEntry(spacerId) {
  return SPACER_CATALOG_MAP.get(String(spacerId || '').trim()) || null;
}

function getCharmCatalogAuthority() {
  return legacyCharmCatalogCache.length > 0 ? legacyCharmCatalogCache : CHARM_CATALOG;
}

function getCharmCatalogEntry(charmId) {
  return getCharmCatalogAuthority().find((charm) => charm?.id === String(charmId || '').trim()) || null;
}

function isApprovedThreadedPendantId(charmId) {
  return APPROVED_THREADED_PENDANT_IDS.has(String(charmId || '').trim());
}

function isApprovedThreadedPendant(component) {
  return component?.type === 'charm' && isApprovedThreadedPendantId(component?.charmId);
}

function isSlotPlaceableCharmType(charmType) {
  return String(charmType || '').trim().toLowerCase() === 'bee_heart';
}

function normalizeCatalogToken(value) {
  return String(value || '').trim().toLowerCase().replace(/[_\s]+/g, '-');
}

function isBeeHeartCharm(charm = {}) {
  const tokens = [
    charm.type,
    charm.categoryId,
    charm.category,
    charm.collection,
    charm.slug
  ].map(normalizeCatalogToken);
  const id = normalizeCatalogToken(charm.id);

  return tokens.some((token) => ['bee-heart', 'beeswax'].includes(token))
    || id === 'bee-heart'
    || /^bh\d+/.test(id);
}

function isAnchoredCharmType(charmType) {
  return !isSlotPlaceableCharmType(charmType);
}

function isEmptyLoopSlot(item) {
  return String(item?.componentType || item?.type || '').trim().toLowerCase() === 'empty';
}

function createEmptyLoopSlot(size, uniqueId = null) {
  const normalizedSize = Number(size);
  return {
    componentType: 'empty',
    size: Number.isFinite(normalizedSize) && normalizedSize > 0 ? normalizedSize : getCurrentBeadSizeMm(),
    uniqueId
  };
}

function normalizeVisualVariantIndex(value) {
  const index = Number(value);
  return Number.isInteger(index) && index >= 0 && index < PEARL_VISUAL_VARIANTS ? index : null;
}

function isIrregularStoneCatalogItem(stone) {
  return Boolean(
    stone
    && (
      APPROVED_IRREGULAR_STONE_IDS.has(stone.id)
      || stone.renderShape === 'irregular'
    )
    && Array.isArray(stone.visualVariants)
    && stone.visualVariants.length === PEARL_VISUAL_VARIANTS
  );
}

function reservePearlVisualVariantIndex() {
  const currentIndex = normalizeVisualVariantIndex(State.pearlVariantCursor) ?? 0;
  State.pearlVariantCursor = (currentIndex + 1) % PEARL_VISUAL_VARIANTS;
  return currentIndex;
}

function nextPearlVisualVariantCursor(items = [], fallback = 0) {
  let cursor = normalizeVisualVariantIndex(fallback) ?? 0;
  (Array.isArray(items) ? items : []).forEach((item) => {
    if (String(item?.stoneId || '').trim() !== 'phase27-freshwater-pearl') return;
    const variantIndex = normalizeVisualVariantIndex(item?.visualVariantIndex);
    if (variantIndex !== null) cursor = (variantIndex + 1) % PEARL_VISUAL_VARIANTS;
  });
  return cursor;
}

function migratePearlVisualVariants(items = [], existingCursor = null) {
  let cursor = normalizeVisualVariantIndex(existingCursor) ?? 0;
  (Array.isArray(items) ? items : []).forEach((item) => {
    if (String(item?.stoneId || '').trim() !== 'phase27-freshwater-pearl') return;
    const variantIndex = normalizeVisualVariantIndex(item?.visualVariantIndex);
    if (variantIndex === null) {
      item.visualVariantIndex = cursor;
      cursor = (cursor + 1) % PEARL_VISUAL_VARIANTS;
    }
  });
  return cursor;
}

function normalizeSelectedLoopItem(item, normalizedBeadSize = getCurrentBeadSizeMm()) {
  if (item === null) return createEmptyLoopSlot(normalizedBeadSize);
  if (!item || typeof item !== 'object') return null;

  const componentType = String(item.componentType || 'stone').trim().toLowerCase();
  const uniqueId = Number.isFinite(Number(item.uniqueId)) ? Number(item.uniqueId) : null;

  if (componentType === 'empty') {
    return createEmptyLoopSlot(item.size, uniqueId);
  }

  if (componentType === 'spacer') {
    const spacerId = String(item.spacerId || item.id || '').trim();
    const spacer = getSpacerCatalogEntry(spacerId);
    if (!spacer) return null;

    return {
      componentType: 'spacer',
      spacerId: spacer.id,
      size: spacer.packingLengthMm || spacer.effectiveLengthMm,
      uniqueId
    };
  }

  if (componentType === 'charm') {
    const charmId = String(item.charmId || item.id || '').trim();
    if (!charmId) return null;
    const charm = getCharmCatalogEntry(charmId);
    if (charm && !isSlotPlaceableCharmType(charm.type)) return null;

    return {
      componentType: 'charm',
      charmId: charm?.id || charmId,
      size: charm ? getCharmFootprintMm(charm) : Number(item.size || 2),
      uniqueId
    };
  }

  const stoneId = String(item.stoneId || '').trim();
  if (!stoneId) return null;
  const size = Number.isFinite(Number(item.size)) ? Number(item.size) : normalizedBeadSize;
  const visualVariantIndex = stoneId === 'phase27-freshwater-pearl'
    ? normalizeVisualVariantIndex(item.visualVariantIndex ?? item.variantIndex ?? item.variant ?? item.v)
    : null;

  return {
    componentType: 'stone',
    stoneId,
    size,
    uniqueId,
    ...(visualVariantIndex === null ? {} : { visualVariantIndex })
  };
}

function normalizeSelectedLoopItems(source = []) {
  const normalizedBeadSize = getCurrentBeadSizeMm();
  if (!Array.isArray(source)) return [];

  return source
    .map((item) => normalizeSelectedLoopItem(item, normalizedBeadSize))
    .filter((item) => item !== null);
}

function getSelectedLoopItems() {
  return normalizeSelectedLoopItems(State.selectedStones);
}

function isSelectedSpacerItem(item) {
  return (item?.componentType || 'stone') === 'spacer';
}

function isSelectedCharmItem(item) {
  return (item?.componentType || 'stone') === 'charm';
}

function isBeeHeartLoopItem(item) {
  if (!isSelectedCharmItem(item)) return false;
  const charm = getCharmCatalogEntry(item.charmId);
  return charm
    ? isBeeHeartCharm(charm)
    : isBeeHeartCharm({
      id: item.charmId || item.id,
      type: item.charmType || item.type,
      categoryId: item.categoryId,
      category: item.category,
      collection: item.collection,
      slug: item.slug
    });
}

function isSelectedStoneItem(item) {
  return Boolean(item) && !isEmptyLoopSlot(item) && !isSelectedSpacerItem(item) && !isSelectedCharmItem(item);
}

function getSelectedStoneItems() {
  return getSelectedLoopItems().filter((item) => isSelectedStoneItem(item));
}

function getSelectedStoneCountsById() {
  return getSelectedStoneItems().reduce((counts, item) => {
    if (!item.stoneId) return counts;
    counts[item.stoneId] = (counts[item.stoneId] || 0) + 1;
    return counts;
  }, {});
}

function incrementStockRequirement(counts, id, quantity = 1) {
  const normalizedId = String(id || '').trim();
  if (!normalizedId) return;
  counts[normalizedId] = (counts[normalizedId] || 0) + Math.max(1, Number.parseInt(quantity, 10) || 1);
}

function incrementStoneStockRequirement(counts, stoneId, size, quantity = 1) {
  const normalizedId = String(stoneId || '').trim();
  const normalizedSize = Number(size);
  if (!normalizedId || ![4, 6, 10].includes(normalizedSize)) return;
  const key = `${normalizedId}|${normalizedSize}`;
  counts[key] = (counts[key] || 0) + Math.max(1, Number.parseInt(quantity, 10) || 1);
}

function getCurrentDesignStockRequirements() {
  const stones = {};
  const charms = {};
  const spacers = {};

  getSelectedStoneItems().forEach((item) => incrementStoneStockRequirement(stones, item.stoneId, item.size, 1));
  normalizeSelectedCharmIds(State.selectedCharmIds).forEach((charmId) => incrementStockRequirement(charms, charmId, 1));
  getSelectedLoopItems().forEach((item) => {
    if (isSelectedCharmItem(item)) {
      incrementStockRequirement(charms, item.charmId || item.id, 1);
    } else if (isSelectedSpacerItem(item)) {
      incrementStockRequirement(spacers, item.spacerId || item.id, 1);
    }
  });

  return { stones, charms, spacers };
}

function formatStockIssueName(item, fallbackId) {
  return item?.nameTh || item?.name?.th || item?.name || item?.nameEn || item?.name?.en || fallbackId;
}

function collectStockIssuesForRequirements(requirements, catalogs) {
  const issues = [];
  [
    ['stones', 'stone'],
    ['charms', 'charm'],
    ['spacers', 'spacer']
  ].forEach(([key, itemType]) => {
    const catalog = catalogs[key] || [];
    const map = new Map(catalog.map((item) => [String(item.id), item]));
    Object.entries(requirements[key] || {}).forEach(([requirementKey, requiredQty]) => {
      const isStone = itemType === 'stone';
      const [id, sizeRaw] = isStone ? String(requirementKey).split('|') : [requirementKey, null];
      const size = isStone ? Number(sizeRaw) : null;
      const item = map.get(id);
      const stockQty = isStone
        ? getCatalogSizeStockQty(item, size)
        : normalizeStockQtyForCustomer(item?.stockQty ?? item?.stock_qty ?? item?.availability?.stockQty ?? item?.availability?.stock_qty);
      const displayState = isStone
        ? getCustomerCatalogDisplayState(item, size)
        : getCustomerCatalogDisplayState(item);
      const name = formatStockIssueName(item, id) + (isStone ? ` ${size}mm` : '');
      if (!item || displayState !== 'normal') {
        issues.push({ itemType, id, size, requiredQty, stockQty: stockQty || 0, name });
      } else if (stockQty !== null && requiredQty > stockQty) {
        issues.push({ itemType, id, size, requiredQty, stockQty, name });
      }
    });
  });
  return issues;
}

async function validateCurrentDesignStockWithLatestCatalog() {
  await Promise.all([
    refreshCatalog(),
    refreshCharmCatalog(),
    refreshCustomerSpacerCatalog()
  ]);
  const charms = getVisibleCharmCatalog();
  const requirements = getCurrentDesignStockRequirements();
  const issues = collectStockIssuesForRequirements(requirements, {
    stones: STONES,
    charms,
    spacers: spacerCatalogCache
  });

  if (issues.length > 0) {
    const issueText = issues
      .slice(0, 3)
      .map((issue) => `${issue.name} (${issue.requiredQty}/${issue.stockQty})`)
      .join(', ');
    trackAnalyticsEvent('checkout_stock_blocked', {
      issues: issues.map((issue) => ({
        item_type: issue.itemType,
        item_id: issue.id,
        required_qty: issue.requiredQty,
        stock_qty: issue.stockQty
      }))
    });
    showToast(`\u0E2A\u0E15\u0E47\u0E2D\u0E01\u0E44\u0E21\u0E48\u0E1E\u0E2D: ${issueText} \u0E01\u0E23\u0E38\u0E13\u0E32\u0E1B\u0E23\u0E31\u0E1A\u0E01\u0E33\u0E44\u0E25`);
    return false;
  }
  return true;
}

function getSelectedSpacerItems() {
  return getSelectedLoopItems()
    .map((item, sourceIndex) => {
      if (!isSelectedSpacerItem(item)) return null;
      const spacer = getSpacerCatalogEntry(item.spacerId);
      if (!spacer) return null;
      return {
        ...spacer,
        sourceIndex,
        uniqueId: item.uniqueId,
        effectiveLengthMm: spacer.effectiveLengthMm
      };
    })
    .filter(Boolean);
}

function getSelectedLoopCharmItems() {
  return getSelectedLoopItems()
    .map((item, sourceIndex) => {
      if (!isSelectedCharmItem(item)) return null;
      const charm = getCharmCatalogEntry(item.charmId);
      if (!charm || !isSlotPlaceableCharmType(charm.type)) return null;
      const charmMeta = getCharmDisplayMeta(charm);
      return {
        ...charm,
        ...charmMeta,
        sourceIndex,
        uniqueId: item.uniqueId,
        footprintMm: getCharmFootprintMm(charm)
      };
    })
    .filter(Boolean);
}

function getLoopItemLengthMm(item) {
  if (isEmptyLoopSlot(item)) {
    // A retained slot preserves editor position only. Its former visual size
    // must not remain in the physical completion calculation.
    return 0;
  }
  if (isSelectedSpacerItem(item)) {
    const spacer = getSpacerCatalogEntry(item.spacerId);
    return spacer ? (spacer.packingLengthMm || spacer.effectiveLengthMm) : 0;
  }
  if (isSelectedCharmItem(item)) {
    const charm = getCharmCatalogEntry(item.charmId);
    return charm ? getCharmFootprintMm(charm) : Number(item?.size || 2);
  }
  const stoneData = STONES.find((stone) => stone.id === item?.stoneId);
  return getStonePackingLengthMm(stoneData, item?.size);
}

function getLoopItemRenderSizeMm(item) {
  if (isEmptyLoopSlot(item)) {
    return Number(item?.size || getCurrentBeadSizeMm());
  }
  return getLoopItemLengthMm(item);
}

function serializeSelectedLoopItem(item) {
  if (isEmptyLoopSlot(item)) {
    return { t: 'empty', z: getLoopItemRenderSizeMm(item) };
  }
  if (isSelectedSpacerItem(item)) {
    return { t: 'spacer', i: item.spacerId, l: getLoopItemLengthMm(item) };
  }
  if (isSelectedCharmItem(item)) {
    return { t: 'charm', i: item.charmId, l: getLoopItemLengthMm(item) };
  }
  const visualVariantIndex = item.stoneId === 'phase27-freshwater-pearl'
    ? normalizeVisualVariantIndex(item.visualVariantIndex)
    : null;
  return {
    t: 'stone',
    i: item.stoneId,
    z: item.size,
    ...(visualVariantIndex === null ? {} : { v: visualVariantIndex })
  };
}

function getSelectedLoopItemRenderKey(item) {
  if (isEmptyLoopSlot(item)) {
    return `empty:${getLoopItemRenderSizeMm(item)}`;
  }
  if (isSelectedSpacerItem(item)) {
    return `spacer:${item.spacerId}:${getLoopItemLengthMm(item)}`;
  }
  if (isSelectedCharmItem(item)) {
    return `charm:${item.charmId}:${getLoopItemLengthMm(item)}:${item.uniqueId}`;
  }
  return `stone:${item.stoneId}:${item.size}:${normalizeVisualVariantIndex(item.visualVariantIndex) ?? ''}`;
}

function createStoneSelectionItem(stoneId, size, uniqueId, visualVariantIndex = null) {
  const normalizedVariantIndex = normalizeVisualVariantIndex(visualVariantIndex);
  return {
    componentType: 'stone',
    stoneId,
    size,
    uniqueId,
    ...(normalizedVariantIndex === null ? {} : { visualVariantIndex: normalizedVariantIndex })
  };
}

function createNewStoneSelectionItem(stoneId, size, uniqueId, stoneData = null) {
  const item = createStoneSelectionItem(stoneId, size, uniqueId);
  return isIrregularStoneCatalogItem(stoneData)
    ? { ...item, visualVariantIndex: reservePearlVisualVariantIndex() }
    : item;
}

function createSpacerSelectionItem(spacerId, uniqueId) {
  const spacer = getSpacerCatalogEntry(spacerId);
  if (!spacer) return null;

  return {
    componentType: 'spacer',
    spacerId: spacer.id,
    size: spacer.packingLengthMm || spacer.effectiveLengthMm,
    uniqueId
  };
}

function createCharmSelectionItem(charmId, uniqueId) {
  const charm = getCharmCatalogEntry(charmId);
  if (!charm || !isSlotPlaceableCharmType(charm.type)) return null;

  return {
    componentType: 'charm',
    charmId: charm.id,
    size: getCharmFootprintMm(charm),
    uniqueId
  };
}

function createEmptyShippingInfo() {
  return {
    recipientName: '',
    phoneNumber: '',
    addressLine: '',
    province: '',
    postalCode: ''
  };
}

function normalizeShippingInfo(source = {}) {
  const shippingInfo = createEmptyShippingInfo();

  SHIPPING_FIELD_CONFIG.forEach(({ key }) => {
    shippingInfo[key] = typeof source?.[key] === 'string' ? source[key] : '';
  });

  return shippingInfo;
}

function normalizeSelectedCharmIds(source = []) {
  const rawIds = Array.isArray(source) ? source : [source];
  let legacyAnchoredCount = 0;
  return rawIds
    .map((id) => String(id || '').trim())
    .filter((id) => {
      if (!id) return false;
      if (APPROVED_THREADED_PENDANT_IDS.has(id)) return true;
      if (legacyAnchoredCount >= 2) return false;
      legacyAnchoredCount += 1;
      return true;
    });
}

function normalizeApprovedPendantAnchorList(value) {
  const values = Array.isArray(value) ? value : value === undefined || value === null ? [] : [value];
  return values.map((anchorId) => (
    anchorId === null || anchorId === undefined || anchorId === '' ? null : anchorId
  ));
}

function normalizeApprovedPendantAnchors(source) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return {};
  return Object.fromEntries(
    Object.entries(source)
      .filter(([charmId]) => APPROVED_THREADED_PENDANT_IDS.has(charmId))
      .map(([charmId, anchors]) => [charmId, normalizeApprovedPendantAnchorList(anchors)])
  );
}

function getLatestLoopAnchorUniqueId(source = State.selectedStones) {
  const items = Array.isArray(source) ? source : [];
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const item = items[index];
    if (item && !isEmptyLoopSlot(item)) return item.uniqueId ?? null;
  }
  return null;
}

function syncApprovedPendantAnchors() {
  const existingAnchors = normalizeApprovedPendantAnchors(State.approvedPendantAnchors);
  const selectedPendantIds = normalizeSelectedCharmIds(State.selectedCharmIds)
    .filter(isApprovedThreadedPendantId);
  const selectedCounts = selectedPendantIds.reduce((counts, charmId) => {
    counts[charmId] = (counts[charmId] || 0) + 1;
    return counts;
  }, {});
  const anchors = {};
  const latestAnchorUniqueId = getLatestLoopAnchorUniqueId();
  Object.entries(selectedCounts).forEach(([charmId, count]) => {
    const nextAnchors = (existingAnchors[charmId] || []).slice(0, count);
    while (nextAnchors.length < count) {
      nextAnchors.push(latestAnchorUniqueId);
    }
    anchors[charmId] = nextAnchors;
  });
  State.approvedPendantAnchors = anchors;
}

function syncSelectedCharmState() {
  State.selectedCharmIds = normalizeSelectedCharmIds(State.selectedCharmIds)
    .filter((charmId) => {
      const charm = getCharmCatalogEntry(charmId);
      return !charm || isAnchoredCharmType(charm.type);
    });
  State.selectedCharmId = State.selectedCharmIds[0] || null;
  syncApprovedPendantAnchors();
}

function migrateSlotPlaceableCharmSelectionsIntoLoop() {
  const currentCharmIds = normalizeSelectedCharmIds(State.selectedCharmIds);
  if (currentCharmIds.length === 0) return;

  const anchoredCharmIds = [];
  const migratedLoopItems = [];

  currentCharmIds.forEach((charmId) => {
    const charm = getCharmCatalogEntry(charmId);
    if (charm && isSlotPlaceableCharmType(charm.type)) {
      State.uniqueCounter += 1;
      const loopCharm = createCharmSelectionItem(charm.id, State.uniqueCounter);
      if (loopCharm) {
        migratedLoopItems.push(loopCharm);
      }
      return;
    }
    anchoredCharmIds.push(charmId);
  });

  if (migratedLoopItems.length === 0) {
    State.selectedCharmIds = anchoredCharmIds;
    syncSelectedCharmState();
    return;
  }

  State.selectedCharmIds = anchoredCharmIds;
  syncSelectedCharmState();
  migratedLoopItems.forEach((loopItem) => placeLoopItemInFirstAvailableSlot(loopItem));
}

function getShippingInfoSnapshot({ trimValues = false } = {}) {
  const snapshot = normalizeShippingInfo(State.shippingInfo);
  if (!trimValues) return snapshot;

  const trimmed = {};
  SHIPPING_FIELD_CONFIG.forEach(({ key }) => {
    trimmed[key] = snapshot[key].trim();
  });
  return trimmed;
}

function getShippingAddressFromInfo(info) {
  if (!info.addressLine && !info.province && !info.postalCode) {
    return null;
  }

  return {
    line1: info.addressLine,
    line2: '',
    city: '',
    state: info.province,
    postalCode: info.postalCode,
    country: 'TH'
  };
}

function getShippingDetailsFromInfo(info) {
  const address = getShippingAddressFromInfo(info);
  if (!info.recipientName && !address) {
    return null;
  }

  return {
    name: info.recipientName,
    address
  };
}

function resolveShippingInfoFromCheckoutPayload(payload = {}) {
  const metadata = payload.metadata && typeof payload.metadata === 'object'
    ? payload.metadata
    : {};
  const stripeShippingDetails = payload.shippingDetails && typeof payload.shippingDetails === 'object'
    ? payload.shippingDetails
    : null;
  const stripeAddress = stripeShippingDetails?.address || payload.shippingAddress || null;
  const localShippingInfo = getShippingInfoSnapshot({ trimValues: true });

  return normalizeShippingInfo({
    recipientName: localShippingInfo.recipientName || metadata.recipientName || stripeShippingDetails?.name || '',
    phoneNumber: localShippingInfo.phoneNumber || payload.phoneNumber || metadata.phoneNumber || '',
    addressLine: localShippingInfo.addressLine || metadata.addressLine || [stripeAddress?.line1, stripeAddress?.line2].filter(Boolean).join(' '),
    province: localShippingInfo.province || metadata.province || stripeAddress?.state || stripeAddress?.city || '',
    postalCode: localShippingInfo.postalCode || metadata.postalCode || stripeAddress?.postalCode || ''
  });
}

function sanitizeLineDebugText(value, maxLength = 240) {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').slice(0, maxLength);
}

function getLineDebugState() {
  const safeLiffCall = (method) => {
    try {
      return typeof liff !== 'undefined' && typeof liff[method] === 'function' ? Boolean(liff[method]()) : null;
    } catch {
      return null;
    }
  };
  const activation = navigator.userActivation;
  return {
    liffInitialized: State.liffInitialized === true,
    liffIdPresent: Boolean(LIFF_ID),
    isInClient: safeLiffCall('isInClient'),
    isLoggedIn: safeLiffCall('isLoggedIn'),
    visibilityState: document.visibilityState,
    userActivationActive: activation?.isActive ?? null,
    userActivationHasBeenActive: activation?.hasBeenActive ?? null,
    hasFocus: typeof document.hasFocus === 'function' ? document.hasFocus() : null,
    landingConnectPromptVisible,
    liffLoginInProgress,
    currentCtaText: sanitizeLineDebugText(DOM.btnLandingLogin?.querySelector('.btn-text')?.textContent || ''),
    userAgent: sanitizeLineDebugText(navigator.userAgent, 300)
  };
}

function renderLineDebugPanel() {
  if (!lineDebugOutput) return;
  lineDebugOutput.textContent = lineDebugEvents.map((entry) => {
    const state = entry.state ? ` state=${JSON.stringify(entry.state)}` : '';
    const details = entry.details ? ` details=${JSON.stringify(entry.details)}` : '';
    return `${entry.t}ms ${entry.event}${state}${details}`;
  }).join('\n');
  lineDebugOutput.scrollTop = lineDebugOutput.scrollHeight;
}

function lineDebugTrace(event, { captureState = false, details = null } = {}) {
  if (!LINE_DEBUG_ENABLED) return;
  lineDebugEvents.push({
    t: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - lineDebugStartedAt),
    event,
    ...(captureState ? { state: getLineDebugState() } : {}),
    ...(details ? { details } : {})
  });
  renderLineDebugPanel();
}

function setupLineDebugPanel() {
  if (!LINE_DEBUG_ENABLED || document.getElementById('lineDebugPanel')) return;
  const panel = document.createElement('aside');
  panel.id = 'lineDebugPanel';
  panel.className = 'line-debug-panel';
  panel.setAttribute('aria-label', 'UAT LINE authentication diagnostic trace');
  panel.innerHTML = '<div class="line-debug-heading">UAT LINE DEBUG</div><button type="button" class="line-debug-copy">Copy Debug Trace</button><pre class="line-debug-output"></pre>';
  const copyButton = panel.querySelector('.line-debug-copy');
  lineDebugOutput = panel.querySelector('.line-debug-output');
  copyButton?.addEventListener('click', async () => {
    const trace = JSON.stringify(lineDebugEvents, null, 2);
    try {
      await navigator.clipboard?.writeText(trace);
      copyButton.textContent = 'Copied';
    } catch {
      copyButton.textContent = 'Copy unavailable';
    }
  });
  document.body.append(panel);
  renderLineDebugPanel();
}

function markLineDebugNavigationObserved(event) {
  if (!LINE_DEBUG_ENABLED) return;
  if (event === 'VISIBILITY_HIDDEN') {
    lineDebugTrace(event, { captureState: true });
  } else {
    lineDebugTrace(event);
  }
  if (lineDebugLoginNavigationArmed) {
    lineDebugNavigationObserved = true;
    if (lineDebugNoNavigationTimer) window.clearTimeout(lineDebugNoNavigationTimer);
  }
}

function armLineDebugNoNavigationDetection() {
  if (!LINE_DEBUG_ENABLED) return;
  lineDebugLoginNavigationArmed = true;
  lineDebugNavigationObserved = false;
  if (lineDebugNoNavigationTimer) window.clearTimeout(lineDebugNoNavigationTimer);
  lineDebugNoNavigationTimer = window.setTimeout(() => {
    if (!lineDebugNavigationObserved) {
      lineDebugTrace('LOGIN_INVOKED_NO_NAVIGATION', {
        captureState: true,
        details: { code: 'F05E8', meaning: 'LIFF_LOGIN_INVOKED_BUT_NO_NAVIGATION_OBSERVED' }
      });
    }
  }, LINE_DEBUG_NO_NAVIGATION_MS);
}

function setupLineDebugRuntimeListeners() {
  if (!LINE_DEBUG_ENABLED) return;
  window.addEventListener('pagehide', () => markLineDebugNavigationObserved('PAGEHIDE'));
  window.addEventListener('beforeunload', () => markLineDebugNavigationObserved('BEFOREUNLOAD'));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') markLineDebugNavigationObserved('VISIBILITY_HIDDEN');
  });
  window.addEventListener('error', (event) => {
    lineDebugTrace('WINDOW_ERROR', { details: {
      name: sanitizeLineDebugText(event.error?.name || 'Error', 80),
      message: sanitizeLineDebugText(event.message, 180),
      source: sanitizeLineDebugText(String(event.filename || '').split('/').pop(), 100)
    } });
  });
  window.addEventListener('unhandledrejection', (event) => {
    lineDebugTrace('UNHANDLED_REJECTION', { details: {
      name: sanitizeLineDebugText(event.reason?.name || 'UnhandledRejection', 80),
      message: sanitizeLineDebugText(event.reason?.message || event.reason, 180)
    } });
  });
}

lineDebugTrace('BOOT', { captureState: true });

const INSTAGRAM_AUTO_ESCAPE_ATTEMPTED_KEY = 'lucky_prod_instagram_auto_escape_attempted';

function getInstagramTransitionDestination() {
  const destination = buildExternalDestination({
    origin: window.location.origin,
    pathname: window.location.pathname || '/',
    search: window.location.search || ''
  });
  if (!destination) return '';
  try {
    const url = new URL(destination);
    url.searchParams.set('instagram_start', '1');
    return url.toString();
  } catch {
    return '';
  }
}
function getInstagramHandoffCtaLabel(context) {
  if (context?.platform === 'android') return 'เปิดผ่าน Chrome';
  if (context?.platform === 'ios') return 'เปิดผ่าน Safari';
  return 'เปิดผ่านเบราว์เซอร์';
}

function showInstagramHandoffScreen(context) {
  const screen = document.getElementById('instagramHandoffScreen');
  const image = document.getElementById('instagramHandoffImage');
  const cta = document.getElementById('instagramHandoffCta');
  if (!screen) return false;
  const platform = context?.platform === 'android' ? 'android' : (context?.platform === 'ios' ? 'ios' : 'browser');
  if (image) {
    image.src = platform === 'android'
      ? '/assets/instagram-handoff/chrome.jpg'
      : '/assets/instagram-handoff/safari.jpg';
    image.alt = platform === 'android'
      ? 'Lucky Colorstone เปิดผ่าน Chrome เพื่อเข้าสู่ระบบ LINE และเริ่มออกแบบ'
      : 'Lucky Colorstone เปิดผ่าน Safari เพื่อเข้าสู่ระบบ LINE และเริ่มออกแบบ';
  }
  if (cta) cta.setAttribute('aria-label', getInstagramHandoffCtaLabel(context));
  screen.hidden = false;
  if (screen.dataset.handoffBound !== '1' && cta) {
    screen.dataset.handoffBound = '1';
    cta.addEventListener('click', () => {
      attemptInstagramExternalBrowser(context);
    });
  }
  return true;
}

function attemptInstagramExternalBrowser(context) {
  const targetUrl = getInstagramTransitionDestination();
  if (!targetUrl) return false;
  try {
    sessionStorage.setItem(INSTAGRAM_AUTO_ESCAPE_ATTEMPTED_KEY, '1');
  } catch {
    // Storage may be blocked; the explicit CTA still runs once for this tap.
  }
  trackAnalyticsEvent('external_browser_launch_attempted', {
    platform: context.platform,
    browser: 'instagram',
    automatic: false
  });

  try {
    if (context.platform === 'android') {
      window.location.href = buildAndroidChromeIntent(targetUrl);
    } else if (context.platform === 'ios') {
      window.location.href = buildInstagramExternalBrowserUrl(targetUrl);
    } else {
      return false;
    }
  } catch {
    return false;
  }
  return true;
}

function setupInstagramBrowserTransition() {
  const context = detectBrowserContext(window.navigator.userAgent || '');
  if (!context.isInstagram || context.isLine) return false;
  const params = new URLSearchParams(window.location.search || '');
  if (params.has('handoff') || params.has('liff.state') || params.has('orderId')
    || params.has('line_auth') || params.has('code') || params.has('state')) return false;
  if (window.location.pathname !== '/') return false;

  trackAnalyticsEvent('instagram_browser_detected', {
    platform: context.platform,
    browser: 'instagram'
  });
  // Keep the campaign landing page visible in Instagram. The native browser
  // confirmation is triggered only when the customer taps the main CTA.
  return true;
}

// ==========================================
// 4. Initialisation
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
  try {
  setupSlotForensicsPanel();
  setupStep2DebugPanel();
  setupLineDebugPanel();
  setupLineDebugRuntimeListeners();
  setupInstagramBrowserTransition();
  lineDebugTrace('DOM_READY', { captureState: true });
  // The document-head marker prevents a first-paint landing flash while the QA
  // status request below is still resolving. Confirm the real callback state
  // immediately afterwards before continuing to hold normal UI rendering.
  if (document.documentElement.classList.contains('callback-bootstrap-hold')) {
    setCallbackBootstrapHold(true);
  }
  const returnParams = new URLSearchParams(window.location.search);
  const lineOaHandoffRequested = hasLineOaHandoffMarker(window.location.search);
  const lineOaHandoffToken = getLineOaHandoffToken(window.location.search);
  const shouldResumeLineOaHandoff = !returnParams.has('orderId') && Boolean(lineOaHandoffToken);
  const shouldPreserveForLineOaHandoff = !returnParams.has('orderId')
    && lineOaHandoffRequested
    && !shouldResumeLineOaHandoff;
  if (lineOaHandoffRequested) clearLineOaHandoffQueryParam();
  const shouldResumeInitialIdentityCallback = !returnParams.has('orderId')
    && isInitialLineIdentityCallback(window.location.search);
  // The head marker covers first paint. Confirm the initial identity callback
  // before any async startup work so it remains hidden through LIFF/profile sync.
  if (shouldResumeInitialIdentityCallback || lineOaHandoffRequested) {
    setCallbackBootstrapHold(true);
  }
  await initializeDeferredLoginQaSession();
  // A valid OA handoff is the authoritative return path. Do not let a stale
  // auth-entry session hijack startup and reset the bracelet to Step 1.
  if (lineOaHandoffRequested) clearAutoAuthEntryState();
  const autoAuthEntryRecovery = (lineOaHandoffRequested || IS_UAT_HOST)
    ? { ok: true, pending: false }
    : await recoverPendingAutoAuthEntry();
  const hasPendingAutoAuthEntryReturn = !lineOaHandoffRequested
    && autoAuthEntryRecovery.pending === true;
  const shouldOpenStep4FromUrl = !IS_UAT_MODE && (returnParams.get('step') === '4' || returnParams.has('stripe') || returnParams.has('orderId'));
  // Classify callback intent before the legacy resume branch can reset Step 3 state.
  // A valid flagged V2 callback is held until LIFF identity is available below.
  const startupRawCustomizationIntent = localStorage.getItem(CUSTOMIZATION_LOGIN_INTENT_KEY);
  const startupDeferredFeatureEnabled = isDeferredLineLoginEffectivelyEnabled();
  const startupCallbackPlan = planLineCallbackBootstrap({
    rawIntent: startupRawCustomizationIntent,
    featureEnabled: startupDeferredFeatureEnabled
  });
  const shouldResumeCustomizationStart = !returnParams.has('orderId') && startupCallbackPlan.kind === 'legacy';
  const shouldHoldForDeferredCallback = !returnParams.has('orderId')
    && (startupCallbackPlan.kind === 'v2-wait-for-identity' || startupCallbackPlan.kind === 'v2-restore-before-reset');
  const shouldHoldForFriendshipResume = !returnParams.has('orderId')
    && hasLineOaFriendshipResumePending();
  const shouldHoldForCallbackBootstrap = shouldResumeInitialIdentityCallback
    || lineOaHandoffRequested
    || shouldHoldForDeferredCallback
    || shouldHoldForFriendshipResume
    || hasPendingAutoAuthEntryReturn;
  const hasValidCustomizationResume = !deferredLoginQaActivationAttempted
    && (shouldResumeInitialIdentityCallback || lineOaHandoffRequested || shouldResumeCustomizationStart || shouldHoldForCallbackBootstrap);
  const shouldStartFreshCustomization = !shouldOpenStep4FromUrl && !hasValidCustomizationResume;
  progressiveStartupEligible = shouldStartFreshCustomization
    && !shouldHoldForCallbackBootstrap
    && !shouldOpenStep4FromUrl;
  // A cross-context V2 callback must apply validated handoff continuity before
  // the first analytics event can create a replacement browser session.
  const deferAnalyticsUntilCallbackRestore = shouldHoldForDeferredCallback || shouldResumeLineOaHandoff;
  setCallbackBootstrapHold(shouldHoldForCallbackBootstrap);
  startupOrderReturnInProgress = shouldOpenStep4FromUrl;

  // Show loading overlay during LIFF boot
  const loader = document.getElementById('liffLoadingOverlay');
  if (loader) loader.style.display = 'flex';

  // A public/manual entry is deliberately a new design session. Only a bounded
  // active LINE callback/resume context may load prior customization state.
  if (shouldResumeInitialIdentityCallback && !shouldResumeLineOaHandoff) {
    // Initial identity callbacks must never revive a stale bracelet. The marker
    // is recognized before UI rendering, then the callback resumes a clean Step 1.
    resetCustomizationSessionForFreshEntry();
  } else if (shouldStartFreshCustomization) {
    resetCustomizationSessionForFreshEntry();
  } else {
    loadPersistedState();
  }
  if (shouldOpenStep4FromUrl) {
    if (returnParams.has('orderId')) {
      clearCustomizationLoginIntent();
    }
    State.currentStep = 4;
    State.landingDismissed = true;
  } else if (shouldResumeCustomizationStart) {
    customizationResumeInProgress = true;
    State.currentStep = 1;
    State.landingDismissed = true;
    persistLandingDismissed();
    resetStep3DesignState('customization-login-resume');
    setLiffLoadingMessage('เข้าสู่ระบบสำเร็จ กำลังพาไปเริ่มออกแบบ...');
  } else if (shouldHoldForDeferredCallback || hasPendingAutoAuthEntryReturn) {
    // Preserve pre-login canonical state until the V2/auth-entry recovery
    // controller has verified LINE identity and reconciled the handoff below.
  } else if (!shouldStartFreshCustomization && !shouldResumeLineOaHandoff && !shouldPreserveForLineOaHandoff) {
    resetStep3DesignState('normal-startup', { resetToStep1WhenPastDesign: true });
  }
  if ((shouldHoldForCallbackBootstrap || customizationResumeInProgress) && !lineOaHandoffRequested) {
    armStartupAuthRecovery();
  }
  syncShellVisibility();
  // The landing CTA must be interactive before LIFF and catalog bootstrapping finish.
  // Its handler waits for this bootstrap promise and continues the original first tap.
  setupLandingEvents();
  setupProgressiveStep1AuthEvents();
  if (returnParams.get('instagram_start') === '1') {
    // Consume the one-shot entry flag before starting so refreshes cannot
    // repeatedly trigger the designer flow.
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('instagram_start');
    window.history.replaceState({}, document.title, cleanUrl.toString());
    window.requestAnimationFrame(() => DOM.btnLandingLogin?.click());
  }
  if (!deferAnalyticsUntilCallbackRestore) {
    initAnalytics();
    if (!State.landingDismissed) {
      trackAnalyticsEvent('landing_view');
    } else if (State.currentStep >= 1 && State.currentStep <= 4) {
      trackStepView(State.currentStep);
      if (State.currentStep < 4) {
        trackMetaViewContent();
        void trackTikTokViewContent();
      }
    }
  }
  
  // Auto-login/bypass for testing
  if (urlParams.has('mock') || urlParams.has('bypass') || urlParams.has('dev') || window.navigator.webdriver) {
    if (!State.ownerName) {
      State.ownerName = "Somchai";
    }
    if (DOM.braceletOwnerName) {
      DOM.braceletOwnerName.value = State.ownerName;
    }
  }
  
  // Initialise step UI components
  initWristSizeGrid();
  initBeadSizeOptions();
  initCharmSelection();
  initCatalogFilters();
  
  // Setup Event Listeners
  setupNavigationEvents();
  setupDesignerEvents();
  setupModalEvents();
  setupShippingFormEvents();

  // Catalog data and its images are needed for Step 3, not for the initial wrist-size step.
  // Start the shared-data work immediately, but keep it off the mobile authentication/Step 1 path.
  startCustomerCatalogWarmup();

  await startLineBootstrap();
  clearOAuthQueryParams();
  let restored = null;
  if (!hasPendingAutoAuthEntryReturn
    && !lineOaHandoffRequested
    && State.currentStep > 1
    && requiresLineLoginForCustomization()
    && !getRequestedOrderId()
    && !startupOrderReturnInProgress
    && !returnParams.has('stripe')) {
    const resumedIdentityVerified = await verifyExplicitLineIdentity();
    if (!resumedIdentityVerified) {
      lineIdentityFailureCode = 'LINE_ID_TOKEN_REJECTED';
      State.currentStep = 1;
      State.landingDismissed = true;
      persistLandingDismissed();
      syncShellVisibility();
      setStep1AuthStatus('failed');
    }
  }
  if (shouldResumeLineOaHandoff) {
    const resumed = await resumeLineOaHandoffReturn(lineOaHandoffToken);
    restored = { ok: resumed, reason: resumed ? '' : 'line_oa_resume_failed' };
    if (!resumed && State.currentStep !== 3) {
      await restoreDeferredCallbackDesignToStep3Fallback();
    }
  } else if (shouldPreserveForLineOaHandoff) {
    // An invalid/expired OA token must not erase a valid local design. Keep the
    // customer's Step 3 state and fail closed instead of resetting to Landing.
    if (State.currentStep === 3) {
      State.landingDismissed = true;
      persistLandingDismissed();
      syncShellVisibility();
    }
  } else if (hasPendingAutoAuthEntryReturn) {
    const autoAuthEntryReturn = await handleAutoAuthEntryReturn();
    if (autoAuthEntryReturn.ok) {
      restored = { ok: true };
      State.currentStep = 2;
      State.landingDismissed = true;
      persistLandingDismissed();
      syncShellVisibility();
      trackAnalyticsEvent('line_callback_resume', { method: 'auth_entry' });
      trackStepView(2);
    } else {
      State.currentStep = 1;
      State.landingDismissed = true;
      persistLandingDismissed();
      syncShellVisibility();
      setStep1AuthStatus('failed');
    }
  } else if (shouldResumeInitialIdentityCallback) {
    if (isLineIdentityAvailable()) {
      State.currentStep = 1;
      State.landingDismissed = true;
      persistLandingDismissed();
      clearInitialLineIdentityCallbackMarker();
    } else {
      console.warn('[uat-line-identity]', { reason: lineIdentityFailureCode || 'INITIAL_IDENTITY_UNAVAILABLE' });
      setStep1AuthStatus('required');
    }
  } else if (shouldHoldForDeferredCallback) {
    restored = await restoreDeferredLineCallbackBeforeReset(startupRawCustomizationIntent);
    const handoffToken = parseCustomizationLoginIntent(startupRawCustomizationIntent)?.handoffToken;
    const restoreAlreadyApplied = Boolean(handoffToken && lineCallbackRestoreGuard.has(handoffToken));
    if (!restored?.ok && restored?.reason === 'handoff_not_found') {
      resetCustomizationSessionForFreshEntry();
    } else if (!restored?.ok && !restoreAlreadyApplied) {
      await restoreDeferredCallbackDesignToStep3Fallback();
    }
  } else {
    restoreCustomizationIntentAfterLogin();
    const resumedFriendship = await resumeLineOaFriendshipAfterReturn();
    if (shouldHoldForFriendshipResume && !resumedFriendship && State.currentStep !== 3) {
      await restoreDeferredCallbackDesignToStep3Fallback();
    }
  }

  await loadOrderDetailFromUrlIfNeeded();
  await handleStripeReturnIfNeeded();
  if (deferAnalyticsUntilCallbackRestore) {
    initAnalytics();
    if (restored?.ok) {
      trackAnalyticsEvent('line_callback_resume');
      if (restored.lineOaFriendshipVerified) trackVerifiedLineOaConnection();
    }
    if (State.currentStep >= 1 && State.currentStep <= 4) {
      trackStepView(State.currentStep);
      if (State.currentStep < 4) {
        trackMetaViewContent();
        void trackTikTokViewContent();
      }
    }
  }
  
  // Perform the first render without waiting for catalog hydration.
  await renderApp();
  // The one-transition friendship grant is consumed only after the final
  // startup render, so nested Step 4 render paths cannot repeat the check.
  lineOaFriendshipVerifiedForStep4 = false;
  // Release the visual hold only after the final callback outcome has been
  // rendered. This avoids exposing landing/default steps between LIFF return
  // and the restored Step 4 (or the safe Step 3 fallback).
  setCallbackBootstrapHold(false);
  if (startupOrderReturnInProgress) {
    startupOrderReturnInProgress = false;
    if (loader) loader.style.display = 'none';
  }
  if (customizationResumeInProgress) {
    await completeCustomizationStartResume();
  }
  resolveCustomerStartupBootstrap();
  seedCatalogFromBundledFiles();
  startCustomerCatalogWarmup();
  bindCustomerCatalogRefreshEvents();
  initLandingSocialProof();
  } catch (error) {
    console.error('Customer startup bootstrap failed.', error);
    rejectCustomerStartupBootstrap(error);
    resetLandingStartAfterFailure('');
    if (DOM.liffLoadingOverlay) DOM.liffLoadingOverlay.style.display = 'none';
    lineOaFriendshipVerifiedForStep4 = false;
    setCallbackBootstrapHold(false);
  }
});

function withTimeout(promise, ms, label) {
  let timeoutId;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = window.setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
  });

  return Promise.race([promise, timeoutPromise])
    .finally(() => {
      window.clearTimeout(timeoutId);
    });
}

function markStartupPerformance(stage) {
  if (typeof performance === 'undefined' || typeof performance.mark !== 'function') return;
  const markName = `lucky_startup_${stage}`;
  performance.mark(markName);
  if (STARTUP_PERFORMANCE_DEBUG) {
    console.debug(`[startup] ${stage}`, Math.round(performance.now()));
  }
}

function normalizePlannerBannerColor(value, fallback) {
  const normalized = String(value || '').trim();
  return PLANNER_BANNER_HEX_PATTERN.test(normalized) ? normalized.toLowerCase() : fallback;
}

function normalizePlannerBannerSettings(settings = {}) {
  const enabled = settings?.planner_banner_enabled === true
    || String(settings?.planner_banner_enabled || '').trim().toLowerCase() === 'true';
  const message = typeof settings?.planner_banner_message === 'string'
    ? settings.planner_banner_message.slice(0, PLANNER_BANNER_MAX_MESSAGE_LENGTH).trimEnd()
    : PLANNER_BANNER_DEFAULTS.message;
  return {
    enabled,
    message,
    backgroundColor: normalizePlannerBannerColor(settings?.planner_banner_background, PLANNER_BANNER_DEFAULTS.backgroundColor),
    textColor: normalizePlannerBannerColor(settings?.planner_banner_text_color, PLANNER_BANNER_DEFAULTS.textColor)
  };
}

function renderPlannerBanner() {
  const banner = document.getElementById('plannerBanner');
  if (!banner) return;
  const config = State.plannerBanner || PLANNER_BANNER_DEFAULTS;
  const text = document.getElementById('plannerBannerText');
  const isVisible = config.enabled === true && typeof config.message === 'string' && config.message.trim().length > 0;
  banner.hidden = !isVisible;
  if (!isVisible) {
    if (text) text.textContent = '';
    return;
  }
  if (text) text.textContent = config.message;
  banner.style.backgroundColor = config.backgroundColor;
  banner.style.color = config.textColor;
  banner.setAttribute('aria-label', config.message);
}

function applySharedCustomerSettings(sharedSettings) {
  // Only an EXPLICIT Lumi flag may hide the CTA. When /api/settings is unavailable the shared
  // default payload (no lumi key) is returned, and that must leave the CTA visible rather than
  // blanking the centre of the bracelet.
  lumiFeatureEnabled = (sharedSettings && ('lumiEnabled' in sharedSettings || 'lumi_enabled' in sharedSettings))
    ? isLumiEnabled(sharedSettings)
    : null;
  if (State.currentStep === 3) renderLumiStep3Entry();
  State.discountEnabled = sharedSettings?.discountEnabled === undefined
    ? sharedSettings?.showDiscountBanner !== false
    : sharedSettings.discountEnabled !== false;
  State.globalDiscountPercent = Number.isFinite(Number(sharedSettings?.globalDiscountPercent))
    ? Math.max(0, Math.min(100, Number(sharedSettings.globalDiscountPercent)))
    : 20;
  State.showDiscountBanner = State.discountEnabled && sharedSettings?.showDiscountBanner !== false;
  State.catalogBadgePresets = Array.isArray(sharedSettings?.catalogBadgePresets)
    ? sharedSettings.catalogBadgePresets
    : [];
  State.catalogItemBadges = sharedSettings?.catalogItemBadges && typeof sharedSettings.catalogItemBadges === 'object'
    ? sharedSettings.catalogItemBadges
    : {};
  State.plannerBanner = normalizePlannerBannerSettings(sharedSettings || {});
  renderPlannerBanner();
}

// ------------------------------------------------- Step 3 catalog caches (Step 2 -> 3 performance)
// First-paint catalog availability. The Step 2 -> Step 3 transition must never block on /api/*: use
// whatever the startup warmup already fetched, then the bundled deployment catalog, and only then
// wait for the fast same-origin static seed. The authoritative /api refresh always runs afterwards.
// ---------------------------------------------------------------- Landing social proof
// The displayed number is an owner-managed editorial value stored in app_settings.
// It is not derived from live sales or used as an independently verified business metric.
function initLandingSocialProof() {
  const section = document.getElementById('landingSocialProof');
  if (!section) return;
  const countEl = document.getElementById('landingSocialProofCount');
  const customizationCountEl = document.getElementById('landingCustomizationCount');
  const thumbsEl = document.getElementById('landingSocialProofThumbs');
  const renderCount = (value, { updateVisible = true } = {}) => {
    if (!Number.isFinite(value) || value < 0) return;
    const formatted = Math.round(value).toLocaleString('en-US');
    if (countEl) countEl.textContent = formatted;
    if (customizationCountEl && updateVisible) {
      const strongEl = customizationCountEl.querySelector('strong');
      if (strongEl) strongEl.textContent = formatted;
      customizationCountEl.setAttribute('aria-label', `มีผู้ออกแบบแล้ว ${formatted} เส้น`);
    }
  };
  // Owner-authorised publication (2026-10-11): the strip shows the four newest eligible bracelet
  // previews supplied by /api/social-proof. The payload is treated as untrusted input: only bounded
  // inline image data URLs are accepted, so the endpoint can never inject a remote URL, a tracking
  // pixel, an oversized document or any markup into the landing page. Anything else leaves the slot
  // empty (the CSS pastel-circle fallback), and a failed image removes itself instead of showing a
  // broken thumbnail. No customer detail is ever rendered - the images are bracelet renders only.
  const renderThumbs = (images) => {
    if (!thumbsEl) return;
    const slots = [...thumbsEl.querySelectorAll('.sp-thumb')];
    slots.forEach((slot, index) => {
      const raw = Array.isArray(images) ? images[index] : '';
      const src = typeof raw === 'string' && raw.startsWith('data:image/') && raw.length <= 640000 ? raw : '';
      const existing = slot.querySelector('img');
      if (!src) {
        if (existing) existing.remove();
        return;
      }
      if (existing) {
        if (existing.getAttribute('src') !== src) existing.setAttribute('src', src);
        return;
      }
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', () => img.remove(), { once: true });
      img.src = src;
      slot.appendChild(img);
    });
  };
  renderCount(LANDING_BRACELET_COUNT_FALLBACK, { updateVisible: false });
  fetch('/api/settings', { cache: 'no-store' })
    .then((response) => (response.ok ? response.json() : Promise.reject(new Error('HTTP ' + response.status))))
    .then((settings) => {
      const count = normalizeLandingBraceletCount(settings?.landingBraceletCount);
      if (count !== null) renderCount(count);
    })
    .catch((error) => {
      customizationCountEl?.setAttribute('aria-label', 'ไม่สามารถโหลดจำนวนผู้ออกแบบได้');
      console.warn('[landing] bracelet count unavailable; keeping the loading placeholder.', error);
    });
  // Social proof images remain independent of the manually managed count.
  fetch('/api/social-proof', { cache: 'no-store' })
    .then((response) => (response.ok ? response.json() : Promise.reject(new Error('HTTP ' + response.status))))
    .then((payload) => {
      const images = Array.isArray(payload?.recentBracelets)
        ? payload.recentBracelets.map((entry) => (typeof entry === 'string' ? entry : entry?.image)).filter((src) => typeof src === 'string' && src.startsWith('data:image/'))
        : [];
      if (images.length) renderThumbs(images);
    })
    .catch((error) => {
      console.warn('[landing] social proof unavailable; keeping safe defaults.', error);
    });
}
function ensureStep3CatalogCaches() {
  if (!legacyCharmCatalogCache.length) legacyCharmCatalogCache = CHARM_CATALOG.slice();
  startCustomerCatalogWarmup();
  bindCustomerCatalogRefreshEvents();
  if (STONES.length > 0) return Promise.resolve(true);
  return seedCatalogFromBundledFiles();
}
function step3CatalogSignatures() {
  return {
    stones: JSON.stringify(STONES),
    charms: JSON.stringify(legacyCharmCatalogCache),
    spacers: JSON.stringify(spacerCatalogCache)
  };
}
// Performance: only the ACTIVE designer category is built; inactive categories are hydrated when
// their tab is first opened (see setActiveCatalogSection).
function renderActiveCharmSpacerSection() {
  if (State.activeCatalogSection === 'charms') renderCharmOptions();
  else if (State.activeCatalogSection === 'spacer') renderSpacerOptions();
}
function refreshCustomerCatalog({ includeLayoutOrder = false, renderStep3AfterRefresh = false } = {}) {
  if (customerCatalogRefreshPromise) return customerCatalogRefreshPromise;

  const tasks = [
    refreshCatalog(),
    refreshCharmCatalog(),
    refreshCustomerSpacerCatalog()
  ];
  if (includeLayoutOrder) tasks.push(refreshCatalogLayoutOrder(), getSharedSettings());

  const pending = Promise.all(tasks).then((results) => {
    const sharedSettings = includeLayoutOrder ? results[4] : null;
    if (sharedSettings) applySharedCustomerSettings(sharedSettings);
    customerCatalogLastRefreshAt = Date.now();
    // Repaint only the current designer; selected bracelet state remains intact.
    if (renderStep3AfterRefresh && State.currentStep === 3) renderStep3();
    return true;
  });

  customerCatalogRefreshPromise = pending.finally(() => {
    customerCatalogRefreshPromise = null;
  });
  return customerCatalogRefreshPromise;
}

function requestCustomerCatalogRefresh({ renderStep3AfterRefresh = false, force = false } = {}) {
  if (customerCatalogRefreshPromise) return customerCatalogRefreshPromise;
  if (!force && Date.now() - customerCatalogLastRefreshAt < CUSTOMER_CATALOG_RESUME_DEBOUNCE_MS) return Promise.resolve(false);
  return refreshCustomerCatalog({ renderStep3AfterRefresh });
}

function startCustomerCatalogWarmup() {
  if (customerCatalogStartupPromise) return customerCatalogStartupPromise;

  customerCatalogStartupPromise = refreshCustomerCatalog({ includeLayoutOrder: true })
    .then(() => {
      markStartupPerformance('T6_catalog_ready');
      return true;
    }).catch((error) => {
      // Keep Step 1 available when shared catalog persistence is slow or unavailable.
      console.warn('Customer catalog warmup failed; catalog fallbacks remain available.', error);
      return false;
    });

  return customerCatalogStartupPromise;
}

function refreshCustomerCatalogForStep3Entry() {
  requestCustomerCatalogRefresh({ renderStep3AfterRefresh: true, force: true })
    .catch((error) => console.warn('Customer catalog Step 3 refresh failed; keeping current design.', error));
}

function bindCustomerCatalogRefreshEvents() {
  if (customerCatalogRefreshEventsBound) return;
  customerCatalogRefreshEventsBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || State.currentStep < 3 || State.currentStep > 4) return;
    requestCustomerCatalogRefresh({ renderStep3AfterRefresh: State.currentStep === 3 })
      .catch((error) => console.warn('Customer catalog resume refresh failed; keeping current design.', error));
  });
}
function createAnalyticsSessionId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `lcs_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

function createAnalyticsVisitorId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  if (!window.crypto?.getRandomValues) return '';
  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return Array.from(bytes, (byte, index) => {
    const separator = [4, 6, 8, 10].includes(index) ? '-' : '';
    return `${separator}${byte.toString(16).padStart(2, '0')}`;
  }).join('');
}

function getAnalyticsPlatformGuess(source = {}) {
  const joined = [
    source.utm_source,
    source.utm_medium,
    source.referrer,
    navigator.userAgent
  ].join(' ').toLowerCase();
  if (joined.includes('line')) return 'line';
  if (joined.includes('facebook') || joined.includes('fb_iab') || joined.includes('fban')) return 'facebook';
  if (joined.includes('instagram')) return 'instagram';
  if (joined.includes('tiktok')) return 'tiktok';
  if (joined.includes('google')) return 'google';
  if (!source.utm_source && !source.referrer) return 'direct';
  return source.utm_source ? String(source.utm_source).toLowerCase() : 'unknown';
}

function getCurrentAnalyticsSource() {
  const params = new URLSearchParams(window.location.search);
  const source = {
    utm_source: params.get('utm_source') || '',
    utm_medium: params.get('utm_medium') || '',
    utm_campaign: params.get('utm_campaign') || '',
    utm_content: params.get('utm_content') || '',
    utm_term: params.get('utm_term') || '',
    referrer: document.referrer || '',
    landing_url: window.location.href,
    user_agent: navigator.userAgent || ''
  };
  source.platform_guess = getAnalyticsPlatformGuess(source);
  return source;
}

function readMetaAttribution() {
  try {
    return normalizeMetaAttribution(JSON.parse(localStorage.getItem(META_ATTRIBUTION_STORAGE_KEY) || 'null'));
  } catch {
    return null;
  }
}

function captureAndPersistMetaAttribution({ hydrateOnly = false } = {}) {
  try {
    const capture = captureMetaAttribution({ href: window.location.href, referrer: document.referrer, cookieString: document.cookie, now: Date.now() });
    metaAttribution = updateMetaAttribution(metaAttribution || readMetaAttribution() || {}, capture, { updateLastTouch: !hydrateOnly });
    localStorage.setItem(META_ATTRIBUTION_STORAGE_KEY, JSON.stringify(metaAttribution));
  } catch {
    // Attribution persistence is best-effort and must never block customization or checkout.
  }
}

function readTikTokAttribution() {
  try {
    return normalizeTikTokAttribution(JSON.parse(localStorage.getItem(TIKTOK_ATTRIBUTION_STORAGE_KEY) || 'null'));
  } catch {
    return null;
  }
}

function captureAndPersistTikTokAttribution({ hydrateOnly = false } = {}) {
  try {
    const capture = captureTikTokAttribution({ href: window.location.href, referrer: document.referrer, cookieString: document.cookie, now: Date.now() });
    tiktokAttribution = updateTikTokAttribution(tiktokAttribution || readTikTokAttribution() || {}, capture, { updateLastTouch: !hydrateOnly });
    localStorage.setItem(TIKTOK_ATTRIBUTION_STORAGE_KEY, JSON.stringify(tiktokAttribution));
  } catch {
    // Attribution persistence is best-effort and must never block customization or checkout.
  }
}

function readAnalyticsFunnelStageKeys() {
  try {
    const stored = JSON.parse(localStorage.getItem(ANALYTICS_FUNNEL_STAGE_KEYS_KEY) || '[]');
    return new Set(Array.isArray(stored) ? stored.filter((value) => typeof value === 'string' && value.length <= 180) : []);
  } catch {
    return new Set();
  }
}

function persistAnalyticsSessionState() {
  try {
    if (analyticsSessionId) localStorage.setItem(ANALYTICS_SESSION_ID_KEY, analyticsSessionId);
    if (analyticsStartedAt) localStorage.setItem(ANALYTICS_STARTED_AT_KEY, analyticsStartedAt);
    if (analyticsLastSeenAt) localStorage.setItem(ANALYTICS_LAST_SEEN_AT_KEY, analyticsLastSeenAt);
    if (analyticsCurrentStage) localStorage.setItem(ANALYTICS_CURRENT_STAGE_KEY, analyticsCurrentStage);
    localStorage.setItem(ANALYTICS_FUNNEL_STAGE_KEYS_KEY, JSON.stringify(Array.from(analyticsFunnelStageKeys).slice(-24)));
  } catch {
    // Analytics persistence is best-effort and must never block customization.
  }
}

function getAnalyticsAttributionFromContinuity(continuity) {
  const attribution = continuity?.attribution || {};
  const source = {
    utm_source: attribution.source || '',
    utm_medium: attribution.medium || '',
    utm_campaign: attribution.campaign || '',
    utm_content: attribution.content || '',
    utm_term: attribution.term || '',
    referrer: '',
    landing_url: '',
    user_agent: navigator.userAgent || '',
    platform_guess: attribution.platform || ''
  };
  if (!source.platform_guess) source.platform_guess = getAnalyticsPlatformGuess(source);
  return source;
}

function applyDeferredLineAuthAnalyticsContinuity(rawContinuity) {
  const continuity = normalizeAnalyticsContinuity(rawContinuity, { now: Date.now() });
  if (!continuity) return false;
  const currentLastSeen = Date.parse(analyticsLastSeenAt || localStorage.getItem(ANALYTICS_LAST_SEEN_AT_KEY) || '');
  const incomingLastSeen = Date.parse(continuity.lastSeenAt);
  const hasNewerActiveSession = analyticsSessionId
    && analyticsSessionId !== continuity.sessionId
    && Number.isFinite(currentLastSeen)
    && Date.now() - currentLastSeen < ANALYTICS_SESSION_TIMEOUT_MS
    && currentLastSeen > incomingLastSeen;
  if (hasNewerActiveSession) return false;

  analyticsSessionId = continuity.sessionId;
  analyticsVisitorId = continuity.visitorId;
  analyticsStartedAt = continuity.startedAt;
  analyticsLastSeenAt = new Date().toISOString();
  analyticsFirstSource = getAnalyticsAttributionFromContinuity(continuity);
  analyticsCurrentStage = '';
  analyticsFunnelStageKeys = readAnalyticsFunnelStageKeys();
  try {
    localStorage.setItem(ANALYTICS_VISITOR_ID_KEY, analyticsVisitorId);
    localStorage.setItem(ANALYTICS_SOURCE_KEY, JSON.stringify(analyticsFirstSource));
  } catch {
    // The server handoff still restores the canonical design if browser storage is unavailable.
  }
  persistAnalyticsSessionState();
  return true;
}

function initAnalytics() {
  captureAndPersistMetaAttribution();
  window.setTimeout(() => captureAndPersistMetaAttribution({ hydrateOnly: true }), 1200);
  captureAndPersistTikTokAttribution();
  window.setTimeout(() => captureAndPersistTikTokAttribution({ hydrateOnly: true }), 1200);
  if (IS_UAT_MODE) return;
  void initializeTikTokPixel();
  try {
    const resolvedSession = resolveAnalyticsSession({
      sessionId: analyticsSessionId || localStorage.getItem(ANALYTICS_SESSION_ID_KEY) || '',
      startedAt: analyticsStartedAt || localStorage.getItem(ANALYTICS_STARTED_AT_KEY) || '',
      lastSeenAt: analyticsLastSeenAt || localStorage.getItem(ANALYTICS_LAST_SEEN_AT_KEY) || '',
      createSessionId: createAnalyticsSessionId
    });
    analyticsSessionId = resolvedSession.sessionId;
    analyticsStartedAt = resolvedSession.startedAt;
    analyticsLastSeenAt = resolvedSession.lastSeenAt;
    analyticsVisitorId = localStorage.getItem(ANALYTICS_VISITOR_ID_KEY) || createAnalyticsVisitorId();
    if (analyticsVisitorId) localStorage.setItem(ANALYTICS_VISITOR_ID_KEY, analyticsVisitorId);

    const storedSource = localStorage.getItem(ANALYTICS_SOURCE_KEY);
    analyticsFirstSource = storedSource ? JSON.parse(storedSource) : null;
    if (!analyticsFirstSource) {
      analyticsFirstSource = getCurrentAnalyticsSource();
      localStorage.setItem(ANALYTICS_SOURCE_KEY, JSON.stringify(analyticsFirstSource));
    }
    localStorage.setItem(ANALYTICS_LATEST_SOURCE_KEY, JSON.stringify(getCurrentAnalyticsSource()));
    analyticsCurrentStage = resolvedSession.continued
      ? (localStorage.getItem(ANALYTICS_CURRENT_STAGE_KEY) || '')
      : '';
    analyticsFunnelStageKeys = resolvedSession.continued ? readAnalyticsFunnelStageKeys() : new Set();
    persistAnalyticsSessionState();

    // TURN 10.2: the `page_hidden` beacon was removed. Nothing consumed it - it was searched across
    // app.js, server.js, crm.js, the Supabase SQL/RPC files and the tests, and the only reader was a
    // benchmark oracle. The session row already carries `last_seen_at` from the heartbeat and from
    // every funnel event, which is what the dashboard's active-session window uses, so hiding the tab
    // no longer needs its own write (see reports/production/turn10/turn10-2-event-dependency-audit.md).
    // The hide cycle is still used for something useful: a last-chance flush of the pending design
    // summary, so a customer who abandons Step 3 mid-burst is not lost. That is one row for the whole
    // burst, where the retired per-bead stream wrote one row per tap.
    // TURN 10.3: `visibilitychange` is handled as well as `pagehide`, because iOS Safari fires the former
    // reliably when the customer switches apps or locks the phone but does not always fire the latter. Both
    // use the beacon transport, and the second one finds an empty accumulator, so the pair costs at most one
    // extra request in the worst case and never a duplicate summary.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushAnalyticsDesignSummary('hidden', { beacon: true });
    });
    window.addEventListener('pagehide', () => {
      flushAnalyticsDesignSummary('page_hide', { beacon: true });
    });
    window.addEventListener('error', (event) => {
      const target = event.target;
      if (target && target.tagName === 'IMG') {
        trackAnalyticsEvent('image_load_error', {
          source: target.getAttribute('src') || '',
          message: 'Image failed to load'
        });
        return;
      }
      trackAnalyticsEvent('javascript_error', {
        message: event.message || '',
        stack: event.error?.stack || '',
        source: event.filename || ''
      });
    }, true);
    window.addEventListener('unhandledrejection', (event) => {
      trackAnalyticsEvent('unhandled_promise_rejection', {
        message: event.reason?.message || String(event.reason || ''),
        stack: event.reason?.stack || ''
      });
    });

    window.clearInterval(analyticsHeartbeatTimer);
    analyticsHeartbeatTimer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      trackAnalyticsEvent('session_heartbeat', { current_step: State.currentStep });
    }, ANALYTICS_HEARTBEAT_MS);
  } catch (error) {
    console.warn('Analytics init skipped.', error);
  }
}

function getAnalyticsOrderFields() {
  return {
    analyticsSessionId: analyticsSessionId || localStorage.getItem(ANALYTICS_SESSION_ID_KEY) || '',
    analyticsVisitorId: analyticsVisitorId || localStorage.getItem(ANALYTICS_VISITOR_ID_KEY) || '',
    analyticsSource: analyticsFirstSource || getCurrentAnalyticsSource(),
    metaAttribution: normalizeMetaAttribution(metaAttribution || readMetaAttribution() || {}),
    tiktokAttribution: normalizeTikTokAttribution(tiktokAttribution || readTikTokAttribution() || {}),
    analyticsSchemaVersion: 2,
    analyticsFunnelVersion: 2
  };
}

function sendAnalyticsPayload(payload, { beacon = false } = {}) {
  if (IS_UAT_MODE) return;
  try {
    const body = JSON.stringify(payload);
    if (beacon && navigator.sendBeacon) {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon('/api/analytics/event', blob);
      return;
    }
    fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: beacon
    }).catch(() => {});
  } catch {
    // Analytics must never block the customer flow.
  }
}

// TURN 10.2: accumulate the design edits of one burst and emit a single `design_summary` event, instead
// of one analytics row per bead, charm or category change. Flushed when the customer leaves Step 3, when
// checkout starts, when Lucky's design is accepted, and after a quiet period so a session that never
// reaches Step 4 still reports (never relying on unload alone).
function recordAnalyticsDesignItem(itemType, itemId, sizeMm = null) {
  const safeType = String(itemType || 'stone');
  const safeId = String(itemId || '').trim();
  if (!safeId) return;
  const key = `${safeType}:${safeId}:${sizeMm ?? ''}`;
  const current = analyticsDesignAccumulator.items.get(key);
  if (current) current.count += 1;
  else analyticsDesignAccumulator.items.set(key, { itemType: safeType, itemId: safeId, sizeMm: sizeMm ?? null, count: 1 });
  scheduleAnalyticsDesignFlush();
}

function recordAnalyticsDesignCategory(category, section = 'stones') {
  const label = String(category || section || '').trim();
  if (!label) return;
  analyticsDesignAccumulator.categories.set(label, (analyticsDesignAccumulator.categories.get(label) || 0) + 1);
  scheduleAnalyticsDesignFlush();
}

function scheduleAnalyticsDesignFlush() {
  if (!analyticsDesignAccumulator.startedAt) analyticsDesignAccumulator.startedAt = Date.now();
  if (!analyticsDesignAccumulator.summaryId) analyticsDesignAccumulator.summaryId = createAnalyticsSummaryId();
  window.clearTimeout(analyticsDesignAccumulator.timer);
  // Debounce, but never beyond the maximum wait measured from the first pending edit.
  const elapsedMs = Date.now() - analyticsDesignAccumulator.startedAt;
  const delayMs = Math.max(0, Math.min(ANALYTICS_DESIGN_FLUSH_MS, ANALYTICS_DESIGN_MAX_WAIT_MS - elapsedMs));
  analyticsDesignAccumulator.timer = window.setTimeout(() => {
    analyticsDesignAccumulator.timer = null;
    flushAnalyticsDesignSummary();
  }, delayMs);
}

// TURN 10.3: the payload is built once here rather than through trackAnalyticsEvent, so a failed delivery can
// be retried with the SAME summary_id. A retry that arrives after the original has been stored is dropped by
// the backend's idempotency check instead of being counted twice.
function deliverDesignSummary(payload, attempt = 0) {
  if (IS_UAT_MODE) return;
  try {
    fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
    }).then((response) => {
      if (response.ok || attempt >= 1) return;
      window.setTimeout(() => deliverDesignSummary(payload, attempt + 1), ANALYTICS_DESIGN_RETRY_MS);
    }).catch(() => {
      if (attempt >= 1) return;
      window.setTimeout(() => deliverDesignSummary(payload, attempt + 1), ANALYTICS_DESIGN_RETRY_MS);
    });
  } catch {
    // Analytics must never block the customer flow.
  }
}

function flushAnalyticsDesignSummary(reason = null, options = {}) {
  if (!analyticsDesignAccumulator.items.size && !analyticsDesignAccumulator.categories.size) return;
  const elapsedMs = analyticsDesignAccumulator.startedAt ? Date.now() - analyticsDesignAccumulator.startedAt : 0;
  const items = [...analyticsDesignAccumulator.items.values()];
  const categories = [...analyticsDesignAccumulator.categories.entries()].map(([category, count]) => ({ category, count }));
  const summaryId = analyticsDesignAccumulator.summaryId || createAnalyticsSummaryId();
  analyticsDesignAccumulator.items.clear();
  analyticsDesignAccumulator.categories.clear();
  window.clearTimeout(analyticsDesignAccumulator.timer);
  analyticsDesignAccumulator.timer = null;
  analyticsDesignAccumulator.startedAt = null;
  analyticsDesignAccumulator.summaryId = null;
  const resolvedReason = reason || (elapsedMs >= ANALYTICS_DESIGN_MAX_WAIT_MS ? 'idle_max_wait' : 'idle');
  // Flushing on `pagehide` uses the beacon transport, so the summary survives a tab that is closed
  // mid-Step-3. The design burst is never dependent on unload alone: the idle timer and the Step 4 /
  // checkout / Lucky boundaries all report it independently.
  const properties = {
    reason: resolvedReason,
    summary_id: summaryId,
    added_total: items.reduce((sum, entry) => sum + entry.count, 0),
    items,
    categories,
    bead_size: String(State.beadSize || '')
  };
  const payload = buildAnalyticsPayload('design_summary', properties);
  if (!payload) return;
  if (options.beacon) {
    // The page is going away, so the payload is handed to the beacon transport; a retry would never run.
    sendAnalyticsPayload(payload, { beacon: true });
    return;
  }
  deliverDesignSummary(payload);
}

// TURN 10.3: the wire payload is built by its own function so the design-summary path can retry the EXACT
// payload - same session identity, same attribution, same `summary_id` - without re-entering the funnel
// bookkeeping. `trackAnalyticsEvent` keeps the bookkeeping and calls this.
function buildAnalyticsPayload(eventName, properties = {}) {
  if (IS_UAT_MODE) return null;
  if (!analyticsSessionId) return null;
  const canonicalEventName = eventName === 'start_customize_click' ? 'start_design' : eventName;
  analyticsLastSeenAt = new Date().toISOString();
  persistAnalyticsSessionState();
  const safeProperties = createAnalyticsEventProperties({
    sessionId: analyticsSessionId,
    eventName: canonicalEventName,
    startedAt: analyticsStartedAt,
    currentStage: analyticsCurrentStage,
    properties
  });
  return {
    sessionId: analyticsSessionId,
    visitorId: analyticsVisitorId,
    eventName: canonicalEventName,
    step: Number(State.currentStep) || null,
    source: analyticsFirstSource || getCurrentAnalyticsSource(),
    properties: safeProperties,
    timestamp: new Date().toISOString(),
    url: window.location.href,
    orderId: properties.orderId || State.orderDetailSnapshot?.id || '',
    lineUserId: State.lineUserId || '',
    userAgent: navigator.userAgent || ''
  };
}

function trackAnalyticsEvent(eventName, properties = {}, options = {}) {
  if (IS_UAT_MODE) return;
  if (!analyticsSessionId) return;
  const canonicalEventName = eventName === 'start_customize_click' ? 'start_design' : eventName;
  const isFunnelStage = isCanonicalFunnelStage(canonicalEventName);
  if (isFunnelStage) {
    const decision = shouldTrackFunnelStage({
      trackedStageKeys: analyticsFunnelStageKeys,
      sessionId: analyticsSessionId,
      eventName: canonicalEventName
    });
    if (!decision.shouldTrack) return;
    analyticsFunnelStageKeys.add(decision.key);
    if ((ANALYTICS_STAGE_RANK[canonicalEventName] || 0) >= (ANALYTICS_STAGE_RANK[analyticsCurrentStage] || 0)) {
      analyticsCurrentStage = canonicalEventName;
    }
  }
  const payload = buildAnalyticsPayload(eventName, properties);
  if (!payload) return;
  sendAnalyticsPayload(payload, options);
}

function trackStepView(step) {
  const normalizedStep = Number(step);
  if (!normalizedStep || analyticsLastStep === normalizedStep) return;
  // TURN 10.2: leaving Step 3 for Step 4 is one of the burst boundaries, so the accumulated design
  // summary is reported before the step transition is recorded.
  if (normalizedStep === 4) flushAnalyticsDesignSummary('step_4_entry');
  const now = Date.now();
  if (analyticsLastStep && analyticsStepEnteredAt) {
    trackAnalyticsEvent('step_duration', {
      from_step: analyticsLastStep,
      to_step: normalizedStep,
      duration_ms: now - analyticsStepEnteredAt
    });
  }
  analyticsLastStep = normalizedStep;
  analyticsStepEnteredAt = now;
  trackAnalyticsEvent(`step_${normalizedStep}_view`, { current_step: normalizedStep });
}

function trackCheckoutStarted(checkoutSessionId) {
  if (!checkoutSessionId) return;
  // TURN 10.2: checkout is the last boundary that matters for the design burst.
  flushAnalyticsDesignSummary('checkout_started');
  const key = `lucky_analytics_checkout_started_${checkoutSessionId}`;
  try {
    if (sessionStorage.getItem(key) === '1') return;
    sessionStorage.setItem(key, '1');
  } catch {
    // Analytics is best-effort if storage is unavailable.
  }
  trackAnalyticsEvent('checkout_started', {
    stripeCheckoutSessionId: checkoutSessionId,
    checkout_tracking: 'stripe_session_created'
  });
}

function trackMetaEvent(eventName, parameters = {}, options = null) {
  if (IS_UAT_MODE) return false;
  try {
    if (typeof window.fbq !== 'function') return false;
    if (options) window.fbq('track', eventName, parameters, options);
    else window.fbq('track', eventName, parameters);
    return true;
  } catch {
    // Marketing tracking must never interrupt the customer or LINE flow.
    return false;
  }
}

function trackMetaViewContent() {
  const key = 'lucky_meta_view_content_sent';
  try {
    if (sessionStorage.getItem(key) === '1') return;
    sessionStorage.setItem(key, '1');
  } catch {
    // A storage-blocked browser still receives one best-effort event per execution.
  }
  trackMetaEvent('ViewContent');
}

function trackMetaInitiateCheckout(checkoutSessionId, amountTotal, currency) {
  const normalizedAmount = Number(amountTotal);
  const normalizedCurrency = String(currency || '').toUpperCase();
  if (!checkoutSessionId || !Number.isFinite(normalizedAmount) || normalizedAmount < 0 || normalizedCurrency !== 'THB') return;

  const key = `lucky_meta_initiate_checkout_${checkoutSessionId}`;
  try {
    if (sessionStorage.getItem(key) === '1') return;
    sessionStorage.setItem(key, '1');
  } catch {
    // A storage-blocked browser still receives one best-effort event per execution.
  }

  trackMetaEvent('InitiateCheckout', {
    currency: normalizedCurrency,
    value: normalizedAmount / 100
  });
}

function trackMetaPurchase(purchaseTracking) {
  const purchase = normalizeBrowserPurchaseTracking(purchaseTracking);
  if (!purchase) return false;
  const storageKey = getBrowserPurchaseStorageKey(purchase.eventId);
  try { if (localStorage.getItem(storageKey) === '1') return false; } catch {}
  const sent = trackMetaEvent('Purchase', { value: purchase.value, currency: purchase.currency }, { eventID: purchase.eventId });
  if (!sent) return false;
  try { localStorage.setItem(storageKey, '1'); } catch {}
  return true;
}

async function verifyAndTrackMetaPurchase(sessionId) {
  if (!sessionId) return false;
  try {
    const response = await fetch(`/api/stripe/purchase-tracking?session_id=${encodeURIComponent(sessionId)}`);
    return response.ok ? trackMetaPurchase(await response.json().catch(() => ({}))) : false;
  } catch {
    return false;
  }
}

function getTikTokContentParameters(extra = {}) {
  return {
    content_id: TIKTOK_PRODUCT_CONTENT_ID,
    content_name: TIKTOK_PRODUCT_CONTENT_NAME,
    content_type: TIKTOK_PRODUCT_CONTENT_TYPE,
    url: getTikTokPageUrl(window.location.href),
    ...extra
  };
}

async function trackTikTokOnce(storage, storageKey, eventName, parameters, eventId = '') {
  try {
    if (storage.getItem(storageKey)) return false;
    storage.setItem(storageKey, 'pending');
  } catch {
    // A storage-blocked browser still receives one best-effort event per execution.
  }
  const sent = await trackTikTokEvent(eventName, parameters, eventId);
  try {
    if (sent) storage.setItem(storageKey, '1');
    else if (storage.getItem(storageKey) === 'pending') storage.removeItem(storageKey);
  } catch {}
  return sent;
}

function trackTikTokViewContent() {
  return trackTikTokOnce(
    sessionStorage,
    'lucky_tiktok_view_content_sent',
    'ViewContent',
    getTikTokContentParameters()
  );
}

function trackTikTokInitiateCheckout(checkoutSessionId, amountTotal, currency) {
  const normalizedAmount = Number(amountTotal);
  const normalizedCurrency = String(currency || '').toUpperCase();
  const eventId = getTikTokInitiateCheckoutEventId(checkoutSessionId);
  if (!eventId || !Number.isFinite(normalizedAmount) || normalizedAmount < 0 || normalizedCurrency !== 'THB') return Promise.resolve(false);
  return trackTikTokOnce(
    sessionStorage,
    `lucky_tiktok_initiate_checkout_${encodeURIComponent(eventId)}`,
    'InitiateCheckout',
    getTikTokContentParameters({ value: normalizedAmount / 100, currency: normalizedCurrency }),
    eventId
  );
}

function trackTikTokCompletePayment(purchaseTracking) {
  const purchase = normalizeTikTokCompletePayment(purchaseTracking);
  if (!purchase) return Promise.resolve(false);
  return trackTikTokOnce(
    localStorage,
    getTikTokCompletePaymentStorageKey(purchase.eventId),
    'CompletePayment',
    getTikTokContentParameters({ value: purchase.value, currency: purchase.currency }),
    purchase.eventId
  );
}

async function verifyAndTrackTikTokCompletePayment(sessionId) {
  if (!sessionId) return false;
  try {
    const response = await fetch(`/api/stripe/purchase-tracking?session_id=${encodeURIComponent(sessionId)}`);
    return response.ok ? trackTikTokCompletePayment(await response.json().catch(() => ({}))) : false;
  } catch {
    return false;
  }
}

function triggerLandingStartFeedback() {
  const button = DOM.btnLandingLogin;
  if (!button) return;

  window.clearTimeout(landingPressTimer);
  window.clearTimeout(landingRippleTimer);
  button.classList.remove('is-pressed', 'is-rippling');
  void button.offsetWidth;
  button.classList.add('is-pressed', 'is-rippling');

  landingPressTimer = window.setTimeout(() => {
    button.classList.remove('is-pressed');
  }, 140);
  landingRippleTimer = window.setTimeout(() => {
    button.classList.remove('is-rippling');
  }, 620);
}

function setLandingButtonState(state, message = '') {
  const button = DOM.btnLandingLogin;
  if (!button) return;

  const isLoading = state === 'starting' || state === 'line';
  const text = button.querySelector('.btn-text');
  if (text) {
    text.textContent = isLoading ? message : (message || 'เริ่มออกแบบ');
  }
  button.disabled = isLoading;
  button.setAttribute('aria-disabled', isLoading ? 'true' : 'false');
  button.setAttribute('aria-busy', isLoading ? 'true' : 'false');
  button.classList.toggle('is-loading', isLoading);
  button.classList.toggle('is-line-login', state === 'line');
  if (!isLoading) {
    window.clearTimeout(landingPressTimer);
    window.clearTimeout(landingRippleTimer);
    button.classList.remove('is-pressed', 'is-rippling');
  }
}

function clearLandingReassuranceTimers() {
  window.clearTimeout(landingReassuranceDelayTimer);
  window.clearTimeout(landingReassuranceVisibleTimer);
  window.clearTimeout(landingReassuranceUnmountTimer);
  window.clearTimeout(landingReassuranceGapTimer);
  landingReassuranceDelayTimer = null;
  landingReassuranceVisibleTimer = null;
  landingReassuranceUnmountTimer = null;
  landingReassuranceGapTimer = null;
}

function stopLandingLoadReassurance() {
  landingReassuranceActive = false;
  clearLandingReassuranceTimers();
  DOM.landingLoadReassurance?.classList.remove('is-mounted', 'is-visible');
}

function showLandingLoadReassurance() {
  if (!landingReassuranceActive || !landingStartInProgress) return;

  const message = DOM.landingLoadReassurance;
  if (!message) return;

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  message.classList.add('is-mounted');
  if (reducedMotion) {
    message.classList.add('is-visible');
    return;
  }

  window.requestAnimationFrame(() => {
    if (landingReassuranceActive && landingStartInProgress) {
      message.classList.add('is-visible');
    }
  });

  landingReassuranceVisibleTimer = window.setTimeout(() => {
    if (!landingReassuranceActive || !landingStartInProgress) return;
    message.classList.remove('is-visible');
    landingReassuranceUnmountTimer = window.setTimeout(() => {
      if (!landingReassuranceActive || !landingStartInProgress) return;
      message.classList.remove('is-mounted');
    }, 300);
    landingReassuranceGapTimer = window.setTimeout(showLandingLoadReassurance, 1300);
  }, 3000);
}

function startLandingLoadReassurance() {
  stopLandingLoadReassurance();
  if (!DOM.landingLoadReassurance) return;

  landingReassuranceActive = true;
  landingReassuranceDelayTimer = window.setTimeout(showLandingLoadReassurance, 3000);
}

function resetLandingStartState() {
  landingStartInProgress = false;
  stopLandingLoadReassurance();
  setLandingButtonState('idle', landingConnectPromptVisible ? 'เข้าสู่ระบบด้วย LINE' : '');
}

function resetLandingStartAfterFailure(message = LINE_CONNECT_RETRY_MESSAGE) {
  document.documentElement.classList.remove('instagram-start-pending');
  landingConnectPromptVisible = false;
  setLandingSubtitleMessage('');
  resetLandingStartState();
  if (message) {
    showToast(message);
  }
}

function setLiffLoadingMessage(message = '') {
  const loadingText = DOM.liffLoadingOverlay?.querySelector('#liffLoadingText, .loading-text');
  if (!loadingText) return;
  loadingText.textContent = message || 'กรุณารอสักครู่ ระบบกำลังเชื่อมต่อบัญชี LINE ของคุณ';
}

function setLiffTransitionState({ title = '', body = '' } = {}) {
  const loadingTitle = DOM.liffLoadingOverlay?.querySelector('#liffLoadingTitle, .loading-title');
  if (loadingTitle) loadingTitle.textContent = title || 'กำลังเชื่อมต่อ LINE';
  setLiffLoadingMessage(body || 'กรุณารอสักครู่ ระบบกำลังเชื่อมต่อบัญชี LINE ของคุณ');
}

function showLineOaFriendshipTransition() {
  setLiffTransitionState({
    title: 'LOADING…',
    body: 'เพิ่มเพื่อนเพื่อเข้าสู่ขั้นตอนถัดไป'
  });
  if (DOM.liffLoadingOverlay) DOM.liffLoadingOverlay.style.display = 'flex';
}

function hideLineOaFriendshipTransition() {
  if (DOM.liffLoadingOverlay) DOM.liffLoadingOverlay.style.display = 'none';
}

function setLandingSubtitleMessage(message = '') {
  const subtitle = document.querySelector('.landing-hero-subtitle');
  if (!subtitle) return;

  if (!subtitle.dataset.defaultHtml) {
    subtitle.dataset.defaultHtml = subtitle.innerHTML;
  }

  if (message) {
    subtitle.textContent = message;
  } else {
    subtitle.innerHTML = subtitle.dataset.defaultHtml;
  }
}

function showLineConnectPrompt(message = '') {
  landingConnectPromptVisible = true;
  setLandingSubtitleMessage('ใช้ LINE เพื่อรับสถานะคำสั่งซื้อและแจ้งเตือนจากร้าน');
  setLandingButtonState('idle', 'เข้าสู่ระบบด้วย LINE');
  if (message) {
    showToast(message);
  }
}

function clearLineConnectPrompt() {
  landingConnectPromptVisible = false;
  setLandingSubtitleMessage('');
}

function getLiffRedirectUri({ initialIdentity = false } = {}) {
  const redirect = new URL(`${window.location.origin}${window.location.pathname}`);
  if (initialIdentity) redirect.searchParams.set('line_auth', 'identity');
  return redirect.toString();
}

function getLiffEntryUrl() {
  return LIFF_ID ? `https://liff.line.me/${LIFF_ID}` : '';
}

function isLikelyMobileBrowser() {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(window.navigator.userAgent || '');
}

function isSocialInAppBrowser() {
  return /Instagram|FBAN|FBAV|FB_IAB|Facebook/i.test(window.navigator.userAgent || '');
}

function requiresLineLoginForCustomization() {
  return isLiffInClient() || isLikelyMobileBrowser();
}

function canUseLiffLoginFromCurrentBrowser() {
  return typeof liff !== 'undefined'
    && State.liffInitialized
    && typeof liff.login === 'function'
    && (isLiffInClient() || isLikelyMobileBrowser());
}

function clearLineLoginNavigationGuard() {
  window.clearTimeout(lineLoginNavigationGuardTimer);
  lineLoginNavigationGuardTimer = null;
}

function enterLineLoginManualRecovery(reason = 'LINE_LOGIN_NAVIGATION_BLOCKED') {
  clearLineLoginNavigationGuard();
  liffLoginInProgress = false;
  lineIdentityFailureCode = reason;
  if (DOM.liffLoadingOverlay) DOM.liffLoadingOverlay.style.display = 'none';
  setStep1AuthStatus('manual');
}

function clearStartupAuthRecovery() {
  if (startupAuthRecoveryTimer) {
    window.clearTimeout(startupAuthRecoveryTimer);
    startupAuthRecoveryTimer = null;
  }
}

function armStartupAuthRecovery() {
  clearStartupAuthRecovery();
  startupAuthRecoveryTimer = window.setTimeout(() => {
    startupAuthRecoveryTimer = null;
    if (isLineIdentityAvailable()) return;
    if (!customizationResumeInProgress && !liffLoginInProgress && !hasPendingAutoAuthEntry()) return;
    liffLoginInProgress = false;
    customizationResumeInProgress = false;
    clearCustomizationLoginIntent();
    clearAutoAuthEntryState();
    if (DOM.liffLoadingOverlay) DOM.liffLoadingOverlay.style.display = 'none';
    State.currentStep = 1;
    State.landingDismissed = true;
    persistLandingDismissed();
    syncShellVisibility();
    setStep1AuthStatus('failed');
    trackAnalyticsEvent('line_auth_failed', { reason: 'auth_startup_timeout' });
    showToast('LINE Login ใช้เวลานานเกินไป กรุณาลองอีกครั้ง');
  }, LINE_AUTH_STARTUP_RECOVERY_MS);
}

function armLineLoginNavigationGuard() {
  clearLineLoginNavigationGuard();
  const startedUrl = window.location.href;
  lineLoginNavigationGuardTimer = window.setTimeout(() => {
    lineLoginNavigationGuardTimer = null;
    if (!liffLoginInProgress || window.location.href !== startedUrl) return;
    enterLineLoginManualRecovery('LINE_LOGIN_NAVIGATION_BLOCKED');
  }, LINE_LOGIN_NAVIGATION_GUARD_MS);
}

window.addEventListener('pagehide', clearLineLoginNavigationGuard);

function openManualLineEntryFromUserAction() {
  if (step1AuthState !== 'manual' || State.currentStep !== 1) return false;
  if (lineManualEntryAttempted) {
    saveState();
    window.location.reload();
    return true;
  }
  lineManualEntryAttempted = true;
  const started = openLineConnectEntryForCustomization({
    returnStartStatus: true,
    resumeStep: 2,
    keepStep1Visible: true
  });
  if (!started) enterLineLoginManualRecovery('LINE_MANUAL_ENTRY_FAILED');
  return started;
}

// Production auth-entry: the server verifies the LINE ID token and atomically
// consumes the browser/tab-bound session and design handoff before Step 2.
const AUTO_AUTH_ENTRY_PATH = '/line-auth-entry';
const AUTO_AUTH_ENTRY_HEADER = '1';
const AUTO_AUTH_ENTRY_REQUEST_HEADER = IS_UAT_MODE ? 'X-UAT-Auth-Entry' : 'X-LC-Auth-Entry';
const AUTO_AUTH_ENTRY_PENDING_KEY = IS_UAT_MODE ? 'lucky_uat_line_auth_entry_pending' : 'lucky_prod_line_auth_entry_pending';
let autoAuthEntryFailure = '';

function createClientOpaqueId() {
  const bytes = new Uint8Array(32);
  if (window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  }
  let binary = '';
  bytes.forEach((value) => { binary += String.fromCharCode(value); });
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function readAutoAuthEntryState() {
  try {
    const raw = sessionStorage.getItem(AUTO_AUTH_ENTRY_PENDING_KEY);
    const state = raw ? JSON.parse(raw) : null;
    if (!state || state.version !== 1) return null;
    if (!/^[A-Za-z0-9_-]{43}$/.test(String(state.tabSessionId || ''))) return null;
    if (!/^[A-Za-z0-9_-]{43}$/.test(String(state.sessionId || ''))) return null;
    if (!Number.isFinite(Number(state.expiresAt)) || Number(state.expiresAt) <= Date.now()) return null;
    return state;
  } catch {
    return null;
  }
}

function writeAutoAuthEntryState(state) {
  try {
    sessionStorage.setItem(AUTO_AUTH_ENTRY_PENDING_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function clearAutoAuthEntryState() {
  try {
    sessionStorage.removeItem(AUTO_AUTH_ENTRY_PENDING_KEY);
  } catch {
    // A blocked storage context must not become a customer-visible crash.
  }
}

function hasPendingAutoAuthEntry() {
  return Boolean(readAutoAuthEntryState());
}

async function recoverPendingAutoAuthEntry() {
  try {
    const response = await fetch('/api/auth-entry/sessions/pending', {
      method: 'GET',
      headers: { [AUTO_AUTH_ENTRY_REQUEST_HEADER]: AUTO_AUTH_ENTRY_HEADER },
      credentials: 'same-origin',
      cache: 'no-store'
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) return { ok: false, pending: false };
    if (result?.expired === true) return { ok: false, pending: false, expired: true };
    if (result?.pending !== true) return { ok: true, pending: false };
    const sessionId = String(result.sessionId || '').trim();
    const tabSessionId = String(result.tabSessionId || '').trim();
    const expiresAt = Date.parse(result.expiresAt);
    if (!/^[A-Za-z0-9_-]{43}$/.test(sessionId)
      || !/^[A-Za-z0-9_-]{43}$/.test(tabSessionId)
      || !Number.isFinite(expiresAt)
      || expiresAt <= Date.now()) {
      return { ok: false, pending: false };
    }
    const pending = { version: 1, tabSessionId, sessionId, expiresAt };
    if (!writeAutoAuthEntryState(pending)) return { ok: false, pending: false };
    return { ok: true, pending: true };
  } catch {
    return { ok: false, pending: false };
  }
}

function readLineAuthAttemptState() {
  if (lineAuthAttemptState && typeof lineAuthAttemptState === 'object') return lineAuthAttemptState;
  try {
    const raw = sessionStorage.getItem(LINE_AUTH_ATTEMPT_STATE_KEY);
    lineAuthAttemptState = raw ? JSON.parse(raw) : null;
  } catch {
    lineAuthAttemptState = null;
  }
  return lineAuthAttemptState;
}

function writeLineAuthAttemptState(status, extra = {}) {
  const previous = readLineAuthAttemptState() || {};
  lineAuthAttemptState = { ...previous, ...extra, status, updatedAt: Date.now() };
  try {
    sessionStorage.setItem(LINE_AUTH_ATTEMPT_STATE_KEY, JSON.stringify(lineAuthAttemptState));
  } catch {
    // In-memory state still prevents duplicate work in this document.
  }
  return lineAuthAttemptState;
}

function getLineAuthAttemptId() {
  return String(readLineAuthAttemptState()?.attemptId || '').slice(0, 64);
}

function beginLineAuthAttempt() {
  const current = readLineAuthAttemptState();
  if (current?.status === 'completed' || current?.status === 'failed') return current;
  return writeLineAuthAttemptState('in_progress', { attemptId: current?.attemptId || createClientOpaqueId() });
}

function completeLineAuthAttempt(extra = {}) {
  writeLineAuthAttemptState('completed', extra);
}

function failLineAuthAttempt(reason, extra = {}) {
  writeLineAuthAttemptState('failed', { reason, ...extra });
}

function clearLineAuthAttemptState() {
  lineAuthAttemptState = null;
  try {
    sessionStorage.removeItem(LINE_AUTH_ATTEMPT_STATE_KEY);
  } catch {
    // no-op
  }
}

function clearAutomaticPlanBAttempted() {
  automaticPlanBAttempted = false;
  try {
    sessionStorage.removeItem(AUTOMATIC_PLAN_B_ATTEMPTED_KEY);
  } catch {
    // no-op
  }
}

function getLineIdTokenDiagnostics(idToken) {
  const token = String(idToken || '');
  let claims = null;
  try {
    if (typeof liff !== 'undefined' && typeof liff.getDecodedIDToken === 'function') {
      claims = liff.getDecodedIDToken();
    }
  } catch {
    claims = null;
  }
  if (!claims && token) {
    try {
      const payload = token.split('.')[1] || '';
      const padded = payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '=');
      claims = JSON.parse(atob(padded));
    } catch {
      claims = null;
    }
  }
  return {
    hasToken: Boolean(token),
    aud: String(claims?.aud || '').slice(0, 64),
    iss: String(claims?.iss || '').slice(0, 64),
    exp: Number(claims?.exp) || 0,
    iat: Number(claims?.iat) || 0
  };
}

function isLineIdTokenExpired(diagnostics, skewSeconds = 60) {
  const exp = Number(diagnostics?.exp);
  if (!Number.isFinite(exp) || exp <= 0) return false;
  return exp <= Math.floor(Date.now() / 1000) + skewSeconds;
}

async function refreshExpiredLineIdToken(reason = 'LINE_ID_TOKEN_EXPIRED') {
  if (lineTokenRefreshAttempted) {
    lineTokenRefreshStarted = false;
    return false;
  }
  lineTokenRefreshAttempted = true;
  try { sessionStorage.setItem(LINE_TOKEN_REFRESH_ATTEMPTED_KEY, '1'); } catch {}
  lineTokenRefreshStarted = true;
  try {
    if (typeof liff !== 'undefined' && typeof liff.logout === 'function') {
      await withTimeout(liff.logout(), 5000, 'LINE logout');
    }
  } catch {}
  clearAutoAuthEntryState();
  const started = await startLiffLoginForCustomization({
    preserveExistingIntent: true,
    returnStartStatus: true,
    resumeStep: 2,
    keepStep1Visible: true
  });
  if (!started) {
    lineTokenRefreshStarted = false;
    failLineAuthAttempt(reason);
    setStep1AuthStatus('instagram_external');
  }
  return started === true;
}

async function startAutomaticPlanB(reason = 'AUTO_LOGIN_FAILED') {
  if (automaticPlanBAttempted || automaticPlanBInProgress || State.currentStep !== 1) return false;
  const attempt = readLineAuthAttemptState();
  if (attempt?.status === 'completed' || attempt?.status === 'failed') return false;
  beginLineAuthAttempt();
  automaticPlanBAttempted = true;
  try { sessionStorage.setItem(AUTOMATIC_PLAN_B_ATTEMPTED_KEY, '1'); } catch {}
  automaticPlanBInProgress = true;
  lineIdentityFailureCode = reason;
  setStep1AuthStatus('verifying');
  try {
    const inInstagram = detectBrowserContext(window.navigator.userAgent || '').isInstagram && !isLiffInClient();
    let started = false;
    if (inInstagram) {
      started = await openLineConnectEntryForCustomization({
        preserveExistingIntent: true,
        returnStartStatus: true,
        resumeStep: 2,
        keepStep1Visible: true
      }) === true;
    } else if (canUseLiffLoginFromCurrentBrowser()) {
      started = await startLiffLoginForCustomization({
        preserveExistingIntent: true,
        returnStartStatus: true,
        resumeStep: 2,
        keepStep1Visible: true
      }) === true;
    } else {
      started = await openLineConnectEntryForCustomization({
        preserveExistingIntent: true,
        returnStartStatus: true,
        resumeStep: 2,
        keepStep1Visible: true
      }) === true;
    }
    if (!started) {
      failLineAuthAttempt(reason);
      setStep1AuthStatus('instagram_external');
    }
    return started;
  } catch {
    failLineAuthAttempt(reason);
    setStep1AuthStatus('instagram_external');
    return false;
  } finally {
    automaticPlanBInProgress = false;
  }
}

function canUseAutoAuthEntryForCustomization() {
  if (urlParams.get('explicit_login') === '1') return false;
  // Keep UAT on the previously used direct LIFF login path while the isolated
  // server-side auth-entry flow is investigated. Production behavior is unchanged.
  if (IS_UAT_MODE) return false;
  const eligibleBrowser = requiresLineLoginForCustomization()
    && !isLiffInClient()
    && !detectBrowserContext(window.navigator.userAgent || '').isInstagram
    && isLikelyMobileBrowser()
    && !isLineIdentityAvailable()
    && !getRequestedOrderId();
  return !IS_UAT_HOST && APP_ENV === 'production' && eligibleBrowser;
}

function createInitialHandoffDesignSnapshot() {
  const now = Date.now();
  const components = getSelectedLoopItems().map((item) => {
    if (item?.componentType === 'stone' || item?.stoneId) {
      return { type: 'stone', id: item.stoneId, size: Number(item.size || getCurrentBeadSizeMm()) };
    }
    if (item?.componentType === 'charm' || item?.charmId) {
      return { type: 'charm', id: item.charmId };
    }
    if (item?.componentType === 'spacer' || item?.spacerId) {
      return { type: 'spacer', id: item.spacerId };
    }
    return { type: 'empty' };
  });
  return {
    version: 1,
    savedAt: now,
    expiresAt: now + 10 * 60 * 1000,
    step: 1,
    design: {
      wristSize: State.wristSize,
      beadSize: State.beadSize || null,
      mixedPlacingSize: normalizeMixedPlacingSize(State.mixedPlacingSize, State.beadSize === MIXED_BEAD_SIZE_MODE ? '6' : State.beadSize),
      selectedCharmIds: normalizeSelectedCharmIds(State.selectedCharmIds),
      components
    }
  };
}

async function createInitialStateHandoff() {
  return createDeferredLineAuthHandoff({
    targetStep: 2,
    ttlMs: 10 * 60 * 1000,
    designSnapshot: createInitialHandoffDesignSnapshot(),
    analyticsContinuity: getDeferredLineAuthAnalyticsContinuity()
  });
}

function showAutoAuthEntryProgress() {
  const loader = DOM.liffLoadingOverlay;
  if (loader) {
    const message = loader.querySelector('[data-liff-loading-message]') || loader.querySelector('p');
    if (message) message.textContent = 'กำลังเชื่อมต่อบัญชี LINE ของคุณ...';
    loader.style.display = 'flex';
  }
  if (DOM.btnNext) DOM.btnNext.disabled = true;
}

function failAutoAuthEntryStart(reason = 'HANDOFF_CREATE_FAILED') {
  liffLoginInProgress = false;
  clearCustomizationLoginIntent();
  if (DOM.liffLoadingOverlay) DOM.liffLoadingOverlay.style.display = 'none';
  lineIdentityFailureCode = reason;
  State.currentStep = 1;
  State.landingDismissed = true;
  persistLandingDismissed();
  syncShellVisibility();
  if (automaticPlanBAttempted) {
    failLineAuthAttempt(reason);
    setStep1AuthStatus('instagram_external');
  } else {
    void startAutomaticPlanB(reason);
  }
  trackAnalyticsEvent('state_restore_failed', { reason });
  trackAnalyticsEvent('line_auth_failed', { reason });
  return false;
}

function failAutoAuthEntryReturn(reason = 'auth_entry_restore_failed') {
  const attempt = readLineAuthAttemptState();
  if (attempt?.status === 'completed') return true;
  clearAutoAuthEntryState();
  clearStartupAuthRecovery();
  if (DOM.liffLoadingOverlay) DOM.liffLoadingOverlay.style.display = 'none';
  lineIdentityFailureCode = reason;
  State.currentStep = 1;
  State.landingDismissed = true;
  persistLandingDismissed();
  syncShellVisibility();
  if (automaticPlanBAttempted) {
    failLineAuthAttempt(reason);
    setStep1AuthStatus('instagram_external');
  } else {
    void startAutomaticPlanB(reason);
  }
  trackAnalyticsEvent('state_restore_failed', { reason });
  return false;
}

async function startAutoAuthEntryForCustomization({ keepStep1Visible = false, manualFallback = false, force = false } = {}) {
  const authAttempt = readLineAuthAttemptState();
  if (authAttempt?.status === 'completed' || authAttempt?.status === 'failed') return false;
  beginLineAuthAttempt();
  if (!manualFallback && !force && !canUseAutoAuthEntryForCustomization()) return false;
  if (isLiffInClient()) return false;
  if (detectBrowserContext(window.navigator.userAgent || '').isInstagram && !force) {
    setStep1AuthStatus('instagram_external');
    return false;
  }
  if (liffLoginInProgress) return false;

  autoAuthEntryFailure = '';
  liffLoginInProgress = true;
  trackAnalyticsEvent('line_auth_started', { method: 'auth_entry' });
  showAutoAuthEntryProgress();
  let initialHandoff = null;
  try {
    initialHandoff = await createInitialStateHandoff();
    if (!initialHandoff?.token) {
      autoAuthEntryFailure = 'handoff_create';
      return failAutoAuthEntryStart('HANDOFF_CREATE_FAILED');
    }
    const tabSessionId = createClientOpaqueId();
    const pending = {
      version: 1,
      tabSessionId,
      sessionId: '',
      expiresAt: Date.now() + 10 * 60 * 1000
    };
    if (!writeAutoAuthEntryState(pending)) {
      return failAutoAuthEntryStart('AUTH_ENTRY_STORAGE_FAILED');
    }
    saveState();
    const response = await fetch('/api/line-auth-entry', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [AUTO_AUTH_ENTRY_REQUEST_HEADER]: AUTO_AUTH_ENTRY_HEADER
      },
      credentials: 'same-origin',
      body: JSON.stringify({ handoffToken: initialHandoff.token, tabSessionId })
    });
    const result = await response.json().catch(() => null);
    const sessionId = String(result?.sessionId || '').trim();
    if (!response.ok || !/^[A-Za-z0-9_-]{43}$/.test(sessionId)) {
      clearAutoAuthEntryState();
      liffLoginInProgress = false;
      if (DOM.liffLoadingOverlay) DOM.liffLoadingOverlay.style.display = 'none';
      autoAuthEntryFailure = 'session';
      lineIdentityFailureCode = 'AUTH_ENTRY_SESSION_FAILED';
      if (keepStep1Visible) void startAutomaticPlanB('AUTH_ENTRY_SESSION_FAILED');
      trackAnalyticsEvent('line_auth_failed', { reason: 'auth_entry_session_failed' });
      return false;
    }
    pending.sessionId = sessionId;
    if (result?.expiresAt && Number.isFinite(Date.parse(result.expiresAt))) {
      pending.expiresAt = Date.parse(result.expiresAt);
    }
    writeAutoAuthEntryState(pending);
    rememberCustomizationLoginIntent({ targetStep: 2, journeyId: initialHandoff.journeyId || '' });
    window.location.assign(AUTO_AUTH_ENTRY_PATH);
    return true;
  } catch {
    clearAutoAuthEntryState();
    liffLoginInProgress = false;
    if (DOM.liffLoadingOverlay) DOM.liffLoadingOverlay.style.display = 'none';
    autoAuthEntryFailure = initialHandoff?.token ? 'session' : 'handoff_create';
    lineIdentityFailureCode = autoAuthEntryFailure === 'session' ? 'AUTH_ENTRY_SESSION_FAILED' : 'HANDOFF_CREATE_FAILED';
    if (keepStep1Visible) void startAutomaticPlanB(lineIdentityFailureCode);
    trackAnalyticsEvent('line_auth_failed', { reason: 'auth_entry_start_failed' });
    return false;
  }
}

function applyInitialHandoffSnapshot(snapshot) {
  const design = snapshot?.design;
  if (!design) return false;
  State.wristSize = Number(design.wristSize);
  State.beadSize = design.beadSize == null ? null : String(design.beadSize);
  State.mixedPlacingSize = normalizeMixedPlacingSize(
    design.mixedPlacingSize,
    State.beadSize === MIXED_BEAD_SIZE_MODE ? '6' : (State.beadSize || '6')
  );
  State.selectedCharmIds = normalizeSelectedCharmIds(design.selectedCharmIds || []);
  syncSelectedCharmState();
  State.selectedStones = normalizeSelectedLoopItems((design.components || []).map((component) => {
    if (component.type === 'empty') return null;
    if (component.type === 'stone') return { componentType: 'stone', stoneId: component.id, size: Number(component.size || getCurrentBeadSizeMm()) };
    if (component.type === 'charm') return { componentType: 'charm', charmId: component.id };
    return { componentType: 'spacer', spacerId: component.id };
  }));
  State.selectedStones.forEach((item, index) => { item.uniqueId = index + 1; });
  State.uniqueCounter = State.selectedStones.length;
  normalizeSelectedStoneSizes();
  State.currentStep = 1;
  State.landingDismissed = true;
  persistLandingDismissed();
  syncShellVisibility();
  saveState();
  return true;
}

async function handleAutoAuthEntryReturn() {
  if (readLineAuthAttemptState()?.status === 'completed') return { ok: true, duplicate: true };
  const pending = readAutoAuthEntryState();
  if (!pending) return { ok: false, reason: 'missing_auth_entry_session' };
  clearLineLoginNavigationGuard();
  trackAnalyticsEvent('designer_returned', { source: 'auth_entry' });
  if (!isLineIdentityAvailable()) {
    failAutoAuthEntryReturn(lineIdentityFailureCode || 'LINE_AUTH_CANCELLED');
    trackAnalyticsEvent('line_auth_cancelled', { reason: lineIdentityFailureCode || 'LINE_AUTH_CANCELLED' });
    return { ok: false, reason: 'identity_unavailable' };
  }
  try {
    const idToken = typeof liff !== 'undefined' && typeof liff.getIDToken === 'function'
      ? await withTimeout(liff.getIDToken(), 5000, 'LINE ID token')
      : '';
    const tokenDiagnostics = getLineIdTokenDiagnostics(idToken);
    if (!idToken) {
      failAutoAuthEntryReturn('ID_TOKEN_UNAVAILABLE');
      trackAnalyticsEvent('line_auth_failed', { reason: 'id_token_missing' });
      return { ok: false, reason: 'id_token_unavailable' };
    }
    if (isLineIdTokenExpired(tokenDiagnostics)) {
      const refreshed = await refreshExpiredLineIdToken('LINE_ID_TOKEN_EXPIRED');
      if (refreshed) return { ok: false, reason: 'id_token_refresh_started' };
      return { ok: false, reason: failAutoAuthEntryReturn('LINE_ID_TOKEN_EXPIRED') || 'id_token_expired' };
    }
    const response = await fetch('/api/line-auth-consume', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [AUTO_AUTH_ENTRY_REQUEST_HEADER]: AUTO_AUTH_ENTRY_HEADER
      },
      credentials: 'same-origin',
      body: JSON.stringify({
        idToken,
        sessionId: pending.sessionId,
        tabSessionId: pending.tabSessionId
      })
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ok !== true || !applyInitialHandoffSnapshot(result.snapshot)) {
      failAutoAuthEntryReturn(result?.reason || 'auth_entry_restore_failed');
      trackAnalyticsEvent('line_auth_failed', {
        reason: 'id_token_verification_failed',
        verify_status: response.status,
        verify_reason: String(result?.reason || 'verification_rejected').slice(0, 64)
      });
      return { ok: false, reason: result?.reason || 'restore_failed' };
    }
    applyDeferredLineAuthAnalyticsContinuity(result.analyticsContinuity);
    clearAutoAuthEntryState();
    clearStartupAuthRecovery();
    clearCustomizationLoginIntent();
    completeLineAuthAttempt({ source: 'auth_entry_consume', journeyId: result.journeyId || '' });
    rememberCustomizationLoginIntent({ targetStep: 2, journeyId: result.journeyId || '' });
    customizationResumeInProgress = false;
    liffLoginInProgress = false;
    if (DOM.liffLoadingOverlay) DOM.liffLoadingOverlay.style.display = 'none';
    State.currentStep = 2;
    State.landingDismissed = true;
    persistLandingDismissed();
    syncShellVisibility();
    saveState();
    trackAnalyticsEvent('line_auth_success', { method: 'auth_entry', verified: true });
    trackAnalyticsEvent('state_restore_success', { method: 'auth_entry', restored_step: 2 });
    return { ok: true, targetStep: 2, journeyId: result.journeyId || '' };
  } catch {
    failAutoAuthEntryReturn('auth_entry_restore_unavailable');
    trackAnalyticsEvent('line_auth_failed', { reason: 'auth_entry_restore_unavailable' });
    return { ok: false, reason: 'restore_unavailable' };
  }
}

function isLiffInClient() {
  return typeof liff !== 'undefined'
    && State.liffInitialized
    && typeof liff.isInClient === 'function'
    && liff.isInClient();
}

function isLiffLoggedIn() {
  return typeof liff !== 'undefined'
    && State.liffInitialized
    && typeof liff.isLoggedIn === 'function'
    && liff.isLoggedIn();
}

function isLineIdentityAvailable() {
  const hasLineUserId = Boolean(State.lineUserId && State.lineUserId.trim());
  if (!hasLineUserId) return false;
  if (State.liffInitialized && typeof liff !== 'undefined' && typeof liff.isLoggedIn === 'function') {
    return isLiffLoggedIn();
  }
  return true;
}

function reportInitialLineAuthDiagnostic(result = {}) {
  console.warn('[uat-line-auth-start]', {
    liffInitialized: State.liffInitialized === true,
    liffIdPresent: Boolean(LIFF_ID),
    isInClient: isLiffInClient(),
    isLoggedIn: isLiffLoggedIn(),
    canonicalIdentityPresent: Boolean(State.lineUserId && State.lineUserId.trim()),
    loginMethodAttempted: result.method || 'NONE',
    loginInvocation: result.invocation || 'NOT_AVAILABLE',
    lineIdentityFailureCode: result.reason || lineIdentityFailureCode || ''
  });
}

async function syncLineProfileFromLiff() {
  lineIdentityFailureCode = '';
  if (!isLiffLoggedIn()) {
    lineIdentityFailureCode = 'F05E3_NOT_LOGGED_IN';
    return false;
  }

  try {
    const profile = await withTimeout(liff.getProfile(), 5000, "LIFF getProfile");
    const lineUserId = String(profile?.userId || '').trim();
    if (!lineUserId) {
      lineIdentityFailureCode = 'F05E3B';
      return false;
    }
    State.lineUserId = lineUserId;
    if (profile.displayName) {
      State.ownerName = profile.displayName;
      DOM.braceletOwnerName.value = profile.displayName;
    }
    saveState();
    trackAnalyticsEvent('line_auth_success');
    const synchronized = isLineIdentityAvailable();
    if (!synchronized) lineIdentityFailureCode = 'F05E3C';
    return synchronized;
  } catch (profileErr) {
    lineIdentityFailureCode = 'F05E3A';
    console.warn("LIFF profile fetch failed. LINE identity is unavailable.", profileErr);
    trackAnalyticsEvent('line_auth_error', {
      message: profileErr?.message || String(profileErr || '')
    });
    return false;
  }
}

async function syncLineProfileWithBoundedRetry() {
  const startedAt = performance.now();
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (await syncLineProfileFromLiff()) return true;
    // Retry only a quick transient profile failure. A full timeout is left for an
    // explicit customer action instead of adding another silent five-second wait.
    if (performance.now() - startedAt > 1000 || attempt > 0) break;
    await new Promise((resolve) => window.setTimeout(resolve, 120));
  }
  return false;
}

function isInvalidLineSessionError(error) {
  const code = String(error?.code || '').trim().toLowerCase();
  const message = String(error?.message || error || '');
  return code === 'invalid_request'
    || code === 'unauthorized'
    || code === '400'
    || /invalid[_ ]request|access token.*(?:expired|revoked)|invalid.*(?:token|session)/i.test(message);
}

function isRecoverableLineBootstrapFailure(reason) {
  return new Set([
    'LIFF_INIT_FAILED',
    'LIFF_INIT_TIMEOUT',
    'LIFF_SDK_UNAVAILABLE'
  ]).has(String(reason || ''));
}

async function recoverInvalidLineSession() {
  if (lineSessionRecoveryAttempted) return false;
  lineSessionRecoveryAttempted = true;
  try {
    if (typeof liff !== 'undefined' && typeof liff.logout === 'function') {
      liff.logout();
    }
  } catch (error) {
    lineDebugTrace('LINE_LOGOUT_ON_RECOVERY_FAILED', {
      details: { error: sanitizeLineDebugText(error?.message || error, 120) }
    });
  }
  State.lineUserId = '';
  saveState();
  lineBootstrapPromise = null;
  const retry = await startLineBootstrap();
  return retry?.ok === true;
}

async function getLineOaFriendshipStatus() {
  if (!isLineIdentityAvailable() || typeof liff === 'undefined' || typeof liff.getFriendship !== 'function') {
    return { ok: false, friendFlag: false };
  }
  try {
    const result = await withTimeout(liff.getFriendship(), 5000, 'LINE friendship check');
    return { ok: true, friendFlag: result?.friendFlag === true };
  } catch (error) {
    console.warn('LINE OA friendship check unavailable.', error?.name || 'unknown');
    return { ok: false, friendFlag: false };
  }
}

function trackVerifiedLineOaConnection() {
  if (!isLineIdentityAvailable()) return;
  trackAnalyticsEvent('oa_friend_verified');
  trackAnalyticsEvent('line_connected');
}

function setLineOaFriendshipResumePending() {
  let saved = false;
  try {
    sessionStorage.setItem(LINE_OA_FRIENDSHIP_RESUME_KEY, '1');
    saved = true;
  } catch {
    // Some browser-to-LIFF transitions use a different sessionStorage context.
  }
  try {
    localStorage.setItem(LINE_OA_FRIENDSHIP_RESUME_FALLBACK_KEY, JSON.stringify({
      expiresAt: Date.now() + LINE_OA_FRIENDSHIP_RESUME_TTL_MS
    }));
    saved = true;
  } catch {
    // The in-memory hard gate remains fail-closed when storage is unavailable.
  }
  return saved;
}

function hasLineOaFriendshipResumePending() {
  try {
    if (sessionStorage.getItem(LINE_OA_FRIENDSHIP_RESUME_KEY) === '1') return true;
  } catch {
    // Check the bounded cross-context marker below.
  }
  try {
    const stored = JSON.parse(localStorage.getItem(LINE_OA_FRIENDSHIP_RESUME_FALLBACK_KEY) || 'null');
    if (Number.isFinite(stored?.expiresAt) && stored.expiresAt > Date.now()) return true;
    localStorage.removeItem(LINE_OA_FRIENDSHIP_RESUME_FALLBACK_KEY);
  } catch {
    // Treat malformed or unavailable storage as no resumable friendship flow.
  }
  return false;
}

function clearLineOaFriendshipResumePending() {
  try {
    sessionStorage.removeItem(LINE_OA_FRIENDSHIP_RESUME_KEY);
  } catch {
    // Storage can be unavailable in an in-app browser. The Step 4 hard gate remains fail-closed.
  }
  try {
    localStorage.removeItem(LINE_OA_FRIENDSHIP_RESUME_FALLBACK_KEY);
  } catch {
    // Best-effort cleanup only; the marker has a short expiration.
  }
}

function isApprovedLineOaAddFriendUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return url.protocol === 'https:' && ['line.me', 'www.line.me', 'lin.ee'].includes(url.hostname);
  } catch {
    return false;
  }
}

async function getLineOaAddFriendUrl() {
  try {
    const response = await fetch('/api/line-oa-add-friend', { credentials: 'same-origin' });
    const result = await response.json().catch(() => null);
    return response.ok && isApprovedLineOaAddFriendUrl(result?.url) ? result.url : '';
  } catch {
    return '';
  }
}

function hasLineOaHandoffMarker(search = '') {
  let candidate = String(search || '');
  for (let depth = 0; depth < 4 && candidate; depth += 1) {
    const query = candidate.includes('?') ? candidate.slice(candidate.indexOf('?') + 1) : candidate.replace(/^\?/, '');
    const params = new URLSearchParams(query);
    if (params.has(LINE_OA_HANDOFF_QUERY_KEY)) return true;
    const nested = params.get('liff.state');
    if (!nested) break;
    candidate = nested;
  }
  try {
    const hashParams = new URLSearchParams(String(window.location.hash || '').replace(/^#/, ''));
    return hashParams.has(LINE_OA_HANDOFF_QUERY_KEY);
  } catch {
    return false;
  }
}

function getLineOaHandoffToken(search = '') {
  let candidate = String(search || '');
  for (let depth = 0; depth < 4 && candidate; depth += 1) {
    const query = candidate.includes('?') ? candidate.slice(candidate.indexOf('?') + 1) : candidate.replace(/^\?/, '');
    const params = new URLSearchParams(query);
    const token = String(params.get(LINE_OA_HANDOFF_QUERY_KEY) || '').trim();
    if (/^[A-Za-z0-9_-]{43}$/.test(token)) return token;
    const nested = params.get('liff.state');
    if (!nested) break;
    candidate = nested;
  }
  try {
    const hashParams = new URLSearchParams(String(window.location.hash || '').replace(/^#/, ''));
    const hashToken = String(hashParams.get(LINE_OA_HANDOFF_QUERY_KEY) || '').trim();
    if (/^[A-Za-z0-9_-]{43}$/.test(hashToken)) return hashToken;
  } catch {
    // Hash parsing is best-effort; the query token is primary.
  }
  return '';
}

function getLineOaEntryUrl({ handoffToken = '' } = {}) {
  const entry = new URL(getLiffEntryUrl());
  if (/^[A-Za-z0-9_-]{43}$/.test(String(handoffToken || ''))) {
    // Carry the opaque token in both forms because LIFF may forward only
    // liff.state to the endpoint in some mobile contexts.
    entry.searchParams.set(LINE_OA_HANDOFF_QUERY_KEY, String(handoffToken));
    entry.searchParams.set('liff.state', `?${LINE_OA_HANDOFF_QUERY_KEY}=${String(handoffToken)}`);
  }
  return entry.toString();
}

function clearLineOaHandoffQueryParam() {
  try {
    const params = new URLSearchParams(window.location.search);
    let changed = false;
    if (params.has(LINE_OA_HANDOFF_QUERY_KEY)) {
      params.delete(LINE_OA_HANDOFF_QUERY_KEY);
      changed = true;
    }
    const nested = params.get('liff.state');
    if (nested) {
      const nestedQuery = nested.includes('?') ? nested.slice(nested.indexOf('?') + 1) : nested.replace(/^\?/, '');
      const nestedParams = new URLSearchParams(nestedQuery);
      if (nestedParams.has(LINE_OA_HANDOFF_QUERY_KEY)) {
        nestedParams.delete(LINE_OA_HANDOFF_QUERY_KEY);
        const cleanNested = nestedParams.toString();
        if (cleanNested) params.set('liff.state', `?${cleanNested}`);
        else params.delete('liff.state');
        changed = true;
      }
    }
    if (!changed) return;
    const cleanSearch = params.toString();
    window.history.replaceState({}, document.title, `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash || ''}`);
  } catch {
    // Best-effort URL cleanup; never block the friendship resume.
  }
}

async function createLineOaResumeHandoff() {
  const saved = saveGuestDesignSnapshot();
  if (!saved?.ok || !saved.snapshot) return null;
  return createDeferredLineAuthHandoff({
    targetStep: 3,
    designSnapshot: saved.snapshot,
    analyticsContinuity: getDeferredLineAuthAnalyticsContinuity()
  });
}

async function restoreLineOaResumeSnapshot(token) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(String(token || ''))) return false;
  const restored = await consumeDeferredLineAuthHandoff(token);
  if (!restored?.ok || !applyInitialHandoffSnapshot(restored.snapshot)) return false;
  // The shared handoff applier defaults to Step 1; OA resume belongs on Step 3.
  State.currentStep = 3;
  State.landingDismissed = true;
  persistLandingDismissed();
  syncShellVisibility();
  saveState();
  return true;
}

async function resumeLineOaHandoffReturn(token) {
  lineOaFriendshipVerifiedForStep4 = false;
  // A valid OA return owns the bootstrap; never let a generic auth recovery
  // timer replace the restored Step 3 with Step 1.
  clearStartupAuthRecovery();
  const restored = await restoreLineOaResumeSnapshot(token);
  clearStartupAuthRecovery();
  if (!restored) return false;

  // A LIFF entry can land in a fresh storage partition without a local
  // lineUserId. Rehydrate the current profile before the friendship check.
  if (!isLineIdentityAvailable() && isLiffLoggedIn()) {
    await syncLineProfileWithBoundedRetry().catch(() => false);
  }

  const friendship = await getLineOaFriendshipStatus();
  clearStartupAuthRecovery();
  if (friendship.friendFlag) {
    lineOaFriendshipRequired = false;
    lineOaFriendshipStep4ResumePending = false;
    lineOaFriendshipVerifiedForStep4 = true;
    clearLineOaFriendshipResumePending();
    trackVerifiedLineOaConnection();
    State.currentStep = 3;
    State.landingDismissed = true;
    persistLandingDismissed();
    syncShellVisibility();
    saveState();
    return await goToStep(4);
  }

  lineOaFriendshipRequired = true;
  lineOaFriendshipStep4ResumePending = true;
  setLineOaFriendshipResumePending();

  // If the return is already in Full LIFF, open Native Add Friend/Unblock
  // immediately. Do not force another Next tap and a second LIFF entry.
  if (canUseNativeLineOaFriendshipPrompt()) {
    const addFriend = await openLineOaAddFriendExperience();
    if (addFriend.source === 'liff_request_friendship') {
      const resumed = await recheckLineOaFriendshipAndResume();
      if (resumed) return true;
    }
  }

  showToast('กรุณาเพิ่มเพื่อน LINE OA แล้วกด Next อีกครั้ง', 5000);
  return false;
}

function canUseNativeLineOaFriendshipPrompt() {
  if (!isLiffInClient() || typeof liff === 'undefined' || typeof liff.requestFriendship !== 'function') return false;
  const liffContext = typeof liff.getContext === 'function' ? liff.getContext() : null;
  return liffContext?.viewType === 'full';
}

async function openLineOaAddFriendExperience() {
  // requestFriendship keeps the customer inside LIFF and returns control after
  // the official LINE add-friend/unblock subwindow closes. It is the primary path.
  if (canUseNativeLineOaFriendshipPrompt()) {
    showLineOaFriendshipTransition();
    try {
      await liff.requestFriendship();
      // Keep the existing transition state mounted until the following current
      // friendship check has either rendered final Step 4 or failed closed.
      return { opened: true, source: 'liff_request_friendship' };
    } catch (error) {
      hideLineOaFriendshipTransition();
      console.warn('LINE OA friendship prompt failed.', error?.code || error?.name || 'unknown');
      return { opened: false, source: 'liff_request_friendship_failed' };
    }
  }

  // An external browser must enter the normal LIFF lifecycle before using the
  // native friendship API. Do not send it to the standalone OA profile first.
  if (!isLiffInClient()) {
    showLineOaFriendshipTransition();
    try {
      // External browsers can return in a different storage partition (for
      // example, Instagram/Safari -> LINE webview). Keep the design in a
      // server handoff and pass only its opaque token through LIFF.
      const resumeHandoff = await createLineOaResumeHandoff().catch(() => null);
      const handoffToken = String(resumeHandoff?.token || '').trim();
      // Never enter LIFF without a server-backed design handoff. Doing so loses
      // the bracelet when LINE returns in a different browser storage partition.
      if (!/^[A-Za-z0-9_-]{43}$/.test(handoffToken)) {
        hideLineOaFriendshipTransition();
        lineOaFriendshipRequired = true;
        lineOaFriendshipStep4ResumePending = false;
        clearLineOaFriendshipResumePending();
        State.currentStep = 3;
        State.landingDismissed = true;
        persistLandingDismissed();
        syncShellVisibility();
        saveState();
        showToast('บันทึกแบบกำไลเพื่อเชื่อมต่อ LINE ไม่สำเร็จ กรุณาลองอีกครั้ง');
        console.warn('LINE OA handoff was not created; staying on Step 3.');
        return { opened: false, source: 'liff_handoff_unavailable' };
      }
      const entryUrl = getLineOaEntryUrl({ handoffToken });
      if (!entryUrl || !entryUrl.includes(`line_oa_handoff=${handoffToken}`)) {
        hideLineOaFriendshipTransition();
        lineOaFriendshipRequired = true;
        lineOaFriendshipStep4ResumePending = false;
        clearLineOaFriendshipResumePending();
        State.currentStep = 3;
        State.landingDismissed = true;
        persistLandingDismissed();
        syncShellVisibility();
        saveState();
        showToast('ไม่สามารถเตรียมการเชื่อมต่อ LINE ได้ กรุณาลองอีกครั้ง');
        return { opened: false, source: 'liff_handoff_url_invalid' };
      }
      window.location.assign(entryUrl);
      return { opened: true, source: 'liff_entry' };
    } catch (error) {
      hideLineOaFriendshipTransition();
      console.warn('Unable to open LIFF for LINE OA friendship.', error?.name || 'unknown');
      return { opened: false, source: 'liff_entry_failed' };
    }
  }

  // Only after a customer is already inside LIFF and the native API is not
  // supported (for example, a non-Full LIFF configuration) may we use the
  // official OA URL as a fail-closed last resort.
  const addFriendUrl = await getLineOaAddFriendUrl();
  if (addFriendUrl) {
    showLineOaFriendshipTransition();
    window.location.assign(addFriendUrl);
    return { opened: true, source: 'official_add_friend_url_fallback' };
  }

  return { opened: false, source: 'unavailable' };
}

async function recheckLineOaFriendshipAndResume() {
  if (lineOaFriendshipRecheckInFlight) return false;
  lineOaFriendshipVerifiedForStep4 = false;
  lineOaFriendshipRecheckInFlight = true;
  const shouldHoldCallbackUi = lineOaFriendshipRequired
    || lineOaFriendshipStep4ResumePending
    || hasLineOaFriendshipResumePending();
  const releaseCallbackHold = shouldHoldCallbackUi && !callbackBootstrapHoldActive;
  if (releaseCallbackHold) setCallbackBootstrapHold(true);
  try {
    const friendship = await getLineOaFriendshipStatus();
    if (!friendship.friendFlag) {
      trackAnalyticsEvent('oa_friend_cancelled', { reason: friendship.ok ? 'not_friend' : 'unavailable' });
      return false;
    }
    trackVerifiedLineOaConnection();
    lineOaFriendshipRequired = false;
    lineOaFriendshipVerifiedForStep4 = true;
    if (lineOaFriendshipStep4ResumePending) {
      if (!isLineIdentityAvailable() || State.currentStep !== 3) {
        lineOaFriendshipRequired = true;
        lineOaFriendshipVerifiedForStep4 = false;
        showToast('ไม่สามารถดำเนินการต่อได้ โปรดลองอีกครั้ง');
        return false;
      }
      lineOaFriendshipStep4ResumePending = false;
      clearLineOaFriendshipResumePending();
      return await goToStep(4);
    }
    lineOaFriendshipVerifiedForStep4 = false;
    const rawIntent = localStorage.getItem(CUSTOMIZATION_LOGIN_INTENT_KEY);
    const restored = await restoreDeferredLineCallbackBeforeReset(rawIntent);
    if (!restored.ok) {
      lineOaFriendshipRequired = true;
      return false;
    }
    clearLineOaFriendshipResumePending();
    await renderApp();
    return true;
  } finally {
    lineOaFriendshipRecheckInFlight = false;
    hideLineOaFriendshipTransition();
    if (releaseCallbackHold) setCallbackBootstrapHold(false);
  }
}

function requiresLineOaFriendshipForOperationalStep4() {
  // Desktop intentionally retains its existing non-LIFF bypass. Paid returns and
  // order-detail views are not new operational checkout entry points.
  return requiresLineLoginForCustomization()
    && !State.orderDetailMode
    && !State.paymentCompletedView;
}

async function canEnterOperationalStep4({ queueStep3Resume = false, openAddFriend = false } = {}) {
  if (!requiresLineOaFriendshipForOperationalStep4()) return true;
  if (!isLineIdentityAvailable()) return false;
  // A check completed moments earlier for the same OA transition is safe to
  // reuse while the Step 4 render is in flight. This is a one-transition
  // authorization, not a persistent friendship cache.
  if (lineOaFriendshipVerifiedForStep4) return true;

  const friendship = await getLineOaFriendshipStatus();
  if (friendship.friendFlag) {
    trackVerifiedLineOaConnection();
    return true;
  }
  trackAnalyticsEvent('oa_friend_required', { reason: friendship.ok ? 'not_friend' : 'unavailable' });

  if (queueStep3Resume) {
    lineOaFriendshipStep4ResumePending = queueStep3Resume && State.currentStep === 3;
    lineOaFriendshipRequired = true;
    const savedSnapshot = saveGuestDesignSnapshot();
    if (!savedSnapshot?.ok) {
      showToast('\u0e44\u0e21\u0e48\u0e2a\u0e32\u0e21\u0e32\u0e23\u0e16\u0e1a\u0e31\u0e19\u0e17\u0e36\u0e01\u0e41\u0e1a\u0e1a\u0e01\u0e33\u0e44\u0e25\u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e40\u0e1e\u0e34\u0e48\u0e21\u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e19 LINE \u0e44\u0e14\u0e49 \u0e01\u0e23\u0e38\u0e13\u0e32\u0e25\u0e2d\u0e07\u0e43\u0e2b\u0e21\u0e48');
      return false;
    }
    setLineOaFriendshipResumePending();
    const addFriend = await openLineOaAddFriendExperience();
    if (!addFriend.opened) {
      clearLineOaFriendshipResumePending();
    } else if (addFriend.source === 'liff_request_friendship') {
      await recheckLineOaFriendshipAndResume();
    }
  } else if (openAddFriend) {
    lineOaFriendshipRequired = true;
    setLineOaFriendshipResumePending();
    const addFriend = await openLineOaAddFriendExperience();
    if (addFriend.source === 'liff_request_friendship') {
      await recheckLineOaFriendshipAndResume();
    }
  }
  return false;
}

async function resumeLineOaFriendshipAfterReturn() {
  if (!hasLineOaFriendshipResumePending() || !isLineIdentityAvailable()) return false;

  await startCustomerCatalogWarmup();
  const restoredSnapshot = restoreGuestDesignSnapshot();
  if (restoredSnapshot?.ok) {
    State.currentStep = 3;
    lineOaFriendshipStep4ResumePending = true;
    State.landingDismissed = true;
    persistLandingDismissed();
    syncShellVisibility();
    saveState();
  }

  const rawIntent = localStorage.getItem(CUSTOMIZATION_LOGIN_INTENT_KEY);
  const intent = parseCustomizationLoginIntent(rawIntent);
  if (intent?.version === 2) {
    const restored = await restoreDeferredLineCallbackBeforeReset(rawIntent);
    if (restored.ok) clearLineOaFriendshipResumePending();
    return restored.ok;
  }

  const friendship = await getLineOaFriendshipStatus();
  if (!friendship.friendFlag || State.currentStep !== 3) {
    if (State.currentStep === 3) {
      const addFriend = await openLineOaAddFriendExperience();
      if (addFriend.source === 'liff_request_friendship') {
        return await recheckLineOaFriendshipAndResume();
      }
    }
    return false;
  }

  lineOaFriendshipRequired = false;
  trackVerifiedLineOaConnection();
  clearLineOaFriendshipResumePending();
  State.currentStep = 4;
  return true;
}

function persistCustomizationLoginIntent(intent) {
  try {
    localStorage.setItem(CUSTOMIZATION_LOGIN_INTENT_KEY, JSON.stringify(intent));
    return true;
  } catch {
    return false;
  }
}

function rememberCustomizationLoginIntent({ targetStep = 1 } = {}) {
  return persistCustomizationLoginIntent({
    ts: Date.now(),
    step: 1,
    targetStep: targetStep === 2 ? 2 : 1
  });
}

function hasCustomizationLoginIntent() {
  const rawIntent = localStorage.getItem(CUSTOMIZATION_LOGIN_INTENT_KEY);
  if (!rawIntent) return false;

  if (parseCustomizationLoginIntent(rawIntent)) return true;

  clearCustomizationLoginIntent();
  return false;
}

function clearCustomizationLoginIntent() {
  try {
    localStorage.removeItem(CUSTOMIZATION_LOGIN_INTENT_KEY);
  } catch {
    // A blocked storage context must not turn a recoverable LINE-start failure into a crash.
  }
}

function restoreCustomizationIntentAfterLogin() {
  if (getRequestedOrderId() || !hasCustomizationLoginIntent()) return;
  if (!isLineIdentityAvailable()) return;

  State.currentStep = 1;
  State.landingDismissed = true;
  persistLandingDismissed();
  syncShellVisibility();
}

async function completeCustomizationStartResume() {
  const loader = DOM.liffLoadingOverlay;
  if (State.currentStep > 1) {
    customizationResumeInProgress = false;
    clearCustomizationLoginIntent();
    if (loader) loader.style.display = 'none';
    return;
  }
  const rawIntent = localStorage.getItem(CUSTOMIZATION_LOGIN_INTENT_KEY);
  const resumeIntent = parseCustomizationLoginIntent(rawIntent);
  const resumeStep = resumeIntent?.version === 1 && resumeIntent.targetStep === 2 ? 2 : 1;

  if (hasCustomizationLoginIntent() && isLineIdentityAvailable() && State.currentStep === 1 && State.landingDismissed) {
    clearCustomizationLoginIntent();
    saveState();
    if (loader) loader.style.display = 'none';
    customizationResumeInProgress = false;
    if (resumeStep === 2) {
      completeLineAuthAttempt({ source: 'customization_resume' });
      setStep1AuthStatus('verified');
      await goToStep(2);
    }
    return;
  }

  if (resumeStep === 2 && State.currentStep === 1 && State.landingDismissed) {
    clearCustomizationLoginIntent();
    saveState();
    if (loader) loader.style.display = 'none';
    customizationResumeInProgress = false;
    lineIdentityFailureCode = lineIdentityFailureCode || 'LINE_AUTH_CANCELLED';
    setStep1AuthStatus('instagram_external');
    return;
  }

  customizationResumeInProgress = false;
  clearCustomizationLoginIntent();
  State.landingDismissed = false;
  persistLandingDismissed();
  syncShellVisibility();
  resetLandingStartAfterFailure();
  if (loader) loader.style.display = 'none';
}

function startLiffLoginForCustomization({
  preserveExistingIntent = false,
  returnStartStatus = false,
  resumeStep = 1,
  keepStep1Visible = false
} = {}) {
  if (getRequestedOrderId()) return returnStartStatus ? false : true;
  if (liffLoginInProgress) {
    console.warn("LIFF login already in progress.");
    return false;
  }

  const loader = DOM.liffLoadingOverlay;
  trackAnalyticsEvent('line_auth_started');
  const persistInitialIntent = () => {
    try {
      const persisted = preserveExistingIntent || rememberCustomizationLoginIntent({ targetStep: resumeStep });
      lineDebugTrace('REMEMBER_INTENT_RESULT', { details: { persisted: persisted !== false } });
      return persisted;
    } catch (error) {
      lineDebugTrace('REMEMBER_INTENT_RESULT', { details: { persisted: false, error: sanitizeLineDebugText(error?.message || error, 120) } });
      throw error;
    }
  };
  saveState();
  setLandingButtonState('line', 'กำลังเปิด...');
  setLiffLoadingMessage('กรุณารอสักครู่ ระบบกำลังเชื่อมต่อบัญชี LINE ของคุณ');
  if (loader) loader.style.display = 'flex';
  liffLoginInProgress = true;
  console.log("LIFF customization login start");
  lineDebugTrace('AUTH_ADAPTER_ENTER', { captureState: true, details: { method: 'LIFF_LOGIN' } });

  const loginResult = invokeInitialLineAuthentication({
    method: 'LIFF_LOGIN',
    isInClient: isLiffInClient(),
    liffInitialized: State.liffInitialized,
    liff: typeof liff === 'undefined' ? null : liff,
    redirectUri: getLiffRedirectUri({ initialIdentity: resumeStep === 1 && !preserveExistingIntent }),
    persistIntent: persistInitialIntent,
    onBeforeLogin: () => lineDebugTrace('BEFORE_LIFF_LOGIN', { captureState: true }),
    onLoginInvoked: () => lineDebugTrace('LIFF_LOGIN_INVOKED', { captureState: true }),
    onLoginReturned: () => {
      lineDebugTrace('LIFF_LOGIN_RETURNED', { captureState: true });
      armLineDebugNoNavigationDetection();
    },
    onLoginThrow: (error) => lineDebugTrace('LIFF_LOGIN_THROW', { captureState: true, details: { error: sanitizeLineDebugText(error?.message || error, 180) } })
  });
  if (!loginResult.started) {
    liffLoginInProgress = false;
    clearCustomizationLoginIntent();
    if (loader) loader.style.display = 'none';
    lineIdentityFailureCode = loginResult.reason;
    reportInitialLineAuthDiagnostic(loginResult);
    console.warn("LIFF customization login failed to start.", loginResult.error);
    trackAnalyticsEvent('line_auth_error', {
      message: loginResult.error?.message || loginResult.reason
    });
    if (keepStep1Visible) {
      if (automaticPlanBAttempted) setStep1AuthStatus('instagram_external');
      else void startAutomaticPlanB(loginResult.reason || 'LINE_LOGIN_START_FAILED');
    } else resetLandingStartAfterFailure();
    return false;
  }
  armLineLoginNavigationGuard();
  return returnStartStatus ? true : false;
}

function openLineConnectEntryForCustomization({
  preserveExistingIntent = false,
  returnStartStatus = false,
  resumeStep = 1,
  keepStep1Visible = false
} = {}) {
  if (getRequestedOrderId()) return returnStartStatus ? false : true;
  if (liffLoginInProgress) return false;

  const loader = DOM.liffLoadingOverlay;
  trackAnalyticsEvent('line_auth_started', { method: 'entry_url' });
  const persistInitialIntent = () => {
    try {
      const persisted = preserveExistingIntent || rememberCustomizationLoginIntent({ targetStep: resumeStep });
      lineDebugTrace('REMEMBER_INTENT_RESULT', { details: { persisted: persisted !== false } });
      return persisted;
    } catch (error) {
      lineDebugTrace('REMEMBER_INTENT_RESULT', { details: { persisted: false, error: sanitizeLineDebugText(error?.message || error, 120) } });
      throw error;
    }
  };
  saveState();
  setLandingButtonState('line', 'กำลังเปิด...');
  setLiffLoadingMessage('กรุณารอสักครู่ ระบบกำลังเชื่อมต่อบัญชี LINE ของคุณ');
  if (loader) loader.style.display = 'flex';
  liffLoginInProgress = true;
  lineDebugTrace('AUTH_ADAPTER_ENTER', { captureState: true, details: { method: 'LIFF_ENTRY' } });

  const entryResult = invokeInitialLineAuthentication({
    method: 'LIFF_ENTRY',
    isInClient: isLiffInClient(),
    liffId: LIFF_ID,
    persistIntent: persistInitialIntent,
    navigate: (entryUrl) => window.location.assign(entryUrl),
    onEntryNavigation: () => lineDebugTrace('LIFF_ENTRY_NAVIGATION', { captureState: true })
  });
  if (!entryResult.started) {
    liffLoginInProgress = false;
    clearCustomizationLoginIntent();
    if (loader) loader.style.display = 'none';
    lineIdentityFailureCode = entryResult.reason;
    reportInitialLineAuthDiagnostic(entryResult);
    console.warn("LINE connect entry failed to open.", entryResult.error);
    trackAnalyticsEvent('line_auth_error', {
      message: entryResult.error?.message || entryResult.reason,
      method: 'entry_url'
    });
    if (keepStep1Visible) {
      if (automaticPlanBAttempted) setStep1AuthStatus('instagram_external');
      else void startAutomaticPlanB(entryResult.reason || 'LINE_LOGIN_START_FAILED');
    } else resetLandingStartAfterFailure();
    return false;
  }
  armLineLoginNavigationGuard();
  return returnStartStatus ? true : false;
}

async function requireLineLoginForCustomization(options = {}) {
  const { showLandingPrompt = false, loginResumeStep = 1 } = options;
  lineDebugTrace('REQUIRE_LINE_LOGIN_ENTER', { captureState: true });
  if (getRequestedOrderId() || State.orderDetailMode || State.paymentCompletedView) return true;
  // LINE identity is mandatory only for the existing mobile and LINE in-app flows.
  // Desktop remains independent of LIFF availability and login state.
  if (!requiresLineLoginForCustomization()) return true;
  const identity = await establishLineIdentityBeforeDesign({
    hasCanonicalIdentity: isLineIdentityAvailable,
    isLiffLoggedIn,
    synchronizeProfile: async () => ({
      ok: await syncLineProfileWithBoundedRetry(),
      reason: lineIdentityFailureCode || 'F05E3'
    }),
    startLogin: async () => {
      if (canUseLiffLoginFromCurrentBrowser()) {
        showToast("เข้าสู่ระบบด้วย LINE เพื่อเริ่มออกแบบกำไล");
        return {
          started: startLiffLoginForCustomization({
            returnStartStatus: true,
            resumeStep: loginResumeStep,
            keepStep1Visible: loginResumeStep === 2
          }) === true
        };
      }
      if (showLandingPrompt) {
        return {
          started: openLineConnectEntryForCustomization({
            returnStartStatus: true,
            resumeStep: loginResumeStep,
            keepStep1Visible: loginResumeStep === 2
          }) === true
        };
      }
      return { started: false, reason: 'LIFF_NOT_READY' };
    }
  });
  if (identity.ok) return true;
  if (identity.state === 'profile_sync_failed') {
    showToast(`${LINE_CONNECT_RETRY_MESSAGE} (${identity.reason})`);
  }
  return false;
}

function getDeferredLineAuthAnalyticsContinuity() {
  const source = analyticsFirstSource || getCurrentAnalyticsSource();
  return {
    visitorId: analyticsVisitorId || localStorage.getItem(ANALYTICS_VISITOR_ID_KEY) || '',
    sessionId: analyticsSessionId || localStorage.getItem(ANALYTICS_SESSION_ID_KEY) || '',
    startedAt: analyticsStartedAt || localStorage.getItem(ANALYTICS_STARTED_AT_KEY) || '',
    lastSeenAt: analyticsLastSeenAt || localStorage.getItem(ANALYTICS_LAST_SEEN_AT_KEY) || '',
    attribution: {
      source: source?.utm_source || '',
      medium: source?.utm_medium || '',
      campaign: source?.utm_campaign || '',
      content: source?.utm_content || '',
      term: source?.utm_term || '',
      platform: source?.platform_guess || ''
    }
  };
}

function isDeferredLineLoginEffectivelyEnabled() {
  return resolveDeferredLineLoginFlag() === true || deferredLoginQaEnabled === true;
}

async function initializeDeferredLoginQaSession() {
  if (IS_UAT_MODE) {
    deferredLoginQaActivationAttempted = false;
    deferredLoginQaEnabled = false;
    return false;
  }
  const activation = await activateDeferredLoginQaSessionFromFragment();
  deferredLoginQaActivationAttempted = activation.attempted === true;
  const state = activation.attempted ? activation : await getValidatedDeferredLoginQaState();
  deferredLoginQaEnabled = state.enabled === true;
  return deferredLoginQaEnabled;
}

async function createDeferredLineAuthHandoff(payload) {
  try {
    const response = await fetch('/api/auth-handoffs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => null);
    return response.ok && typeof result?.token === 'string' ? result : null;
  } catch {
    return null;
  }
}

function startDeferredLineLoginWithPersistedIntent() {
  if (canUseLiffLoginFromCurrentBrowser()) {
    return startLiffLoginForCustomization({ preserveExistingIntent: true, returnStartStatus: true });
  }
  return openLineConnectEntryForCustomization({ preserveExistingIntent: true, returnStartStatus: true });
}

async function beginDeferredStep3AuthBoundary() {
  // Identity is now established at Landing Start. Step 3 only owns the later
  // OA-friendship handoff, never a first-time LINE login/design handoff.
  if (!isLineIdentityAvailable()) {
    return { handled: true, ok: false, reason: 'line_identity_required' };
  }
  if (IS_UAT_MODE) return { handled: false, ok: true };
  const boundary = createDeferredStep3AuthBoundary({
    resolveFeatureEnabled: isDeferredLineLoginEffectivelyEnabled,
    requiresLineLogin: requiresLineLoginForCustomization,
    isAuthenticated: isLineIdentityAvailable,
    saveSnapshot: saveGuestDesignSnapshot,
    createHandoff: createDeferredLineAuthHandoff,
    persistIntent: persistCustomizationLoginIntent,
    clearIntent: clearCustomizationLoginIntent,
    startLineLogin: startDeferredLineLoginWithPersistedIntent,
    getAnalyticsContinuity: getDeferredLineAuthAnalyticsContinuity
  });
  return boundary();
}

function startLineBootstrap() {
  if (lineBootstrapPromise) return lineBootstrapPromise;
  lineBootstrapPromise = (async () => {
    lineBootstrapFailureReason = '';
    await loadProductionLiffConfiguration();
    lineDebugTrace('LIFF_CONFIG_READY', {
      captureState: true,
      details: { configurationReason: sanitizeLineDebugText(liffConfigurationReason, 80) }
    });
    await initLIFF();
    markStartupPerformance('T1_liff_ready');
    return {
      ok: State.liffInitialized === true,
      loggedIn: isLiffLoggedIn(),
      reason: lineIdentityFailureCode || lineBootstrapFailureReason || liffConfigurationReason || ''
    };
  })();
  return lineBootstrapPromise;
}

async function startLineBootstrapWithQuietRecovery() {
  let result = await startLineBootstrap();
  for (const delayMs of [160, 420]) {
    if (result?.ok || !isRecoverableLineBootstrapFailure(result?.reason)) break;
    lineBootstrapPromise = null;
    await new Promise((resolve) => window.setTimeout(resolve, delayMs));
    result = await startLineBootstrap();
  }
  return result;
}

async function loadProductionLiffConfiguration() {
  const isUatHost = window.location.hostname === 'uat.customize.luckycolorstone.com'
    || window.location.hostname.endsWith('.lucky-colorstone.vercel.app')
    || window.location.hostname.includes('lucky-colorstone-uat');
  try {
    const response = await fetch('/api/liff-config', { cache: 'no-store' });
    if (!response.ok) throw new Error('LIFF_CONFIG_HTTP_' + response.status);
    const payload = await response.json();
    const environment = payload?.environment === 'uat' ? 'uat' : 'production';
    const resolved = resolveLiffEnvironmentConfig({ environment, liffId: payload?.liffId });
    LIFF_ID = resolved.liffId;
    liffConfigurationReason = resolved.reason;
  } catch (error) {
    // Never silently fall back to the Production LIFF channel on a UAT host:
    // LINE rejects the Preview callback URL when it belongs to another endpoint.
    if (isUatHost) {
      LIFF_ID = '';
      liffConfigurationReason = 'UAT_LIFF_CONFIG_UNAVAILABLE';
    } else {
      const fallback = resolveLiffEnvironmentConfig({ environment: 'production', liffId: LIFF_ID });
      LIFF_ID = fallback.liffId;
      liffConfigurationReason = fallback.reason;
    }
    console.warn('[liff-config] Unable to load environment-specific LIFF config.', {
      reason: liffConfigurationReason,
      error: String(error?.message || error)
    });
  }
}

// LIFF Initialization
async function initLIFF() {
  const loader = document.getElementById('liffLoadingOverlay');
  if (!LIFF_ID) {
    State.liffInitialized = false;
    lineBootstrapFailureReason = liffConfigurationReason || 'LIFF_ID_MISSING';
    lineDebugTrace('LIFF_INIT_FAIL', { captureState: true, details: { reason: sanitizeLineDebugText(lineBootstrapFailureReason, 80) } });
    console.warn('[uat-liff]', { reason: liffConfigurationReason || 'UAT_LIFF_CONFIG_MISSING' });
    setLiffLoadingMessage('UAT LINE configuration is missing.');
    if (loader) loader.style.display = 'none';
    return;
  }
  if (typeof liff === 'undefined') {
    State.liffInitialized = false;
    lineBootstrapFailureReason = 'LIFF_SDK_UNAVAILABLE';
    lineDebugTrace('LIFF_INIT_FAIL', { captureState: true, details: { reason: 'LIFF_SDK_UNAVAILABLE' } });
    if (loader && !customizationResumeInProgress && !startupOrderReturnInProgress) loader.style.display = 'none';
    console.warn("LIFF SDK is unavailable. Continuing without LINE profile.");
    return;
  }

  try {
    console.log("LIFF init start");
    lineDebugTrace('LIFF_INIT_START', { captureState: true });
    await withTimeout(liff.init({ liffId: LIFF_ID }), 6000, "LIFF init");
    console.log("LIFF init complete");
    State.liffInitialized = true;
    lineBootstrapFailureReason = '';
    lineDebugTrace('LIFF_INIT_OK', { captureState: true });

    const isLoggedIn = liff.isLoggedIn();
    console.log("LIFF isLoggedIn:", isLoggedIn);
    if (isLoggedIn) {
      await syncLineProfileWithBoundedRetry();
    }
  } catch (err) {
    console.warn("LIFF initialization failed or timed out. Continuing without LINE profile.", err);
    State.liffInitialized = false;
    if (isInvalidLineSessionError(err)) {
      lineBootstrapFailureReason = 'LINE_SESSION_INVALID';
      State.lineUserId = '';
      try {
        if (typeof liff?.logout === 'function') liff.logout();
      } catch {}
      saveState();
    } else {
      lineBootstrapFailureReason = /timed out/i.test(String(err?.message || ''))
        ? 'LIFF_INIT_TIMEOUT'
        : 'LIFF_INIT_FAILED';
    }
    lineDebugTrace('LIFF_INIT_FAIL', { captureState: true, details: { reason: sanitizeLineDebugText(err?.message || err, 180) } });
    trackAnalyticsEvent('line_auth_unavailable', {
        message: err?.message || String(err || '')
      });
  } finally {
    if (loader && !customizationResumeInProgress && !startupOrderReturnInProgress) loader.style.display = 'none';
  }
}

function renderStep1AuthStatus() {
  const container = DOM.step1AuthStatus;
  const text = DOM.step1AuthStatusText;
  const action = DOM.btnStep1LineConnect;
  if (!container || !text || !action) return;

  if (step1AuthState === 'instagram_external') {
    container.hidden = false;
    container.dataset.state = 'instagram_external';
    text.textContent = 'กรุณาเปิดเว็บไซต์นี้ผ่าน Safari หรือ Chrome เพื่อเข้าสู่ระบบ LINE';
    action.hidden = true;
    return;
  }
  if (step1AuthState === 'manual' || step1AuthState === 'failed') {
    // The verified flow has no manual LINE login button. A terminal failure
    // becomes the external-browser instruction instead.
    container.hidden = false;
    container.dataset.state = 'instagram_external';
    text.textContent = 'กรุณาเปิดเว็บไซต์นี้ผ่าน Safari หรือ Chrome เพื่อเข้าสู่ระบบ LINE';
    action.hidden = true;
    return;
  }

  const quietBackgroundState = !step1AuthActionStarted
    && (step1AuthState === 'verifying' || step1AuthState === 'required');
  // Eligible external mobile browsers start auth-entry from Next. The normal
  // path has no second primary login button; show it only after a genuine
  // failure or for in-app/explicit contexts.
  if (canUseAutoAuthEntryForCustomization() && step1AuthState !== 'failed' && step1AuthState !== 'manual') {
    container.hidden = true;
    action.hidden = true;
    container.removeAttribute('data-state');
    text.textContent = '';
    return;
  }
  if (
    !requiresLineLoginForCustomization()
    || step1AuthState === 'idle'
    || step1AuthState === 'verified'
    || quietBackgroundState
  ) {
    container.hidden = true;
    action.hidden = true;
    container.removeAttribute('data-state');
    text.textContent = '';
    return;
  }

  container.hidden = false;
  container.dataset.state = step1AuthState;
  if (step1AuthState === 'verifying') {
    text.textContent = 'กรุณารอสักครู่ ระบบกำลังเชื่อมต่อบัญชี LINE ของคุณ';
    action.hidden = true;
    return;
  }

  text.textContent = 'กรุณาเปิดเว็บไซต์นี้ผ่าน Safari หรือ Chrome เพื่อเข้าสู่ระบบ LINE';
  action.textContent = 'เข้าสู่ระบบด้วย LINE';
  action.hidden = true;
}

function setStep1AuthStatus(state) {
  step1AuthState = state;
  renderStep1AuthStatus();
}

async function startProgressiveLineVerification() {
  if (!requiresLineLoginForCustomization()) {
    setStep1AuthStatus('verified');
    return true;
  }
  if (isLineIdentityAvailable()) {
    setStep1AuthStatus('verified');
    return true;
  }
  if (progressiveLineVerificationPromise) return progressiveLineVerificationPromise;

  setStep1AuthStatus('verifying');
  progressiveLineVerificationPromise = (async () => {
    const bootstrap = await startLineBootstrapWithQuietRecovery();
    if (isLineIdentityAvailable()) {
      setStep1AuthStatus('verified');
      return true;
    }
    // Background LIFF/profile failures are recoverable until the customer asks to
    // continue. Keep Step 1 quiet and leave the verified-identity gate on Next.
    setStep1AuthStatus('required');
    return false;
  })().catch(() => {
    setStep1AuthStatus('required');
    return false;
  }).finally(() => {
    if (step1AuthState !== 'verified') progressiveLineVerificationPromise = null;
  });
  return progressiveLineVerificationPromise;
}

async function ensureStep1LineAuthorization() {
  if (!requiresLineLoginForCustomization()) return { ok: true, state: 'desktop_exempt' };
  if (isLineIdentityAvailable()) {
    // A persisted LINE user id or a LIFF login flag is not authentication
    // proof. Require the server to verify the current ID token before Step 2.
    if (!(await verifyExplicitLineIdentity())) {
      lineIdentityFailureCode = 'LINE_ID_TOKEN_REJECTED';
      setStep1AuthStatus('failed');
      return { ok: false, state: 'id_token_verification_failed', reason: lineIdentityFailureCode };
    }
    setStep1AuthStatus('verified');
    return { ok: true, state: 'identity_ready' };
  }

  let bootstrap = await startLineBootstrap();
  if (!bootstrap?.ok && bootstrap?.reason === 'LINE_SESSION_INVALID') {
    if (await recoverInvalidLineSession()) {
      bootstrap = { ok: true, loggedIn: isLiffLoggedIn(), reason: '' };
    }
  } else if (!bootstrap?.ok && isRecoverableLineBootstrapFailure(bootstrap?.reason)) {
    // One explicit user-action retry handles a transient outage that occurred
    // while the customer was on Step 1. Startup retries remain separately capped.
    lineBootstrapPromise = null;
    bootstrap = await startLineBootstrap();
  }

  if (!bootstrap?.ok) {
    lineIdentityFailureCode = bootstrap?.reason || 'LIFF_INIT_FAILED';
    enterLineLoginManualRecovery(lineIdentityFailureCode);
    return { ok: false, state: 'manual_recovery', reason: lineIdentityFailureCode };
  }

  if (isLineIdentityAvailable()) {
    setStep1AuthStatus('verified');
    return { ok: true, state: 'identity_ready' };
  }

  if (isLiffLoggedIn()) {
    const profileSynchronized = await syncLineProfileWithBoundedRetry();
    if (profileSynchronized && isLineIdentityAvailable()) {
      setStep1AuthStatus('verified');
      return { ok: true, state: 'profile_synchronized' };
    }
    lineIdentityFailureCode = lineIdentityFailureCode || 'PROFILE_SYNC_FAILED';
    setStep1AuthStatus('failed');
    return { ok: false, state: 'profile_sync_failed', reason: lineIdentityFailureCode };
  }

  if (canUseLiffLoginFromCurrentBrowser() && !isLiffInClient()) {
    // The LIFF SDK only became ready after the original tap. Ask for another
    // explicit tap so iOS can preserve user activation for liff.login().
    setStep1AuthStatus('required');
    return { ok: false, state: 'login_ready_retry' };
  }

  enterLineLoginManualRecovery('LINE_LOGIN_NOT_AVAILABLE');
  return { ok: false, state: 'manual_recovery', reason: lineIdentityFailureCode };
}

async function attemptStep1AuthorizationAndContinue({ explicitLogin = false } = {}) {
  if (step1ToStep2AuthInProgress || State.currentStep !== 1) return false;
  const authAttempt = readLineAuthAttemptState();
  if (authAttempt?.status === 'failed') {
    setStep1AuthStatus('instagram_external');
    return false;
  }
  if (authAttempt?.status === 'completed' && isLineIdentityAvailable()) {
    // This Step 1 boundary already completed server verification and handoff
    // consumption. Backward navigation must not start another authorization.
    setStep1AuthStatus('verified');
    await goToStep(2);
    return true;
  }
  if (authAttempt?.status === 'completed') {
    clearLineAuthAttemptState();
    clearAutomaticPlanBAttempted();
  }
  if (!authAttempt || authAttempt.status === 'idle') beginLineAuthAttempt();

  // A local LIFF profile is not proof of server verification. Force the
  // production auth-entry boundary for an external mobile identity.
  if (!IS_UAT_MODE && !explicitLogin && requiresLineLoginForCustomization() && isLineIdentityAvailable()
    && !isLiffInClient()
    && !detectBrowserContext(window.navigator.userAgent || '').isInstagram) {
    const started = await startAutoAuthEntryForCustomization({
      keepStep1Visible: true,
      force: true
    });
    if (started) return false;
    if (automaticPlanBAttempted) setStep1AuthStatus('instagram_external');
    else await startAutomaticPlanB('SERVER_VERIFICATION_REQUIRED');
    return false;
  }

  if (!explicitLogin && requiresLineLoginForCustomization()
    && detectBrowserContext(window.navigator.userAgent || '').isInstagram
    && !isLiffInClient()) {
    const started = await startAutomaticPlanB('INSTAGRAM_IAB');
    if (!started) setStep1AuthStatus('instagram_external');
    return false;
  }

  if (!explicitLogin && requiresLineLoginForCustomization() && !isLineIdentityAvailable()) {
    if (canUseAutoAuthEntryForCustomization()) {
      step1AuthActionStarted = true;
      setStep1AuthStatus('verifying');
      const started = await startAutoAuthEntryForCustomization({ keepStep1Visible: true });
      if (started) return false;
      if (automaticPlanBAttempted) setStep1AuthStatus('instagram_external');
      else await startAutomaticPlanB('AUTO_AUTH_ENTRY_FAILED');
      return false;
    }
    if (!canUseAutoAuthEntryForCustomization()) {
      await startAutomaticPlanB('AUTO_LOGIN_UNAVAILABLE');
      return false;
    }
  }

  step1ToStep2AuthInProgress = true;
  DOM.btnNext.disabled = true;
  step1AuthActionStarted = true;
  setStep1AuthStatus('verifying');
  try {
    const authorized = await ensureStep1LineAuthorization({ explicitLogin });
    if (!authorized?.ok) {
      if (!liffLoginInProgress && automaticPlanBAttempted) {
        setStep1AuthStatus('instagram_external');
      } else {
        setStep1AuthStatus(liffLoginInProgress ? 'verifying' : (lineIdentityFailureCode ? 'failed' : 'required'));
      }
      return false;
    }
    completeLineAuthAttempt({ source: 'step1_authorization' });
    clearAutomaticPlanBAttempted();
    setStep1AuthStatus('verified');
    await goToStep(2);
    return true;
  } catch (error) {
    lineDebugTrace('STEP1_LINE_AUTH_FAILED', {
      details: { error: sanitizeLineDebugText(error?.message || error, 180) }
    });
    lineIdentityFailureCode = lineIdentityFailureCode || 'LINE_AUTH_TIMEOUT';
    void startAutomaticPlanB(lineIdentityFailureCode);
    return false;
  } finally {
    step1ToStep2AuthInProgress = false;
    step1AuthActionStarted = false;
    if (State.currentStep === 1) {
      DOM.btnNext.disabled = false;
      configureFooterNavigation();
      renderStep1AuthStatus();
    }
  }
}

function setupProgressiveStep1AuthEvents() {
  if (!DOM.btnStep1LineConnect || DOM.btnStep1LineConnect.dataset.authHandlerReady === 'true') return;
  DOM.btnStep1LineConnect.dataset.authHandlerReady = 'true';
  DOM.btnStep1LineConnect.addEventListener('click', () => {
    if (openManualLineEntryFromUserAction()) return;
    void attemptStep1AuthorizationAndContinue({ explicitLogin: true });
  });
}

function setupLandingEvents() {
  if (!DOM.btnLandingLogin || DOM.btnLandingLogin.dataset.startHandlerReady === 'true') return;
  DOM.btnLandingLogin.dataset.startHandlerReady = 'true';
  DOM.btnLandingLogin.addEventListener('click', async (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    lineDebugTrace('LANDING_START_CLICK', { captureState: true });

    const browserContext = detectBrowserContext(window.navigator.userAgent || '');
    if (browserContext.isInstagram && !browserContext.isLine) {
      attemptInstagramExternalBrowser(browserContext);
      return;
    }

    if (landingStartInProgress) return;
    landingStartInProgress = true;
    lineDebugTrace('START_HANDLER_ENTER', { captureState: true });
    markStartupPerformance('T0_cta_click');
    trackAnalyticsEvent('start_customize_click');
    triggerLandingStartFeedback();
    setLandingButtonState('starting', 'กำลังเปิด...');
    startLandingLoadReassurance();

    if (progressiveStartupEligible) {
      resetStep3DesignState('landing-start');
      clearLineConnectPrompt();
      stopLandingLoadReassurance();
      State.currentStep = 1;
      State.landingDismissed = true;
      persistLandingDismissed();
      if (DOM.liffLoadingOverlay) DOM.liffLoadingOverlay.style.display = 'none';
      markStartupPerformance('T1_progressive_step1_ready');
      await renderApp();
      document.documentElement.classList.remove('instagram-start-pending');
      void startProgressiveLineVerification();
      trackStepView(1);
      markStartupPerformance('T2_progressive_step1_rendered');
      window.requestAnimationFrame(() => markStartupPerformance('T3_progressive_step1_interactive'));
      trackMetaViewContent();
      clearCustomizationLoginIntent();
      resetLandingStartState();
      return;
    }

    try {
      lineDebugTrace('STARTUP_PROMISE_BEGIN', { captureState: true });
      await customerStartupBootstrapPromise;
      lineDebugTrace('STARTUP_PROMISE_RESOLVED', { captureState: true });
    } catch (bootstrapError) {
      lineDebugTrace('STARTUP_PROMISE_REJECTED', { details: { error: sanitizeLineDebugText(bootstrapError?.message || bootstrapError, 180) } });
      console.warn('Start customization blocked by startup bootstrap failure.', bootstrapError);
      resetLandingStartAfterFailure('');
      return;
    }

    resetStep3DesignState('landing-start');

    if (landingConnectPromptVisible) {
      if (canUseLiffLoginFromCurrentBrowser()) {
        startLiffLoginForCustomization();
      } else {
        openLineConnectEntryForCustomization();
      }
      return;
    }

    let canContinue = false;
    try {
      canContinue = await withTimeout(
        requireLineLoginForCustomization({ showLandingPrompt: true }),
        8000,
        "Start customization"
      );
    } catch (startErr) {
      console.warn("Start customization check failed or timed out.", startErr);
      resetLandingStartAfterFailure();
      return;
    }

    if (!canContinue) {
      if (!liffLoginInProgress) {
        showLineConnectPrompt(lineIdentityFailureCode ? '' : LINE_CONNECT_RETRY_MESSAGE);
      }
      return;
    }

    markStartupPerformance('T2_auth_ready');
    clearLineConnectPrompt();
    stopLandingLoadReassurance();
    State.currentStep = 1;
    State.landingDismissed = true;
    persistLandingDismissed();
    markStartupPerformance('T3_minimum_designer_ready');
    await renderApp();
    document.documentElement.classList.remove('instagram-start-pending');
    trackStepView(1);
    markStartupPerformance('T4_step1_rendered');
    window.requestAnimationFrame(() => markStartupPerformance('T5_step1_interactive'));
    trackMetaViewContent();
    void trackTikTokViewContent();
    if (State.currentStep === 1) {
      clearCustomizationLoginIntent();
    }
    resetLandingStartState();
  });
}

// Load State from LocalStorage
function loadPersistedState() {
  const savedState = localStorage.getItem(CUSTOMIZATION_STATE_STORAGE_KEY);
  if (savedState) {
    try {
      const parsed = JSON.parse(savedState);
      State.wristSize = parsed.wristSize || 16.0;
      State.beadSize = hasExplicitBeadSizeSelection(parsed.beadSize)
        ? normalizeBeadSizeOption(parsed.beadSize)
        : null;
      State.mixedPlacingSize = normalizeMixedPlacingSize(parsed.mixedPlacingSize, State.beadSize === MIXED_BEAD_SIZE_MODE ? '6' : (State.beadSize || '6'));
      State.mixedSizeFilter = normalizeMixedSizeFilter(parsed.mixedSizeFilter, String(State.mixedPlacingSize));
      State.ownerName = parsed.ownerName || '';
      State.lineUserId = typeof parsed.lineUserId === 'string' ? parsed.lineUserId : '';
      State.shippingInfo = normalizeShippingInfo(parsed.shippingInfo);
      const persistedCharmIds = Array.isArray(parsed.selectedCharmIds)
        ? parsed.selectedCharmIds
        : parsed.selectedCharmId != null
          ? [parsed.selectedCharmId]
          : [];
      State.selectedCharmIds = normalizeSelectedCharmIds(persistedCharmIds);
      State.approvedPendantAnchors = normalizeApprovedPendantAnchors(parsed.approvedPendantAnchors);
      syncSelectedCharmState();
      State.selectedStones = normalizeSelectedLoopItems(parsed.selectedStones || []);
      State.pearlVariantCursor = normalizeVisualVariantIndex(parsed.pearlVariantCursor)
        ?? migratePearlVisualVariants(State.selectedStones);
      
      // Normalize unique IDs to prevent clashes and empty values
      const seenIds = new Set();
      let maxUniqueId = 0;
      State.selectedStones.forEach((item, idx) => {
        if (!item.uniqueId || seenIds.has(item.uniqueId)) {
          item.uniqueId = idx + 1;
        }
        seenIds.add(item.uniqueId);
        maxUniqueId = Math.max(maxUniqueId, Number(item.uniqueId) || 0);
      });
      State.uniqueCounter = maxUniqueId;
      normalizeSelectedStoneSizes();
      
      State.currentStep = parsed.currentStep || 1;
      DOM.braceletOwnerName.value = State.ownerName;
    } catch (e) {
      console.error("Failed to parse persisted state", e);
    }
  }

  State.landingDismissed = sessionStorage.getItem(LANDING_DISMISSED_KEY) === '1';
}

function resetCustomizationSessionForFreshEntry({ preserveCurrentLineIdentity = false } = {}) {
  const currentLineUserId = preserveCurrentLineIdentity ? State.lineUserId : '';
  const currentOwnerName = preserveCurrentLineIdentity ? State.ownerName : '';
  try {
    localStorage.removeItem(CUSTOMIZATION_STATE_STORAGE_KEY);
    localStorage.removeItem(CHECKOUT_SUMMARY_STORAGE_KEY);
    localStorage.removeItem(STRIPE_ORDER_PAYLOAD_STORAGE_KEY);
  } catch (error) {
    console.warn('Unable to clear stale customization state.', error);
  }
  clearGuestDesignSnapshot();
  clearCustomizationLoginIntent();
  clearLineOaFriendshipResumePending();
  try {
    sessionStorage.removeItem(LANDING_DISMISSED_KEY);
  } catch {
    // Storage may be unavailable in an in-app browser; runtime state remains fresh.
  }

  State.wristSize = 16.0;
  State.beadSize = null;
  State.mixedPlacingSize = 6;
  State.mixedSizeFilter = '6';
  State.ownerName = currentOwnerName;
  State.lineUserId = currentLineUserId;
  State.shippingInfo = {
    recipientName: '',
    phoneNumber: '',
    addressLine: '',
    province: '',
    postalCode: ''
  };
  State.currentStep = 1;
  State.landingDismissed = false;
  resetStep3DesignState('fresh-entry');
  if (DOM.braceletOwnerName) DOM.braceletOwnerName.value = State.ownerName;
}

function resetStep3DesignState(reason = '', options = {}) {
  const params = new URLSearchParams(window.location.search);
  if (getRequestedOrderId() || State.orderDetailMode || params.has('stripe')) return false;

  State.selectedStones = [];
  State.pearlVariantCursor = 0;
  State.selectedCharmIds = [];
  State.approvedPendantAnchors = {};
  syncSelectedCharmState();
  State.activeSlotIndex = null;
  State.newlyAddedIds = [];
  State.uniqueCounter = 0;
  State.activeCategory = 'all';
  State.activeCatalogSection = 'stones';
  State.braceletPreviewImage = '';
  State.braceletPreviewKey = '';
  State.checkoutSummarySnapshot = null;
  document.querySelectorAll('.filter-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.getAttribute('data-category') === State.activeCategory);
  });

  if (options.resetToStep1WhenPastDesign && State.currentStep > 2) {
    State.currentStep = 1;
  }

  try {
    localStorage.removeItem(CHECKOUT_SUMMARY_STORAGE_KEY);
  } catch (error) {
    console.warn('Unable to clear checkout summary snapshot', error);
  }

  return true;
}

// Persist State to LocalStorage
function saveState() {
  braceletLayoutCache = null;
  const stateCopy = {
    wristSize: State.wristSize,
    beadSize: State.beadSize,
    mixedPlacingSize: State.mixedPlacingSize,
    selectedCharmIds: normalizeSelectedCharmIds(State.selectedCharmIds),
    selectedCharmId: State.selectedCharmIds[0] || null,
    approvedPendantAnchors: normalizeApprovedPendantAnchors(State.approvedPendantAnchors),
    selectedStones: normalizeSelectedLoopItems(State.selectedStones),
    pearlVariantCursor: normalizeVisualVariantIndex(State.pearlVariantCursor) ?? 0,
    ownerName: State.ownerName,
    lineUserId: State.lineUserId,
    shippingInfo: normalizeShippingInfo(State.shippingInfo),
    currentStep: State.currentStep
  };
  localStorage.setItem(CUSTOMIZATION_STATE_STORAGE_KEY, JSON.stringify(stateCopy));
}

// Phase 1 guest-design persistence. These helpers are intentionally not called by the
// current flow; mobile LINE login remains before Step 1 until a later flagged phase.
function getGuestDesignSnapshotCatalog() {
  return {
    stones: STONES.filter(isCustomerCatalogItemAvailable),
    charms: getVisibleCharmCatalog(),
    spacers: spacerCatalogCache.filter(isCustomerCatalogItemAvailable),
    slotPlaceableCharms: legacyCharmCatalogCache.filter((charm) => isSlotPlaceableCharmType(charm?.type))
  };
}

function getCanonicalGuestDesignState() {
  return {
    currentStep: State.currentStep,
    wristSize: State.wristSize,
    beadSize: State.beadSize,
    mixedPlacingSize: State.mixedPlacingSize,
    mixedSizeFilter: State.mixedSizeFilter,
    selectedCharmIds: normalizeSelectedCharmIds(State.selectedCharmIds),
    approvedPendantAnchors: normalizeApprovedPendantAnchors(State.approvedPendantAnchors),
    selectedStones: getSelectedLoopItems(),
    pearlVariantCursor: normalizeVisualVariantIndex(State.pearlVariantCursor) ?? 0
  };
}

function saveGuestDesignSnapshot() {
  return writeGuestDesignSnapshot(getCanonicalGuestDesignState());
}

function restoreGuestDesignSnapshot() {
  const result = readGuestDesignSnapshot({ catalog: getGuestDesignSnapshotCatalog() });
  if (!result.ok) return result;

  const { design, step } = result.snapshot;
  State.wristSize = design.wristSize;
  State.beadSize = design.beadSize;
  State.mixedPlacingSize = normalizeMixedPlacingSize(design.mixedPlacingSize, State.beadSize === MIXED_BEAD_SIZE_MODE ? '6' : State.beadSize);
  State.selectedCharmIds = normalizeSelectedCharmIds(design.selectedCharmIds);
  State.approvedPendantAnchors = normalizeApprovedPendantAnchors(design.approvedPendantAnchors);
  syncSelectedCharmState();
  State.selectedStones = normalizeSelectedLoopItems(design.components.map((component) => {
    if (component.type === 'empty') return null;
    if (component.type === 'stone') {
      return {
        componentType: 'stone',
        stoneId: component.id,
        size: Number(component.size || getCurrentBeadSizeMm()),
        visualVariantIndex: component.variant
      };
    }
    if (component.type === 'charm') return { componentType: 'charm', charmId: component.id };
    return { componentType: 'spacer', spacerId: component.id };
  }));
  State.selectedStones.forEach((item, index) => { item.uniqueId = index + 1; });
  State.uniqueCounter = State.selectedStones.length;
  State.pearlVariantCursor = normalizeVisualVariantIndex(design.pearlVariantCursor)
    ?? migratePearlVisualVariants(State.selectedStones);
  normalizeSelectedStoneSizes();
  State.currentStep = step;
  return result;
}

function clearGuestDesignSnapshot() {
  return clearStoredGuestDesignSnapshot();
}

function applyCanonicalGuestDesignSnapshot(snapshot, { targetStep = 4 } = {}) {
  const reconciled = reconcileGuestDesignSnapshot(snapshot, getGuestDesignSnapshotCatalog());
  if (!reconciled.ok) return reconciled;

  const { design } = reconciled.snapshot;
  State.wristSize = design.wristSize;
  State.beadSize = design.beadSize;
  State.mixedPlacingSize = normalizeMixedPlacingSize(design.mixedPlacingSize, State.beadSize === MIXED_BEAD_SIZE_MODE ? '6' : State.beadSize);
  State.selectedCharmIds = normalizeSelectedCharmIds(design.selectedCharmIds);
  State.approvedPendantAnchors = normalizeApprovedPendantAnchors(design.approvedPendantAnchors);
  syncSelectedCharmState();
  State.selectedStones = normalizeSelectedLoopItems(design.components.map((component) => {
    if (component.type === 'empty') return null;
    if (component.type === 'stone') {
      return {
        componentType: 'stone',
        stoneId: component.id,
        size: Number(component.size || getCurrentBeadSizeMm()),
        visualVariantIndex: component.variant
      };
    }
    if (component.type === 'charm') return { componentType: 'charm', charmId: component.id };
    return { componentType: 'spacer', spacerId: component.id };
  }));
  State.selectedStones.forEach((item, index) => { item.uniqueId = index + 1; });
  State.uniqueCounter = State.selectedStones.length;
  State.pearlVariantCursor = normalizeVisualVariantIndex(design.pearlVariantCursor)
    ?? migratePearlVisualVariants(State.selectedStones);
  normalizeSelectedStoneSizes();
  State.currentStep = targetStep === 4 ? 4 : 3;
  State.landingDismissed = true;
  persistLandingDismissed();
  syncShellVisibility();
  try {
    saveState();
  } catch (error) {
    console.warn('Unable to persist restored guest design state.', error);
  }
  return { ok: true, snapshot: reconciled.snapshot, skipped: reconciled.skipped };
}

async function restoreDeferredCallbackDesignToStep3Fallback() {
  // A cancelled, unavailable, or non-friend callback must still resolve to one
  // stable, recoverable Step 3 render. The server handoff and V2 intent remain
  // intact for a later verified retry.
  await startCustomerCatalogWarmup();
  const localSnapshot = restoreGuestDesignSnapshot();
  if (!localSnapshot?.ok) return false;
  return applyCanonicalGuestDesignSnapshot(localSnapshot.snapshot, { targetStep: 3 }).ok;
}

async function verifyExplicitLineIdentity() {
  try {
    const idToken = typeof liff !== 'undefined' && typeof liff.getIDToken === 'function'
      ? await withTimeout(liff.getIDToken(), 5000, 'LINE ID token')
      : '';
    const tokenDiagnostics = getLineIdTokenDiagnostics(idToken);
    if (!idToken) {
      trackAnalyticsEvent('line_auth_failed', { reason: 'id_token_missing' });
      return false;
    }
    if (isLineIdTokenExpired(tokenDiagnostics)) {
      const refreshed = await refreshExpiredLineIdToken('LINE_ID_TOKEN_EXPIRED');
      lineTokenRefreshStarted = refreshed === true;
      return false;
    }
    const response = await fetch('/api/line-id-token/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [AUTO_AUTH_ENTRY_REQUEST_HEADER]: AUTO_AUTH_ENTRY_HEADER
      },
      credentials: 'same-origin',
      body: JSON.stringify({ idToken })
    });
    const result = await response.json().catch(() => null);
    return response.ok && result?.verified === true;
  } catch {
    return false;
  }
}

async function consumeDeferredLineAuthHandoff(token) {
  if (!(await verifyExplicitLineIdentity())) {
    return { ok: false, reason: 'id_token_verification_failed' };
  }
  try {
    const handoffUrl = `/api/auth-handoffs/${encodeURIComponent(token)}`;
    // The production consume endpoint atomically returns the snapshot. Avoid a
    // redundant GET on the successful path; keep GET only as a legacy fallback
    // for old { consumed: true } responses that do not carry the payload.
    const consumeResponse = await fetch(`${handoffUrl}/consume`, {
      method: 'POST'
    });
    const consumeResult = await consumeResponse.json().catch(() => null);
    const consumeConfirmed = consumeResult?.ok === true || consumeResult?.consumed === true;
    let consumedPayload = consumeResult?.payload || null;
    if (consumeResponse.ok && consumeConfirmed && consumedPayload?.designSnapshot) {
      return {
        ok: true,
        snapshot: consumedPayload.designSnapshot,
        analyticsContinuity: consumedPayload.analyticsContinuity || null
      };
    }
    if (consumeResponse.ok && consumeConfirmed) {
      const readResponse = await fetch(handoffUrl);
      const readResult = await readResponse.json().catch(() => null);
      if (readResponse.ok && readResult?.payload?.designSnapshot) {
        consumedPayload = readResult.payload;
        return {
          ok: true,
          snapshot: consumedPayload.designSnapshot,
          analyticsContinuity: consumedPayload.analyticsContinuity || null
        };
      }
    }
    return {
      ok: false,
      reason: consumeResponse.status === 404 ? 'not_found' : 'unavailable'
    };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

async function restoreDeferredLineCallbackBeforeReset(rawIntent) {
  const featureEnabled = isDeferredLineLoginEffectivelyEnabled();
  const plan = planLineCallbackBootstrap({
    rawIntent,
    hasLineIdentity: isLineIdentityAvailable(),
    restoreAlreadyApplied: lineCallbackRestoreGuard.has(parseCustomizationLoginIntent(rawIntent)?.handoffToken),
    featureEnabled
  });
  if (plan.kind !== 'v2-restore-before-reset') return { ok: false, reason: plan.kind };

  const canEnterStep4 = await canEnterOperationalStep4({ openAddFriend: true });
  if (!canEnterStep4) {
    return { ok: false, reason: 'line_oa_friendship_required' };
  }

  await startCustomerCatalogWarmup();
  const restored = await runDormantV2CallbackRestore({
    rawIntent,
    hasLineIdentity: isLineIdentityAvailable(),
    guard: lineCallbackRestoreGuard,
    featureEnabled,
    consumeServerHandoff: consumeDeferredLineAuthHandoff,
    restoreLocalSnapshot: () => readGuestDesignSnapshot({ catalog: getGuestDesignSnapshotCatalog() }),
    applyCanonicalDesign: async (snapshot, { targetStep }) => {
      const applied = applyCanonicalGuestDesignSnapshot(snapshot, { targetStep });
      if (!applied.ok) throw new Error('Unable to reconcile restored guest design.');
    }
  });
  if (restored.ok) {
    applyDeferredLineAuthAnalyticsContinuity(restored.analyticsContinuity);
    lineOaFriendshipRequired = false;
    clearCustomizationLoginIntent();
    clearGuestDesignSnapshot();
    restored.lineOaFriendshipVerified = true;
  }
  return restored;
}

function persistLandingDismissed() {
  if (State.landingDismissed) {
    sessionStorage.setItem(LANDING_DISMISSED_KEY, '1');
  } else {
    sessionStorage.removeItem(LANDING_DISMISSED_KEY);
  }
}

function syncShellVisibility() {
  if (State.landingDismissed) {
    stopLandingLoadReassurance();
  }
  if (DOM.landingView) {
    DOM.landingView.style.display = State.landingDismissed ? 'none' : 'flex';
  }
  const appContainer = document.querySelector('.app-container');
  if (appContainer) {
    appContainer.style.display = State.landingDismissed ? 'flex' : 'none';
  }
}

function clearOAuthQueryParams() {
  const oauthKeys = [
    'code',
    'state',
    'liff.state',
    'access_token',
    'id_token',
    'scope',
    'expires_in',
    'token_type',
    'error',
    'error_description',
    'error_uri'
  ];
  const hasOauthParams = oauthKeys.some((key) => urlParams.has(key));
  if (!hasOauthParams) return;

  const cleanParams = new URLSearchParams(window.location.search);
  oauthKeys.forEach((key) => cleanParams.delete(key));
  const cleanSearch = cleanParams.toString();
  const nextUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash || ''}`;
  window.history.replaceState({}, document.title, nextUrl);
}

function getRequestedOrderId() {
  return String(new URLSearchParams(window.location.search).get('orderId') || '').trim();
}

function getOrderPayloadObject(rawOrder) {
  return rawOrder?.payload && typeof rawOrder.payload === 'object'
    ? rawOrder.payload
    : rawOrder;
}

function firstNonEmptyOrderValue(...values) {
  const value = values.find((entry) => String(entry ?? '').trim());
  return value == null ? '' : String(value).trim();
}

function getOrderIdCandidates(rawOrder) {
  if (!rawOrder || typeof rawOrder !== 'object') return [];
  const payload = rawOrder.payload && typeof rawOrder.payload === 'object'
    ? rawOrder.payload
    : {};
  return [
    rawOrder.id,
    rawOrder.orderId,
    rawOrder.order_id,
    payload.id,
    payload.orderId,
    payload.order_id
  ]
    .map((value) => String(value ?? '').trim())
    .filter(Boolean);
}

function orderMatchesRequestedId(rawOrder, requestedOrderId) {
  const normalizedId = String(requestedOrderId || '').trim();
  if (!normalizedId) return false;
  return getOrderIdCandidates(rawOrder).some((candidate) => candidate === normalizedId);
}

function normalizeSavedOrder(rawOrder) {
  if (!rawOrder || typeof rawOrder !== 'object') return null;

  const payload = rawOrder.payload && typeof rawOrder.payload === 'object'
    ? rawOrder.payload
    : null;
  const canonical = payload ? { ...payload } : { ...rawOrder };
  const id = firstNonEmptyOrderValue(
    canonical.id,
    canonical.orderId,
    rawOrder.id,
    rawOrder.orderId,
    rawOrder.order_id
  );
  const orderId = firstNonEmptyOrderValue(
    canonical.orderId,
    canonical.id,
    rawOrder.orderId,
    rawOrder.id,
    rawOrder.order_id
  );

  return {
    ...canonical,
    id: id || canonical.id,
    orderId: orderId || id || canonical.orderId,
    status: canonical.status || rawOrder.status || '',
    date: canonical.date || rawOrder.date || rawOrder.createdAt || rawOrder.created_at || '',
    customerName: canonical.customerName || rawOrder.customerName || rawOrder.customer_name || '',
    lineUserId: canonical.lineUserId || rawOrder.lineUserId || rawOrder.line_user_id || '',
    stripeCheckoutSessionId: canonical.stripeCheckoutSessionId || rawOrder.stripeCheckoutSessionId || rawOrder.stripe_checkout_session_id || '',
    stripePaymentStatus: canonical.stripePaymentStatus || rawOrder.stripePaymentStatus || rawOrder.stripe_payment_status || '',
    netPrice: canonical.netPrice ?? rawOrder.netPrice ?? rawOrder.net_price,
    finalPrice: canonical.finalPrice ?? rawOrder.finalPrice ?? rawOrder.final_price,
    totalPrice: canonical.totalPrice ?? rawOrder.totalPrice ?? rawOrder.total_price
  };
}

async function fetchOrdersFromApiUrl(apiUrl) {
  const response = await fetch(apiUrl);
  if (!response.ok) {
    throw new Error(`${apiUrl} returned HTTP ${response.status}`);
  }
  const orders = await response.json();
  return Array.isArray(orders) ? orders : [];
}

function getOrderDetailFallbackApiUrls() {
  // The UAT branch never falls back to a production CRM order endpoint.
  return [];
}

async function findSavedOrderByRequestedId(orderId) {
  const primaryOrders = await getSharedOrders();
  const primaryOrder = Array.isArray(primaryOrders)
    ? primaryOrders.find((entry) => orderMatchesRequestedId(entry, orderId))
    : null;
  if (primaryOrder) return normalizeSavedOrder(primaryOrder);

  for (const apiUrl of getOrderDetailFallbackApiUrls()) {
    try {
      const fallbackOrders = await fetchOrdersFromApiUrl(apiUrl);
      const fallbackOrder = fallbackOrders.find((entry) => orderMatchesRequestedId(entry, orderId));
      if (fallbackOrder) return normalizeSavedOrder(fallbackOrder);
    } catch (error) {
      console.warn('Unable to load order detail fallback API', error);
    }
  }

  return null;
}

function decodeOrderConfiguration(configurationCode) {
  const rawCode = String(configurationCode || '').trim();
  if (!rawCode) return null;

  try {
    return JSON.parse(decodeURIComponent(escape(atob(rawCode))));
  } catch (error) {
    console.warn('Unable to decode order configuration code', error);
    return null;
  }
}

function buildLoopItemsFromOrder(order, decodedConfig) {
  const savedSequence = Array.isArray(order?.braceletSequence)
    ? order.braceletSequence
    : Array.isArray(order?.beadMap)
      ? order.beadMap
      : null;

  if (savedSequence?.length) {
    return normalizeSelectedLoopItems(savedSequence.map((item, index) => {
      const itemType = String(item?.componentType || item?.type || 'stone').trim().toLowerCase();
      if (itemType === 'empty') {
        return createEmptyLoopSlot(Number(item?.size || item?.sizeMm || order?.beadSize || State.beadSize), index + 1);
      }
      if (itemType === 'spacer') {
        return {
          componentType: 'spacer',
          spacerId: String(item?.spacerId || item?.id || '').trim(),
          uniqueId: index + 1
        };
      }
      if (itemType === 'charm') {
        const charmId = String(item?.charmId || item?.id || '').trim();
        const charm = getCharmCatalogEntry(charmId);
        if (charm && isAnchoredCharmType(charm.type)) {
          return null;
        }
        return {
          componentType: 'charm',
          charmId,
          uniqueId: index + 1
        };
      }
      return {
        componentType: 'stone',
        stoneId: String(item?.stoneId || item?.id || '').trim(),
        size: Number(item?.size || item?.sizeMm || order?.beadSize || State.beadSize),
        visualVariantIndex: item?.visualVariantIndex ?? item?.variantIndex ?? item?.variant ?? item?.v,
        uniqueId: index + 1
      };
    }).filter(Boolean)).map((item, index) => ({
      ...item,
      uniqueId: index + 1
    }));
  }

  const loopItems = Array.isArray(decodedConfig?.l)
    ? decodedConfig.l.map((item, index) => {
      const itemType = String(item?.t || 'stone').trim().toLowerCase();
      if (itemType === 'empty') {
        return createEmptyLoopSlot(Number(item?.z || item?.l || order?.beadSize || State.beadSize), index + 1);
      }
      if (itemType === 'spacer') {
        return {
          componentType: 'spacer',
          spacerId: String(item?.i || '').trim(),
          uniqueId: index + 1
        };
      }
      if (itemType === 'charm') {
        return {
          componentType: 'charm',
          charmId: String(item?.i || '').trim(),
          uniqueId: index + 1
        };
      }
      return {
        componentType: 'stone',
        stoneId: String(item?.i || '').trim(),
        size: Number(item?.z || item?.l || order?.beadSize || State.beadSize),
        visualVariantIndex: item?.v,
        uniqueId: index + 1
      };
    })
    : null;

  if (loopItems?.length) {
    return normalizeSelectedLoopItems(loopItems).map((item, index) => ({
      ...item,
      uniqueId: index + 1
    }));
  }

  const billingLoopItems = Array.isArray(order?.itemizedBilling)
    ? order.itemizedBilling.flatMap((item) => {
      const itemType = String(item?.componentType || item?.type || 'stone').trim().toLowerCase();
      const quantity = Math.max(1, Number.parseInt(item?.quantity ?? item?.count ?? 1, 10) || 1);
      return Array.from({ length: quantity }, () => {
        if (itemType === 'spacer') {
          return {
            componentType: 'spacer',
            spacerId: String(item?.spacerId || item?.id || '').trim()
          };
        }
        if (itemType === 'charm') {
          const charmId = String(item?.charmId || item?.id || '').trim();
          const charm = getCharmCatalogEntry(charmId);
          if (charm && isAnchoredCharmType(charm.type)) {
            return null;
          }
          return {
            componentType: 'charm',
            charmId
          };
        }
        return {
          componentType: 'stone',
          stoneId: String(item?.stoneId || item?.id || '').trim(),
          size: Number(item?.size || item?.sizeMm || order?.beadSize || State.beadSize)
        };
      });
    }).filter(Boolean)
    : null;

  if (billingLoopItems?.length) {
    return normalizeSelectedLoopItems(billingLoopItems).map((item, index) => ({
      ...item,
      uniqueId: index + 1
    }));
  }

  const configuredStones = Array.isArray(decodedConfig?.s)
    ? decodedConfig.s.map((item, index) => ({
      componentType: 'stone',
      stoneId: String(item?.i || '').trim(),
      size: Number(item?.z || order?.beadSize || State.beadSize),
      uniqueId: index + 1
    }))
    : null;

  if (configuredStones?.length) {
    return normalizeSelectedLoopItems(configuredStones).map((item, index) => ({
      ...item,
      uniqueId: index + 1
    }));
  }

  const orderBeads = Array.isArray(order?.beads)
    ? order.beads.map((bead, index) => ({
      componentType: 'stone',
      stoneId: String(bead?.stoneId || bead?.id || '').trim(),
      size: Number(bead?.size || order?.beadSize || State.beadSize),
      uniqueId: index + 1
    }))
    : [];

  return normalizeSelectedLoopItems(orderBeads).map((item, index) => ({
    ...item,
    uniqueId: index + 1
  }));
}

function getOrderCharmIds(order, decodedConfig) {
  if (Array.isArray(order?.selectedCharms)) {
    const selectedCharmIds = order.selectedCharms
      .map((charm) => typeof charm === 'string' ? charm : charm?.id || charm?.charmId)
      .filter(Boolean);
    if (selectedCharmIds.length > 0) return selectedCharmIds;
  }
  if (Array.isArray(order?.charmIds)) return order.charmIds;
  if (Array.isArray(order?.braceletSequence)) {
    const sequenceCharmIds = order.braceletSequence
      .filter((item) => String(item?.componentType || item?.type || '').trim().toLowerCase() === 'charm')
      .map((item) => item?.charmId || item?.id)
      .filter(Boolean);
    if (sequenceCharmIds.length > 0) return sequenceCharmIds;
  }
  if (Array.isArray(order?.itemizedBilling)) {
    const billingCharmIds = order.itemizedBilling
      .filter((item) => String(item?.componentType || item?.type || '').trim().toLowerCase() === 'charm')
      .flatMap((item) => {
        const charmId = item?.charmId || item?.id;
        const quantity = Math.max(1, Number.parseInt(item?.quantity ?? item?.count ?? 1, 10) || 1);
        return charmId ? Array.from({ length: quantity }, () => charmId) : [];
      });
    if (billingCharmIds.length > 0) return billingCharmIds;
  }
  if (Array.isArray(decodedConfig?.c)) return decodedConfig.c;
  if (Array.isArray(order?.charms)) return order.charms.map((charm) => charm?.id || charm?.charmId);
  return order?.charmId ? [order.charmId] : [];
}

function hydrateStateFromOrder(order) {
  order = normalizeSavedOrder(order) || {};
  const decodedConfig = decodeOrderConfiguration(order?.configurationCode);
  const wristSize = Number(order?.wristSize ?? decodedConfig?.w);

  if (Number.isFinite(wristSize) && wristSize > 0) {
    State.wristSize = wristSize;
  }

  State.beadSize = normalizeBeadSizeOption(order?.beadSize || decodedConfig?.b || State.beadSize);
  State.mixedPlacingSize = normalizeMixedPlacingSize(decodedConfig?.m || order?.mixedPlacingSize, State.beadSize === MIXED_BEAD_SIZE_MODE ? '6' : State.beadSize);
  State.ownerName = String(order?.customerName || decodedConfig?.n || State.ownerName || '').trim();
  State.lineUserId = typeof order?.lineUserId === 'string' ? order.lineUserId : State.lineUserId;
  State.shippingInfo = normalizeShippingInfo(order?.shippingInfo || {
    recipientName: order?.recipientName || '',
    phoneNumber: order?.phoneNumber || '',
    addressLine: order?.addressLine || '',
    province: order?.province || '',
    postalCode: order?.postalCode || ''
  });
  State.selectedCharmIds = normalizeSelectedCharmIds(getOrderCharmIds(order, decodedConfig));
  State.approvedPendantAnchors = {};
  syncSelectedCharmState();
  State.selectedStones = buildLoopItemsFromOrder(order, decodedConfig);
  State.pearlVariantCursor = normalizeVisualVariantIndex(decodedConfig?.v)
    ?? nextPearlVisualVariantCursor(State.selectedStones);
  State.uniqueCounter = State.selectedStones.reduce(
    (maxId, item) => Math.max(maxId, Number(item.uniqueId) || 0),
    0
  );
  State.currentStep = 4;
  State.landingDismissed = true;
  State.orderDetailLoadError = '';
  State.orderDetailSnapshot = order;
  State.orderDetailMode = true;
  State.paymentCompletedView = isPaidOrder(order);
  State.checkoutSummarySnapshot = buildOrderDetailCheckoutSummary(order);

  if (DOM.braceletOwnerName) {
    DOM.braceletOwnerName.value = State.ownerName;
  }
}

async function loadOrderDetailFromUrlIfNeeded() {
  if (IS_UAT_MODE) return false;
  const orderId = getRequestedOrderId();
  if (!orderId) return false;

  State.currentStep = 4;
  State.landingDismissed = true;
  State.orderDetailSnapshot = null;
  State.orderDetailMode = true;
  State.paymentCompletedView = false;

  try {
    console.info(`[orders] direct detail requested ${orderId}`);
    const order = await findSavedOrderByRequestedId(orderId);
    console.info(`[orders] direct detail found ${orderId}: ${Boolean(order)}`);

    if (!order) {
      State.orderDetailLoadError = `We could not find order ${orderId}. Please check the link or contact Lucky Colorstone.`;
      return false;
    }

    hydrateStateFromOrder(order);
    return true;
  } catch (error) {
    console.error('Unable to load order detail from URL', error);
    State.orderDetailLoadError = `We could not load order ${orderId} right now. Please try again later.`;
    return false;
  }
}

// ==========================================
// 5. App Render Routing
// ==========================================
async function renderApp() {
  syncShellVisibility();
  renderStepper();
  await renderStepViews();
  saveState();
  persistLandingDismissed();
}

async function renderStep2ToStep3Atomically() {
  syncShellVisibility();
  syncActiveStepView();
  markStep2ToStep3Timing('T3_step3_visible');
  DOM.stepViews[2]?.setAttribute('aria-busy', 'true');
  renderStepper();
  saveState();
  persistLandingDismissed();
  await new Promise((resolve) => window.requestAnimationFrame(resolve));
  await renderStepViews({ activeViewCommitted: true });
}

function syncActiveStepView() {
  DOM.stepViews.forEach((view, idx) => {
    const stepNum = idx + 1;
    view.classList.toggle('active', stepNum === State.currentStep);
  });
}

// Stepper bar rendering logic
function renderStepper() {
  // Update step node classes
  DOM.stepNodes.forEach((node, idx) => {
    const stepNum = idx + 1;
    node.className = 'step-node';
    if (stepNum < State.currentStep) {
      node.classList.add('completed');
      node.innerHTML = '&#10003;'; // Checkmark
    } else if (stepNum === State.currentStep) {
      node.classList.add('active');
      node.innerHTML = stepNum;
    } else {
      node.innerHTML = stepNum;
    }
  });

  // Calculate stepper line progress
  const progressPercent = ((State.currentStep - 1) / (DOM.stepNodes.length - 1)) * 100;
  DOM.stepProgressLine.style.width = `${progressPercent}%`;

  // Update text label above stepper
  const stepLabels = [
    "Step 1: Select Wrist Size",
    "Step 2: Bead Size Selection",
    "Step 3: Custom Bracelet Designer",
    "Step 4: Summary & Order"
  ];
  DOM.stepIndicatorLabel.innerText = stepLabels[State.currentStep - 1];
}

function getResolvedLayoutFitEligibility(resolvedLayout) {
  const summary = resolvedLayout?.summary || {};
  if (summary.completionEligibility) return summary.completionEligibility;
  return getBraceletCompletionEligibility({
    mode: State.beadSize === 'mixed' ? 'mixed' : 'fixed',
    usedLengthMm: summary.totalUsedLengthMm,
    targetLengthMm: summary.braceletLengthMm,
    fixedComponentLengthMm: State.beadSize === 'mixed' ? 0 : parseInt(State.beadSize, 10),
    supportedComponentLengthsMm: [4, 6, 10]
  });
}

function getStep3ValidationState(resolvedLayout = createCurrentBraceletResolvedLayout()) {
  const {
    braceletLengthMm,
    charmFootprintMm,
    usableBeadLengthMm,
    stoneLengthMm,
    totalUsedLengthMm,
    uniformCapacity
  } = resolvedLayout.summary;
  const spaceLeftRaw = resolvedLayout.summary.spaceLeft;
  const remainingSpace = Math.max(0, spaceLeftRaw);
  const numPlaceholders = resolvedLayout.summary.numPlaceholders;
  const capacity = State.beadSize === 'mixed' ? null : uniformCapacity;
  const fitEligibility = getResolvedLayoutFitEligibility(resolvedLayout);
  const isOverflow = fitEligibility.isOverflow;
  const isFull = fitEligibility.eligible;

  return {
    braceletLengthMm,
    usableBeadLengthMm,
    charmFootprintMm,
    totalDiameter: stoneLengthMm,
    totalUsedLengthMm,
    spaceLeftRaw,
    remainingSpace,
    numPlaceholders,
    capacity,
    isOverflow,
    isFull,
    warningText: isFull ? '' : 'กรุณาเลือกหินให้เต็มวงกำไลก่อนดำเนินการต่อ'
  };
}

function clearInitialLineIdentityCallbackMarker() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('line_auth') !== 'identity') return;
  params.delete('line_auth');
  const cleanSearch = params.toString();
  window.history.replaceState({}, document.title, `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash || ''}`);
}

function getCurrentCheckoutFitEligibility() {
  return getResolvedLayoutFitEligibility(createCurrentBraceletResolvedLayout());
}

const LUCKY_BIRTHDAY_CONSENT_VERSION = 'lucky-birthday-consent-th-v1';

function bangkokDateKey(now = new Date()) {
  const values = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now).reduce((result, part) => ({ ...result, [part.type]: part.value }), {});
  return `${values.year}-${values.month}-${values.day}`;
}

function submitLuckyBirthday(answers = {}) {
  if (answers?.birthdayConsent !== true || !analyticsSessionId) return Promise.resolve(false);
  const year = Number(answers.birthYear);
  const month = Number(answers.birthMonth);
  const day = Number(answers.birthDate);
  const birthDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const parsed = new Date(`${birthDate}T00:00:00.000Z`);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day) || parsed.toISOString().slice(0, 10) !== birthDate || birthDate > bangkokDateKey()) return Promise.resolve(false);
  return fetch('/api/lucky/birthday', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: 'lucky', sessionId: analyticsSessionId, birthDate, consentVersion: LUCKY_BIRTHDAY_CONSENT_VERSION })
  }).then((response) => response.status === 202).catch(() => false);
}

// Dormant Phase 0.5 integration seam: no UI or automatic invocation exists yet.
// Validation completes against a catalog snapshot before this function mutates State.
function applyLumiDesignToStep3(contract) {
  // TURN 10.2: the accepted Lucky design replaces the manual composition, so anything the customer
  // built by hand is reported as one summary before the replacement is committed.
  flushAnalyticsDesignSummary('lucky_accepted');
  const snapshot = createLumiCatalogSnapshot({
    stones: STONES,
    charms: legacyCharmCatalogCache,
    spacers: spacerCatalogCache
  });
  const prepared = prepareLumiStep3Import({ contract, state: State, snapshot });
  commitLumiStep3Import(State, prepared);
  syncSelectedCharmState();
  normalizeSelectedStoneSizes();
  ensureCurrentDesignMatchesBeadSize();
  saveState();
  if (State.currentStep === 3) renderStep3();
  return prepared;
}

function getLumiUiController() {
  if (lumiUiController) return lumiUiController;
  lumiUiController = createLumiUi({
    getContext: () => ({ wristSizeCm: State.wristSize, beadMode: String(State.beadSize), mixedPlacingSize: State.beadSize === MIXED_BEAD_SIZE_MODE ? State.mixedPlacingSize : null }),
    getSnapshot: () => createLumiCatalogSnapshot({ stones: STONES, charms: legacyCharmCatalogCache, spacers: spacerCatalogCache }),
    getState: () => State,
    getComponentName: (id) => STONES.find((item) => item.id === id)?.nameTh || STONES.find((item) => item.id === id)?.name || getCharmCatalogEntry(id)?.nameTh || getCharmCatalogEntry(id)?.name || getSpacerCatalogEntry(id)?.nameTh || String(id),
    getComponentDetails: (id) => { const stone = STONES.find((item) => item.id === id); const charm = getCharmCatalogEntry(id); const spacer = getSpacerCatalogEntry(id); const item = stone || charm || spacer; return item ? { name: item.nameTh || item.name || item.nameEn || String(id), image: item.image?.primary || item.image || '', meaning: stone?.meaningTh || stone?.meaning || charm?.meaningTh || charm?.meaning || '' } : null; },
    getRecommendationPrice: calculateLumiRecommendationPrice,
    hasExistingDesign: () => State.selectedStones.length > 0 || State.selectedCharmIds.length > 0,
    analytics: createLumiAnalytics({ track: (eventName, properties) => { handleLumiUndoBoundaryEvent(eventName); trackAnalyticsEvent(eventName, { ...properties, current_step: 3 }); } }),
    onBasicInfoCompleted: submitLuckyBirthday,
    onAccepted: async ({ action = 'adjust' } = {}) => {
      const luckyUndoSnapshot = pendingLuckyUndoSnapshot;
      pendingLuckyUndoSnapshot = null;
      syncSelectedCharmState();
      normalizeSelectedStoneSizes();
      ensureCurrentDesignMatchesBeadSize();
      saveState();
      if (State.currentStep === 3) renderStep3();
      if (luckyUndoSnapshot) {
        // Issue 6: the replaced bracelet stays recoverable as one explicit undo boundary.
        pushUndoSnapshot(luckyUndoSnapshot);
        syncUndoBaseline();
      }
      showToast('ใสแบบใหแลว');
      // Bugfix 2026-10-11 (issue 5): accepting a Lucky recommendation must never advance the funnel.
      // The accepted design is applied to the active editor and the customer stays on Step 3, free to
      // keep editing; Step 3 -> Step 4 stays an explicit "Next" action. No Lucky callback, render or
      // state-synchronisation path may call goToStep(4).
      if (action === 'use') trackAnalyticsEvent('bracelet_completed', { item_count: getSelectedStoneItems().length });
      return true;
    }
  });
  return lumiUiController;
}

// First-time Step 3 onboarding (presentation/tutorial layer only). Owns the
// component / size / Next / Lucky guided tour and pauses the centre-CTA timeline
// while it is on screen. It never writes design, catalog, pricing or order state.
let step3OnboardingController = null;
function getStep3OnboardingControllerInstance() {
  if (!step3OnboardingController) {
    step3OnboardingController = getStep3OnboardingController({
      suspendLegacyHints: suspendStep3HintsForOnboarding,
      isMixed: () => State.beadSize === MIXED_BEAD_SIZE_MODE,
      pauseCtaTimeline: () => { try { getLumiUiController().pauseEntryTimeline(); } catch (error) { /* presentation only */ } },
      resumeCtaTimeline: () => { try { getLumiUiController().resumeEntryTimeline(); } catch (error) { /* presentation only */ } }
    });
  }
  return step3OnboardingController;
}
function renderLumiStep3Entry() {
  const existing = document.querySelector('#stepView3 .lumi-entry');
  if (lumiFeatureEnabled === false) {
    existing?.remove();
    return;
  }
  const target = document.querySelector('#stepView3 .canvas-container');
  getLumiUiController().mountEntry(target);
  const entry = target?.querySelector('.lumi-entry');
  if (!entry) return;
  entry.classList.add('lumi-center-entry');
  entry.setAttribute('aria-label', 'ให้น้อง Lucky ช่วยเลือกกำไล');
  const image = entry.querySelector('img');
  if (image) image.src = '/assets/lucky/mascot/lucky_03.webp';
}
function ensureStep3WarningElement() {
  let warningEl = document.getElementById('step3NextWarning');
  if (warningEl) return warningEl;
  if (!DOM.appFooter) return null;

  warningEl = document.createElement('div');
  warningEl.id = 'step3NextWarning';
  warningEl.className = 'step3-next-warning';
  warningEl.setAttribute('aria-live', 'polite');
  warningEl.style.display = 'none';
  DOM.appFooter.appendChild(warningEl);
  return warningEl;
}

function syncStep3NextValidationUI(validationState = getStep3ValidationState()) {
  const warningEl = ensureStep3WarningElement();
  const isStep3 = State.currentStep === 3;

  if (DOM.appFooter) {
    DOM.appFooter.classList.toggle('step3-validation-active', false);
    DOM.appFooter.classList.toggle('step3-next-floating', isStep3);
  }

  if (!isStep3) {
    step3NextWasComplete = false;
    window.clearTimeout(step3NextEnterTimer);
    step3NextEnterTimer = null;
    DOM.btnNext?.classList.remove('is-entering');
    DOM.appFooter?.classList.remove('step3-next-floating');
    if (warningEl) {
      warningEl.textContent = '';
      warningEl.style.display = 'none';
    }
    return validationState;
  }

  if (DOM.appFooter) {
    DOM.appFooter.style.display = 'flex';
  }

  DOM.btnNext.disabled = false;
  if (validationState.isFull && !step3NextWasComplete) {
    window.clearTimeout(step3NextEnterTimer);
    DOM.btnNext.classList.remove('is-entering');
    void DOM.btnNext.offsetWidth;
    DOM.btnNext.classList.add('is-entering');
    step3NextEnterTimer = window.setTimeout(() => {
      DOM.btnNext?.classList.remove('is-entering');
      step3NextEnterTimer = null;
    }, 520);
  } else if (!validationState.isFull) {
    window.clearTimeout(step3NextEnterTimer);
    step3NextEnterTimer = null;
    DOM.btnNext.classList.remove('is-entering');
  }
  step3NextWasComplete = validationState.isFull;

  if (warningEl) {
    warningEl.textContent = '';
    warningEl.style.display = 'none';
  }

  return validationState;
}

async function renderStepViews({ activeViewCommitted = false } = {}) {
  const requestedStep = State.currentStep;
  if (State.currentStep === 4 && !step4AuthorizationInProgress && requiresLineOaFriendshipForOperationalStep4()) {
    const canEnterStep4 = await canEnterOperationalStep4();
    if (!canEnterStep4) {
      State.currentStep = 3;
      renderStepper();
      return renderStepViews();
    }
  }
  if (State.currentStep !== 3) {
    stopBerylCatalogRotation();
  }
  if (State.currentStep >= 3) {
    // Catalog-dependent designer and checkout work starts at Step 3; Step 1 and Step 2 do not need it.
    await startCustomerCatalogWarmup();
    legacyCharmCatalogCache = await getLegacyCharmCatalog();
    if (State.currentStep !== requestedStep) {
      if (requestedStep === 3) DOM.stepViews[2]?.removeAttribute('aria-busy');
      return;
    }
    migrateSlotPlaceableCharmSelectionsIntoLoop();
    State.selectedStones = normalizeSelectedLoopItems(State.selectedStones);
    syncSelectedCharmState();
    if (State.currentStep === 3 && !State.orderDetailMode) {
      ensureCurrentDesignMatchesBeadSize();
    }
  }

  if (!activeViewCommitted) syncActiveStepView();

  // Render specific step data
  if (State.currentStep === 1) {
    renderStep1();
  } else if (State.currentStep === 2) {
    renderStep2();
  } else if (State.currentStep === 3) {
    // Automatic catalog/state reconciliation must never look like a user edit.
    syncUndoBaseline();
    renderStep3();
    DOM.stepViews[2]?.removeAttribute('aria-busy');
  } else if (State.currentStep === 4) {
    await renderStep4();
    if (State.orderDetailLoadError) {
      return;
    }
  }

  if (State.currentStep !== 3 && DOM.charmSectionMount) {
    DOM.charmSectionMount.innerHTML = '';
  }

  if (State.currentStep !== 3) {
    if (DOM.appFooter) {
      DOM.appFooter.style.display = 'flex';
    }
    syncStep3NextValidationUI({
      isFull: true,
      warningText: ''
    });
  }

  configureFooterNavigation();
  syncStep3StickyLayer();
  if (State.currentStep === 3) getStep3OnboardingControllerInstance().maybeStart();
}

// Navigate to step
async function goToStep(step) {
  if (step < 1 || step > 4) return;
  const previousStep = State.currentStep;
  if (previousStep === 2 && step === 3) recordStep2Debug('BEFORE_GOTO_STEP3');
  if (step === 4) {
    const fitEligibility = getCurrentCheckoutFitEligibility();
    if (!fitEligibility.eligible) {
      lineOaFriendshipVerifiedForStep4 = false;
      showToast(fitEligibility.reason);
      return false;
    }
    const canEnterStep4 = await canEnterOperationalStep4({ queueStep3Resume: State.currentStep === 3 });
    if (!canEnterStep4) {
      lineOaFriendshipVerifiedForStep4 = false;
      return false;
    }
    if (State.currentStep !== previousStep) {
      lineOaFriendshipVerifiedForStep4 = false;
      return false;
    }
    step4AuthorizationInProgress = true;
  }
  if (State.currentStep === 3 && step !== 3) {
    dismissStep3CategoryHint();
    dismissStep3InfoHint();
  }
  if (State.currentStep === 3 && step < 3) {
    resetStep3DesignState(`step3-back-to-${step}`);
  }
  State.currentStep = step;
  // Explicit undo boundary: entering the designer starts a fresh history for that editing session.
  if (step === 3 && previousStep !== 3) resetUndoHistory();
  if (previousStep === 2 && step === 3) markStep2ToStep3Timing('T2_current_step_changed');
  try {
    if (previousStep === 2 && step === 3) {
      await renderStep2ToStep3Atomically();
    } else {
      await renderApp();
    }
  } finally {
    if (step === 4) step4AuthorizationInProgress = false;
  }
  if (step === 3 && previousStep !== 3) refreshCustomerCatalogForStep3Entry();
  trackStepView(step);
  if (previousStep === 2 && step === 3) recordStep2Debug('AFTER_GOTO_STEP3', { goToStepResult: true });
  return true;
}

function configureFooterNavigation() {
  DOM.appFooter?.classList.toggle('step3-compact-footer', State.currentStep === 3);
  if (DOM.appFooter) {
    DOM.appFooter.style.display = 'flex';
  }

  DOM.btnBack.style.display = '';
  DOM.btnBack.style.visibility = State.currentStep === 1 ? 'hidden' : 'visible';
  DOM.btnNext.disabled = false;

  if (State.currentStep === 1 || State.currentStep === 2) {
    DOM.btnNext.innerHTML = `ถัดไป &nbsp;
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="m9 18 6-6-6-6"/>
      </svg>`;
    DOM.btnNext.className = 'footer-btn btn-next';
    return;
  }

  if (State.currentStep === 3) {
    const validationState = syncStep3NextValidationUI();
    if (DOM.appFooter) {
      DOM.appFooter.style.display = 'flex';
    }
    DOM.btnBack.style.display = '';
    DOM.btnBack.style.visibility = 'visible';
    DOM.btnNext.className = 'footer-btn btn-next';
    DOM.btnNext.innerHTML = `ถัดไป &nbsp;
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="m9 18 6-6-6-6"/>
      </svg>`;
    return;
  }

  if (State.currentStep === 4) {
    if (State.paymentCompletedView) {
      DOM.btnBack.style.display = 'none';
      DOM.btnBack.style.visibility = 'hidden';
      DOM.btnNext.className = 'footer-btn btn-paid-complete';
      DOM.btnNext.disabled = true;
      DOM.btnNext.innerHTML = `การชำระเงินเสร็จสิ้น &nbsp;
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 6 9 17l-5-5"/>
        </svg>`;
      return;
    }

    if (State.orderDetailMode) {
      DOM.btnBack.style.display = '';
      DOM.btnBack.style.visibility = 'visible';
      DOM.btnNext.className = 'footer-btn btn-paid-complete';
      DOM.btnNext.disabled = true;
      DOM.btnNext.innerHTML = `รายละเอียดคำสั่งซื้อ &nbsp;
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 6 9 17l-5-5"/>
        </svg>`;
      return;
    }

    DOM.btnBack.style.display = '';
    DOM.btnBack.style.visibility = 'visible';
    DOM.btnNext.className = 'footer-btn btn-order';
    DOM.btnNext.innerHTML = `ชำระเงิน &nbsp;
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M2 7h20"/>
        <path d="M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>
        <path d="M16 15h2"/>
      </svg>`;
  }
}

// Setup Back/Next Events
function setupNavigationEvents() {
  DOM.btnBack.addEventListener('click', async () => {
    trackAnalyticsEvent('back_clicked', {
      from_step: State.currentStep,
      to_step: Math.max(1, State.currentStep - 1)
    });
    await goToStep(State.currentStep - 1);
  });
  
  DOM.btnNext.addEventListener('click', async () => {
    if (step2ToStep3TransitionInProgress) {
      recordStep2Debug('NEXT_CLICK_IGNORED_TRANSITION_IN_PROGRESS');
      return;
    }
    if (State.currentStep === 3 && step3ToStep4TransitionInProgress) return;
    if (State.currentStep === 4) {
      if (State.orderDetailMode || State.paymentCompletedView) return;
      await handleStripeCheckout();
    } else {
      if (State.currentStep === 1) {
        await attemptStep1AuthorizationAndContinue();
        return;
      }
      if (State.currentStep === 2) {
        if (!hasExplicitBeadSizeSelection()) {
          showToast('กรุณาเลือกขนาดหินก่อน', 3000);
          return;
        }
        step2ToStep3TransitionInProgress = true;
        DOM.btnNext.disabled = true;
        try {
          await goToStep(3);
        } finally {
          step2ToStep3TransitionInProgress = false;
          if (State.currentStep === 3) configureFooterNavigation();
        }
        return;
      }
      if (State.currentStep === 3) {
        ensureCurrentDesignMatchesBeadSize({ showToastNotification: true });
        const validationState = syncStep3NextValidationUI();
        if (!validationState.isFull) {
          showToast('กรุณาใส่หินให้เต็มวงกำไล', 3000);
          return;
        }
        step3ToStep4TransitionInProgress = true;
        DOM.btnNext.disabled = true;
        try {
          const deferredAuth = await beginDeferredStep3AuthBoundary();
          if (State.currentStep !== 3) return;
          if (deferredAuth.handled) {
            if (!deferredAuth.ok) {
              showToast('ไม่สามารถบันทึกแบบกำไลเพื่อเข้าสู่ระบบ LINE ได้ กรุณาลองอีกครั้ง', 3500);
            }
            return;
          }
          trackAnalyticsEvent('bracelet_completed', {
            item_count: getSelectedStoneItems().length
          });
          await goToStep(4);
        } finally {
          step3ToStep4TransitionInProgress = false;
          if (State.currentStep === 3) configureFooterNavigation();
        }
        return;
      }
      await goToStep(State.currentStep + 1);
    }
  });

  // Home Button clicks
  const goHome = async (e) => {
    e.preventDefault();
    trackAnalyticsEvent('home_clicked', { from_step: State.currentStep });
    if (confirm("Go back to Step 1? Your current design will be discarded.")) {
      resetCustomizationSessionForFreshEntry({ preserveCurrentLineIdentity: true });
      State.currentStep = 1;
      State.landingDismissed = true;
      persistLandingDismissed();
      await renderApp();
    }
  };
  DOM.btnHome.addEventListener('click', goHome);
  DOM.headerLogo.addEventListener('click', goHome);

  // CRM Sandbox direct submit button
  const btnSubmitCRM = document.getElementById('btnSubmitCRM');
  if (btnSubmitCRM) {
    btnSubmitCRM.addEventListener('click', () => {
      submitOrderToCRM();
    });
  }

  if (DOM.btnPayWithStripe) {
    DOM.btnPayWithStripe.addEventListener('click', async () => {
      await handleStripeCheckout();
    });
  }
}

function setCallbackBootstrapHold(active) {
  callbackBootstrapHoldActive = active === true;
  document.documentElement.classList.toggle('callback-bootstrap-hold', callbackBootstrapHoldActive);
  if (DOM.callbackBootstrapOverlay) {
    DOM.callbackBootstrapOverlay.setAttribute('aria-hidden', callbackBootstrapHoldActive ? 'false' : 'true');
  }
}

function clearShippingValidation() {
  if (DOM.shippingValidationMessage) {
    DOM.shippingValidationMessage.textContent = '';
    DOM.shippingValidationMessage.hidden = true;
  }

  SHIPPING_FIELD_CONFIG.forEach(({ domKey }) => {
    const input = DOM[domKey];
    if (input) {
      input.classList.remove('is-invalid');
    }
  });
}

function updateShippingField(key, value) {
  State.shippingInfo = {
    ...normalizeShippingInfo(State.shippingInfo),
    [key]: value
  };
  saveState();
}

function renderShippingForm() {
  const shippingInfo = getShippingInfoSnapshot();

  SHIPPING_FIELD_CONFIG.forEach(({ key, domKey }) => {
    const input = DOM[domKey];
    if (input && input.value !== shippingInfo[key]) {
      input.value = shippingInfo[key];
    }
  });

  clearShippingValidation();
}

function validateShippingInfo() {
  const shippingInfo = getShippingInfoSnapshot({ trimValues: true });
  const missingFields = SHIPPING_FIELD_CONFIG.filter(({ key }) => !shippingInfo[key]);

  clearShippingValidation();

  if (missingFields.length === 0) {
    State.shippingInfo = shippingInfo;
    saveState();
    return shippingInfo;
  }

  const message = `กรุณากรอกข้อมูลสำหรับจัดส่งให้ครบ: ${missingFields.map(({ label }) => label).join(', ')}`;
  if (DOM.shippingValidationMessage) {
    DOM.shippingValidationMessage.textContent = message;
    DOM.shippingValidationMessage.hidden = false;
  }

  missingFields.forEach(({ domKey }) => {
    const input = DOM[domKey];
    if (input) {
      input.classList.add('is-invalid');
    }
  });

  const firstMissingInput = DOM[missingFields[0].domKey];
  if (firstMissingInput) {
    firstMissingInput.focus();
    firstMissingInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  showToast(message);
  return null;
}

function setupShippingFormEvents() {
  SHIPPING_FIELD_CONFIG.forEach(({ key, domKey }) => {
    const input = DOM[domKey];
    if (!input) return;

    input.addEventListener('input', () => {
      updateShippingField(key, input.value);
      if (DOM.shippingValidationMessage && !DOM.shippingValidationMessage.hidden) {
        clearShippingValidation();
      }
    });

    input.addEventListener('blur', () => {
      updateShippingField(key, input.value.trim());
      renderShippingForm();
    });
  });
}

// ==========================================
// 6. Step 1: Wrist Size Logic
// ==========================================
function initWristSizeGrid() {
  document.querySelectorAll('[data-wrist-offset]').forEach((button) => {
    button.addEventListener('click', () => {
      dismissWristPickerHint();
      const offset = Number(button.getAttribute('data-wrist-offset'));
      const nextSize = getWristSizeByOffset(offset);
      if (nextSize != null) {
        setWristSize(nextSize);
      }
    });
  });

  document.getElementById('wristSizePrev')?.addEventListener('click', () => {
    dismissWristPickerHint();
    const nextSize = getWristSizeByOffset(-1);
    if (nextSize != null) {
      setWristSize(nextSize);
    }
  });

  document.getElementById('wristSizeNext')?.addEventListener('click', () => {
    dismissWristPickerHint();
    const nextSize = getWristSizeByOffset(1);
    if (nextSize != null) {
      setWristSize(nextSize);
    }
  });

  setupWristWheelDrag();
  
  DOM.braceletOwnerName.addEventListener('input', (e) => {
    State.ownerName = e.target.value.trim();
    saveState();
  });
}

function getCurrentWristSizeIndex() {
  return WRIST_SIZES.findIndex((size) => size === State.wristSize);
}

function getWristSizeByOffset(offset) {
  const currentIndex = getCurrentWristSizeIndex();
  if (currentIndex < 0) return null;
  return WRIST_SIZES[currentIndex + offset] ?? null;
}

function setWristSize(size) {
  if (!WRIST_SIZES.includes(size) || State.wristSize === size) return;

  State.wristSize = size;
  trackAnalyticsEvent('wrist_size_selected', {
    wrist_size: size
  });
  syncWristSizeDisplay();

  // Save owner name
  State.ownerName = DOM.braceletOwnerName.value.trim();

  saveState();
  updateEstimationText();

  // If uniform bead size was set, we might need to adjust selectedStones loop capacity
  if (State.beadSize !== 'mixed') {
    adjustBeadsToNewCapacity();
  }
}

function moveWristSizeByOffset(offset) {
  const nextSize = getWristSizeByOffset(offset);
  if (nextSize != null) {
    setWristSize(nextSize);
  }
}

function setupWristWheelDrag() {
  const wheel = document.getElementById('wristWheelDisplay');
  if (!wheel || wheel.dataset.dragReady === 'true') return;

  const swipeThresholdPx = 24;
  let activeDragInput = '';
  let lastY = 0;

  const applyDragDelta = (currentY) => {
    const deltaY = currentY - lastY;
    if (Math.abs(deltaY) < swipeThresholdPx) return;

    moveWristSizeByOffset(deltaY < 0 ? 1 : -1);
    lastY = currentY;
  };

  const beginDrag = (clientY, inputType) => {
    dismissWristPickerHint();
    isDraggingWristPicker = true;
    activeDragInput = inputType;
    lastY = clientY;
    wheel.classList.add('is-dragging');
    document.body.classList.add('is-wrist-picker-dragging');
  };

  const moveDrag = (event, clientY) => {
    if (!isDraggingWristPicker) return;
    event.preventDefault();
    event.stopPropagation();
    applyDragDelta(clientY);
  };

  const stopDrag = (event) => {
    if (!isDraggingWristPicker) return;
    event?.stopPropagation?.();
    isDraggingWristPicker = false;
    activeDragInput = '';
    wheel.classList.remove('is-dragging');
    document.body.classList.remove('is-wrist-picker-dragging');
  };

  wheel.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (activeDragInput === 'touch' && event.pointerType === 'touch') return;
    beginDrag(event.clientY, 'pointer');
    wheel.setPointerCapture?.(event.pointerId);
  });

  wheel.addEventListener('pointermove', (event) => {
    if (activeDragInput !== 'pointer') return;
    moveDrag(event, event.clientY);
  }, { passive: false });

  wheel.addEventListener('pointerup', (event) => {
    if (activeDragInput !== 'pointer') return;
    wheel.releasePointerCapture?.(event.pointerId);
    stopDrag(event);
  });
  wheel.addEventListener('pointercancel', (event) => {
    if (activeDragInput !== 'pointer') return;
    wheel.releasePointerCapture?.(event.pointerId);
    stopDrag(event);
  });
  wheel.addEventListener('touchstart', (event) => {
    if (activeDragInput === 'pointer') return;
    const touch = event.touches?.[0];
    if (!touch) return;
    beginDrag(touch.clientY, 'touch');
  }, { passive: true });
  wheel.addEventListener('touchmove', (event) => {
    if (activeDragInput !== 'touch') return;
    const touch = event.touches?.[0];
    if (!touch) return;
    moveDrag(event, touch.clientY);
  }, { passive: false });
  wheel.addEventListener('touchend', (event) => {
    if (activeDragInput !== 'touch') return;
    stopDrag(event);
  }, { passive: false });
  wheel.addEventListener('touchcancel', (event) => {
    if (activeDragInput !== 'touch') return;
    stopDrag(event);
  }, { passive: false });
  document.addEventListener('touchmove', (event) => {
    if (!isDraggingWristPicker) return;
    event.preventDefault();
    event.stopPropagation();
  }, { passive: false });
  document.addEventListener('touchend', (event) => {
    if (activeDragInput !== 'touch') return;
    stopDrag(event);
  }, { passive: false });
  document.addEventListener('touchcancel', (event) => {
    if (activeDragInput !== 'touch') return;
    stopDrag(event);
  }, { passive: false });
  wheel.addEventListener('wheel', (event) => {
    if (Math.abs(event.deltaY) < 10) return;
    dismissWristPickerHint();
    event.preventDefault();
    moveWristSizeByOffset(event.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  wheel.dataset.dragReady = 'true';
}

function renderStep1() {
  syncWristSizeDisplay();
  DOM.braceletOwnerName.value = State.ownerName;
  showWristPickerHint();
  renderStep1AuthStatus();
}

function showWristPickerHint() {
  const wheel = document.getElementById('wristWheelDisplay');
  if (!wheel || sessionStorage.getItem(WRIST_PICKER_HINT_DISMISSED_KEY) === 'true') return;

  window.clearTimeout(wristPickerHintTimer);
  wheel.classList.add('show-swipe-hint');
  wristPickerHintTimer = window.setTimeout(() => {
    dismissWristPickerHint();
  }, 2500);
}

function dismissWristPickerHint() {
  const wheel = document.getElementById('wristWheelDisplay');
  window.clearTimeout(wristPickerHintTimer);
  wristPickerHintTimer = null;
  wheel?.classList.remove('show-swipe-hint');
  sessionStorage.setItem(WRIST_PICKER_HINT_DISMISSED_KEY, 'true');
}

function syncWristSizeDisplay() {
  if (DOM.visualWristSizeText) {
    DOM.visualWristSizeText.textContent = `${State.wristSize.toFixed(1)} cm`;
  }
  if (DOM.displaySizeValue) {
    DOM.displaySizeValue.textContent = State.wristSize.toFixed(1);
  }
  document.querySelectorAll('[data-wrist-offset]').forEach((button) => {
    const offset = Number(button.getAttribute('data-wrist-offset'));
    const nextSize = getWristSizeByOffset(offset);
    button.textContent = nextSize == null ? '' : nextSize.toFixed(1);
    button.disabled = nextSize == null;
    button.setAttribute('aria-hidden', nextSize == null ? 'true' : 'false');
  });

  const prevButton = document.getElementById('wristSizePrev');
  const nextButton = document.getElementById('wristSizeNext');
  if (prevButton) {
    prevButton.disabled = getWristSizeByOffset(-1) == null;
  }
  if (nextButton) {
    nextButton.disabled = getWristSizeByOffset(1) == null;
  }
}

// ==========================================
// 7. Step 2: Bead Size Logic
// ==========================================
function getStep2SupportThumbnailSources(kind) {
  if (kind === 'charm') {
    const spacerSources = applyCatalogLayoutOrder(
      spacerCatalogCache.filter(isCustomerCatalogItemAvailable),
      'spacers'
    )
      .map((spacer) => withCatalogImageVersion(spacer.image, spacer))
      .filter((image) => image && !image.includes('_placeholder'));

    return spacerSources.length > 0 ? spacerSources : [
      '/assets/spacers/diamond-ball-orange-9mm.png',
      '/assets/spacers/diamond-ball-pink-9mm.png',
      '/assets/spacers/diamond-ball-purple-9mm.png',
      '/assets/spacers/diamond-ball-white-9mm.png',
      '/assets/spacers/golden-ball-7mm.png',
      '/assets/spacers/flower-gold-6mm.png',
      '/assets/spacers/flower-silver-6mm.png'
    ];
  }

  const fallbackSources = ['/assets/charms/pixiu/px01.webp', '/assets/charms/pixiu/px02.webp', '/assets/charms/takrud/tg01.webp'];
  const visibleCharms = applyCatalogLayoutOrder(getVisibleCharmCatalog(), 'charms');
  const filteredSources = visibleCharms
    .filter((charm) => {
      const categoryTokens = [
        charm.categoryId,
        charm.category,
        charm.collection,
        charm.type,
        charm.slug
      ].map(normalizeCatalogToken);

      return categoryTokens.some((token) => token === 'pixiu' || token === 'takrud');
    })
    .map((charm) => ({ charm, image: withCatalogImageVersion(charm.image, charm) }))
    .filter(({ image }) => image && image !== CHARM_PLACEHOLDER_IMAGE && !image.includes('_placeholder'))
    .map(({ image }) => image);

  return filteredSources.length > 0 ? filteredSources : fallbackSources;
}

function updateStep2SupportThumbnails({ animate = true } = {}) {
  const thumbs = document.querySelectorAll('#stepView2 [data-support-thumbnail]');
  if (!thumbs.length) return;

  thumbs.forEach((thumb) => {
    const kind = thumb.getAttribute('data-support-thumbnail');
    const sources = getStep2SupportThumbnailSources(kind);
    if (!sources.length) return;

    const img = thumb.querySelector('img');
    if (!img) return;

    const source = sources[step2SupportRotationFrame % sources.length];
    if (img.getAttribute('src') === source) return;

    const applySource = () => {
      img.src = source;
      window.requestAnimationFrame(() => thumb.classList.remove('is-switching'));
    };

    if (!animate) {
      img.src = source;
      thumb.classList.remove('is-switching');
      return;
    }

    thumb.classList.add('is-switching');
    window.setTimeout(applySource, 160);
  });
}

function startStep2SupportRotation() {
  updateStep2SupportThumbnails({ animate: false });
  if (step2SupportRotationTimer) return;

  step2SupportRotationTimer = window.setInterval(() => {
    if (State.currentStep !== 2) return;
    step2SupportRotationFrame += 1;
    updateStep2SupportThumbnails();
  }, STEP2_SUPPORT_ROTATION_MS);
}

function initBeadSizeOptions() {
  DOM.beadSizeCards.forEach(card => {
    card.addEventListener('pointerdown', () => {
      recordStep2Debug('CARD_POINTERDOWN', { clickedValue: card.getAttribute('data-bead-size') });
    });
    card.addEventListener('click', async () => {
      const targetBeadSize = normalizeBeadSizeOption(card.getAttribute('data-bead-size'));
      step2Debug.clickedCard = card.getAttribute('data-bead-size');
      recordStep2Debug('CARD_CLICK', { clickedValue: step2Debug.clickedCard });
      
      if (State.beadSize === targetBeadSize) return;
      const convertingFromMixed = State.beadSize === MIXED_BEAD_SIZE_MODE && targetBeadSize !== MIXED_BEAD_SIZE_MODE;

      if (convertingFromMixed && State.selectedStones.length > 0) {
        const preview = transitionBraceletSizeMode(State, targetBeadSize, STONES);
        if (!preview.ok) {
          const names = preview.unsupportedStones
            .map(({ stoneId }) => STONES.find((stone) => stone.id === stoneId)?.nameTh || stoneId)
            .join(', ');
          showToast(`Cannot convert to ${targetBeadSize}mm. Unsupported stones: ${names}`);
          return;
        }
        const confirmed = await showCustomConfirm(
          `Convert every placed stone to ${targetBeadSize}mm?`,
          'Convert bead size'
        );
        if (!confirmed) return;
      }

      recordStep2Debug('BEFORE_SIZE_TRANSITION', { clickedValue: targetBeadSize });
      const transition = applyBraceletSizeModeTransition(targetBeadSize);
      step2Debug.lastTransitionResult = transition.ok ? 'OK' : (transition.reason || 'FAILED');
      if (!transition.ok) {
        recordStep2Debug('AFTER_SIZE_TRANSITION', { transitionResult: step2Debug.lastTransitionResult });
        showToast('Some selected stones do not support this bead size.');
        return;
      }
      if (convertingFromMixed) {
        const trimResult = trimTrailingOverflowAfterFixedConversion({
          state: State,
          targetLengthMm: getBraceletLengthMm(),
          getComponentLengthMm: getLoopItemLengthMm
        });
        Object.assign(State, trimResult.state);
        if (trimResult.removedComponents.length > 0) {
          const removedIds = trimResult.removedComponents
            .map((component) => component.uniqueId || component.stoneId || component.spacerId || component.charmId || 'component')
            .join(', ');
          console.info('[mixed-to-fixed-trim]', { targetBeadSize, removedComponents: trimResult.removedComponents });
          showToast(`Removed trailing components to fit ${targetBeadSize}mm: ${removedIds}`);
        }
      }
      trackAnalyticsEvent('bead_size_selected', {
        bead_size: targetBeadSize
      });
      if (!convertingFromMixed) {
        removeInvalidDesignerItemsForBeadSize({ showToastNotification: true });
      }

      DOM.beadSizeCards.forEach(c => {
        const active = c.getAttribute('data-bead-size') === State.beadSize;
        c.classList.toggle('active', active);
        c.setAttribute('aria-checked', active ? 'true' : 'false');
      });
      recordStep2Debug('AFTER_SIZE_TRANSITION', { transitionResult: step2Debug.lastTransitionResult });
      
      updateEstimationText();
      
      if (State.selectedStones.length > 0 && !convertingFromMixed) {
        const newSize = getCurrentBeadSizeMm();
        State.selectedStones.forEach((item) => {
          if (isEmptyLoopSlot(item) || isSelectedSpacerItem(item) || isSelectedCharmItem(item)) return;
          item.size = newSize;
        });
        adjustBeadsToNewCapacity();
      }
      
      saveState();
      recordStep2Debug('AFTER_STEP2_RENDER');
    });
  });
}

function updateEstimationText() {
  if (!DOM.estimationWristSizeText && !DOM.estimationLengthText && !DOM.estimationCapacityText) {
    return;
  }

  const capacityMetrics = getCurrentBraceletCapacityMetrics();
  const braceletLenMm = capacityMetrics.braceletLengthMm;
  if (DOM.estimationWristSizeText) {
    DOM.estimationWristSizeText.textContent = `${State.wristSize.toFixed(1)} cm`;
  }
  if (DOM.estimationLengthText) {
    DOM.estimationLengthText.textContent = `${(State.wristSize + TOLERANCE_CM).toFixed(1)} cm (${braceletLenMm}mm)`;
  }
  
  const size = getCurrentBeadSizeMm();
  const capacity = capacityMetrics.uniformCapacity ?? Math.floor(capacityMetrics.usableBeadLengthMm / size);
  if (DOM.estimationCapacityText) {
    DOM.estimationCapacityText.textContent = `Fits approximately ${capacity} beads (${size}mm).`;
  }
}

function adjustBeadsToNewCapacity() {
  const { usableBeadLengthMm } = getCurrentBraceletCapacityMetrics();
  let usedLengthMm = 0;
  let keptCount = 0;

  for (const item of State.selectedStones) {
    const itemLengthMm = getLoopItemLengthMm(item);
    if ((usedLengthMm + itemLengthMm) > usableBeadLengthMm + 1.0) {
      break;
    }
    usedLengthMm += itemLengthMm;
    keptCount += 1;
  }

  const trimmed = keptCount < State.selectedStones.length;
  if (trimmed) {
    State.selectedStones = State.selectedStones.slice(0, keptCount);
    State.activeSlotIndex = null;
  }

  // Bugfix 2026-10-11 (task 5): a retained empty slot is an editor position for a deleted bead, not a
  // physical component. It may only survive while bead space is still free (it is the "refill here"
  // affordance). Once a new stone or talisman consumes that free space, keeping the retained slot
  // leaves a ghost ring position behind: the canvas then draws the deleted bead's footprint as well as
  // the new talisman, so the rendered loop no longer matches the physical bracelet (beads shrink and
  // the ring is over-filled) and the customer sees empty positions that cannot be filled. Consume them
  // here so the rendered circumference always equals the physical one.
  const retainedSlotLengthMm = State.selectedStones.reduce((sum, item) => (
    isEmptyLoopSlot(item) ? sum + Number(item?.size || 0) : sum
  ), 0);
  if ((usedLengthMm + retainedSlotLengthMm) > usableBeadLengthMm + 1.0) {
    const hadRetainedSlot = State.selectedStones.some((item) => isEmptyLoopSlot(item));
    if (hadRetainedSlot) {
      State.selectedStones = State.selectedStones.filter((item) => !isEmptyLoopSlot(item));
      State.activeSlotIndex = null;
    }
  }

  if (trimmed) {
    showToast(`Removed trailing components to fit new size capacity.`);
  }
}

function renderStep2() {
  step2Debug.renderSequence += STEP2_DEBUG_ENABLED ? 1 : 0;
  recordStep2Debug('STEP2_RENDER');
  DOM.beadSizeCards.forEach(c => {
    const active = hasExplicitBeadSizeSelection()
      && c.getAttribute('data-bead-size') === State.beadSize;
    c.classList.toggle('active', active);
    c.setAttribute('aria-checked', active ? 'true' : 'false');
  });
  startStep2SupportRotation();
  updateEstimationText();
}

function initCharmSelection() {
  // Charm cards attach their own click handlers when rendered.
  // Avoid duplicate selection by not binding a second delegated listener here.
}

function formatDisplayPrice(value) {
  return `฿${Number(value || 0).toLocaleString()}`;
}

function buildStoneCard({
  rootTag = 'div',
  dataAttributeName,
  dataAttributeValue,
  image,
  imageAlt,
  imageClassName = 'stone-img',
  imageStyle = null,
  mediaLabel = '',
  badge = null,
  soldOut = false,
  nameTh,
  nameEn,
  priceText,
  isSelected = false,
  selectedClassName = 'selected',
  onCardClick = null,
  onInfoClick = null,
  onActionClick = null,
  actionText = '+',
  actionTitle = '',
  actionAriaLabel = ''
}) {
  const card = document.createElement(rootTag);
  card.className = `stone-card${isSelected && !soldOut ? ` ${selectedClassName}` : ''}${soldOut ? ' stone-card--sold-out' : ''}`;
  card.setAttribute('data-stock-state', soldOut ? 'sold_out' : 'in_stock');
  if (soldOut) card.setAttribute('aria-disabled', 'true');

  if (rootTag === 'button') {
    card.type = 'button';
    card.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
  }

  if (dataAttributeName) {
    card.setAttribute(`data-${dataAttributeName}`, dataAttributeValue ?? '');
  }

  if (badge) {
    const badgeElement = document.createElement('span');
    badgeElement.className = `product-badge product-badge--${badge.variant}`;
    badgeElement.textContent = badge.label;
    if (badge.textColor) badgeElement.style.color = badge.textColor;
    if (badge.backgroundColor) badgeElement.style.backgroundColor = badge.backgroundColor;
    card.appendChild(badgeElement);
  }

  if (onInfoClick) {
    const infoBtn = document.createElement('button');
    infoBtn.className = 'info-icon-btn';
    infoBtn.type = 'button';
    infoBtn.innerHTML = 'i';
    infoBtn.title = 'View Information';
    infoBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      onInfoClick();
    });
    card.appendChild(infoBtn);
  }

  const imgCont = document.createElement('div');
  imgCont.className = 'stone-img-container';

  if (image) {
    const img = document.createElement('img');
    img.src = withCatalogImageVersion(image);
    img.alt = imageAlt;
    img.className = imageClassName;
    // Performance: catalog/card thumbnails are never required for the bracelet itself, so they are
    // decoded off the critical path. The bracelet SVG images keep their existing eager loading.
    img.loading = 'lazy';
    img.decoding = 'async';
    if (imageStyle && typeof imageStyle === 'object') {
      Object.entries(imageStyle).forEach(([property, value]) => {
        img.style.setProperty(property, value);
      });
    }
    imgCont.appendChild(img);
  } else if (mediaLabel) {
    const label = document.createElement('span');
    label.className = 'stone-card-media-label';
    label.textContent = mediaLabel;
    imgCont.appendChild(label);
  }

  card.appendChild(imgCont);

  if (soldOut) {
    const overlay = document.createElement('div');
    overlay.className = 'sold-out-overlay';
    const pill = document.createElement('span');
    pill.className = 'sold-out-pill';
    pill.textContent = 'SOLD OUT';
    overlay.appendChild(pill);
    imgCont.appendChild(overlay);
  }

  const details = document.createElement('div');
  details.className = 'stone-details';

  const thName = document.createElement('div');
  thName.className = 'stone-name-th';
  thName.textContent = nameTh;
  details.appendChild(thName);

  const enName = document.createElement('div');
  enName.className = 'stone-name-en';
  enName.textContent = nameEn;
  details.appendChild(enName);

  const priceRow = document.createElement('div');
  priceRow.className = 'stone-price-row';

  const priceTag = document.createElement('div');
  priceTag.className = 'stone-price-tag';
  priceTag.textContent = priceText;
  priceRow.appendChild(priceTag);

  if (onActionClick) {
    const actionBtn = document.createElement('button');
    actionBtn.className = `stone-add-btn${isSelected && !soldOut ? ' selected' : ''}`;
    actionBtn.type = 'button';
    actionBtn.innerHTML = actionText;
    actionBtn.disabled = Boolean(soldOut);
    if (soldOut) {
      actionBtn.setAttribute('aria-disabled', 'true');
      actionBtn.title = 'Sold out';
    } else {
      if (actionTitle) actionBtn.title = actionTitle;
      if (actionAriaLabel) actionBtn.setAttribute('aria-label', actionAriaLabel);
      actionBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        onActionClick();
      });
    }
    priceRow.appendChild(actionBtn);
  }

  details.appendChild(priceRow);
  card.appendChild(details);

  if (onCardClick && !soldOut) {
    card.addEventListener('click', onCardClick);
  }

  return card;
}

function getVisibleCharmCatalog() {
  return getCharmCatalogAuthority().filter((charm) => (
    charm &&
    getCustomerCatalogDisplayState(charm) !== 'hidden' &&
    charm.image &&
    charm.image !== CHARM_PLACEHOLDER_IMAGE
  ));
}

function stopBerylCatalogRotation() {
  berylCatalogPreviewController?.stop();
  berylCatalogPreviewController = null;
  catalogVariantPreviewControllers.splice(0).forEach((controller) => controller.stop());
}

function startBerylCatalogRotation(preview) {
  if (!preview?.root?.isConnected || State.currentStep !== 3) return;
  stopBerylCatalogRotation();
  berylCatalogPreviewController = createBerylCatalogPreviewController(preview);
}

function getCharmCatalogThumbnailTargetRatio(charms = []) {
  const visibleRatios = charms
    .map((charm) => {
      const imageUrl = charm?.image || '';
      const bounds = imageUrl ? charmVisibleBoundsCache.get(imageUrl) : null;
      if (!bounds?.sourceWidth || !bounds?.sourceHeight) return null;
      return Math.max(bounds.width / bounds.sourceWidth, bounds.height / bounds.sourceHeight);
    })
    .filter((ratio) => Number.isFinite(ratio) && ratio > 0)
    .sort((a, b) => a - b);

  if (visibleRatios.length === 0) return 0.8;
  const middleIndex = Math.floor(visibleRatios.length / 2);
  if (visibleRatios.length % 2 === 1) {
    return visibleRatios[middleIndex];
  }
  return (visibleRatios[middleIndex - 1] + visibleRatios[middleIndex]) / 2;
}

function getCharmCardThumbnailStyle(charm, targetVisibleRatio = 0.8) {
  const imageUrl = charm?.image || '';
  const bounds = imageUrl ? charmVisibleBoundsCache.get(imageUrl) : null;
  if (!bounds?.sourceWidth || !bounds?.sourceHeight) return null;

  const dominantRatio = Math.max(bounds.width / bounds.sourceWidth, bounds.height / bounds.sourceHeight);
  if (!Number.isFinite(dominantRatio) || dominantRatio <= 0) return null;

  const scale = Math.max(0.92, Math.min(1.18, targetVisibleRatio / dominantRatio));
  return {
    '--charm-thumb-scale': scale.toFixed(3)
  };
}

function getPendantCardThumbnailStyle(charm, targetVisibleRatio = 0.8) {
  return {
    '--charm-thumb-scale': '0.75'
  };
}

function getCharmDisplayMeta(charm) {
  const overrides = {
    tg02: {
      nameTh: '\u0E15\u0E30\u0E01\u0E23\u0E38\u0E14\u0E1E\u0E23\u0E30\u0E1E\u0E34\u0E06\u0E40\u0E19\u0E28 \u0E17\u0E2D\u0E07',
      nameEn: 'Takrud Ganesha Gold'
    },
    tl01: {
      nameTh: '\u0E15\u0E30\u0E01\u0E23\u0E38\u0E14\u0E1E\u0E23\u0E30\u0E25\u0E31\u0E01\u0E29\u0E21\u0E35 \u0E17\u0E2D\u0E07',
      nameEn: 'Takrud Lakshmi Gold'
    }
  };

  return {
    nameTh: overrides[charm.id]?.nameTh || charm.nameTh,
    nameEn: overrides[charm.id]?.nameEn || charm.nameEn
  };
}

function getSelectedCharmCatalogEntry() {
  return getSelectedCharmCatalogEntries()[0] || null;
}

function getSelectedAnchoredCharmCatalogEntries(selectedCharmIds = State.selectedCharmIds) {
  const selectedIds = normalizeSelectedCharmIds(selectedCharmIds);
  if (selectedIds.length === 0) return [];

  const visibleCharms = applyCatalogLayoutOrder(getVisibleCharmCatalog(), 'charms');
  const charmMap = new Map(visibleCharms.map((charm) => [charm.id, charm]));
  const occurrences = new Map();
  return selectedIds
    .map((charmId, selectionIndex) => {
      const charm = charmMap.get(charmId);
      if (!charm) return null;
      const occurrenceIndex = occurrences.get(charmId) || 0;
      occurrences.set(charmId, occurrenceIndex + 1);
      return {
        ...charm,
        selectionIndex,
        charmInstanceKey: `${charmId}_${selectionIndex}`,
        anchorUniqueId: isApprovedThreadedPendantId(charm.id)
          ? (normalizeApprovedPendantAnchorList(State.approvedPendantAnchors?.[charm.id])[occurrenceIndex] ?? null)
          : null
      };
    })
    .filter((charm) => charm && isAnchoredCharmType(charm.type));
}

function getSelectedCharmCatalogEntries() {
  const anchoredCharms = getSelectedAnchoredCharmCatalogEntries();
  const loopCharms = getSelectedLoopCharmItems().map((charm) => ({
    ...charm,
    selectionIndex: anchoredCharms.length + charm.sourceIndex,
    charmInstanceKey: `loop_${charm.id}_${charm.uniqueId}`
  }));

  return anchoredCharms
    .concat(loopCharms)
    .filter(Boolean);
}

function getSelectedCharmFootprintMm() {
  return getSelectedAnchoredCharmCatalogEntries().reduce((sum, charm) => (
    isApprovedThreadedPendantId(charm.id)
      ? sum + getCharmThreadingOccupancyMm(charm)
      : sum + getCharmFootprintMm(charm)
  ), 0);
}

function getBraceletLengthMm() {
  return (State.wristSize + TOLERANCE_CM) * 10;
}

function getCharmFootprintMm(charm) {
  if (!charm) return 0;
  const explicitFootprintMm = Number(charm.footprintMm);
  if (Number.isFinite(explicitFootprintMm) && explicitFootprintMm > 0) {
    return explicitFootprintMm;
  }
  if (typeof charm.sizeCm !== 'number') return 0;
  return charm.sizeCm * 10;
}

function getCharmThreadingOccupancyMm(charm) {
  const explicit = Number(charm?.threadingOccupancyMm ?? charm?.business?.threadingOccupancyMm);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  return getCharmFootprintMm(charm);
}

function getStonePackingLengthMm(stoneData, fallbackLengthMm) {
  const explicitPackingMm = Number(stoneData?.packingLengthMm);
  if (Number.isFinite(explicitPackingMm) && explicitPackingMm > 0) return explicitPackingMm;
  const fallback = Number(fallbackLengthMm);
  return Number.isFinite(fallback) && fallback > 0 ? fallback : 0;
}

function getStoneRenderSizeMm(stoneData, fallbackLengthMm) {
  const explicitRenderMm = Number(stoneData?.renderSizeMm);
  if (Number.isFinite(explicitRenderMm) && explicitRenderMm > 0) return explicitRenderMm;
  return getStonePackingLengthMm(stoneData, fallbackLengthMm);
}

function getStoneSizeMetadata(stoneData, fallbackSelectionMm) {
  const fallback = Number(fallbackSelectionMm);
  const selectionGroupMm = Number(stoneData?.selectionGroupMm ?? stoneData?.selectionSizeMm ?? fallback);
  const nominalProductSizeMm = Number(
    stoneData?.nominalProductSizeMm ??
    stoneData?.productSizeMm ??
    stoneData?.renderSizeMm ??
    fallback
  );
  const braceletPackingMm = getStonePackingLengthMm(stoneData, fallback);
  return {
    selectionGroupMm: Number.isFinite(selectionGroupMm) && selectionGroupMm > 0 ? selectionGroupMm : fallback,
    nominalProductSizeMm: Number.isFinite(nominalProductSizeMm) && nominalProductSizeMm > 0 ? nominalProductSizeMm : fallback,
    braceletPackingMm
  };
}

const DEFAULT_CHARM_RENDER_TUNING = Object.freeze({
  visualScale: 0.9,
  visualOffsetX: 0,
  visualOffsetY: 0,
  maxWidthRatio: 1,
  maxHeightRatio: 0.92,
  edgeFitMode: 'contain',
  targetWidthFillRatio: 1,
  contactInsetLeft: 0,
  contactInsetRight: 0,
  rotation: 0,
  anchor: 'top'
});

// Preview metadata only: catalog business values remain authoritative.
const HANGING_SPACER_PREVIEW_TUNING = Object.freeze({
  mallow: Object.freeze({
    renderWidthMm: 14.45,
    renderHeightMm: 28.475,
    outwardOffsetMm: 7.2,
    visualScale: 1,
    attachmentAnchorX: 0.5197,
    attachmentAnchorY: 0.1704,
    assetWidth: 3375,
    assetHeight: 4219,
    visibleBounds: Object.freeze({ minX: 857, minY: 640, maxX: 2537, maxY: 3724 })
  }),
  pony: Object.freeze({
    renderWidthMm: 21,
    renderHeightMm: 30,
    outwardOffsetMm: 7.2,
    visualScale: 1,
    attachmentAnchorX: 0.3369,
    attachmentAnchorY: 0.1887,
    assetWidth: 3375,
    assetHeight: 4219,
    visibleBounds: Object.freeze({ minX: 710, minY: 720, maxX: 2700, maxY: 3175 })
  })
});

function normalizeCharmVisualScale(value) {
  const fallback = DEFAULT_CHARM_RENDER_TUNING.visualScale;
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return fallback;
  return Math.min(1, Math.max(0.1, numericValue));
}

function normalizeCharmVisualOffset(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return 0;
  return Math.max(-0.5, Math.min(0.5, numericValue));
}

function normalizeCharmMaxRatio(value, fallback = 1) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return fallback;
  return Math.min(1, Math.max(0.4, numericValue));
}

function normalizeCharmEdgeFitMode(value) {
  return value === 'horizontal_fill' ? 'horizontal_fill' : DEFAULT_CHARM_RENDER_TUNING.edgeFitMode;
}

function normalizeCharmTargetWidthFillRatio(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return DEFAULT_CHARM_RENDER_TUNING.targetWidthFillRatio;
  return Math.min(1.1, Math.max(0.5, numericValue));
}

function normalizeCharmContactInset(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return 0;
  return Math.min(0.4, Math.max(0, numericValue));
}

function normalizeCharmRotation(value) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

function normalizeCharmAnchor(value) {
  return typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : DEFAULT_CHARM_RENDER_TUNING.anchor;
}

function resolveCharmRenderTuning(source = null) {
  const tuningSource = source || {};
  return {
    visualScale: normalizeCharmVisualScale(tuningSource.visualScale),
    visualOffsetX: normalizeCharmVisualOffset(tuningSource.visualOffsetX),
    visualOffsetY: normalizeCharmVisualOffset(tuningSource.visualOffsetY),
    maxWidthRatio: normalizeCharmMaxRatio(tuningSource.maxWidthRatio, DEFAULT_CHARM_RENDER_TUNING.maxWidthRatio),
    maxHeightRatio: normalizeCharmMaxRatio(tuningSource.maxHeightRatio, DEFAULT_CHARM_RENDER_TUNING.maxHeightRatio),
    edgeFitMode: normalizeCharmEdgeFitMode(tuningSource.edgeFitMode),
    targetWidthFillRatio: normalizeCharmTargetWidthFillRatio(tuningSource.targetWidthFillRatio),
    contactInsetLeft: normalizeCharmContactInset(tuningSource.contactInsetLeft),
    contactInsetRight: normalizeCharmContactInset(tuningSource.contactInsetRight),
    rotation: normalizeCharmRotation(tuningSource.rotation),
    anchor: normalizeCharmAnchor(tuningSource.anchor)
  };
}

function getUsableBeadLengthMm() {
  return Math.max(0, getBraceletLengthMm() - getSelectedCharmFootprintMm());
}

function createBraceletCapacityMetrics(braceletConfig, braceletComponentList) {
  const loopComponents = braceletComponentList.filter((component) => component.layoutRole === 'loop');
  const anchoredCharmFootprintMm = loopComponents
    .filter((component) => component.type === 'charm' && isAnchoredCharmType(component.charmType))
    .reduce((sum, component) => sum + getComponentPhysicalLengthMm(component), 0);
  const sequencedLengthMm = loopComponents
    .filter((component) => component.type !== 'charm' || isSlotPlaceableCharmType(component.charmType))
    .reduce((sum, component) => sum + getComponentPhysicalLengthMm(component), 0);
  const geometry = createBraceletGeometry({
    components: loopComponents.filter((component) => component.type !== 'empty'),
    targetLengthMm: braceletConfig.braceletLengthMm
  });
  const totalUsedLengthMm = geometry.usedLengthMm;
  const braceletLengthMm = braceletConfig.braceletLengthMm;
  const usableBeadLengthMm = Math.max(0, braceletLengthMm - anchoredCharmFootprintMm);
  const remainingLengthMm = braceletLengthMm - totalUsedLengthMm;
  const uniformCapacity = braceletConfig.beadSizeMode === 'mixed'
    ? null
    : Math.floor(usableBeadLengthMm / braceletConfig.placingSizeMm);

  return {
    braceletLengthMm,
    charmFootprintMm: anchoredCharmFootprintMm,
    stoneLengthMm: sequencedLengthMm,
    totalUsedLengthMm,
    differenceMm: geometry.differenceMm,
    fitStatus: geometry.fitStatus,
    isWithinTolerance: geometry.isWithinTolerance,
    usableBeadLengthMm,
    remainingLengthMm,
    uniformCapacity,
    loopComponents
  };
}

function getCurrentBraceletCapacityMetrics() {
  return createBraceletCapacityMetrics(createBraceletConfig(), createBraceletComponentList());
}

function applySelectedCharm(charmId) {
  if (!canUseCategoryForBeadSize('charms')) {
    showToast(getUnavailableCategoryMessage('charms'));
    removeInvalidDesignerItemsForBeadSize();
    if (State.currentStep === 3) {
      renderStep3();
      syncStep3NextValidationUI();
    }
    return;
  }

  const nextCharmId = String(charmId || '').trim();
  const currentCharmIds = normalizeSelectedCharmIds(State.selectedCharmIds);
  const currentLoopCharms = getSelectedLoopCharmItems();

  if (!nextCharmId) {
    if (currentCharmIds.length === 0 && currentLoopCharms.length === 0) return;
    const clearedCharmIds = new Set([
      ...currentCharmIds,
      ...currentLoopCharms.map((charm) => charm.id)
    ]);
    State.selectedCharmIds = [];
    State.selectedStones = State.selectedStones.map((item) => (
      isSelectedCharmItem(item)
        ? createEmptyLoopSlot(getLoopItemLengthMm(item), item?.uniqueId || null)
        : item
    ));
    syncSelectedCharmState();
    State.activeSlotIndex = null;
    adjustBeadsToNewCapacity();
    saveState();
    if (State.currentStep !== 3) updateEstimationText();
    clearedCharmIds.forEach((charmId) => syncCharmCatalogCard(charmId));

    if (State.currentStep === 3) {
      requestCompositionRender();
    }
    return;
  }

  const selectedCharm = getVisibleCharmCatalog().find((charm) => charm.id === nextCharmId);
  if (!selectedCharm || !isCustomerCatalogItemAvailable(selectedCharm)) {
    trackAnalyticsEvent('stock_unavailable', { item_type: 'charm', item_id: nextCharmId });
    showToast(STOCK_UNAVAILABLE_TOAST);
    renderCharmOptions();
    return;
  }

  const charmStockQty = normalizeStockQtyForCustomer(selectedCharm.stockQty ?? selectedCharm.stock_qty);
  const selectedSameCharmCount = getSelectedCharmCatalogEntries().filter((charm) => charm.id === selectedCharm.id).length;
  if (charmStockQty !== null && selectedSameCharmCount >= charmStockQty) {
    trackAnalyticsEvent('stock_unavailable', { item_type: 'charm', item_id: nextCharmId, stock_qty: charmStockQty });
    showToast('\u0E23\u0E32\u0E22\u0E01\u0E32\u0E23\u0E19\u0E35\u0E49\u0E2B\u0E21\u0E14\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E0A\u0E34\u0E49\u0E19\u0E2D\u0E37\u0E48\u0E19');
    return;
  }

  if (isSlotPlaceableCharmType(selectedCharm.type)) {
    if (currentLoopCharms.length >= 2) {
      showToast('You can select up to 2 Bee Heart charms.');
      return;
    }

    State.uniqueCounter += 1;
    const loopCharm = createCharmSelectionItem(selectedCharm.id, State.uniqueCounter);
    if (!loopCharm) return;
    const itemLabel = getCharmDisplayMeta(selectedCharm).nameEn || selectedCharm.nameEn || 'Bee Heart';
    const added = addLoopItemToBracelet(loopCharm, itemLabel, getCharmFootprintMm(selectedCharm));
    if (added) {
      recordAnalyticsDesignItem('charm', selectedCharm.id);
      if (State.currentStep !== 3) updateEstimationText();
    }
    return;
  }

  const isUnlimitedAnchoredPendant = isApprovedThreadedPendantId(nextCharmId);
  const currentLegacyAnchoredCount = currentCharmIds.filter((charmId) => (
    !isApprovedThreadedPendantId(charmId)
  )).length;
  if (!isUnlimitedAnchoredPendant && currentLegacyAnchoredCount >= 2) {
    showToast('You can select up to 2 anchored charms.');
    return;
  }

  State.selectedCharmIds = [...currentCharmIds, nextCharmId];
  syncSelectedCharmState();
  adjustBeadsToNewCapacity();
  saveState();
  if (State.currentStep !== 3) updateEstimationText();
  syncCharmCatalogCard(nextCharmId);

  if (State.currentStep === 3) {
    requestCompositionRender();
  }
  recordAnalyticsDesignItem('charm', selectedCharm.id);
}

function buildSelectedCharmOrderData() {
  const selectedCharms = getSelectedCharmCatalogEntries();
  if (selectedCharms.length === 0) {
    return {
      hasCharm: false,
      charmCount: 0,
      charmIds: [],
      charms: [],
      charmId: null,
      charmSku: null,
      charmNameTh: null,
      charmNameEn: null,
      charmType: null,
      charmSizeCm: null,
      charmPrice: 0,
      charmImage: null
    };
  }

  const charms = selectedCharms.map((charm) => {
    const charmMeta = getCharmDisplayMeta(charm);
    return {
      id: charm.id,
      selectionIndex: charm.selectionIndex,
      charmInstanceKey: charm.charmInstanceKey,
      sku: charm.sku || null,
      nameTh: charmMeta.nameTh,
      nameEn: charmMeta.nameEn,
      type: charm.type || null,
      sizeCm: charm.sizeCm || null,
      footprintMm: getCharmFootprintMm(charm),
      threadingOccupancyMm: isApprovedThreadedPendantId(charm.id)
        ? getCharmThreadingOccupancyMm(charm)
        : null,
      loopWidthMm: Number(charm.loopWidthMm || charm.business?.loopWidthMm || 0) || null,
      loopHeightMm: Number(charm.loopHeightMm || charm.business?.loopHeightMm || 0) || null,
      pendantBodyWidthMm: Number(charm.pendantBodyWidthMm || charm.business?.pendantBodyWidthMm || 0) || null,
      pendantBodyHeightMm: Number(charm.pendantBodyHeightMm || charm.business?.pendantBodyHeightMm || 0) || null,
      attachmentAnchorFromTopRatio: Number(charm.attachmentAnchorFromTopRatio || charm.business?.attachmentAnchorFromTopRatio || 0) || null,
      price: Number(charm.price || 0),
      image: charm.image || null,
      meaningTh: charm.meaningTh || '',
      meaningEn: charm.meaningEn || ''
    };
  });
  const primaryCharm = charms[0];
  return {
    hasCharm: true,
    charmCount: charms.length,
    charmIds: charms.map((charm) => charm.id),
    charms,
    charmId: primaryCharm.id,
    charmSku: primaryCharm.sku,
    charmNameTh: primaryCharm.nameTh,
    charmNameEn: primaryCharm.nameEn,
    charmType: primaryCharm.type,
    charmSizeCm: primaryCharm.sizeCm,
    charmPrice: primaryCharm.price,
    charmImage: primaryCharm.image
  };
}

function buildSelectedSpacerOrderData() {
  const selectedSpacers = getSelectedSpacerItems();
  if (selectedSpacers.length === 0) {
    return {
      hasSpacer: false,
      spacerCount: 0,
      spacerIds: [],
      spacers: []
    };
  }

  return {
    hasSpacer: true,
    spacerCount: selectedSpacers.length,
    spacerIds: selectedSpacers.map((spacer) => spacer.id),
    spacers: selectedSpacers.map((spacer) => ({
      spacerId: spacer.id,
      nameTh: spacer.nameTh,
      nameEn: spacer.nameEn,
      type: spacer.type,
      color: spacer.color,
      image: spacer.image,
      price: Number(spacer.price || 0),
      displaySizeMm: spacer.displaySizeMm,
      effectiveLengthMm: spacer.effectiveLengthMm,
      packingLengthMm: spacer.packingLengthMm || spacer.effectiveLengthMm,
      thicknessMm: spacer.thicknessMm || null
    }))
  };
}

function cloneCheckoutValue(value) {
  try {
    return JSON.parse(JSON.stringify(value, (_key, currentValue) => {
      if (currentValue instanceof Set) return Array.from(currentValue);
      if (currentValue instanceof Map) return Object.fromEntries(currentValue);
      return currentValue;
    }));
  } catch (error) {
    return value;
  }
}

function normalizeUniqueStoneIds(uniqueStoneIds) {
  let candidateIds = [];

  if (Array.isArray(uniqueStoneIds)) {
    candidateIds = uniqueStoneIds;
  } else if (uniqueStoneIds instanceof Set) {
    candidateIds = Array.from(uniqueStoneIds);
  } else if (uniqueStoneIds instanceof Map) {
    candidateIds = Array.from(uniqueStoneIds.keys());
  } else if (uniqueStoneIds && typeof uniqueStoneIds === 'object') {
    const stringValues = Object.values(uniqueStoneIds)
      .filter((value) => typeof value === 'string' && value.trim());
    candidateIds = stringValues.length > 0
      ? stringValues
      : Object.keys(uniqueStoneIds).filter((key) => uniqueStoneIds[key]);
  }

  const seenIds = new Set();
  return candidateIds
    .map((id) => String(id || '').trim())
    .filter((id) => {
      if (!id || seenIds.has(id)) return false;
      seenIds.add(id);
      return STONES.some((stone) => stone.id === id);
    });
}

function isCheckoutCharmItem(item) {
  return String(item?.componentType || item?.type || '').trim().toLowerCase() === 'charm';
}

function isCheckoutSpacerItem(item) {
  return String(item?.componentType || item?.type || '').trim().toLowerCase() === 'spacer';
}

function buildCharmOrderDataFromItems(items = []) {
  const charms = items
    .filter(isCheckoutCharmItem)
    .flatMap((item, sourceIndex) => {
      const charmId = String(item?.charmId || item?.id || '').trim();
      if (!charmId) return [];
      const quantity = Math.max(1, Number.parseInt(item?.quantity ?? item?.count ?? 1, 10) || 1);
      return Array.from({ length: quantity }, (_, quantityIndex) => {
        const catalogCharm = getCharmCatalogEntry(charmId);
        const charmMeta = catalogCharm ? getCharmDisplayMeta(catalogCharm) : {};
        return {
          id: charmId,
          selectionIndex: sourceIndex + quantityIndex,
          charmInstanceKey: item?.charmInstanceKey || `${charmId}_${sourceIndex}_${quantityIndex}`,
          sku: item?.sku || catalogCharm?.sku || null,
          nameTh: item?.nameTh || charmMeta.nameTh || catalogCharm?.nameTh || '',
          nameEn: item?.nameEn || charmMeta.nameEn || catalogCharm?.nameEn || '',
          type: item?.type || item?.charmType || catalogCharm?.type || null,
          sizeCm: Number(item?.sizeCm || catalogCharm?.sizeCm || 0) || null,
          price: Number(item?.unitPrice ?? item?.price ?? item?.totalPrice ?? catalogCharm?.price ?? 0),
          image: item?.image || catalogCharm?.image || null,
          meaningTh: item?.meaningTh || catalogCharm?.meaningTh || '',
          meaningEn: item?.meaningEn || catalogCharm?.meaningEn || ''
        };
      });
    });

  if (charms.length === 0) {
    return buildSelectedCharmOrderData();
  }

  const primaryCharm = charms[0];
  return {
    hasCharm: true,
    charmCount: charms.length,
    charmIds: charms.map((charm) => charm.id),
    charms,
    charmId: primaryCharm.id,
    charmSku: primaryCharm.sku,
    charmNameTh: primaryCharm.nameTh,
    charmNameEn: primaryCharm.nameEn,
    charmType: primaryCharm.type,
    charmSizeCm: primaryCharm.sizeCm,
    charmPrice: primaryCharm.price,
    charmImage: primaryCharm.image
  };
}

function buildSpacerOrderDataFromItems(items = []) {
  const spacers = items
    .filter(isCheckoutSpacerItem)
    .flatMap((item) => {
      const spacerId = String(item?.spacerId || item?.id || '').trim();
      if (!spacerId) return [];
      const quantity = Math.max(1, Number.parseInt(item?.quantity ?? item?.count ?? 1, 10) || 1);
      return Array.from({ length: quantity }, () => ({
        spacerId,
        nameTh: item?.nameTh || '',
        nameEn: item?.nameEn || '',
        type: item?.type || null,
        color: item?.color || '',
        image: item?.image || '',
        price: Number(item?.unitPrice ?? item?.price ?? 0),
        displaySizeMm: item?.displaySizeMm || item?.size || null,
        effectiveLengthMm: item?.effectiveLengthMm || item?.size || null,
        thicknessMm: item?.thicknessMm || null
      }));
    });

  if (spacers.length === 0) {
    return buildSelectedSpacerOrderData();
  }

  return {
    hasSpacer: true,
    spacerCount: spacers.length,
    spacerIds: spacers.map((spacer) => spacer.spacerId),
    spacers
  };
}

function buildCharmOrderDataFromSavedCharms(charms = []) {
  const normalizedCharms = charms
    .map((charm, index) => {
      const charmId = String(charm?.id || charm?.charmId || '').trim();
      if (!charmId) return null;
      const catalogCharm = getCharmCatalogEntry(charmId);
      const charmMeta = catalogCharm ? getCharmDisplayMeta(catalogCharm) : {};
      return {
        id: charmId,
        selectionIndex: Number.isFinite(Number(charm?.selectionIndex)) ? Number(charm.selectionIndex) : index,
        charmInstanceKey: charm?.charmInstanceKey || `${charmId}_${index}`,
        sku: charm?.sku || catalogCharm?.sku || null,
        nameTh: charm?.nameTh || charmMeta.nameTh || catalogCharm?.nameTh || '',
        nameEn: charm?.nameEn || charmMeta.nameEn || catalogCharm?.nameEn || '',
        type: charm?.type || charm?.charmType || catalogCharm?.type || null,
        sizeCm: Number(charm?.sizeCm || catalogCharm?.sizeCm || 0) || null,
        price: Number(charm?.price ?? charm?.unitPrice ?? catalogCharm?.price ?? 0),
        image: charm?.image || catalogCharm?.image || null,
        meaningTh: charm?.meaningTh || catalogCharm?.meaningTh || '',
        meaningEn: charm?.meaningEn || catalogCharm?.meaningEn || ''
      };
    })
    .filter(Boolean);

  if (normalizedCharms.length === 0) return buildSelectedCharmOrderData();

  const primaryCharm = normalizedCharms[0];
  return {
    hasCharm: true,
    charmCount: normalizedCharms.length,
    charmIds: normalizedCharms.map((charm) => charm.id),
    charms: normalizedCharms,
    charmId: primaryCharm.id,
    charmSku: primaryCharm.sku,
    charmNameTh: primaryCharm.nameTh,
    charmNameEn: primaryCharm.nameEn,
    charmType: primaryCharm.type,
    charmSizeCm: primaryCharm.sizeCm,
    charmPrice: primaryCharm.price,
    charmImage: primaryCharm.image
  };
}

function buildSpacerOrderDataFromSavedSpacers(spacers = []) {
  const normalizedSpacers = spacers
    .map((spacer) => {
      const spacerId = String(spacer?.spacerId || spacer?.id || '').trim();
      if (!spacerId) return null;
      return {
        spacerId,
        nameTh: spacer?.nameTh || '',
        nameEn: spacer?.nameEn || '',
        type: spacer?.type || null,
        color: spacer?.color || '',
        image: spacer?.image || '',
        price: Number(spacer?.price ?? spacer?.unitPrice ?? 0),
        displaySizeMm: spacer?.displaySizeMm || spacer?.size || null,
        effectiveLengthMm: spacer?.effectiveLengthMm || spacer?.size || null,
        thicknessMm: spacer?.thicknessMm || null
      };
    })
    .filter(Boolean);

  if (normalizedSpacers.length === 0) return buildSelectedSpacerOrderData();

  return {
    hasSpacer: true,
    spacerCount: normalizedSpacers.length,
    spacerIds: normalizedSpacers.map((spacer) => spacer.spacerId),
    spacers: normalizedSpacers
  };
}

function normalizeCheckoutSummaryForOrder(summary) {
  if (!summary || typeof summary !== 'object') return summary;

  const nextSummary = cloneCheckoutValue(summary);
  nextSummary.uniqueStoneIds = normalizeUniqueStoneIds(nextSummary.uniqueStoneIds);
  const itemizedBilling = Array.isArray(nextSummary.itemizedBilling) ? nextSummary.itemizedBilling : [];
  const braceletSequence = Array.isArray(nextSummary.braceletSequence) ? nextSummary.braceletSequence : [];
  const existingCharms = Array.isArray(nextSummary.charmData?.charms) ? nextSummary.charmData.charms : [];
  const existingSpacers = Array.isArray(nextSummary.spacerData?.spacers) ? nextSummary.spacerData.spacers : [];

  if (existingCharms.length === 0) {
    const charmSource = itemizedBilling.some(isCheckoutCharmItem)
      ? itemizedBilling
      : braceletSequence;
    const derivedCharmData = buildCharmOrderDataFromItems(charmSource);
    if (derivedCharmData.charms.length > 0) {
      nextSummary.charmData = derivedCharmData;
    }
  }

  if (existingSpacers.length === 0) {
    const spacerSource = itemizedBilling.some(isCheckoutSpacerItem)
      ? itemizedBilling
      : braceletSequence;
    const derivedSpacerData = buildSpacerOrderDataFromItems(spacerSource);
    if (derivedSpacerData.spacers.length > 0) {
      nextSummary.spacerData = derivedSpacerData;
    }
  }

  return nextSummary;
}

function getOrderCanonicalMoney(order = {}, key) {
  const summary = order?.checkoutSummary && typeof order.checkoutSummary === 'object'
    ? order.checkoutSummary
    : {};
  const candidates = key === 'finalPrice'
    ? [summary.finalPrice, summary.totalPrice, summary.netPrice, order.finalPrice, order.totalPrice, order.netPrice]
    : [summary[key], order[key]];
  const value = candidates.find((candidate) => Number.isFinite(Number(candidate)));
  return value == null ? null : Number(value);
}

function isPaidOrder(order = {}) {
  const normalizedOrder = getOrderPayloadObject(order) || {};
  const status = String(normalizedOrder.status || order.status || '').trim().toLowerCase();
  const stripePaymentStatus = String(
    normalizedOrder.stripePaymentStatus ||
    normalizedOrder.paymentStatus ||
    order.stripe_payment_status ||
    order.stripePaymentStatus ||
    order.paymentStatus ||
    ''
  ).trim().toLowerCase();
  return status === 'payment received' ||
    status === 'paid' ||
    stripePaymentStatus === 'paid' ||
    Boolean(normalizedOrder.paidAt || normalizedOrder.paymentReceivedAt || normalizedOrder.notifications?.paymentReceivedSentAt);
}

function buildAggregatedStonesFromBilling(itemizedBilling = []) {
  return itemizedBilling
    .filter((item) => String(item?.componentType || item?.type || 'stone').trim().toLowerCase() === 'stone')
    .reduce((aggregated, item) => {
      const stoneId = String(item?.stoneId || item?.id || '').trim();
      if (!stoneId) return aggregated;
      const stoneData = STONES.find((stone) => stone.id === stoneId);
      const size = Number(item?.size || item?.sizeMm || State.beadSize || 6);
      const sizeMetadata = getStoneSizeMetadata(stoneData, size);
      const key = `${stoneId}_${size}`;
      const quantity = Math.max(1, Number.parseInt(item?.quantity ?? item?.count ?? 1, 10) || 1);
      const totalPrice = Number(item?.totalPrice ?? 0);
      const unitPrice = Number(item?.unitPrice ?? item?.price ?? item?.priceUnit ?? (quantity > 0 ? totalPrice / quantity : 0));

      if (!aggregated[key]) {
        aggregated[key] = {
          type: 'stone',
          stoneId,
          name: item?.name || stoneData?.name || 'Unknown Stone',
          nameTh: item?.nameTh || stoneData?.nameTh || '',
          color: item?.color || stoneData?.color || '#E2E8F0',
          image: item?.image || stoneData?.image || '',
          size,
          selectionGroupMm: Number(item?.selectionGroupMm ?? sizeMetadata.selectionGroupMm),
          nominalProductSizeMm: Number(item?.nominalProductSizeMm ?? sizeMetadata.nominalProductSizeMm),
          braceletPackingMm: Number(item?.braceletPackingMm ?? sizeMetadata.braceletPackingMm),
          quantity: 0,
          count: 0,
          unitPrice,
          priceUnit: unitPrice,
          totalPrice: 0
        };
      }

      aggregated[key].quantity += quantity;
      aggregated[key].count += quantity;
      aggregated[key].totalPrice += Number.isFinite(totalPrice) && totalPrice > 0
        ? totalPrice
        : unitPrice * quantity;
      return aggregated;
    }, {});
}

function getOrderStoneItemsFromSequence(order = {}, fallbackItems = []) {
  const sequence = Array.isArray(order.braceletSequence)
    ? order.braceletSequence
    : Array.isArray(order.beadMap)
      ? order.beadMap
      : [];

  const sequenceStones = sequence
    .filter((item) => String(item?.componentType || item?.type || 'stone').trim().toLowerCase() === 'stone')
    .map((item, index) => ({
      componentType: 'stone',
      stoneId: String(item?.stoneId || item?.id || '').trim(),
      size: Number(item?.size || item?.sizeMm || order.beadSize || State.beadSize),
      uniqueId: index + 1
    }))
    .filter((item) => item.stoneId);

  if (sequenceStones.length > 0) return sequenceStones;
  return Array.isArray(fallbackItems) ? fallbackItems : [];
}

function buildOrderDetailCheckoutSummary(order = {}) {
  order = normalizeSavedOrder(order) || {};
  const liveSummary = normalizeCheckoutSummaryForOrder(buildCheckoutSummary());
  const itemizedBilling = Array.isArray(order.itemizedBilling) && order.itemizedBilling.length > 0
    ? order.itemizedBilling
    : liveSummary.itemizedBilling;
  const braceletSequence = Array.isArray(order.braceletSequence) && order.braceletSequence.length > 0
    ? order.braceletSequence
    : Array.isArray(order.beadMap) && order.beadMap.length > 0
      ? order.beadMap
      : liveSummary.braceletSequence;
  const aggregatedStones = itemizedBilling?.length
    ? buildAggregatedStonesFromBilling(itemizedBilling)
    : liveSummary.aggregatedStones;
  const uniqueStoneIds = normalizeUniqueStoneIds(
    Object.values(aggregatedStones || {}).map((item) => item.stoneId)
  );
  const charmSource = Array.isArray(order.selectedCharms) && order.selectedCharms.length > 0
    ? order.selectedCharms
    : itemizedBilling?.some(isCheckoutCharmItem)
      ? itemizedBilling
      : braceletSequence;
  const spacerSource = Array.isArray(order.selectedSpacers) && order.selectedSpacers.length > 0
    ? order.selectedSpacers
    : itemizedBilling?.some(isCheckoutSpacerItem)
      ? itemizedBilling
      : braceletSequence;
  const charmData = Array.isArray(order.selectedCharms) && order.selectedCharms.length > 0
    ? buildCharmOrderDataFromSavedCharms(order.selectedCharms)
    : buildCharmOrderDataFromItems(charmSource);
  const spacerData = Array.isArray(order.selectedSpacers) && order.selectedSpacers.length > 0
    ? buildSpacerOrderDataFromSavedSpacers(order.selectedSpacers)
    : buildSpacerOrderDataFromItems(spacerSource);
  const itemizedSubtotal = Array.isArray(itemizedBilling)
    ? itemizedBilling.reduce((sum, item) => {
      const itemTotal = Number(item?.totalPrice);
      if (Number.isFinite(itemTotal)) return sum + itemTotal;
      const unitPrice = Number(item?.unitPrice ?? item?.price ?? item?.priceUnit ?? 0);
      const quantity = Number(item?.quantity ?? item?.count ?? 1) || 1;
      return sum + (unitPrice * quantity);
    }, 0)
    : 0;
  const subtotal = getOrderCanonicalMoney(order, 'subtotal') ?? itemizedSubtotal ?? liveSummary.subtotal;
  const discountPercent = getOrderCanonicalMoney(order, 'discountPercent') ?? liveSummary.discountPercent ?? 20;
  const discountAmount = getOrderCanonicalMoney(order, 'discountAmount') ?? Math.round(subtotal * (discountPercent / 100));
  const finalPrice = getOrderCanonicalMoney(order, 'finalPrice') ?? subtotal - discountAmount;

  return normalizeCheckoutSummaryForOrder({
    ...liveSummary,
    selectedStoneItems: getOrderStoneItemsFromSequence(order, liveSummary.selectedStoneItems),
    aggregatedStones,
    uniqueStoneIds,
    itemizedBilling,
    braceletSequence,
    beadMap: braceletSequence,
    subtotal,
    discountPercent,
    discount: discountAmount,
    discountAmount,
    finalPrice,
    totalPrice: finalPrice,
    netPrice: finalPrice,
    charmData,
    spacerData
  });
}

function summaryHasCharmRows(summary) {
  return Boolean(
    summary?.charmData?.charms?.length ||
    summary?.itemizedBilling?.some(isCheckoutCharmItem) ||
    summary?.braceletSequence?.some(isCheckoutCharmItem)
  );
}

function rememberCheckoutSummary(summary) {
  const normalizedSummary = normalizeCheckoutSummaryForOrder(summary);
  State.checkoutSummarySnapshot = cloneCheckoutValue(normalizedSummary);
  try {
    localStorage.setItem(CHECKOUT_SUMMARY_STORAGE_KEY, JSON.stringify(State.checkoutSummarySnapshot));
  } catch (error) {
    console.warn('Unable to persist checkout summary snapshot', error);
  }
  return normalizedSummary;
}

function readStoredCheckoutSummary() {
  if (State.checkoutSummarySnapshot) {
    return cloneCheckoutValue(State.checkoutSummarySnapshot);
  }

  try {
    const storedSummary = JSON.parse(localStorage.getItem(CHECKOUT_SUMMARY_STORAGE_KEY) || 'null');
    return storedSummary && typeof storedSummary === 'object' ? storedSummary : null;
  } catch (error) {
    console.warn('Unable to read checkout summary snapshot', error);
    return null;
  }
}

function getEffectiveCheckoutSummary(currentSummary) {
  const normalizedCurrent = normalizeCheckoutSummaryForOrder(currentSummary);
  const storedSummary = normalizeCheckoutSummaryForOrder(readStoredCheckoutSummary());
  if (!summaryHasCharmRows(normalizedCurrent) && summaryHasCharmRows(storedSummary)) {
    return applyEffectiveDiscountToCheckoutSummary(storedSummary);
  }
  return applyEffectiveDiscountToCheckoutSummary(normalizedCurrent);
}

function rememberStripeOrderPayload(sessionId, orderPayload) {
  if (!sessionId || !orderPayload) return;
  try {
    const storedPayloads = JSON.parse(localStorage.getItem(STRIPE_ORDER_PAYLOAD_STORAGE_KEY) || '{}');
    storedPayloads[sessionId] = cloneCheckoutValue({
      ...orderPayload,
      stripeCheckoutSessionId: sessionId
    });
    localStorage.setItem(STRIPE_ORDER_PAYLOAD_STORAGE_KEY, JSON.stringify(storedPayloads));
  } catch (error) {
    console.warn('Unable to persist Stripe order payload snapshot', error);
  }
}

function readStripeOrderPayload(sessionId) {
  if (!sessionId) return null;
  try {
    const storedPayloads = JSON.parse(localStorage.getItem(STRIPE_ORDER_PAYLOAD_STORAGE_KEY) || '{}');
    const payload = storedPayloads?.[sessionId];
    return payload && typeof payload === 'object' ? payload : null;
  } catch (error) {
    console.warn('Unable to read Stripe order payload snapshot', error);
    return null;
  }
}

function clearStripeOrderPayload(sessionId) {
  if (!sessionId) return;
  try {
    const storedPayloads = JSON.parse(localStorage.getItem(STRIPE_ORDER_PAYLOAD_STORAGE_KEY) || '{}');
    delete storedPayloads[sessionId];
    localStorage.setItem(STRIPE_ORDER_PAYLOAD_STORAGE_KEY, JSON.stringify(storedPayloads));
  } catch (error) {
    console.warn('Unable to clear Stripe order payload snapshot', error);
  }
}

function calculateCurrentOrderPricing() {
  const summary = getEffectiveCheckoutSummary(buildCheckoutSummary());
  return buildOrderPricingFromSummary(summary);
}

function calculateLiveBraceletPricing() {
  const summary = normalizeCheckoutSummaryForOrder(buildCheckoutSummary());
  return buildOrderPricingFromSummary(summary);
}

function calculateLumiRecommendationPrice(recommendation) {
  const selected = recommendation?.selected;
  if (!selected || !Array.isArray(selected.sequence) || !Array.isArray(selected.anchoredCharms)) return null;
  const stoneComponents = selected.sequence.filter((component) => component.componentType === 'stone');
  const charmComponents = [...selected.sequence, ...selected.anchoredCharms].filter((component) => component.componentType === 'loop_charm' || component.componentType === 'anchored_charm');
  const spacerComponents = selected.sequence.filter((component) => component.componentType === 'spacer');
  const stonesSubtotal = stoneComponents.reduce((total, component) => total + getStonePriceForSize(STONES.find((stone) => stone.id === component.materialId), component.sizeMm), 0);
  const charmSubtotal = charmComponents.reduce((total, component) => total + Number(getCharmCatalogEntry(component.materialId)?.price || 0), 0);
  const spacerSubtotal = spacerComponents.reduce((total, component) => total + Number(getSpacerCatalogEntry(component.materialId)?.price || 0), 0);
  const summary = applyEffectiveDiscountToCheckoutSummary({ stonesSubtotal, charmSubtotal, spacerSubtotal, subtotal: stonesSubtotal + charmSubtotal + spacerSubtotal });
  return Number.isFinite(summary.finalPrice) ? summary.finalPrice : null;
}

function buildOrderPricingFromSummary(summary) {
  return {
    stonesSubtotal: summary.stonesSubtotal,
    charmSubtotal: summary.charmSubtotal,
    spacerSubtotal: summary.spacerSubtotal,
    subtotal: summary.subtotal,
    discountPercent: summary.discountPercent,
    discount: summary.discountAmount,
    discountAmount: summary.discountAmount,
    netPrice: summary.finalPrice,
    finalPrice: summary.finalPrice,
    totalPrice: summary.finalPrice,
    charmData: summary.charmData,
    spacerData: summary.spacerData,
    itemizedBilling: summary.itemizedBilling,
    braceletSequence: summary.braceletSequence
  };
}

function getEffectiveDiscountPercent() {
  if (State.discountEnabled === false) return 0;
  const configuredPercent = Number(State.globalDiscountPercent);
  if (!Number.isFinite(configuredPercent)) return 20;
  return Math.max(0, Math.min(100, configuredPercent));
}

function applyEffectiveDiscountToCheckoutSummary(summary = {}) {
  const nextSummary = { ...summary };
  const subtotal = Number(nextSummary.subtotal || 0);
  const discountPercent = getEffectiveDiscountPercent();
  const discountAmount = Math.round(subtotal * (discountPercent / 100));
  const finalPrice = subtotal - discountAmount;
  nextSummary.discountEnabled = State.discountEnabled !== false;
  nextSummary.discountPercent = discountPercent;
  nextSummary.discount = discountAmount;
  nextSummary.discountAmount = discountAmount;
  nextSummary.netPrice = finalPrice;
  nextSummary.finalPrice = finalPrice;
  nextSummary.totalPrice = finalPrice;
  return nextSummary;
}

function buildCheckoutSummary() {
  const selectedStoneItems = getSelectedStoneItems();
  const charmData = buildSelectedCharmOrderData();
  const spacerData = buildSelectedSpacerOrderData();
  let aggregatedStones = {};
  const uniqueStoneIds = new Set();

  selectedStoneItems.forEach((placedBead) => {
    const key = `${placedBead.stoneId}_${placedBead.size}`;
    uniqueStoneIds.add(placedBead.stoneId);

    const stoneData = STONES.find((stone) => stone.id === placedBead.stoneId);
    const price = getStonePriceForSize(stoneData, placedBead.size);

    if (!aggregatedStones[key]) {
      aggregatedStones[key] = {
        type: 'stone',
        stoneId: placedBead.stoneId,
        name: stoneData ? stoneData.name : 'Unknown Stone',
        nameTh: stoneData ? stoneData.nameTh : 'หินธรรมชาติ',
        color: stoneData ? stoneData.color : '#E2E8F0',
        image: stoneData ? stoneData.image : '',
        size: placedBead.size,
        quantity: 0,
        count: 0,
        unitPrice: price,
        priceUnit: price,
        totalPrice: 0
      };
    }

    aggregatedStones[key].quantity += 1;
    aggregatedStones[key].count += 1;
    aggregatedStones[key].totalPrice += price;
  });

  // Canonical variant aggregation keeps same-stone 4/6/10 components distinct.
  aggregatedStones = aggregateStoneVariants(selectedStoneItems, STONES, getStonePriceForSize);
  const stoneVariants = createStoneVariantPayload(aggregatedStones);

  const aggregatedSpacers = spacerData.spacers.reduce((spacerMap, spacer) => {
    const key = `${spacer.spacerId}_${spacer.effectiveLengthMm}`;
    if (!spacerMap[key]) {
      spacerMap[key] = {
        type: 'spacer',
        ...spacer,
        quantity: 0,
        count: 0,
        unitPrice: Number(spacer.price || 0),
        totalPrice: 0
      };
    }
    spacerMap[key].quantity += 1;
    spacerMap[key].count += 1;
    spacerMap[key].totalPrice += Number(spacer.price || 0);
    return spacerMap;
  }, {});

  const stoneBilling = Object.values(aggregatedStones);
  const charmBilling = charmData.charms.map((charm) => ({
    type: 'charm',
    id: charm.id,
    charmId: charm.id,
    sku: charm.sku,
    nameTh: charm.nameTh,
    nameEn: charm.nameEn,
    sizeCm: charm.sizeCm,
    footprintMm: getCharmFootprintMm(charm),
    image: charm.image,
    quantity: 1,
    count: 1,
    unitPrice: Number(charm.price || 0),
    price: Number(charm.price || 0),
    totalPrice: Number(charm.price || 0)
  }));
  const spacerBilling = Object.values(aggregatedSpacers);

  const stonesSubtotal = stoneBilling.reduce((sum, item) => sum + Number(item.totalPrice || 0), 0);
  const charmSubtotal = charmBilling.reduce((sum, item) => sum + Number(item.totalPrice || 0), 0);
  const spacerSubtotal = spacerBilling.reduce((sum, item) => sum + Number(item.totalPrice || 0), 0);
  const subtotal = stonesSubtotal + spacerSubtotal + charmSubtotal;
  const discountPercent = getEffectiveDiscountPercent();
  const discount = Math.round(subtotal * (discountPercent / 100));
  const finalPrice = subtotal - discount;
  const braceletSequence = createBraceletComponentList().map((component, index) => {
    if (component.type === 'empty') {
      return {
        type: 'empty',
        componentType: 'empty',
        sequenceIndex: index,
        size: component.sizeMm,
        uniqueId: component.uniqueId || component.id
      };
    }

    if (component.type === 'charm') {
      const charm = getCharmCatalogEntry(component.charmId);
      const charmMeta = charm ? getCharmDisplayMeta(charm) : {};
      return {
        type: 'charm',
        componentType: 'charm',
        sequenceIndex: index,
        charmId: component.charmId,
        id: component.charmId,
        sku: charm?.sku || null,
        nameTh: charmMeta.nameTh || charm?.nameTh || '',
        nameEn: charmMeta.nameEn || charm?.nameEn || '',
        charmType: component.charmType || charm?.type || null,
        image: component.image || charm?.image || '',
        sizeCm: component.sizeCm || charm?.sizeCm || null,
        footprintMm: component.footprintMm || (charm ? getCharmFootprintMm(charm) : component.sizeMm),
        size: component.sizeMm || component.footprintMm || null,
        price: Number(charm?.price || 0),
        uniqueId: component.uniqueId || component.id
      };
    }

    if (component.type === 'spacer') {
      return {
        type: 'spacer',
        componentType: 'spacer',
        sequenceIndex: index,
        spacerId: component.spacerId,
        id: component.spacerId,
        nameTh: component.nameTh,
        nameEn: component.nameEn,
        color: component.color,
        image: component.image,
        displaySizeMm: component.displaySizeMm,
        effectiveLengthMm: component.effectiveLengthMm,
        size: component.sizeMm,
        price: Number(component.price || 0),
        uniqueId: component.uniqueId || component.id
      };
    }

    const stoneData = STONES.find((stone) => stone.id === component.stoneId);
    const sizeMetadata = getStoneSizeMetadata(stoneData, component.sizeMm);
    const selectionGroupMm = Number(component.selectionGroupMm ?? sizeMetadata.selectionGroupMm);
    const nominalProductSizeMm = Number(component.nominalProductSizeMm ?? sizeMetadata.nominalProductSizeMm);
    const braceletPackingMm = Number(component.braceletPackingMm ?? sizeMetadata.braceletPackingMm);
    return {
      type: 'stone',
      componentType: 'stone',
      sequenceIndex: index,
      stoneId: component.stoneId,
      id: component.stoneId,
      name: stoneData ? stoneData.name : 'Unknown Stone',
      nameTh: stoneData ? stoneData.nameTh : 'หินธรรมชาติ',
      color: stoneData ? stoneData.color : '#E2E8F0',
      image: stoneData ? stoneData.image : '',
      size: selectionGroupMm,
      physicalSizeMm: component.sizeMm,
      selectionGroupMm,
      nominalProductSizeMm,
      braceletPackingMm,
      visualVariantIndex: component.visualVariantIndex ?? null,
      price: getStonePriceForSize(stoneData, selectionGroupMm),
      uniqueId: component.uniqueId || component.id
    };
  });

  return applyEffectiveDiscountToCheckoutSummary({
    selectedStoneItems,
    aggregatedStones,
    stoneVariants,
    aggregatedSpacers,
    uniqueStoneIds,
    itemizedBilling: [
      ...stoneBilling,
      ...charmBilling,
      ...spacerBilling
    ],
    braceletSequence,
    beadMap: braceletSequence,
    stonesSubtotal,
    charmSubtotal,
    spacerSubtotal,
    subtotal,
    discountPercent,
    discount,
    discountAmount: discount,
    netPrice: finalPrice,
    finalPrice,
    totalPrice: finalPrice,
    charmData,
    spacerData
  });
}

function isHangingSpacerComponent(component) {
  return component?.type === 'spacer' && component?.presentation === 'hanging';
}

function getHangingSpacerPreviewComponent(component) {
  if (!isHangingSpacerComponent(component)) return component;
  const previewTuning = HANGING_SPACER_PREVIEW_TUNING[component.spacerId || component.sourceId || component.id];
  return previewTuning ? { ...component, ...previewTuning } : component;
}

function getHangingSpacerOutwardOffsetPx(component, scaleMmToPx) {
  const renderHeightMm = Number(component?.renderHeightMm ?? component?.renderSizeMm ?? component?.sizeMm);
  const attachmentLoopMm = Number(component?.attachmentLoopMm);
  if (!Number.isFinite(renderHeightMm) || !Number.isFinite(attachmentLoopMm)) return 0;
  return Math.max(0, (renderHeightMm / 2) - attachmentLoopMm) * scaleMmToPx;
}

function getResolvedNodeRotationRad(node) {
  if (isApprovedThreadedPendant(node?.component)) {
    return node.centerAngle - Math.PI / 2;
  }
  if (node?.component?.type === 'charm' || isHangingSpacerComponent(node?.component)) {
    const isOutwardFacingBeeHeart = node.component.charmType === 'bee_heart' || isHangingSpacerComponent(node.component);
    // Most charm assets are authored upright and need a quarter-turn to lie
    // across the bracelet. Bee heart pendants should hang outward instead.
    const baseRotation = isOutwardFacingBeeHeart
      ? node.centerAngle + (Math.PI * 1.5)
      : node.centerAngle + Math.PI;
    const rotationOffsetRad = (normalizeCharmRotation(node.component.rotation) * Math.PI) / 180;
    return baseRotation + rotationOffsetRad;
  }
  return node.centerAngle + Math.PI / 2;
}

function getCharmRenderFrameDimensions(component, scaleMmToPx) {
  if (isApprovedThreadedPendant(component)) {
    const catalogWidthMm = Number(component.pendantBodyWidthMm ?? component.footprintMm);
    const visualFrameWidthMm = Number(
      APPROVED_PENDANT_VISUAL_FRAME_WIDTH_MM[component.charmId || component.sourceId]
    );
    const widthMm = Number.isFinite(visualFrameWidthMm) && visualFrameWidthMm > 0
      ? visualFrameWidthMm
      : catalogWidthMm;
    const heightMm = Number(component.pendantBodyHeightMm ?? (Number(component.sizeCm) * 10));
    if (Number.isFinite(widthMm) && widthMm > 0 && Number.isFinite(heightMm) && heightMm > 0) {
      return { widthPx: widthMm * scaleMmToPx, heightPx: heightMm * scaleMmToPx };
    }
  }
  const renderWidthMm = Number(component?.renderWidthMm);
  const renderHeightMm = Number(component?.renderHeightMm);
  if (Number.isFinite(renderWidthMm) && renderWidthMm > 0 && Number.isFinite(renderHeightMm) && renderHeightMm > 0) {
    return {
      widthPx: renderWidthMm * scaleMmToPx,
      heightPx: renderHeightMm * scaleMmToPx
    };
  }

  const renderSizeMm = Number(component?.renderSizeMm ?? component?.sizeMm);
  const frameSizePx = Math.max(0, renderSizeMm) * scaleMmToPx;
  return {
    widthPx: frameSizePx,
    heightPx: frameSizePx
  };
}

function getCharmOutwardOffsetPx(component, scaleMmToPx) {
  const offsetMm = Number(component?.outwardOffsetMm);
  return Number.isFinite(offsetMm) ? offsetMm * scaleMmToPx : 0;
}

function getFixedHangingSpacerPlacement(component, frameWidth, frameHeight, sourceWidth, sourceHeight, bounds = null) {
  const stableSourceWidth = Number(component?.assetWidth) || sourceWidth || 1;
  const stableSourceHeight = Number(component?.assetHeight) || sourceHeight || 1;
  const stableBounds = normalizeImageBounds(component?.visibleBounds || bounds, stableSourceWidth, stableSourceHeight);
  const rawVisualScale = Number(component?.visualScale);
  const visualScale = Number.isFinite(rawVisualScale) ? Math.max(0.1, rawVisualScale) : 1;
  const scale = Math.min(frameWidth / stableBounds.width, frameHeight / stableBounds.height) * visualScale;
  const anchorX = Math.min(1, Math.max(0, Number(component?.attachmentAnchorX))) * stableSourceWidth;
  const anchorY = Math.min(1, Math.max(0, Number(component?.attachmentAnchorY))) * stableSourceHeight;
  const renderHeightMm = Number(component?.renderHeightMm);
  const outwardOffsetMm = Number(component?.outwardOffsetMm);
  const attachmentInsetRatio = Number.isFinite(renderHeightMm) && renderHeightMm > 0 && Number.isFinite(outwardOffsetMm)
    ? Math.min(0.45, Math.max(0, outwardOffsetMm / renderHeightMm))
    : 0;

  return {
    width: stableSourceWidth * scale,
    height: stableSourceHeight * scale,
    x: (frameWidth / 2) - (anchorX * scale),
    y: (frameHeight * (0.5 - attachmentInsetRatio)) - (anchorY * scale)
  };
}

async function removeSelectedCharm(selectionIndex = null, showToastNotification = true) {
  const normalizedSelectionIndex = Number.isInteger(selectionIndex)
    ? selectionIndex
    : Number.isFinite(Number(selectionIndex))
      ? Number(selectionIndex)
      : getSelectedCharmCatalogEntries().length - 1;
  const selectedCharms = getSelectedCharmCatalogEntries();
  if (normalizedSelectionIndex < 0 || normalizedSelectionIndex >= selectedCharms.length) return;

  const selectedCharm = selectedCharms[normalizedSelectionIndex];
  if (isSlotPlaceableCharmType(selectedCharm?.type)) {
    const loopCharm = getSelectedLoopCharmItems().find((charm) => charm.uniqueId === selectedCharm.uniqueId);
    if (!loopCharm) return;
    removeLoopItemFromBracelet(loopCharm.sourceIndex, false);
  } else {
    const currentCharmIds = normalizeSelectedCharmIds(State.selectedCharmIds);
    const anchoredIndex = currentCharmIds.findIndex((charmId, index) => (
      index === normalizedSelectionIndex && charmId === selectedCharm?.id
    ));
    if (anchoredIndex < 0) return;

    if (isApprovedThreadedPendantId(selectedCharm.id)) {
      const occurrenceIndex = currentCharmIds
        .slice(0, anchoredIndex)
        .filter((charmId) => charmId === selectedCharm.id)
        .length;
      const anchorList = normalizeApprovedPendantAnchorList(
        State.approvedPendantAnchors?.[selectedCharm.id]
      );
      anchorList.splice(occurrenceIndex, 1);
      if (anchorList.length > 0) {
        State.approvedPendantAnchors = {
          ...State.approvedPendantAnchors,
          [selectedCharm.id]: anchorList
        };
      } else {
        delete State.approvedPendantAnchors?.[selectedCharm.id];
      }
    }

    State.selectedCharmIds = currentCharmIds.filter((_, index) => index !== anchoredIndex);
    syncSelectedCharmState();
    State.activeSlotIndex = null;
    if (State.currentStep !== 3) updateEstimationText();
    saveState();
    syncCharmCatalogCard(selectedCharm.id);

    if (State.currentStep === 3) {
      requestCompositionRender();
    } else if (State.currentStep === 4) {
      await renderStep4();
    }
  }

  if (showToastNotification) {
    showToast(`${CUSTOMER_COMPONENT_LABELS.charm} removed.`);
  }
}

function getMeaningThumbnailLabel({ nameTh = '', nameEn = '' } = {}) {
  const source = String(nameTh || '').trim() || String(nameEn || '').trim();
  return source ? source.charAt(0).toUpperCase() : 'LC';
}

function buildStep4MeaningEntries(uniqueStoneIds = new Set(), selectedCharms = getSelectedCharmCatalogEntries()) {
  const entries = [];
  const safeSelectedCharms = Array.isArray(selectedCharms) ? selectedCharms : [];
  const safeStoneIds = normalizeUniqueStoneIds(uniqueStoneIds);

  safeSelectedCharms.forEach((selectedCharm) => {
    const charmMeta = getCharmDisplayMeta(selectedCharm);
    const charmMeaningParts = [selectedCharm.meaningTh, selectedCharm.meaningEn]
      .map((value) => String(value || '').trim())
      .filter(Boolean);

    entries.push({
      key: `charm_${selectedCharm.id}_${selectedCharm.selectionIndex ?? 0}`,
      image: selectedCharm.image || '',
      nameTh: charmMeta.nameTh,
      nameEn: charmMeta.nameEn,
      meaning: charmMeaningParts.join(' - ') || 'ไม่มีคำอธิบายเพิ่มเติม',
      thumbnailLabel: getMeaningThumbnailLabel(charmMeta)
    });
  });

  safeStoneIds.forEach((id) => {
    const stone = STONES.find((entry) => entry.id === id);
    if (!stone) return;

    entries.push({
      key: `stone_${stone.id}`,
      image: stone.image || '',
      nameTh: stone.nameTh || '',
      nameEn: stone.name || '',
      meaning: [stone.meaningTh, stone.meaning]
        .map((value) => String(value || '').trim())
        .filter(Boolean)
        .join(' - ') || 'ไม่มีคำอธิบายเพิ่มเติม',
      thumbnailLabel: getMeaningThumbnailLabel({
        nameTh: stone.nameTh,
        nameEn: stone.name
      })
    });
  });

  return entries;
}

function createMeaningItemElement(entry) {
  const wrapper = document.createElement('div');
  wrapper.className = 'meaning-item';

  const thumbnail = document.createElement('div');
  thumbnail.className = 'meaning-item-thumbnail';

  const image = document.createElement('img');
  image.className = 'meaning-item-thumbnail-img';
  image.alt = `${entry.nameEn || entry.nameTh} thumbnail`;

  const placeholder = document.createElement('div');
  placeholder.className = 'meaning-item-thumbnail-placeholder';
  placeholder.textContent = entry.thumbnailLabel;

  if (entry.image) {
    image.src = withCatalogImageVersion(entry.image, entry);
    image.addEventListener('load', () => {
      thumbnail.classList.add('has-image');
    });
    image.addEventListener('error', () => {
      thumbnail.classList.remove('has-image');
    });
  }

  thumbnail.append(image, placeholder);

  const content = document.createElement('div');
  content.className = 'meaning-item-content';

  const title = document.createElement('div');
  title.className = 'meaning-item-title';
  title.textContent = `${entry.nameTh} (${entry.nameEn})`;

  const desc = document.createElement('div');
  desc.className = 'meaning-item-desc';
  desc.textContent = entry.meaning;

  content.append(title, desc);
  wrapper.append(thumbnail, content);

  return wrapper;
}

function appendCatalogEmptyState(container, message = 'Coming soon') {
  const emptyState = document.createElement('div');
  emptyState.className = 'catalog-empty-state';
  emptyState.textContent = message;
  container.appendChild(emptyState);
}

function renderCharmOptions() {
  if (!DOM.charmSectionMount || State.currentStep !== 3) return;
  if (!canUseCategoryForBeadSize('charms')) {
    DOM.charmSectionMount.querySelectorAll('.charm-component-section').forEach((node) => node.remove());
    return;
  }

  const visibleCharms = applyCatalogLayoutOrder(
    getVisibleCharmCatalog().filter((charm) => !SPACER_TAB_CHARM_IDS.has(charm.id)),
    'charms'
  );
  const selectedCharms = getSelectedCharmCatalogEntries();
  const selectedCharmIdSet = new Set(selectedCharms.map((charm) => charm.id));
  const thumbnailTargetRatio = getCharmCatalogThumbnailTargetRatio(visibleCharms);
  DOM.charmSectionMount.querySelectorAll('.charm-component-section').forEach((node) => node.remove());

  const section = document.createElement('section');
  section.className = 'component-section charm-component-section';

  const grid = document.createElement('div');
  grid.className = 'stone-catalog-grid';

  const selectCharm = (charmId) => {
    applySelectedCharm(charmId);
  };

  if (visibleCharms.length === 0) {
    appendCatalogEmptyState(grid, `${CUSTOMER_COMPONENT_LABELS.charm} coming soon`);
  }

  visibleCharms.forEach((charm) => {
    const isSelected = selectedCharmIdSet.has(charm.id);
    const soldOut = getCustomerCatalogDisplayState(charm) === 'sold_out';
    const charmMeta = getCharmDisplayMeta(charm);
    const charmImage = withCatalogImageVersion(charm.image, charm);
    if (charmImage) {
      scheduleCharmVisibleBoundsDetection(charmImage);
    }
    grid.appendChild(buildStoneCard({
      rootTag: 'div',
      dataAttributeName: 'charm-id',
      dataAttributeValue: charm.id,
      image: charmImage,
      imageAlt: charmMeta.nameEn,
      imageClassName: 'stone-img charm-card-img',
      imageStyle: getCharmCardThumbnailStyle(charm, thumbnailTargetRatio),
      nameTh: charmMeta.nameTh,
      nameEn: charmMeta.nameEn,
      priceText: formatDisplayPrice(charm.price),
      badge: getProductCardBadge('charms', charm.id, null, State),
      soldOut,
      isSelected,
      onCardClick: () => selectCharm(charm.id),
      onInfoClick: () => openCharmInfoModal(charm),
      onActionClick: () => selectCharm(charm.id),
      actionText: '+',
      actionTitle: isSelected ? `Selected ${CUSTOMER_COMPONENT_LABELS.charm}` : `Select ${CUSTOMER_COMPONENT_LABELS.charm}`
    }));
  });

  section.appendChild(grid);
  const spacerSection = DOM.charmSectionMount.querySelector('.spacer-component-section');
  if (spacerSection) DOM.charmSectionMount.insertBefore(section, spacerSection);
  else DOM.charmSectionMount.appendChild(section);
}

function renderSpacerOptions() {
  if (!DOM.charmSectionMount || State.currentStep !== 3) return;
  if (!canUseCategoryForBeadSize('spacer')) return;

  const selectedSpacers = getSelectedSpacerItems();
  const spacerCounts = selectedSpacers.reduce((counts, spacer) => {
    counts[spacer.id] = (counts[spacer.id] || 0) + 1;
    return counts;
  }, {});

  const section = document.createElement('section');
  section.className = 'component-section spacer-component-section';

  const grid = document.createElement('div');
  grid.className = 'stone-catalog-grid';

  const visibleSpacers = spacerCatalogCache.filter((item) => getCustomerCatalogDisplayState(item) !== 'hidden');
  const visiblePendants = getVisibleCharmCatalog().filter((charm) => SPACER_TAB_CHARM_IDS.has(charm.id));
  const visibleSpacerPresentationItems = applyCatalogLayoutOrder([
    ...visibleSpacers.map((item) => ({ kind: 'spacer', item })),
    ...visiblePendants.map((item) => ({ kind: 'charm', item }))
  ], 'spacers', (entry) => entry.item.id);
  const selectedPendantIdSet = new Set(getSelectedCharmCatalogEntries().map((charm) => charm.id));
  if (visibleSpacerPresentationItems.length === 0) {
    appendCatalogEmptyState(grid, `${CUSTOMER_COMPONENT_LABELS.spacer} coming soon`);
  }

  const appendSpacerCard = (spacer) => {
    const quantity = spacerCounts[spacer.id] || 0;
    const soldOut = getCustomerCatalogDisplayState(spacer) === 'sold_out';
    const spacerImage = withCatalogImageVersion(spacer.image, spacer);
    grid.appendChild(buildStoneCard({
      rootTag: 'div',
      dataAttributeName: 'spacer-id',
      dataAttributeValue: spacer.id,
      image: spacerImage,
      imageAlt: spacer.nameEn,
      imageClassName: 'stone-img spacer-card-img',
      imageStyle: {
        '--spacer-thumb-scale': spacer.type === 'flat-spacer' ? '0.78' : '0.96'
      },
      nameTh: spacer.nameTh,
      nameEn: spacer.nameEn,
      priceText: `${formatDisplayPrice(spacer.price)} • ${spacer.effectiveLengthMm}mm`,
      badge: getProductCardBadge('spacers', spacer.id, null, State),
      soldOut,
      isSelected: quantity > 0,
      onCardClick: () => addSpacerToBracelet(spacer.id),
      onActionClick: () => addSpacerToBracelet(spacer.id),
      actionText: quantity > 0 ? String(quantity) : '+',
      actionTitle: quantity > 0 ? `Add Another ${CUSTOMER_COMPONENT_LABELS.spacer}` : `Add ${CUSTOMER_COMPONENT_LABELS.spacer}`
    }));
  };

  const appendPendantCard = (charm) => {
    const isSelected = selectedPendantIdSet.has(charm.id);
    const soldOut = getCustomerCatalogDisplayState(charm) === 'sold_out';
    const charmMeta = getCharmDisplayMeta(charm);
    const charmImage = withCatalogImageVersion(charm.image, charm);
    if (charmImage) scheduleCharmVisibleBoundsDetection(charmImage);
    const card = buildStoneCard({
      rootTag: 'div',
      dataAttributeName: 'charm-id',
      dataAttributeValue: charm.id,
      image: charmImage,
      imageAlt: charmMeta.nameEn,
      imageClassName: 'stone-img charm-card-img charm-pendant-card-img',
      imageStyle: getPendantCardThumbnailStyle(),
      nameTh: charmMeta.nameTh,
      nameEn: charmMeta.nameEn,
      priceText: formatDisplayPrice(charm.price),
      badge: getProductCardBadge('charms', charm.id, null, State),
      soldOut,
      isSelected,
      onCardClick: () => applySelectedCharm(charm.id),
      onInfoClick: () => openCharmInfoModal(charm),
      onActionClick: () => applySelectedCharm(charm.id),
      actionText: '+',
      actionTitle: isSelected ? `Selected ${CUSTOMER_COMPONENT_LABELS.charm}` : `Select ${CUSTOMER_COMPONENT_LABELS.charm}`
    });
    card.classList.add('charm-presentation-card');
    grid.appendChild(card);
  };

  visibleSpacerPresentationItems.forEach(({ kind, item }) => {
    if (kind === 'spacer') appendSpacerCard(item);
    else appendPendantCard(item);
  });

  section.appendChild(grid);
  DOM.charmSectionMount.querySelectorAll('.spacer-component-section').forEach((node) => node.remove());
  DOM.charmSectionMount.appendChild(section);
}

// ==========================================
// 8. Step 3: Interactive Canvas & Catalog
// ==========================================
// ---------------------------------------------------------------- Undo history (Step 3)
// Bugfix 2026-10-11 (issue 6). One fully working Undo for the bracelet editor.
// State stays the single source of truth: history only stores immutable snapshots of the composition
// fields (stones, charms, counter), and a restore replays the existing Step 3 normalisation + render
// pipeline, so preview, item list, price and capacity checks are always re-derived from the restored
// composition. History is client-side only, contains catalog ids and sizes (no personal, order or
// payment data), and is bounded at 30 snapshots - comfortably above the required 20.
const UNDO_HISTORY_LIMIT = 40;
// 'เลิกทำแล้ว' (undo applied) - encoded to keep the literal byte-exact.
const UNDO_TOAST_TEXT = String.fromCodePoint(0x0e40, 0x0e25, 0x0e34, 0x0e01, 0x0e17, 0x0e33, 0x0e41, 0x0e25, 0x0e49, 0x0e27);
let undoHistory = [];
let undoBaseline = null;
let undoRestoring = false;
let undoCaptureBound = false;
let undoCaptureTimer = null;
let undoCaptureSnapshot = null;
let undoSuppressUntil = 0;
let pendingLuckyUndoSnapshot = null;
// Burst window for duplicate DOM events belonging to the SAME user action (see pushUndoSnapshot).
const UNDO_DUPLICATE_BURST_MS = 400;
let lastUndoPushSignature = '';
let lastUndoPushAt = 0;

function captureUndoSnapshot() {
  return Object.freeze({
    selectedStones: JSON.parse(JSON.stringify(State.selectedStones || [])),
    selectedCharmIds: normalizeSelectedCharmIds(State.selectedCharmIds),
    selectedCharmId: State.selectedCharmId ?? null,
    approvedPendantAnchors: normalizeApprovedPendantAnchors(State.approvedPendantAnchors),
    uniqueCounter: Number(State.uniqueCounter) || 0,
    pearlVariantCursor: normalizeVisualVariantIndex(State.pearlVariantCursor) ?? 0
  });
}

function undoSnapshotSignature(snapshot) {
  if (!snapshot) return '';
  return JSON.stringify({
    stones: snapshot.selectedStones || [],
    charmIds: snapshot.selectedCharmIds || [],
    charmId: snapshot.selectedCharmId ?? null,
    approvedPendantAnchors: normalizeApprovedPendantAnchors(snapshot.approvedPendantAnchors),
    counter: Number(snapshot.uniqueCounter) || 0,
    pearlVariantCursor: normalizeVisualVariantIndex(snapshot.pearlVariantCursor) ?? 0
  });
}

function syncUndoButtonState() {
  // Resolve the live node: a re-render must never leave the visible control out of sync with the
  // history, and the control itself stays usable because its handler is delegated (see below).
  const button = document.getElementById('btnUndoBracelet') || DOM.btnUndoBracelet;
  if (!button) return;
  const enabled = !undoRestoring && undoHistory.length > 0;
  button.disabled = !enabled;
  button.setAttribute('aria-disabled', enabled ? 'false' : 'true');
  button.classList.toggle('has-history', enabled);
}

// Explicit boundary: initial bracelet loading starts a fresh history.
function resetUndoHistory() {
  undoHistory = [];
  undoBaseline = { signature: undoSnapshotSignature(captureUndoSnapshot()) };
  pendingLuckyUndoSnapshot = null;
  lastUndoPushSignature = '';
  lastUndoPushAt = 0;
  syncUndoButtonState();
}

// Re-point the baseline without recording an entry (used after automatic reconciliation).
function syncUndoBaseline() {
  undoBaseline = { signature: undoSnapshotSignature(captureUndoSnapshot()) };
}

function pushUndoSnapshot(snapshot) {
  if (undoRestoring || !snapshot) return false;
  const signature = undoSnapshotSignature(snapshot);
  const now = Date.now();
  // Owner-reported 2026-10-11 (manual editing): one user action can surface through several DOM
  // events (pointerdown + click + change) plus the settle re-check, and those arrive within a few
  // milliseconds of each other, so only that burst counts as a duplicate. Comparing a new snapshot
  // against the previous HISTORY entries instead silently dropped genuine edits whenever a removal
  // returned the bracelet to a composition the history already recorded (removing the stones that
  // were just added), which is exactly the kind of lost step that makes Undo stop walking back.
  if (signature === lastUndoPushSignature && now - lastUndoPushAt < UNDO_DUPLICATE_BURST_MS) return false;
  undoHistory.push(snapshot);
  lastUndoPushSignature = signature;
  lastUndoPushAt = now;
  if (undoHistory.length > UNDO_HISTORY_LIMIT) undoHistory.shift();
  syncUndoButtonState();
  return true;
}

function recordUndoFrom(previousSnapshot) {
  if (undoRestoring || !previousSnapshot) return;
  // A settle timer scheduled by an edit must never record history after the customer has already
  // undone: that would push a stale "pre-undo" snapshot back onto the stack and make the next Undo
  // restore the state the customer just left.
  if (Date.now() < undoSuppressUntil) return;
  if (undoSnapshotSignature(previousSnapshot) === undoSnapshotSignature(captureUndoSnapshot())) return;
  pushUndoSnapshot(previousSnapshot);
  syncUndoBaseline();
}

function restoreUndoSnapshot(snapshot) {
  State.selectedStones = (snapshot.selectedStones || []).map((item) => ({ ...item }));
  State.selectedCharmIds = normalizeSelectedCharmIds(snapshot.selectedCharmIds);
  State.selectedCharmId = snapshot.selectedCharmId ?? State.selectedCharmIds[0] ?? null;
  State.approvedPendantAnchors = normalizeApprovedPendantAnchors(snapshot.approvedPendantAnchors);
  State.uniqueCounter = Number(snapshot.uniqueCounter) || 0;
  State.pearlVariantCursor = normalizeVisualVariantIndex(snapshot.pearlVariantCursor) ?? 0;
  State.activeSlotIndex = null;
  State.newlyAddedIds = [];
  syncSelectedCharmState();
  normalizeSelectedStoneSizes();
  ensureCurrentDesignMatchesBeadSize();
  saveState();
  if (State.currentStep === 3) renderStep3();
}

function undoLastBraceletAction() {
  if (undoRestoring || undoHistory.length === 0) {
    syncUndoButtonState();
    return false;
  }
  const snapshot = undoHistory[undoHistory.length - 1];
  // Cancel any pending post-edit settle push and ignore settles for the next moment, so undoing twice
  // in quick succession keeps walking backwards through the history.
  window.clearTimeout(undoCaptureTimer);
  undoCaptureTimer = null;
  undoSuppressUntil = Date.now() + 700;
  undoRestoring = true;
  try {
    restoreUndoSnapshot(snapshot);
    undoHistory.pop();
    showToast(UNDO_TOAST_TEXT);
  } catch (error) {
    console.error('Undo could not restore the previous bracelet state.', error);
    return false;
  } finally {
    undoRestoring = false;
    syncUndoBaseline();
    syncUndoButtonState();
  }
  return true;
}

// A Lucky acceptance is its own explicit boundary: the bracelet that existed when the customer
// pressed the accept button is kept as one recoverable undo step. A cancelled, stale or failed
// acceptance clears the pending snapshot and leaves the history untouched.
function handleLumiUndoBoundaryEvent(eventName) {
  if (eventName === 'lumi_accept_clicked') {
    pendingLuckyUndoSnapshot = captureUndoSnapshot();
    return;
  }
  if (['lumi_replace_confirmation_cancelled', 'lumi_accept_failed', 'lumi_stale_context', 'lumi_stale_catalog', 'lumi_manual_fallback'].includes(eventName)) {
    pendingLuckyUndoSnapshot = null;
  }
}

// Records one history entry per user-driven composition change. It watches the editor while Step 3 is
// active and compares composition snapshots, so render cycles, catalog reconciliation and duplicate
// events cannot create duplicate records.
function bindUndoHistoryCapture() {
  if (undoCaptureBound) return;
  undoCaptureBound = true;
  const schedule = (before) => {
    // One gesture delivers several events (pointerdown, then pointerup which mutates, then the
    // trailing click). The earliest observation holds the pre-action state, so a later event of the
    // same gesture must never cancel it: doing exactly that lost every bead removal once the removal
    // moved to pointerup (Turn 6), which made one Undo jump back several actions.
    const pendingHoldsPreActionState = undoCaptureTimer !== null
      && undoSnapshotSignature(undoCaptureSnapshot) !== undoSnapshotSignature(captureUndoSnapshot());
    if (pendingHoldsPreActionState) return;
    window.clearTimeout(undoCaptureTimer);
    undoCaptureSnapshot = before;
    recordUndoFrom(before);
    undoCaptureTimer = window.setTimeout(() => {
      undoCaptureTimer = null;
      const pending = undoCaptureSnapshot;
      undoCaptureSnapshot = null;
      recordUndoFrom(pending);
      // A second action can start inside the settle window (rapid taps). Its own pre-action state is
      // the current one, so arm one more capture for it - otherwise that action would never become
      // undoable and a single Undo would jump back two actions.
      if (undoSnapshotSignature(pending) !== undoSnapshotSignature(captureUndoSnapshot())) {
        schedule(captureUndoSnapshot());
      }
    }, 260);
  };
  const capture = (event) => {
    if (undoRestoring || State.currentStep !== 3) return;
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    if (target.closest('#btnUndoBracelet')) return;
    if (target.closest('#btnResetBracelet')) return;
    schedule(captureUndoSnapshot());
  };
  document.addEventListener('pointerdown', capture, true);
  document.addEventListener('click', capture, true);
  document.addEventListener('change', capture, true);
}

function setupDesignerEvents() {
  setupStep3Bracelet3DControls();
  setupStep3StickyLayer();
  setupStep3StickyDebugOverlay();

  // Undo Button (issue 6). Its handler only restores editor state: it never resets, navigates,
  // generates a Lucky design or reaches checkout.
  bindUndoHistoryCapture();
  // Delegated so the control keeps working even if the Step 3 toolbar is re-rendered: a listener
  // bound to the cached node would die with the node and Undo would appear to stop after one press.
  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    if (!target.closest('#btnUndoBracelet')) return;
    event.preventDefault();
    event.stopPropagation();
    undoLastBraceletAction();
  }, true);
  syncUndoButtonState();

  // Reset Button
  DOM.btnResetBracelet.addEventListener('click', async () => {
    if (State.selectedStones.length > 0 || State.selectedCharmIds.length > 0) {
      const proceed = await showCustomConfirm(
        "Are you sure you want to clear your current bracelet design? (รีเซ็ตกำไล)",
        "Reset Bracelet"
      );
      if (proceed) {
        // Explicit undo boundary: a single Undo restores the bracelet that existed before the reset.
        pushUndoSnapshot(captureUndoSnapshot());
        State.selectedStones = [];
        State.pearlVariantCursor = 0;
        State.selectedCharmIds = [];
        State.approvedPendantAnchors = {};
        syncSelectedCharmState();
        State.activeSlotIndex = null;
        State.newlyAddedIds = [];
        updateEstimationText();
        showToast("Bracelet cleared!");
        renderCharmOptions();
        renderStep3();
        saveState();
      }
    }
  });

  // Size toggles in mixed mode
  DOM.mixedToggleBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      if (State.beadSize !== MIXED_BEAD_SIZE_MODE) return;
      setMixedStoneSizeFilter(btn.getAttribute('data-size'));
      renderStep3();
      saveState();
    });
  });

  DOM.catalogTypeTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      dismissStep3CategoryHint();
      const section = tab.getAttribute('data-catalog-section');
      setActiveCatalogSection(section);
    });
  });

  setupStep3CategoryHintDismissEvents();
  setupDeleteDebugTrace();
}

function recordDeleteDebug(event, details = {}) {
  if (!DELETE_DEBUG_ENABLED) return;
  const entry = {
    actionId: `delete-${deleteMutationSequence}`,
    eventType: event?.type || 'programmatic',
    timestamp: Math.round(event?.timeStamp || performance.now()),
    pointerId: event?.pointerId ?? null,
    ...details
  };
  deleteDebugEvents.push(entry);
  const output = document.getElementById('deleteDebugOutput');
  if (output) output.textContent = deleteDebugEvents.slice(-20).map((item) => JSON.stringify(item)).join('\n');
}

function setupDeleteDebugTrace() {
  if (!DELETE_DEBUG_ENABLED || DOM.braceletSvg?.dataset.deleteDebugReady === 'true') return;
  DOM.braceletSvg.dataset.deleteDebugReady = 'true';
  ['pointerdown', 'touchstart', 'touchend', 'click'].forEach((eventType) => {
    DOM.braceletSvg.addEventListener(eventType, (event) => {
      recordDeleteDebug(event, { phase: 'svg-event', target: event.target?.tagName || '' });
    }, true);
  });
  const output = document.createElement('pre');
  output.id = 'deleteDebugOutput';
  output.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:99999;max-width:48vw;max-height:32vh;overflow:auto;margin:0;padding:8px;background:#fff;color:#222;border:1px solid #999;font:10px/1.35 monospace;white-space:pre-wrap;pointer-events:none;';
  document.body.appendChild(output);
}

// This class changes hit testing only. The visual layering is native sticky
// stacking; the header remains in place beneath the preview and is restored on
// scroll-up without a layout or size transition.
function setupStep3StickyLayer() {
  if (!DOM.appContent || DOM.appContent.dataset.step3StickyLayerReady === 'true') return;
  DOM.appContent.dataset.step3StickyLayerReady = 'true';

  let framePending = false;
  DOM.appContent.addEventListener('scroll', () => {
    if (framePending) return;
    framePending = true;
    window.requestAnimationFrame(() => {
      framePending = false;
      syncStep3StickyLayer();
    });
  }, { passive: true });
}

function syncStep3StickyLayer() {
  if (!DOM.appContainer || !DOM.appContent || !DOM.step3PreviewCard) return;
  if (State.currentStep !== 3) {
    DOM.appContainer.classList.remove('step3-preview-covered');
    return;
  }
  const scrollportTop = DOM.appContent.getBoundingClientRect().top;
  const previewTop = DOM.step3PreviewCard.getBoundingClientRect().top;
  DOM.appContainer.classList.toggle('step3-preview-covered', previewTop <= scrollportTop + 1);
}

// Temporary UAT-only runtime instrumentation. It is inert unless the explicit
// debug query is present, and reads layout data only.
let step3StickyDebugOverlay = null;
let step3StickyDebugOutput = null;
let step3StickyDebugFramePending = false;
let step3StickyDebugSafeAreaProbe = null;

function setupStep3StickyDebugOverlay() {
  if (!STICKY_DEBUG_ENABLED || step3StickyDebugOverlay) return;

  step3StickyDebugOverlay = document.createElement('aside');
  step3StickyDebugOverlay.id = 'step3StickyDebugOverlay';
  step3StickyDebugOverlay.className = 'step3-sticky-debug-overlay';
  step3StickyDebugOverlay.setAttribute('aria-label', 'UAT Step 3 sticky layer debug');
  step3StickyDebugOverlay.hidden = true;
  step3StickyDebugOverlay.innerHTML = `
    <div class="step3-sticky-debug-heading">UAT sticky debug</div>
    <button type="button" class="step3-sticky-debug-copy">Copy Debug</button>
    <pre class="step3-sticky-debug-output"></pre>
  `;
  document.body.appendChild(step3StickyDebugOverlay);
  step3StickyDebugOutput = step3StickyDebugOverlay.querySelector('.step3-sticky-debug-output');
  step3StickyDebugSafeAreaProbe = document.createElement('div');
  step3StickyDebugSafeAreaProbe.setAttribute('aria-hidden', 'true');
  step3StickyDebugSafeAreaProbe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);';
  document.body.appendChild(step3StickyDebugSafeAreaProbe);

  step3StickyDebugOverlay.querySelector('.step3-sticky-debug-copy').addEventListener('click', async () => {
    if (!step3StickyDebugOutput) return;
    try {
      await navigator.clipboard.writeText(step3StickyDebugOutput.textContent);
    } catch {
      // Clipboard availability differs by WebView; the text remains selectable.
    }
  });

  const schedule = () => scheduleStep3StickyDebugUpdate();
  DOM.appContent?.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.visualViewport?.addEventListener('resize', schedule, { passive: true });
  window.visualViewport?.addEventListener('scroll', schedule, { passive: true });
  const step3View = document.getElementById('stepView3');
  if (step3View) {
    step3View.addEventListener('transitionend', schedule, { passive: true });
    new MutationObserver(schedule).observe(step3View, {
      attributes: true,
      attributeFilter: ['class']
    });
  }
  schedule();
}

function scheduleStep3StickyDebugUpdate() {
  if (!STICKY_DEBUG_ENABLED || !step3StickyDebugOverlay || step3StickyDebugFramePending) return;
  step3StickyDebugFramePending = true;
  window.requestAnimationFrame(() => {
    step3StickyDebugFramePending = false;
    renderStep3StickyDebugOverlay();
  });
}

function renderStep3StickyDebugOverlay() {
  if (!step3StickyDebugOverlay || !step3StickyDebugOutput) return;
  const isStep3 = State.currentStep === 3;
  step3StickyDebugOverlay.hidden = !isStep3;
  if (!isStep3 || !DOM.appContent || !DOM.step3PreviewCard) return;

  const header = document.querySelector('.app-header');
  const step3View = document.getElementById('stepView3');
  const workspace = step3View?.querySelector('.designer-workspace');
  const scrollStyle = window.getComputedStyle(DOM.appContent);
  const scrollRect = DOM.appContent.getBoundingClientRect();
  const previewRect = DOM.step3PreviewCard.getBoundingClientRect();
  const visualViewport = window.visualViewport;
  const describeElement = (element) => {
    if (!element) return 'NONE';
    const className = typeof element.className === 'string' && element.className ? `.${element.className.trim().replace(/\s+/g, '.')}` : '';
    return `${element.tagName}${element.id ? `#${element.id}` : ''}${className}`;
  };
  const hits = [5, 20, 50, 100, 110, 130]
    .map((y) => `hit y=${y}: ${describeElement(document.elementFromPoint(Math.floor(window.innerWidth / 2), y))}`)
    .join('\n');
  const viewport = [
    `VIEWPORT: inner=${window.innerWidth}x${window.innerHeight} client=${document.documentElement.clientWidth}x${document.documentElement.clientHeight} window.scrollY=${window.scrollY.toFixed(1)}`,
    visualViewport
      ? `VISUAL VIEWPORT: ${visualViewport.width.toFixed(1)}x${visualViewport.height.toFixed(1)} offsetTop=${visualViewport.offsetTop.toFixed(1)} pageTop=${visualViewport.pageTop.toFixed(1)} scale=${visualViewport.scale}`
      : 'VISUAL VIEWPORT: UNSUPPORTED'
  ].join('\n');
  const stickyDifference = previewRect.top - scrollRect.top;

  step3StickyDebugOutput.textContent = [
    'debugSticky=1 | reads only',
    viewport,
    getStep3StickySafeAreaAndOffsetDebug(scrollStyle),
    describeStep3StickyRuntimeElement(DOM.appContainer, 'APP CONTAINER'),
    describeStep3StickyRuntimeElement(DOM.appContent, 'APP CONTENT'),
    describeStep3StickyRuntimeElement(header, 'HEADER'),
    describeStep3StickyRuntimeElement(step3View, 'STEP 3'),
    describeStep3StickyRuntimeElement(workspace, 'WORKSPACE'),
    describeStep3StickyRuntimeElement(DOM.step3PreviewCard, 'PREVIEW'),
    `STICKY: appContent.scrollTop=${DOM.appContent.scrollTop.toFixed(1)} preview.rect.top=${previewRect.top.toFixed(1)} computed.top=${window.getComputedStyle(DOM.step3PreviewCard).top} expected.top=0 difference(preview-appContent)=${stickyDifference.toFixed(1)} geometry-sticky=${previewRect.top <= scrollRect.top + 1}`,
    `HIT TESTS (pointer-events filtered; not paint-order proof):\n${hits}`,
    getStep3StickyRuntimeClassAudit(header, step3View),
    getStep3AnimationDebug(step3View),
    `PAINT AUDIT:\n${getStep3StickyPaintAudit(step3View)}`,
    `ACTIVE MOBILE RULES:\n${getActiveStep3StickyMobileRules()}`,
    `HEADER ANCESTORS: ${getStackingContextAncestry(header)}`,
    `PREVIEW ANCESTORS: ${getStackingContextAncestry(DOM.step3PreviewCard)}`
  ].join('\n');
}

function describeStep3StickyRuntimeElement(element, label) {
  if (!element) return `${label}: MISSING`;
  const style = window.getComputedStyle(element);
  const rect = element.getBoundingClientRect();
  return [
    `${label}:`,
    `  position=${style.position} top=${style.top} margin-top=${style.marginTop} padding-top=${style.paddingTop}`,
    `  transform=${style.transform} z=${style.zIndex} overflow=${style.overflow}/${style.overflowY}/${style.overflowX}`,
    `  opacity=${style.opacity} isolation=${style.isolation} pointer=${style.pointerEvents}`,
    `  rect.top=${rect.top.toFixed(1)} rect.bottom=${rect.bottom.toFixed(1)} offsetTop=${element.offsetTop}`
  ].join('\n');
}

function getStep3StickySafeAreaAndOffsetDebug(contentStyle) {
  const rootStyle = window.getComputedStyle(document.documentElement);
  const safeProbeStyle = step3StickyDebugSafeAreaProbe ? window.getComputedStyle(step3StickyDebugSafeAreaProbe) : null;
  const customOffsets = ['--mobile-safe-bottom', '--sticky-footer-height', '--step-content-bottom-clearance']
    .map((name) => `${name}=${rootStyle.getPropertyValue(name).trim() || 'UNSET'}`)
    .join(' ');
  const appRect = DOM.appContainer?.getBoundingClientRect();
  return [
    `SAFE AREA: top=${safeProbeStyle?.paddingTop || 'UNAVAILABLE'} bottom=${safeProbeStyle?.paddingBottom || 'UNAVAILABLE'} ${customOffsets}`,
    `APP OFFSET: app.rect.top=${appRect ? appRect.top.toFixed(1) : 'MISSING'} content.padding-top=${contentStyle.paddingTop} content.margin-top=${contentStyle.marginTop} content.scroll-padding-top=${contentStyle.scrollPaddingTop}`
  ].join('\n');
}

function getStep3StickyRuntimeClassAudit(header, step3View) {
  const entries = [
    ['BODY', document.body],
    ['APP CONTAINER', DOM.appContainer],
    ['APP CONTENT', DOM.appContent],
    ['STEP 3', step3View],
    ['PREVIEW', DOM.step3PreviewCard]
  ];
  return `RUNTIME CLASSES/STYLES:\n${entries.map(([label, element]) => `${label}: class=${element?.className || 'NONE'} inline=${element?.getAttribute('style') || 'NONE'}`).join('\n')}`;
}

function getStep3AnimationDebug(step3View) {
  if (!step3View) return 'STEP 3 ANIMATION: MISSING';
  const style = window.getComputedStyle(step3View);
  return `STEP 3 ANIMATION: name=${style.animationName}; duration=${style.animationDuration}; fill=${style.animationFillMode}; play-state=${style.animationPlayState}; timeline=${style.animationTimeline || 'UNSUPPORTED'}; transition=${style.transition}; opacity=${style.opacity}; transform=${style.transform}`;
}

function getStep3StickyPaintAudit(step3View) {
  const preview = DOM.step3PreviewCard;
  const paintTargets = [
    ['PREVIEW ROOT', preview, null],
    ['PREVIEW ::before', preview, '::before'],
    ['PREVIEW ::after', preview, '::after'],
    ['CANVAS CARD', step3View?.querySelector('.canvas-card'), null],
    ['CANVAS CARD ::before', step3View?.querySelector('.canvas-card'), '::before'],
    ['CANVAS CARD ::after', step3View?.querySelector('.canvas-card'), '::after'],
    ['INFO ROW', step3View?.querySelector('.canvas-info-row'), null],
    ['CANVAS CONTAINER', step3View?.querySelector('.canvas-container'), null],
    ['BRACELET SVG', DOM.braceletSvg, null],
    ['CONTROLS', step3View?.querySelector('.canvas-controls-bar'), null]
  ];
  return paintTargets.map(([label, element, pseudo]) => {
    if (!element) return `${label}: MISSING`;
    const style = window.getComputedStyle(element, pseudo);
    return `${label}: bg=${style.backgroundColor}; bg-image=${style.backgroundImage}; opacity=${style.opacity}; blend=${style.mixBlendMode}; backdrop=${style.backdropFilter || style.webkitBackdropFilter}; filter=${style.filter}; mask=${style.maskImage || style.webkitMaskImage}; clip=${style.clipPath}; radius=${style.borderRadius}; shadow=${style.boxShadow}; content=${pseudo ? style.content : 'ELEMENT'}`;
  }).join('\n');
}

function getActiveStep3StickyMobileRules() {
  const targets = ['.app-content', '.app-header', '#stepView3', '.designer-workspace', '.canvas-card', '#step3PreviewCard'];
  const properties = ['position', 'top', 'margin-top', 'padding-top', 'height', 'min-height', 'transform', 'overflow', 'overflow-y', 'overflow-x', 'z-index'];
  const matches = [];
  const collect = (rules, mediaText = '') => {
    Array.from(rules || []).forEach((rule) => {
      if (rule.type === CSSRule.MEDIA_RULE) {
        if (window.matchMedia(rule.conditionText).matches) collect(rule.cssRules, rule.conditionText);
        return;
      }
      if (!mediaText || rule.type !== CSSRule.STYLE_RULE || !targets.some((target) => rule.selectorText?.includes(target))) return;
      const declarations = properties
        .filter((property) => rule.style.getPropertyValue(property))
        .map((property) => `${property}=${rule.style.getPropertyValue(property).trim()}`)
        .join(', ');
      if (declarations) matches.push(`${mediaText} | ${rule.selectorText} | ${declarations}`);
    });
  };
  Array.from(document.styleSheets).forEach((sheet) => {
    try {
      collect(sheet.cssRules);
    } catch {
      // Cross-origin stylesheets (for example font imports) do not expose cssRules.
    }
  });
  return matches.length > 0 ? matches.join('\n') : 'NONE';
}

function getStackingContextAncestry(element) {
  const contexts = [];
  for (let current = element?.parentElement; current; current = current.parentElement) {
    const style = window.getComputedStyle(current);
    const reasons = [];
    if (style.transform !== 'none') reasons.push('transform');
    if (style.filter !== 'none') reasons.push('filter');
    if (Number(style.opacity) < 1) reasons.push('opacity');
    if (style.isolation === 'isolate') reasons.push('isolation');
    if (style.contain !== 'none') reasons.push('contain');
    if (style.willChange !== 'auto') reasons.push('will-change');
    if (style.perspective !== 'none') reasons.push('perspective');
    if (style.position !== 'static' && style.zIndex !== 'auto') reasons.push(`position+z(${style.zIndex})`);
    if (reasons.length > 0) contexts.push(`${current.tagName}${current.id ? `#${current.id}` : ''}${current.className ? `.${String(current.className).trim().replace(/\s+/g, '.')}` : ''}[${reasons.join(',')}]`);
  }
  return contexts.length > 0 ? contexts.join(' > ') : 'NONE';
}

function setupStep3CategoryHintDismissEvents() {
  const step3View = document.getElementById('stepView3');
  if (!step3View || step3View.dataset.categoryHintEventsReady === 'true') return;

  step3View.addEventListener('click', (event) => {
    if (event.target.closest(
      '.catalog-type-tab, .filter-tab, .stone-card, .stone-add-btn, .info-icon-btn, .canvas-card, .mixed-size-selector-bar'
    )) {
      dismissStep3CategoryHint();
      dismissStep3InfoHint({ markSeen: Boolean(event.target.closest('.info-icon-btn')) });
    }
  });

  step3View.addEventListener('pointerdown', (event) => {
    if (event.target.closest('.canvas-card')) {
      dismissStep3CategoryHint();
      dismissStep3InfoHint();
    }
  }, { passive: true });

  const scrollTargets = [
    document.getElementById('catalogTypeFilter'),
    DOM.catalogFiltersContainer,
    DOM.stoneCatalogGrid,
    DOM.charmSectionMount
  ].filter(Boolean);

  scrollTargets.forEach((target) => {
    let lastScrollTop = target.scrollTop || 0;
    let lastScrollLeft = target.scrollLeft || 0;
    target.addEventListener('scroll', () => {
      const deltaY = Math.abs((target.scrollTop || 0) - lastScrollTop);
      const deltaX = Math.abs((target.scrollLeft || 0) - lastScrollLeft);
      if (deltaY > 16 || deltaX > 16) {
        dismissStep3CategoryHint();
        dismissStep3InfoHint();
      }
      lastScrollTop = target.scrollTop || 0;
      lastScrollLeft = target.scrollLeft || 0;
    }, { passive: true });
  });

  window.addEventListener('scroll', () => {
    dismissStep3InfoHint();
  }, { passive: true });

  step3View.dataset.categoryHintEventsReady = 'true';
}

function syncCatalogSectionFilter() {
  const activeSection = ['stones', 'charms', 'spacer'].includes(State.activeCatalogSection)
    ? State.activeCatalogSection
    : 'stones';
  const safeActiveSection = canUseCategoryForBeadSize(activeSection) ? activeSection : 'stones';
  if (State.activeCatalogSection !== safeActiveSection) {
    State.activeCatalogSection = safeActiveSection;
  }

  DOM.catalogTypeTabs.forEach((tab) => {
    const section = tab.getAttribute('data-catalog-section');
    const isAllowed = canUseCategoryForBeadSize(section);
    const isActive = section === safeActiveSection;
    tab.hidden = !isAllowed;
    tab.disabled = !isAllowed;
    tab.setAttribute('aria-hidden', isAllowed ? 'false' : 'true');
    tab.classList.toggle('active', isActive);
    tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });

  const catalogContainer = DOM.catalogFiltersContainer?.closest('.catalog-container');
  if (catalogContainer) {
    catalogContainer.hidden = safeActiveSection !== 'stones';
    catalogContainer.style.display = safeActiveSection === 'stones' ? '' : 'none';
  }

  if (DOM.mixedSizeSelectorBar) {
    if (!['4', '6', '10'].includes(String(State.mixedSizeFilter))) {
      State.mixedSizeFilter = String(normalizeMixedPlacingSize(State.mixedPlacingSize));
    }
    DOM.mixedSizeSelectorBar.hidden = State.beadSize !== MIXED_BEAD_SIZE_MODE;
    DOM.mixedToggleBtns.forEach((button) => {
      const active = button.getAttribute('data-size') === State.mixedSizeFilter;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  if (DOM.charmSectionMount) {
    DOM.charmSectionMount.hidden = safeActiveSection === 'stones';
    DOM.charmSectionMount.style.display = safeActiveSection === 'stones' ? 'none' : '';
    DOM.charmSectionMount
      .querySelectorAll('.component-section')
      .forEach((section) => {
        const isCharmSection = section.classList.contains('charm-component-section');
        const isSpacerSection = section.classList.contains('spacer-component-section');
        const shouldHide = (safeActiveSection === 'charms' && !isCharmSection)
          || (safeActiveSection === 'spacer' && !isSpacerSection);
        section.hidden = shouldHide;
        section.style.display = shouldHide ? 'none' : '';
      });
  }
}

function setActiveCatalogSection(section) {
  if (!['stones', 'charms', 'spacer'].includes(section)) return;
  if (!canUseCategoryForBeadSize(section)) {
    showToast(getUnavailableCategoryMessage(section));
    State.activeCatalogSection = 'stones';
    syncCatalogSectionFilter();
    renderCatalogGrid();
    return;
  }
  if (State.activeCatalogSection !== section) {
    recordAnalyticsDesignCategory(section, section);
  }
  State.activeCatalogSection = section;
  // Performance: build the opened category on first use instead of eagerly rendering all of them.
  if (section === 'charms') renderCharmOptions();
  else if (section === 'spacer') renderSpacerOptions();
  syncCatalogSectionFilter();
  if (section === 'stones') renderCatalogGrid();
}

function initCatalogFilters() {
  DOM.catalogFiltersContainer.innerHTML = '';
  // Owner review 2026-10-08: the Step 3 stone tabs are the canonical Lucky six goals plus All,
  // never the legacy wealth/love/calm/protection groups, so manual browsing uses the same taxonomy
  // as the Lucky recommendation engine. Tab membership comes from lumi/knowledge/stone-goal-taxonomy.js.
  const stoneGoalCategories = [STEP3_ALL_CATEGORY, ...STEP3_GOAL_CATEGORIES];
  stoneGoalCategories.forEach(({ id: key, th: label }) => {
    const tab = document.createElement('button');
    tab.className = `filter-tab ${State.activeCategory === key ? 'active' : ''}`;
    tab.textContent = label; // Using Thai text primarily for brand feel
    tab.setAttribute('data-category', key);
    
      tab.addEventListener('click', () => {
        document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        State.activeCategory = key;
        recordAnalyticsDesignCategory(key, 'stones');
        renderCatalogGrid();
      });
    
    DOM.catalogFiltersContainer.appendChild(tab);
  });
}

function renderCatalogGrid() {
  // The catalog grid owns the Beryl preview DOM. Retire its controller before
  // replacing that DOM so an in-flight fade cannot leave a stale "running"
  // scheduler with no pending next dwell.
  stopBerylCatalogRotation();
  if (!canUseCategoryForBeadSize('stones')) return;
  DOM.stoneCatalogGrid.innerHTML = '';
  const catalogCurrentSize = getCurrentBeadSizeMm();
  
  // Include sold-out items so the configured SOLD OUT card can render; hidden items stay out.
  const visibleStones = applyCatalogLayoutOrder(
    STONES.filter((stone) => getCustomerCatalogDisplayState(stone, catalogCurrentSize) !== 'hidden' && isStoneVisibleForCurrentSizeFilter(stone)),
    'stones'
  );
  
  const filtered = State.activeCategory === 'all' 
    ? visibleStones 
    : visibleStones.filter((s) => stoneMatchesGoalCategory(s, State.activeCategory));
    
  let berylCatalogPreview = null;
  const variantCatalogPreviews = [];
  filtered.forEach(stone => {
    const displayState = getCustomerCatalogDisplayState(stone, catalogCurrentSize);
    const soldOut = displayState === 'sold_out';
    const hasExplicitPlacementSize = State.beadSize !== MIXED_BEAD_SIZE_MODE || stoneSupportsSize(stone, catalogCurrentSize);
    const catalogPrice = hasExplicitPlacementSize ? getStonePriceForSize(stone, catalogCurrentSize) : null;
    const selectedCount = getSelectedStoneCountByIdAndSize(stone.id, catalogCurrentSize);
    const sequentialVisualImages = getSequentialStoneVisualImages(stone.id);
    const card = buildStoneCard({
      dataAttributeName: 'stone-id',
      dataAttributeValue: stone.id,
      image: sequentialVisualImages
        ? sequentialVisualImages[0]
        : withCatalogImageVersion(stone.image, stone),
      imageAlt: stone.name,
      nameTh: stone.nameTh,
      nameEn: stone.name,
      priceText: catalogPrice === null ? 'Select a size' : formatDisplayPrice(catalogPrice),
      badge: getProductCardBadge('stones', stone.id, catalogCurrentSize, State),
      soldOut,
      isSelected: selectedCount > 0,
      selectedClassName: 'stone-card-selected',
      onCardClick: () => addStoneToBracelet(stone.id),
      onInfoClick: () => openStoneInfoModal(stone),
      onActionClick: () => addStoneToBracelet(stone.id),
      actionText: selectedCount > 0 ? String(selectedCount) : '+',
      actionTitle: selectedCount > 0 ? `Add another stone (currently ${selectedCount} selected)` : 'Add Stone',
      actionAriaLabel: selectedCount > 0 ? `Add another stone. ${selectedCount} selected in bracelet.` : 'Add Stone'
    });
    DOM.stoneCatalogGrid.appendChild(card);
    if (stone.id === BERYL_STONE_ID && !soldOut) {
      berylCatalogPreview = createBerylCatalogPreview(card);
    } else if (sequentialVisualImages?.length === 3) {
      const preview = createMultiImageCatalogPreview(card, sequentialVisualImages);
      if (preview) variantCatalogPreviews.push(preview);
    } else if (Array.isArray(stone.visualVariants) && stone.visualVariants.length === 3) {
      const preview = createMultiImageCatalogPreview(card, stone.visualVariants);
      if (preview) variantCatalogPreviews.push(preview);
    }
  });
  if (berylCatalogPreview) {
    waitForBerylCatalogPreviewReady(berylCatalogPreview).then((isReady) => {
      if (isReady && berylCatalogPreview.root.isConnected) {
        startBerylCatalogRotation(berylCatalogPreview);
      } else {
        berylCatalogPreview.root?.setAttribute('data-beryl-animation-error', 'preload');
      }
    });
  }
  variantCatalogPreviews.forEach((preview) => {
    waitForMultiImageCatalogPreviewReady(preview).then((isReady) => {
      if (!isReady || !preview.root.isConnected || State.currentStep !== 3) return;
      const controller = createMultiImageCatalogPreviewController(preview);
      if (controller) catalogVariantPreviewControllers.push(controller);
    });
  });
}

function getFirstEmptyLoopSlotIndex() {
  return State.selectedStones.findIndex((item) => isEmptyLoopSlot(item));
}

function getAvailableLengthForNewLoopItem(capacityMetrics = getCurrentBraceletCapacityMetrics()) {
  const { usableBeadLengthMm } = capacityMetrics;
  const currentTotalDiameter = State.selectedStones.reduce((sum, item) => sum + getLoopItemLengthMm(item), 0);
  const emptySlotIndex = getFirstEmptyLoopSlotIndex();
  const reservedSlotLengthMm = emptySlotIndex >= 0
    ? getLoopItemLengthMm(State.selectedStones[emptySlotIndex])
    : 0;

  return {
    emptySlotIndex,
    availableLengthMm: usableBeadLengthMm - currentTotalDiameter + reservedSlotLengthMm
  };
}

function getCurrentPlacementEligibility(lengthMm, capacityMetrics = getCurrentBraceletCapacityMetrics()) {
  return getNextComponentPlacementEligibility({
    mode: State.beadSize === 'mixed' ? 'mixed' : 'fixed',
    usedLengthMm: capacityMetrics.totalUsedLengthMm,
    targetLengthMm: capacityMetrics.braceletLengthMm,
    componentLengthMm: lengthMm
  });
}

function placeLoopItemInFirstAvailableSlot(loopItem) {
  const emptySlotIndex = getFirstEmptyLoopSlotIndex();
  State.activeSlotIndex = null;

  if (emptySlotIndex >= 0) {
    loopItem.uniqueId = State.selectedStones[emptySlotIndex]?.uniqueId || loopItem.uniqueId;
    State.selectedStones[emptySlotIndex] = loopItem;
    return true;
  }

  State.selectedStones.push(loopItem);
  return false;
}

// Fill all currently available slots with one stone type.
function fillEntireBracelet(stoneId) {
  const stoneData = STONES.find(s => s.id === stoneId);
  if (!stoneData) return;
  if (State.beadSize === MIXED_BEAD_SIZE_MODE && getMixedPlacementSizeForStone(stoneData, State.mixedPlacingSize) === null) {
    showToast(`Select a supported 4mm, 6mm, or 10mm size for ${stoneData.nameTh || stoneId}.`);
    return;
  }
  if (!isCustomerCatalogItemAvailable(stoneData) || !isStoneSelectableForSize(stoneData, State.beadSize === MIXED_BEAD_SIZE_MODE ? State.mixedPlacingSize : parseInt(State.beadSize))) {
    trackAnalyticsEvent('stock_unavailable', { item_type: 'stone', item_id: stoneId, source: 'fill_all' });
    showToast(STOCK_UNAVAILABLE_TOAST);
    return;
  }
  
  const placedSize = State.beadSize === MIXED_BEAD_SIZE_MODE ? State.mixedPlacingSize : parseInt(State.beadSize);
  const physicalPlacedSize = getStonePackingLengthMm(stoneData, placedSize);
  let { availableLengthMm } = getAvailableLengthForNewLoopItem();
  const stockQty = getCatalogSizeStockQty(stoneData, placedSize);
  let remainingStockQty = stockQty === null
    ? Number.POSITIVE_INFINITY
    : Math.max(0, stockQty - getSelectedStoneCountByIdAndSize(stoneId, placedSize));
  State.newlyAddedIds = [];
  
  while (getCurrentPlacementEligibility(physicalPlacedSize).eligible && remainingStockQty > 0) {
    State.uniqueCounter++;
    placeLoopItemInFirstAvailableSlot(createNewStoneSelectionItem(
      stoneId,
      placedSize,
      State.uniqueCounter,
      stoneData
    ));
    State.newlyAddedIds.push(State.uniqueCounter);
    remainingStockQty -= 1;
    availableLengthMm = getAvailableLengthForNewLoopItem().availableLengthMm;
  }
  
  State.activeSlotIndex = null;
  showToast(`Filled entire bracelet with ${stoneData.nameTh}.`);
  renderStep3();
  saveState();
}

function addLoopItemToBracelet(loopItem, itemLabel, lengthMm) {
  const capacityMetrics = getCurrentBraceletCapacityMetrics();
  const { availableLengthMm: remainingMm } = getAvailableLengthForNewLoopItem(capacityMetrics);
  const placementEligibility = getCurrentPlacementEligibility(lengthMm, capacityMetrics);

  if (!placementEligibility.eligible) {
    showToast(`กำไลเต็มแล้ว! เหลือพื้นที่ ${remainingMm.toFixed(1)}mm (ขนาดชิ้นที่จะใส่: ${lengthMm}mm)`);
    return false;
  }

  captureCurrentSlotForensics('STATE_D_BEFORE_READD_MUTATION');
  State.newlyAddedIds = [loopItem.uniqueId];
  State.activeSlotIndex = getFirstEmptyLoopSlotIndex();

  if (State.activeSlotIndex !== null && State.activeSlotIndex >= 0 && State.activeSlotIndex < State.selectedStones.length) {
    loopItem.uniqueId = State.selectedStones[State.activeSlotIndex]?.uniqueId || loopItem.uniqueId;
    State.selectedStones[State.activeSlotIndex] = loopItem;
    State.activeSlotIndex = null;
    showToast(`Added ${itemLabel} in chosen position.`);
  } else {
    State.selectedStones.push(loopItem);
  }

  if (isSelectedCharmItem(loopItem)) syncCharmCatalogCard(loopItem.charmId);
  else if (isSelectedSpacerItem(loopItem)) syncSpacerCatalogCard(loopItem.spacerId);
  else syncStoneCatalogCard(loopItem.stoneId);
  slotForensics.actionSequence += SLOT_FORENSICS_ENABLED ? 1 : 0;
  captureCurrentSlotForensics('STATE_E_IMMEDIATE_AFTER_READD_MUTATION');
  markSlotForensicsAction('STATE_F_FIRST_RENDER_AFTER_READD');
  requestCompositionRender();
  saveState();
  return true;
}

// Add Stone Logic
function addStoneToBracelet(stoneId) {
  if (!canUseCategoryForBeadSize('stones')) {
    showToast(getUnavailableCategoryMessage('stones'));
    return;
  }
  const stoneData = STONES.find(s => s.id === stoneId);
  if (!stoneData) return;
  const placedSize = State.beadSize === MIXED_BEAD_SIZE_MODE ? State.mixedPlacingSize : parseInt(State.beadSize);
  if (!isCustomerCatalogItemAvailable(stoneData) || !isStoneSelectableForSize(stoneData, placedSize)) {
    trackAnalyticsEvent('stock_unavailable', { item_type: 'stone', item_id: stoneId, size: placedSize });
    showToast(STOCK_UNAVAILABLE_TOAST);
    renderCatalogGrid();
    return;
  }
  const stockQty = getCatalogSizeStockQty(stoneData, placedSize);
  const selectedCountForSize = getSelectedStoneCountByIdAndSize(stoneId, placedSize);
  if (stockQty !== null && selectedCountForSize >= stockQty) {
    trackAnalyticsEvent('stock_unavailable', { item_type: 'stone', item_id: stoneId, size: placedSize, stock_qty: stockQty });
    showToast('\u0E23\u0E32\u0E22\u0E01\u0E32\u0E23\u0E19\u0E35\u0E49\u0E2B\u0E21\u0E14\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E0A\u0E34\u0E49\u0E19\u0E2D\u0E37\u0E48\u0E19');
    return;
  }
  
  const physicalPlacedSize = getStonePackingLengthMm(stoneData, placedSize);
  const capacityMetrics = getCurrentBraceletCapacityMetrics();
  const { availableLengthMm: remainingMm } = getAvailableLengthForNewLoopItem(capacityMetrics);
  const placementEligibility = getCurrentPlacementEligibility(physicalPlacedSize, capacityMetrics);

  // Placement and Step 3 completion both use the shared target-plus-five physical-capacity boundary.
  if (!placementEligibility.eligible) {
    showToast(`กำไลเต็มแล้ว! เหลือพื้นที่ ${remainingMm.toFixed(1)}mm (ขนาดหินที่จะใส่: ${placedSize}mm)`);
    return;
  }
  
  captureCurrentSlotForensics('STATE_D_BEFORE_READD_MUTATION');
  State.uniqueCounter++;
  const newBead = createNewStoneSelectionItem(stoneId, placedSize, State.uniqueCounter, stoneData);
  State.newlyAddedIds = [newBead.uniqueId];
  State.activeSlotIndex = getFirstEmptyLoopSlotIndex();
  
  if (State.activeSlotIndex !== null && State.activeSlotIndex >= 0 && State.activeSlotIndex < State.selectedStones.length) {
    // Fill the first retained empty slot before extending the sequence.
    newBead.uniqueId = State.selectedStones[State.activeSlotIndex]?.uniqueId || newBead.uniqueId;
    State.selectedStones[State.activeSlotIndex] = newBead;
    State.activeSlotIndex = null; // Reset selection
    showToast(`Added ${stoneData.nameTh} in chosen position.`);
  } else {
    // Append to end
    State.selectedStones.push(newBead);
  }

  syncStoneCatalogCard(stoneId);
  slotForensics.actionSequence += SLOT_FORENSICS_ENABLED ? 1 : 0;
  captureCurrentSlotForensics('STATE_E_IMMEDIATE_AFTER_READD_MUTATION');
  markSlotForensicsAction('STATE_F_FIRST_RENDER_AFTER_READD');
  requestCompositionRender();
  saveState();
  
  recordAnalyticsDesignItem('stone', stoneId, placedSize);
}

function addSpacerToBracelet(spacerId) {
  if (!canUseCategoryForBeadSize('spacer')) {
    showToast(getUnavailableCategoryMessage('spacer'));
    return;
  }
  const spacer = getSpacerCatalogEntry(spacerId);
  if (!spacer) return;
  if (!isCustomerCatalogItemAvailable(spacer)) {
    trackAnalyticsEvent('stock_unavailable', { item_type: 'spacer', item_id: spacerId });
    showToast(STOCK_UNAVAILABLE_TOAST);
    renderCharmOptions();
    return;
  }
  const stockQty = normalizeStockQtyForCustomer(spacer.stockQty ?? spacer.stock_qty);
  if (stockQty !== null && getSelectedSpacerItems().filter((item) => item.id === spacer.id).length >= stockQty) {
    trackAnalyticsEvent('stock_unavailable', { item_type: 'spacer', item_id: spacerId, stock_qty: stockQty });
    showToast('\u0E23\u0E32\u0E22\u0E01\u0E32\u0E23\u0E19\u0E35\u0E49\u0E2B\u0E21\u0E14\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E0A\u0E34\u0E49\u0E19\u0E2D\u0E37\u0E48\u0E19');
    return;
  }

  const capacityMetrics = getCurrentBraceletCapacityMetrics();
  const { availableLengthMm: remainingMm } = getAvailableLengthForNewLoopItem(capacityMetrics);
  const packingLengthMm = spacer.packingLengthMm || spacer.effectiveLengthMm;
  const placementEligibility = getCurrentPlacementEligibility(packingLengthMm, capacityMetrics);

  if (!placementEligibility.eligible) {
    showToast(`กำไลเต็มแล้ว! เหลือพื้นที่ ${remainingMm.toFixed(1)}mm (ขนาดชิ้นที่จะใส่: ${spacer.effectiveLengthMm}mm)`);
    return;
  }

  captureCurrentSlotForensics('STATE_D_BEFORE_READD_MUTATION');
  State.uniqueCounter++;
  const newSpacer = createSpacerSelectionItem(spacer.id, State.uniqueCounter);
  if (!newSpacer) return;
  State.newlyAddedIds = [newSpacer.uniqueId];
  State.activeSlotIndex = getFirstEmptyLoopSlotIndex();

  if (State.activeSlotIndex !== null && State.activeSlotIndex >= 0 && State.activeSlotIndex < State.selectedStones.length) {
    newSpacer.uniqueId = State.selectedStones[State.activeSlotIndex]?.uniqueId || newSpacer.uniqueId;
    State.selectedStones[State.activeSlotIndex] = newSpacer;
    State.activeSlotIndex = null;
    showToast(`Added ${spacer.nameEn} in chosen position.`);
  } else {
    State.selectedStones.push(newSpacer);
  }

  syncSpacerCatalogCard(spacer.id);
  slotForensics.actionSequence += SLOT_FORENSICS_ENABLED ? 1 : 0;
  captureCurrentSlotForensics('STATE_E_IMMEDIATE_AFTER_READD_MUTATION');
  markSlotForensicsAction('STATE_F_FIRST_RENDER_AFTER_READD');
  requestCompositionRender();
  saveState();
  recordAnalyticsDesignItem('spacer', spacer.id, packingLengthMm);
}

function removeLoopItemFromBracelet(index, showToastNotification = true, event = null, expectedUniqueId = null) {
  if (event && handledDeleteEvents.has(event)) {
    recordDeleteDebug(event, { phase: 'blocked-duplicate-event', handler: 'removeLoopItemFromBracelet' });
    return;
  }
  if (event) handledDeleteEvents.add(event);
  const resolvedIndex = expectedUniqueId === null
    ? index
    : State.selectedStones.findIndex((item) => Number(item?.uniqueId) === Number(expectedUniqueId));
  if (resolvedIndex < 0 || resolvedIndex >= State.selectedStones.length) return;
  const removed = State.selectedStones[resolvedIndex];
  if (isEmptyLoopSlot(removed)) return;
  captureCurrentSlotForensics('STATE_A_BEFORE_DELETE');
  const occupiedBefore = getSelectedLoopItems().filter((item) => !isEmptyLoopSlot(item)).length;
  const emptyBefore = getSelectedLoopItems().filter((item) => isEmptyLoopSlot(item)).length;
  deleteMutationSequence += 1;
  recordDeleteDebug(event, { phase: 'mutation-before', handler: 'removeLoopItemFromBracelet', sourceIndex: index, currentArrayIndex: resolvedIndex, expectedUniqueId, occupiedBefore, emptyBefore, mutationSequence: deleteMutationSequence });
  if (isBeeHeartLoopItem(removed)) {
    State.selectedStones.splice(resolvedIndex, 1);
  } else {
    State.selectedStones[resolvedIndex] = createEmptyLoopSlot(removed?.size, removed?.uniqueId || null);
  }
  slotForensics.actionSequence += SLOT_FORENSICS_ENABLED ? 1 : 0;
  captureCurrentSlotForensics('STATE_B_IMMEDIATE_AFTER_DELETE_MUTATION');
  const occupiedAfter = getSelectedLoopItems().filter((item) => !isEmptyLoopSlot(item)).length;
  const emptyAfter = getSelectedLoopItems().filter((item) => isEmptyLoopSlot(item)).length;
  recordDeleteDebug(event, { phase: 'mutation-after', handler: 'removeLoopItemFromBracelet', sourceIndex: index, currentArrayIndex: resolvedIndex, expectedUniqueId, occupiedAfter, emptyAfter, mutationSequence: deleteMutationSequence });
  if (!isBeeHeartLoopItem(removed) && (occupiedAfter !== occupiedBefore - 1 || emptyAfter !== emptyBefore + 1)) {
    recordDeleteDebug(event, { phase: 'blocked-invariant', handler: 'removeLoopItemFromBracelet', sourceIndex: index, expectedUniqueId, occupiedBefore, occupiedAfter, emptyBefore, emptyAfter, mutationSequence: deleteMutationSequence });
    return;
  }
  State.activeSlotIndex = null;
  if (isSelectedSpacerItem(removed)) syncSpacerCatalogCard(removed.spacerId);
  else if (isSelectedCharmItem(removed)) syncCharmCatalogCard(removed.charmId);
  else syncStoneCatalogCard(removed.stoneId);
  markSlotForensicsAction('STATE_C_FIRST_RENDER_AFTER_DELETE');
  if (showToastNotification) {
    if (isSelectedSpacerItem(removed)) {
      showToast(`${CUSTOMER_COMPONENT_LABELS.spacer} removed.`);
    } else if (isSelectedCharmItem(removed)) {
      showToast(`${CUSTOMER_COMPONENT_LABELS.charm} removed.`);
    } else {
      showToast("Bead removed.");
    }
  }

  if (State.currentStep !== 3) updateEstimationText();
  requestCompositionRender();
  saveState();
  // TURN 10.2: removal is deliberately NOT tracked any more. `item_removed` had no consumer - the
  // analytics summary never read it - and the per-bead `design_summary` that the add path emits already
  // reports the final composition of the burst, so the removed bead is reflected in the next summary.
}

// Remove Stone Logic
function removeStoneFromBracelet(index) {
  removeLoopItemFromBracelet(index);
}

// TASK A (owner report 2026-10-11): on iOS Safari the removal used to run from the synthetic `click`
// of an SVG group. Safari decides tap-vs-double-tap first and keeps a sticky :hover on the tapped
// node, so the bead animated its 300 ms `all` transition (the "stretched bead") and only disappeared
// after the click and the following full ring rebuild - Android Chrome dispatches the click at once,
// which is why only iOS showed it. The interaction now:
//   * runs on the physical release (pointerup, with a click fallback only for engines without Pointer
//     Events) so there is exactly one activation per gesture and no synthetic-click delay,
//   * hides the tapped node in the same frame for immediate visual feedback while the authoritative
//     state mutation, geometry, price and Undo history stay exactly as they were,
//   * ignores a gesture that moved (scroll / pinch) so scrolling and other gestures keep working.
function hideLoopItemForImmediateFeedback(group) {
  if (!group) return;
  group.classList.add('is-removing');
  group.setAttribute('pointer-events', 'none');
}

// Timestamp of the last pointer-release driven removal: a synthetic click that follows a release
// within this window belongs to the gesture that was already handled (see bindLoopItemActivation).
const LOOP_ITEM_CLICK_SUPPRESS_MS = 500;
let lastPointerActivationAt = 0;

function bindLoopItemActivation(group, { sourceIndex, uniqueId } = {}) {
  let gestureStart = null;
  let lastActivationAt = 0;
  const activate = (event) => {
    if (!group.isConnected || group.classList.contains('is-removing')) return;
    // Some engines emit more than one release event for a single tap (pointerup plus a synthesised
    // second release, or pointerup plus the trailing click). One tap must record exactly one removal
    // and exactly one Undo step, so a repeat activation of this same node inside the burst window is
    // ignored.
    const now = Date.now();
    if (now - lastActivationAt < 600) return;
    lastActivationAt = now;
    // Record the pre-removal state explicitly. The generic settle capture depends on event order; now
    // that the mutation happens on pointerup (before the trailing click) it would miss the action, so
    // the undo entry is created here. pushUndoSnapshot's burst guard absorbs the settle push of the
    // same state, so one tap still yields exactly one Undo step.
    // Cancel any settle capture this gesture armed: the explicit entry below is the authoritative one
    // for the removal, and letting the timer push the same state again after the burst window would
    // add a no-op Undo step.
    window.clearTimeout(undoCaptureTimer);
    undoCaptureTimer = null;
    undoCaptureSnapshot = null;
    pushUndoSnapshot(captureUndoSnapshot());
    hideLoopItemForImmediateFeedback(group);
    // The hide and the authoritative reconcile share one task on purpose: the node is already hidden
    // when the ring is rebuilt, so the browser paints the bead gone in the same frame as the rerender
    // (deferring the mutation to a later frame was measured to double-apply the removal in WebKit).
    removeLoopItemFromBracelet(sourceIndex, true, event, uniqueId ?? null);
  };
  // A touch tap produces ONE pointer release followed by a synthetic click a few milliseconds later.
  // While the ring rebuild is deferred to the next frame the tapped node is still in the DOM, so that
  // trailing click can be re-targeted to a NEIGHBOURING bead node and remove a second bead. Only the
  // trailing click is suppressed (deliberate taps arrive as pointer releases, and keyboard/legacy
  // clicks carry no preceding release), so fast intentional taps still remove one bead each.
  const activateByClick = (event) => {
    if (Date.now() - lastPointerActivationAt < LOOP_ITEM_CLICK_SUPPRESS_MS) return;
    activate(event);
  };
  const movedTooFar = (event) => {
    if (!gestureStart) return false;
    const point = event.changedTouches?.[0] || event;
    const dx = Number(point.clientX) - gestureStart.x;
    const dy = Number(point.clientY) - gestureStart.y;
    return Number.isFinite(dx) && Number.isFinite(dy) && Math.hypot(dx, dy) > 12;
  };
  group.addEventListener('pointerdown', (event) => {
    gestureStart = { x: event.clientX, y: event.clientY };
  });
  group.addEventListener('pointercancel', () => { gestureStart = null; });
  group.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) { gestureStart = null; return; }
    const moved = movedTooFar(event);
    gestureStart = null;
    if (moved) return;
    lastPointerActivationAt = Date.now();
    activate(event);
  });
  // Mouse/keyboard path, and the only activation source on engines that dispatch a click without a
  // matching pointerup.
  group.addEventListener('click', (event) => activateByClick(event));
}

function createBraceletConfig(source = State) {
  const wristSize = Number(source.wristSize);
  const beadSize = String(source.beadSize);
  return {
    wristSizeCm: wristSize,
    toleranceCm: TOLERANCE_CM,
    braceletLengthMm: (wristSize + TOLERANCE_CM) * 10,
    beadSizeMode: beadSize,
    placingSizeMm: beadSize === 'mixed' ? Number(source.mixedPlacingSize) : parseInt(beadSize),
    activeSlotIndex: source.activeSlotIndex ?? null,
    newlyAddedIds: source.newlyAddedIds || [],
    svg: {
      centerX: 125,
      centerY: 125,
      radiusPx: 82
    }
  };
}

function createBraceletComponentList(source = State) {
  const sequentialVariantOccurrences = new Map();
  const loopComponents = source.selectedStones
    .map((item, index) => {
      if (isEmptyLoopSlot(item)) {
        return {
          id: item.uniqueId || `empty-${index}`,
          type: 'empty',
          layoutRole: 'loop',
          sourceIndex: index,
          sizeMm: getLoopItemRenderSizeMm(item),
          uniqueId: item.uniqueId || `empty-${index}`
        };
      }

      if (isSelectedSpacerItem(item)) {
        const spacer = getSpacerCatalogEntry(item.spacerId);
        if (!spacer) return null;

        return {
          id: item.uniqueId,
          type: 'spacer',
          layoutRole: 'loop',
          sourceIndex: index,
          spacerId: spacer.id,
          spacerShape: spacer.type,
          nameTh: spacer.nameTh,
          nameEn: spacer.nameEn,
          image: spacer.image,
          color: spacer.color,
          displaySizeMm: spacer.displaySizeMm,
          effectiveLengthMm: spacer.effectiveLengthMm,
          packingLengthMm: spacer.packingLengthMm,
          renderSizeMm: spacer.renderSizeMm || spacer.displaySizeMm,
          renderWidthMm: spacer.renderWidthMm || null,
          renderHeightMm: spacer.renderHeightMm || null,
          attachmentLoopMm: spacer.attachmentLoopMm || null,
          presentation: spacer.presentation || 'inline',
          thicknessMm: spacer.thicknessMm || null,
          visualBounds: Array.isArray(spacer.visualBounds) ? spacer.visualBounds.map((bounds) => ({ ...bounds })) : [],
          price: Number(spacer.price || 0),
          sizeMm: spacer.packingLengthMm || spacer.effectiveLengthMm,
          uniqueId: item.uniqueId
        };
      }

      if (isSelectedCharmItem(item)) {
        const charm = getCharmCatalogEntry(item.charmId);
        if (!charm || !isSlotPlaceableCharmType(charm.type)) return null;

        const renderTuning = resolveCharmRenderTuning(charm);
        const isThreadedPendant = isApprovedThreadedPendantId(charm.id);
        const threadingOccupancyMm = isThreadedPendant
          ? getCharmThreadingOccupancyMm(charm)
          : getCharmFootprintMm(charm);
        return {
          id: item.uniqueId,
          type: 'charm',
          layoutRole: 'loop',
          placementMode: 'sequence',
          track: 'main_loop',
          sourceIndex: index,
          sourceId: charm.id,
          charmId: charm.id,
          charmType: charm.type || null,
          selectionIndex: index,
          charmInstanceKey: `loop_${charm.id}_${item.uniqueId}`,
          image: charm.image,
          sizeCm: charm.sizeCm,
          footprintMm: getCharmFootprintMm(charm),
          threadingOccupancyMm,
          loopWidthMm: Number(charm.loopWidthMm || charm.business?.loopWidthMm || 0),
          loopHeightMm: Number(charm.loopHeightMm || charm.business?.loopHeightMm || 0),
          pendantBodyWidthMm: Number(charm.pendantBodyWidthMm || charm.business?.pendantBodyWidthMm || getCharmFootprintMm(charm)),
          pendantBodyHeightMm: Number(charm.pendantBodyHeightMm || charm.business?.pendantBodyHeightMm || (Number(charm.sizeCm) * 10)),
          attachmentAnchor: charm.attachmentAnchor || 'top-center',
          attachmentAnchorFromTopRatio: Number(charm.attachmentAnchorFromTopRatio || charm.business?.attachmentAnchorFromTopRatio || 0),
          threadingAxis: charm.threadingAxis || 'tangent',
          sizeMm: threadingOccupancyMm,
          renderSizeMm: isThreadedPendant ? threadingOccupancyMm : 18,
          renderWidthMm: isThreadedPendant ? null : 12.5,
          renderHeightMm: isThreadedPendant ? null : 18,
          ...renderTuning,
          visualScale: 1.3225,
          outwardOffsetMm: 7.2,
          uniqueId: item.uniqueId
        };
      }

      const stoneData = STONES.find((stone) => stone.id === item.stoneId);
      const irregularVariantIndex = isIrregularStoneCatalogItem(stoneData)
        ? normalizeVisualVariantIndex(item.visualVariantIndex) ?? 0
        : null;
      const sequentialOccurrenceIndex = sequentialVariantOccurrences.get(item.stoneId) || 0;
      const sequentialVisualImage = getSequentialStoneVisualImage(item.stoneId, sequentialOccurrenceIndex);
      const sequentialVisualImages = getSequentialStoneVisualImages(item.stoneId);
      if (sequentialVisualImage) {
        sequentialVariantOccurrences.set(item.stoneId, sequentialOccurrenceIndex + 1);
      }
      const visualVariantIndex = irregularVariantIndex
        ?? (sequentialVisualImage ? sequentialOccurrenceIndex % sequentialVisualImages.length : null);
      // Use the selected per-bead visual variant when available; otherwise
      // fall back to the exact catalog product image so every real stone has
      // its own photographic texture in the 3D preview.
      const visualImage = sequentialVisualImage
        || (visualVariantIndex !== null
          ? (Array.isArray(stoneData?.visualVariants) ? stoneData.visualVariants[visualVariantIndex] || '' : '')
          : '')
        || stoneData?.image
        || '';
      const packingSizeMm = getStonePackingLengthMm(stoneData, item.size);
      const renderSizeMm = getStoneRenderSizeMm(stoneData, item.size);
      const sizeMetadata = getStoneSizeMetadata(stoneData, item.size);
      return {
        id: item.uniqueId,
        type: 'stone',
        layoutRole: 'loop',
        sourceIndex: index,
        stoneId: item.stoneId,
        sizeMm: packingSizeMm,
        packingLengthMm: packingSizeMm,
        selectionGroupMm: sizeMetadata.selectionGroupMm,
        nominalProductSizeMm: sizeMetadata.nominalProductSizeMm,
        braceletPackingMm: sizeMetadata.braceletPackingMm,
        renderSizeMm,
        renderShape: stoneData?.renderShape || 'round',
        color: stoneData?.color || '',
        visualVariantIndex,
        visualVariants: Array.isArray(stoneData?.visualVariants) ? [...stoneData.visualVariants] : [],
        visualBounds: Array.isArray(stoneData?.visualBounds) ? stoneData.visualBounds.map((bounds) => ({ ...bounds })) : [],
        visualImage,
        uniqueId: item.uniqueId
      };
    })
    .filter(Boolean);

  const selectedCharms = getSelectedAnchoredCharmCatalogEntries(source.selectedCharmIds);
  if (selectedCharms.length === 0) {
    return loopComponents;
  }

  const charmComponents = selectedCharms.map((charm) => {
    const renderTuning = resolveCharmRenderTuning(charm);
    const footprintMm = getCharmFootprintMm(charm);
    const isThreadedPendant = isApprovedThreadedPendantId(charm.id);
    const threadingOccupancyMm = isThreadedPendant
      ? getCharmThreadingOccupancyMm(charm)
      : footprintMm;
    return {
      id: `charm-${charm.id}-${charm.selectionIndex}`,
      type: 'charm',
      layoutRole: 'loop',
      placementMode: 'sequence',
      track: 'main_loop',
      sourceId: charm.id,
      charmId: charm.id,
      charmType: charm.type || null,
      selectionIndex: charm.selectionIndex,
      charmInstanceKey: charm.charmInstanceKey,
      image: charm.image,
      sizeCm: charm.sizeCm,
      footprintMm,
      threadingOccupancyMm,
      loopWidthMm: Number(charm.loopWidthMm || charm.business?.loopWidthMm || 0),
      loopHeightMm: Number(charm.loopHeightMm || charm.business?.loopHeightMm || 0),
      pendantBodyWidthMm: Number(charm.pendantBodyWidthMm || charm.business?.pendantBodyWidthMm || footprintMm),
      pendantBodyHeightMm: Number(charm.pendantBodyHeightMm || charm.business?.pendantBodyHeightMm || (Number(charm.sizeCm) * 10)),
      attachmentAnchor: charm.attachmentAnchor || 'top-center',
      attachmentAnchorFromTopRatio: Number(charm.attachmentAnchorFromTopRatio || charm.business?.attachmentAnchorFromTopRatio || 0),
      threadingAxis: charm.threadingAxis || 'tangent',
      sizeMm: threadingOccupancyMm,
      occupiesBraceletPath: true,
      anchorUniqueId: charm.anchorUniqueId,
      ...renderTuning,
      uniqueId: `charm-${charm.id}-${charm.selectionIndex}`
    };
  });

  const legacyCharmComponents = charmComponents.filter((component) => !isApprovedThreadedPendant(component));
  const threadedPendantComponents = charmComponents.filter(isApprovedThreadedPendant);
  const sequencedComponents = [...loopComponents];
  threadedPendantComponents.forEach((component) => {
    const anchorIndex = sequencedComponents.findIndex((candidate) => (
      component.anchorUniqueId != null
      && String(candidate.uniqueId) === String(component.anchorUniqueId)
    ));
    let insertionIndex = anchorIndex >= 0
      ? anchorIndex + 1
      : sequencedComponents.findIndex((candidate) => candidate.type === 'empty');
    if (insertionIndex < 0) insertionIndex = sequencedComponents.length;
    while (insertionIndex < sequencedComponents.length && isApprovedThreadedPendant(sequencedComponents[insertionIndex])) {
      insertionIndex += 1;
    }
    sequencedComponents.splice(insertionIndex, 0, component);
  });

  if (legacyCharmComponents.length === 1) {
    return [legacyCharmComponents[0], ...sequencedComponents];
  }

  return [
    ...legacyCharmComponents,
    ...sequencedComponents
  ];
}

function createResolvedBraceletLayout(braceletConfig, braceletComponentList, { includeEditorPlaceholders = true } = {}) {
  const capacityMetrics = createBraceletCapacityMetrics(braceletConfig, braceletComponentList);
  const loopComponents = capacityMetrics.loopComponents;
  const completionEligibility = getBraceletCompletionEligibility({
    mode: braceletConfig.beadSizeMode === 'mixed' ? 'mixed' : 'fixed',
    usedLengthMm: capacityMetrics.totalUsedLengthMm,
    targetLengthMm: capacityMetrics.braceletLengthMm,
    fixedComponentLengthMm: braceletConfig.beadSizeMode === 'mixed' ? 0 : braceletConfig.placingSizeMm,
    supportedComponentLengthsMm: [4, 6, 10]
  });
  const placedCount = loopComponents.filter((component) => component.type !== 'empty').length;
  const sumPlacedDiameter = capacityMetrics.totalUsedLengthMm;
  const spaceLeft = capacityMetrics.remainingLengthMm;
  const emptySlotCount = loopComponents.filter((component) => component.type === 'empty').length;
  // Physical completion deliberately excludes retained empty slots, but their
  // visual footprint remains part of the wrist-derived design loop. Derive
  // trailing capacity from that visual loop so deleting from a partial design
  // cannot collapse the remaining components into a smaller ring.
  const visualUsedLengthMm = loopComponents.reduce((sum, component) => sum + Number(component.sizeMm || 0), 0);
  const visualSpaceLeftMm = Math.max(0, braceletConfig.braceletLengthMm - visualUsedLengthMm);
  const trailingPlaceholderCount = completionEligibility.complete
    ? 0
    : Math.max(0, Math.floor(visualSpaceLeftMm / braceletConfig.placingSizeMm));
  const numPlaceholders = emptySlotCount + trailingPlaceholderCount;

  const loopItems = [
    ...loopComponents.map((component) => component.type === 'empty'
      ? {
        kind: 'placeholder',
        sourceIndex: component.sourceIndex,
        sizeMm: component.sizeMm,
        isRetainedSlot: true
      }
      : {
        kind: 'component',
        component,
        sizeMm: component.sizeMm
      }),
    ...Array.from({ length: trailingPlaceholderCount }, (_, index) => ({
      kind: 'placeholder',
      placeholderIndex: index,
      sizeMm: braceletConfig.placingSizeMm,
      isTrailingCapacityPlaceholder: true
    }))
  ];

  const totalVirtualDiameter = loopItems.reduce((sum, item) => sum + item.sizeMm, 0);
  const loopCircumferenceMm = totalVirtualDiameter > 0 ? totalVirtualDiameter : braceletConfig.braceletLengthMm;
  const scaleMmToPx = (2 * Math.PI * braceletConfig.svg.radiusPx) / loopCircumferenceMm;
  const isPlaceholderActiveAddTarget = (item) => {
    if (item.kind !== 'placeholder') return false;
    if (item.isRetainedSlot) {
      return getNextComponentPlacementEligibility({
        mode: braceletConfig.beadSizeMode === 'mixed' ? 'mixed' : 'fixed',
        usedLengthMm: capacityMetrics.totalUsedLengthMm,
        targetLengthMm: capacityMetrics.braceletLengthMm,
        componentLengthMm: item.sizeMm
      }).eligible;
    }
    return completionEligibility.status === 'UNDER_TARGET_MINUS_5' && completionEligibility.hasPlaceableStone;
  };
  const buildResolvedNode = (item, index, itemAngleWidth, centerAngle, isFirstPlaceholder = false) => {
    const centerX = braceletConfig.svg.centerX + braceletConfig.svg.radiusPx * Math.cos(centerAngle);
    const centerY = braceletConfig.svg.centerY + braceletConfig.svg.radiusPx * Math.sin(centerAngle);
    const visualSizeMm = item.kind === 'component' && Number.isFinite(Number(item.component?.renderSizeMm))
      ? Number(item.component.renderSizeMm)
      : item.sizeMm;
    const radiusPx = (visualSizeMm / 2) * scaleMmToPx;
    const resolvedNode = {
      index,
      kind: item.kind,
      sizeMm: item.sizeMm,
      placeholderSubtype: item.isRetainedSlot
        ? 'RETAINED_EMPTY'
        : item.isTrailingCapacityPlaceholder
          ? 'TRAILING_PLACEHOLDER'
          : null,
      itemAngleWidth,
      centerAngle,
      centerX,
      centerY,
      radiusPx,
      isPlaced: item.kind === 'component',
      isFirstPlaceholder
    };

    const sourceIndex = item.kind === 'component'
      ? item.component.sourceIndex
      : item.sourceIndex;
    if (Number.isInteger(sourceIndex)) {
      resolvedNode.sourceIndex = sourceIndex;
      resolvedNode.isActiveSlot = sourceIndex === braceletConfig.activeSlotIndex;
    }

    if (item.kind === 'component') {
      resolvedNode.component = item.component;
      resolvedNode.uniqueClipId = `clip-${item.component.uniqueId}`;
      resolvedNode.isNewlyAdded = braceletConfig.newlyAddedIds.includes(item.component.uniqueId);
    }

    return resolvedNode;
  };

  const charmComponents = loopComponents.filter((component) => (
    component.type === 'charm'
    && isAnchoredCharmType(component.charmType)
    && !isApprovedThreadedPendant(component)
  ));
  if (charmComponents.length === 2) {
    const [topCharm, bottomCharm] = charmComponents;
    const fillerItems = [
      ...loopComponents
        .filter((component) => component.type !== 'charm' || isSlotPlaceableCharmType(component.charmType))
        .map((component) => component.type === 'empty'
          ? {
            kind: 'placeholder',
            sourceIndex: component.sourceIndex,
            sizeMm: component.sizeMm,
            isRetainedSlot: true
          }
          : {
            kind: 'component',
            component,
            sizeMm: component.sizeMm
          }),
      ...Array.from({ length: trailingPlaceholderCount }, (_, index) => ({
        kind: 'placeholder',
        placeholderIndex: index,
        sizeMm: braceletConfig.placingSizeMm,
        isTrailingCapacityPlaceholder: true
      }))
    ];
    const fillerTotalSizeMm = fillerItems.reduce((sum, item) => sum + item.sizeMm, 0);
    const targetFirstArcSizeMm = fillerTotalSizeMm / 2;
    let splitIndex = 0;
    let bestSplitDelta = Infinity;
    let accumulatedFillerSizeMm = 0;

    for (let index = 0; index <= fillerItems.length; index += 1) {
      const delta = Math.abs(accumulatedFillerSizeMm - targetFirstArcSizeMm);
      if (delta < bestSplitDelta) {
        bestSplitDelta = delta;
        splitIndex = index;
      }

      if (index < fillerItems.length) {
        accumulatedFillerSizeMm += fillerItems[index].sizeMm;
      }
    }

    const firstArcItems = fillerItems.slice(0, splitIndex);
    const secondArcItems = fillerItems.slice(splitIndex);
    const topCharmAngleWidth = (topCharm.sizeMm / loopCircumferenceMm) * 2 * Math.PI;
    const bottomCharmAngleWidth = (bottomCharm.sizeMm / loopCircumferenceMm) * 2 * Math.PI;
    const availableArcAngle = Math.max(0, Math.PI - (topCharmAngleWidth / 2) - (bottomCharmAngleWidth / 2));
    const firstArcTotalSizeMm = firstArcItems.reduce((sum, item) => sum + item.sizeMm, 0);
    const secondArcTotalSizeMm = secondArcItems.reduce((sum, item) => sum + item.sizeMm, 0);
    const firstArcAnglePerMm = firstArcTotalSizeMm > 0 ? availableArcAngle / firstArcTotalSizeMm : 0;
    const secondArcAnglePerMm = secondArcTotalSizeMm > 0 ? availableArcAngle / secondArcTotalSizeMm : 0;
    const nodes = [];
    let nodeIndex = 0;
    let firstPlaceholderAssigned = false;
    const pushArcItems = (items, startAngle, anglePerMm) => {
      let currentAngle = startAngle;
      items.forEach((item) => {
        const itemAngleWidth = item.sizeMm * anglePerMm;
        const centerAngle = currentAngle + (itemAngleWidth / 2);
        const isFirstPlaceholder = isPlaceholderActiveAddTarget(item) && !firstPlaceholderAssigned;
        if (isFirstPlaceholder) {
          firstPlaceholderAssigned = true;
        }
        nodes.push(buildResolvedNode(item, nodeIndex, itemAngleWidth, centerAngle, isFirstPlaceholder));
        nodeIndex += 1;
        currentAngle += itemAngleWidth;
      });
    };

    nodes.push(buildResolvedNode({
      kind: 'component',
      component: topCharm,
      sizeMm: topCharm.sizeMm
    }, nodeIndex, topCharmAngleWidth, -Math.PI / 2));
    nodeIndex += 1;
    pushArcItems(firstArcItems, -Math.PI / 2 + (topCharmAngleWidth / 2), firstArcAnglePerMm);
    nodes.push(buildResolvedNode({
      kind: 'component',
      component: bottomCharm,
      sizeMm: bottomCharm.sizeMm
    }, nodeIndex, bottomCharmAngleWidth, Math.PI / 2));
    nodeIndex += 1;
    pushArcItems(secondArcItems, Math.PI / 2 + (bottomCharmAngleWidth / 2), secondArcAnglePerMm);

    return {
      braceletConfig,
      braceletComponentList,
      summary: {
        placedCount,
        braceletLengthMm: capacityMetrics.braceletLengthMm,
        charmFootprintMm: capacityMetrics.charmFootprintMm,
        stoneLengthMm: capacityMetrics.stoneLengthMm,
        totalUsedLengthMm: capacityMetrics.totalUsedLengthMm,
        differenceMm: capacityMetrics.differenceMm,
        fitStatus: capacityMetrics.fitStatus,
        isWithinTolerance: capacityMetrics.isWithinTolerance,
        usableBeadLengthMm: capacityMetrics.usableBeadLengthMm,
        uniformCapacity: capacityMetrics.uniformCapacity,
        completionEligibility,
        sumPlacedDiameter,
        spaceLeft,
        numPlaceholders,
        totalItems: loopItems.length,
        totalVirtualDiameter,
        loopCircumferenceMm,
        scaleMmToPx
      },
      nodes
    };
  }

  let accumulatedAngle = -Math.PI / 2;
  if (
    loopItems.length > 0 &&
    loopItems[0].kind === 'component' &&
    loopItems[0].component.type === 'charm' &&
    isAnchoredCharmType(loopItems[0].component.charmType)
  ) {
    const firstItemAngleWidth = (loopItems[0].sizeMm / loopCircumferenceMm) * 2 * Math.PI;
    accumulatedAngle -= firstItemAngleWidth / 2;
  }
  let firstPlaceholderAssigned = false;
  const nodes = loopItems.map((item, index) => {
    const itemAngleWidth = (item.sizeMm / loopCircumferenceMm) * 2 * Math.PI;
    const centerAngle = accumulatedAngle + itemAngleWidth / 2;
    const isFirstPlaceholder = isPlaceholderActiveAddTarget(item) && !firstPlaceholderAssigned;
    if (isFirstPlaceholder) firstPlaceholderAssigned = true;
    const resolvedNode = buildResolvedNode(item, index, itemAngleWidth, centerAngle, isFirstPlaceholder);
    accumulatedAngle += itemAngleWidth;
    return resolvedNode;
  });

  return {
    braceletConfig,
    braceletComponentList,
    summary: {
      placedCount,
      braceletLengthMm: capacityMetrics.braceletLengthMm,
      charmFootprintMm: capacityMetrics.charmFootprintMm,
      stoneLengthMm: capacityMetrics.stoneLengthMm,
      totalUsedLengthMm: capacityMetrics.totalUsedLengthMm,
      differenceMm: capacityMetrics.differenceMm,
      fitStatus: capacityMetrics.fitStatus,
      isWithinTolerance: capacityMetrics.isWithinTolerance,
      usableBeadLengthMm: capacityMetrics.usableBeadLengthMm,
      uniformCapacity: capacityMetrics.uniformCapacity,
      completionEligibility,
      sumPlacedDiameter,
      spaceLeft,
      numPlaceholders,
      totalItems: loopItems.length,
      totalVirtualDiameter,
      loopCircumferenceMm,
      scaleMmToPx
    },
    nodes
  };
}

function invalidateBraceletLayoutCache() {
  braceletLayoutCache = null;
}

function createCurrentBraceletResolvedLayout() {
  if (braceletLayoutCache) return braceletLayoutCache;
  const braceletConfig = createBraceletConfig();
  const braceletComponentList = createBraceletComponentList();
  braceletLayoutCache = createResolvedBraceletLayout(braceletConfig, braceletComponentList);
  return braceletLayoutCache;
}

function createLumiPreviewSelection(recommendation, context = {}) {
  const selected = recommendation?.selected;
  if (!selected || !Array.isArray(selected.sequence)) throw new Error('LUMI_PREVIEW_INVALID_RECOMMENDATION');
  const selectedStones = selected.sequence.map((component, index) => {
    const uniqueId = `lumi-preview-${index + 1}`;
    if (component.componentType === 'spacer') return createSpacerSelectionItem(component.materialId, uniqueId);
    if (component.componentType === 'loop_charm' || component.componentType === 'charm') return createCharmSelectionItem(component.materialId, uniqueId);
    return createStoneSelectionItem(component.materialId, component.sizeMm, uniqueId);
  }).filter(Boolean);
  // Keep slot-placeable talismans in the loop so the normal Step 3 component
  // builder creates a resolved render node; preserve true anchors separately.
  const selectedCharmIds = [];
  (selected.anchoredCharms || []).forEach((component) => {
    const charm = getCharmCatalogEntry(component.materialId);
    if (charm && isSlotPlaceableCharmType(charm.type)) {
      const alreadyInLoop = selectedStones.some((item) => item.charmId === charm.id);
      if (!alreadyInLoop) selectedStones.push(createCharmSelectionItem(charm.id, `lumi-preview-loop-${charm.id}`));
      return;
    }
    if (component.materialId) selectedCharmIds.push(component.materialId);
  });
  return {
    wristSize: Number(selected.wristSizeCm || context.wristSizeCm),
    beadSize: String(selected.beadMode || context.beadMode),
    mixedPlacingSize: Number(context.mixedPlacingSize || selected.selectedSizes?.primary?.selectedSizeMm || 6),
    activeSlotIndex: null,
    newlyAddedIds: [],
    selectedStones,
    selectedCharmIds
  };
}

function createLumiPreviewResolvedLayout(recommendation, context = {}) {
  const previewState = createLumiPreviewSelection(recommendation, context);
  return createResolvedBraceletLayout(createBraceletConfig(previewState), createBraceletComponentList(previewState), { includeEditorPlaceholders: false });
}

function validateLumiPresentationCompleteness(recommendation, resolvedLayout) {
  const nodes = Array.isArray(resolvedLayout?.nodes) ? resolvedLayout.nodes : [];
  const emptySlots = nodes.filter((node) => !node.isPlaced).length;
  const expectedRingComponents = Array.isArray(recommendation?.selected?.sequence) ? recommendation.selected.sequence.length : 0;
  const populatedRingComponents = nodes.filter((node) => node.isPlaced && !(node.component?.type === 'charm' && isAnchoredCharmType(node.component?.charmType))).length;
  return {
    ringPositionCount: nodes.length,
    populatedRingComponentCount: populatedRingComponents,
    emptyRingPositionCount: emptySlots,
    placeholderNodeCount: emptySlots,
    addMarkerCount: 0,
    valid: emptySlots === 0
  };
}

function renderLumiRecommendationPreview({ container, recommendation, context = {} }) {
  if (!container) throw new Error('LUMI_PREVIEW_CONTAINER_REQUIRED');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 250 250');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Lucky bracelet recommendation preview');
  svg.classList.add('lumi-preview-svg');
  container.replaceChildren(svg);
  const resolvedLayout = createLumiPreviewResolvedLayout(recommendation, context);
  const presentation = validateLumiPresentationCompleteness(recommendation, resolvedLayout);
  // Owner policy 2026-10-11: the recommendation has already passed the authoritative Step-3 import
  // validation, so one ring position this preview cannot fill must not replace a valid design with
  // the "Lucky could not complete" screen - that is what happened whenever the active-but-zero-stock
  // catalog changed the material mix. The gap stays observable through the diagnostics written below
  // (and through the console warning) instead of being fatal.
  if (!presentation.valid) {
    console.warn('LUMI_PREVIEW_INCOMPLETE_PRESENTATION', {
      emptyRingPositionCount: presentation.emptyRingPositionCount,
      ringPositionCount: presentation.ringPositionCount
    });
  }
  renderBraceletCanvas(resolvedLayout, { svg, interactive: false, includeDebug: false, showEditorPlaceholders: false });
  container.dataset.lumiRendererAuthority = 'renderBraceletCanvas';
  container.dataset.lumiEmptySlotCount = String(presentation.emptyRingPositionCount);
  container.dataset.lumiPlaceholderNodeCount = String(presentation.placeholderNodeCount);
  container.dataset.lumiAddMarkerCount = String(presentation.addMarkerCount);
  return resolvedLayout;
}

window.renderLumiRecommendationPreview = renderLumiRecommendationPreview;
function getPlacedResolvedLayoutNodes(resolvedLayout, allowedComponentTypes = null) {
  return resolvedLayout.nodes.filter((node) => {
    if (!node.isPlaced) return false;
    if (!allowedComponentTypes) return true;
    return allowedComponentTypes.includes(node.component?.type);
  });
}

function projectResolvedLayoutToCircle(resolvedLayout, surfaceConfig) {
  const placedNodes = getPlacedResolvedLayoutNodes(resolvedLayout, surfaceConfig.componentTypes || ['stone', 'spacer']);
  const baseRadiusPx = resolvedLayout.braceletConfig.svg.radiusPx;
  const radiusScale = baseRadiusPx > 0 ? surfaceConfig.radiusPx / baseRadiusPx : 1;

  return placedNodes.map((node) => ({
    ...node,
    renderCenterX: surfaceConfig.centerX + surfaceConfig.radiusPx * Math.cos(node.centerAngle),
    renderCenterY: surfaceConfig.centerY + surfaceConfig.radiusPx * Math.sin(node.centerAngle),
    renderRadiusPx: node.radiusPx * radiusScale,
    renderScalePxPerMm: resolvedLayout.summary.scaleMmToPx * radiusScale,
    renderRotationRad: getResolvedNodeRotationRad(node)
  }));
}

function projectResolvedLayoutToLinearMap(resolvedLayout, surfaceConfig) {
  const placedNodes = getPlacedResolvedLayoutNodes(resolvedLayout, surfaceConfig.componentTypes || ['stone', 'spacer']);
  const totalBeadSizeMm = placedNodes.reduce((sum, node) => sum + node.sizeMm, 0);
  const widthScale = totalBeadSizeMm > 0 ? (surfaceConfig.availableWidth / totalBeadSizeMm) : 5;
  const linearScale = Math.min(widthScale, surfaceConfig.maxRadiusPx * 2 / surfaceConfig.referenceSizeMm);

  let accumulatedX = surfaceConfig.centerX - (totalBeadSizeMm * linearScale) / 2;
  return placedNodes.map((node) => {
    const renderRadiusPx = (node.sizeMm / 2) * linearScale;
    const renderCenterX = accumulatedX + renderRadiusPx;
    accumulatedX += node.sizeMm * linearScale;

    return {
      ...node,
      renderCenterX,
      renderCenterY: surfaceConfig.centerY,
      renderRadiusPx,
      renderScalePxPerMm: linearScale
    };
  });
}

function appendCircularSvgClipPath(defs, clipId, centerX, centerY, radiusPx) {
  const clip = document.createElementNS("http://www.w3.org/2000/svg", "clipPath");
  clip.setAttribute("id", clipId);
  const clipCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  clipCircle.setAttribute("cx", centerX);
  clipCircle.setAttribute("cy", centerY);
  clipCircle.setAttribute("r", radiusPx);
  clip.appendChild(clipCircle);
  defs.appendChild(clip);
}

function appendStoneCircularClipPath(defs, clipId, centerX, centerY, radiusPx) {
  appendCircularSvgClipPath(defs, clipId, centerX, centerY, radiusPx);
}

function appendSpacerBallClipPath(defs, clipId, centerX, centerY, radiusPx) {
  appendCircularSvgClipPath(defs, clipId, centerX, centerY, radiusPx);
}

function appendStoneBase(group, centerX, centerY, radiusPx, fill) {
  const baseCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  baseCircle.setAttribute("cx", centerX);
  baseCircle.setAttribute("cy", centerY);
  baseCircle.setAttribute("r", radiusPx);
  baseCircle.setAttribute("fill", fill);
  group.appendChild(baseCircle);
}

function appendSpacerBallBase(group, centerX, centerY, radiusPx, color) {
  appendStoneBase(group, centerX, centerY, radiusPx, color === 'white' ? '#F5F3EE' : '#E8DCC7');
}

function createComponentSvgImage(imageUrl) {
  const image = document.createElementNS("http://www.w3.org/2000/svg", "image");
  image.setAttributeNS("http://www.w3.org/1999/xlink", "href", imageUrl);
  return image;
}

function getBraceletCanvasRenderSignature(resolvedLayout) {
  const nodes = resolvedLayout?.nodes || [];
  return JSON.stringify(nodes.map((node) => ({
    index: node.index,
    sourceIndex: node.sourceIndex,
    centerX: node.centerX,
    centerY: node.centerY,
    centerAngle: node.centerAngle,
    radiusPx: node.radiusPx,
    isPlaced: node.isPlaced,
    isActiveSlot: node.isActiveSlot,
    isNewlyAdded: node.isNewlyAdded,
    placeholderSubtype: node.placeholderSubtype,
    component: node.component || null,
    imageBounds: node.component?.image
      ? charmVisibleBoundsCache.get(withCatalogImageVersion(node.component.image, node.component)) || null
      : null
  })));
}

// Core Loop Rendering (Dynamic SVG circular path)
function renderBraceletCanvasFull(resolvedLayout = createCurrentBraceletResolvedLayout(), { svg = DOM.braceletSvg, interactive = true, includeDebug = true, showEditorPlaceholders = interactive, staging = false } = {}) {
  if (!svg) return null;
  const renderSignature = getBraceletCanvasRenderSignature(resolvedLayout);
  if (svg.__luckyRenderSignature === renderSignature && svg.dataset.luckyRendererInteractive === String(interactive)) {
    if (includeDebug) renderSlotDebugTrace(resolvedLayout);
    return resolvedLayout;
  }
  // A reconciliation staging surface must be side-effect free. In particular, it must not
  // stop a live variant preview merely because it is building a desired SVG tree.
  if (!staging) braceletVariantPreviewControllers.splice(0).forEach((controller) => controller.stop());
  if (SLOT_FORENSICS_ENABLED && includeDebug) slotForensics.renderSequence += 1;
  // Clear SVG first, keeping defs
  let defs = svg.querySelector('defs');
  if (defs) {
    const oldClips = defs.querySelectorAll('clipPath');
    oldClips.forEach(clip => clip.remove());
  } else {
    defs = createSvgDefs();
  }
  svg.innerHTML = '';
  svg.appendChild(defs);
  const renderFragment = document.createDocumentFragment();

  const previewInteractionClipId = 'bracelet-preview-interaction-clip';
  const previewInteractionClip = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
  previewInteractionClip.setAttribute('id', previewInteractionClipId);
  previewInteractionClip.setAttribute('clipPathUnits', 'userSpaceOnUse');
  const previewInteractionRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  previewInteractionRect.setAttribute('x', '0');
  previewInteractionRect.setAttribute('y', '0');
  previewInteractionRect.setAttribute('width', '250');
  previewInteractionRect.setAttribute('height', '250');
  previewInteractionClip.appendChild(previewInteractionRect);
  defs.appendChild(previewInteractionClip);

  const {
    braceletConfig,
    nodes,
    summary
  } = resolvedLayout;
  const { centerX: cx, centerY: cy, radiusPx: rCanvas } = braceletConfig.svg;
  
  // Draw subtle Cream-to-White gradient placeholder rail ring
  const bgRing = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  bgRing.setAttribute("cx", cx);
  bgRing.setAttribute("cy", cy);
  bgRing.setAttribute("r", rCanvas);
  bgRing.setAttribute("fill", "none");
  bgRing.setAttribute("stroke", "url(#creamWhiteGradient)");
  bgRing.setAttribute("stroke-width", "10");
  bgRing.setAttribute("opacity", "0.6");
  bgRing.dataset.forensicsRole = 'DECORATIVE_PLACEHOLDER_RAIL';
  renderFragment.appendChild(bgRing);

  nodes.forEach((node) => {
    const bx = node.centerX;
    const by = node.centerY;
    const bRadiusPx = node.radiusPx;

    // Group element for bead visual nodes
    const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
    group.dataset.slotSourceIndex = Number.isInteger(node.sourceIndex) ? String(node.sourceIndex) : '';
    group.dataset.slotResolvedIndex = String(node.index);
    group.dataset.slotKind = node.kind === 'component' ? (node.component?.type || 'component') : 'empty';
    group.dataset.placeholderSubtype = node.placeholderSubtype || '';
    group.dataset.slotId = String(node.component?.uniqueId || node.sourceIndex || node.index);
    group.dataset.componentKey = node.isPlaced ? String(node.component?.uniqueId || '') : '';
    group.dataset.renderKind = getBraceletSvgNodeRenderKind(node);
    group.dataset.reconcileKey = getBraceletSvgNodeKey(node);

    if (node.isPlaced) {
      const component = node.component;
      group.setAttribute("class", `bead-node placed ${node.isNewlyAdded ? 'newly-added' : ''}`);

      if (component.type === 'charm' || isHangingSpacerComponent(component)) {
        const isHangingSpacer = isHangingSpacerComponent(component);
        const isThreadedPendant = isApprovedThreadedPendant(component);
        const renderComponent = getHangingSpacerPreviewComponent(component);
        const { widthPx: charmFrameWidthPx, heightPx: charmFrameHeightPx } = getCharmRenderFrameDimensions(renderComponent, summary.scaleMmToPx);
        const halfCharmWidth = charmFrameWidthPx / 2;
        const halfCharmHeight = charmFrameHeightPx / 2;
        const charmImageUrl = withCatalogImageVersion(component.image || '', component);
        const charmBounds = charmImageUrl ? charmVisibleBoundsCache.get(charmImageUrl) : null;
        const rotationRad = getResolvedNodeRotationRad(node);
        const charmPlacement = getCharmRenderPlacement(
          renderComponent,
          charmFrameWidthPx,
          charmFrameHeightPx,
          charmBounds ? { naturalWidth: charmBounds.sourceWidth, naturalHeight: charmBounds.sourceHeight } : null,
          charmBounds,
          rotationRad,
          node.centerAngle
        );
        const pendantAnchorInsetPx = isThreadedPendant && charmBounds
          ? getPendantAttachmentAnchorInsetPx({
            placementHeightPx: charmPlacement.height,
            sourceHeightPx: charmBounds.sourceHeight,
            visibleHeightPx: charmBounds.height,
            anchorFromTopRatio: component.attachmentAnchorFromTopRatio
          })
          : 0;
        const charmOutwardOffsetPx = isThreadedPendant
          ? Math.max(0, (
            charmBounds
              ? charmPlacement.height * (charmBounds.height / charmBounds.sourceHeight) / 2
              : charmPlacement.height / 2
          ) - pendantAnchorInsetPx)
          : getCharmOutwardOffsetPx(renderComponent, summary.scaleMmToPx);
        const charmCenterX = bx + (Math.cos(node.centerAngle) * charmOutwardOffsetPx);
        const charmCenterY = by + (Math.sin(node.centerAngle) * charmOutwardOffsetPx);
        if (isThreadedPendant) {
          group.dataset.slotOccupancyMm = String(node.sizeMm);
          group.dataset.slotCenterAngle = String(node.centerAngle);
          group.dataset.slotCenterX = String(node.centerX);
          group.dataset.slotCenterY = String(node.centerY);
          group.dataset.attachmentAnchor = component.attachmentAnchor || 'top-center';
          group.dataset.threadingAxis = component.threadingAxis || 'tangent';
          group.dataset.slotAttachmentAnchorFromTopRatio = String(component.attachmentAnchorFromTopRatio || 0);
          group.dataset.slotAttachmentAnchorOffsetPx = String(pendantAnchorInsetPx);
          group.dataset.slotLoopAnchorX = String(bx);
          group.dataset.slotLoopAnchorY = String(by);
        }
        const useCharmClip = !isHangingSpacer && !isThreadedPendant && component.edgeFitMode !== 'horizontal_fill';
        let clipId = '';
        if (useCharmClip) {
          clipId = `clip-${component.uniqueId}`;
          const clip = document.createElementNS("http://www.w3.org/2000/svg", "clipPath");
          clip.setAttribute("id", clipId);
          const clipRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
          clipRect.setAttribute("x", charmCenterX - halfCharmWidth);
          clipRect.setAttribute("y", charmCenterY - halfCharmHeight);
          clipRect.setAttribute("width", charmFrameWidthPx);
          clipRect.setAttribute("height", charmFrameHeightPx);
          clip.appendChild(clipRect);
          defs.appendChild(clip);
        }

        const charmImage = createComponentSvgImage(charmImageUrl);
        charmImage.setAttribute('pointer-events', 'none');
        if (useCharmClip) {
          charmImage.setAttribute("clip-path", `url(#${clipId})`);
        }
        charmImage.setAttribute("preserveAspectRatio", "none");
        const angleDeg = rotationRad * 180 / Math.PI;
        charmImage.setAttribute("x", charmCenterX - halfCharmWidth + charmPlacement.x);
        charmImage.setAttribute("y", charmCenterY - halfCharmHeight + charmPlacement.y);
        charmImage.setAttribute("width", charmPlacement.width);
        charmImage.setAttribute("height", charmPlacement.height);
        if (!charmBounds) {
          charmImage.setAttribute("preserveAspectRatio", "xMidYMid meet");
          if (charmImageUrl) {
            scheduleCharmVisibleBoundsDetection(charmImageUrl);
          }
        }
        charmImage.setAttribute("transform", `rotate(${angleDeg}, ${charmCenterX}, ${charmCenterY})`);
        group.appendChild(charmImage);
        const charmHitbox = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        charmHitbox.setAttribute('class', 'charm-preview-hitbox');
        charmHitbox.setAttribute('x', charmImage.getAttribute('x'));
        charmHitbox.setAttribute('y', charmImage.getAttribute('y'));
        charmHitbox.setAttribute('width', charmImage.getAttribute('width'));
        charmHitbox.setAttribute('height', charmImage.getAttribute('height'));
        charmHitbox.setAttribute('transform', charmImage.getAttribute('transform'));
        charmHitbox.setAttribute('clip-path', `url(#${previewInteractionClipId})`);
        charmHitbox.setAttribute('fill', 'transparent');
        charmHitbox.setAttribute('pointer-events', 'all');
        group.appendChild(charmHitbox);
        group.addEventListener('click', async () => {
          if (isHangingSpacer || isSlotPlaceableCharmType(component.charmType)) {
            removeLoopItemFromBracelet(node.sourceIndex);
          } else {
            await removeSelectedCharm(component.selectionIndex);
          }
        });
      } else if (component.type === 'spacer') {
        const spacerSizePx = getSpacerRenderFrameSizePx(component, summary.scaleMmToPx);
        const halfSpacer = spacerSizePx / 2;
        const spacerImageUrl = withCatalogImageVersion(component.image || '', component);
        const angleDeg = getResolvedNodeRotationRad(node) * 180 / Math.PI;

        if (component.spacerShape === 'ball') {
          const uniqueClipId = node.uniqueClipId;
          appendSpacerBallClipPath(defs, uniqueClipId, bx, by, bRadiusPx);

          appendSpacerBallBase(group, bx, by, bRadiusPx, component.color);

          const imgGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
          imgGroup.setAttribute("clip-path", `url(#${uniqueClipId})`);
          const img = createComponentSvgImage(spacerImageUrl);
          const spacerBounds = spacerImageUrl ? charmVisibleBoundsCache.get(spacerImageUrl) : null;
          if (spacerBounds) {
            const placement = getVisibleBoundsPlacement(spacerSizePx, spacerSizePx, null, spacerBounds);
            img.setAttribute("x", bx - halfSpacer + placement.x);
            img.setAttribute("y", by - halfSpacer + placement.y);
            img.setAttribute("width", placement.width);
            img.setAttribute("height", placement.height);
            img.setAttribute("preserveAspectRatio", "none");
          } else {
            img.setAttribute("x", bx - halfSpacer);
            img.setAttribute("y", by - halfSpacer);
            img.setAttribute("width", spacerSizePx);
            img.setAttribute("height", spacerSizePx);
            img.setAttribute("preserveAspectRatio", "xMidYMid meet");
            if (spacerImageUrl) {
              scheduleCharmVisibleBoundsDetection(spacerImageUrl);
            }
          }
          img.setAttribute("transform", `rotate(${angleDeg}, ${bx}, ${by})`);
          imgGroup.appendChild(img);
          group.appendChild(imgGroup);
        } else {
          const img = createComponentSvgImage(spacerImageUrl);
          const spacerBounds = Array.isArray(component.visualBounds) && component.visualBounds.length > 0
            ? component.visualBounds[0]
            : (spacerImageUrl ? charmVisibleBoundsCache.get(spacerImageUrl) : null);
          if (spacerBounds) {
            const placement = getVisibleBoundsPlacement(spacerSizePx, spacerSizePx, null, spacerBounds);
            img.setAttribute("x", bx - halfSpacer + placement.x);
            img.setAttribute("y", by - halfSpacer + placement.y);
            img.setAttribute("width", placement.width);
            img.setAttribute("height", placement.height);
            img.setAttribute("preserveAspectRatio", "none");
          } else {
            img.setAttribute("x", bx - halfSpacer);
            img.setAttribute("y", by - halfSpacer);
            img.setAttribute("width", spacerSizePx);
            img.setAttribute("height", spacerSizePx);
            img.setAttribute("preserveAspectRatio", "xMidYMid meet");
            if (spacerImageUrl) scheduleCharmVisibleBoundsDetection(spacerImageUrl);
          }
          img.setAttribute("transform", `rotate(${angleDeg}, ${bx}, ${by})`);
          group.appendChild(img);
        }

        if (interactive) bindLoopItemActivation(group, { sourceIndex: node.sourceIndex, uniqueId: component.uniqueId });
      } else {
        const stoneId = component.stoneId;
        const stoneData = STONES.find(s => s.id === stoneId) || STONES[0];
        const isIrregularStone = APPROVED_IRREGULAR_STONE_IDS.has(stoneId)
          || component.renderShape === 'irregular'
          || stoneData?.renderShape === 'irregular';
        const irregularVariants = Array.isArray(component.visualVariants) && component.visualVariants.length === 3
          ? component.visualVariants
          : Array.isArray(stoneData?.visualVariants) && stoneData.visualVariants.length === 3
            ? stoneData.visualVariants
            : [];
        const irregularVisualBounds = Array.isArray(component.visualBounds) && component.visualBounds.length === 3
          ? component.visualBounds
          : Array.isArray(stoneData?.visualBounds) && stoneData.visualBounds.length === 3
            ? stoneData.visualBounds
            : [];
        const selectedVariantIndex = normalizeVisualVariantIndex(component.visualVariantIndex)
          ?? (isIrregularStone && irregularVariants.length === 3 ? 0 : null);
        const imageUrls = selectedVariantIndex !== null && irregularVariants.length === 3
          ? [irregularVariants[selectedVariantIndex]]
          : [getComponentRenderImageUrl(component)];
        const uniqueClipId = node.uniqueClipId;
        const imgGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
        if (!isIrregularStone) {
          appendStoneCircularClipPath(defs, uniqueClipId, bx, by, bRadiusPx);
          appendStoneBase(group, bx, by, bRadiusPx, stoneData.color || '#E2E8F0');
          imgGroup.setAttribute("clip-path", `url(#${uniqueClipId})`);
        }
        const angleDeg = (node.centerAngle * 180 / Math.PI) + 90;
        const frameSize = bRadiusPx * 2;
        const layers = imageUrls.map((imageUrl, index) => {
          const resolvedImageUrl = isIrregularStone
            ? withCatalogImageVersion(imageUrl || '', stoneData)
            : imageUrl;
          const img = createComponentSvgImage(resolvedImageUrl);
          const variantBounds = irregularVisualBounds[selectedVariantIndex ?? index] || null;
          if (isIrregularStone && variantBounds) {
            const placement = getVisibleBoundsPlacement(frameSize, frameSize, null, variantBounds);
            img.setAttribute("x", bx - frameSize / 2 + placement.x);
            img.setAttribute("y", by - frameSize / 2 + placement.y);
            img.setAttribute("width", placement.width);
            img.setAttribute("height", placement.height);
            img.setAttribute("preserveAspectRatio", "xMidYMid meet");
          } else {
            const imgSize = isIrregularStone ? frameSize : frameSize * 1.3;
            img.setAttribute("x", bx - imgSize / 2);
            img.setAttribute("y", by - imgSize / 2);
            img.setAttribute("width", imgSize);
            img.setAttribute("height", imgSize);
            img.setAttribute("preserveAspectRatio", "xMidYMid meet");
          }
          img.setAttribute("class", isIrregularStone ? "bead-image irregular-stone-image" : "bead-image");
          img.setAttribute("pointer-events", "none");
          img.setAttribute("transform", `rotate(${angleDeg}, ${bx}, ${by})`);
          if (isIrregularStone && irregularVariants.length === 3) {
            img.style.opacity = '1';
            img.dataset.irregularVariantIndex = String(selectedVariantIndex ?? 0);
            group.dataset.visualVariantIndex = String(selectedVariantIndex ?? 0);
          }
          imgGroup.appendChild(img);
          return img;
        });
        group.appendChild(imgGroup);
        // Irregular stones (Freshwater Pearl) intentionally do not use the round
        // bead base, and their image cannot receive pointer events. Give the
        // existing component group a local transparent hit target so its normal
        // identity-safe pointer/click removal path remains reachable.
        if (isIrregularStone) {
          const hitTarget = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          hitTarget.setAttribute("class", "irregular-stone-hit-target");
          hitTarget.setAttribute("cx", bx);
          hitTarget.setAttribute("cy", by);
          hitTarget.setAttribute("r", bRadiusPx);
          hitTarget.setAttribute("fill", "transparent");
          hitTarget.setAttribute("pointer-events", "all");
          group.appendChild(hitTarget);
        }
        if (!isIrregularStone) {
          const sheenCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          sheenCircle.setAttribute("cx", bx);
          sheenCircle.setAttribute("cy", by);
          sheenCircle.setAttribute("r", bRadiusPx);
          sheenCircle.setAttribute("fill", "url(#sphericalShading)");
          sheenCircle.setAttribute("opacity", "0.38");
          sheenCircle.setAttribute("pointer-events", "none");
          group.appendChild(sheenCircle);
        }
        if (!isIrregularStone && !CLEAN_EDGE_STONE_IDS.has(stoneId)) {
          const border = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          border.setAttribute("cx", bx);
          border.setAttribute("cy", by);
          border.setAttribute("r", bRadiusPx - 0.5);
          border.setAttribute("fill", "none");
          border.setAttribute("stroke", stoneData.color);
          border.setAttribute("stroke-width", "1");
          border.setAttribute("opacity", "0.5");
          group.appendChild(border);
        }
        
        if (node.isActiveSlot) {
          const activeRing = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          activeRing.setAttribute("cx", bx);
          activeRing.setAttribute("cy", by);
          activeRing.setAttribute("r", bRadiusPx + 2.5);
          activeRing.setAttribute("fill", "none");
          activeRing.setAttribute("stroke", "var(--color-accent-velvet)");
          activeRing.setAttribute("stroke-width", "2.5");
          activeRing.setAttribute("stroke-dasharray", "3 2");
          activeRing.setAttribute("class", "active-bead-glow");
          activeRing.setAttribute("filter", "drop-shadow(0 0 4px var(--color-accent-velvet))");
          group.appendChild(activeRing);
        }
        
        const currentIdx = node.sourceIndex;
        if (interactive) bindLoopItemActivation(group, { sourceIndex: currentIdx, uniqueId: component.uniqueId });
      }
      
    } else {
      group.setAttribute("class", "bead-node placeholder");
      // It is a placeholder empty slot, rendered as a Pastel Purple dotted circle outline
      const isFirstPlaceholder = node.isFirstPlaceholder;
      
      // Dotted/dashed circle slot
      const slot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      slot.setAttribute("cx", bx);
      slot.setAttribute("cy", by);
      slot.setAttribute("r", bRadiusPx - 1);
      slot.setAttribute("fill", "none");
      // Use Velvet Red for the active target placeholder, and Pastel Purple (var(--color-lavender-dark)) for other empty slots
      slot.setAttribute("stroke", isFirstPlaceholder ? "var(--color-accent-velvet)" : "var(--color-lavender-dark)");
      slot.setAttribute("stroke-width", isFirstPlaceholder ? "2.5" : "1.5");
      slot.setAttribute("stroke-dasharray", isFirstPlaceholder ? "4 2" : "3 3");
      slot.setAttribute("class", "bead-slot-border");
      
      if (isFirstPlaceholder) {
        slot.setAttribute("filter", "drop-shadow(0 0 5px var(--color-accent-velvet))");
        // Pulse glow for target insertion slot
        group.classList.add("active");
      }
      group.appendChild(slot);
      
      // Little plus icon inside target slot
      if (isFirstPlaceholder && bRadiusPx > 8) {
        const plus1 = document.createElementNS("http://www.w3.org/2000/svg", "line");
        plus1.setAttribute("x1", bx - 4);
        plus1.setAttribute("y1", by);
        plus1.setAttribute("x2", bx + 4);
        plus1.setAttribute("y2", by);
        plus1.setAttribute("stroke", "var(--color-accent-velvet)");
        plus1.setAttribute("stroke-width", "1.5");
        
        const plus2 = document.createElementNS("http://www.w3.org/2000/svg", "line");
        plus2.setAttribute("x1", bx);
        plus2.setAttribute("y1", by - 4);
        plus2.setAttribute("x2", bx);
        plus2.setAttribute("y2", by + 4);
        plus2.setAttribute("stroke", "var(--color-accent-velvet)");
        plus2.setAttribute("stroke-width", "1.5");
        
        group.appendChild(plus1);
        group.appendChild(plus2);
      }
      
      // Add active index slot choice
      if (interactive) group.addEventListener('click', () => {
        State.activeSlotIndex = Number.isInteger(node.sourceIndex) ? node.sourceIndex : null;
        showToast("Select a stone or spacer from the catalog below to add!");
      });
    }
    
    renderFragment.appendChild(group);
  });
  svg.appendChild(renderFragment);
  svg.__luckyRenderSignature = renderSignature;
  svg.dataset.luckyRendererInteractive = String(interactive);
  if (includeDebug) renderSlotDebugTrace(resolvedLayout);
  return resolvedLayout;
}

// Phase 2.35: component identity is deliberately independent of resolved slot index. A slot
// index changes whenever a preceding item is removed or a talisman changes the distribution; an
// instance id does not. Render kind guards the few cases where an equal component type has a
// different SVG subtree (for example round versus irregular stones).
function getBraceletSvgNodeRenderKind(node) {
  if (!node?.isPlaced) return `placeholder:${node?.placeholderSubtype || 'ordinary'}`;
  const component = node.component || {};
  if (component.type === 'spacer') return `spacer:${component.spacerShape || 'flat'}`;
  if (component.type === 'charm' || isHangingSpacerComponent(component)) {
    return `charm:${isHangingSpacerComponent(component) ? 'hanging-spacer' : isApprovedThreadedPendant(component) ? 'threaded' : 'loop'}`;
  }
  const stone = STONES.find((entry) => entry.id === component.stoneId);
  return `stone:${APPROVED_IRREGULAR_STONE_IDS.has(component.stoneId) || component.renderShape === 'irregular' || stone?.renderShape === 'irregular' ? 'irregular' : 'round'}`;
}

function getBraceletSvgNodeKey(node) {
  if (node?.isPlaced && node.component?.uniqueId) return `component:${node.component.uniqueId}`;
  // Retained empty positions have stable source indexes. Trailing placeholders do not represent a
  // rendered component, so their resolved index is intentionally scoped to this one render.
  return `placeholder:${Number.isInteger(node?.sourceIndex) ? node.sourceIndex : node?.index}:${node?.placeholderSubtype || ''}`;
}

function updateSvgAttributes(target, desired) {
  Array.from(target.attributes).forEach((attribute) => {
    if (!desired.hasAttribute(attribute.name)) target.removeAttribute(attribute.name);
  });
  Array.from(desired.attributes).forEach((attribute) => {
    if (target.getAttribute(attribute.name) !== attribute.value) target.setAttribute(attribute.name, attribute.value);
  });
  if (target.style.cssText !== desired.style.cssText) target.style.cssText = desired.style.cssText;
}

function reconcileSvgSubtree(target, desired) {
  if (!target || !desired || target.namespaceURI !== desired.namespaceURI || target.localName !== desired.localName) return false;
  const targetChildren = Array.from(target.childNodes);
  const desiredChildren = Array.from(desired.childNodes);
  if (targetChildren.length !== desiredChildren.length) return false;
  for (let index = 0; index < targetChildren.length; index += 1) {
    if (!reconcileSvgSubtree(targetChildren[index], desiredChildren[index])) return false;
  }
  updateSvgAttributes(target, desired);
  return true;
}

function reconcileBraceletSvgDefs(svg, desiredSvg, stats) {
  const defs = svg.querySelector(':scope > defs');
  const desiredDefs = desiredSvg.querySelector(':scope > defs');
  if (!defs || !desiredDefs) return false;
  const currentClips = new Map(Array.from(defs.querySelectorAll(':scope > clipPath')).map((clip) => [clip.id, clip]));
  const desiredClips = Array.from(desiredDefs.querySelectorAll(':scope > clipPath'));
  const desiredIds = new Set(desiredClips.map((clip) => clip.id));
  desiredClips.forEach((desiredClip) => {
    const currentClip = currentClips.get(desiredClip.id);
    if (currentClip && reconcileSvgSubtree(currentClip, desiredClip)) {
      stats.clipReuses += 1;
      return;
    }
    if (currentClip) currentClip.replaceWith(desiredClip.cloneNode(true));
    else defs.appendChild(desiredClip.cloneNode(true));
    stats.clipCreates += 1;
  });
  currentClips.forEach((clip, id) => {
    if (!desiredIds.has(id)) {
      clip.remove();
      stats.clipRemovals += 1;
    }
  });
  return true;
}

function getBraceletSvgRenderStats(svg) {
  if (!svg.__luckyRenderStats) {
    svg.__luckyRenderStats = {
      fullRenders: 0, reconciliations: 0, noops: 0, fallbacks: 0,
      nodeCreates: 0, nodeReuses: 0, nodeRemovals: 0,
      clipCreates: 0, clipReuses: 0, clipRemovals: 0, lastDurationMs: 0
    };
  }
  return svg.__luckyRenderStats;
}

function publishBraceletSvgRenderStats(svg) {
  // The canonical benchmark reads this only as optional diagnostic data. Keeping it on window
  // makes production instrumentation inspectable without affecting authoritative application state.
  window.__phase235SvgStats = { ...getBraceletSvgRenderStats(svg) };
}

function renderBraceletCanvas(resolvedLayout = createCurrentBraceletResolvedLayout(), options = {}) {
  const { svg = DOM.braceletSvg, interactive = true, includeDebug = true, showEditorPlaceholders = interactive } = options;
  if (!svg) return null;
  const startedAt = performance.now();
  const signature = getBraceletCanvasRenderSignature(resolvedLayout);
  const stats = getBraceletSvgRenderStats(svg);
  if (svg.__luckyRenderSignature === signature && svg.dataset.luckyRendererInteractive === String(interactive)) {
    stats.noops += 1;
    stats.lastDurationMs = performance.now() - startedAt;
    publishBraceletSvgRenderStats(svg);
    if (includeDebug) renderSlotDebugTrace(resolvedLayout);
    return resolvedLayout;
  }
  const canReconcile = svg.__luckyRendererVersion === 'phase235-reconciler-v1'
    && svg.dataset.luckyRendererInteractive === String(interactive)
    && svg.querySelector(':scope > defs');
  if (!canReconcile) {
    const result = renderBraceletCanvasFull(resolvedLayout, { svg, interactive, includeDebug, showEditorPlaceholders });
    svg.__luckyRendererVersion = 'phase235-reconciler-v1';
    stats.fullRenders += 1;
    stats.lastDurationMs = performance.now() - startedAt;
    publishBraceletSvgRenderStats(svg);
    return result;
  }

  try {
    const stagingSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    renderBraceletCanvasFull(resolvedLayout, { svg: stagingSvg, interactive, includeDebug: false, showEditorPlaceholders, staging: true });
    if (!reconcileBraceletSvgDefs(svg, stagingSvg, stats)) throw new Error('SVG_DEFS_RECONCILE_UNSAFE');
    const desiredVisuals = Array.from(stagingSvg.children).filter((element) => element.localName !== 'defs');
    const currentVisuals = Array.from(svg.children).filter((element) => element.localName !== 'defs');
    const desiredRail = desiredVisuals.shift();
    const currentRail = currentVisuals.shift();
    if (!desiredRail || !currentRail || !reconcileSvgSubtree(currentRail, desiredRail)) throw new Error('SVG_RAIL_RECONCILE_UNSAFE');
    const currentByKey = new Map(currentVisuals.filter((element) => element.dataset?.reconcileKey).map((element) => [element.dataset.reconcileKey, element]));
    const retained = new Set();
    desiredVisuals.forEach((desiredGroup, index) => {
      const node = resolvedLayout.nodes[index];
      const key = getBraceletSvgNodeKey(node);
      desiredGroup.dataset.reconcileKey = key;
      const currentGroup = currentByKey.get(key);
      const compatible = currentGroup && currentGroup.dataset.renderKind === desiredGroup.dataset.renderKind;
      let nextGroup = desiredGroup;
      if (compatible && reconcileSvgSubtree(currentGroup, desiredGroup)) {
        nextGroup = currentGroup;
        stats.nodeReuses += 1;
      } else {
        stats.nodeCreates += 1;
      }
      retained.add(nextGroup);
      svg.appendChild(nextGroup);
    });
    currentVisuals.forEach((group) => {
      if (!retained.has(group) && group.isConnected) {
        group.remove();
        stats.nodeRemovals += 1;
      }
    });
    svg.__luckyRenderSignature = signature;
    svg.dataset.luckyRendererInteractive = String(interactive);
    stats.reconciliations += 1;
    stats.lastDurationMs = performance.now() - startedAt;
    publishBraceletSvgRenderStats(svg);
    if (includeDebug) renderSlotDebugTrace(resolvedLayout);
    return resolvedLayout;
  } catch (error) {
    // A complete retained DOM is safer than a partially reconciled SVG. The fallback stays rare and
    // observable, and retains the existing full renderer as the correctness backstop.
    stats.fallbacks += 1;
    const result = renderBraceletCanvasFull(resolvedLayout, { svg, interactive, includeDebug, showEditorPlaceholders });
    svg.__luckyRendererVersion = 'phase235-reconciler-v1';
    stats.fullRenders += 1;
    stats.lastDurationMs = performance.now() - startedAt;
    publishBraceletSvgRenderStats(svg);
    return result;
  }
}

function renderSlotDebugTrace(resolvedLayout) {
  capturePendingSlotForensics(resolvedLayout);
  if (!SLOT_DEBUG_ENABLED) return;
  let output = document.getElementById('slotDebugOutput');
  if (!output) {
    output = document.createElement('pre');
    output.id = 'slotDebugOutput';
    output.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:99999;max-width:52vw;max-height:36vh;overflow:auto;margin:0;padding:8px;background:#fff;color:#222;border:1px solid #999;font:10px/1.35 monospace;white-space:pre-wrap;pointer-events:none;';
    document.body.appendChild(output);
  }
  const components = createBraceletComponentList();
  const canonical = State.selectedStones.map((item, sourceIndex) => ({ sourceIndex, slotId: item?.uniqueId ?? null, kind: isEmptyLoopSlot(item) ? 'empty' : item?.componentType || 'stone' }));
  const rows = canonical.map((slot) => {
    const list = components.find((item) => item.sourceIndex === slot.sourceIndex);
    const node = resolvedLayout.nodes.find((item) => item.sourceIndex === slot.sourceIndex);
    const dom = DOM.braceletSvg.querySelector(`[data-slot-source-index="${slot.sourceIndex}"]`);
    return { SLOT: slot.slotId, SOURCE_INDEX: slot.sourceIndex, CANONICAL_KIND: slot.kind, LIST_KIND: list?.type || 'missing', RESOLVED_KIND: node ? (node.kind === 'component' ? node.component?.type : 'empty') : 'missing', DOM_KIND: dom?.dataset.slotKind || 'missing' };
  });
  output.textContent = rows.map((row) => JSON.stringify(row)).join('\n');
}

function markSlotForensicsAction(stateName) {
  if (!SLOT_FORENSICS_ENABLED) return;
  slotForensics.actionSequence += 1;
  slotForensics.pendingState = stateName;
}

function getForensicNodeDom(node) {
  return DOM.braceletSvg?.querySelector(`[data-slot-resolved-index="${node.index}"]`) || null;
}

function getForensicImageHref(domNode) {
  const image = domNode?.querySelector('image');
  return image?.getAttribute('href') || image?.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || null;
}

function getForensicRenderSizeMm(node) {
  return Number(node?.component?.renderSizeMm ?? node?.sizeMm ?? 0);
}

function getForensicNeighborDistances(nodes, circumferenceMm) {
  const placed = nodes.filter((node) => node.isPlaced && Number.isFinite(node.centerAngle));
  if (placed.length < 2 || !Number.isFinite(circumferenceMm) || circumferenceMm <= 0) return [];
  return placed.map((node, index) => {
    const next = placed[(index + 1) % placed.length];
    const angleDelta = (next.centerAngle - node.centerAngle + (2 * Math.PI)) % (2 * Math.PI);
    const arcMm = angleDelta / (2 * Math.PI) * circumferenceMm;
    const expectedVisualSpacingMm = (getForensicRenderSizeMm(node) + getForensicRenderSizeMm(next)) / 2;
    return {
      fromSourceIndex: node.sourceIndex ?? null,
      toSourceIndex: next.sourceIndex ?? null,
      angleDeltaDeg: Number((angleDelta * 180 / Math.PI).toFixed(4)),
      arcDistanceMm: Number(arcMm.toFixed(4)),
      expectedVisualSpacingMm: Number(expectedVisualSpacingMm.toFixed(4)),
      actualVisualSpacingMm: Number(arcMm.toFixed(4)),
      visualGapMm: Number((arcMm - expectedVisualSpacingMm).toFixed(4)),
      residualGapMm: Number((arcMm - expectedVisualSpacingMm).toFixed(4)),
      RESIDUAL_GAP_GT_1MM: arcMm - expectedVisualSpacingMm > 1 ? 'YES' : 'NO',
      componentSizesMm: [getForensicRenderSizeMm(node), getForensicRenderSizeMm(next)]
    };
  });
}

function classifySlotForensics(nodeRows, neighborDistances) {
  const placeholder = nodeRows.find((row) => row.dom?.class?.includes('placeholder'));
  if (placeholder) {
    return {
      type: placeholder.placeholderSubtype || 'OTHER',
      sourceIndex: placeholder.sourceIndex,
      gapArcMm: placeholder.sizeMm
    };
  }
  const abnormal = neighborDistances.find((row) => row.visualGapMm > 1);
  return abnormal
    ? { type: 'ANGLE_GAP_WITH_NO_NODE', sourceIndex: abnormal.fromSourceIndex, gapArcMm: abnormal.visualGapMm }
    : { type: 'NONE', sourceIndex: null, gapArcMm: 0 };
}

function captureCurrentSlotForensics(stateName) {
  if (!SLOT_FORENSICS_ENABLED) return null;
  return captureSlotForensics(stateName, createCurrentBraceletResolvedLayout());
}

function captureSlotForensics(stateName, resolvedLayout = createCurrentBraceletResolvedLayout()) {
  if (!SLOT_FORENSICS_ENABLED || !DOM.braceletSvg) return null;
  const canonical = State.selectedStones.map((item, sourceIndex) => ({
    sourceIndex,
    uniqueId: item?.uniqueId ?? null,
    kind: isEmptyLoopSlot(item) ? 'empty' : item?.componentType || 'stone',
    isEmpty: isEmptyLoopSlot(item),
    sizeMm: Number(item?.size || 0),
    renderSizeMm: getLoopItemRenderSizeMm(item),
    physicalLengthMm: getLoopItemLengthMm(item)
  }));
  const listBySourceIndex = new Map(resolvedLayout.braceletComponentList.map((item) => [item.sourceIndex, item]));
  const nodeRows = resolvedLayout.nodes.map((node) => {
    const domNode = getForensicNodeDom(node);
    const component = node.component || null;
    return {
      sourceIndex: node.sourceIndex ?? null,
      slotIndex: node.index,
      uniqueId: component?.uniqueId ?? canonical.find((item) => item.sourceIndex === node.sourceIndex)?.uniqueId ?? null,
      kind: component?.type || 'empty',
      isEmpty: !node.isPlaced,
      sizeMm: node.sizeMm,
      renderSizeMm: getForensicRenderSizeMm(node),
      physicalLengthMm: component ? getLoopItemLengthMm(State.selectedStones[node.sourceIndex]) : 0,
      resolvedNodeType: node.kind,
      placeholderSubtype: node.placeholderSubtype || null,
      angleDeg: Number((node.centerAngle * 180 / Math.PI).toFixed(4)),
      angleWidthDeg: Number((node.itemAngleWidth * 180 / Math.PI).toFixed(4)),
      center: { x: Number(node.centerX.toFixed(4)), y: Number(node.centerY.toFixed(4)) },
      dom: {
        nodeType: domNode?.tagName || 'MISSING_COMPONENT_NODE',
        class: domNode?.getAttribute('class') || null,
        transform: domNode?.getAttribute('transform') || null,
        imageHref: getForensicImageHref(domNode)
      },
      componentList: listBySourceIndex.get(node.sourceIndex) || null
    };
  });
  const neighborDistances = getForensicNeighborDistances(resolvedLayout.nodes, resolvedLayout.summary.loopCircumferenceMm);
  const visibleGap = classifySlotForensics(nodeRows, neighborDistances);
  const domPlaceholders = nodeRows.filter((row) => row.dom.class?.includes('placeholder'));
  const oldSizeMetadataActive = nodeRows.some((row) => {
    if (row.isEmpty || row.sourceIndex === null) return false;
    const canonicalItem = canonical.find((item) => item.sourceIndex === row.sourceIndex);
    return canonicalItem && (row.sizeMm !== canonicalItem.physicalLengthMm || row.renderSizeMm !== canonicalItem.renderSizeMm);
  });
  const componentListTotals = {
    total: resolvedLayout.braceletComponentList.length,
    occupied: resolvedLayout.braceletComponentList.filter((item) => item.type !== 'empty').length,
    empty: resolvedLayout.braceletComponentList.filter((item) => item.type === 'empty').length
  };
  const resolvedTotals = {
    total: nodeRows.length,
    occupied: nodeRows.filter((item) => !item.isEmpty).length,
    empty: nodeRows.filter((item) => item.isEmpty).length,
    placeholder: nodeRows.filter((item) => item.isEmpty).length
  };
  const domNodes = Array.from(DOM.braceletSvg.querySelectorAll('.bead-node'));
  const domTotals = {
    total: domNodes.length,
    stone: domNodes.filter((node) => node.dataset.slotKind === 'stone').length,
    empty: domNodes.filter((node) => node.dataset.slotKind === 'empty').length,
    placeholder: domNodes.filter((node) => node.classList.contains('placeholder')).length
  };
  const snapshot = {
    state: stateName,
    ACTION_SEQUENCE: slotForensics.actionSequence,
    RENDER_SEQUENCE: slotForensics.renderSequence,
    TOTAL_CANONICAL_ITEMS: canonical.length,
    TOTAL_COMPONENT_LIST_ITEMS: componentListTotals.total,
    TOTAL_RESOLVED_NODES: resolvedTotals.total,
    TOTAL_DOM_COMPONENT_NODES: domTotals.total,
    TOTAL_OCCUPIED_ITEMS: canonical.filter((item) => !item.isEmpty).length,
    TOTAL_EMPTY_ITEMS: canonical.filter((item) => item.isEmpty).length,
    TOTAL_PLACEHOLDER_NODES: nodeRows.filter((item) => item.dom.class?.includes('placeholder')).length,
    CANONICAL: { total: canonical.length, occupied: canonical.filter((item) => !item.isEmpty).length, empty: canonical.filter((item) => item.isEmpty).length },
    COMPONENT_LIST: componentListTotals,
    RESOLVED: resolvedTotals,
    DOM: domTotals,
    complete: Boolean(resolvedLayout.summary.completionEligibility?.complete),
    canonical,
    nodes: nodeRows,
    decorativeSvgNodes: Array.from(DOM.braceletSvg.querySelectorAll('[data-forensics-role]')).map((node) => ({
      type: node.tagName,
      role: node.dataset.forensicsRole,
      class: node.getAttribute('class'),
      transform: node.getAttribute('transform')
    })),
    neighborDistances,
    anomaly: {
      VISIBLE_GAP_NODE: visibleGap.type,
      VISIBLE_GAP_SOURCE_INDEX: visibleGap.sourceIndex,
      VISIBLE_GAP_ARC_MM: visibleGap.gapArcMm,
      OLD_SIZE_METADATA_ACTIVE_AFTER_READD: oldSizeMetadataActive ? 'YES' : 'NO',
      CANONICAL_EMPTY: canonical.filter((item) => item.isEmpty).length,
      RESOLVED_EMPTY: nodeRows.filter((item) => item.isEmpty).length,
      DOM_PLACEHOLDER: domPlaceholders.length,
      COMPLETE: resolvedLayout.summary.completionEligibility?.complete ? 'YES' : 'NO',
      GAP_WITHOUT_EMPTY_NODE: visibleGap.type === 'ANGLE_GAP_WITH_NO_NODE' ? 'YES' : 'NO',
      ABNORMAL_ANGULAR_GAP_FOUND: neighborDistances.some((row) => row.visualGapMm > 1) ? 'YES' : 'NO'
    }
  };
  slotForensics.captures[stateName] = snapshot;
  slotForensics.history.push(snapshot);
  window.__slotForensics = slotForensics;
  renderSlotForensicsOverlay(snapshot);
  return snapshot;
}

function compareSlotForensicsSnapshots(firstPostReadd, finalSettled) {
  if (!firstPostReadd || !finalSettled) return { available: false, changedSlots: [] };
  const finalByIdentity = new Map(finalSettled.nodes.map((node) => [`${node.sourceIndex}:${node.uniqueId}`, node]));
  const changedSlots = firstPostReadd.nodes.map((firstNode) => {
    const finalNode = finalByIdentity.get(`${firstNode.sourceIndex}:${firstNode.uniqueId}`);
    if (!finalNode) return { sourceIndex: firstNode.sourceIndex, uniqueId: firstNode.uniqueId, change: 'NODE_DISAPPEARED' };
    const fields = ['kind', 'sizeMm', 'renderSizeMm', 'angleDeg', 'angleWidthDeg'];
    const changedFields = fields.filter((field) => firstNode[field] !== finalNode[field]);
    if (firstNode.center.x !== finalNode.center.x || firstNode.center.y !== finalNode.center.y) changedFields.push('center');
    if (firstNode.dom.imageHref !== finalNode.dom.imageHref) changedFields.push('dom.imageHref');
    return changedFields.length > 0
      ? { sourceIndex: firstNode.sourceIndex, uniqueId: firstNode.uniqueId, changedFields, firstPostReadd: firstNode, finalRender: finalNode }
      : null;
  }).filter(Boolean);
  finalSettled.nodes.forEach((finalNode) => {
    const exists = firstPostReadd.nodes.some((firstNode) => firstNode.sourceIndex === finalNode.sourceIndex && firstNode.uniqueId === finalNode.uniqueId);
    if (!exists) changedSlots.push({ sourceIndex: finalNode.sourceIndex, uniqueId: finalNode.uniqueId, change: 'NODE_APPEARED' });
  });
  const summaryFields = ['TOTAL_CANONICAL_ITEMS', 'TOTAL_COMPONENT_LIST_ITEMS', 'TOTAL_RESOLVED_NODES', 'TOTAL_DOM_COMPONENT_NODES', 'TOTAL_EMPTY_ITEMS', 'TOTAL_PLACEHOLDER_NODES'];
  const summaryDifferences = summaryFields
    .filter((field) => firstPostReadd[field] !== finalSettled[field])
    .map((field) => ({ field, firstPostReadd: firstPostReadd[field], finalRender: finalSettled[field] }));
  const firstDivergence = changedSlots[0] || summaryDifferences[0] || null;
  return {
    available: true,
    changedSlots,
    summaryDifferences,
    firstDivergence,
    transientRenderDivergence: changedSlots.length > 0 || summaryDifferences.length > 0 ? 'YES' : 'NO'
  };
}

function capturePostReaddRenderFrames() {
  if (!SLOT_FORENSICS_ENABLED) return;
  window.requestAnimationFrame(() => {
    captureSlotForensics('STATE_G_SECOND_RENDER_AFTER_READD');
    window.requestAnimationFrame(() => {
      const settled = captureSlotForensics('STATE_H_FINAL_SETTLED_RENDER');
      const immediate = slotForensics.history.slice().reverse().find((snapshot) => snapshot.state === 'STATE_F_FIRST_RENDER_AFTER_READD');
      if (!settled) return;
      settled.firstPostReaddComparison = compareSlotForensicsSnapshots(immediate, settled);
      window.__slotForensics = slotForensics;
      renderSlotForensicsOverlay(settled);
    });
  });
}

function capturePendingSlotForensics(resolvedLayout) {
  if (!SLOT_FORENSICS_ENABLED) return;
  const stateName = slotForensics.pendingState || 'RENDER';
  captureSlotForensics(stateName, resolvedLayout);
  if (stateName === 'STATE_F_FIRST_RENDER_AFTER_READD') capturePostReaddRenderFrames();
  slotForensics.pendingState = null;
}

function getStep2DebugActiveCard() {
  const activeCards = Array.from(DOM.beadSizeCards || [])
    .filter((card) => card.classList.contains('active'))
    .map((card) => card.getAttribute('data-bead-size'));
  return activeCards.length === 1 ? activeCards[0] : activeCards.length === 0 ? 'NONE' : `MULTIPLE:${activeCards.join(',')}`;
}

function getStep2DebugState(extra = {}) {
  const validationPassed = hasExplicitBeadSizeSelection();
  return {
    EVENT_SEQUENCE: step2Debug.sequence,
    event: extra.event || 'SNAPSHOT',
    clickedValue: extra.clickedValue ?? step2Debug.clickedCard,
    CLICKED_CARD: step2Debug.clickedCard || 'NONE',
    ACTIVE_CARD: getStep2DebugActiveCard(),
    STATE_BEAD_SIZE: State.beadSize ?? null,
    STATE_MIXED_PLACING_SIZE: State.mixedPlacingSize ?? null,
    EXPLICIT_SELECTION: validationPassed ? 'YES' : 'NO',
    VALIDATION_RESULT: extra.validationResult || (validationPassed ? 'PASS' : 'FAIL'),
    CURRENT_STEP: State.currentStep,
    NEXT_HANDLER_CALLS: step2Debug.nextHandlerCalls,
    LAST_TRANSITION_RESULT: extra.transitionResult || step2Debug.lastTransitionResult,
    LAST_RENDER_SEQUENCE: step2Debug.renderSequence,
    goToStepResult: extra.goToStepResult ?? null
  };
}

function recordStep2Debug(event, details = {}) {
  if (!STEP2_DEBUG_ENABLED) return;
  step2Debug.sequence += 1;
  const entry = getStep2DebugState({ ...details, event });
  step2Debug.events.push(entry);
  window.__step2Debug = step2Debug;
  renderStep2DebugPanel(entry);
}

function markStep2ToStep3Timing(stage) {
  if (!STEP2_DEBUG_ENABLED || typeof performance === 'undefined') return;
  const now = performance.now();
  if (stage === 'T0_next_click' || !step2Debug.timings) {
    step2Debug.timings = { startedAt: now, marks: {} };
  }
  step2Debug.timings.marks[stage] = Math.round((now - step2Debug.timings.startedAt) * 10) / 10;
  window.__step2ToStep3Timing = step2Debug.timings.marks;
  if (stage === 'T6_images_settled') console.table(step2Debug.timings.marks);
}

function settleStep3ImagesForTiming() {
  if (!STEP2_DEBUG_ENABLED) return;
  const images = Array.from(document.querySelectorAll('#stepView3 img'));
  Promise.all(images.map((image) => {
    if (image.complete) return Promise.resolve();
    return new Promise((resolve) => {
      image.addEventListener('load', resolve, { once: true });
      image.addEventListener('error', resolve, { once: true });
    });
  })).then(() => markStep2ToStep3Timing('T6_images_settled'));
}

function setupStep2DebugPanel() {
  if (!STEP2_DEBUG_ENABLED || document.getElementById('step2DebugPanel')) return;
  window.__step2Debug = step2Debug;
  const panel = document.createElement('section');
  panel.id = 'step2DebugPanel';
  panel.setAttribute('aria-label', 'Step 2 runtime state trace');
  // Top-anchor the diagnostic so it can never cover the app footer, Back, or Next CTA.
  panel.style.cssText = 'position:fixed!important;top:max(52px, env(safe-area-inset-top));left:8px;z-index:2147483647!important;display:block!important;visibility:visible!important;opacity:1!important;width:min(72vw,330px);max-height:42vh;overflow:auto;background:#071a30;color:#eff8ff;border:3px solid #28c7fa;border-radius:8px;padding:8px;font:11px/1.35 system-ui,sans-serif;box-shadow:0 2px 12px rgba(0,0,0,.55);pointer-events:auto;';
  const heading = document.createElement('div');
  heading.textContent = 'STEP2 RUNTIME TRACE ACTIVE';
  heading.style.cssText = 'display:inline-block;font-weight:800;color:#071a30;background:#28c7fa;padding:4px 6px;margin-bottom:6px;';
  panel.appendChild(heading);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.textContent = 'Expand';
  toggle.style.cssText = 'float:right;min-height:30px;padding:4px 7px;margin-left:5px;background:#28c7fa;color:#071a30;border:1px solid #28c7fa;border-radius:4px;font-weight:800;';
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = 'COPY STEP2 TRACE';
  copy.style.cssText = 'float:right;min-height:30px;padding:4px 7px;background:#fff;color:#071a30;border:1px solid #fff;border-radius:4px;font-weight:800;';
  copy.addEventListener('click', async () => {
    const trace = JSON.stringify(step2Debug, null, 2);
    try {
      await navigator.clipboard.writeText(trace);
      copy.textContent = 'TRACE COPIED';
    } catch {
      window.prompt('Copy Step 2 trace:', trace);
    }
  });
  panel.appendChild(copy);
  const output = document.createElement('pre');
  output.id = 'step2DebugOutput';
  output.style.cssText = 'clear:both;display:block;margin:6px 0 0;white-space:pre-wrap;word-break:break-word;font:10px/1.35 monospace;';
  output.textContent = 'Waiting for Step 2 render.';
  output.hidden = true;
  toggle.addEventListener('click', () => {
    const expanded = output.hidden;
    output.hidden = !expanded;
    toggle.textContent = expanded ? 'Collapse' : 'Expand';
  });
  panel.appendChild(toggle);
  panel.appendChild(output);
  document.body.appendChild(panel);
}

function renderStep2DebugPanel(entry = getStep2DebugState()) {
  setupStep2DebugPanel();
  const output = document.getElementById('step2DebugOutput');
  if (!output) return;
  output.textContent = [
    `EVENT: ${entry.event} #${entry.EVENT_SEQUENCE}`,
    `CLICKED_CARD: ${entry.CLICKED_CARD}`,
    `ACTIVE_CARD: ${entry.ACTIVE_CARD}`,
    `STATE_BEAD_SIZE: ${entry.STATE_BEAD_SIZE ?? 'NULL'}`,
    `STATE_MIXED_PLACING_SIZE: ${entry.STATE_MIXED_PLACING_SIZE ?? 'NULL'}`,
    `EXPLICIT_SELECTION: ${entry.EXPLICIT_SELECTION}`,
    `VALIDATION_RESULT: ${entry.VALIDATION_RESULT}`,
    `CURRENT_STEP: ${entry.CURRENT_STEP}`,
    `NEXT_HANDLER_CALLS: ${entry.NEXT_HANDLER_CALLS}`,
    `LAST_TRANSITION_RESULT: ${entry.LAST_TRANSITION_RESULT}`,
    `LAST_RENDER_SEQUENCE: ${entry.LAST_RENDER_SEQUENCE}`
  ].join('\n');
}

function updateSlotForensicsExportStatus(method, success) {
  slotForensics.exportStatus = {
    method,
    snapshotCount: Object.keys(slotForensics.captures).length,
    historyCount: slotForensics.history.length,
    success: success ? 'YES' : 'NO'
  };
  window.__slotForensics = slotForensics;
  const latest = slotForensics.history[slotForensics.history.length - 1];
  if (latest) renderSlotForensicsOverlay(latest);
}

function recordSlotForensicsExportEvent(event, details = {}) {
  if (!SLOT_FORENSICS_ENABLED) return;
  slotForensics.exportTrace.push({
    sequence: slotForensics.exportTrace.length + 1,
    event,
    historyCount: slotForensics.history.length,
    ...details
  });
  window.__slotForensics = slotForensics;
}

function serializeSlotForensicsTrace() {
  // The export must use the public forensic object and must tolerate a future
  // diagnostic field that contains a repeated object reference.
  const ancestors = [];
  const trace = JSON.stringify(window.__slotForensics || slotForensics, function serializeDiagnosticValue(key, value) {
    if (typeof value === 'bigint') return value.toString();
    if (value && typeof value === 'object') {
      // Shared snapshot objects are intentionally stored in both captures and
      // ordered history. Only replace a true ancestor cycle, never a sibling
      // shared reference, so history remains complete in the exported JSON.
      while (ancestors.length && ancestors[ancestors.length - 1] !== this) ancestors.pop();
      if (ancestors.includes(value)) return '[Circular diagnostic reference]';
      ancestors.push(value);
    }
    return value;
  }, 2);
  if (!trace) throw new Error('Slot forensic export serialization returned empty');
  return trace;
}

function formatSlotForensicsExportTimestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function downloadSlotForensicsTrace(trace) {
  const blob = new Blob([trace], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `slot-forensics-${formatSlotForensicsExportTimestamp()}.json`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  updateSlotForensicsExportStatus('DOWNLOAD', true);
}

function openSlotForensicsExportModal(trace, clipboardState = 'UNAVAILABLE') {
  recordSlotForensicsExportEvent('FALLBACK_MODAL_CREATE', { jsonBytes: trace.length });
  document.getElementById('slotForensicsExportModal')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'slotForensicsExportModal';
  overlay.dataset.forensicsVisible = 'PENDING';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Slot forensics trace export');
  overlay.style.cssText = 'position:fixed!important;top:0!important;right:0!important;bottom:0!important;left:0!important;width:100vw!important;height:100dvh!important;min-height:100vh!important;z-index:2147483647!important;display:block!important;visibility:visible!important;opacity:1!important;overflow:auto!important;overscroll-behavior:contain!important;padding:12px!important;box-sizing:border-box!important;background:rgba(0,0,0,.82)!important;pointer-events:auto!important;';
  const modal = document.createElement('section');
  modal.style.cssText = 'display:flex!important;flex-direction:column!important;box-sizing:border-box!important;width:100%!important;max-width:620px!important;min-height:calc(100dvh - 24px)!important;margin:0 auto!important;padding:12px!important;background:#111!important;color:#fff!important;border:3px solid #ffd166!important;border-radius:10px!important;font:12px/1.35 system-ui,sans-serif!important;';
  const heading = document.createElement('strong');
  heading.textContent = 'SLOT FORENSICS EXPORT';
  modal.appendChild(heading);
  const status = document.createElement('div');
  status.id = 'slotForensicsExportStatus';
  status.style.cssText = 'display:block!important;margin:7px 0!important;padding:6px!important;background:#252525!important;color:#fff!important;font:11px/1.4 monospace!important;white-space:pre-wrap!important;';
  status.textContent = [
    `HISTORY COUNT: ${slotForensics.history.length}`,
    `JSON SIZE: ${trace.length} bytes`,
    `CLIPBOARD: ${clipboardState}`,
    'FALLBACK: ACTIVE'
  ].join('\n');
  modal.appendChild(status);
  const help = document.createElement('p');
  help.textContent = 'Clipboard is unavailable in this browser. Select All, Copy, or Download the complete ordered history.';
  help.style.cssText = 'margin:6px 0;';
  modal.appendChild(help);
  const textarea = document.createElement('textarea');
  textarea.readOnly = true;
  textarea.value = trace;
  textarea.setAttribute('aria-label', 'Complete slot forensics JSON trace');
  textarea.style.cssText = 'display:block!important;box-sizing:border-box!important;width:100%!important;height:48vh!important;min-height:300px!important;resize:vertical!important;overflow:auto!important;padding:8px!important;background:#fff!important;color:#111!important;border:0!important;border-radius:4px!important;font:10px/1.35 monospace!important;-webkit-user-select:text!important;user-select:text!important;';
  modal.appendChild(textarea);
  const controls = document.createElement('div');
  controls.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;';
  const createButton = (label) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.style.cssText = 'min-height:34px;padding:5px 8px;border:0;border-radius:4px;background:#ffd166;color:#111;font-weight:800;';
    controls.appendChild(button);
    return button;
  };
  const selectAll = createButton('SELECT ALL');
  selectAll.addEventListener('click', () => {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
  });
  const copy = createButton('COPY');
  copy.addEventListener('click', () => {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const copied = typeof document.execCommand === 'function' && document.execCommand('copy');
    // The selectable full-text export remains usable even when WebView blocks execCommand.
    updateSlotForensicsExportStatus('TEXTAREA_FALLBACK', true);
    copy.textContent = copied ? 'Copied' : 'Selected — long-press to copy';
  });
  const download = createButton('DOWNLOAD JSON');
  download.addEventListener('click', () => downloadSlotForensicsTrace(trace));
  const close = createButton('CLOSE');
  close.addEventListener('click', () => overlay.remove());
  modal.appendChild(controls);
  overlay.appendChild(modal);
  (document.body || document.documentElement).appendChild(overlay);
  overlay.dataset.forensicsVisible = overlay.isConnected ? 'YES' : 'NO';
  recordSlotForensicsExportEvent('FALLBACK_MODAL_APPEND', { connected: overlay.isConnected ? 'YES' : 'NO' });
  const computed = window.getComputedStyle(overlay);
  const visible = overlay.isConnected && computed.display !== 'none' && computed.visibility !== 'hidden' && computed.opacity !== '0';
  overlay.dataset.forensicsVisible = visible ? 'YES' : 'NO';
  recordSlotForensicsExportEvent('FALLBACK_MODAL_VISIBLE', { visible: visible ? 'YES' : 'NO' });
  updateSlotForensicsExportStatus('TEXTAREA_FALLBACK', true);
}

async function exportSlotForensicsTrace() {
  recordSlotForensicsExportEvent('EXPORT_CLICK');
  let trace;
  try {
    trace = serializeSlotForensicsTrace();
    recordSlotForensicsExportEvent('SERIALIZE_SUCCESS', { jsonBytes: trace.length });
    if (FORCE_SLOT_FORENSICS_CLIPBOARD_FAILURE) throw new Error('Forced clipboard failure');
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
    recordSlotForensicsExportEvent('CLIPBOARD_ATTEMPT');
    await navigator.clipboard.writeText(trace);
    updateSlotForensicsExportStatus('CLIPBOARD', true);
    return;
  } catch (error) {
    recordSlotForensicsExportEvent('CLIPBOARD_REJECTED', { reason: error?.message || 'unknown' });
    // Re-serialize after rejection so the fallback includes its activation trace.
    try {
      const clipboardState = FORCE_SLOT_FORENSICS_CLIPBOARD_FAILURE || navigator.clipboard?.writeText ? 'FAILED' : 'UNAVAILABLE';
      openSlotForensicsExportModal(serializeSlotForensicsTrace(), clipboardState);
    } catch (fallbackError) {
      recordSlotForensicsExportEvent('FALLBACK_MODAL_CREATE_FAILED', { reason: fallbackError?.message || 'unknown' });
      updateSlotForensicsExportStatus('TEXTAREA_FALLBACK', false);
    }
  }
}

function setupSlotForensicsPanel() {
  if (!SLOT_FORENSICS_ENABLED || document.getElementById('slotForensicsPanel')) return;
  window.__slotForensics = slotForensics;
  const panel = document.createElement('section');
  panel.id = 'slotForensicsPanel';
  panel.setAttribute('aria-label', 'Slot forensics diagnostic');
  // Append directly to body at DOM-ready, before any Step 3 render. Fixed
  // positioning keeps it outside page/sticky overflow and mobile breakpoints.
  panel.style.cssText = 'position:fixed!important;top:max(8px, env(safe-area-inset-top));right:8px;z-index:2147483647!important;display:block!important;visibility:visible!important;opacity:1!important;max-width:calc(100vw - 16px);max-height:46vh;overflow:auto;background:#111;color:#fff;border:3px solid #ff3158;border-radius:8px;padding:8px;font:12px/1.35 system-ui,sans-serif;box-shadow:0 2px 12px rgba(0,0,0,.55);pointer-events:auto;';
  const badge = document.createElement('div');
  badge.id = 'slotForensicsBadge';
  badge.textContent = 'SLOT FORENSICS ACTIVE';
  badge.style.cssText = 'display:block!important;background:#ff3158;color:#fff;font-weight:800;letter-spacing:.04em;padding:5px 7px;margin:-2px -2px 7px;';
  panel.appendChild(badge);
  const controls = document.createElement('div');
  controls.id = 'slotForensicsControls';
  controls.style.cssText = 'display:flex!important;flex-wrap:wrap;gap:5px;margin-bottom:6px;';
  [
    ['STATE_A_BEFORE_DELETE', 'Capture A'],
    ['STATE_B_IMMEDIATE_AFTER_DELETE_MUTATION', 'Capture B'],
    ['STATE_C_FIRST_RENDER_AFTER_DELETE', 'Capture C']
  ].forEach(([stateName, label]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.style.cssText = 'display:inline-block!important;min-height:32px;padding:4px 7px;background:#fff;color:#111;border:1px solid #fff;border-radius:4px;font-weight:700;';
    button.addEventListener('click', () => captureSlotForensics(stateName));
    controls.appendChild(button);
  });
  const exportButton = document.createElement('button');
  exportButton.type = 'button';
  exportButton.textContent = 'Export / Copy Trace';
  exportButton.style.cssText = 'display:inline-block!important;min-height:32px;padding:4px 7px;background:#ffd166;color:#111;border:1px solid #ffd166;border-radius:4px;font-weight:800;';
  exportButton.addEventListener('click', exportSlotForensicsTrace);
  controls.appendChild(exportButton);
  panel.appendChild(controls);
  const output = document.createElement('pre');
  output.id = 'slotForensicsOutput';
  output.style.cssText = 'display:block!important;margin:0;max-width:100%;max-height:24vh;overflow:auto;white-space:pre-wrap;color:#f7f2e8;background:#111;font:10px/1.4 monospace;';
  output.textContent = 'Activation confirmed. Enter Step 3, then Capture A before delete, B after delete, and C after re-add.';
  panel.appendChild(output);
  document.body.appendChild(panel);
}

function renderSlotForensicsOverlay(snapshot) {
  setupSlotForensicsPanel();
  const output = document.getElementById('slotForensicsOutput');
  if (!output) return;
  const anomaly = snapshot.anomaly;
  output.textContent = [
    `${snapshot.state} action=${snapshot.ACTION_SEQUENCE} render=${snapshot.RENDER_SEQUENCE}`,
    `VISIBLE_GAP_NODE: ${anomaly.VISIBLE_GAP_NODE}/${anomaly.VISIBLE_GAP_SOURCE_INDEX ?? 'NONE'}`,
    `VISIBLE_GAP_ARC_MM: ${anomaly.VISIBLE_GAP_ARC_MM}`,
    `OLD_SIZE_METADATA_ACTIVE_AFTER_READD: ${anomaly.OLD_SIZE_METADATA_ACTIVE_AFTER_READD}`,
    `CANONICAL_EMPTY: ${anomaly.CANONICAL_EMPTY} | RESOLVED_EMPTY: ${anomaly.RESOLVED_EMPTY} | DOM_PLACEHOLDER: ${anomaly.DOM_PLACEHOLDER}`,
    `COMPLETE: ${anomaly.COMPLETE} | GAP_WITHOUT_EMPTY_NODE: ${anomaly.GAP_WITHOUT_EMPTY_NODE}`,
    `ABNORMAL_ANGULAR_GAP_FOUND: ${anomaly.ABNORMAL_ANGULAR_GAP_FOUND}`,
    `FULL_RENDER_HISTORY: ${slotForensics.history.length} snapshots`,
    `CAPTURES STORED: ${slotForensics.history.length}`,
    `FIRST POST-READD CAPTURE: ${slotForensics.history.some((item) => item.state === 'STATE_F_FIRST_RENDER_AFTER_READD') ? 'YES' : 'NO'}`,
    `FINAL SETTLED CAPTURE: ${slotForensics.history.some((item) => item.state === 'STATE_H_FINAL_SETTLED_RENDER') ? 'YES' : 'NO'}`,
    `TRANSIENT DIFFERENCE FOUND: ${snapshot.firstPostReaddComparison?.transientRenderDivergence || 'NO'}`,
    `EXPORT METHOD: ${slotForensics.exportStatus.method}`,
    `EXPORT SNAPSHOT COUNT: ${slotForensics.exportStatus.snapshotCount}`,
    `EXPORT HISTORY COUNT: ${slotForensics.exportStatus.historyCount}`,
    `EXPORT SUCCESS: ${slotForensics.exportStatus.success}`,
    `EXPORT TRACE: ${slotForensics.exportTrace.map((item) => item.event).join(' > ') || 'NONE'}`,
    `FORCE CLIPBOARD FAILURE: ${FORCE_SLOT_FORENSICS_CLIPBOARD_FAILURE ? 'YES' : 'NO'}`,
    'Full JSON: Export / Copy Trace includes ordered history and first-post-readd comparison'
  ].join('\n');
}

// Setup SVG defs for sheen gradient
function createSvgDefs() {
  const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
  
  const radGrad = document.createElementNS("http://www.w3.org/2000/svg", "radialGradient");
  radGrad.setAttribute("id", "sphericalShading");
  radGrad.setAttribute("cx", "32%");
  radGrad.setAttribute("cy", "32%");
  radGrad.setAttribute("r", "68%");
  
  const stop1 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
  stop1.setAttribute("offset", "0%");
  stop1.setAttribute("stop-color", "#ffffff");
  stop1.setAttribute("stop-opacity", "0.65");
  
  const stop2 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
  stop2.setAttribute("offset", "45%");
  stop2.setAttribute("stop-color", "#ffffff");
  stop2.setAttribute("stop-opacity", "0.15");
  
  const stop3 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
  stop3.setAttribute("offset", "85%");
  stop3.setAttribute("stop-color", "#000000");
  stop3.setAttribute("stop-opacity", "0.16");
  
  const stop4 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
  stop4.setAttribute("offset", "100%");
  stop4.setAttribute("stop-color", "#000000");
  stop4.setAttribute("stop-opacity", "0.28");
  
  radGrad.appendChild(stop1);
  radGrad.appendChild(stop2);
  radGrad.appendChild(stop3);
  radGrad.appendChild(stop4);
  defs.appendChild(radGrad);
  
  // Cream to White linear gradient for the placeholder rail ring
  const creamWhiteGrad = document.createElementNS("http://www.w3.org/2000/svg", "linearGradient");
  creamWhiteGrad.setAttribute("id", "creamWhiteGradient");
  creamWhiteGrad.setAttribute("x1", "0%");
  creamWhiteGrad.setAttribute("y1", "0%");
  creamWhiteGrad.setAttribute("x2", "100%");
  creamWhiteGrad.setAttribute("y2", "100%");
  
  const gStop1 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
  gStop1.setAttribute("offset", "0%");
  gStop1.setAttribute("stop-color", "#FFFDF9");
  
  const gStop2 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
  gStop2.setAttribute("offset", "50%");
  gStop2.setAttribute("stop-color", "#E8E2D5");
  
  const gStop3 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
  gStop3.setAttribute("offset", "100%");
  gStop3.setAttribute("stop-color", "#FAF6EE");
  
  creamWhiteGrad.appendChild(gStop1);
  creamWhiteGrad.appendChild(gStop2);
  creamWhiteGrad.appendChild(gStop3);
  defs.appendChild(creamWhiteGrad);
  
  return defs;
}

// Render step 3 workspace elements
// Owner report 2026-10-11 (iPhone): adding/removing beads quickly felt laggy because EVERY tap ran the
// full Step 3 render, which rebuilds all 27 catalog cards (and the charm/spacer section) plus the ring.
// Composition edits now ask for a coalesced render: the ring and the numbers are painted on the next
// frame (one render per frame no matter how fast the taps arrive) and the heavy catalog/charm sections
// are refreshed once, after the burst settles. State, pricing, geometry and Undo stay synchronous.
const STEP3_CATALOG_SETTLE_MS = 140;
let step3RenderFrame = null;
let step3CatalogSettleTimer = null;

function renderStep3(options = {}) {
  const withCatalog = options.catalog !== false;
  const withCharmSection = options.charmSection !== false;
  const withEntry = options.entry !== false;
  const compositionOnly = options.compositionOnly === true;
  if (!compositionOnly) {
    invalidateBraceletLayoutCache();
    ensureCurrentDesignMatchesBeadSize();
  }
  const resolvedLayout = createCurrentBraceletResolvedLayout();
  const validationState = getStep3ValidationState(resolvedLayout);
  const pricing = calculateLiveBraceletPricing();
  syncStep3NextValidationUI(validationState);
  
  const braceletLengthMm = validationState.braceletLengthMm;
  const totalDiameter = validationState.totalDiameter;
  const remainingSpace = validationState.remainingSpace;
  
  if (!compositionOnly) syncCatalogSectionFilter();
  
  // Render statistics text
  DOM.canvasPriceText.textContent = `฿${pricing.subtotal.toLocaleString()}`;
  const canvasInfoRow = document.querySelector('#stepView3 .canvas-info-row');
  if (canvasInfoRow) {
    const helperText = canvasInfoRow.querySelector('.helper-tooltip');
    if (helperText) {
      // TASK A3 (owner request 2026-10-12): the remove hint reads แตะที่เม็ดหินเพื่อลบ (escapes keep it
      // byte-exact). It is the LEFT item of the Step 3 information row.
      helperText.textContent = '\u0e41\u0e15\u0e30\u0e17\u0e35\u0e48\u0e40\u0e21\u0e47\u0e14\u0e2b\u0e34\u0e19\u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e25\u0e1a';
    }

    let inlinePrice = canvasInfoRow.querySelector('.canvas-inline-price');
    if (!inlinePrice) {
      inlinePrice = document.createElement('span');
      inlinePrice.className = 'canvas-inline-price';
      canvasInfoRow.appendChild(inlinePrice);
    }
    inlinePrice.textContent = `Price \u0e3f${pricing.subtotal.toLocaleString()}`;
  }
  if (false) {
  
  const capText = `${State.selectedStones.length} / ${validationState.capacity} เน€เธกเนเธ”`;
  if (false) {
    capText = `${State.selectedStones.length} เม็ด`;
  } else {
    const size = parseInt(State.beadSize);
    const capacity = Math.floor(braceletLengthMm / size);
    capText = `${State.selectedStones.length} / ${capacity} เม็ด`;
  }
  if (false) {
    capText = `${State.selectedStones.length} / ${validationState.capacity} เม็ด`;
  }
  DOM.canvasBeadCountText.textContent = capText;
  }
  DOM.canvasBeadCountText.textContent = `${getSelectedStoneItems().length} / ${validationState.capacity} beads`;
  
  const remainingSpaceText = `เหลือ ${remainingSpace.toFixed(1)} mm`;
  DOM.canvasSpaceText.textContent = remainingSpaceText;
  
  // Update wrist context label
  const wristContext = document.getElementById('canvasWristContext');
  if (wristContext) {
    // TASK D (owner request 2026-10-11): the preview-bracelet button was removed from this area, so it
    // now shows only the wrist size chosen in Step 1, e.g. "16.0 cm" / "17.5 cm".
    wristContext.textContent = `${State.wristSize.toFixed(1)} cm`;
  }
  
  // Center label inside circular design canvas
  DOM.canvasCenterValue.textContent = `${State.wristSize.toFixed(1)} cm`;
  if (validationState.isOverflow || validationState.isFull) {
    DOM.canvasCenterSub.textContent = "Full Capacity";
    DOM.canvasCenterSub.className = "center-subvalue overflow";
  } else {
    DOM.canvasCenterSub.textContent = "Perfect Fit";
    DOM.canvasCenterSub.className = "center-subvalue fit";
  }
  
  // Render SVG loop and catalog
  renderBraceletCanvas(resolvedLayout);
  syncStep3Bracelet3DLayout(resolvedLayout);
  markStep2ToStep3Timing('T4_bracelet_render_complete');
  if (withCatalog) renderCatalogGrid();
  if (withCharmSection) renderActiveCharmSpacerSection();
  markStep2ToStep3Timing('T5_catalog_cards_complete');
  if (!compositionOnly) {
    settleStep3ImagesForTiming();
    syncCatalogSectionFilter();
    showStep3CategoryHint();
  }
  if (withEntry) renderLumiStep3Entry();
  
  // Clear newly added IDs after rendering so they only animate on insertion
  if (State.newlyAddedIds.length > 0) {
    State.newlyAddedIds = [];
    invalidateBraceletLayoutCache();
  }
}

// Composition edits (add / remove / replace) use this instead of a full synchronous render: one ring
// render per animation frame, then a single catalog/charm refresh once the taps have settled.
function requestCompositionRender() {
  if (step3RenderFrame === null) {
    step3RenderFrame = window.requestAnimationFrame(() => {
      step3RenderFrame = null;
      if (State.currentStep !== 3) return;
      renderStep3({ catalog: false, charmSection: false, entry: false, compositionOnly: true });
    });
  }
  window.clearTimeout(step3CatalogSettleTimer);
  step3CatalogSettleTimer = window.setTimeout(() => {
    step3CatalogSettleTimer = null;
    if (State.currentStep !== 3) return;
    syncCatalogCompositionState();
  }, STEP3_CATALOG_SETTLE_MS);
}

// TASK A1 (owner report 2026-10-12): a composition edit (add / remove / undo / Lucky) never changes the
// catalog STRUCTURE - it only changes which cards are selected and how many of each item the bracelet
// holds. The previous settle rebuilt every catalog card, and every card owns an <img>, so each tap made
// the browser re-create ~27 stone cards plus the charm/spacer cards, re-decode their images and lay the
// grid out again. Android Chrome absorbs that; iOS Safari did not, which is the "tap then wait" the
// owner saw. The counts are now patched onto the existing cards, so the structure, the images and the
// Beryl preview controller are left exactly as they are.
function syncCatalogCardCompositionState(card, { selectedClassName, isSelected, actionText, actionTitle = null, actionAriaLabel = null }) {
  if (!card) return;
  card.classList.toggle(selectedClassName, Boolean(isSelected));
  if (card.hasAttribute('aria-pressed')) card.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
  const action = card.querySelector('.stone-add-btn');
  if (!action) return;
  action.classList.toggle('selected', Boolean(isSelected));
  if (actionText !== null && action.textContent !== actionText) action.textContent = actionText;
  if (actionTitle !== null) action.title = actionTitle;
  if (actionAriaLabel !== null) action.setAttribute('aria-label', actionAriaLabel);
}

function syncStoneCatalogCard(stoneId) {
  const id = String(stoneId || '').trim();
  if (!id) return;
  const count = getSelectedStoneCountsById()[id] || 0;
  const card = DOM.stoneCatalogGrid?.querySelector(`[data-stone-id="${CSS.escape(id)}"]`);
  syncCatalogCardCompositionState(card, {
    selectedClassName: 'stone-card-selected',
    isSelected: count > 0,
    actionText: count > 0 ? String(count) : '+',
    actionTitle: count > 0 ? `Add another stone (currently ${count} selected)` : 'Add Stone',
    actionAriaLabel: count > 0 ? `Add another stone. ${count} selected in bracelet.` : 'Add Stone'
  });
}

function syncCharmCatalogCard(charmId) {
  const id = String(charmId || '').trim();
  if (!id) return;
  const isSelected = getSelectedCharmCatalogEntries().some((charm) => charm.id === id);
  DOM.charmSectionMount?.querySelectorAll(`[data-charm-id="${CSS.escape(id)}"]`).forEach((card) => {
    syncCatalogCardCompositionState(card, {
      selectedClassName: 'selected',
      isSelected,
      actionText: '+',
      actionTitle: isSelected ? `Selected ${CUSTOMER_COMPONENT_LABELS.charm}` : `Select ${CUSTOMER_COMPONENT_LABELS.charm}`
    });
  });
}

function syncSpacerCatalogCard(spacerId) {
  const id = String(spacerId || '').trim();
  if (!id) return;
  const count = getSelectedSpacerItems().filter((spacer) => spacer.id === id).length;
  const card = DOM.charmSectionMount?.querySelector(`[data-spacer-id="${CSS.escape(id)}"]`);
  syncCatalogCardCompositionState(card, {
    selectedClassName: 'selected',
    isSelected: count > 0,
    actionText: count > 0 ? String(count) : '+',
    actionTitle: count > 0 ? `Add Another ${CUSTOMER_COMPONENT_LABELS.spacer}` : `Add ${CUSTOMER_COMPONENT_LABELS.spacer}`
  });
}

// Mirrors the parts of renderCatalogGrid() / renderCharmOptions() / renderSpacerOptions() that depend on
// the current composition. Anything structural (bead size, category filter, availability, layout order,
// catalog refresh) still goes through the full renders.
function syncCatalogCompositionState() {
  const stoneCounts = getSelectedStoneCountsById();
  DOM.stoneCatalogGrid?.querySelectorAll('[data-stone-id]').forEach((card) => {
    const count = stoneCounts[card.dataset.stoneId] || 0;
    syncCatalogCardCompositionState(card, {
      selectedClassName: 'stone-card-selected',
      isSelected: count > 0,
      actionText: count > 0 ? String(count) : '+',
      actionTitle: count > 0 ? `Add another stone (currently ${count} selected)` : 'Add Stone',
      actionAriaLabel: count > 0 ? `Add another stone. ${count} selected in bracelet.` : 'Add Stone'
    });
  });

  const selectedCharmIds = new Set(getSelectedCharmCatalogEntries().map((charm) => charm.id));
  DOM.charmSectionMount?.querySelectorAll('.charm-component-section [data-charm-id]').forEach((card) => {
    const isSelected = selectedCharmIds.has(card.dataset.charmId);
    syncCatalogCardCompositionState(card, {
      selectedClassName: 'selected',
      isSelected,
      actionText: '+',
      actionTitle: isSelected ? `Selected ${CUSTOMER_COMPONENT_LABELS.charm}` : `Select ${CUSTOMER_COMPONENT_LABELS.charm}`
    });
  });

  const spacerCounts = getSelectedSpacerItems().reduce((counts, spacer) => {
    counts[spacer.id] = (counts[spacer.id] || 0) + 1;
    return counts;
  }, {});
  DOM.charmSectionMount?.querySelectorAll('.spacer-component-section [data-spacer-id]').forEach((card) => {
    const count = spacerCounts[card.dataset.spacerId] || 0;
    syncCatalogCardCompositionState(card, {
      selectedClassName: 'selected',
      isSelected: count > 0,
      actionText: count > 0 ? String(count) : '+',
      actionTitle: count > 0 ? `Add Another ${CUSTOMER_COMPONENT_LABELS.spacer}` : `Add ${CUSTOMER_COMPONENT_LABELS.spacer}`
    });
  });
}

// First-time onboarding owns the first Step 3 visit, so the legacy Step 3 tab-hint
// sequence (which cycles the visible catalog section) and the legacy stone-info hint
// (which auto-opens a modal) must not animate underneath the onboarding overlay.
// Nothing is persisted here: the legacy hints still run on a later visit.
function suspendStep3HintsForOnboarding() {
  const step3View = document.getElementById('stepView3');
  clearStep3CategoryHintTimers();
  step3View?.classList.remove('step3-tab-hinting', 'step3-tab-hint-pending');
  clearStep3CategoryHintTab();
  clearStep3InfoHintTimers();
  if (step3InfoHintModalOpen) {
    step3InfoHintAutoClosing = true;
    closeStoneInfoModal();
    step3InfoHintAutoClosing = false;
  }
  step3View?.querySelectorAll('.step3-info-hint-card, .step3-info-hint-card-final').forEach((node) => node.classList.remove('step3-info-hint-card', 'step3-info-hint-card-final'));
  step3View?.querySelectorAll('.step3-info-hint-button, .step3-info-hint-final').forEach((node) => node.classList.remove('step3-info-hint-button', 'step3-info-hint-final'));
  step3View?.querySelectorAll('.step3-info-hint-callout').forEach((node) => node.remove());
  step3InfoHintTarget = null;
  step3CategoryHintPlayedThisPage = true;
  step3InfoHintPlayedThisPage = true;
}

function showStep3CategoryHint() {
  const step3View = document.getElementById('stepView3');
  if (!step3View || !step3View.classList.contains('active')) return;
  if (getAllowedDesignerCategories().length <= 1) {
    showStep3InfoHint();
    return;
  }
  if (step3CategoryHintPlayedThisPage) return;
  if (!FORCE_STEP3_CATEGORY_HINT && sessionStorage.getItem(STEP3_CATEGORY_HINT_SEEN_KEY) === 'true') {
    showStep3InfoHint();
    return;
  }
  if (step3View.classList.contains('step3-tab-hinting') || step3View.classList.contains('step3-tab-hint-pending')) return;

  setActiveCatalogSection('stones');

  clearStep3CategoryHintTimers();
  step3View.classList.add('step3-tab-hint-pending');
  step3CategoryHintTimer = window.setTimeout(() => {
    startStep3CategoryHintSequence();
  }, 850);
}

function startStep3CategoryHintSequence() {
  const step3View = document.getElementById('stepView3');
  if (!step3View || !step3View.classList.contains('active')) return;
  const allowedSections = getAllowedDesignerCategories();

  step3View.classList.remove('step3-tab-hint-pending');
  step3View.classList.add('step3-tab-hinting');
  setStep3CategoryHintSection('stones');

  const hintSequence = allowedSections
    .filter((section) => section !== 'stones')
    .concat('stones');
  hintSequence.forEach((section, index) => {
    const delay = (index + 1) * 1100;
    step3CategoryHintSequenceTimers.push(window.setTimeout(() => {
      setStep3CategoryHintSection(section);
    }, delay));
  });

  step3CategoryHintTimer = window.setTimeout(() => {
    completeStep3CategoryHint();
  }, (hintSequence.length + 1) * 1100);
}

function dismissStep3CategoryHint() {
  const step3View = document.getElementById('stepView3');
  clearStep3CategoryHintTimers();
  step3View?.classList.remove('step3-tab-hinting', 'step3-tab-hint-pending');
  clearStep3CategoryHintTab();
  step3CategoryHintPlayedThisPage = true;
  sessionStorage.setItem(STEP3_CATEGORY_HINT_SEEN_KEY, 'true');
}

function completeStep3CategoryHint() {
  setActiveCatalogSection('stones');
  dismissStep3CategoryHint();
  showStep3InfoHint();
}

function clearStep3CategoryHintTimers() {
  window.clearTimeout(step3CategoryHintTimer);
  step3CategoryHintTimer = null;
  step3CategoryHintSequenceTimers.forEach((timerId) => window.clearTimeout(timerId));
  step3CategoryHintSequenceTimers = [];
}

function setStep3CategoryHintTab(section) {
  clearStep3CategoryHintTab();
  document
    .querySelector(`#stepView3 .catalog-type-tab[data-catalog-section="${section}"]`)
    ?.classList.add('step3-tab-hint-active');
}

function setStep3CategoryHintSection(section) {
  setActiveCatalogSection(section);
  setStep3CategoryHintTab(section);
}

function clearStep3CategoryHintTab() {
  document
    .querySelectorAll('#stepView3 .catalog-type-tab.step3-tab-hint-active')
    .forEach((tab) => tab.classList.remove('step3-tab-hint-active'));
}

function showStep3InfoHint() {
  const step3View = document.getElementById('stepView3');
  if (!step3View || !step3View.classList.contains('active')) return;
  if (step3InfoHintPlayedThisPage) return;
  if (!FORCE_STEP3_INFO_HINT && localStorage.getItem(STEP3_INFO_HINT_SEEN_KEY) === 'true') return;
  if (step3View.classList.contains('step3-tab-hinting') || step3View.classList.contains('step3-tab-hint-pending')) return;

  step3InfoHintPlayedThisPage = true;
  clearStep3InfoHintTimers();
  step3InfoHintTimers.push(window.setTimeout(startStep3InfoHintSequence, 260));
}

function getStep3InfoHintTarget() {
  const cards = Array.from(DOM.stoneCatalogGrid?.querySelectorAll('.stone-card[data-stone-id]') || []);
  const card = cards.find((candidate) => {
    const rect = candidate.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
  });
  const infoButton = card?.querySelector('.info-icon-btn');
  const stoneId = card?.getAttribute('data-stone-id');
  const stone = STONES.find((candidate) => candidate.id === stoneId);
  return card && infoButton && stone ? { card, infoButton, stone } : null;
}

function startStep3InfoHintSequence() {
  const step3View = document.getElementById('stepView3');
  if (!step3View || !step3View.classList.contains('active')) return;

  const target = getStep3InfoHintTarget();
  if (!target) return;

  step3InfoHintTarget = target;
  target.card.classList.add('step3-info-hint-card');
  step3InfoHintTimers.push(window.setTimeout(() => {
    target.card.classList.remove('step3-info-hint-card');
    target.infoButton.classList.add('step3-info-hint-button');
    const callout = document.createElement('span');
    callout.className = 'step3-info-hint-callout';
    callout.textContent = '\u0e04\u0e27\u0e32\u0e21\u0e2b\u0e21\u0e32\u0e22\u0e02\u0e2d\u0e07\u0e2b\u0e19';
    callout.setAttribute('role', 'tooltip');
    target.card.appendChild(callout);
    target.callout = callout;
  }, 700));
  step3InfoHintTimers.push(window.setTimeout(() => {
    target.infoButton.classList.remove('step3-info-hint-button');
    target.callout?.remove();
    target.callout = null;
    if (!target.infoButton.isConnected || !step3View.classList.contains('active')) return;
    step3InfoHintModalOpen = true;
    openStoneInfoModal(target.stone);
  }, 1700));
  step3InfoHintTimers.push(window.setTimeout(() => {
    if (!step3InfoHintModalOpen) return;
    step3InfoHintAutoClosing = true;
    closeStoneInfoModal();
    step3InfoHintAutoClosing = false;
    finishStep3InfoHint();
  }, 3200));
}

function finishStep3InfoHint() {
  clearStep3InfoHintTimers();
  const infoButton = step3InfoHintTarget?.infoButton;
  if (!infoButton?.isConnected) {
    step3InfoHintTarget = null;
    return;
  }

  step3InfoHintTarget.card.classList.add('step3-info-hint-card-final');
  infoButton.classList.add('step3-info-hint-final');
  step3InfoHintTimers.push(window.setTimeout(() => {
    step3InfoHintTarget?.card.classList.remove('step3-info-hint-card-final');
    infoButton.classList.remove('step3-info-hint-final');
    step3InfoHintTarget = null;
    localStorage.setItem(STEP3_INFO_HINT_SEEN_KEY, 'true');
  }, 1000));
}

function dismissStep3InfoHint({ markSeen = false } = {}) {
  if (!step3InfoHintTarget && step3InfoHintTimers.length === 0) return;
  clearStep3InfoHintTimers();
  step3InfoHintTarget?.card.classList.remove('step3-info-hint-card', 'step3-info-hint-card-final');
  step3InfoHintTarget?.infoButton.classList.remove('step3-info-hint-button', 'step3-info-hint-final');
  step3InfoHintTarget?.callout?.remove();
  step3InfoHintTarget = null;
  step3InfoHintPlayedThisPage = true;
  if (markSeen) localStorage.setItem(STEP3_INFO_HINT_SEEN_KEY, 'true');
}

function clearStep3InfoHintTimers() {
  step3InfoHintTimers.forEach((timerId) => window.clearTimeout(timerId));
  step3InfoHintTimers = [];
}

// ==========================================
// 9. Step 4: Final Summary & Commercial Logic
// ==========================================
function renderOrderDetailErrorState(message) {
  const step4View = document.getElementById('stepView4');
  if (!step4View) return;

  step4View.innerHTML = '';
  const card = document.createElement('div');
  card.className = 'summary-card';
  const header = document.createElement('div');
  header.className = 'summary-header';
  const title = document.createElement('h2');
  title.textContent = 'Order not found';
  const body = document.createElement('p');
  body.textContent = message || 'We could not load this order. Please check the link or contact Lucky Colorstone.';

  header.appendChild(title);
  header.appendChild(body);
  card.appendChild(header);
  step4View.appendChild(card);

  if (DOM.appFooter) {
    DOM.appFooter.style.display = 'none';
  }
}

async function renderStep4() {
  if (!step4AuthorizationInProgress && requiresLineOaFriendshipForOperationalStep4()) {
    const canEnterStep4 = await canEnterOperationalStep4();
    if (!canEnterStep4) {
      State.currentStep = 3;
      renderStepper();
      await renderStepViews();
      return;
    }
  }
  if (State.orderDetailLoadError) {
    renderOrderDetailErrorState(State.orderDetailLoadError);
    return;
  }
  if (!State.orderDetailMode) {
    ensureCurrentDesignMatchesBeadSize({ showToastNotification: true });
  }

  // Set today's date formatted
  const options = { day: 'numeric', month: 'long', year: 'numeric' };
  const today = new Date();
  DOM.summaryDateText.textContent = `Date: ${today.toLocaleDateString('en-US', options)}`;
  if (DOM.summaryTitleText) {
    DOM.summaryTitleText.textContent = '';
  }
  renderPlannerBanner();
  renderBraceletShowcaseCard();

  const currentPreviewKey = getBraceletShowcaseRenderKey();
  braceletShowcaseRenderKey = currentPreviewKey;
  const heroPreview = document.getElementById('exportHeroPreview');
  const heroLoading = document.getElementById('exportHeroLoading');
  const savedPreviewImage = State.orderDetailMode && State.orderDetailSnapshot
    ? getSavedOrderBraceletPreviewImage(State.orderDetailSnapshot)
    : '';
  if (savedPreviewImage && heroPreview) {
    State.braceletPreviewImage = savedPreviewImage;
    State.braceletPreviewKey = currentPreviewKey;
    heroPreview.src = savedPreviewImage;
    heroPreview.style.display = 'block';
    heroPreview.dataset.previewKey = currentPreviewKey;
    if (heroLoading) heroLoading.style.display = 'none';
  }
  const isPreviewReady = heroPreview && heroPreview.dataset.previewKey === currentPreviewKey && heroPreview.src;

  if (isPreviewReady) {
    if (heroLoading) heroLoading.style.display = 'none';
  } else if (!braceletShowcaseGenerationInFlight) {
    if (heroPreview) heroPreview.style.display = 'none';
    if (heroLoading) heroLoading.style.display = 'block';
  }
  
  // Specs boxes
  DOM.specWristSize.textContent = `${State.wristSize.toFixed(1)} cm`;
  DOM.specLength.textContent = `${(State.wristSize + TOLERANCE_CM).toFixed(1)} cm`;
  
  DOM.specBeadSize.textContent = `${getCurrentBeadSizeMm()}mm`;
  const checkoutSummary = State.orderDetailMode && State.orderDetailSnapshot
    ? buildOrderDetailCheckoutSummary(State.orderDetailSnapshot)
    : rememberCheckoutSummary(buildCheckoutSummary());
  const selectedStoneItems = Array.isArray(checkoutSummary.selectedStoneItems) ? checkoutSummary.selectedStoneItems : [];
  const spacerData = checkoutSummary.spacerData || buildSelectedSpacerOrderData();
  DOM.specBeadsCount.textContent = `${selectedStoneItems.length} เม็ด`;
  renderShippingForm();
  
  // Aggregate stones selected for receipt and meanings
  const aggregatedStones = checkoutSummary.aggregatedStones || {};
  const uniqueStoneIds = normalizeUniqueStoneIds(checkoutSummary.uniqueStoneIds);
  const charmData = checkoutSummary.charmData || buildSelectedCharmOrderData();
  const selectedCharms = Array.isArray(charmData.charms) ? charmData.charms : [];
  
  [].forEach((placedBead) => {
    const key = `${placedBead.stoneId}_${placedBead.size}`;
    uniqueStoneIds.add(placedBead.stoneId);
    
    const stoneData = STONES.find(s => s.id === placedBead.stoneId);
    const price = getStonePriceForSize(stoneData, placedBead.size);
    
    if (aggregatedStones[key]) {
      aggregatedStones[key].count++;
      aggregatedStones[key].totalPrice += price;
    } else {
      aggregatedStones[key] = {
        stoneId: placedBead.stoneId,
        name: stoneData ? stoneData.name : 'Unknown Stone',
        nameTh: stoneData ? stoneData.nameTh : 'หินธรรมชาติ',
        image: stoneData ? stoneData.image : '',
        size: placedBead.size,
        count: 1,
        priceUnit: price,
        totalPrice: price
      };
    }
  });
  
  // Populate billing items list
  DOM.billingItemsList.innerHTML = '';
  let subtotal = 0;
  
  Object.values(aggregatedStones).forEach(item => {
    subtotal += item.totalPrice;
    
    const div = document.createElement('div');
    div.className = 'billing-item';
    
    div.innerHTML = `
      <div class="billing-item-info">
        <div class="billing-item-thumbnail">
          <img class="billing-thumbnail-img" src="${withCatalogImageVersion(item.image, item)}" alt="${item.name}">
        </div>
        <div class="billing-item-name">
          <h5>${item.nameTh} (${item.name})</h5>
          <p>${item.nominalProductSizeMm || item.size}mm x ${item.count} เม็ด${
            Number(item.nominalProductSizeMm) !== Number(item.selectionGroupMm)
              ? ` • group ${item.selectionGroupMm}mm • packing ${item.braceletPackingMm}mm`
              : ''
          }</p>
        </div>
      </div>
      <div class="billing-item-price">฿${item.totalPrice.toLocaleString()}</div>
    `;
    
    DOM.billingItemsList.appendChild(div);
  });

  selectedCharms.forEach((selectedCharm) => {
    subtotal += Number(selectedCharm.price || 0);

    const div = document.createElement('div');
    div.className = 'billing-item';
    div.innerHTML = `
      <div class="billing-item-info">
        <div class="billing-item-thumbnail">
          <img class="billing-thumbnail-img" src="${withCatalogImageVersion(selectedCharm.image, selectedCharm)}" alt="${selectedCharm.nameEn}">
        </div>
        <div class="billing-item-name">
          <h5>${selectedCharm.nameTh} (${selectedCharm.nameEn})</h5>
          <p>${Number(selectedCharm.sizeCm || 0).toFixed(1)} cm (${getCharmFootprintMm(selectedCharm)}mm) x 1 ชิ้น</p>
        </div>
      </div>
      <div class="billing-item-price">฿${Number(selectedCharm.price || 0).toLocaleString()}</div>
    `;

    DOM.billingItemsList.appendChild(div);
  });

  const aggregatedSpacers = spacerData.spacers.reduce((spacerMap, spacer) => {
    const key = `${spacer.spacerId}_${spacer.effectiveLengthMm}`;
    if (!spacerMap[key]) {
      spacerMap[key] = {
        ...spacer,
        count: 0,
        totalPrice: 0
      };
    }
    spacerMap[key].count += 1;
    spacerMap[key].totalPrice += Number(spacer.price || 0);
    return spacerMap;
  }, {});

  Object.values(aggregatedSpacers).forEach((spacer) => {
    subtotal += Number(spacer.totalPrice || 0);

    const div = document.createElement('div');
    div.className = 'billing-item';
    div.innerHTML = `
      <div class="billing-item-info">
        <div class="billing-item-thumbnail">
          <img class="billing-thumbnail-img" src="${withCatalogImageVersion(spacer.image, spacer)}" alt="${spacer.nameEn}">
        </div>
        <div class="billing-item-name">
          <h5>${spacer.nameTh} (${spacer.nameEn})</h5>
          <p>${spacer.displaySizeMm}mm visual / ${spacer.effectiveLengthMm}mm length x ${spacer.count} ชิ้น</p>
        </div>
      </div>
      <div class="billing-item-price">฿${Number(spacer.totalPrice || 0).toLocaleString()}</div>
    `;

    DOM.billingItemsList.appendChild(div);
  });

  const naturalVariationNote = document.createElement('p');
  naturalVariationNote.className = 'billing-natural-variation-note';
  naturalVariationNote.textContent = 'หมายเหตุ สีและลวดลายของหินจริงอาจต่างจากภาพเล็กน้อยตามธรรมชาติและสภาพแสง';
  DOM.billingItemsList.appendChild(naturalVariationNote);
  
  // Use saved order pricing in order-detail mode; otherwise use the current effective discount settings.
  const savedOrderSnapshot = State.orderDetailSnapshot;
  const savedSubtotal = Number(savedOrderSnapshot?.subtotal);
  const savedDiscountPercent = Number(savedOrderSnapshot?.discountPercent);
  const savedDiscountAmount = Number(savedOrderSnapshot?.discountAmount);
  const savedFinalPrice = Number(
    savedOrderSnapshot?.finalPrice ??
    savedOrderSnapshot?.totalPrice ??
    savedOrderSnapshot?.netPrice
  );
  subtotal = Number.isFinite(savedSubtotal) ? savedSubtotal : checkoutSummary.subtotal;
  const discountPercent = Number.isFinite(savedDiscountPercent) ? savedDiscountPercent : checkoutSummary.discountPercent;
  const discount = Number.isFinite(savedDiscountAmount) ? savedDiscountAmount : checkoutSummary.discountAmount;
  const finalPrice = Number.isFinite(savedFinalPrice) ? savedFinalPrice : checkoutSummary.finalPrice;
  
  DOM.priceSubtotal.textContent = `฿${subtotal.toLocaleString()}`;
  DOM.priceSubtotal.style.textDecoration = discount > 0 ? '' : 'none';
  DOM.priceDiscount.textContent = `-฿${discount.toLocaleString()}`;
  
  // Update discount badge text dynamically
  const discountBadge = document.getElementById('priceDiscountBadge');
  if (discountBadge) {
    discountBadge.textContent = `LINE SPECIAL DISCOUNT ${discountPercent}%`;
  }
  const discountBox = discountBadge?.closest('.discount-box');
  if (discountBox) {
    discountBox.style.display = State.showDiscountBanner === false || discountPercent <= 0 || discount <= 0 ? 'none' : '';
  }
  
  DOM.priceTotal.textContent = `฿${finalPrice.toLocaleString()}`;
  
  // Populate charm + stone meanings
  DOM.meaningsList.innerHTML = '';
  buildStep4MeaningEntries(uniqueStoneIds, selectedCharms).forEach((entry) => {
    DOM.meaningsList.appendChild(createMeaningItemElement(entry));
  });

  // The callback hold keeps the customer shell hidden until this real preview
  // work completes. Do not expose a partial Step 4 and replace it later.
  if (isPreviewReady) {
    return;
  }

  braceletShowcaseGenerationInFlight = true;
  try {
    await generateImageExports(subtotal, discount, finalPrice, aggregatedStones, uniqueStoneIds, currentPreviewKey);
  } catch (e) {
    console.error("Canvas compilation failed", e);
    renderBraceletShowcaseFallback(currentPreviewKey);
  } finally {
    braceletShowcaseGenerationInFlight = false;
  }
}

function buildDesignConfigurationCode() {
  const selectedStoneItems = getSelectedStoneItems();
  const selectedSpacerItems = getSelectedSpacerItems();
  const designData = {
    w: State.wristSize,
    b: State.beadSize,
    n: State.ownerName,
    c: normalizeSelectedCharmIds(State.selectedCharmIds),
    s: selectedStoneItems.map((stone) => ({ i: stone.stoneId, z: stone.size })),
    p: selectedSpacerItems.map((spacer) => ({ i: spacer.id, l: spacer.effectiveLengthMm })),
    l: State.selectedStones.map((item) => serializeSelectedLoopItem(item)),
    v: normalizeVisualVariantIndex(State.pearlVariantCursor) ?? 0
  };

  return btoa(unescape(encodeURIComponent(JSON.stringify(designData))));
}

function getSavedOrderBraceletPreviewImage(order = {}) {
  order = normalizeSavedOrder(order) || {};
  const candidates = [
    order.braceletPreviewImage,
    order.braceletPreviewDataUrl,
    order.braceletPreviewSnapshot,
    order.checkoutSummary?.braceletPreviewImage,
    order.checkoutSummary?.braceletPreviewDataUrl,
    order.checkoutSummary?.braceletPreviewSnapshot
  ];
  return candidates.find((value) => typeof value === 'string' && value.startsWith('data:image/')) || '';
}

function getCurrentBraceletPreviewImage() {
  const currentPreviewKey = State.currentStep === 4 ? getBraceletShowcaseRenderKey() : '';
  if (
    typeof State.braceletPreviewImage === 'string' &&
    State.braceletPreviewImage.startsWith('data:image/') &&
    (!currentPreviewKey || State.braceletPreviewKey === currentPreviewKey)
  ) {
    return State.braceletPreviewImage;
  }

  const heroPreview = document.getElementById('exportHeroPreview');
  const previewSrc = heroPreview?.src || '';
  if (
    previewSrc.startsWith('data:image/') &&
    (!currentPreviewKey || heroPreview?.dataset.previewKey === currentPreviewKey)
  ) {
    State.braceletPreviewImage = previewSrc;
    State.braceletPreviewKey = currentPreviewKey;
    return previewSrc;
  }

  return '';
}

function createCompactBraceletPreviewDataUrl(sourceDataUrl, targetSize = 420) {
  if (typeof sourceDataUrl !== 'string' || !sourceDataUrl.startsWith('data:image/')) {
    return Promise.resolve('');
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const sourceWidth = img.naturalWidth || img.width || targetSize;
      const sourceHeight = img.naturalHeight || img.height || targetSize;
      const scale = Math.min(targetSize / sourceWidth, targetSize / sourceHeight, 1);
      const width = Math.max(1, Math.round(sourceWidth * scale));
      const height = Math.max(1, Math.round(sourceHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(sourceDataUrl);
        return;
      }
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const webpDataUrl = canvas.toDataURL('image/webp', 0.86);
      resolve(webpDataUrl.startsWith('data:image/webp') ? webpDataUrl : canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve('');
    img.src = sourceDataUrl;
  });
}

async function rememberBraceletPreviewImage(sourceDataUrl) {
  const compactPreview = await createCompactBraceletPreviewDataUrl(sourceDataUrl);
  if (compactPreview) {
    State.braceletPreviewImage = compactPreview;
    State.braceletPreviewKey = getBraceletShowcaseRenderKey();
  }
  return compactPreview;
}

async function ensureBraceletPreviewImage(timeoutMs = 1800) {
  const existingPreview = getCurrentBraceletPreviewImage();
  if (existingPreview) return existingPreview;

  if (State.currentStep === 4 && !braceletShowcaseGenerationInFlight) {
    const summary = getEffectiveCheckoutSummary(buildCheckoutSummary());
    const uniqueStoneIds = normalizeUniqueStoneIds(summary.uniqueStoneIds);
    const previewKey = braceletShowcaseRenderKey || getBraceletShowcaseRenderKey();
    braceletShowcaseRenderKey = previewKey;
    braceletShowcaseGenerationInFlight = true;
    try {
      await generateImageExports(
        summary.subtotal,
        summary.discountAmount,
        summary.finalPrice,
        summary.aggregatedStones || {},
        uniqueStoneIds,
        previewKey
      );
    } catch (error) {
      console.warn('Unable to generate bracelet preview snapshot before saving order', error);
    } finally {
      braceletShowcaseGenerationInFlight = false;
    }
  }

  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    const readyPreview = getCurrentBraceletPreviewImage();
    if (readyPreview) return readyPreview;
    await new Promise((resolve) => window.setTimeout(resolve, 100));
  }

  return '';
}

function buildCurrentOrderPayload(overrides = {}) {
  ensureCurrentDesignMatchesBeadSize();
  const pricing = getEffectiveCheckoutSummary(buildCheckoutSummary());
  const charmData = pricing.charmData || buildCharmOrderDataFromItems(pricing.itemizedBilling || pricing.braceletSequence || []);
  const spacerData = pricing.spacerData || buildSpacerOrderDataFromItems(pricing.itemizedBilling || pricing.braceletSequence || []);
  const shippingInfo = getShippingInfoSnapshot({ trimValues: true });
  const selectedStoneItems = Array.isArray(pricing.selectedStoneItems) ? pricing.selectedStoneItems : [];
  const braceletPreviewImage = getCurrentBraceletPreviewImage();

  return {
    customerName: State.ownerName || "Khun Guest",
    lineUserId: State.lineUserId || '',
    wristSize: State.wristSize,
    beadSize: State.beadSize,
    totalBeads: selectedStoneItems.length,
    beads: selectedStoneItems.map((stone) => {
      const stoneData = STONES.find((entry) => entry.id === stone.stoneId);
      const sizeMetadata = getStoneSizeMetadata(stoneData, stone.size);
      return {
        stoneId: stone.stoneId,
        name: stoneData ? stoneData.name : 'Unknown Stone',
        nameTh: stoneData ? stoneData.nameTh : 'หินธรรมชาติ',
        color: stoneData ? stoneData.color : '#E2E8F0',
        image: stoneData ? stoneData.image : '',
        size: stone.size,
        selectionGroupMm: sizeMetadata.selectionGroupMm,
        nominalProductSizeMm: sizeMetadata.nominalProductSizeMm,
        braceletPackingMm: sizeMetadata.braceletPackingMm
      };
    }),
    stoneVariants: createStoneVariantPayload(pricing.aggregatedStones),
    subtotal: pricing.subtotal,
    discountPercent: pricing.discountPercent,
    discountAmount: pricing.discountAmount,
    netPrice: pricing.finalPrice,
    finalPrice: pricing.finalPrice,
    totalPrice: pricing.finalPrice,
    checkoutSummary: {
      subtotal: pricing.subtotal,
      discountPercent: pricing.discountPercent,
      discountAmount: pricing.discountAmount,
      finalPrice: pricing.finalPrice,
      totalPrice: pricing.finalPrice,
      netPrice: pricing.finalPrice
    },
    braceletPreviewImage,
    itemizedBilling: pricing.itemizedBilling,
    braceletSequence: pricing.braceletSequence,
    beadMap: pricing.beadMap,
    selectedCharms: charmData.charms,
    selectedSpacers: spacerData.spacers,
    configurationCode: buildDesignConfigurationCode(),
    shippingInfo,
    recipientName: shippingInfo.recipientName,
    phoneNumber: shippingInfo.phoneNumber,
    addressLine: shippingInfo.addressLine,
    province: shippingInfo.province,
    postalCode: shippingInfo.postalCode,
    ...getAnalyticsOrderFields(),
    ...charmData,
    ...spacerData,
    ...overrides
  };
}

function cleanupStripeReturnParams() {
  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.delete('stripe');
  nextUrl.searchParams.delete('session_id');
  if (nextUrl.searchParams.get('step') === '4') {
    nextUrl.searchParams.delete('step');
  }

  window.history.replaceState({}, document.title, `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
}

function activatePaymentCompletedView(savedOrder = null) {
  State.currentStep = 4;
  State.landingDismissed = true;
  State.paymentCompletedView = true;
  savedOrder = normalizeSavedOrder(savedOrder);

  if (savedOrder && typeof savedOrder === 'object') {
    State.orderDetailSnapshot = savedOrder;
    State.checkoutSummarySnapshot = buildOrderDetailCheckoutSummary(savedOrder);
    if (savedOrder.shippingInfo || savedOrder.recipientName || savedOrder.phoneNumber || savedOrder.addressLine) {
      State.shippingInfo = normalizeShippingInfo(savedOrder.shippingInfo || {
        recipientName: savedOrder.recipientName || '',
        phoneNumber: savedOrder.phoneNumber || '',
        addressLine: savedOrder.addressLine || '',
        province: savedOrder.province || '',
        postalCode: savedOrder.postalCode || ''
      });
    }
  }

  saveState();
  persistLandingDismissed();
}

async function handleStripeReturnIfNeeded() {
  if (IS_UAT_MODE) return;
  const params = new URLSearchParams(window.location.search);
  const stripeState = params.get('stripe');
  if (!stripeState) return;

  State.currentStep = 4;
  State.landingDismissed = true;

  if (stripeState === 'cancel') {
    cleanupStripeReturnParams();
    showToast("Stripe payment cancelled. You can continue from Step 4.");
    return;
  }

  if (stripeState !== 'success') return;

  const sessionId = params.get('session_id');
  if (!sessionId) {
    showToast("Stripe return is missing the checkout session.");
    return;
  }

  const processedKey = `stripe_checkout_processed_${sessionId}`;
  if (localStorage.getItem(processedKey) === 'true') {
    const existingOrders = await getSharedOrders();
    const processedOrder = Array.isArray(existingOrders)
      ? existingOrders.map((order) => normalizeSavedOrder(order)).find((order) => order?.stripeCheckoutSessionId === sessionId)
      : null;
    activatePaymentCompletedView(processedOrder || null);
    void verifyAndTrackMetaPurchase(sessionId);
    void verifyAndTrackTikTokCompletePayment(sessionId);
    cleanupStripeReturnParams();
    showToast("Stripe payment already confirmed.");
    return;
  }

  try {
    const response = await fetch(`/api/stripe/checkout-session?session_id=${encodeURIComponent(sessionId)}`);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || "Unable to verify Stripe payment.");
    }

    if (payload.paymentStatus !== 'paid' || !payload.order || payload.order.stripePaymentStatus !== 'paid') {
      showToast('กำลังยืนยันการชำระเงิน กรุณารอสักครู่');
      return;
    }

    const existingOrders = await getSharedOrders();
    const existingOrder = Array.isArray(existingOrders)
      ? existingOrders.map((order) => normalizeSavedOrder(order)).find((order) => order?.stripeCheckoutSessionId === sessionId)
      : null;
    const shippingInfo = resolveShippingInfoFromCheckoutPayload(payload);
    const phoneNumber = typeof payload.phoneNumber === 'string' && payload.phoneNumber.trim()
      ? payload.phoneNumber.trim()
      : shippingInfo.phoneNumber;
    const persistedShippingInfo = {
      ...shippingInfo,
      phoneNumber
    };
    State.shippingInfo = persistedShippingInfo;
    saveState();
    const shippingDetails = payload.shippingDetails && typeof payload.shippingDetails === 'object'
      ? payload.shippingDetails
      : getShippingDetailsFromInfo(persistedShippingInfo);
    const shippingAddress = shippingDetails?.address || getShippingAddressFromInfo(persistedShippingInfo);
    const savedOrder = existingOrder || normalizeSavedOrder(payload.order);

    activatePaymentCompletedView(savedOrder);
    void verifyAndTrackMetaPurchase(sessionId);
    void verifyAndTrackTikTokCompletePayment(sessionId);
    localStorage.setItem(processedKey, 'true');
    clearStripeOrderPayload(sessionId);
    cleanupStripeReturnParams();
  } catch (error) {
    console.error("Stripe return verification failed", error);
    trackAnalyticsEvent('payment_failed', {
      message: error?.message || String(error || ''),
      stripeCheckoutSessionId: sessionId || ''
    });
    trackAnalyticsEvent('api_error', {
      message: error?.message || String(error || ''),
      source: 'stripe_return'
    });
    showToast(error.message || "Stripe payment verification failed.");
  }
}

async function handleStripeCheckout() {
  if (IS_UAT_MODE) {
    showToast('UAT: checkout and payment are disabled.');
    return;
  }
  if (State.orderDetailMode || State.paymentCompletedView) {
    showToast("This order has already been created.");
    return;
  }
  if (stripeCheckoutInProgress) return;

  const checkoutButton = State.currentStep === 4 ? DOM.btnNext : DOM.btnPayWithStripe;
  if (!checkoutButton) return;

  const originalMarkup = checkoutButton.innerHTML;
  const releaseCheckout = () => {
    stripeCheckoutInProgress = false;
    checkoutButton.disabled = false;
    checkoutButton.removeAttribute('aria-busy');
    checkoutButton.innerHTML = originalMarkup;
  };
  stripeCheckoutInProgress = true;
  checkoutButton.disabled = true;
  checkoutButton.setAttribute('aria-busy', 'true');
  checkoutButton.textContent = '\u0e01\u0e33\u0e25\u0e31\u0e07\u0e1e\u0e32\u0e44\u0e1b\u0e0a\u0e33\u0e23\u0e30\u0e40\u0e07\u0e34\u0e19...';

ensureCurrentDesignMatchesBeadSize({ showToastNotification: true });

  const fitEligibility = getCurrentCheckoutFitEligibility();
  if (!fitEligibility.eligible) {
    showToast(fitEligibility.reason);
    releaseCheckout();
    return;
  }

  if (getSelectedStoneItems().length === 0) {
    releaseCheckout();
    showToast("Bracelet is empty!");
    return;
  }

  const hasLineLogin = await requireLineLoginForCustomization();
  if (!hasLineLogin) {
    releaseCheckout();
    return;
  }

  const canEnterStep4 = await canEnterOperationalStep4();
  if (!canEnterStep4) {
    releaseCheckout();
    return;
  }

  const shippingInfo = validateShippingInfo();
  if (!shippingInfo) {
    releaseCheckout();
    return;
  }

  checkoutButton.disabled = true;
  checkoutButton.textContent = 'กำลังพาไปชำระเงิน...';
  State.landingDismissed = true;
  saveState();

  try {
    await ensureBraceletPreviewImage();
    const checkoutAttemptId = typeof window.crypto?.randomUUID === 'function'
      ? window.crypto.randomUUID()
      : [Date.now(), Math.random().toString(36).slice(2), Math.random().toString(36).slice(2)].join('-');
    const orderPayload = buildCurrentOrderPayload({
      shippingInfo,
      recipientName: shippingInfo.recipientName,
      phoneNumber: shippingInfo.phoneNumber,
      addressLine: shippingInfo.addressLine,
      province: shippingInfo.province,
      postalCode: shippingInfo.postalCode,
      paymentMethod: 'stripe_checkout',
      stripePaymentStatus: 'pending'
    });
    const response = await fetch('/api/stripe/checkout-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin: window.location.origin,
        checkoutAttemptId,
        order: orderPayload
      })
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error || "Unable to create Stripe Checkout session.");
      error.stockIssues = payload.stockIssues || [];
      throw error;
    }

    if (!payload.url) {
      throw new Error("Stripe Checkout session did not include a redirect URL.");
    }

    // Checkout Started is recorded only after Stripe created a session.
    trackCheckoutStarted(payload.id);
    trackMetaInitiateCheckout(payload.id, payload.amountTotal, payload.currency);
    void trackTikTokInitiateCheckout(payload.id, payload.amountTotal, payload.currency);
    rememberStripeOrderPayload(payload.id, orderPayload);
    window.location.assign(payload.url);
  } catch (error) {
    console.error("Stripe checkout creation failed", error);
    if (Array.isArray(error?.stockIssues) && error.stockIssues.length > 0) {
      const issueText = error.stockIssues
        .slice(0, 3)
        .map((issue) => `${issue.name || issue.id} (${issue.requiredQty}/${issue.stockQty})`)
        .join(', ');
      showToast(`\u0E2A\u0E15\u0E47\u0E2D\u0E01\u0E44\u0E21\u0E48\u0E1E\u0E2D: ${issueText} \u0E01\u0E23\u0E38\u0E13\u0E32\u0E1B\u0E23\u0E31\u0E1A\u0E01\u0E33\u0E44\u0E25`);
      releaseCheckout();
      return;
    }
    trackAnalyticsEvent('payment_failed', {
      message: error?.message || String(error || ''),
      source: 'stripe_checkout'
    });
    trackAnalyticsEvent('api_error', {
      message: error?.message || String(error || ''),
      source: 'stripe_checkout'
    });
    releaseCheckout();
    showToast(error.message || "Stripe Checkout could not be started.");
  }
}

function renderBraceletShowcaseCard() {
  const showcaseCard = document.getElementById('braceletShowcaseCard');
  if (!showcaseCard || showcaseCard.dataset.braceletShowcaseReady === '1') return;

  showcaseCard.classList.add('bracelet-showcase-card');
  showcaseCard.innerHTML = `
    <div class="bracelet-showcase-frame">
      <img id="exportHeroPreview" class="bracelet-showcase-image" style="display: none;" alt="Bracelet Preview">
      <span id="exportHeroLoading" class="bracelet-showcase-loading">Generating...</span>
    </div>
  `;
  showcaseCard.dataset.braceletShowcaseReady = '1';
}

function getBraceletShowcaseRenderKey() {
  return JSON.stringify({
    wristSize: State.wristSize,
    beadSize: State.beadSize,
    mixedPlacingSize: State.mixedPlacingSize,
    selectedCharmIds: normalizeSelectedCharmIds(State.selectedCharmIds),
    selectedStones: State.selectedStones.map((item) => getSelectedLoopItemRenderKey(item))
  });
}

function getComponentRenderImageUrl(component) {
  if (!component) return '';
  if (component.type === 'charm') {
    return withCatalogImageVersion(component.image || '', component);
  }
  if (component.type === 'spacer') {
    return withCatalogImageVersion(component.image || '', component);
  }
  if (component.type === 'stone') {
    const stoneData = STONES.find((stone) => stone.id === component.stoneId) || STONES[0];
    return withCatalogImageVersion(component.visualImage || stoneData?.image || '', stoneData);
  }
  return '';
}

function normalizeImageBounds(bounds, sourceWidth, sourceHeight) {
  const safeWidth = Math.max(1, sourceWidth || 0);
  const safeHeight = Math.max(1, sourceHeight || 0);
  const minX = Math.min(Math.max(0, bounds?.minX ?? 0), safeWidth - 1);
  const minY = Math.min(Math.max(0, bounds?.minY ?? 0), safeHeight - 1);
  const maxX = Math.min(Math.max(minX, bounds?.maxX ?? (safeWidth - 1)), safeWidth - 1);
  const maxY = Math.min(Math.max(minY, bounds?.maxY ?? (safeHeight - 1)), safeHeight - 1);
  const width = Math.max(1, maxX - minX + 1);
  const height = Math.max(1, maxY - minY + 1);
  return { minX, minY, maxX, maxY, width, height, sourceWidth: safeWidth, sourceHeight: safeHeight };
}

function detectVisibleImageBounds(image) {
  const sourceWidth = image?.naturalWidth || image?.width || 0;
  const sourceHeight = image?.naturalHeight || image?.height || 0;
  if (!sourceWidth || !sourceHeight) return null;

  // Performance: scan a small analysis canvas instead of the natural-resolution image. Charm and
  // spacer sources are 1000px+ squares; the downscaled scan is far cheaper and the bounds are scaled
  // back into source coordinates, so the rendered placement is unchanged.
  const analysisScale = Math.max(sourceWidth, sourceHeight) > CHARM_BOUNDS_ANALYSIS_MAX_PX
    ? CHARM_BOUNDS_ANALYSIS_MAX_PX / Math.max(sourceWidth, sourceHeight)
    : 1;
  const analysisWidth = Math.max(1, Math.round(sourceWidth * analysisScale));
  const analysisHeight = Math.max(1, Math.round(sourceHeight * analysisScale));
  const canvas = document.createElement('canvas');
  canvas.width = analysisWidth;
  canvas.height = analysisHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  try {
    ctx.clearRect(0, 0, analysisWidth, analysisHeight);
    ctx.drawImage(image, 0, 0, analysisWidth, analysisHeight);
    const { data } = ctx.getImageData(0, 0, analysisWidth, analysisHeight);

    let minX = analysisWidth;
    let minY = analysisHeight;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < analysisHeight; y++) {
      for (let x = 0; x < analysisWidth; x++) {
        const alpha = data[(y * analysisWidth + x) * 4 + 3];
        if (alpha > CHARM_BOUNDS_ALPHA_THRESHOLD) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) {
      return normalizeImageBounds(null, sourceWidth, sourceHeight);
    }

    const scaleX = sourceWidth / analysisWidth;
    const scaleY = sourceHeight / analysisHeight;
    return normalizeImageBounds({
      minX: Math.max(0, Math.floor(minX * scaleX)),
      minY: Math.max(0, Math.floor(minY * scaleY)),
      maxX: Math.min(sourceWidth - 1, Math.max(0, Math.ceil((maxX + 1) * scaleX) - 1)),
      maxY: Math.min(sourceHeight - 1, Math.max(0, Math.ceil((maxY + 1) * scaleY) - 1))
    }, sourceWidth, sourceHeight);
  } catch (error) {
    console.warn('Failed to detect visible charm bounds.', error);
    return null;
  }
}

function getVisibleImageBounds(image, cacheKey = '') {
  const sourceWidth = image?.naturalWidth || image?.width || 0;
  const sourceHeight = image?.naturalHeight || image?.height || 0;
  const fallbackBounds = normalizeImageBounds(null, sourceWidth || 1, sourceHeight || 1);
  if (!sourceWidth || !sourceHeight) {
    return fallbackBounds;
  }

  if (cacheKey && charmVisibleBoundsCache.has(cacheKey)) {
    return charmVisibleBoundsCache.get(cacheKey);
  }

  const detectedBounds = detectVisibleImageBounds(image) || fallbackBounds;
  if (cacheKey) {
    charmVisibleBoundsCache.set(cacheKey, detectedBounds);
  }
  return detectedBounds;
}

// Performance: coalesce a burst of charm/spacer image-bound discoveries into ONE bracelet repaint.
// Only the bracelet canvas is refreshed here - catalog grids and the selection are never rebuilt.
const STEP3_BOUNDS_COALESCE_MS = 120;
let step3BoundsRefreshPending = false;
let step3BoundsRefreshScheduled = false;
function scheduleStep3BoundsRefresh() {
  if (State.currentStep !== 3 || State.orderDetailMode) return;
  step3BoundsRefreshPending = true;
  if (step3BoundsRefreshScheduled) return;
  step3BoundsRefreshScheduled = true;
  window.requestAnimationFrame(() => {
    window.setTimeout(() => {
      step3BoundsRefreshScheduled = false;
      if (!step3BoundsRefreshPending) return;
      step3BoundsRefreshPending = false;
      if (State.currentStep !== 3 || State.orderDetailMode) return;
      try {
        renderBraceletCanvas(createCurrentBraceletResolvedLayout());
      } catch (error) {
        console.warn('Bracelet bounds refresh skipped.', error);
      }
    }, STEP3_BOUNDS_COALESCE_MS);
  });
}
function scheduleCharmVisibleBoundsDetection(imageUrl) {
  if (!imageUrl) return Promise.resolve(null);
  if (charmVisibleBoundsCache.has(imageUrl)) {
    return Promise.resolve(charmVisibleBoundsCache.get(imageUrl));
  }
  if (charmVisibleBoundsPromiseCache.has(imageUrl)) {
    return charmVisibleBoundsPromiseCache.get(imageUrl);
  }

  const pending = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      const bounds = getVisibleImageBounds(img, imageUrl);
      resolve(bounds);
      scheduleStep3BoundsRefresh();
    };
    img.onerror = () => resolve(null);
    img.src = imageUrl;
  }).finally(() => {
    charmVisibleBoundsPromiseCache.delete(imageUrl);
  });

  charmVisibleBoundsPromiseCache.set(imageUrl, pending);
  return pending;
}

function getRotatedBoundsMetrics(bounds, sourceWidth, sourceHeight, rotationRad = 0) {
  const visibleBounds = normalizeImageBounds(bounds, sourceWidth, sourceHeight);
  const corners = [
    { x: visibleBounds.minX, y: visibleBounds.minY },
    { x: visibleBounds.maxX + 1, y: visibleBounds.minY },
    { x: visibleBounds.maxX + 1, y: visibleBounds.maxY + 1 },
    { x: visibleBounds.minX, y: visibleBounds.maxY + 1 }
  ];
  const cos = Math.cos(rotationRad);
  const sin = Math.sin(rotationRad);
  const rotatedCorners = corners.map((point) => ({
    x: point.x * cos - point.y * sin,
    y: point.x * sin + point.y * cos
  }));
  const minX = Math.min(...rotatedCorners.map((point) => point.x));
  const maxX = Math.max(...rotatedCorners.map((point) => point.x));
  const minY = Math.min(...rotatedCorners.map((point) => point.y));
  const maxY = Math.max(...rotatedCorners.map((point) => point.y));

  return {
    minX,
    maxX,
    minY,
    maxY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2
  };
}

function getContactEdgeMetrics(rotatedBoundsMetrics, tuning = DEFAULT_CHARM_RENDER_TUNING) {
  const contactInsetLeftRatio = normalizeCharmContactInset(tuning.contactInsetLeft);
  const contactInsetRightRatio = normalizeCharmContactInset(tuning.contactInsetRight);
  const contactInsetLeftPx = rotatedBoundsMetrics.width * contactInsetLeftRatio;
  const contactInsetRightPx = rotatedBoundsMetrics.width * contactInsetRightRatio;
  const contactMinX = Math.min(
    rotatedBoundsMetrics.maxX,
    rotatedBoundsMetrics.minX + contactInsetLeftPx
  );
  const contactMaxX = Math.max(
    contactMinX + 1,
    rotatedBoundsMetrics.maxX - contactInsetRightPx
  );

  return {
    minX: contactMinX,
    maxX: contactMaxX,
    width: Math.max(1, contactMaxX - contactMinX),
    centerX: (contactMinX + contactMaxX) / 2
  };
}

function getFixedBeeHeartPlacement(frameWidth, frameHeight, sourceWidth, sourceHeight, bounds = null, tuning = DEFAULT_CHARM_RENDER_TUNING) {
  const safeTuning = resolveCharmRenderTuning(tuning);
  const rawVisualScale = Number(tuning?.visualScale);
  const safeVisualScale = Number.isFinite(rawVisualScale)
    ? Math.min(1.4, Math.max(0.1, rawVisualScale))
    : safeTuning.visualScale;
  const maxFrameWidth = frameWidth * safeTuning.maxWidthRatio;
  const maxFrameHeight = frameHeight * safeTuning.maxHeightRatio;

  if (!sourceWidth || !sourceHeight) {
    const scaledWidth = maxFrameWidth * safeVisualScale;
    const scaledHeight = maxFrameHeight * safeVisualScale;
    return {
      width: scaledWidth,
      height: scaledHeight,
      x: (frameWidth - scaledWidth) / 2 + (frameWidth * safeTuning.visualOffsetX),
      y: (frameHeight - scaledHeight) / 2 + (frameHeight * safeTuning.visualOffsetY)
    };
  }

  const visibleBounds = normalizeImageBounds(bounds, sourceWidth, sourceHeight);
  const widthFitScale = maxFrameWidth / visibleBounds.width;
  const heightFitScale = maxFrameHeight / visibleBounds.height;
  const scale = Math.min(widthFitScale, heightFitScale) * safeVisualScale;
  const visibleWidth = visibleBounds.width * scale;
  const visibleHeight = visibleBounds.height * scale;

  return {
    width: sourceWidth * scale,
    height: sourceHeight * scale,
    x: ((frameWidth - visibleWidth) / 2) - (visibleBounds.minX * scale) + (frameWidth * safeTuning.visualOffsetX),
    y: ((frameHeight - visibleHeight) / 2) - (visibleBounds.minY * scale) + (frameHeight * safeTuning.visualOffsetY)
  };
}

function getInlineCharmPlacement(frameWidth, frameHeight, sourceWidth, sourceHeight, bounds = null, tuning = DEFAULT_CHARM_RENDER_TUNING, rotationRad = 0, centerAngle = 0) {
  const safeTuning = resolveCharmRenderTuning(tuning);
  const safeVisualScale = safeTuning.visualScale;
  const safeMaxWidthRatio = safeTuning.maxWidthRatio;
  const safeMaxHeightRatio = safeTuning.maxHeightRatio;
  const safeEdgeFitMode = safeTuning.edgeFitMode;
  const safeTargetWidthFillRatio = safeTuning.targetWidthFillRatio;
  const safeOffsetX = safeTuning.visualOffsetX;
  const safeOffsetY = safeTuning.visualOffsetY;
  const maxFrameWidth = frameWidth * safeMaxWidthRatio;
  const maxFrameHeight = frameHeight * safeMaxHeightRatio;

  if (!sourceWidth || !sourceHeight) {
    const scaledWidth = maxFrameWidth * safeVisualScale;
    const scaledHeight = maxFrameHeight * safeVisualScale;
    return {
      width: scaledWidth,
      height: scaledHeight,
      x: (frameWidth - scaledWidth) / 2 + (frameWidth * safeOffsetX),
      y: (frameHeight - scaledHeight) / 2 + (frameHeight * safeOffsetY)
    };
  }

  const rotatedBoundsMetrics = getRotatedBoundsMetrics(bounds, sourceWidth, sourceHeight, rotationRad);
  const contactEdgeMetrics = getContactEdgeMetrics(rotatedBoundsMetrics, safeTuning);
  const widthFitScale = maxFrameWidth / rotatedBoundsMetrics.width;
  const heightFitScale = maxFrameHeight / rotatedBoundsMetrics.height;
  const tangentialFillScale = (maxFrameWidth * safeTargetWidthFillRatio) / contactEdgeMetrics.width;
  const baseScale = safeEdgeFitMode === 'horizontal_fill'
    ? tangentialFillScale
    : Math.min(widthFitScale, heightFitScale);
  const scale = baseScale * safeVisualScale;
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;
  const radialOverflowPx = safeEdgeFitMode === 'horizontal_fill'
    ? Math.max(0, rotatedBoundsMetrics.height * scale - maxFrameHeight)
    : 0;
  const desiredCenterX = frameWidth / 2 + (frameWidth * safeOffsetX) + (Math.cos(centerAngle) * radialOverflowPx / 2);
  const desiredCenterY = frameHeight / 2 + (frameHeight * safeOffsetY) + (Math.sin(centerAngle) * radialOverflowPx / 2);
  const scaledRotatedCenterX = (safeEdgeFitMode === 'horizontal_fill' ? contactEdgeMetrics.centerX : rotatedBoundsMetrics.centerX) * scale;
  const scaledRotatedCenterY = rotatedBoundsMetrics.centerY * scale;
  const cos = Math.cos(-rotationRad);
  const sin = Math.sin(-rotationRad);
  const translatedCenterX = desiredCenterX - (frameWidth / 2) - scaledRotatedCenterX;
  const translatedCenterY = desiredCenterY - (frameHeight / 2) - scaledRotatedCenterY;
  const x = frameWidth / 2 + (translatedCenterX * cos - translatedCenterY * sin);
  const y = frameHeight / 2 + (translatedCenterX * sin + translatedCenterY * cos);

  return {
    width,
    height,
    x,
    y
  };
}

function getCharmRenderPlacement(component, frameWidth, frameHeight, image = null, bounds = null, rotationRad = 0, centerAngle = 0) {
  const sourceWidth = image?.naturalWidth || image?.width || Number(component?.assetWidth) || 0;
  const sourceHeight = image?.naturalHeight || image?.height || Number(component?.assetHeight) || 0;
  if (isApprovedThreadedPendant(component)) {
    // Pendant artwork includes a tall bail above the sellable body. Fit the visible
    // body to its approved visual width before rotating it around the bracelet path;
    // rotation-aware containment made both pendants collapse to roughly 60% width.
    return getApprovedThreadedPendantPlacement(
      frameWidth,
      frameHeight,
      sourceWidth,
      sourceHeight,
      bounds
    );
  }
  if (isHangingSpacerComponent(component)) {
    return getFixedHangingSpacerPlacement(component, frameWidth, frameHeight, sourceWidth, sourceHeight, bounds);
  }
  if (isSlotPlaceableCharmType(component?.charmType)) {
    return getFixedBeeHeartPlacement(frameWidth, frameHeight, sourceWidth, sourceHeight, bounds, component);
  }

  return getInlineCharmPlacement(
    frameWidth,
    frameHeight,
    sourceWidth,
    sourceHeight,
    bounds,
    component,
    rotationRad,
    centerAngle
  );
}

function getApprovedThreadedPendantPlacement(frameWidth, frameHeight, sourceWidth, sourceHeight, bounds = null) {
  const visibleBounds = normalizeImageBounds(bounds, sourceWidth, sourceHeight);
  const scale = frameWidth / visibleBounds.width;
  return {
    width: sourceWidth * scale,
    height: sourceHeight * scale,
    x: (frameWidth / 2) - ((visibleBounds.minX + (visibleBounds.width / 2)) * scale),
    y: (frameHeight / 2) - ((visibleBounds.minY + (visibleBounds.height / 2)) * scale)
  };
}

function getVisibleBoundsPlacement(frameWidth, frameHeight, image = null, bounds = null) {
  const sourceWidth = image?.naturalWidth || image?.width || bounds?.sourceWidth || 0;
  const sourceHeight = image?.naturalHeight || image?.height || bounds?.sourceHeight || 0;

  if (!sourceWidth || !sourceHeight) {
    return {
      width: frameWidth,
      height: frameHeight,
      x: 0,
      y: 0
    };
  }

  const visibleBounds = normalizeImageBounds(bounds, sourceWidth, sourceHeight);
  const scale = Math.min(frameWidth / visibleBounds.width, frameHeight / visibleBounds.height);
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;

  return {
    width,
    height,
    x: ((frameWidth - visibleBounds.width * scale) / 2) - (visibleBounds.minX * scale),
    y: ((frameHeight - visibleBounds.height * scale) / 2) - (visibleBounds.minY * scale)
  };
}

function getContainImagePlacement(frameWidth, frameHeight, image = null) {
  const sourceWidth = image?.naturalWidth || image?.width || 0;
  const sourceHeight = image?.naturalHeight || image?.height || 0;

  if (!sourceWidth || !sourceHeight) {
    return {
      width: frameWidth,
      height: frameHeight,
      x: 0,
      y: 0
    };
  }

  const scale = Math.min(frameWidth / sourceWidth, frameHeight / sourceHeight);
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;

  return {
    width,
    height,
    x: (frameWidth - width) / 2,
    y: (frameHeight - height) / 2
  };
}

function getSpacerRenderFrameSizePx(component, scaleMmToPx, fallbackSizePx = 0) {
  const renderSizeMm = Number(component?.renderSizeMm ?? component?.sizeMm);
  const frameSizePx = Number.isFinite(renderSizeMm) && renderSizeMm > 0
    ? renderSizeMm * scaleMmToPx
    : fallbackSizePx;
  return Math.max(0, frameSizePx);
}

// Asynchronously pre-load render texture images
async function preloadRenderImages(urls) {
  const cache = {};
  const promises = urls.map(url => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        cache[url] = img;
        resolve();
      };
      img.onerror = () => {
        console.error("Failed to preload canvas image:", url);
        resolve();
      };
      img.crossOrigin = "anonymous";
      img.src = url;
    });
  });
  await Promise.all(promises);
  return cache;
}

// Draw the designed bracelet and invoice to canvas
async function generateImageExports(subtotal, discount, finalPrice, aggregatedStones, uniqueStoneIds, previewKey = '') {
  const receiptDiscountPercent = subtotal > 0 ? Math.round((discount / subtotal) * 100) : 0;
  const safeUniqueStoneIds = normalizeUniqueStoneIds(uniqueStoneIds);
  if (document.fonts?.load) {
    await Promise.all([
      document.fonts.load("400 16px 'Noto Sans Thai'"),
      document.fonts.load("700 16px 'Noto Sans Thai'"),
      document.fonts.load("italic 400 16px 'Noto Sans Thai'")
    ]);
  }

  const resolvedLayout = createCurrentBraceletResolvedLayout();
  const uniqueUrls = [];
  getPlacedResolvedLayoutNodes(resolvedLayout, ['stone', 'spacer', 'charm']).forEach((node) => {
    const imageUrl = getComponentRenderImageUrl(node.component);
    if (imageUrl && !uniqueUrls.includes(imageUrl)) {
      uniqueUrls.push(imageUrl);
    }
  });

  const imageCache = await preloadRenderImages(uniqueUrls);

  // 1. Hero Shot (1080x1080)
  const heroCanvas = document.createElement("canvas");
  heroCanvas.width = 1080;
  heroCanvas.height = 1080;
  const ctx = heroCanvas.getContext("2d");

  // Transparent canvas background; the showcase frame provides the neutral surface.
  ctx.clearRect(0, 0, 1080, 1080);

  const cx = 540;
  const cy = 540;
  const rCanvas = 360;

  const heroNodes = projectResolvedLayoutToCircle(resolvedLayout, {
    centerX: cx,
    centerY: cy,
    radiusPx: rCanvas,
    componentTypes: ['stone', 'spacer', 'charm']
  });

  heroNodes.forEach((node) => {
    const bx = node.renderCenterX;
    const by = node.renderCenterY;
    const component = node.component;
    const bRadiusPx = node.renderRadiusPx;
    const imgUrl = getComponentRenderImageUrl(component);
    const imgObj = imageCache[imgUrl];
    const renderComponent = getHangingSpacerPreviewComponent(component);
    const isThreadedPendant = isApprovedThreadedPendant(component);
    const charmFrame = (component.type === 'charm' || isHangingSpacerComponent(component))
      ? getCharmRenderFrameDimensions(renderComponent, node.renderScalePxPerMm || 0)
      : null;
    const charmBounds = imgObj && charmFrame ? getVisibleImageBounds(imgObj, imgUrl) : null;
    const charmPlacement = imgObj && charmFrame
      ? getCharmRenderPlacement(renderComponent, charmFrame.widthPx, charmFrame.heightPx, imgObj, charmBounds, node.renderRotationRad, node.centerAngle)
      : null;
    const pendantInsetPx = isThreadedPendant && charmPlacement
      ? getPendantAttachmentAnchorInsetPx({
        placementHeightPx: charmPlacement.height,
        sourceHeightPx: charmBounds?.sourceHeight,
        visibleHeightPx: charmBounds?.height,
        anchorFromTopRatio: component.attachmentAnchorFromTopRatio
      })
      : 0;
    const outwardOffsetPx = isThreadedPendant
      ? Math.max(0, (
        charmBounds
          ? charmPlacement.height * (charmBounds.height / charmBounds.sourceHeight) / 2
          : charmPlacement.height / 2
      ) - pendantInsetPx)
      : ((component.type === 'charm' || isHangingSpacerComponent(component))
      ? getCharmOutwardOffsetPx(renderComponent, node.renderScalePxPerMm || 0)
      : 0);
    const renderCenterX = bx + (Math.cos(node.centerAngle) * outwardOffsetPx);
    const renderCenterY = by + (Math.sin(node.centerAngle) * outwardOffsetPx);

    ctx.save();
    ctx.translate(renderCenterX, renderCenterY);
    ctx.rotate(node.renderRotationRad); // Rotate to face outward

    if (component.type === 'charm' || isHangingSpacerComponent(component)) {
      if (imgObj) {
        const isHangingSpacer = isHangingSpacerComponent(component);
        const charmFrameWidthPx = charmFrame.widthPx;
        const charmFrameHeightPx = charmFrame.heightPx;
        const placement = charmPlacement;
        const useCharmClip = !isHangingSpacer && !isThreadedPendant && component.edgeFitMode !== 'horizontal_fill';
        ctx.save();
        if (useCharmClip) {
          ctx.beginPath();
          ctx.rect(-charmFrameWidthPx / 2, -charmFrameHeightPx / 2, charmFrameWidthPx, charmFrameHeightPx);
          ctx.clip();
        }
        ctx.drawImage(
          imgObj,
          -charmFrameWidthPx / 2 + placement.x,
          -charmFrameHeightPx / 2 + placement.y,
          placement.width,
          placement.height
        );
        ctx.restore();
      }
    } else if (component.type === 'spacer' && imgObj) {
      const spacerSizePx = getSpacerRenderFrameSizePx(component, node.renderScalePxPerMm || 0, bRadiusPx * 2);
      const halfSpacer = spacerSizePx / 2;
      if (component.spacerShape === 'ball') {
        const spacerBounds = getVisibleImageBounds(imgObj, imgUrl);
        const placement = getVisibleBoundsPlacement(spacerSizePx, spacerSizePx, imgObj, spacerBounds);
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, halfSpacer, 0, 2 * Math.PI);
        ctx.clip();
        ctx.drawImage(
          imgObj,
          -halfSpacer + placement.x,
          -halfSpacer + placement.y,
          placement.width,
          placement.height
        );
        ctx.restore();
      } else {
        const explicitBounds = Array.isArray(component.visualBounds) && component.visualBounds.length > 0
          ? component.visualBounds[0]
          : (imgObj ? getVisibleImageBounds(imgObj, imgUrl) : null);
        const placement = explicitBounds
          ? getVisibleBoundsPlacement(spacerSizePx, spacerSizePx, imgObj, explicitBounds)
          : getContainImagePlacement(spacerSizePx, spacerSizePx, imgObj);
        ctx.drawImage(
          imgObj,
          -halfSpacer + placement.x,
          -halfSpacer + placement.y,
          placement.width,
          placement.height
        );
      }
    } else if (imgObj) {
      const stoneData = STONES.find((stone) => stone.id === component.stoneId);
      const isIrregularStone = APPROVED_IRREGULAR_STONE_IDS.has(component.stoneId)
        || component.renderShape === 'irregular'
        || stoneData?.renderShape === 'irregular';
      const selectedVariantIndex = normalizeVisualVariantIndex(component.visualVariantIndex) ?? 0;
      const irregularBounds = isIrregularStone && Array.isArray(component.visualBounds)
        ? component.visualBounds[selectedVariantIndex] || component.visualBounds[0] || null
        : null;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, bRadiusPx, 0, 2 * Math.PI);
      ctx.clip();
      if (isIrregularStone && irregularBounds) {
        const frameSize = bRadiusPx * 2;
        const placement = getVisibleBoundsPlacement(frameSize, frameSize, imgObj, irregularBounds);
        ctx.drawImage(
          imgObj,
          -frameSize / 2 + placement.x,
          -frameSize / 2 + placement.y,
          placement.width,
          placement.height
        );
      } else {
        const scaleFactor = 1.3;
        const imgSize = bRadiusPx * 2 * scaleFactor;
        ctx.drawImage(imgObj, -imgSize / 2, -imgSize / 2, imgSize, imgSize);
      }
      ctx.restore();
    }

    ctx.restore();
  });

  const heroDataUrl = heroCanvas.toDataURL("image/png");
  const heroPreview = document.getElementById("exportHeroPreview");
  const heroLoading = document.getElementById("exportHeroLoading");
  const btnHero = document.getElementById("btnDownloadHero");

  if (previewKey && braceletShowcaseRenderKey !== previewKey) {
    return;
  }

  await rememberBraceletPreviewImage(heroDataUrl);

  if (heroPreview) {
    heroPreview.src = heroDataUrl;
    heroPreview.style.display = "block";
    heroPreview.dataset.previewKey = previewKey;
  }
  if (heroLoading) {
    heroLoading.style.display = "none";
  }
  if (btnHero) {
    btnHero.disabled = false;
    btnHero.onclick = () => triggerDownload(heroDataUrl, `lucky-colorstone-hero-${State.ownerName || "design"}.png`);
  }

  return;

  // 2. Receipt Image (800x1200)
  const receiptCanvas = document.createElement("canvas");
  receiptCanvas.width = 800;
  receiptCanvas.height = 1200;
  const rCtx = receiptCanvas.getContext("2d");

  // Background
  rCtx.fillStyle = "#FDF5E6";
  rCtx.fillRect(0, 0, 800, 1200);

  // Border outline
  rCtx.strokeStyle = "#E6E6FA";
  rCtx.lineWidth = 6;
  rCtx.strokeRect(20, 20, 760, 1160);

  // Header Title
  rCtx.fillStyle = "#40304D";
  rCtx.font = "700 36px 'Noto Sans Thai'";
  rCtx.textAlign = "center";
  rCtx.fillText("LUCKY.COLORSTONE", 400, 90);

  rCtx.fillStyle = "#8B0000";
  rCtx.font = "700 13px 'Noto Sans Thai'";
  rCtx.fillText("CUSTOM BRACELET ORDER RECEIPT", 400, 125);

  function drawDashedDivider(y) {
    rCtx.strokeStyle = "#B5A9DB";
    rCtx.lineWidth = 1.5;
    rCtx.setLineDash([5, 5]);
    rCtx.beginPath();
    rCtx.moveTo(50, y);
    rCtx.lineTo(750, y);
    rCtx.stroke();
    rCtx.setLineDash([]);
  }

  drawDashedDivider(155);

  // Customer metadata
  rCtx.textAlign = "left";
  rCtx.fillStyle = "#554466";
  rCtx.font = "400 14px 'Noto Sans Thai'";
  const formattedDate = new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  rCtx.fillText(`👤 Customer:  ${State.ownerName || "Khun Guest"}`, 70, 195);
  rCtx.fillText(`📅 Date:           ${formattedDate}`, 70, 225);

  // Specs block card background
  rCtx.fillStyle = "#FFFDF5";
  rCtx.fillRect(70, 260, 660, 75);
  rCtx.strokeStyle = "#E8E1D5";
  rCtx.lineWidth = 1;
  rCtx.strokeRect(70, 260, 660, 75);

  rCtx.textAlign = "center";
  rCtx.fillStyle = "#40304D";
  rCtx.font = "700 14px 'Noto Sans Thai'";
  rCtx.fillText("Wrist Size", 150, 285);
  rCtx.fillText("Length", 310, 285);
  rCtx.fillText("Bead Size", 470, 285);
  rCtx.fillText("Beads Count", 630, 285);

  rCtx.fillStyle = "#8B0000";
  rCtx.font = "700 18px 'Noto Sans Thai'";
  rCtx.fillText(`${State.wristSize.toFixed(1)} cm`, 150, 315);
  rCtx.fillText(`${(State.wristSize + TOLERANCE_CM).toFixed(1)} cm`, 310, 315);
  rCtx.fillText(`${getCurrentBeadSizeMm()}mm`, 470, 315);
  rCtx.fillText(`${getSelectedStoneItems().length} beads`, 630, 315);

  drawDashedDivider(370);

  // Stringing Map Header
  rCtx.textAlign = "center";
  rCtx.fillStyle = "#40304D";
  rCtx.font = "700 15px 'Noto Sans Thai'";
  rCtx.fillText("VISUAL STRINGING MAP (ลำดับการร้อย)", 400, 410);

  const mapY = 465;
  const linearMapNodes = projectResolvedLayoutToLinearMap(resolvedLayout, {
    centerX: 400,
    centerY: mapY,
    availableWidth: 800 - 160,
    maxRadiusPx: 18,
    referenceSizeMm: 6
  });

  linearMapNodes.forEach((node) => {
    const bRad = node.renderRadiusPx;
    const bx = node.renderCenterX;

    const stoneData = STONES.find(s => s.id === node.component.stoneId) || STONES[0];
    const imgUrl = getComponentRenderImageUrl(node.component);
    const imgObj = imageCache[imgUrl];

    rCtx.save();
    rCtx.translate(bx, mapY);

    rCtx.beginPath();
    rCtx.arc(0, 0, bRad, 0, 2 * Math.PI);
    rCtx.fillStyle = stoneData.color || "#E2E8F0";
    rCtx.fill();

    if (imgObj) {
      rCtx.save();
      rCtx.beginPath();
      rCtx.arc(0, 0, bRad, 0, 2 * Math.PI);
      rCtx.clip();
      const scaleFactor = 1.3;
      const imgSize = bRad * 2 * scaleFactor;
      rCtx.drawImage(imgObj, -imgSize / 2, -imgSize / 2, imgSize, imgSize);
      rCtx.restore();
    }

    const sheen = rCtx.createRadialGradient(-bRad * 0.36, -bRad * 0.36, bRad * 0.1, 0, 0, bRad);
    sheen.addColorStop(0, "rgba(255, 255, 255, 0.6)");
    sheen.addColorStop(0.45, "rgba(255, 255, 255, 0.15)");
    sheen.addColorStop(0.85, "rgba(0, 0, 0, 0.3)");
    sheen.addColorStop(1, "rgba(0, 0, 0, 0.7)");
    rCtx.fillStyle = sheen;
    rCtx.beginPath();
    rCtx.arc(0, 0, bRad, 0, 2 * Math.PI);
    rCtx.fill();

    rCtx.restore();
  });

  drawDashedDivider(525);

  // Pricing lines
  rCtx.textAlign = "left";
  rCtx.fillStyle = "#554466";
  rCtx.font = "400 15px 'Noto Sans Thai'";
  rCtx.fillText("Original Subtotal:", 70, 570);
  if (discount > 0) {
    rCtx.fillText(`LINE Special Promotion (${receiptDiscountPercent}% Discount):`, 70, 605);
  }
  
  rCtx.font = "700 20px 'Noto Sans Thai'";
  rCtx.fillStyle = "#40304D";
  rCtx.fillText("Total Net Price:", 70, 650);

  rCtx.textAlign = "right";
  rCtx.font = "400 15px 'Noto Sans Thai'";
  rCtx.fillStyle = "#554466";
  rCtx.fillText(`฿${subtotal.toLocaleString()}`, 730, 570);
  rCtx.fillStyle = "#8B0000";
  if (discount > 0) {
    rCtx.fillText(`-฿${discount.toLocaleString()}`, 730, 605);
  }

  rCtx.font = "700 24px 'Noto Sans Thai'";
  rCtx.fillStyle = "#8B0000";
  rCtx.fillText(`฿${finalPrice.toLocaleString()}`, 730, 650);

  drawDashedDivider(690);

  // Meanings list
  rCtx.textAlign = "left";
  rCtx.fillStyle = "#40304D";
  rCtx.font = "700 16px 'Noto Sans Thai'";
  rCtx.fillText("✨ STONE MEANINGS & METAPHYSICAL BENEFITS", 70, 735);

  let meaningY = 770;
  safeUniqueStoneIds.forEach(id => {
    const stone = STONES.find(s => s.id === id);
    if (stone && meaningY < 1120) {
      rCtx.fillStyle = "#8B0000";
      rCtx.font = "700 14px 'Noto Sans Thai'";
      rCtx.fillText(`• ${stone.nameTh} (${stone.name})`, 70, meaningY);
      
      rCtx.fillStyle = "#554466";
      rCtx.font = "italic 400 12px 'Noto Sans Thai'";
      const desc = `${stone.meaningTh} - ${stone.meaning}`;
      
      const maxTextWidth = 660;
      const words = desc.split(' ');
      let currentLine = '';
      const linesArr = [];
      
      words.forEach(w => {
        const testLine = currentLine ? `${currentLine} ${w}` : w;
        const testWidth = rCtx.measureText(testLine).width;
        if (testWidth > maxTextWidth) {
          linesArr.push(currentLine);
          currentLine = w;
        } else {
          currentLine = testLine;
        }
      });
      if (currentLine) {
        linesArr.push(currentLine);
      }

      meaningY += 20;
      linesArr.forEach(lineStr => {
        rCtx.fillText(lineStr, 85, meaningY);
        meaningY += 18;
      });
      meaningY += 10;
    }
  });

  rCtx.textAlign = "center";
  rCtx.fillStyle = "#9E8DAE";
  rCtx.font = "italic 400 13px 'Noto Sans Thai'";
  rCtx.fillText("Thank you for designing with LUCKY.COLORSTONE!", 400, 1160);

  const receiptDataUrl = receiptCanvas.toDataURL("image/png");
  const receiptPreview = document.getElementById("exportReceiptPreview");
  const receiptLoading = document.getElementById("exportReceiptLoading");
  const btnReceipt = document.getElementById("btnDownloadReceipt");

  receiptPreview.src = receiptDataUrl;
  receiptPreview.style.display = "block";
  receiptLoading.style.display = "none";
  btnReceipt.disabled = false;
  btnReceipt.onclick = () => triggerDownload(receiptDataUrl, `lucky-colorstone-receipt-${State.ownerName || "design"}.png`);
}

function triggerDownload(dataUrl, filename) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function renderBraceletShowcaseFallback(previewKey = '') {
  if (previewKey && braceletShowcaseRenderKey !== previewKey) return;

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  const resolvedLayout = createCurrentBraceletResolvedLayout();
  const nodes = projectResolvedLayoutToCircle(resolvedLayout, {
    centerX: 540,
    centerY: 540,
    radiusPx: 360,
    componentTypes: ['stone', 'spacer', 'charm']
  });

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(181, 169, 219, 0.28)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(540, 540, 360, 0, Math.PI * 2);
  ctx.stroke();

  nodes.forEach((node) => {
    const component = node.component;
    const x = node.renderCenterX;
    const y = node.renderCenterY;
    const radius = Math.max(10, node.renderRadiusPx);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(node.renderRotationRad || 0);

    if (component.type === 'charm' || isHangingSpacerComponent(component)) {
      const frame = getCharmRenderFrameDimensions(component, node.renderScalePxPerMm || 0);
      ctx.fillStyle = '#D7B56D';
      ctx.strokeStyle = '#8B6A2B';
      ctx.lineWidth = 5;
      ctx.fillRect(-frame.widthPx / 2, -frame.heightPx / 2, frame.widthPx, frame.heightPx);
      ctx.strokeRect(-frame.widthPx / 2, -frame.heightPx / 2, frame.widthPx, frame.heightPx);
    } else if (component.type === 'spacer') {
      ctx.fillStyle = component.color || '#D7C7A0';
      ctx.strokeStyle = '#8B7B5B';
      ctx.lineWidth = 4;
      if (component.spacerShape === 'ball') {
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(-radius * 0.45, -radius, radius * 0.9, radius * 2);
        ctx.strokeRect(-radius * 0.45, -radius, radius * 0.9, radius * 2);
      }
    } else {
      ctx.fillStyle = component.color || '#B5A9DB';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  });

  const fallbackDataUrl = canvas.toDataURL('image/png');
  const heroPreview = document.getElementById('exportHeroPreview');
  const heroLoading = document.getElementById('exportHeroLoading');
  const btnHero = document.getElementById('btnDownloadHero');

  rememberBraceletPreviewImage(fallbackDataUrl);

  if (heroPreview) {
    heroPreview.src = fallbackDataUrl;
    heroPreview.style.display = 'block';
    heroPreview.dataset.previewKey = previewKey;
  }
  if (heroLoading) {
    heroLoading.style.display = 'none';
  }
  if (btnHero) {
    btnHero.disabled = false;
    btnHero.onclick = () => triggerDownload(fallbackDataUrl, `lucky-colorstone-hero-${State.ownerName || "design"}.png`);
  }
}

// Submit Order to CRM backend database
async function submitOrderToCRM(showToastNotification = true, overrides = {}) {
  if (IS_UAT_MODE) {
    if (showToastNotification) showToast('UAT: order creation is disabled.');
    return null;
  }
  ensureCurrentDesignMatchesBeadSize({ showToastNotification });

  if (getSelectedStoneItems().length === 0) {
    if (showToastNotification) showToast("Bracelet is empty!");
    return null;
  }

  const hasLineLogin = await requireLineLoginForCustomization();
  if (!hasLineLogin) {
    return null;
  }

  await ensureBraceletPreviewImage();
  const nextOrderPayload = buildCurrentOrderPayload({
    configurationCode: buildDesignConfigurationCode(),
    ...overrides
  });

  if (nextOrderPayload.stripeCheckoutSessionId) {
    const existingOrders = await getSharedOrders();
    const existingOrder = Array.isArray(existingOrders)
      ? existingOrders.find((order) => order?.stripeCheckoutSessionId === nextOrderPayload.stripeCheckoutSessionId)
      : null;
    if (existingOrder) {
      return existingOrder;
    }
  }

  let savedOrder = null;
  try {
    savedOrder = await addSharedOrder(nextOrderPayload);
  } catch (error) {
    if (Array.isArray(error?.stockIssues) && error.stockIssues.length > 0) {
      const issueText = error.stockIssues
        .slice(0, 3)
        .map((issue) => `${issue.name || issue.id} (${issue.requiredQty}/${issue.stockQty})`)
        .join(', ');
      showToast(`\u0E2A\u0E15\u0E47\u0E2D\u0E01\u0E44\u0E21\u0E48\u0E1E\u0E2D: ${issueText} \u0E01\u0E23\u0E38\u0E13\u0E32\u0E1B\u0E23\u0E31\u0E1A\u0E01\u0E33\u0E44\u0E25`);
      trackAnalyticsEvent('checkout_stock_blocked', { source: 'order_create', issues: error.stockIssues });
      return null;
    }
    trackAnalyticsEvent('api_error', {
      message: error?.message || String(error || ''),
      source: 'order_create'
    });
    throw error;
  }
  if (showToastNotification && savedOrder) {
    showToast(`Order ${savedOrder.id} submitted to CRM!`);
  }
  if (savedOrder) {
    trackAnalyticsEvent('order_created', {
      orderId: savedOrder.id,
      converted: true,
      revenue: Number(savedOrder.finalPrice || savedOrder.totalPrice || savedOrder.netPrice || 0),
      paymentMethod: savedOrder.paymentMethod || ''
    });
  }
  return savedOrder;

  const pricing = calculateCurrentOrderPricing();
  const discountPercent = pricing.discountPercent;
  const discount = pricing.discount;
  const netPrice = pricing.netPrice;
  const charmData = pricing.charmData;
  const spacerData = pricing.spacerData;
  const selectedStoneItems = getSelectedStoneItems();
  
  // Design details encoded payload
  const base64Code = buildDesignConfigurationCode();
  
  const orderPayload = {
    customerName: State.ownerName || "Khun Guest",
    lineUserId: State.lineUserId || '',
    wristSize: State.wristSize,
    beadSize: State.beadSize,
    totalBeads: State.selectedStones.length,
    beads: State.selectedStones.map(s => {
      const stoneData = STONES.find(st => st.id === s.stoneId);
      return {
        stoneId: s.stoneId,
        name: stoneData ? stoneData.name : 'Unknown Stone',
        nameTh: stoneData ? stoneData.nameTh : 'หินธรรมชาติ',
        color: stoneData ? stoneData.color : '#E2E8F0',
        image: stoneData ? stoneData.image : '',
        size: s.size
      };
    }),
    subtotal: pricing.subtotal,
    discountPercent: discountPercent,
    discountAmount: discount,
    netPrice: netPrice,
    configurationCode: base64Code,
    ...charmData
  };

  orderPayload.totalBeads = selectedStoneItems.length;
  orderPayload.beads = selectedStoneItems.map((stone) => {
    const stoneData = STONES.find((st) => st.id === stone.stoneId);
    return {
      stoneId: stone.stoneId,
      name: stoneData ? stoneData.name : 'Unknown Stone',
      nameTh: stoneData ? stoneData.nameTh : 'หินธรรมชาติ',
      color: stoneData ? stoneData.color : '#E2E8F0',
      image: stoneData ? stoneData.image : '',
      size: stone.size
    };
  });
  Object.assign(orderPayload, spacerData);

  Object.assign(orderPayload, overrides);

  if (orderPayload.stripeCheckoutSessionId) {
    const existingOrders = await getSharedOrders();
    const existingOrder = Array.isArray(existingOrders)
      ? existingOrders.find((order) => order?.stripeCheckoutSessionId === orderPayload.stripeCheckoutSessionId)
      : null;
    if (existingOrder) {
      return existingOrder;
    }
  }
  
  const order = await addSharedOrder(orderPayload);
  if (showToastNotification && order) {
    showToast(`Order ${order.id} submitted to CRM!`);
  }
  return order;
}

// Generate Formatted LINE Order Message & Redirection
async function handleLineOrder() {
  if (IS_UAT_MODE) {
    showToast('UAT: LINE notifications and order creation are disabled.');
    return;
  }
  // First, submit order to CRM database so it syncs immediately
  const savedOrder = await submitOrderToCRM(false);
  if (!savedOrder) return;
  
  const dateFormatted = DOM.summaryDateText.textContent.replace('Date: ', '');
  const ownerLabel = State.ownerName ? State.ownerName : "Khun Guest";
  const lenCm = State.wristSize + TOLERANCE_CM;
  
  // Aggregate summary
  const lines = [];
  lines.push(`🔮 *LUCKY.COLORSTONE Order* 🔮`);
  lines.push(`Custom Bracelet Designer (LINE LIFF)`);
  lines.push(`----------------------------------`);
  lines.push(`👤 *Customer:* ${ownerLabel}`);
  lines.push(`📅 *Date:* ${dateFormatted}`);
  lines.push(``);
  lines.push(`📏 *Specifications:*`);
  lines.push(`- Wrist Size: ${State.wristSize.toFixed(1)} cm`);
  lines.push(`- Bracelet Length: ${lenCm.toFixed(1)} cm`);
  
  const beadSizeText = `${getCurrentBeadSizeMm()} mm`;
  lines.push(`- Bead Selection: ${beadSizeText}`);
  const charmData = buildSelectedCharmOrderData();
  const spacerData = buildSelectedSpacerOrderData();
  const selectedStoneItems = getSelectedStoneItems();
  lines.push(`- Total Beads: ${selectedStoneItems.length} beads`);
  lines.push(`- ${CUSTOMER_COMPONENT_LABELS.charm}: ${charmData.hasCharm ? charmData.charms.map((charm) => `${charm.nameEn} (${Number(charm.sizeCm || 0).toFixed(1)} cm)`).join(' + ') : `No ${CUSTOMER_COMPONENT_LABELS.charm}`}`);
  lines.push(`- ${CUSTOMER_COMPONENT_LABELS.spacer}: ${spacerData.hasSpacer ? `${spacerData.spacerCount} selected` : `No ${CUSTOMER_COMPONENT_LABELS.spacer}`}`);
  lines.push(``);
  
  // Aggregate items
  lines.push(`💎 *Design Details:*`);
  const counts = {};
  selectedStoneItems.forEach((b) => {
    const key = `${b.stoneId} (${b.size}mm)`;
    counts[key] = (counts[key] || 0) + 1;
  });
  
  Object.entries(counts).forEach(([item, count]) => {
    lines.push(`- ${item} x ${count} beads`);
  });
  charmData.charms.forEach((charm) => {
    lines.push(`- ${charm.nameEn} x 1 ${CUSTOMER_COMPONENT_LABELS.charm}`);
  });
  if (spacerData.hasSpacer) {
    const spacerCounts = spacerData.spacers.reduce((spacerMap, spacer) => {
      const key = `${spacer.nameEn} (${spacer.displaySizeMm}mm visual / ${spacer.effectiveLengthMm}mm length)`;
      spacerMap[key] = (spacerMap[key] || 0) + 1;
      return spacerMap;
    }, {});

    Object.entries(spacerCounts).forEach(([item, count]) => {
      lines.push(`- ${item} x ${count} ${CUSTOMER_COMPONENT_LABELS.spacer}`);
    });
  }
  lines.push(``);
  
  // Pricing
  const pricing = calculateCurrentOrderPricing();
  const totalStonesPrice = pricing.subtotal;
  const discount = pricing.discount;
  const netPrice = pricing.netPrice;
  
  lines.push(`💳 *Pricing Summary:*`);
  lines.push(`Subtotal: ฿${totalStonesPrice.toLocaleString()}`);
  if (discount > 0) {
    lines.push(`LINE Order ${pricing.discountPercent}% Discount: -฿${discount.toLocaleString()}`);
  }
  lines.push(`*Net Total:* ฿${netPrice.toLocaleString()}`);
  lines.push(``);
  
  // Design details encoded payload
  const designData = {
    w: State.wristSize,
    b: State.beadSize,
    n: State.ownerName,
    c: normalizeSelectedCharmIds(State.selectedCharmIds),
    s: selectedStoneItems.map((stone) => ({ i: stone.stoneId, z: stone.size })),
    p: spacerData.spacers.map((spacer) => ({ i: spacer.spacerId, l: spacer.effectiveLengthMm })),
    l: State.selectedStones.map((item) => serializeSelectedLoopItem(item))
  };
  const jsonString = JSON.stringify(designData);
  const base64Code = btoa(unescape(encodeURIComponent(jsonString)));
  
  lines.push(`🔗 *Design Configuration Code:*`);
  lines.push(base64Code);
  lines.push(``);
  lines.push(`Thank you for designing with LUCKY.COLORSTONE! We will verify details and send a confirmation photo shortly.`);
  
  const finalMessage = lines.join('\n');
  console.log("Formed Message:\n", finalMessage);
  
  // Send via LIFF message if inside client
  if (typeof liff !== 'undefined' && liff.isInClient()) {
    liff.sendMessages([
      {
        type: 'text',
        text: finalMessage
      }
    ]).then(() => {
      showToast("Order sent inside LINE chat!");
      setTimeout(() => {
        liff.closeWindow();
      }, 1500);
    }).catch((err) => {
      console.error("LIFF sendMessages failed, fallback to copy/link", err);
      fallbackLineOrder(finalMessage);
    });
  } else {
    // Desktop/Normal browser fallback
    fallbackLineOrder(finalMessage);
  }
}

// Fallback LINE ordering: copy to clipboard and open LINE OA link
function fallbackLineOrder(messageText) {
  // Try clipboard copy
  navigator.clipboard.writeText(messageText)
    .then(() => {
      showToast("Order details copied to clipboard!");
      setTimeout(() => {
        // Open LINE OA URL (sharing text standard command or direct friend link)
        // Add LINE Official Account ID (e.g. @lucky.colorstone)
        const lineOALink = `https://line.me/R/share?text=${encodeURIComponent(messageText)}`;
        window.open(lineOALink, '_blank');
      }, 1200);
    })
    .catch((err) => {
      console.warn("Clipboard copy failed, redirecting straight to LINE share...", err);
      const lineOALink = `https://line.me/R/share?text=${encodeURIComponent(messageText)}`;
      window.open(lineOALink, '_blank');
    });
}

// ==========================================
// 10. Modals & Detail Popups
// ==========================================
let currentModalStone = null;

function configureInfoModal({
  heading,
  image,
  titleTh,
  titleEn,
  meaning
}) {
  DOM.modalStoneName.textContent = heading;
  DOM.modalStoneImg.src = withCatalogImageVersion(image);
  DOM.modalStoneTitleTh.textContent = titleTh;
  DOM.modalStoneTitleEn.textContent = titleEn;
  DOM.modalStoneMeaning.textContent = meaning;
  DOM.modalStonePrice.textContent = '';
  DOM.btnModalAdd.textContent = '';
  DOM.btnModalFillAll.textContent = '';
  DOM.modalStonePrice.style.display = 'none';
  DOM.btnModalAdd.style.display = 'none';
  DOM.btnModalFillAll.style.display = 'none';
}

function isCorruptedThaiModalText(value) {
  const text = String(value || '').trim();
  return text.includes('\uFFFD') || /\?{3,}/.test(text);
}

function formatModalMeaning(thaiText, englishText, fallbackText) {
  const thai = isCorruptedThaiModalText(thaiText) ? '' : String(thaiText || '').trim();
  const english = String(englishText || '').trim();
  return [thai, english].filter(Boolean).join(' / ') || fallbackText;
}

function openStoneInfoModal(stone) {
  currentModalStone = stone;
  configureInfoModal({
    heading: stone.name,
    image: stone.image,
    titleTh: stone.nameTh,
    titleEn: stone.name,
    meaning: formatModalMeaning(stone.meaningTh, stone.meaning, 'No additional stone details available.')
  });
  DOM.modalStonePrice.textContent = '';
  DOM.btnModalAdd.textContent = '';
  DOM.btnModalFillAll.textContent = '';
  DOM.stoneInfoModal.classList.add('show');
}

function openCharmInfoModal(charm) {
  currentModalStone = null;
  const charmMeta = getCharmDisplayMeta(charm);

  const meaning = formatModalMeaning(charm.meaningTh, charm.meaningEn, 'No additional charm details available.');

  configureInfoModal({
    heading: `${CUSTOMER_COMPONENT_LABELS.charm} Information`,
    image: charm.image,
    titleTh: charmMeta.nameTh,
    titleEn: charmMeta.nameEn,
    meaning,
    priceText: formatDisplayPrice(charm.price),
    showAddButton: false,
    showFillButton: false
  });
  DOM.stoneInfoModal.classList.add('show');
}

function closeStoneInfoModal() {
  const wasStep3InfoHintDemo = step3InfoHintModalOpen;
  step3InfoHintModalOpen = false;
  DOM.stoneInfoModal.classList.remove('show');
  currentModalStone = null;
  if (wasStep3InfoHintDemo && !step3InfoHintAutoClosing) {
    dismissStep3InfoHint({ markSeen: true });
  }
}

function renderInspirationGallery() {
  if (!DOM.inspirationGalleryGrid || DOM.inspirationGalleryGrid.dataset.rendered === 'true') return;

  const styleNames = ['Sweet Heart', 'Lucky Dragon', 'Calm Ocean', 'Joyful Pixiu'];
  INSPIRATION_SAMPLE_IMAGES.slice(0, 4).forEach((src, index) => {
    const card = document.createElement('figure');
    card.className = 'inspiration-gallery-item';
    if (index === 0) card.classList.add('inspiration-gallery-item--sweet-heart');

    const img = document.createElement('img');
    img.src = src;
    img.alt = `${styleNames[index]} bracelet sample`;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => {
      card.classList.add('is-missing');
      img.remove();
    }, { once: true });

    const captionWrap = document.createElement('figcaption');
    captionWrap.className = 'inspiration-gallery-caption';

    const styleName = document.createElement('span');
    styleName.className = 'inspiration-gallery-style-name';
    styleName.textContent = `Style ${String(index + 1).padStart(2, '0')}`;

    const name = document.createElement('span');
    name.className = 'inspiration-gallery-product-name';
    name.textContent = styleNames[index];

    const fallback = document.createElement('figcaption');
    fallback.className = 'inspiration-gallery-fallback';
    fallback.textContent = 'Image unavailable';

    card.appendChild(img);
    captionWrap.appendChild(styleName);
    captionWrap.appendChild(name);
    card.appendChild(captionWrap);
    card.appendChild(fallback);
    DOM.inspirationGalleryGrid.appendChild(card);
  });

  DOM.inspirationGalleryGrid.dataset.rendered = 'true';
}

function openInspirationGallery() {
  renderInspirationGallery();
  if (inspirationGalleryCloseTimer) {
    window.clearTimeout(inspirationGalleryCloseTimer);
    inspirationGalleryCloseTimer = null;
  }
  DOM.inspirationGalleryModal?.classList.remove('is-closing');
  DOM.inspirationGalleryModal?.classList.add('show');
  DOM.inspirationGalleryModal?.setAttribute('aria-hidden', 'false');
}

function closeInspirationGallery() {
  if (!DOM.inspirationGalleryModal?.classList.contains('show')) return;
  DOM.inspirationGalleryModal?.setAttribute('aria-hidden', 'true');
  DOM.inspirationGalleryModal?.classList.add('is-closing');
  const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  inspirationGalleryCloseTimer = window.setTimeout(() => {
    DOM.inspirationGalleryModal?.classList.remove('show', 'is-closing');
    inspirationGalleryCloseTimer = null;
  }, prefersReducedMotion ? 0 : 220);
}

function setupModalEvents() {
  DOM.btnModalClose.addEventListener('click', closeStoneInfoModal);
  
  DOM.stoneInfoModal.addEventListener('click', (e) => {
    if (e.target === DOM.stoneInfoModal) {
      closeStoneInfoModal();
    }
  });

  DOM.btnInspirationGallery?.addEventListener('click', openInspirationGallery);
  DOM.btnInspirationGalleryClose?.addEventListener('click', closeInspirationGallery);
  DOM.btnInspirationGalleryBottomClose?.addEventListener('click', closeInspirationGallery);
  DOM.inspirationGalleryModal?.addEventListener('click', (e) => {
    if (e.target === DOM.inspirationGalleryModal) {
      closeInspirationGallery();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && DOM.inspirationGalleryModal?.classList.contains('show')) {
      closeInspirationGallery();
    }
  });
}

// Toast Helper
let toastTimer = null;
function showToast(message, duration = 2500) {
  const toast = DOM.toastMessage;
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('show');
  
  toastTimer = window.setTimeout(() => {
    toast.classList.remove('show');
    toastTimer = null;
  }, duration);
}

// Custom Confirmation Dialog Helper
function showCustomConfirm(message, title = "Confirm") {
  return new Promise((resolve) => {
    DOM.confirmModalTitle.textContent = title;
    DOM.confirmModalMessage.textContent = message;
    DOM.confirmModal.classList.add('show');

    const cleanUp = (value) => {
      DOM.confirmModal.classList.remove('show');
      DOM.btnConfirmOK.removeEventListener('click', onOK);
      DOM.btnConfirmCancel.removeEventListener('click', onCancel);
      DOM.btnConfirmClose.removeEventListener('click', onCancel);
      DOM.confirmModal.removeEventListener('click', onBackdrop);
      resolve(value);
    };

    const onOK = () => cleanUp(true);
    const onCancel = () => cleanUp(false);
    const onBackdrop = (e) => {
      if (e.target === DOM.confirmModal) {
        cleanUp(false);
      }
    };

    DOM.btnConfirmOK.addEventListener('click', onOK);
    DOM.btnConfirmCancel.addEventListener('click', onCancel);
    DOM.btnConfirmClose.addEventListener('click', onCancel);
    DOM.confirmModal.addEventListener('click', onBackdrop);
  });
}




