(() => {
  'use strict';

  const AUTH_KEY = 'zemin_auth_v8';
  const HOMES_KEY = 'zemin_homes_v8';
  const PREFS_KEY = 'zemin_prefs_v8';
  const PBKDF2_ITER = 120000;
  const MAX_HOMES = 12;
  const TILE_LRU_MAX = 128;
  const RISK_OPACITY = 0.60;
  const COS_ANKARA = Math.cos(39.86 * Math.PI / 180);
  const M_PER_DEG_LAT = 111132;
  const M_PER_DEG_LON = 111320 * COS_ANKARA;
  const AVIF_1PX = 'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAIQAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAQAAAAEAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAKW1kYXQSAAoIGAAGiAhoNCAyExlHh4Yhh5555oAAAJBAyRxhQr4=';

  const Z_META = [
    {
      label: '5/5 Çok Sağlam Kaya',
      short: '5/5 Çok Sağlam',
      bg: '#16754D',
      fg: '#ffffff',
      rgb: [22, 117, 77],
      summary: 'Sert temel anakayası; depremde en az sarsılır, zemin yumuşaması beklenmez.'
    },
    {
      label: '4/5 Sağlam Kaya',
      short: '4/5 Sağlam Kaya',
      bg: '#8BC875',
      fg: '#111113',
      rgb: [139, 200, 117],
      summary: 'Sağlam kireçtaşı ve pekişmiş kaya sırtı; deprem sarsıntısı düşük, güvenilir zemin.'
    },
    {
      label: '3/5 Killi Toprak',
      short: '3/5 Killi Toprak',
      bg: '#EED054',
      fg: '#111113',
      rgb: [238, 208, 84],
      summary: 'Ankara Kili kuşağı; su alınca şişme-büzülme riskine karşı bina çevresi drenaj ve güçlü temel önemlidir.'
    },
    {
      label: '2/5 Yumuşak Vadi',
      short: '2/5 Yumuşak Vadi',
      bg: '#D4752B',
      fg: '#111113',
      rgb: [212, 117, 43],
      summary: 'Vadi dolgusu (alüvyon); kayaya göre daha çok sarsılır, temel ve bodrum su yalıtımı önemlidir.'
    },
    {
      label: '1/5 Eski Dere Yatağı',
      short: '1/5 Dere Yatağı',
      bg: '#7C275E',
      fg: '#ffffff',
      rgb: [124, 39, 94],
      summary: 'Eski akarsu çökeli; depremde yumuşama ve su baskını riski yüksek, yeni yönetmelikli temel ve drenaj şart.'
    }
  ];

  const SIV_LABELS = ['Çok Düşük', 'Düşük (Etütle Teyit)', 'Yüksek Yatkınlık (Etüt Şart)'];

  const safeStorage = {
    get(k) {
      try { return window.localStorage.getItem(k); } catch (_) { return null; }
    },
    set(k, v) {
      try { window.localStorage.setItem(k, v); return true; } catch (_) { return false; }
    },
    remove(k) {
      try { window.localStorage.removeItem(k); } catch (_) {}
    }
  };

  let IS_STANDALONE = true;
  try { IS_STANDALONE = (window.self === window.top); } catch (_) { IS_STANDALONE = false; }

  const REDUCED_MOTION = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // DOM References
  const $ = (id) => document.getElementById(id);
  const authGate = $('authGate');
  const authForm = $('authForm');
  const authInput = $('authInput');
  const authSubmit = $('authSubmit');
  const authError = $('authError');
  const appRoot = $('appRoot');
  const viewport = $('mapViewport');
  const canvas = $('mapCanvas');
  const loadingVeil = $('loadingVeil');
  const loaderRing = $('loaderRing');
  const loadingText = $('loadingText');
  const btnRetryLoad = $('btnRetryLoad');
  const btnStreet = $('btnStreet');
  const btnSat = $('btnSat');
  const btnIn = $('btnIn');
  const btnOut = $('btnOut');
  const btnReset = $('btnReset');
  const btnSearchToggle = $('btnSearchToggle');
  const searchPanel = $('searchPanel');
  const searchInput = $('searchInput');
  const btnSearchClear = $('btnSearchClear');
  const btnSearchClose = $('btnSearchClose');
  const searchResults = $('searchResults');
  const mapToast = $('mapToast');
  const scaleLine = $('scaleLine');
  const scaleLabel = $('scaleLabel');
  const drawer = $('sideDrawer');
  const backdrop = $('sheetBackdrop');
  const heading = $('sheetHeading');
  const sheetHdr = $('sheetHeader');
  const btnCloseSheet = $('btnCloseSheet');
  const btnOpenInsp = $('btnOpenInsp');
  const btnOpenLayers = $('btnOpenLayers');
  const btnOpenGuide = $('btnOpenGuide');
  const layerCountBadge = $('layerCountBadge');
  const btnFav = $('btnFav');
  const btnLock = $('btnLock');
  const cardInsp = $('cardInsp');
  const inspNameEl = $('inspName');
  const inspBadgeEl = $('inspBadge');
  const inspSummaryEl = $('inspSummary');
  const inspSivEl = $('inspSiv');
  const inspElevEl = $('inspElev');
  const inspStreamEl = $('inspStream');
  const inspFloodEl = $('inspFlood');
  const miniNameEl = $('miniName');
  const miniMetaEl = $('miniMeta');
  const miniBadgeEl = $('miniBadge');

  const chkEls = {
    risk: $('chkRisk'),
    fault: $('chkFault'),
    icons: $('chkIcons'),
    collector: $('chkCollector'),
    stream: $('chkStream'),
    flood: $('chkFlood')
  };

  // Runtime State
  let ctx = canvas ? canvas.getContext('2d') : null;
  let activePasscode = null;
  let unlocked = false;
  let avifSupported = false;
  let imageUrls = {};

  let coreData = null;
  let detailData = null;
  let detailLoading = false;
  let floodData = null;
  let floodLoading = false;
  let demBytes = null;
  let riskSampler = null;

  let BBOX = [32.615, 39.804, 32.785, 39.918];
  let INSET = [32.656, 39.85, 32.772, 39.91];
  let IMG_W = 2400;
  let IMG_H = 2088;
  let BBOX_W_M = 14510;

  let sortedPlaces = [];
  let normFaults = [];
  let normStreams = [];
  let normCollectors = null;
  let savedHomes = [];

  const layers = {
    risk: true,
    fault: true,
    icons: true,
    collector: false,
    stream: false,
    flood: false
  };

  const imgs = {};
  const ready = {};
  const requested = {};
  let activeBase = 'streets';
  let liveTilesAvailable = false;
  let liveTileProbed = false;
  const tileCache = new Map();

  const DEFAULT_CAM = { cx: 0.42, cy: 0.44, zoom: 1.0 };
  let cam = { ...DEFAULT_CAM };
  let selectedGeo = null;
  let selectedPlace = null;
  let selectedFloodCluster = null;
  let selectionLocked = true;
  let hoverScreen = null;
  let lastZoneAccent = null;
  let lastScaleKey = '';

  let cachedW = 360;
  let cachedH = 480;
  let cachedDpr = 1;
  let cachedBg = '#0d0d0f';

  let sceneCanvas = document.createElement('canvas');
  let sceneCtx = sceneCanvas.getContext('2d');
  let sceneDirty = true;
  let rafId = null;
  let isMoving = false;
  let moveIdleTimer = null;
  let pulseStart = 0;
  let pulseRaf = null;
  let sprites = null;
  let spriteDpr = 0;

  let floodClusterCacheKey = '';
  let floodClusterCache = [];
  let renderedFloodClusters = [];
  let renderedPoiHits = [];

  let isDragging = false;
  let dragStart = null;
  let pointers = new Map();
  let pinchStart = null;
  let lastTap = null;
  let tapTimer = null;
  let lastTouchEndAt = 0;
  let hoverRaf = null;
  let pendingHoverEvt = null;
  let toastTimer = null;
  let activeSheet = null;
  let lastSheetTrigger = null;

  // Helpers
  function foldTr(str) {
    return String(str || '')
      .toLocaleLowerCase('tr-TR')
      .replace(/ç/g, 'c')
      .replace(/ğ/g, 'g')
      .replace(/ı/g, 'i')
      .replace(/i̇/g, 'i')
      .replace(/ö/g, 'o')
      .replace(/ş/g, 's')
      .replace(/ü/g, 'u')
      .replace(/â/g, 'a')
      .replace(/î/g, 'i')
      .replace(/û/g, 'u');
  }

  function showToast(msg, durationMs) {
    if (!mapToast) return;
    mapToast.textContent = msg;
    mapToast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { mapToast.hidden = true; }, durationMs || 2800);
  }

  function detectAvif() {
    return new Promise((resolve) => {
      const im = new Image();
      const done = (ok) => { avifSupported = ok; resolve(ok); };
      im.onload = () => done(im.naturalWidth === 1 && im.naturalHeight === 1);
      im.onerror = () => done(false);
      im.src = AVIF_1PX;
    });
  }

  const avifPromise = detectAvif();

  function injectPreload(href) {
    if (!href || document.querySelector(`link[rel="preload"][href="${href}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = href;
    try { link.fetchPriority = 'high'; } catch (_) {}
    document.head.appendChild(link);
  }

  function buildImageUrls() {
    const small = Math.min(window.innerWidth || 1024, window.innerHeight || 1024) <= 768;
    const ext = avifSupported ? 'avif' : 'webp';
    imageUrls = {
      streets: small ? `assets/streets_1200.${ext}` : `assets/streets.${ext}`,
      streetsFallback: small ? 'assets/streets_1200.webp' : 'assets/streets.webp',
      sat: 'assets/sat.jpg',
      insetStreets: 'assets/inset_streets.webp',
      insetSat: 'assets/inset_sat.jpg',
      risk: 'assets/risk.webp'
    };
  }

  // Web Crypto AES-256-GCM Decryption
  async function decryptEncBuffer(arrayBuf, passcode) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error('NO_WEBCRYPTO');
    }
    const u8 = new Uint8Array(arrayBuf);
    if (u8.length < 48 || u8[0] !== 0x5a || u8[1] !== 0x4d || u8[2] !== 0x38 || u8[3] !== 0x01) {
      throw new Error('BAD_HEADER');
    }
    const salt = u8.slice(4, 20);
    const iv = u8.slice(20, 32);
    const ctAndTag = u8.slice(32);
    const enc = new TextEncoder();
    const baseKey = await window.crypto.subtle.importKey(
      'raw',
      enc.encode(passcode),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    const aesKey = await window.crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: PBKDF2_ITER, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
    const plain = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      aesKey,
      ctAndTag
    );
    return JSON.parse(new TextDecoder().decode(plain));
  }

  async function fetchAndDecrypt(url, passcode) {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP_' + res.status);
    const buf = await res.arrayBuffer();
    return decryptEncBuffer(buf, passcode);
  }

  // Preferences & Saved Homes
  function loadPrefs() {
    const raw = safeStorage.get(PREFS_KEY);
    if (!raw) return;
    try {
      const p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        if (p.base === 'streets' || p.base === 'sat') activeBase = p.base;
        if (p.layers && typeof p.layers === 'object') {
          for (const k of Object.keys(layers)) {
            if (typeof p.layers[k] === 'boolean') layers[k] = p.layers[k];
          }
        }
      }
    } catch (_) {}
  }

  function savePrefs() {
    safeStorage.set(PREFS_KEY, JSON.stringify({ base: activeBase, layers }));
  }

  function syncLayerControlsFromState() {
    for (const k of Object.keys(layers)) {
      if (chkEls[k]) chkEls[k].checked = !!layers[k];
    }
    syncLayerCount();
    if (activeBase === 'sat') {
      btnSat.classList.add('active'); btnSat.setAttribute('aria-pressed', 'true');
      btnStreet.classList.remove('active'); btnStreet.setAttribute('aria-pressed', 'false');
    } else {
      btnStreet.classList.add('active'); btnStreet.setAttribute('aria-pressed', 'true');
      btnSat.classList.remove('active'); btnSat.setAttribute('aria-pressed', 'false');
    }
  }

  function syncLayerCount() {
    let n = 0;
    for (const k of Object.keys(layers)) if (layers[k]) n++;
    if (layerCountBadge) layerCountBadge.textContent = String(n);
  }

  function loadSavedHomes() {
    const raw = safeStorage.get(HOMES_KEY);
    if (!raw) { savedHomes = []; return; }
    try {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        savedHomes = arr.filter((h) => h && isFinite(h.lon) && isFinite(h.lat) && typeof h.name === 'string').slice(0, MAX_HOMES);
      }
    } catch (_) { savedHomes = []; }
  }

  function persistSavedHomes() {
    safeStorage.set(HOMES_KEY, JSON.stringify(savedHomes));
  }

  function findSavedNear(lon, lat) {
    let best = -1;
    let bestD = 35;
    for (let i = 0; i < savedHomes.length; i++) {
      const d = distFastM(lon, lat, savedHomes[i].lon, savedHomes[i].lat);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function syncFavButton() {
    if (!btnFav) return;
    if (!selectedGeo || !inBbox(selectedGeo.lon, selectedGeo.lat)) {
      btnFav.setAttribute('aria-pressed', 'false');
      btnFav.disabled = true;
      return;
    }
    btnFav.disabled = false;
    const isSaved = findSavedNear(selectedGeo.lon, selectedGeo.lat) >= 0;
    btnFav.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
    btnFav.setAttribute('aria-label', isSaved ? 'Evlerimden çıkar' : 'Evlerime kaydet');
    btnFav.title = isSaved ? 'Evlerimden çıkar' : 'Evlerime kaydet';
  }

  // Geometry & Coordinate Math
  function inBbox(lon, lat) {
    return lon >= BBOX[0] && lon <= BBOX[2] && lat >= BBOX[1] && lat <= BBOX[3];
  }

  function lonLatToNorm(lon, lat) {
    return [(lon - BBOX[0]) / (BBOX[2] - BBOX[0]), (BBOX[3] - lat) / (BBOX[3] - BBOX[1])];
  }

  function normToLonLat(nx, ny) {
    return [BBOX[0] + nx * (BBOX[2] - BBOX[0]), BBOX[3] - ny * (BBOX[3] - BBOX[1])];
  }

  function distFastM(lon1, lat1, lon2, lat2) {
    const dx = (lon2 - lon1) * M_PER_DEG_LON;
    const dy = (lat2 - lat1) * M_PER_DEG_LAT;
    return Math.hypot(dx, dy);
  }

  function haversineM(lon1, lat1, lon2, lat2) {
    const R = 6371000;
    const rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad;
    const dLon = (lon2 - lon1) * rad;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  function distToLines(lon, lat, lines, ptsKey) {
    if (!Array.isArray(lines) || !lines.length) return Infinity;
    const cosLat = Math.cos(lat * Math.PI / 180);
    let bestFast = Infinity;
    let bestLon = lon;
    let bestLat = lat;
    for (let li = 0; li < lines.length; li++) {
      const item = lines[li];
      const pts = ptsKey ? (item && item[ptsKey]) : item;
      if (!Array.isArray(pts) || pts.length < 2) continue;
      for (let i = 0; i < pts.length - 1; i++) {
        const x1 = pts[i][0], y1 = pts[i][1];
        const x2 = pts[i + 1][0], y2 = pts[i + 1][1];
        const adx = (x2 - x1) * cosLat;
        const ady = y2 - y1;
        const denom = adx * adx + ady * ady;
        const t = denom > 1e-16
          ? Math.max(0, Math.min(1, (((lon - x1) * cosLat) * adx + (lat - y1) * ady) / denom))
          : 0;
        const px = x1 + t * (x2 - x1);
        const py = y1 + t * (y2 - y1);
        const d = distFastM(lon, lat, px, py);
        if (d < bestFast) {
          bestFast = d;
          bestLon = px;
          bestLat = py;
        }
      }
    }
    return isFinite(bestFast) ? haversineM(lon, lat, bestLon, bestLat) : Infinity;
  }

  function fmtDist(m) {
    if (!isFinite(m)) return '—';
    return m >= 1000
      ? `${(m / 1000).toFixed(1).replace('.', ',')}\u00A0km`
      : `${Math.round(m).toLocaleString('tr-TR')}\u00A0m`;
  }

  function fmtTrDate(iso) {
    if (!iso || typeof iso !== 'string') return '';
    const p = iso.split('-');
    return p.length === 3 ? `${p[2]}.${p[1]}.${p[0]}` : iso;
  }

  // 6m 4-bit Packed Risk Raster Sampler (with 160x139 Grid Fallback)
  function buildRiskSamplerFromImage(im) {
    try {
      const rw = im.naturalWidth || IMG_W;
      const rh = im.naturalHeight || IMG_H;
      if (!rw || !rh) return;
      const tmp = document.createElement('canvas');
      tmp.width = rw;
      tmp.height = rh;
      const tctx = tmp.getContext('2d', { willReadFrequently: true });
      if (!tctx) { tmp.width = 0; tmp.height = 0; return; }
      tctx.drawImage(im, 0, 0, rw, rh);
      const data = tctx.getImageData(0, 0, rw, rh).data;
      const total = rw * rh;
      const packed = new Uint8Array((total + 1) >> 1);
      const p0 = Z_META[0].rgb, p1 = Z_META[1].rgb, p2 = Z_META[2].rgb, p3 = Z_META[3].rgb, p4 = Z_META[4].rgb;
      for (let i = 0; i < total; i++) {
        const o = i << 2;
        let z = 15;
        if (data[o + 3] >= 128) {
          const r = data[o], g = data[o + 1], b = data[o + 2];
          let bestZ = 15, bestD = 900;
          let d = (r - p0[0]) ** 2 + (g - p0[1]) ** 2 + (b - p0[2]) ** 2;
          if (d < bestD) { bestD = d; bestZ = 0; }
          d = (r - p1[0]) ** 2 + (g - p1[1]) ** 2 + (b - p1[2]) ** 2;
          if (d < bestD) { bestD = d; bestZ = 1; }
          d = (r - p2[0]) ** 2 + (g - p2[1]) ** 2 + (b - p2[2]) ** 2;
          if (d < bestD) { bestD = d; bestZ = 2; }
          d = (r - p3[0]) ** 2 + (g - p3[1]) ** 2 + (b - p3[2]) ** 2;
          if (d < bestD) { bestD = d; bestZ = 3; }
          d = (r - p4[0]) ** 2 + (g - p4[1]) ** 2 + (b - p4[2]) ** 2;
          if (d < bestD) { bestD = d; bestZ = 4; }
          z = bestZ;
        }
        const bi = i >> 1;
        if ((i & 1) === 0) packed[bi] = (z << 4) | 0x0f;
        else packed[bi] = (packed[bi] & 0xf0) | (z & 0x0f);
      }
      tmp.width = 0;
      tmp.height = 0;
      riskSampler = { w: rw, h: rh, buf: packed };
      if (selectedGeo) refreshInspector(false);
    } catch (_) {
      riskSampler = null;
    }
  }

  function sampleZone6m(lon, lat) {
    if (!riskSampler || !inBbox(lon, lat)) return null;
    const rw = riskSampler.w, rh = riskSampler.h;
    const x = Math.min(rw - 1, Math.max(0, Math.floor((lon - BBOX[0]) / (BBOX[2] - BBOX[0]) * rw)));
    const y = Math.min(rh - 1, Math.max(0, Math.floor((BBOX[3] - lat) / (BBOX[3] - BBOX[1]) * rh)));
    const readPx = (px, py) => {
      const idx = py * rw + px;
      const byte = riskSampler.buf[idx >> 1];
      return (idx & 1) === 0 ? (byte >> 4) : (byte & 0x0f);
    };
    const v = readPx(x, y);
    if (v <= 4) return v;
    for (let rad = 1; rad <= 2; rad++) {
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          const cx = Math.min(rw - 1, Math.max(0, x + dx));
          const cy = Math.min(rh - 1, Math.max(0, y + dy));
          const nv = readPx(cx, cy);
          if (nv <= 4) return nv;
        }
      }
    }
    return null;
  }

  function sampleGrid(lon, lat) {
    if (!detailData || !detailData.grid || !inBbox(lon, lat)) return null;
    const g = detailData.grid;
    const col = Math.min(g.cols - 1, Math.max(0, Math.floor((lon - BBOX[0]) / (BBOX[2] - BBOX[0]) * g.cols)));
    const row = Math.min(g.rows - 1, Math.max(0, Math.floor((BBOX[3] - lat) / (BBOX[3] - BBOX[1]) * g.rows)));
    const i = row * g.cols + col;
    const z = parseInt(g.zone[i], 10);
    const siv = parseInt(g.siv[i], 10);
    return {
      zone: (z >= 0 && z <= 4) ? z : 2,
      geo: g.geo[i] || '',
      siv: (siv >= 0 && siv <= 2) ? siv : 0
    };
  }

  function sampleDem(lon, lat) {
    if (!demBytes || !detailData || !detailData.dem || !inBbox(lon, lat)) return null;
    const d = detailData.dem;
    const col = Math.min(d.cols - 1, Math.max(0, Math.floor((lon - BBOX[0]) / (BBOX[2] - BBOX[0]) * d.cols)));
    const row = Math.min(d.rows - 1, Math.max(0, Math.floor((BBOX[3] - lat) / (BBOX[3] - BBOX[1]) * d.rows)));
    const i = row * d.cols + col;
    if (i < 0 || i >= demBytes.length) return null;
    return d.base_m + demBytes[i] * d.step_m;
  }

  // Vector Pre-normalization for Fast Canvas Rendering
  function buildNormLine(pts) {
    if (!Array.isArray(pts) || pts.length < 2) return null;
    const arr = new Float32Array(pts.length * 2);
    let minX = 1, minY = 1, maxX = 0, maxY = 0;
    for (let i = 0; i < pts.length; i++) {
      const [nx, ny] = lonLatToNorm(pts[i][0], pts[i][1]);
      arr[i * 2] = nx;
      arr[i * 2 + 1] = ny;
      if (nx < minX) minX = nx;
      if (nx > maxX) maxX = nx;
      if (ny < minY) minY = ny;
      if (ny > maxY) maxY = ny;
    }
    return { arr, minX, minY, maxX, maxY };
  }

  function precomputeCoreVectors() {
    if (!coreData) return;
    BBOX = coreData.bbox;
    INSET = coreData.inset_bbox;
    IMG_W = coreData.img_w || 2400;
    IMG_H = coreData.img_h || 2088;
    BBOX_W_M = haversineM(BBOX[0], (BBOX[1] + BBOX[3]) * 0.5, BBOX[2], (BBOX[1] + BBOX[3]) * 0.5);

    // Pre-sort places once (targets first, major neighborhoods ABOVE secondary POIs!)
    const typePri = (p) => {
      if (p.type === 'target') return 0;
      if (p.type === 'neighborhood' && (p.tier || 1) === 1) return 1;
      if (p.type === 'site') return 2;
      if (p.type === 'hospital') return 3;
      if (p.type === 'metro') return 4;
      if (p.type === 'uni') return 5;
      if (p.type === 'mall') return 6;
      if (p.type === 'civic') return 7;
      return 8;
    };

    const mCtx = sceneCtx || ctx;
    sortedPlaces = (coreData.places || []).map((p) => {
      const [nx, ny] = lonLatToNorm(p.lon, p.lat);
      let twTarget = 64, twNb12 = 64, twNb13 = 70, twPoi = 64;
      if (mCtx) {
        mCtx.font = '700 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        twTarget = mCtx.measureText(p.short).width + 12;
        twNb12 = mCtx.measureText(p.short).width + 8;
        mCtx.font = '700 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        twNb13 = mCtx.measureText(p.short).width + 8;
        mCtx.font = '600 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        twPoi = mCtx.measureText(p.short).width + 6;
      }
      return {
        ...p,
        _nx: nx,
        _ny: ny,
        _fold: foldTr(`${p.name} ${p.short}`),
        _twTarget: twTarget,
        _twNb12: twNb12,
        _twNb13: twNb13,
        _twPoi: twPoi
      };
    }).sort((a, b) => {
      const td = (a.tier || 1) - (b.tier || 1);
      if (td !== 0) return td;
      return typePri(a) - typePri(b);
    });

    normFaults = (coreData.fault_lines || []).map(buildNormLine).filter(Boolean);
    const cm = coreData.collectors_major || {};
    normCollectors = {
      major: [
        ...(cm.kutugun_2400 || []),
        ...(cm.mega_2600 || []),
        ...(cm.dogu_2000 || [])
      ].map(buildNormLine).filter(Boolean),
      minor: (cm.other_ge1200 || []).map(buildNormLine).filter(Boolean)
    };
  }

  function precomputeDetailVectors() {
    if (!detailData) return;
    normStreams = (detailData.streams_natural || []).map((s) => {
      const nl = buildNormLine(s.pts);
      return nl ? { ...nl, gc: s.gc || 1 } : null;
    }).filter(Boolean);
    if (detailData.dem && detailData.dem.data) {
      try {
        const bin = atob(detailData.dem.data);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        demBytes = bytes;
      } catch (_) {
        demBytes = null;
      }
    }
  }

  // Lazy Decryption for detail.enc and flood.enc
  async function ensureDetailLoaded() {
    if (detailData || detailLoading || !activePasscode) return;
    detailLoading = true;
    try {
      detailData = await fetchAndDecrypt('assets/detail.enc', activePasscode);
      precomputeDetailVectors();
      if (selectedGeo) refreshInspector(false);
      if (layers.stream) scheduleDraw(true);
    } catch (_) {
      // Retryable on next layer toggle / interaction
    } finally {
      detailLoading = false;
    }
  }

  async function ensureFloodLoaded() {
    if (floodData || floodLoading || !activePasscode) return;
    floodLoading = true;
    try {
      floodData = await fetchAndDecrypt('assets/flood.enc', activePasscode);
      floodClusterCacheKey = '';
      if (selectedGeo) refreshInspector(false);
      if (layers.flood) scheduleDraw(true);
    } catch (_) {
      // Retryable on next toggle
    } finally {
      floodLoading = false;
    }
  }

  // Image Loading with Resilience & Retry
  function updateLoadingVeil() {
    if (!loadingVeil) return;
    const baseReady = (activeBase === 'sat' && ready.sat) || ready.streets || ready.sat;
    if (baseReady && (ready.risk || ready.risk === false)) {
      loadingVeil.style.display = 'none';
      return;
    }
    if (ready.streets === false && !ready.sat) {
      loadingVeil.style.display = 'flex';
      if (loaderRing) loaderRing.hidden = true;
      if (loadingText) loadingText.textContent = 'Harita görseli yüklenemedi. İnternet bağlantınızı kontrol edin.';
      if (btnRetryLoad) btnRetryLoad.hidden = false;
      return;
    }
    loadingVeil.style.display = 'flex';
    if (loaderRing) loaderRing.hidden = false;
    if (loadingText) loadingText.textContent = 'Harita hazırlanıyor…';
    if (btnRetryLoad) btnRetryLoad.hidden = true;
  }

  function ensureImg(key) {
    if (!unlocked || requested[key] || !imageUrls[key]) return;
    requested[key] = true;
    const im = new Image();
    imgs[key] = im;
    let triedFallback = false;

    const onOk = () => {
      ready[key] = true;
      if (key === 'risk') buildRiskSamplerFromImage(im);
      updateLoadingVeil();
      scheduleDraw(true);
    };

    const onFail = () => {
      if (key === 'streets' && !triedFallback && imageUrls.streetsFallback && im.src.endsWith('.avif')) {
        triedFallback = true;
        im.src = imageUrls.streetsFallback;
        return;
      }
      requested[key] = false;
      ready[key] = false;
      updateLoadingVeil();
      if (key === 'risk') showToast('Zemin renk katmanı yüklenemedi.');
      else if (key === 'sat' && activeBase === 'sat') showToast('Uydu görseli yüklenemedi.');
      scheduleDraw(true);
    };

    im.onload = onOk;
    im.onerror = onFail;
    im.src = imageUrls[key];
    if (im.complete && im.naturalWidth > 0) onOk();
  }

  // Deferred Live HD Tiles Probe (zoom >= 1.8) + Online/Offline + 128-tile LRU (no CORS header)
  function probeLiveTiles(force) {
    if (liveTileProbed && !force) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      liveTilesAvailable = false;
      return;
    }
    liveTileProbed = true;
    const p = new Image();
    p.onload = () => {
      liveTilesAvailable = true;
      scheduleDraw(true);
    };
    p.onerror = () => {
      liveTilesAvailable = false;
    };
    p.src = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/15/12456/19363';
  }

  function evictTileLru() {
    while (tileCache.size > TILE_LRU_MAX) {
      const oldestKey = tileCache.keys().next().value;
      const entry = tileCache.get(oldestKey);
      if (entry && entry.img) {
        entry.img.onload = null;
        entry.img.onerror = null;
        entry.img.src = '';
      }
      tileCache.delete(oldestKey);
    }
  }

  function clearAllTiles() {
    for (const entry of tileCache.values()) {
      if (entry && entry.img) {
        entry.img.onload = null;
        entry.img.onerror = null;
        entry.img.src = '';
      }
    }
    tileCache.clear();
  }

  function lon2tile(lon, z) { return Math.floor((lon + 180) / 360 * Math.pow(2, z)); }
  function lat2tile(lat, z) {
    const r = lat * Math.PI / 180;
    return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, z));
  }
  function tile2lon(x, z) { return x / Math.pow(2, z) * 360 - 180; }
  function tile2lat(y, z) {
    const n = Math.PI - 2 * Math.PI * y / Math.pow(2, z);
    return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  }

  function drawLiveHDTiles(targetCtx, vp, cssW, cssH, metersPerPx) {
    if (cam.zoom >= 1.8 && !liveTileProbed) probeLiveTiles(false);
    if (!liveTilesAvailable || metersPerPx > 6.2) return;
    let z = 15;
    if (metersPerPx < 0.7) z = 18;
    else if (metersPerPx < 1.4) z = 17;
    else if (metersPerPx < 3.0) z = 16;

    const [minLon, maxLat] = toGeo(0, 0, vp);
    const [maxLon, minLat] = toGeo(cssW, cssH, vp);
    const cMinLon = Math.max(BBOX[0], minLon), cMaxLon = Math.min(BBOX[2], maxLon);
    const cMinLat = Math.max(BBOX[1], minLat), cMaxLat = Math.min(BBOX[3], maxLat);
    if (cMinLon >= cMaxLon || cMinLat >= cMaxLat) return;

    const tx0 = lon2tile(cMinLon, z), tx1 = lon2tile(cMaxLon, z);
    const ty0 = lat2tile(cMaxLat, z), ty1 = lat2tile(cMinLat, z);
    if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) > 48) return;

    const svc = activeBase === 'streets' ? 'World_Street_Map' : 'World_Imagery';
    targetCtx.save();
    const [bx0, by0] = toScreen(BBOX[0], BBOX[3], vp);
    const [bx1, by1] = toScreen(BBOX[2], BBOX[1], vp);
    targetCtx.beginPath();
    targetCtx.rect(bx0, by0, bx1 - bx0, by1 - by0);
    targetCtx.clip();

    for (let tx = tx0; tx <= tx1; tx++) {
      for (let ty = ty0; ty <= ty1; ty++) {
        const key = `${svc}/${z}/${ty}/${tx}`;
        let entry = tileCache.get(key);
        if (entry) {
          tileCache.delete(key);
          tileCache.set(key, entry);
        } else if (!isMoving) {
          const img = new Image();
          entry = { img, ok: false };
          img.onload = () => {
            entry.ok = true;
            scheduleDraw(true);
          };
          img.onerror = () => {
            img.onload = null;
            img.onerror = null;
            img.src = '';
            tileCache.delete(key);
          };
          img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/${svc}/MapServer/tile/${z}/${ty}/${tx}`;
          tileCache.set(key, entry);
          evictTileLru();
        }
        if (entry && entry.ok) {
          const [sx0, sy0] = toScreen(tile2lon(tx, z), tile2lat(ty, z), vp);
          const [sx1, sy1] = toScreen(tile2lon(tx + 1, z), tile2lat(ty + 1, z), vp);
          targetCtx.drawImage(entry.img, sx0, sy0, sx1 - sx0 + 0.6, sy1 - sy0 + 0.6);
        }
      }
    }
    targetCtx.restore();
  }

  // Viewport, Layout & Camera
  function syncViewportVars() {
    const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    document.documentElement.style.setProperty('--app-h', `${Math.round(vh)}px`);
    const isMob = IS_STANDALONE && window.innerWidth < 1024;
    document.documentElement.classList.toggle('mobile-standalone', isMob);
    document.body.classList.toggle('mobile-standalone', isMob);
    if (window.innerWidth >= 1024 && activeSheet) closeSheet();
  }

  function syncCanvasLayout() {
    syncViewportVars();
    if (!viewport || !canvas) return;
    const rawW = Math.floor(viewport.clientWidth);
    const rawH = Math.floor(viewport.clientHeight);
    const isMobileApp = document.body.classList.contains('mobile-standalone');
    cachedW = Math.max(200, rawW || 360);
    if (isMobileApp) {
      cachedH = Math.max(120, rawH || 360);
      canvas.style.height = '';
    } else if (IS_STANDALONE && window.innerWidth >= 1024) {
      cachedH = Math.max(580, Math.min(860, window.innerHeight - 36));
      canvas.style.height = cachedH + 'px';
    } else {
      cachedH = Math.max(460, Math.min(760, Math.round(cachedW * 0.82)));
      canvas.style.height = cachedH + 'px';
    }
    cachedDpr = Math.min(window.devicePixelRatio || 1, 2);
    cachedBg = getComputedStyle(document.documentElement).getPropertyValue('--background').trim() || '#0d0d0f';

    const pw = Math.round(cachedW * cachedDpr);
    const ph = Math.round(cachedH * cachedDpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    if (sceneCanvas.width !== pw || sceneCanvas.height !== ph) {
      sceneCanvas.width = pw;
      sceneCanvas.height = ph;
    }
    if (!sprites || spriteDpr !== cachedDpr) buildIconSprites(cachedDpr);
    scheduleDraw(true);
  }

  function getViewport(cssW, cssH) {
    const fitScale = Math.max(cssW / IMG_W, cssH / IMG_H);
    const drawW = IMG_W * fitScale * cam.zoom;
    const drawH = IMG_H * fitScale * cam.zoom;
    const ox = cssW * 0.5 - cam.cx * drawW;
    const oy = cssH * 0.5 - cam.cy * drawH;
    return { ox, oy, drawW, drawH, fitScale };
  }

  function clampCam() {
    const fitScale = Math.max(cachedW / IMG_W, cachedH / IMG_H);
    const maxZ = liveTilesAvailable ? 12.0 : 6.5;
    cam.zoom = Math.max(1.0, Math.min(maxZ, cam.zoom));
    const drawW = IMG_W * fitScale * cam.zoom;
    const drawH = IMG_H * fitScale * cam.zoom;
    const halfX = Math.min(0.5, (cachedW * 0.5) / drawW);
    const halfY = Math.min(0.5, (cachedH * 0.5) / drawH);
    cam.cx = Math.max(halfX, Math.min(1 - halfX, cam.cx));
    cam.cy = Math.max(halfY, Math.min(1 - halfY, cam.cy));
  }

  function toScreen(lon, lat, vp) {
    const nx = (lon - BBOX[0]) / (BBOX[2] - BBOX[0]);
    const ny = (BBOX[3] - lat) / (BBOX[3] - BBOX[1]);
    return [vp.ox + nx * vp.drawW, vp.oy + ny * vp.drawH];
  }

  function toGeo(sx, sy, vp) {
    return normToLonLat((sx - vp.ox) / vp.drawW, (sy - vp.oy) / vp.drawH);
  }

  function flyTo(lon, lat, targetZoom) {
    const [nx, ny] = lonLatToNorm(lon, lat);
    cam.cx = nx;
    cam.cy = ny;
    if (targetZoom) cam.zoom = Math.max(cam.zoom, targetZoom);
    clampCam();
    if (cam.zoom >= 1.8 && !liveTileProbed) probeLiveTiles(false);
    scheduleDraw(true);
  }

  // Offscreen Icon Sprites (< 60 KB total at @dpr)
  function drawRoundRect(c, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
  }

  function makeSprite(w, h, ax, ay, dpr, paintFn) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const sc = c.getContext('2d');
    if (sc) {
      sc.setTransform(dpr, 0, 0, dpr, 0, 0);
      sc.translate(ax, ay);
      paintFn(sc);
    }
    return { c, w, h, ax, ay };
  }

  function buildIconSprites(dpr) {
    spriteDpr = dpr;
    sprites = {
      target: makeSprite(28, 32, 14, 27, dpr, (c) => {
        c.beginPath();
        c.moveTo(0, 2);
        c.bezierCurveTo(-10, -8, -11, -22, 0, -24);
        c.bezierCurveTo(11, -22, 10, -8, 0, 2);
        c.closePath();
        c.fillStyle = '#18181b'; c.fill();
        c.lineWidth = 2; c.strokeStyle = '#ffffff'; c.stroke();
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.moveTo(-4.5, -13); c.lineTo(0, -17.5); c.lineTo(4.5, -13);
        c.lineTo(4.5, -8.8); c.lineTo(1.5, -8.8); c.lineTo(1.5, -11.4);
        c.lineTo(-1.5, -11.4); c.lineTo(-1.5, -8.8); c.lineTo(-4.5, -8.8);
        c.closePath(); c.fill();
      }),
      saved: makeSprite(24, 24, 12, 12, dpr, (c) => {
        c.beginPath(); c.arc(0, 0, 9.2, 0, Math.PI * 2);
        c.fillStyle = '#18181b'; c.fill();
        c.lineWidth = 2; c.strokeStyle = '#f59e0b'; c.stroke();
        c.fillStyle = '#fbbf24';
        c.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = (i & 1) === 0 ? 5.2 : 2.3;
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        c.closePath(); c.fill();
      }),
      site: makeSprite(22, 22, 11, 11, dpr, (c) => {
        c.fillStyle = '#0f766e'; c.strokeStyle = '#ffffff'; c.lineWidth = 1.6;
        drawRoundRect(c, -8, -8, 16, 16, 4); c.fill(); c.stroke();
        c.fillStyle = '#ffffff'; c.fillRect(-4, -4.5, 8, 9.5);
        c.fillStyle = '#0f766e';
        c.fillRect(-2.4, -2.8, 1.8, 1.8); c.fillRect(0.6, -2.8, 1.8, 1.8);
        c.fillRect(-2.4, 0.2, 1.8, 1.8); c.fillRect(0.6, 0.2, 1.8, 1.8);
      }),
      metro: makeSprite(22, 22, 11, 11, dpr, (c) => {
        c.beginPath(); c.arc(0, 0, 8, 0, Math.PI * 2);
        c.fillStyle = '#dc2626'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#ffffff'; c.stroke();
        c.fillStyle = '#ffffff'; c.font = '800 10px system-ui, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('M', 0, 0.6);
      }),
      mall: makeSprite(22, 22, 11, 11, dpr, (c) => {
        c.fillStyle = '#4f46e5'; c.strokeStyle = '#ffffff'; c.lineWidth = 1.6;
        drawRoundRect(c, -8, -8, 16, 16, 4); c.fill(); c.stroke();
        c.strokeStyle = '#ffffff'; c.lineWidth = 1.4; c.strokeRect(-3.8, -1.8, 7.6, 6);
        c.beginPath(); c.arc(0, -1.8, 2.2, Math.PI, 0); c.stroke();
      }),
      hospital: makeSprite(22, 22, 11, 11, dpr, (c) => {
        c.fillStyle = '#e11d48'; c.strokeStyle = '#ffffff'; c.lineWidth = 1.6;
        drawRoundRect(c, -8, -8, 16, 16, 4); c.fill(); c.stroke();
        c.fillStyle = '#ffffff'; c.fillRect(-1.5, -4.6, 3, 9.2); c.fillRect(-4.6, -1.5, 9.2, 3);
      }),
      uni: makeSprite(22, 22, 11, 11, dpr, (c) => {
        c.beginPath(); c.arc(0, 0, 8, 0, Math.PI * 2);
        c.fillStyle = '#1d4ed8'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#ffffff'; c.stroke();
        c.fillStyle = '#ffffff';
        c.beginPath(); c.moveTo(-5, -0.5); c.lineTo(0, -3.5); c.lineTo(5, -0.5); c.lineTo(0, 2.5); c.closePath(); c.fill();
        c.fillRect(-2.6, 1.5, 5.2, 2.2);
      }),
      civic: makeSprite(22, 22, 11, 11, dpr, (c) => {
        c.fillStyle = '#475569'; c.strokeStyle = '#ffffff'; c.lineWidth = 1.6;
        drawRoundRect(c, -8, -8, 16, 16, 4); c.fill(); c.stroke();
        c.fillStyle = '#ffffff';
        c.beginPath(); c.moveTo(-4.8, -1.8); c.lineTo(0, -4.9); c.lineTo(4.8, -1.8); c.closePath(); c.fill();
        c.fillRect(-4.2, -1.1, 1.4, 4.4);
        c.fillRect(-0.7, -1.1, 1.4, 4.4);
        c.fillRect(2.8, -1.1, 1.4, 4.4);
        c.fillRect(-5.0, 3.3, 10.0, 1.4);
      }),
      dropSingle: makeSprite(20, 22, 10, 11, dpr, (c) => {
        const s = 0.88;
        c.beginPath();
        c.moveTo(0, -8 * s);
        c.bezierCurveTo(5.5 * s, -1.5 * s, 6.2 * s, 3.5 * s, 0, 6.8 * s);
        c.bezierCurveTo(-6.2 * s, 3.5 * s, -5.5 * s, -1.5 * s, 0, -8 * s);
        c.closePath();
        c.fillStyle = '#0284c7'; c.fill();
        c.lineWidth = 1.4; c.strokeStyle = '#ffffff'; c.stroke();
        c.beginPath(); c.arc(-1.8 * s, 1.4 * s, 1.5 * s, 0, Math.PI * 2);
        c.fillStyle = '#bae6fd'; c.fill();
      })
    };
  }

  function blitSprite(targetCtx, key, x, y) {
    const sp = sprites && sprites[key];
    if (!sp) return;
    targetCtx.drawImage(sp.c, x - sp.ax, y - sp.ay, sp.w, sp.h);
  }

  // 9-arg Source-Cropped drawImage
  function drawCroppedImage(targetCtx, img, dstX, dstY, dstW, dstH, cssW, cssH) {
    const nw = img.naturalWidth, nh = img.naturalHeight;
    if (!nw || !nh || dstW <= 0 || dstH <= 0) return;
    const vx0 = Math.max(0, dstX);
    const vy0 = Math.max(0, dstY);
    const vx1 = Math.min(cssW, dstX + dstW);
    const vy1 = Math.min(cssH, dstY + dstH);
    if (vx1 <= vx0 || vy1 <= vy0) return;
    const sx = ((vx0 - dstX) / dstW) * nw;
    const sy = ((vy0 - dstY) / dstH) * nh;
    const sw = ((vx1 - vx0) / dstW) * nw;
    const sh = ((vy1 - vy0) / dstH) * nh;
    targetCtx.drawImage(img, sx, sy, sw, sh, vx0, vy0, vx1 - vx0, vy1 - vy0);
  }

  function drawHaloText(targetCtx, text, x, y, font, fill, halo, align) {
    targetCtx.font = font;
    targetCtx.textAlign = align || 'center';
    targetCtx.textBaseline = 'middle';
    targetCtx.lineJoin = 'round';
    targetCtx.lineWidth = 3.6;
    targetCtx.strokeStyle = halo;
    targetCtx.strokeText(text, x, y);
    targetCtx.fillStyle = fill;
    targetCtx.fillText(text, x, y);
  }

  function drawWaterDrop(targetCtx, x, y, scale, count, chronic) {
    if (count <= 1 && !chronic && sprites && sprites.dropSingle) {
      blitSprite(targetCtx, 'dropSingle', x, y);
      return;
    }
    targetCtx.save();
    targetCtx.translate(x, y);
    const s = scale;
    if (chronic) {
      targetCtx.beginPath();
      targetCtx.arc(0, 0.5 * s, 9.8 * s, 0, Math.PI * 2);
      targetCtx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
      targetCtx.lineWidth = 2.0;
      targetCtx.stroke();
      targetCtx.beginPath();
      targetCtx.arc(0, 0.5 * s, 7.6 * s, 0, Math.PI * 2);
      targetCtx.strokeStyle = '#ffffff';
      targetCtx.lineWidth = 1.2;
      targetCtx.stroke();
    }
    targetCtx.beginPath();
    targetCtx.moveTo(0, -8 * s);
    targetCtx.bezierCurveTo(5.5 * s, -1.5 * s, 6.2 * s, 3.5 * s, 0, 6.8 * s);
    targetCtx.bezierCurveTo(-6.2 * s, 3.5 * s, -5.5 * s, -1.5 * s, 0, -8 * s);
    targetCtx.closePath();
    targetCtx.fillStyle = chronic ? '#0c4a6e' : (count > 1 ? '#0369a1' : '#0284c7');
    targetCtx.fill();
    targetCtx.lineWidth = 1.4;
    targetCtx.strokeStyle = '#ffffff';
    targetCtx.stroke();
    if (count > 1) {
      targetCtx.fillStyle = '#ffffff';
      targetCtx.font = `bold ${Math.round(9 * s)}px system-ui, sans-serif`;
      targetCtx.textAlign = 'center';
      targetCtx.textBaseline = 'middle';
      targetCtx.fillText(String(count), 0, 1.5 * s);
    } else {
      targetCtx.beginPath();
      targetCtx.arc(-1.8 * s, 1.4 * s, 1.5 * s, 0, Math.PI * 2);
      targetCtx.fillStyle = '#bae6fd';
      targetCtx.fill();
    }
    targetCtx.restore();
  }

  function visibleAtScale(p, metersPerPx) {
    const tr = p.tier || 1;
    if (tr === 1) return true;
    if (tr === 2) return metersPerPx <= 9.5;
    return metersPerPx <= 6.4;
  }

  // Flood Grid-Hash Clustering (Cached by Zoom Band)
  function getFloodClusters(metersPerPx) {
    if (!floodData || !Array.isArray(floodData.flood_points)) return [];
    const clusterPx = metersPerPx < 4.5 ? 10 : metersPerPx < 9.5 ? 16 : 24;
    const cellM = clusterPx * metersPerPx;
    const bandKey = `${clusterPx}_${Math.round(cellM / 5)}`;
    if (floodClusterCacheKey === bandKey) return floodClusterCache;

    const pts = floodData.flood_points;
    const met = floodData.flood_100m_metrics || [];
    const dLon = cellM / M_PER_DEG_LON;
    const dLat = cellM / M_PER_DEG_LAT;
    const buckets = new Map();
    const out = [];

    for (let i = 0; i < pts.length; i++) {
      const f = pts[i];
      const gx = Math.floor((f[0] - BBOX[0]) / dLon);
      const gy = Math.floor((f[1] - BBOX[1]) / dLat);
      const bKey = `${gx},${gy}`;
      let cl = buckets.get(bKey);
      const chronic = !!(met[i] && met[i][1] >= 3);
      if (!cl) {
        cl = {
          lonSum: f[0],
          latSum: f[1],
          lon: f[0],
          lat: f[1],
          n: 1,
          reports: f[4] || 1,
          chronic,
          indices: [i]
        };
        buckets.set(bKey, cl);
        out.push(cl);
      } else {
        cl.n++;
        cl.lonSum += f[0];
        cl.latSum += f[1];
        cl.lon = cl.lonSum / cl.n;
        cl.lat = cl.latSum / cl.n;
        cl.reports += (f[4] || 1);
        if (chronic) cl.chronic = true;
        cl.indices.push(i);
      }
    }
    floodClusterCacheKey = bandKey;
    floodClusterCache = out;
    return out;
  }

  function updateScale(metersPerPx) {
    const choices = [50, 100, 200, 250, 500, 1000, 2000, 3000];
    let m = 1000;
    for (let i = 0; i < choices.length; i++) {
      const px = choices[i] / metersPerPx;
      if (px >= 48 && px <= 130) { m = choices[i]; break; }
    }
    const wPx = Math.max(40, Math.min(140, Math.round(m / metersPerPx)));
    const key = `${m}_${wPx}`;
    if (key === lastScaleKey) return;
    lastScaleKey = key;
    if (scaleLine) scaleLine.style.width = `${wPx}px`;
    if (scaleLabel) scaleLabel.textContent = m >= 1000 ? `${m / 1000} km` : `${m} m`;
  }

  function drawNormLines(targetCtx, list, vp, vMinNx, vMaxNx, vMinNy, vMaxNy, strokeStyle, lineWidth, haloStyle, haloWidth) {
    if (!list || !list.length) return;
    const drawPass = (style, width) => {
      targetCtx.strokeStyle = style;
      targetCtx.lineWidth = width;
      targetCtx.beginPath();
      for (let i = 0; i < list.length; i++) {
        const l = list[i];
        if (l.maxX < vMinNx || l.minX > vMaxNx || l.maxY < vMinNy || l.minY > vMaxNy) continue;
        const a = l.arr;
        targetCtx.moveTo(vp.ox + a[0] * vp.drawW, vp.oy + a[1] * vp.drawH);
        for (let j = 2; j < a.length; j += 2) {
          targetCtx.lineTo(vp.ox + a[j] * vp.drawW, vp.oy + a[j + 1] * vp.drawH);
        }
      }
      targetCtx.stroke();
    };
    if (haloStyle) drawPass(haloStyle, haloWidth);
    drawPass(strokeStyle, lineWidth);
  }

  // Render Static Scene into Offscreen Scene Cache
  function renderScene() {
    if (!sceneCtx) return;
    const cssW = cachedW, cssH = cachedH, dpr = cachedDpr;
    sceneCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sceneCtx.fillStyle = cachedBg;
    sceneCtx.fillRect(0, 0, cssW, cssH);

    if (!ready.streets && !ready.sat) return;

    clampCam();
    const vp = getViewport(cssW, cssH);
    const metersPerPx = BBOX_W_M / vp.drawW;
    updateScale(metersPerPx);

    const vMinNx = (-vp.ox) / vp.drawW;
    const vMaxNx = (cssW - vp.ox) / vp.drawW;
    const vMinNy = (-vp.oy) / vp.drawH;
    const vMaxNy = (cssH - vp.oy) / vp.drawH;

    // 1. Base HD Map (9-arg source-cropped)
    sceneCtx.imageSmoothingEnabled = true;
    sceneCtx.imageSmoothingQuality = isMoving ? 'low' : 'high';
    if (activeBase === 'sat') ensureImg('sat');
    const baseImg = (activeBase === 'sat' && ready.sat) ? imgs.sat : (ready.streets ? imgs.streets : null);
    if (baseImg) drawCroppedImage(sceneCtx, baseImg, vp.ox, vp.oy, vp.drawW, vp.drawH, cssW, cssH);

    // 2. Embedded Z16 Inset
    if (metersPerPx < 10.5) {
      const insetKey = activeBase === 'streets' ? 'insetStreets' : 'insetSat';
      ensureImg(insetKey);
      if (ready[insetKey]) {
        const [ix0, iy0] = toScreen(INSET[0], INSET[3], vp);
        const [ix1, iy1] = toScreen(INSET[2], INSET[1], vp);
        drawCroppedImage(sceneCtx, imgs[insetKey], ix0, iy0, ix1 - ix0, iy1 - iy0, cssW, cssH);
      }
    }

    // 3. Live HD Tiles (deferred probe >= 1.8x, 128 LRU)
    drawLiveHDTiles(sceneCtx, vp, cssW, cssH, metersPerPx);

    // 4. 5-Class Ground Overlay (source-over fast-path during motion -> multiply on idle)
    if (layers.risk && ready.risk) {
      sceneCtx.save();
      if (activeBase === 'streets' && !isMoving) {
        sceneCtx.globalAlpha = RISK_OPACITY;
        sceneCtx.globalCompositeOperation = 'multiply';
      } else {
        sceneCtx.globalAlpha = activeBase === 'streets' ? 0.50 : RISK_OPACITY;
        sceneCtx.globalCompositeOperation = 'source-over';
      }
      drawCroppedImage(sceneCtx, imgs.risk, vp.ox, vp.oy, vp.drawW, vp.drawH, cssW, cssH);
      sceneCtx.restore();
    }

    // 5. Eski Dere Yatağı (default OFF)
    if (layers.stream && normStreams.length) {
      sceneCtx.save();
      sceneCtx.lineCap = 'round';
      sceneCtx.lineJoin = 'round';
      for (let i = 0; i < normStreams.length; i++) {
        const s = normStreams[i];
        if (s.gc === 1 && metersPerPx > 6.5) continue;
        if (s.maxX < vMinNx || s.minX > vMaxNx || s.maxY < vMinNy || s.minY > vMaxNy) continue;
        const w = s.gc >= 3 ? 3.0 : s.gc === 2 ? 1.9 : 1.3;
        const a = s.arr;
        sceneCtx.beginPath();
        sceneCtx.moveTo(vp.ox + a[0] * vp.drawW, vp.oy + a[1] * vp.drawH);
        for (let j = 2; j < a.length; j += 2) {
          sceneCtx.lineTo(vp.ox + a[j] * vp.drawW, vp.oy + a[j + 1] * vp.drawH);
        }
        sceneCtx.strokeStyle = 'rgba(255,255,255,0.84)';
        sceneCtx.lineWidth = w + 2.0;
        sceneCtx.stroke();
        sceneCtx.strokeStyle = '#2563eb';
        sceneCtx.lineWidth = w;
        sceneCtx.stroke();
      }
      sceneCtx.restore();
    }

    // 6. Yer Altı Dereleri (Kapalı) — Single Neutral White-Haloed #0f172a Dashed Style (default OFF)
    if (layers.collector && normCollectors) {
      sceneCtx.save();
      sceneCtx.lineCap = 'round';
      sceneCtx.lineJoin = 'round';
      sceneCtx.setLineDash([7, 5]);
      drawNormLines(sceneCtx, normCollectors.major, vp, vMinNx, vMaxNx, vMinNy, vMaxNy, '#0f172a', 2.6, 'rgba(255,255,255,0.9)', 4.8);
      if (metersPerPx < 9.0) {
        sceneCtx.setLineDash([5, 4]);
        drawNormLines(sceneCtx, normCollectors.minor, vp, vMinNx, vMaxNx, vMinNy, vMaxNy, '#0f172a', 1.6, 'rgba(255,255,255,0.85)', 3.6);
      }
      sceneCtx.restore();
    }

    // 7. Fay Hattı
    const satMode = activeBase === 'sat';
    if (layers.fault && normFaults.length) {
      sceneCtx.save();
      sceneCtx.lineCap = 'round';
      sceneCtx.lineJoin = 'round';
      sceneCtx.setLineDash([10, 6]);
      drawNormLines(sceneCtx, normFaults, vp, vMinNx, vMaxNx, vMinNy, vMaxNy, '#6D28D9', 2.8, 'rgba(255,255,255,0.86)', 5.0);
      sceneCtx.restore();
      const [fx, fy] = toScreen(32.636, 39.873, vp);
      if (fx > 20 && fx < cssW - 20 && fy > 20 && fy < cssH - 20) {
        sceneCtx.save();
        sceneCtx.translate(fx, fy - 10);
        sceneCtx.rotate(-0.62);
        drawHaloText(
          sceneCtx,
          'Fay Hattı',
          0,
          0,
          '700 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          satMode ? '#DDD6FE' : '#5b21b6',
          satMode ? 'rgba(13,13,15,0.92)' : 'rgba(255,255,255,0.94)',
          'center'
        );
        sceneCtx.restore();
      }
    }

    // 8. Geçmiş Sel Noktaları (2017–25, default OFF) + Chronic >=3yr Double Ring
    renderedFloodClusters = [];
    if (layers.flood && floodData) {
      const clusters = getFloodClusters(metersPerPx);
      for (let i = 0; i < clusters.length; i++) {
        const cl = clusters[i];
        const [x, y] = toScreen(cl.lon, cl.lat, vp);
        if (x < -18 || x > cssW + 18 || y < -18 || y > cssH + 18) continue;
        const sc = cl.reports >= 5 ? 1.24 : cl.reports > 1 ? 1.08 : 0.88;
        drawWaterDrop(sceneCtx, x, y, sc, cl.reports, cl.chronic);
        renderedFloodClusters.push({ cl, x, y });
      }
    }

    // 9. Distinct Icons + Smart Scale-Gated Non-Colliding Labels + Saved Homes
    renderedPoiHits = [];
    if (layers.icons && sortedPlaces.length) {
      const occupied = [];
      const iconPts = [];
      const canPlace = (rx, ry, rw, rh) => {
        for (let i = 0; i < occupied.length; i++) {
          const b = occupied[i];
          if (rx < b[2] && rx + rw > b[0] && ry < b[3] && ry + rh > b[1]) return false;
        }
        occupied.push([rx, ry, rx + rw, ry + rh]);
        return true;
      };
      const iconTooClose = (x, y) => {
        for (let i = 0; i < iconPts.length; i++) {
          if (Math.hypot(iconPts[i][0] - x, iconPts[i][1] - y) < 18) return true;
        }
        return false;
      };

      const targetLayouts = [];
      const savedLayouts = [];
      const visRegular = [];

      // Reserve targets first (never hidden)
      for (let i = 0; i < sortedPlaces.length; i++) {
        const p = sortedPlaces[i];
        if (!visibleAtScale(p, metersPerPx)) continue;
        const x = vp.ox + p._nx * vp.drawW;
        const y = vp.oy + p._ny * vp.drawH;
        if (x < -60 || x > cssW + 60 || y < -30 || y > cssH + 30) continue;
        if (p.type === 'target') {
          occupied.push([x - 10, y - 24, x + 10, y + 3]);
          iconPts.push([x, y]);
          const tw = p._twTarget;
          let lx, ly;
          if (p.lp === 'b') {
            if (metersPerPx <= 10.0) { lx = x - tw - 11; ly = y - 22; }
            else { lx = x - tw / 2; ly = y + 6; }
          } else if (p.lp === 'l') {
            lx = x - tw - 12; ly = y - 16;
          } else {
            lx = x + 12; ly = y - 22;
          }
          occupied.push([lx - 2, ly - 2, lx + tw + 2, ly + 22]);
          targetLayouts.push({ p, x, y, lx, ly, tw });
          renderedPoiHits.push({ p, x, y, pri: 0 });
        } else {
          visRegular.push({ p, x, y });
        }
      }

      // Reserve Saved Homes (always visible on top alongside targets)
      for (let i = 0; i < savedHomes.length; i++) {
        const h = savedHomes[i];
        const [x, y] = toScreen(h.lon, h.lat, vp);
        if (x < -40 || x > cssW + 40 || y < -30 || y > cssH + 30) continue;
        occupied.push([x - 10, y - 10, x + 10, y + 10]);
        iconPts.push([x, y]);
        savedLayouts.push({ h, x, y });
        renderedPoiHits.push({ p: { ...h, type: 'saved', tier: 1 }, x, y, pri: 1 });
      }

      // Pass 1b: Filter colliding secondary icons (<18px) & reserve remaining icon boxes
      const keptRegular = [];
      for (let i = 0; i < visRegular.length; i++) {
        const item = visRegular[i];
        const { p, x, y } = item;
        if (p.type === 'neighborhood') {
          keptRegular.push(item);
          continue;
        }
        if ((p.tier || 1) >= 2 && iconTooClose(x, y)) continue;
        iconPts.push([x, y]);
        occupied.push([x - 9, y - 9, x + 9, y + 9]);
        keptRegular.push(item);
        renderedPoiHits.push({ p, x, y, pri: 2 });
      }

      // Pass 2: Draw regular POIs & neighborhoods with 4-quadrant collision-free labels
      const txtFill = satMode ? '#ffffff' : '#18181b';
      const txtHalo = satMode ? 'rgba(13,13,15,0.90)' : 'rgba(255,255,255,0.94)';
      for (let i = 0; i < keptRegular.length; i++) {
        const { p, x, y } = keptRegular[i];
        if (p.type === 'neighborhood') {
          const big = metersPerPx < 9;
          const font = `700 ${big ? 13 : 12}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
          const tw = big ? p._twNb13 : p._twNb12;
          if (canPlace(x - tw / 2, y - 9, tw, 18)) {
            drawHaloText(sceneCtx, p.short, x, y, font, txtFill, txtHalo, 'center');
          }
          continue;
        }
        blitSprite(sceneCtx, p.type, x, y);
        const font = '600 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        const tw = p._twPoi;
        const candidates = [
          { rx: x + 11, ry: y - 8, tx: x + 11, ty: y, align: 'left' },
          { rx: x - 11 - tw, ry: y - 8, tx: x - 11, ty: y, align: 'right' },
          { rx: x - tw / 2, ry: y - 24, tx: x, ty: y - 16, align: 'center' },
          { rx: x - tw / 2, ry: y + 10, tx: x, ty: y + 18, align: 'center' }
        ];
        for (let ci = 0; ci < candidates.length; ci++) {
          const c = candidates[ci];
          if (canPlace(c.rx, c.ry, tw, 16)) {
            drawHaloText(sceneCtx, p.short, c.tx, c.ty, font, txtFill, txtHalo, c.align);
            break;
          }
        }
      }

      // Pass 3a: Draw Saved Homes (★ gold-ringed pins)
      for (let i = 0; i < savedLayouts.length; i++) {
        const { h, x, y } = savedLayouts[i];
        blitSprite(sceneCtx, 'saved', x, y);
        const font = '700 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        sceneCtx.font = font;
        const label = h.short || h.name;
        const tw = sceneCtx.measureText(label).width + 6;
        if (canPlace(x + 12, y - 8, tw, 16)) {
          drawHaloText(sceneCtx, label, x + 12, y, font, '#fde68a', 'rgba(13,13,15,0.92)', 'left');
        }
      }

      // Pass 3b: Draw Target House Pins & Pills on Top
      for (let i = 0; i < targetLayouts.length; i++) {
        const { p, x, y, lx, ly, tw } = targetLayouts[i];
        blitSprite(sceneCtx, 'target', x, y);
        sceneCtx.font = '700 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        sceneCtx.fillStyle = 'rgba(20, 20, 22, 0.94)';
        sceneCtx.strokeStyle = '#ffffff';
        sceneCtx.lineWidth = 1.5;
        drawRoundRect(sceneCtx, lx, ly, tw, 20, 6);
        sceneCtx.fill();
        sceneCtx.stroke();
        sceneCtx.fillStyle = '#ffffff';
        sceneCtx.textAlign = 'left';
        sceneCtx.textBaseline = 'middle';
        sceneCtx.fillText(p.short, lx + 6, ly + 10);
      }
    }
  }

  // Main Frame Composite (Blits Scene Cache + Dynamic Overlays at 60–120 FPS)
  function drawFrame() {
    rafId = null;
    if (!ctx || (ctx.isContextLost && ctx.isContextLost())) return;

    if (sceneDirty) {
      renderScene();
      sceneDirty = false;
    }

    const cssW = cachedW, cssH = cachedH, dpr = cachedDpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(sceneCanvas, 0, 0, cssW, cssH);

    if (!ready.streets && !ready.sat) return;
    const vp = getViewport(cssW, cssH);

    // Dynamic 1: Subtle Desktop Hover Ring (never overwrites locked selection)
    if (hoverScreen && !isDragging && pointers.size === 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(hoverScreen.x, hoverScreen.y, 12, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    // Dynamic 2: Selected Point Beacon + Tap Ripple
    if (selectedGeo) {
      const [sx, sy] = toScreen(selectedGeo.lon, selectedGeo.lat, vp);
      if (sx >= -30 && sx <= cssW + 30 && sy >= -30 && sy <= cssH + 30) {
        if (pulseStart > 0) {
          const p = Math.min(1, (performance.now() - pulseStart) / 620);
          const ease = 1 - Math.pow(1 - p, 3);
          ctx.save();
          ctx.beginPath();
          ctx.arc(sx, sy, 9 + ease * 24, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.9})`;
          ctx.lineWidth = 2.5 * (1 - p * 0.4);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(sx, sy, 10, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(24, 24, 27, 0.30)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function scheduleDraw(needsScene) {
    if (needsScene !== false) sceneDirty = true;
    if (rafId === null) rafId = requestAnimationFrame(drawFrame);
  }

  function markMoving() {
    isMoving = true;
    if (moveIdleTimer) clearTimeout(moveIdleTimer);
    moveIdleTimer = setTimeout(() => {
      isMoving = false;
      scheduleDraw(true);
    }, 120);
  }

  function triggerTapPulse() {
    if (REDUCED_MOTION()) {
      scheduleDraw(false);
      return;
    }
    pulseStart = performance.now();
    if (pulseRaf) cancelAnimationFrame(pulseRaf);
    const tick = (now) => {
      scheduleDraw(false);
      if (now - pulseStart < 620) pulseRaf = requestAnimationFrame(tick);
      else { pulseStart = 0; pulseRaf = null; scheduleDraw(false); }
    };
    pulseRaf = requestAnimationFrame(tick);
  }

  function flashPoiUI() {
    if (REDUCED_MOTION()) return;
    [btnOpenInsp, cardInsp].forEach((el) => {
      if (!el) return;
      el.classList.remove('poi-pop');
      void el.offsetWidth;
      el.classList.add('poi-pop');
    });
  }

  // Inspector Update (6m Exact Zone + DEM Elevation Delta + 250m Flood Density + Clickable Flood Drop)
  function refreshInspector(animate) {
    if (!selectedGeo) return;
    updateInspector(selectedGeo.lon, selectedGeo.lat, selectedPlace, animate, selectedFloodCluster);
  }

  function updateInspector(lon, lat, forcedPlace, animate, floodCluster) {
    selectedGeo = { lon, lat };
    selectedPlace = forcedPlace || null;
    selectedFloodCluster = floodCluster || null;

    if (!inBbox(lon, lat)) {
      if (lastZoneAccent !== '#71717a') {
        lastZoneAccent = '#71717a';
        document.documentElement.style.setProperty('--poi-accent', '#71717a');
      }
      inspNameEl.textContent = 'Harita alanı dışında';
      miniNameEl.textContent = 'Harita alanı dışında';
      inspBadgeEl.textContent = 'Kapsam Dışı';
      inspBadgeEl.style.backgroundColor = '#27272a';
      inspBadgeEl.style.color = '#f4f4f5';
      miniBadgeEl.textContent = 'Kapsam Dışı';
      miniBadgeEl.style.backgroundColor = '#27272a';
      miniBadgeEl.style.color = '#f4f4f5';
      inspSummaryEl.textContent = 'Seçilen konum bu haritanın sınırları dışındadır.';
      miniMetaEl.textContent = 'Harita alanı dışında';
      inspSivEl.textContent = '—';
      inspElevEl.textContent = '—';
      inspStreamEl.textContent = '—';
      inspFloodEl.textContent = '—';
      syncFavButton();
      return;
    }

    const cell = sampleGrid(lon, lat);
    const z6m = sampleZone6m(lon, lat);
    let effZone;
    if (forcedPlace && typeof forcedPlace.z === 'number' && forcedPlace.z >= 0 && forcedPlace.z <= 4) {
      effZone = forcedPlace.z;
    } else if (z6m !== null) {
      effZone = z6m;
    } else if (cell) {
      effZone = cell.zone;
    } else {
      effZone = 2;
    }

    // Lock effZone === 3 against siv=2 leakage from neighbor 91m cells
    const cellSiv = cell ? cell.siv : 0;
    const effSiv = effZone === 4
      ? 2
      : (effZone <= 2 ? 0 : (cellSiv === 1 ? 1 : 0));

    const zm = Z_META[effZone] || Z_META[2];

    if (lastZoneAccent !== zm.bg) {
      lastZoneAccent = zm.bg;
      document.documentElement.style.setProperty('--poi-accent', zm.bg);
    }

    inspBadgeEl.textContent = zm.label;
    inspBadgeEl.style.backgroundColor = zm.bg;
    inspBadgeEl.style.color = zm.fg;
    miniBadgeEl.textContent = zm.short;
    miniBadgeEl.style.backgroundColor = zm.bg;
    miniBadgeEl.style.color = zm.fg;

    // Nearest POI naming (<45m exact; 45-500m "Seçili Konum (… ~150 m)"; no 220m hijacking)
    let displayName = 'Seçili Konum';
    let miniDisplay = 'Seçili Konum';
    if (floodCluster && floodData) {
      const pts = floodData.flood_points;
      const streetCounts = new Map();
      const daySet = new Set();
      const yearSet = new Set();
      let totalReports = 0;
      for (let i = 0; i < floodCluster.indices.length; i++) {
        const f = pts[floodCluster.indices[i]];
        totalReports += (f[4] || 1);
        if (f[2]) {
          daySet.add(f[2]);
          yearSet.add(f[2].slice(0, 4));
        }
        const st = f[3] || 'Sel Noktası';
        streetCounts.set(st, (streetCounts.get(st) || 0) + (f[4] || 1));
      }
      let topStreet = 'Sel Noktası', topC = -1;
      for (const [k, v] of streetCounts.entries()) {
        if (v > topC) { topC = v; topStreet = k; }
      }
      displayName = `${topStreet} · Sel Noktası`;
      miniDisplay = topStreet;
      floodCluster._meta = {
        topStreet,
        totalReports,
        days: daySet.size,
        years: [...yearSet].sort()
      };
    } else if (forcedPlace) {
      displayName = forcedPlace.name;
      miniDisplay = forcedPlace.short || forcedPlace.name;
    } else {
      let nearP = null, nearPD = Infinity;
      for (let i = 0; i < sortedPlaces.length; i++) {
        const p = sortedPlaces[i];
        const d = distFastM(lon, lat, p.lon, p.lat);
        if (d < nearPD) { nearPD = d; nearP = p; }
      }
      if (nearP && nearPD < 45) {
        displayName = nearP.name;
        miniDisplay = nearP.short;
      } else if (nearP && nearPD <= 500) {
        const approxM = Math.max(50, Math.round(nearPD / 10) * 10);
        displayName = `Seçili Konum (${nearP.short} ~${approxM} m)`;
        miniDisplay = `Seçili Konum (${nearP.short})`;
      }
    }

    // Flood metrics (nearest + distinct flood days within 250m)
    let nearF = null, nearFD = Infinity, days250 = 0;
    if (floodData && Array.isArray(floodData.flood_points)) {
      const pts = floodData.flood_points;
      const daySet250 = new Set();
      let nearFast = Infinity;
      for (let i = 0; i < pts.length; i++) {
        const f = pts[i];
        const d = distFastM(lon, lat, f[0], f[1]);
        if (d <= 250 && f[2]) daySet250.add(f[2]);
        if (d < nearFast) { nearFast = d; nearF = f; }
      }
      days250 = daySet250.size;
      if (nearF) nearFD = haversineM(lon, lat, nearF[0], nearF[1]);
    }

    const dFault = coreData ? distToLines(lon, lat, coreData.fault_lines, null) : Infinity;
    const dStream = detailData ? distToLines(lon, lat, detailData.streams_natural, 'pts') : Infinity;

    // DEM Elevation + Delta vs Nearest Flood (non-breaking units to prevent orphan 'm' wrap)
    const elev = sampleDem(lon, lat);
    let elevText = '—';
    if (elev !== null) {
      if (nearF) {
        const fElev = sampleDem(nearF[0], nearF[1]);
        if (fElev !== null) {
          const diff = elev - fElev;
          const sign = diff > 0 ? `+${diff}` : String(diff);
          elevText = `${elev}\u00A0m · Sel ${sign}\u00A0m`;
        } else {
          elevText = `${elev}\u00A0m`;
        }
      } else {
        elevText = `${elev}\u00A0m`;
      }
    }

    inspNameEl.textContent = displayName;
    miniNameEl.textContent = miniDisplay;
    inspSivEl.textContent = SIV_LABELS[effSiv] || '—';
    inspElevEl.textContent = elevText;
    inspStreamEl.textContent = detailData ? fmtDist(dStream) : '…';

    if (floodData) {
      inspFloodEl.textContent = nearF
        ? `${fmtDist(nearFD)}${days250 > 0 ? ` · 250 m’de ${days250} gün` : ''}`
        : 'Kayıt yok';
    } else {
      inspFloodEl.textContent = '…';
    }

    const miniParts = [];
    if (detailData) miniParts.push(`Eski dere ${fmtDist(dStream)}`);
    if (floodData && nearF) miniParts.push(`Sel ${fmtDist(nearFD)}`);
    if (isFinite(dFault)) miniParts.push(`Eski fay ${fmtDist(dFault)}`);
    miniMetaEl.textContent = miniParts.length ? miniParts.join(' · ') : zm.label;

    let summary = '';
    if (floodCluster && floodCluster._meta) {
      const m = floodCluster._meta;
      const yrText = m.years.length > 1 ? `${m.years[0]}–${m.years[m.years.length - 1]}` : (m.years[0] || '');
      summary = `${m.topStreet}: ${m.totalReports} ihbar · ${m.days} ayrı gün · ${m.years.length} farklı yıl${yrText ? ` (${yrText})` : ''}. ${zm.summary}`;
    } else {
      summary = zm.summary;
      if (nearF && nearFD <= 350) {
        summary += ` Yakın sel kaydı: ${nearF[3]} (${fmtTrDate(nearF[2])}).`;
      }
    }
    if (isFinite(dFault)) {
      summary += ` Eski fay hattına ${fmtDist(dFault)}.`;
    }
    inspSummaryEl.textContent = summary;

    syncFavButton();
    if (animate) flashPoiUI();
  }

  // Hit-testing for Clicks & Desktop Hover Cursor
  function pickInteractiveAtScreen(sx, sy) {
    if (layers.icons && renderedPoiHits.length) {
      let best = null, bestScore = Infinity;
      for (let i = 0; i < renderedPoiHits.length; i++) {
        const h = renderedPoiHits[i];
        const d = Math.hypot(h.x - sx, h.y - sy);
        if (d < 24) {
          const score = h.pri * 100 + d;
          if (score < bestScore) { bestScore = score; best = h.p; }
        }
      }
      if (best) return { kind: 'poi', place: best };
    }
    if (layers.flood && renderedFloodClusters.length) {
      let bestCl = null, bestD = 22;
      for (let i = 0; i < renderedFloodClusters.length; i++) {
        const item = renderedFloodClusters[i];
        const d = Math.hypot(item.x - sx, item.y - sy);
        if (d < bestD) { bestD = d; bestCl = item.cl; }
      }
      if (bestCl) return { kind: 'flood', cluster: bestCl };
    }
    return null;
  }

  // Pointer, Touch, Pinch, Double-Tap & Desktop Hover Lock
  function zoomAt(factor, sx, sy) {
    const vpBefore = getViewport(cachedW, cachedH);
    const [lon, lat] = toGeo(sx, sy, vpBefore);
    const [nx, ny] = lonLatToNorm(lon, lat);
    const maxZ = liveTilesAvailable ? 12.0 : 6.5;
    cam.zoom = Math.max(1.0, Math.min(maxZ, cam.zoom * factor));
    const vpAfter = getViewport(cachedW, cachedH);
    cam.cx = nx - (sx - cachedW * 0.5) / vpAfter.drawW;
    cam.cy = ny - (sy - cachedH * 0.5) / vpAfter.drawH;
    clampCam();
    if (cam.zoom >= 1.8 && !liveTileProbed) probeLiveTiles(false);
    markMoving();
    scheduleDraw(true);
  }

  function resetPinchFromPointers() {
    const pts = [...pointers.values()];
    if (pts.length !== 2) { pinchStart = null; return; }
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    const midX = (pts[0].x + pts[1].x) * 0.5;
    const midY = (pts[0].y + pts[1].y) * 0.5;
    pinchStart = {
      dist: Math.max(12, dist),
      zoom: cam.zoom,
      prevMidX: midX,
      prevMidY: midY
    };
  }

  function handleSingleTap(sx, sy) {
    const vp = getViewport(cachedW, cachedH);
    const hit = pickInteractiveAtScreen(sx, sy);
    selectionLocked = true;
    if (hit && hit.kind === 'poi') {
      updateInspector(hit.place.lon, hit.place.lat, hit.place, true, null);
    } else if (hit && hit.kind === 'flood') {
      updateInspector(hit.cluster.lon, hit.cluster.lat, null, true, hit.cluster);
    } else {
      const [lon, lat] = toGeo(sx, sy, vp);
      updateInspector(lon, lat, null, true, null);
    }
    triggerTapPulse();
  }

  function clearAllPointers() {
    pointers.clear();
    isDragging = false;
    dragStart = null;
    pinchStart = null;
    if (canvas) canvas.classList.remove('dragging');
  }

  function bindMapEvents() {
    if (!canvas) return;
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => {
      canvas.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
    });

    // Prevent WhatsApp/Instagram IAB swipe-to-dismiss while dragging map
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
    }, { passive: false });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 1.24 : 1 / 1.24, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });

    canvas.addEventListener('dblclick', (e) => {
      if (Date.now() - lastTouchEndAt < 450) return;
      const r = canvas.getBoundingClientRect();
      zoomAt(1.8, e.clientX - r.left, e.clientY - r.top);
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      hoverScreen = null;
      if (pointers.size === 1) {
        isDragging = true;
        canvas.classList.add('dragging');
        dragStart = { x: e.clientX, y: e.clientY, cx: cam.cx, cy: cam.cy, moved: false };
        pinchStart = null;
      } else if (pointers.size === 2) {
        isDragging = false;
        dragStart = null;
        if (tapTimer) { clearTimeout(tapTimer); tapTimer = null; }
        lastTap = null;
        resetPinchFromPointers();
      } else {
        isDragging = false;
        dragStart = null;
        pinchStart = null;
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (pointers.has(e.pointerId)) {
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (pointers.size === 2 && pinchStart) {
        const r = canvas.getBoundingClientRect();
        const pts = [...pointers.values()];
        const rawDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const dist = Math.max(12, rawDist);
        const midClientX = (pts[0].x + pts[1].x) * 0.5;
        const midClientY = (pts[0].y + pts[1].y) * 0.5;
        const panDx = midClientX - pinchStart.prevMidX;
        const panDy = midClientY - pinchStart.prevMidY;
        pinchStart.prevMidX = midClientX;
        pinchStart.prevMidY = midClientY;

        const vpNow = getViewport(cachedW, cachedH);
        cam.cx -= panDx / vpNow.drawW;
        cam.cy -= panDy / vpNow.drawH;

        const maxZ = liveTilesAvailable ? 12.0 : 6.5;
        const target = Math.max(1.0, Math.min(maxZ, pinchStart.zoom * (dist / pinchStart.dist)));
        zoomAt(target / cam.zoom, midClientX - r.left, midClientY - r.top);
        return;
      }
      if (isDragging && dragStart) {
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        if (Math.hypot(dx, dy) > 8) dragStart.moved = true;
        const vp = getViewport(cachedW, cachedH);
        cam.cx = dragStart.cx - dx / vp.drawW;
        cam.cy = dragStart.cy - dy / vp.drawH;
        clampCam();
        markMoving();
        scheduleDraw(true);
        return;
      }
      // Desktop hover (throttled via rAF): cursor + subtle ring only, NEVER overwrites locked selection
      if (e.pointerType === 'mouse' && pointers.size === 0) {
        pendingHoverEvt = { x: e.clientX, y: e.clientY };
        if (!hoverRaf) {
          hoverRaf = requestAnimationFrame(() => {
            hoverRaf = null;
            if (!pendingHoverEvt || isDragging || pointers.size > 0) return;
            const r = canvas.getBoundingClientRect();
            const sx = pendingHoverEvt.x - r.left;
            const sy = pendingHoverEvt.y - r.top;
            const hit = pickInteractiveAtScreen(sx, sy);
            canvas.classList.toggle('pointer-hit', !!hit);
            hoverScreen = hit ? { x: sx, y: sy } : null;
            scheduleDraw(false);
          });
        }
      }
    });

    canvas.addEventListener('pointerleave', () => {
      if (hoverScreen) {
        hoverScreen = null;
        scheduleDraw(false);
      }
    });

    function endPtr(e) {
      const isTrueUp = e.type === 'pointerup';
      const wasTap = isTrueUp && isDragging && dragStart && !dragStart.moved && pointers.size === 1;
      if (e.pointerType !== 'mouse') lastTouchEndAt = Date.now();

      if (wasTap) {
        const r = canvas.getBoundingClientRect();
        const sx = e.clientX - r.left;
        const sy = e.clientY - r.top;
        if (e.pointerType !== 'mouse') {
          const now = Date.now();
          if (lastTap && (now - lastTap.t) < 280 && Math.hypot(sx - lastTap.x, sy - lastTap.y) < 28) {
            if (tapTimer) { clearTimeout(tapTimer); tapTimer = null; }
            lastTap = null;
            zoomAt(1.8, sx, sy);
          } else {
            lastTap = { t: now, x: sx, y: sy };
            if (tapTimer) clearTimeout(tapTimer);
            tapTimer = setTimeout(() => {
              tapTimer = null;
              lastTap = null;
              handleSingleTap(sx, sy);
            }, 250);
          }
        } else {
          handleSingleTap(sx, sy);
        }
      }

      pointers.delete(e.pointerId);

      if (pointers.size === 2) {
        // 3 -> 2 finger transition: smoothly re-anchor pinch
        isDragging = false;
        dragStart = null;
        resetPinchFromPointers();
      } else if (pointers.size === 1) {
        // 2 -> 1 finger transition: re-anchor drag without jump or false tap
        pinchStart = null;
        const rem = pointers.values().next().value;
        isDragging = true;
        canvas.classList.add('dragging');
        dragStart = { x: rem.x, y: rem.y, cx: cam.cx, cy: cam.cy, moved: true };
      } else {
        pinchStart = null;
        isDragging = false;
        dragStart = null;
        canvas.classList.remove('dragging');
      }
    }

    canvas.addEventListener('pointerup', endPtr);
    canvas.addEventListener('pointercancel', endPtr);
    canvas.addEventListener('lostpointercapture', clearAllPointers);
    window.addEventListener('blur', clearAllPointers);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearAllPointers();
    });

    canvas.addEventListener('contextlost', (e) => {
      e.preventDefault();
      sceneDirty = true;
    });
    canvas.addEventListener('contextrestored', () => {
      ctx = canvas.getContext('2d');
      buildIconSprites(cachedDpr);
      scheduleDraw(true);
    });

    // Keyboard navigation on map canvas
    canvas.addEventListener('keydown', (e) => {
      const step = 0.08 / cam.zoom;
      if (e.key === 'ArrowLeft') { e.preventDefault(); cam.cx -= step; clampCam(); scheduleDraw(true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); cam.cx += step; clampCam(); scheduleDraw(true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); cam.cy -= step; clampCam(); scheduleDraw(true); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); cam.cy += step; clampCam(); scheduleDraw(true); }
      else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomAt(1.4, cachedW * 0.5, cachedH * 0.5); }
      else if (e.key === '-') { e.preventDefault(); zoomAt(1 / 1.4, cachedW * 0.5, cachedH * 0.5); }
      else if (e.key === '0') { e.preventDefault(); cam = { ...DEFAULT_CAM }; clampCam(); scheduleDraw(true); }
    });
  }

  // Search, Google Maps Link & Coordinate Paste + Nominatim
  function parseCoordOrUrl(raw) {
    const text = String(raw || '').trim();
    if (!text) return null;

    // 1. Google Maps exact pin (!3dLAT!4dLON)
    let m = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
    if (m) return validateLatLon(parseFloat(m[1]), parseFloat(m[2]));

    // 2. Google Maps query param (q= / query= / ll= / center=)
    m = text.match(/[?&](?:q|query|ll|center)=(-?\d+(?:\.\d+)?)(?:,|%2C|\s+)(-?\d+(?:\.\d+)?)/i);
    if (m) return validateLatLon(parseFloat(m[1]), parseFloat(m[2]));

    // 3. Google Maps camera (@LAT,LON)
    m = text.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
    if (m) return validateLatLon(parseFloat(m[1]), parseFloat(m[2]));

    // 4. Plain coordinates ("39.8763, 32.6836" or "39.8763 32.6836")
    m = text.match(/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/);
    if (m) {
      let a = parseFloat(m[1]), b = parseFloat(m[2]);
      // Swap if user pasted lon, lat for Ankara (32.x, 39.x)
      if (a >= 31 && a <= 34 && b >= 38.5 && b <= 41) {
        const tmp = a; a = b; b = tmp;
      }
      return validateLatLon(a, b);
    }
    return null;
  }

  function validateLatLon(lat, lon) {
    if (!isFinite(lat) || !isFinite(lon)) return null;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    return { lat, lon };
  }

  function openSearch() {
    searchPanel.hidden = false;
    btnSearchToggle.setAttribute('aria-expanded', 'true');
    renderLocalSearchResults(searchInput.value);
    setTimeout(() => { searchInput.focus(); }, 20);
  }

  function closeSearch() {
    searchPanel.hidden = true;
    searchResults.hidden = true;
    btnSearchToggle.setAttribute('aria-expanded', 'false');
  }

  function selectSearchLocation(lon, lat, placeObj, label) {
    closeSearch();
    if (!inBbox(lon, lat)) {
      showToast('Bu konum harita alanı dışında.');
      updateInspector(lon, lat, null, true, null);
      return;
    }
    selectionLocked = true;
    flyTo(lon, lat, 3.6);
    const forced = placeObj || (label ? { name: label, short: label, lon, lat } : null);
    updateInspector(lon, lat, forced, true, null);
    triggerTapPulse();
  }

  function renderSearchList(items, footerNote) {
    searchResults.replaceChildren();
    if (!items.length) {
      const div = document.createElement('div');
      div.className = 'search-msg';
      div.textContent = footerNote || 'Eşleşen yer yok — Enter ile Ankara sokaklarında ara.';
      searchResults.appendChild(div);
      searchResults.hidden = false;
      return;
    }
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'search-item';
      btn.setAttribute('role', 'option');

      const main = document.createElement('span');
      main.className = 'search-item-main';
      if (it.isSaved) {
        const st = document.createElement('span');
        st.className = 'search-star';
        st.textContent = '★';
        st.setAttribute('aria-hidden', 'true');
        main.appendChild(st);
      }
      const title = document.createElement('span');
      title.className = 'search-item-title';
      title.textContent = it.title;
      main.appendChild(title);

      const sub = document.createElement('span');
      sub.className = 'search-item-sub';
      sub.textContent = it.sub || '';

      btn.appendChild(main);
      btn.appendChild(sub);
      btn.addEventListener('click', () => {
        selectSearchLocation(it.lon, it.lat, it.place || null, it.label || null);
      });
      searchResults.appendChild(btn);
    }
    if (footerNote) {
      const note = document.createElement('div');
      note.className = 'search-msg';
      note.textContent = footerNote;
      searchResults.appendChild(note);
    }
    searchResults.hidden = false;
  }

  function renderLocalSearchResults(rawQuery) {
    const q = String(rawQuery || '').trim();
    btnSearchClear.hidden = !q;

    const parsed = parseCoordOrUrl(q);
    if (parsed) {
      renderSearchList([{
        title: `Konuma git: ${parsed.lat.toFixed(5)}, ${parsed.lon.toFixed(5)}`,
        sub: inBbox(parsed.lon, parsed.lat) ? 'Harita içi' : 'Alan dışı',
        lon: parsed.lon,
        lat: parsed.lat,
        label: null
      }]);
      return;
    }

    const qFold = foldTr(q);
    const out = [];

    // 1. Saved Homes ("Evlerim") first
    for (let i = 0; i < savedHomes.length; i++) {
      const h = savedHomes[i];
      if (!qFold || foldTr(h.name).includes(qFold)) {
        const zm = (typeof h.z === 'number' && Z_META[h.z]) ? Z_META[h.z].short : 'Evlerim';
        out.push({ isSaved: true, title: h.name, sub: zm, lon: h.lon, lat: h.lat, place: { ...h, type: 'saved' } });
      }
    }

    // 2. All POIs
    for (let i = 0; i < sortedPlaces.length; i++) {
      const p = sortedPlaces[i];
      if (!qFold) {
        if ((p.tier || 1) === 1 && p.type !== 'neighborhood') {
          const zm = (typeof p.z === 'number' && Z_META[p.z]) ? Z_META[p.z].short : '';
          out.push({ title: p.name, sub: zm, lon: p.lon, lat: p.lat, place: p });
        }
      } else if (p._fold.includes(qFold)) {
        const zm = (typeof p.z === 'number' && Z_META[p.z]) ? Z_META[p.z].short : '';
        out.push({ title: p.name, sub: zm, lon: p.lon, lat: p.lat, place: p });
      }
      if (out.length >= 14) break;
    }

    renderSearchList(out, q ? 'Sokak/cadde için Enter’a basın.' : 'Koordinat veya Google Maps linki yapıştırabilirsiniz.');
  }

  async function runNominatimSearch(rawQuery) {
    const q = String(rawQuery || '').trim();
    if (!q) return;
    const parsed = parseCoordOrUrl(q);
    if (parsed) {
      selectSearchLocation(parsed.lon, parsed.lat, null, null);
      return;
    }
    const waitDiv = document.createElement('div');
    waitDiv.className = 'search-msg';
    waitDiv.textContent = 'Ankara sokaklarında aranıyor…';
    searchResults.replaceChildren(waitDiv);
    searchResults.hidden = false;
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&bounded=1&viewbox=${BBOX[0]},${BBOX[3]},${BBOX[2]},${BBOX[1]}&accept-language=tr&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('HTTP_' + res.status);
      const rows = await res.json();
      if (!Array.isArray(rows) || !rows.length) {
        renderSearchList([], 'Bu bölgede eşleşen sokak veya yer bulunamadı.');
        return;
      }
      const items = rows.map((r) => {
        const parts = String(r.display_name || '').split(',').map((s) => s.trim());
        const shortName = parts.slice(0, 2).join(', ') || q;
        return {
          title: shortName,
          sub: parts[2] || 'Ankara',
          lon: parseFloat(r.lon),
          lat: parseFloat(r.lat),
          label: shortName
        };
      }).filter((it) => isFinite(it.lon) && isFinite(it.lat));
      renderSearchList(items);
    } catch (_) {
      renderSearchList([], 'Sokak araması için internet bağlantısı gerekiyor.');
    }
  }

  // Mobile Bottom Sheet (with Full-Drawer Swipe-to-Dismiss + ARIA Dialog)
  const cards = {
    layers: { el: $('cardLayers'), title: 'Katmanlar', btn: btnOpenLayers },
    guide: { el: $('cardGuide'), title: 'Zemin Rehberi', btn: btnOpenGuide },
    insp: { el: cardInsp, title: 'Seçili Nokta', btn: btnOpenInsp }
  };

  function openSheet(which, triggerBtn) {
    if (activeSheet === which) { closeSheet(); return; }
    activeSheet = which;
    lastSheetTrigger = triggerBtn || (cards[which] && cards[which].btn) || null;
    Object.values(cards).forEach((c) => {
      c.el.classList.remove('sheet-active');
      if (c.btn) {
        c.btn.classList.remove('is-active', 'sheet-open');
        c.btn.setAttribute('aria-expanded', 'false');
      }
    });
    const cur = cards[which];
    cur.el.classList.add('sheet-active');
    if (which === 'insp') btnOpenInsp.classList.add('sheet-open');
    else if (cur.btn) cur.btn.classList.add('is-active');
    if (cur.btn) cur.btn.setAttribute('aria-expanded', 'true');
    heading.textContent = cur.title;
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-labelledby', 'sheetHeading');
    drawer.scrollTop = 0;
    drawer.style.transition = '';
    drawer.style.transform = '';
    drawer.classList.add('open');
    backdrop.classList.add('open');
    if (viewport) viewport.setAttribute('aria-hidden', 'true');
    setTimeout(() => { btnCloseSheet.focus(); }, 40);
  }

  function closeSheet() {
    if (!activeSheet) return;
    activeSheet = null;
    drawer.classList.remove('open');
    backdrop.classList.remove('open');
    if (viewport) viewport.removeAttribute('aria-hidden');
    drawer.removeAttribute('role');
    drawer.removeAttribute('aria-modal');
    drawer.removeAttribute('aria-labelledby');
    drawer.style.transition = '';
    drawer.style.transform = '';
    [btnOpenLayers, btnOpenGuide, btnOpenInsp].forEach((b) => {
      if (!b) return;
      b.classList.remove('is-active', 'sheet-open');
      b.setAttribute('aria-expanded', 'false');
    });
    if (lastSheetTrigger && typeof lastSheetTrigger.focus === 'function') {
      lastSheetTrigger.focus();
    }
    lastSheetTrigger = null;
  }

  function bindSheetSwipe() {
    let startY = null;
    let startT = 0;
    let draggingSheet = false;
    let lastDy = 0;

    drawer.addEventListener('touchstart', (e) => {
      if (!activeSheet || e.touches.length !== 1) return;
      const inHeader = sheetHdr.contains(e.target);
      if (inHeader || drawer.scrollTop <= 0) {
        startY = e.touches[0].clientY;
        startT = Date.now();
        draggingSheet = false;
        lastDy = 0;
      } else {
        startY = null;
      }
    }, { passive: true });

    drawer.addEventListener('touchmove', (e) => {
      if (startY === null || !activeSheet || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - startY;
      if (dy > 6 && (sheetHdr.contains(e.target) || drawer.scrollTop <= 0)) {
        draggingSheet = true;
        lastDy = dy;
        e.preventDefault();
        drawer.style.transition = 'none';
        drawer.style.transform = `translateY(${Math.round(dy)}px)`;
      } else if (dy < 0 && !draggingSheet) {
        startY = null;
      }
    }, { passive: false });

    const finishSwipe = () => {
      if (startY === null) return;
      const elapsed = Math.max(1, Date.now() - startT);
      const velocity = lastDy / elapsed;
      drawer.style.transition = '';
      drawer.style.transform = '';
      if (draggingSheet && (lastDy > 70 || (lastDy > 35 && velocity > 0.45))) {
        closeSheet();
      }
      startY = null;
      draggingSheet = false;
      lastDy = 0;
    };

    drawer.addEventListener('touchend', finishSwipe, { passive: true });
    drawer.addEventListener('touchcancel', finishSwipe, { passive: true });
  }

  // UI Event Wiring (bound once)
  let uiBound = false;
  function bindUiEvents() {
    if (uiBound) return;
    uiBound = true;

    bindMapEvents();
    bindSheetSwipe();

    btnStreet.addEventListener('click', () => {
      activeBase = 'streets';
      syncLayerControlsFromState();
      savePrefs();
      ensureImg('streets');
      scheduleDraw(true);
    });

    btnSat.addEventListener('click', () => {
      activeBase = 'sat';
      syncLayerControlsFromState();
      savePrefs();
      ensureImg('sat');
      scheduleDraw(true);
    });

    btnIn.addEventListener('click', () => zoomAt(1.5, cachedW * 0.5, cachedH * 0.5));
    btnOut.addEventListener('click', () => zoomAt(1 / 1.5, cachedW * 0.5, cachedH * 0.5));
    btnReset.addEventListener('click', () => {
      cam = { ...DEFAULT_CAM };
      clampCam();
      scheduleDraw(true);
    });

    btnRetryLoad.addEventListener('click', () => {
      ready.streets = undefined;
      requested.streets = false;
      ready.risk = undefined;
      requested.risk = false;
      updateLoadingVeil();
      ensureImg('streets');
      ensureImg('risk');
    });

    Object.keys(chkEls).forEach((key) => {
      const el = chkEls[key];
      if (!el) return;
      el.addEventListener('change', () => {
        layers[key] = el.checked;
        syncLayerCount();
        savePrefs();
        if (key === 'stream' && el.checked) ensureDetailLoaded();
        if (key === 'flood' && el.checked) ensureFloodLoaded();
        scheduleDraw(true);
      });
    });

    btnFav.addEventListener('click', () => {
      if (!selectedGeo || !inBbox(selectedGeo.lon, selectedGeo.lat)) return;
      const idx = findSavedNear(selectedGeo.lon, selectedGeo.lat);
      if (idx >= 0) {
        savedHomes.splice(idx, 1);
        persistSavedHomes();
        syncFavButton();
        scheduleDraw(true);
        showToast('Evlerimden çıkarıldı.');
        return;
      }
      if (savedHomes.length >= MAX_HOMES) {
        showToast(`En fazla ${MAX_HOMES} ev kaydedilebilir.`);
        return;
      }
      const z = (selectedPlace && typeof selectedPlace.z === 'number')
        ? selectedPlace.z
        : (sampleZone6m(selectedGeo.lon, selectedGeo.lat) ?? (sampleGrid(selectedGeo.lon, selectedGeo.lat)?.zone ?? 2));
      const nm = inspNameEl.textContent.trim() || 'Kayıtlı Ev';
      const shortNm = (selectedPlace && selectedPlace.short) ? selectedPlace.short : nm.slice(0, 22);
      savedHomes.unshift({
        id: String(Date.now()),
        name: nm,
        short: shortNm,
        lon: Number(selectedGeo.lon.toFixed(5)),
        lat: Number(selectedGeo.lat.toFixed(5)),
        z
      });
      persistSavedHomes();
      syncFavButton();
      scheduleDraw(true);
      showToast('Evlerime kaydedildi.');
    });

    btnSearchToggle.addEventListener('click', () => {
      if (searchPanel.hidden) openSearch();
      else closeSearch();
    });
    btnSearchClose.addEventListener('click', closeSearch);
    btnSearchClear.addEventListener('click', () => {
      searchInput.value = '';
      renderLocalSearchResults('');
      searchInput.focus();
    });
    searchInput.addEventListener('input', () => {
      renderLocalSearchResults(searchInput.value);
    });
    searchInput.addEventListener('paste', (e) => {
      const pasted = (e.clipboardData && e.clipboardData.getData('text')) || '';
      const parsed = parseCoordOrUrl(pasted);
      if (parsed) {
        e.preventDefault();
        searchInput.value = pasted;
        selectSearchLocation(parsed.lon, parsed.lat, null, null);
      }
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        runNominatimSearch(searchInput.value);
      } else if (e.key === 'Escape') {
        closeSearch();
      }
    });

    btnOpenLayers.addEventListener('click', () => openSheet('layers', btnOpenLayers));
    btnOpenGuide.addEventListener('click', () => openSheet('guide', btnOpenGuide));
    btnOpenInsp.addEventListener('click', () => openSheet('insp', btnOpenInsp));
    btnCloseSheet.addEventListener('click', closeSheet);
    backdrop.addEventListener('click', closeSheet);

    btnLock.addEventListener('click', lockSession);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!searchPanel.hidden) closeSearch();
        else closeSheet();
      }
    });

    if (typeof ResizeObserver !== 'undefined' && viewport) {
      new ResizeObserver(() => syncCanvasLayout()).observe(viewport);
    }
    window.addEventListener('resize', syncCanvasLayout);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncCanvasLayout);
    }
    window.addEventListener('orientationchange', () => setTimeout(syncCanvasLayout, 120));
    window.addEventListener('online', () => {
      if (unlocked && cam.zoom >= 1.8) probeLiveTiles(true);
      if (unlocked && ready.streets === false) ensureImg('streets');
    });
    window.addEventListener('offline', () => {
      liveTilesAvailable = false;
    });
  }

  // Unlock & Lock Session Lifecycle
  function lockSession() {
    safeStorage.remove(AUTH_KEY);
    closeSheet();
    closeSearch();
    unlocked = false;
    activePasscode = null;
    coreData = null;
    detailData = null;
    floodData = null;
    demBytes = null;
    riskSampler = null;
    sortedPlaces = [];
    normFaults = [];
    normStreams = [];
    normCollectors = null;
    selectedGeo = null;
    selectedPlace = null;
    selectedFloodCluster = null;
    clearAllTiles();
    for (const k of Object.keys(imgs)) {
      if (imgs[k]) { imgs[k].onload = null; imgs[k].onerror = null; imgs[k].src = ''; }
      delete imgs[k];
      delete ready[k];
      delete requested[k];
    }
    appRoot.hidden = true;
    document.documentElement.classList.remove('mobile-standalone');
    document.body.classList.remove('mobile-standalone');
    authInput.value = '';
    authError.hidden = true;
    authGate.hidden = false;
    setTimeout(() => authInput.focus(), 30);
  }

  async function unlockWithCore(core, passcode) {
    activePasscode = passcode;
    coreData = core;
    unlocked = true;

    await avifPromise;
    buildImageUrls();

    // High-priority preload right on unlock
    injectPreload(imageUrls.risk);
    injectPreload(imageUrls.streets);

    loadPrefs();
    loadSavedHomes();
    precomputeCoreVectors();
    bindUiEvents();
    syncLayerControlsFromState();

    authGate.hidden = true;
    appRoot.hidden = false;
    syncCanvasLayout();

    // Immediately kick off critical images
    updateLoadingVeil();
    ensureImg('streets');
    ensureImg('risk');
    if (activeBase === 'sat') ensureImg('sat');

    // Select default target place cleanly without any hardcoded identifiers
    const initialPlace = sortedPlaces.find((p) => p.type === 'target') || sortedPlaces[0];
    if (initialPlace) {
      selectionLocked = true;
      updateInspector(initialPlace.lon, initialPlace.lat, initialPlace, false, null);
    }

    // Lazily decrypt detail.enc & flood.enc after first paint
    requestAnimationFrame(() => {
      setTimeout(() => {
        if (!unlocked) return;
        ensureDetailLoaded();
        setTimeout(() => {
          if (unlocked) ensureFloodLoaded();
        }, 120);
      }, 60);
    });
  }

  function showAuthGate(errMsg) {
    appRoot.hidden = true;
    authGate.hidden = false;
    if (errMsg) {
      authError.textContent = errMsg;
      authError.hidden = false;
    } else {
      authError.hidden = true;
    }
    setTimeout(() => { authInput.focus(); }, 30);
  }

  function extractHashCode() {
    const h = (window.location.hash || '').replace(/^#/, '');
    if (!h) return null;
    const params = new URLSearchParams(h);
    const code = params.get('k') || params.get('aile');
    if (!code) return null;
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch (_) {}
    return code.trim();
  }

  async function tryUnlock(code) {
    const core = await fetchAndDecrypt('assets/core.enc', code);
    safeStorage.set(AUTH_KEY, code);
    await unlockWithCore(core, code);
  }

  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = (authInput.value || '').trim();
    if (!code) {
      authError.textContent = 'Lütfen giriş kodunu girin.';
      authError.hidden = false;
      return;
    }
    authSubmit.disabled = true;
    authError.hidden = true;
    try {
      await tryUnlock(code);
    } catch (err) {
      if (err && err.message === 'NO_WEBCRYPTO') {
        authError.textContent = 'Bu tarayıcıda güvenli bağlantı (HTTPS) gerekiyor.';
      } else if (err && String(err.message).startsWith('HTTP_')) {
        authError.textContent = 'Bağlantı hatası. Tekrar deneyin.';
      } else {
        authError.textContent = 'Kod hatalı, tekrar deneyin.';
      }
      authError.hidden = false;
      authInput.select();
    } finally {
      authSubmit.disabled = false;
    }
  });

  // Boot Sequence (Zero-Flicker Auto-Unlock)
  async function boot() {
    const hashCode = extractHashCode();
    if (hashCode) {
      try {
        await tryUnlock(hashCode);
        return;
      } catch (_) {
        const stored = safeStorage.get(AUTH_KEY);
        if (stored && stored !== hashCode) {
          try { await tryUnlock(stored); return; } catch (_) { safeStorage.remove(AUTH_KEY); }
        }
        showAuthGate('Kod hatalı, tekrar deneyin.');
        return;
      }
    }

    const storedCode = safeStorage.get(AUTH_KEY);
    if (storedCode) {
      try {
        await tryUnlock(storedCode);
        return;
      } catch (err) {
        const isNetErr = err && (String(err.message).startsWith('HTTP_') || err.name === 'TypeError');
        if (isNetErr) {
          showAuthGate('Bağlantı hatası. Tekrar deneyin.');
        } else {
          safeStorage.remove(AUTH_KEY);
          showAuthGate();
        }
        return;
      }
    }

    showAuthGate();
  }

  window.addEventListener('error', () => {
    if (unlocked && loadingVeil && loadingVeil.style.display !== 'none') {
      if (loaderRing) loaderRing.hidden = true;
      if (loadingText) loadingText.textContent = 'Harita başlatılamadı.';
      if (btnRetryLoad) btnRetryLoad.hidden = false;
    }
  });

  boot();
})();
