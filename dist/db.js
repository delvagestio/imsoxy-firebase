/**
 * MODUL 2: DATABASE ENGINE - 12-DB SPLIT ARCHITECTURE, E2EE CRYPTO & ZERO-LEAK QUOTA OPTIMIZER (v1.5.7)
 * Aplikasi : Inbound Management System - Oxygen Commerce Warehouse
 * Created by Delva Gestio • Powered by AI
 */

const CLOUD_META_STORAGE_KEY = 'oxy_cloud_meta_state_v149';
const DELETED_IDS_STORAGE_KEY = 'oxy_deleted_record_ids_v1495';
const CLUSTER_ETAGS_STORAGE_KEY = 'oxy_cluster_etags_v157';
const FIREBASE_AUTH_CONFIG_KEY = 'oxy_firebase_auth_cfg_v157';
const FIREBASE_AUTH_SESSION_KEY = 'oxy_fb_auth_session_v157';
const BANDWIDTH_TELEMETRY_KEY = 'oxy_bandwidth_telemetry_v157';

function getDeletedRecordIdsSet() {
  try {
    const arr = JSON.parse(localStorage.getItem(DELETED_IDS_STORAGE_KEY) || '[]');
    return new Set(Array.isArray(arr) ? arr.map(x => String(x).trim()).filter(Boolean) : []);
  } catch (e) {
    return new Set();
  }
}

function addDeletedRecordIdsToLocal(idsArray) {
  const set = getDeletedRecordIdsSet();
  (idsArray || []).forEach(id => {
    const clean = String(id || '').trim();
    if (clean) set.add(clean);
  });
  safeSetItem(DELETED_IDS_STORAGE_KEY, JSON.stringify(Array.from(set)));
  return set;
}

function removeDeletedRecordIdFromLocal(recordId) {
  if (!recordId) return;
  const set = getDeletedRecordIdsSet();
  const clean = String(recordId).trim();
  if (set.has(clean)) {
    set.delete(clean);
    safeSetItem(DELETED_IDS_STORAGE_KEY, JSON.stringify(Array.from(set)));
  }
}

let localCloudMeta = {
  rolesUpdatedAt: 0,
  usersUpdatedAt: 0,
  gateUpdatedAt: 0,
  unloadingUpdatedAt: 0,
  queuesUpdatedAt: 0,
  baUpdatedAt: 0,
  notificationsUpdatedAt: 0,
  masterSkuUpdatedAt: 0,
  scheduleUpdatedAt: 0,
  fuSellerUpdatedAt: 0,
  createPoUpdatedAt: 0,
  lastRecordId: '',
  lastAction: '',
  lastQueueRecordId: '',
  lastQueueAction: ''
};

// ============================================================================
// TELEMETRI BANDWIDTH PER-KLASTER (DB 1 s/d DB 12) & ETAG CACHE
// ============================================================================
function createEmptyBandwidthStats() {
  const byDb = {};
  for (let i = 1; i <= 12; i++) {
    byDb[`db${i}`] = { reads: 0, writes: 0, hit304: 0, bytesRead: 0, bytesWritten: 0 };
  }
  return {
    date: (typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().slice(0, 10)),
    sessionStartedAt: Date.now(),
    byDb
  };
}

let imsBandwidthTelemetry = (() => {
  try {
    const raw = localStorage.getItem(BANDWIDTH_TELEMETRY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const today = (typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().slice(0, 10));
      if (parsed && parsed.date === today && parsed.byDb) return parsed;
    }
  } catch (_e) {}
  return createEmptyBandwidthStats();
})();

let _bwPersistTimer = null;
function identifyDbKeyFromUrl(url) {
  const s = String(url || '').toLowerCase();
  const m = s.match(/ims-oxy-(db\d+)-/);
  if (m && m[1]) return m[1];
  try {
    const urls = getMultiDbUrls();
    for (let i = 1; i <= 12; i++) {
      const k = `db${i}`;
      if (urls[k] && s.includes(urls[k].toLowerCase().replace(/^https?:\/\//, ''))) {
        return k;
      }
    }
  } catch (_e) {}
  return 'db1';
}

function trackBandwidthMetric(dbKey, kind, byteCount = 0) {
  const key = /^db([1-9]|1[0-2])$/.test(String(dbKey || '')) ? String(dbKey) : 'db1';
  if (!imsBandwidthTelemetry || !imsBandwidthTelemetry.byDb) {
    imsBandwidthTelemetry = createEmptyBandwidthStats();
  }
  const bucket = imsBandwidthTelemetry.byDb[key] || (imsBandwidthTelemetry.byDb[key] = { reads: 0, writes: 0, hit304: 0, bytesRead: 0, bytesWritten: 0 });
  const bytes = Math.max(0, Number(byteCount) || 0);
  if (kind === 'write') {
    bucket.writes += 1;
    bucket.bytesWritten += bytes;
  } else if (kind === 'hit304') {
    bucket.hit304 += 1;
  } else {
    bucket.reads += 1;
    bucket.bytesRead += bytes;
  }
  if (!_bwPersistTimer) {
    _bwPersistTimer = setTimeout(() => {
      _bwPersistTimer = null;
      try { safeSetItem(BANDWIDTH_TELEMETRY_KEY, JSON.stringify(imsBandwidthTelemetry)); } catch (_e) {}
      if (typeof renderBandwidthTelemetryUI === 'function') {
        try { renderBandwidthTelemetryUI(); } catch (_e) {}
      }
    }, 1500);
  }
}

function getBandwidthTelemetrySummary() {
  const summary = { totalReads: 0, totalWrites: 0, totalHit304: 0, totalBytesRead: 0, totalBytesWritten: 0, byDb: {} };
  const src = (imsBandwidthTelemetry && imsBandwidthTelemetry.byDb) ? imsBandwidthTelemetry.byDb : {};
  for (let i = 1; i <= 12; i++) {
    const k = `db${i}`;
    const b = src[k] || { reads: 0, writes: 0, hit304: 0, bytesRead: 0, bytesWritten: 0 };
    summary.byDb[k] = { ...b };
    summary.totalReads += b.reads;
    summary.totalWrites += b.writes;
    summary.totalHit304 += b.hit304;
    summary.totalBytesRead += b.bytesRead;
    summary.totalBytesWritten += b.bytesWritten;
  }
  return summary;
}

function resetBandwidthTelemetry() {
  imsBandwidthTelemetry = createEmptyBandwidthStats();
  try { safeSetItem(BANDWIDTH_TELEMETRY_KEY, JSON.stringify(imsBandwidthTelemetry)); } catch (_e) {}
  if (typeof renderBandwidthTelemetryUI === 'function') renderBandwidthTelemetryUI();
}

function formatBytesHuman(bytes) {
  const b = Math.max(0, Number(bytes) || 0);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

function renderBandwidthTelemetryUI() {
  const summary = getBandwidthTelemetrySummary();
  const elDown = getEl('bwTelemetryTotalRead');
  const elUp = getEl('bwTelemetryTotalWrite');
  const el304 = getEl('bwTelemetryTotal304');
  const elGrid = getEl('bwTelemetryPerDbGrid');
  if (elDown) elDown.textContent = `${formatBytesHuman(summary.totalBytesRead)} (${summary.totalReads} req)`;
  if (elUp) elUp.textContent = `${formatBytesHuman(summary.totalBytesWritten)} (${summary.totalWrites} req)`;
  if (el304) el304.textContent = `${summary.totalHit304}x Hemat 304/Meta-Skip`;
  if (elGrid) {
    const labels = {
      db1: 'DB 1 Gate/Meta', db2: 'DB 2 Akun/Auth', db3: 'DB 3 Unloading',
      db4: 'DB 4 Foto Gate', db5: 'DB 5 Foto Bongkar', db6: 'DB 6 BA Inbound',
      db7: 'DB 7 Notifikasi', db8: 'DB 8 Master SKU', db9: 'DB 9 Schedule',
      db10: 'DB 10 PDF SJ', db11: 'DB 11 FU Seller', db12: 'DB 12 Create PO'
    };
    elGrid.innerHTML = Object.keys(summary.byDb).map(k => {
      const b = summary.byDb[k];
      return `
        <div class="p-2 rounded-lg border border-slate-200 bg-white flex flex-col gap-0.5 text-[10px]">
          <div class="font-bold text-slate-800 truncate">${labels[k] || k.toUpperCase()}</div>
          <div class="flex items-center justify-between text-slate-600">
            <span>↓ ${formatBytesHuman(b.bytesRead)}</span>
            <span>↑ ${formatBytesHuman(b.bytesWritten)}</span>
          </div>
          <div class="text-[9px] text-emerald-700 font-semibold">${b.hit304}x 0B cache hit</div>
        </div>
      `;
    }).join('');
  }
}

function readAllClusterEtags() {
  try {
    return JSON.parse(localStorage.getItem(CLUSTER_ETAGS_STORAGE_KEY) || '{}') || {};
  } catch (_e) {
    return {};
  }
}

function readClusterEtag(cacheKey) {
  const map = readAllClusterEtags();
  return String(map[cacheKey] || '');
}

function saveClusterEtag(cacheKey, etagVal) {
  if (!cacheKey) return;
  const map = readAllClusterEtags();
  if (etagVal) {
    map[cacheKey] = String(etagVal);
  } else {
    delete map[cacheKey];
  }
  try { safeSetItem(CLUSTER_ETAGS_STORAGE_KEY, JSON.stringify(map)); } catch (_e) {}
}

function clearClusterEtags() {
  try { localStorage.removeItem(CLUSTER_ETAGS_STORAGE_KEY); } catch (_e) {}
}

// ============================================================================
// FIREBASE AUTHENTICATION CLIENT (IDENTITY TOOLKIT REST + ?auth= TOKEN)
// Token ID hidup di RAM / sessionStorage (tidak pernah di localStorage permanen).
// ============================================================================
let _firebaseAuthState = (() => {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const raw = sessionStorage.getItem(FIREBASE_AUTH_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.idToken) return parsed;
      }
    }
  } catch (_e) {}
  return { uid: '', idToken: '', refreshToken: '', expiresAtMs: 0, authEmail: '' };
})();

let _firebaseAuthRefreshPromise = null;

function getFirebaseAuthConfig() {
  try {
    const raw = localStorage.getItem(FIREBASE_AUTH_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          apiKey: String(parsed.apiKey || '').trim(),
          projectId: String(parsed.projectId || 'imsoxycom').trim()
        };
      }
    }
  } catch (_e) {}
  return { apiKey: '', projectId: 'imsoxycom' };
}

function saveFirebaseAuthConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return false;
  const clean = {
    apiKey: String(cfg.apiKey || '').trim(),
    projectId: String(cfg.projectId || 'imsoxycom').trim()
  };
  return safeSetItem(FIREBASE_AUTH_CONFIG_KEY, JSON.stringify(clean));
}

async function tryAutoDiscoverFirebaseHostingConfig() {
  const current = getFirebaseAuthConfig();
  if (current.apiKey) return current;
  try {
    if (typeof window !== 'undefined' && window.location && /^https?:/.test(window.location.protocol)) {
      const res = await fetch('/__/firebase/init.json', { cache: 'no-store' }).catch(() => null);
      if (res && res.ok) {
        const json = await res.json().catch(() => null);
        if (json && json.apiKey) {
          saveFirebaseAuthConfig({ apiKey: json.apiKey, projectId: json.projectId || 'imsoxycom' });
          return { apiKey: String(json.apiKey).trim(), projectId: String(json.projectId || 'imsoxycom').trim() };
        }
      }
    }
  } catch (_e) {}
  return current;
}

function getFirebaseAuthState() {
  return _firebaseAuthState;
}

function setFirebaseAuthState(next) {
  if (!next || !next.idToken) return clearFirebaseAuthState();
  const expiresSec = Math.max(60, Number(next.expiresIn || 3600));
  _firebaseAuthState = {
    uid: String(next.localId || next.uid || ''),
    idToken: String(next.idToken || ''),
    refreshToken: String(next.refreshToken || _firebaseAuthState.refreshToken || ''),
    expiresAtMs: Date.now() + (expiresSec * 1000),
    authEmail: String(next.email || next.authEmail || '')
  };
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(FIREBASE_AUTH_SESSION_KEY, JSON.stringify(_firebaseAuthState));
    }
  } catch (_e) {}
  return _firebaseAuthState;
}

function clearFirebaseAuthState() {
  _firebaseAuthState = { uid: '', idToken: '', refreshToken: '', expiresAtMs: 0, authEmail: '' };
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(FIREBASE_AUTH_SESSION_KEY);
    }
  } catch (_e) {}
}

async function ensureValidFirebaseIdToken() {
  if (!_firebaseAuthState || !_firebaseAuthState.idToken) return '';
  if ((Date.now() + 90000) < (_firebaseAuthState.expiresAtMs || 0)) {
    return _firebaseAuthState.idToken;
  }
  if (!_firebaseAuthState.refreshToken) return _firebaseAuthState.idToken;
  if (_firebaseAuthRefreshPromise) return _firebaseAuthRefreshPromise;

  _firebaseAuthRefreshPromise = (async () => {
    try {
      const cfg = await tryAutoDiscoverFirebaseHostingConfig();
      if (!cfg.apiKey) return _firebaseAuthState.idToken;
      const body = `grant_type=refresh_token&refresh_token=${encodeURIComponent(_firebaseAuthState.refreshToken)}`;
      const res = await fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(cfg.apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body
      });
      if (!res.ok) return _firebaseAuthState.idToken;
      const data = await res.json();
      if (data && data.id_token) {
        setFirebaseAuthState({
          localId: data.user_id || _firebaseAuthState.uid,
          idToken: data.id_token,
          refreshToken: data.refresh_token || _firebaseAuthState.refreshToken,
          expiresIn: Number(data.expires_in) || 3600,
          email: _firebaseAuthState.authEmail
        });
        return _firebaseAuthState.idToken;
      }
      return _firebaseAuthState.idToken;
    } catch (_e) {
      return _firebaseAuthState.idToken || '';
    } finally {
      _firebaseAuthRefreshPromise = null;
    }
  })();
  return _firebaseAuthRefreshPromise;
}

function appendFirebaseAuthToUrl(rawUrl) {
  const url = String(rawUrl || '');
  if (!url || !(/firebasedatabase\.app|firebaseio\.com/i.test(url))) return url;
  if (/[?&](auth|access_token)=/i.test(url)) return url;
  const token = _firebaseAuthState && _firebaseAuthState.idToken ? String(_firebaseAuthState.idToken) : '';
  if (!token) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}auth=${encodeURIComponent(token)}`;
}

async function firebaseAuthIdentityRequest(actionPath, payload) {
  const cfg = await tryAutoDiscoverFirebaseHostingConfig();
  if (!cfg.apiKey) {
    const err = new Error('Firebase Web API Key belum dikonfigurasi.');
    err.code = 'MISSING_FIREBASE_API_KEY';
    throw err;
  }
  const url = `https://identitytoolkit.googleapis.com/v1/${actionPath}?key=${encodeURIComponent(cfg.apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {})
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (json && json.error && json.error.message) ? json.error.message : `HTTP ${res.status}`;
    const err = new Error(msg);
    err.code = msg;
    throw err;
  }
  return json;
}

function cleanFirebaseUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

function getMultiDbUrls() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(MULTI_DB_CONFIG_STORAGE_KEY) || '{}') || {};
  } catch (e) {
    saved = {};
  }
  const def = (typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS) ? DEFAULT_MULTI_DB_URLS : {};
  const db1 = cleanFirebaseUrl(def.db1 || saved.db1 || "https://ims-oxy-db1-gate-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db2 = cleanFirebaseUrl(def.db2 || saved.db2 || "https://ims-oxy-db2-auth-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db3 = cleanFirebaseUrl(def.db3 || saved.db3 || "https://ims-oxy-db3-unloading-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db4 = cleanFirebaseUrl(def.db4 || saved.db4 || "https://ims-oxy-db4-fotogate-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db5 = cleanFirebaseUrl(def.db5 || saved.db5 || "https://ims-oxy-db5-fotobongkar-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db6 = cleanFirebaseUrl(def.db6 || saved.db6 || "https://ims-oxy-db6-inbdtl-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db7 = cleanFirebaseUrl(def.db7 || saved.db7 || "https://ims-oxy-db7-notifikasi-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db8 = cleanFirebaseUrl(def.db8 || saved.db8 || "https://ims-oxy-db8-mastersku-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db9 = cleanFirebaseUrl(def.db9 || saved.db9 || "https://ims-oxy-db9-scheduleinb-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db10 = cleanFirebaseUrl(def.db10 || saved.db10 || "https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db11 = cleanFirebaseUrl(def.db11 || saved.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  const db12 = cleanFirebaseUrl(def.db12 || saved.db12 || "https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app");
  return { db1, db2, db3, db4, db5, db6, db7, db8, db9, db10, db11, db12 };
}

function saveMultiDbUrlsToLocal(urlsObj) {
  if (!urlsObj || typeof urlsObj !== 'object') return;
  const def = (typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS) ? DEFAULT_MULTI_DB_URLS : {};
  const cleaned = {
    db1: cleanFirebaseUrl(urlsObj.db1 || def.db1 || DEFAULT_CLOUD_DB_URL),
    db2: cleanFirebaseUrl(urlsObj.db2 || def.db2 || ''),
    db3: cleanFirebaseUrl(urlsObj.db3 || def.db3 || ''),
    db4: cleanFirebaseUrl(urlsObj.db4 || def.db4 || ''),
    db5: cleanFirebaseUrl(urlsObj.db5 || def.db5 || ''),
    db6: cleanFirebaseUrl(urlsObj.db6 || def.db6 || ''),
    db7: cleanFirebaseUrl(urlsObj.db7 || def.db7 || ''),
    db8: cleanFirebaseUrl(urlsObj.db8 || def.db8 || ''),
    db9: cleanFirebaseUrl(urlsObj.db9 || def.db9 || ''),
    db10: cleanFirebaseUrl(urlsObj.db10 || def.db10 || ''),
    db11: cleanFirebaseUrl(urlsObj.db11 || def.db11 || ''),
    db12: cleanFirebaseUrl(urlsObj.db12 || def.db12 || '')
  };
  safeSetItem(MULTI_DB_CONFIG_STORAGE_KEY, JSON.stringify(cleaned));
  if (cleaned.db1) {
    safeSetItem(CLOUD_URL_STORAGE_KEY, cleaned.db1);
  }
}

function getCloudDbUrl(dbKey = 'db1') {
  const urls = getMultiDbUrls();
  return urls[dbKey] || urls.db1;
}

function loadLocalCloudMeta() {
  try {
    const saved = JSON.parse(localStorage.getItem(CLOUD_META_STORAGE_KEY) || '{}');
    localCloudMeta = {
      rolesUpdatedAt: Number(saved.rolesUpdatedAt) || 0,
      usersUpdatedAt: Number(saved.usersUpdatedAt) || 0,
      gateUpdatedAt: Number(saved.gateUpdatedAt) || 0,
      unloadingUpdatedAt: Number(saved.unloadingUpdatedAt) || 0,
      queuesUpdatedAt: Number(saved.queuesUpdatedAt) || 0,
      baUpdatedAt: Number(saved.baUpdatedAt) || 0,
      notificationsUpdatedAt: Number(saved.notificationsUpdatedAt) || 0,
      masterSkuUpdatedAt: Number(saved.masterSkuUpdatedAt) || 0,
      scheduleUpdatedAt: Number(saved.scheduleUpdatedAt) || 0,
      fuSellerUpdatedAt: Number(saved.fuSellerUpdatedAt) || 0,
      createPoUpdatedAt: Number(saved.createPoUpdatedAt) || 0,
      lastRecordId: saved.lastRecordId || '',
      lastAction: saved.lastAction || '',
      lastQueueRecordId: saved.lastQueueRecordId || '',
      lastQueueAction: saved.lastQueueAction || ''
    };
  } catch (e) {}
}

function saveLocalCloudMeta() {
  safeSetItem(CLOUD_META_STORAGE_KEY, JSON.stringify(localCloudMeta));
}

function updateCloudBadge(isConnected) {
  const isOnline = Boolean(isConnected && (typeof navigator === 'undefined' || navigator.onLine !== false));

  // 1. Mobile App User Dropdown Badge (#cloudStatusBadgeMenu)
  const badgeMenu = getEl('cloudStatusBadgeMenu');
  if (badgeMenu) {
    if (isOnline) {
      badgeMenu.className = 'inline-flex items-center gap-1 text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 shadow-2xs';
      badgeMenu.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span><span>Aktif</span>';
    } else {
      badgeMenu.className = 'inline-flex items-center gap-1 text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 shadow-2xs';
      badgeMenu.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span><span>Offline</span>';
    }
  }

  // 2. Desktop Login Portal System Status Pill (#loginSystemStatusPill)
  const statusPill = getEl('loginSystemStatusPill');
  const statusDot = getEl('loginSystemStatusDot');
  const statusText = getEl('loginSystemStatusText');
  if (statusPill) {
    if (isOnline) {
      statusPill.className = 'hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[12px] leading-[16px] tracking-[0.02em] font-medium text-emerald-700 shadow-2xs transition-colors duration-200';
    } else {
      statusPill.className = 'hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 border border-rose-200/80 text-[12px] leading-[16px] tracking-[0.02em] font-medium text-rose-700 shadow-2xs transition-colors duration-200';
    }
  }
  if (statusDot) {
    statusDot.className = isOnline
      ? 'w-2 h-2 rounded-full bg-emerald-500 pulse-dot shrink-0'
      : 'w-2 h-2 rounded-full bg-rose-500 pulse-dot shrink-0';
  }
  if (statusText) {
    statusText.className = isOnline ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold';
    statusText.textContent = isOnline ? 'System Status: Online' : 'System Status: Offline';
  }

  // 3. Desktop Login Portal RTDB Tooltip Telemetry
  const rtdbDot = getEl('rtdb-tooltip-dot');
  const rtdbTitle = getEl('rtdb-tooltip-title');
  const rtdbSub = getEl('rtdb-tooltip-sub');
  const rtdbStatusWrap = getEl('rtdb-tooltip-status');
  if (rtdbStatusWrap) {
    rtdbStatusWrap.className = isOnline ? 'flex items-center gap-1.5 font-semibold text-emerald-400' : 'flex items-center gap-1.5 font-semibold text-rose-400';
  }
  if (rtdbDot) {
    rtdbDot.className = isOnline ? 'w-1.5 h-1.5 rounded-full bg-emerald-400 pulse-dot' : 'w-1.5 h-1.5 rounded-full bg-rose-400 pulse-dot';
  }
  if (rtdbTitle) {
    rtdbTitle.textContent = isOnline ? '12 RTDB Digunakan' : 'RTDB Terputus (Offline)';
  }
  if (rtdbSub) {
    rtdbSub.className = isOnline ? 'text-[10px] text-sky-200 font-normal mt-0.5' : 'text-[10px] text-rose-200 font-normal mt-0.5';
    rtdbSub.textContent = isOnline ? 'Cluster Aktif Realtime Sync (E2EE)' : 'Koneksi Cloud RTDB Offline';
  }

  // 4. Mobile Login Portal Status Dot
  const mobDot = getEl('loginMobileStatusDot');
  if (mobDot) {
    mobDot.className = isOnline ? 'w-1.5 h-1.5 rounded-full bg-emerald-500 pulse-dot' : 'w-1.5 h-1.5 rounded-full bg-rose-500 pulse-dot';
  }
}

// Timeout & Cadence Hemat Bandwidth (v1.5.7):
// SSE EventSource menangani update realtime (~0 polling penuh selama SSE sehat).
const CLOUD_FETCH_TIMEOUT_MS = 20000;
const CLOUD_FETCH_PHOTO_TIMEOUT_MS = 120000;
const CLOUD_SYNC_LOCK_STALE_MS = 45000;
// Diperpanjang dari 90 detik -> 4 jam agar resume tab/idle selalu mengandalkan meta-check ringan lebih dulu
const CLOUD_IDLE_FULL_PULL_MS = 4 * 60 * 60 * 1000;
// Diperpanjang dari 10 menit -> 6 jam jaring pengaman (SSE aktif mencegah full-pull periodik berulang)
const CLOUD_FULL_PULL_INTERVAL_MS = 6 * 60 * 60 * 1000;
const CLOUD_POLL_TICK_MS = 50000;
const CLOUD_WAKE_THROTTLE_MS = 8000;

async function fetchNoCache(url, options = {}) {
  const { timeoutMs, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Number(timeoutMs) || CLOUD_FETCH_TIMEOUT_MS);
  const method = String(rest.method || 'GET').toUpperCase();
  const dbKey = identifyDbKeyFromUrl(url);

  try {
    if (_firebaseAuthState && _firebaseAuthState.idToken && /firebasedatabase\.app|firebaseio\.com/i.test(String(url || ''))) {
      await ensureValidFirebaseIdToken().catch(() => '');
    }
    const finalUrl = appendFirebaseAuthToUrl(url);
    if (method === 'PUT' || method === 'PATCH' || method === 'POST') {
      const bodyLen = typeof rest.body === 'string' ? rest.body.length : 0;
      if (/firebasedatabase\.app|firebaseio\.com/i.test(String(url || ''))) {
        trackBandwidthMetric(dbKey, 'write', bodyLen);
      }
    }
    const response = await fetch(finalUrl, {
      ...rest,
      cache: 'no-store',
      signal: rest.signal || controller.signal
    });
    if (response && response.status === 304 && /firebasedatabase\.app|firebaseio\.com/i.test(String(url || ''))) {
      trackBandwidthMetric(dbKey, 'hit304', 0);
    } else if (response && method === 'GET' && /firebasedatabase\.app|firebaseio\.com/i.test(String(url || ''))) {
      const cl = response.headers && response.headers.get ? parseInt(response.headers.get('Content-Length') || '0', 10) : 0;
      if (cl > 0) trackBandwidthMetric(dbKey, 'read', cl);
    }
    return response;
  } finally {
    clearTimeout(timer);
  }
}

// Helper E2EE Read/Write terpusat untuk node Firebase RTDB (dengan dukungan ETag 304 & Decrypt)
async function fetchFirebaseJson(url, options = {}) {
  const dbKey = options.dbKey || identifyDbKeyFromUrl(url);
  const etagKey = options.etagKey || '';
  const cachedEtag = etagKey ? readClusterEtag(etagKey) : (options.ifNoneMatch || '');
  const headers = { ...(options.headers || {}) };
  if (options.useEtag || etagKey || cachedEtag) {
    headers['X-Firebase-ETag'] = 'true';
    if (!options.force && cachedEtag) {
      headers['If-None-Match'] = cachedEtag;
    }
  }
  const res = await fetchNoCache(url, { ...options, headers });
  if (!res) return { ok: false, status: 0, notModified: false, data: null, etag: '' };
  const respEtag = (res.headers && res.headers.get ? (res.headers.get('ETag') || res.headers.get('etag')) : '') || '';
  if (res.status === 304) {
    return { ok: true, status: 304, notModified: true, data: null, etag: cachedEtag || respEtag };
  }
  if (!res.ok) {
    return { ok: false, status: res.status, notModified: false, data: null, etag: respEtag };
  }
  const rawText = await res.text();
  if (!res.headers || !res.headers.get || !res.headers.get('Content-Length')) {
    trackBandwidthMetric(dbKey, 'read', rawText.length);
  }
  if (etagKey && respEtag) saveClusterEtag(etagKey, respEtag);
  let parsed = null;
  try { parsed = rawText ? JSON.parse(rawText) : null; } catch (_e) { parsed = null; }
  if (options.decrypt !== false && parsed && typeof OxyCrypto !== 'undefined' && OxyCrypto && OxyCrypto.hasUnlockedWdk()) {
    try {
      if (options.decryptMode === 'collection') {
        parsed = await OxyCrypto.decryptCollectionMapOrArray(parsed, { skipUndecryptable: Boolean(options.skipUndecryptable) });
      } else {
        parsed = await OxyCrypto.decryptPayload(parsed, { throwIfLocked: false });
      }
    } catch (_decErr) {}
  }
  return { ok: true, status: res.status, notModified: false, data: parsed, etag: respEtag };
}

async function prepareEncryptedWireObject(obj, encOptions = {}) {
  if (typeof OxyCrypto !== 'undefined' && OxyCrypto && OxyCrypto.hasUnlockedWdk()) {
    return OxyCrypto.encryptPayload(obj, encOptions);
  }
  return obj;
}

async function decodeWireObject(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  if (typeof OxyCrypto !== 'undefined' && OxyCrypto && OxyCrypto.isEncryptedEnvelope(raw)) {
    if (!OxyCrypto.hasUnlockedWdk()) return null;
    try {
      return await OxyCrypto.decryptPayload(raw, { throwIfLocked: false });
    } catch (_e) {
      return null;
    }
  }
  return raw;
}

// Kunci sinkronisasi tahan-basi: kalau proses sync sebelumnya menggantung (misal
// tab dibekukan saat jaringan mati), kunci dilepas otomatis agar poll berikutnya jalan.
function acquireCloudSyncLock(force = false) {
  if (isSyncingCloud) {
    if (!force && (!cloudSyncStartedAt || (Date.now() - cloudSyncStartedAt) < CLOUD_SYNC_LOCK_STALE_MS)) return false;
    console.warn('Kunci sinkronisasi cloud basi atau di-override — diambil alih.');
  }
  isSyncingCloud = true;
  cloudSyncStartedAt = Date.now();
  return true;
}

function releaseCloudSyncLock() {
  isSyncingCloud = false;
  cloudSyncStartedAt = 0;
}

function applyRemoteClusterUrlsIfValid(remoteClusterUrls) {
  if (!remoteClusterUrls || typeof remoteClusterUrls !== 'object') return false;
  const currentRaw = getMultiDbUrls();
  let changed = false;
  const nextConfig = { ...currentRaw };

  ['db1', 'db2', 'db3', 'db4', 'db5', 'db6', 'db7', 'db8', 'db9', 'db10', 'db11', 'db12'].forEach(k => {
    const rUrl = cleanFirebaseUrl(remoteClusterUrls[k]);
    if (rUrl && rUrl !== nextConfig[k] && remoteClusterUrls.forceUpdate) {
      nextConfig[k] = rUrl;
      changed = true;
    }
  });

  if (changed) {
    saveMultiDbUrlsToLocal(nextConfig);
  }
  return changed;
}

async function fetchDailyQueueSequenceFromCloud(dateStr) {
  if (!dateStr) return null;
  const db1Url = getCloudDbUrl('db1');
  if (!db1Url) return null;
  try {
    const res = await fetchNoCache(`${db1Url}/oxygen_bekasi/daily_queue_sequence/${encodeURIComponent(dateStr)}.json`);
    if (!res || !res.ok) return null;
    const data = await res.json();
    if (!data || typeof data !== 'object') return null;
    return Math.max(0, parseInt(data.last_sequence, 10) || 0);
  } catch (e) {
    return null;
  }
}

async function syncDailyQueueSequenceNodeToCloud(dateStr, seqNum) {
  if (!dateStr) return false;
  const db1Url = getCloudDbUrl('db1');
  if (!db1Url) return false;
  const cleanNum = Math.max(0, parseInt(seqNum || 0, 10) || 0);
  try {
    const res = await fetchNoCache(`${db1Url}/oxygen_bekasi/daily_queue_sequence/${encodeURIComponent(dateStr)}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tanggal: dateStr,
        last_sequence: cleanNum,
        updated_at: new Date().toISOString()
      })
    });
    return Boolean(res && res.ok);
  } catch (e) {
    console.warn('Gagal sinkron daily_queue_sequence ke DB 1:', e);
    return false;
  }
}

async function allocateNextDailyQueueNumberFromCloud(dateStr) {
  const todayStr = dateStr || getTodayDateStr();
  const db1Url = getCloudDbUrl('db1');
  if (!db1Url) {
    return typeof getNextDailyQueueNumber === 'function' ? getNextDailyQueueNumber() : '001';
  }
  const encDate = encodeURIComponent(todayStr);
  const queryTodayUrl = `${db1Url}/oxygen_bekasi/queues_gate.json?orderBy=${encodeURIComponent('"tanggal"')}&equalTo=${encodeURIComponent(JSON.stringify(todayStr))}`;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const [dqsRes, metaRes, gateQueryRes] = await Promise.all([
        fetchNoCache(`${db1Url}/oxygen_bekasi/daily_queue_sequence/${encDate}.json?t=${Date.now()}`, {
          headers: { 'X-Firebase-ETag': 'true' }
        }),
        fetchNoCache(`${db1Url}/oxygen_bekasi/meta.json`).catch(() => null),
        fetchFirebaseJson(queryTodayUrl, { dbKey: 'db1', decryptMode: 'collection', skipUndecryptable: true }).catch(() => null)
      ]);

      if (!dqsRes || !dqsRes.ok) break;
      const etag = dqsRes.headers ? (dqsRes.headers.get('ETag') || dqsRes.headers.get('etag')) : null;
      const dqsData = await dqsRes.json();
      const remoteMeta = (metaRes && metaRes.ok) ? await metaRes.json().catch(() => null) : null;
      const gateMap = (gateQueryRes && gateQueryRes.ok) ? gateQueryRes.data : null;

      const usedNumbers = new Set();
      let maxCloudRecordSeq = 0;
      if (gateMap && typeof gateMap === 'object') {
        Object.values(gateMap).forEach(rec => {
          if (rec && rec.tanggal === todayStr) {
            const num = parseInt(String(rec.noAntrian || '').replace(/\D/g, ''), 10);
            if (!isNaN(num) && num > 0) {
              usedNumbers.add(num);
              if (num > maxCloudRecordSeq) maxCloudRecordSeq = num;
            }
          }
        });
      }
      // Sertakan record hari ini dari cache lokal jika index DB belum siap di RTDB live
      (allRecords || []).forEach(rec => {
        if (rec && rec.tanggal === todayStr) {
          const num = parseInt(String(rec.noAntrian || '').replace(/\D/g, ''), 10);
          if (!isNaN(num) && num > 0) {
            usedNumbers.add(num);
            if (num > maxCloudRecordSeq) maxCloudRecordSeq = num;
          }
        }
      });

      const dqsSeq = (dqsData && typeof dqsData.last_sequence !== 'undefined')
        ? Math.max(0, parseInt(dqsData.last_sequence, 10) || 0)
        : null;
      const metaSeq = (remoteMeta && remoteMeta.maxDailySeqDate === todayStr)
        ? Math.max(0, parseInt(remoteMeta.maxDailySeqVal, 10) || 0)
        : 0;

      const cloudBaseline = dqsSeq !== null ? dqsSeq : metaSeq;
      const baseline = Math.max(cloudBaseline, maxCloudRecordSeq);
      let nextSeq = baseline + 1;
      while (usedNumbers.has(nextSeq)) {
        nextSeq++;
      }

      const headers = { 'Content-Type': 'application/json' };
      if (etag) headers['If-Match'] = etag;

      const putRes = await fetchNoCache(`${db1Url}/oxygen_bekasi/daily_queue_sequence/${encDate}.json`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          tanggal: todayStr,
          last_sequence: nextSeq,
          updated_at: new Date().toISOString()
        })
      });

      if (putRes && putRes.status === 412) {
        continue;
      }

      if (putRes && putRes.ok) {
        if (typeof setSavedDailyMaxSeqForDate === 'function') {
          setSavedDailyMaxSeqForDate(todayStr, nextSeq);
        }
        return String(nextSeq).padStart(3, '0');
      }
    } catch (err) {
      console.warn('Gagal alokasi nomor antrian cloud, fallback lokal:', err);
      break;
    }
  }

  return typeof getNextDailyQueueNumber === 'function' ? getNextDailyQueueNumber() : '001';
}

const QUEUE_META_ACTIONS = new Set(['SINGLE_UPDATE', 'SINGLE_DELETE', 'BULK_REPLACE', 'CLEAR_ALL']);

async function updateCloudMeta(patchObj) {
  const db1Url = getCloudDbUrl('db1');
  if (!db1Url || !patchObj || typeof patchObj !== 'object') return false;
  try {
    const payload = { ...patchObj };
    if (patchObj.lastAction && QUEUE_META_ACTIONS.has(String(patchObj.lastAction))) {
      payload.lastQueueAction = String(patchObj.lastAction);
      if (patchObj.lastRecordId !== undefined) {
        payload.lastQueueRecordId = String(patchObj.lastRecordId || '');
      }
    }

    const res = await fetchNoCache(`${db1Url}/oxygen_bekasi/meta.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);

    Object.assign(localCloudMeta, payload);
    saveLocalCloudMeta();
    return true;
  } catch (e) {
    console.warn('Gagal update meta cloud:', e);
    updateCloudBadge(false);
    return false;
  }
}

function extractGateTextPayload(r) {
  const hasIn = Boolean(r.hasFotoMasuk || (r.fotoMasuk && String(r.fotoMasuk).startsWith('data:image')));
  const hasOut = Boolean(r.hasFotoKeluar || (r.fotoKeluar && String(r.fotoKeluar).startsWith('data:image')));
  return {
    id: String(r.id),
    createdAtMs: Number(r.createdAtMs) || Date.now(),
    updatedAtMs: Number(r.updatedAtMs) || Date.now(),
    tanggal: r.tanggal || getTodayDateStr(),
    noAntrian: r.noAntrian || '001',
    noPolisi: r.noPolisi || '-',
    tipeKendaraan: r.tipeKendaraan || '-',
    namaDriver: r.namaDriver || '-',
    noHpDriver: r.noHpDriver || '-',
    namaSupplier: r.namaSupplier || '-',
    status: r.status || 'Masuk',
    waktuMasuk: r.waktuMasuk || '',
    securityMasuk: r.securityMasuk || '',
    waktuKeluar: r.waktuKeluar || '',
    securityKeluar: r.securityKeluar || '',
    catatan: r.catatan || '',
    scheduleId: r.scheduleId || '',
    hasFotoMasuk: hasIn,
    hasFotoKeluar: hasOut
  };
}

function sanitizeFuSellerCaseForCloud(fuCase) {
  if (!fuCase || typeof fuCase !== 'object') return null;
  const submissions = (typeof normalizeFuSubmissions === 'function')
    ? normalizeFuSubmissions(fuCase)
    : (Array.isArray(fuCase.submissions) ? fuCase.submissions : (fuCase.submissions && typeof fuCase.submissions === 'object' ? Object.values(fuCase.submissions) : []));

  return {
    status: fuCase.status || 'PENDING',
    firstFuAt: fuCase.firstFuAt || '',
    doneAt: fuCase.doneAt || '',
    doneBy: fuCase.doneBy || '',
    doneNote: fuCase.doneNote || '',
    updatedAtMs: Number(fuCase.updatedAtMs) || Date.now(),
    submissions: (submissions || []).map((s, idx) => {
      const cleanMsgs = (Array.isArray(s.messages) ? s.messages : []).map((m, mIdx) => ({
        messageId: String(m.messageId || m.id || ('MSG-' + (mIdx + 1))),
        ticketId: String(m.ticketId || s.ticketId || s.id || ('FU-' + (idx + 1))),
        recordId: String(m.recordId || ''),
        senderName: String(m.senderName || m.pengirim || 'Petugas'),
        senderUsername: String(m.senderUsername || ''),
        senderRole: String(m.senderRole || 'QC Inbound'),
        messageText: String(m.messageText || m.text || ''),
        hasPhotos: Boolean(m.hasPhotos || (Array.isArray(m.photos) && m.photos.length > 0)),
        photoCount: Array.isArray(m.photos) ? m.photos.length : (Number(m.photoCount) || 0),
        createdAt: String(m.createdAt || ''),
        createdAtMs: Number(m.createdAtMs) || 0,
        isSystemEvent: Boolean(m.isSystemEvent),
        eventType: String(m.eventType || '')
      }));
      return {
        id: s.id || ('FU-' + (idx + 1)),
        ticketId: s.ticketId || s.id || ('FU-' + (idx + 1)),
        ticketNumber: Number(s.ticketNumber) || (idx + 1),
        skuKode: String(s.skuKode || ''),
        skuDeskripsi: String(s.skuDeskripsi || ''),
        waktu: s.waktu || '',
        createdAt: s.createdAt || s.waktu || '',
        createdAtMs: Number(s.createdAtMs) || 0,
        pengirim: s.pengirim || '-',
        createdBy: s.createdBy || s.pengirim || '-',
        createdByUsername: String(s.createdByUsername || ''),
        createdByRole: String(s.createdByRole || 'QC Inbound'),
        kolom: s.kolom || '-',
        kategoriKendala: s.kategoriKendala || s.kolom || '-',
        catatan: s.catatan || '-',
        catatanAwal: s.catatanAwal || s.catatan || '-',
        isDone: Boolean(s.isDone),
        status: s.isDone ? 'DONE' : 'OPEN',
        waktuDoneFeedback: s.waktuDoneFeedback || '',
        closedAt: s.closedAt || s.waktuDoneFeedback || '',
        closedAtMs: Number(s.closedAtMs) || 0,
        petugasDoneFeedback: s.petugasDoneFeedback || '-',
        closedBy: s.closedBy || s.petugasDoneFeedback || '-',
        closedByRole: String(s.closedByRole || ''),
        catatanDoneFeedback: s.catatanDoneFeedback || '-',
        closedNote: s.closedNote || s.catatanDoneFeedback || '-',
        hasFoto: Boolean(s.hasFoto || (Array.isArray(s.foto) && s.foto.length > 0)),
        hasPhotos: Boolean(s.hasFoto || (Array.isArray(s.foto) && s.foto.length > 0)),
        fotoCount: Array.isArray(s.foto) ? s.foto.length : (Number(s.fotoCount) || 0),
        photoCount: Array.isArray(s.foto) ? s.foto.length : (Number(s.fotoCount) || 0),
        messages: cleanMsgs,
        updatedAtMs: Number(s.updatedAtMs) || 0
      };
    })
  };
}

function mergeFuSellerCase(remoteFuCase, localFuCase, fallbackRecord = null) {
  if (!remoteFuCase && !localFuCase) {
    return null;
  }

  const normLocal = (typeof normalizeFuSubmissions === 'function')
    ? normalizeFuSubmissions(localFuCase, fallbackRecord)
    : (Array.isArray(localFuCase?.submissions) ? localFuCase.submissions : []);
  const normRemote = (typeof normalizeFuSubmissions === 'function')
    ? normalizeFuSubmissions(remoteFuCase, fallbackRecord)
    : (Array.isArray(remoteFuCase?.submissions) ? remoteFuCase.submissions : []);

  if (normLocal.length === 0 && normRemote.length === 0) {
    return null;
  }

  const photoMap = new Map();
  const msgPhotoMap = new Map();
  normLocal.forEach((s, idx) => {
    const key = s.id || String(idx);
    if (Array.isArray(s.foto) && s.foto.length > 0) {
      photoMap.set(key, s.foto);
    }
    if (Array.isArray(s.messages)) {
      s.messages.forEach(m => {
        if (m && m.messageId && Array.isArray(m.photos) && m.photos.length > 0) {
          msgPhotoMap.set(`${key}__${m.messageId}`, m.photos);
        }
      });
    }
  });

  const baseCase = remoteFuCase || localFuCase || {};
  // Jangan pernah memilih berdasarkan .length karena menyebabkan kiriman yang dihapus selalu 'mental' kembali!
  // Tentukan submissions aktif berdasarkan timestamp modifikasi updatedAtMs
  const localTs = Number(localFuCase?.updatedAtMs || fallbackRecord?.updatedAtMs) || 0;
  const remoteTs = Number(remoteFuCase?.updatedAtMs) || 0;

  let chosenList;
  if (normRemote.length > 0 && normLocal.length > 0) {
    chosenList = (remoteTs >= localTs) ? normRemote : normLocal;
  } else if (normRemote.length > 0) {
    chosenList = normRemote;
  } else {
    chosenList = normLocal;
  }

  if (!chosenList || chosenList.length === 0) {
    return null;
  }

  const allSubsDone = chosenList.length > 0 && chosenList.every(s => Boolean(s.isDone || s.status === 'DONE' || s.waktuDoneFeedback || s.closedAt));
  const isDoneOverall = Boolean(
    allSubsDone ||
    ((chosenList.length === 0) && (
      (fallbackRecord && (fallbackRecord.waktuDoneFeedback || fallbackRecord.statusFuSeller === 'Done Feedback')) ||
      localFuCase?.status === 'DONE' ||
      remoteFuCase?.status === 'DONE'
    ))
  );

  const mergedSubmissions = chosenList.map((s, idx) => {
    const key = s.id || String(idx);
    const localPhotos = photoMap.get(key) || (normLocal[idx] && Array.isArray(normLocal[idx].foto) ? normLocal[idx].foto : []);
    const fotos = (Array.isArray(s.foto) && s.foto.length > 0) ? s.foto : localPhotos;
    const subDone = Boolean(s.isDone || s.status === 'DONE' || s.waktuDoneFeedback || s.closedAt || isDoneOverall);
    const mergedMsgs = (Array.isArray(s.messages) ? s.messages : []).map(m => {
      const mPhotos = (Array.isArray(m.photos) && m.photos.length > 0)
        ? m.photos
        : (msgPhotoMap.get(`${key}__${m.messageId}`) || []);
      return {
        ...m,
        photos: mPhotos,
        photoCount: mPhotos.length || Number(m.photoCount) || 0,
        hasPhotos: Boolean(m.hasPhotos || mPhotos.length > 0)
      };
    });
    return {
      ...s,
      foto: fotos,
      fotoCount: fotos.length || Number(s.fotoCount) || 0,
      hasFoto: Boolean(s.hasFoto || fotos.length > 0),
      isDone: subDone,
      status: subDone ? 'DONE' : 'OPEN',
      messages: mergedMsgs,
      waktuDoneFeedback: s.waktuDoneFeedback || (subDone && (fallbackRecord?.waktuDoneFeedback || baseCase.doneAt) ? (fallbackRecord?.waktuDoneFeedback || baseCase.doneAt) : ''),
      petugasDoneFeedback: s.petugasDoneFeedback || (subDone && (fallbackRecord?.petugasDoneFeedback || baseCase.doneBy) ? (fallbackRecord?.petugasDoneFeedback || baseCase.doneBy) : '-'),
      catatanDoneFeedback: s.catatanDoneFeedback || (subDone && (fallbackRecord?.catatanDoneFeedback || baseCase.doneNote) ? (fallbackRecord?.catatanDoneFeedback || baseCase.doneNote) : '-')
    };
  });

  const firstFu = (mergedSubmissions[0] && mergedSubmissions[0].waktu) || (remoteFuCase && remoteFuCase.firstFuAt) || (localFuCase && localFuCase.firstFuAt) || (fallbackRecord && fallbackRecord.waktuFuSeller) || '';
  const doneTimes = mergedSubmissions.filter(s => s.isDone && s.waktuDoneFeedback).map(s => s.waktuDoneFeedback);
  const latestDoneTime = doneTimes.length > 0 ? doneTimes[doneTimes.length - 1] : '';
  const doneAt = (isDoneOverall && (latestDoneTime || (remoteFuCase && remoteFuCase.doneAt) || (localFuCase && localFuCase.doneAt) || (fallbackRecord && fallbackRecord.waktuDoneFeedback))) || '';
  const doneBy = (isDoneOverall && ((remoteFuCase && remoteFuCase.doneBy) || (localFuCase && localFuCase.doneBy) || (fallbackRecord && fallbackRecord.petugasDoneFeedback))) || '';
  const doneNote = (isDoneOverall && ((remoteFuCase && remoteFuCase.doneNote) || (localFuCase && localFuCase.doneNote) || (fallbackRecord && fallbackRecord.catatanDoneFeedback))) || '';

  return {
    status: isDoneOverall ? 'DONE' : 'PENDING',
    firstFuAt: firstFu,
    doneAt: doneAt,
    doneBy: doneBy,
    doneNote: doneNote,
    submissions: mergedSubmissions,
    updatedAtMs: Math.max(localTs, remoteTs, Date.now())
  };
}

function extractUnloadingTextPayload(r) {
  const hasF1 = Boolean(r.hasFotoStart || (r.fotoStartUnloading && String(r.fotoStartUnloading).startsWith('data:image')));
  const hasF2 = Boolean(r.hasFotoFinish || (r.fotoFinishUnloading && String(r.fotoFinishUnloading).startsWith('data:image')));
  const hasF3 = Boolean(r.hasFotoBarang || (r.fotoBarangUnloading && String(r.fotoBarangUnloading).startsWith('data:image')));
  const hasF4 = Boolean(r.hasFotoDokumen || (r.fotoDokumenUnloading && String(r.fotoDokumenUnloading).startsWith('data:image')));
  const hasPdf = Boolean(r.hasPdfSjDo || (r.pdfSjDoData && String(r.pdfSjDoData).startsWith('data:')) || r.waktuUploadPdfSj);
  const payload = {
    id: String(r.id),
    updatedAtMs: Number(r.updatedAtMs) || Date.now(),
    namaBrand: r.namaBrand || '-',
    unloadingStatus: r.unloadingStatus || 'Menunggu Bongkar',
    qcOfficer: r.qcOfficer || '',
    adminSjOfficer: r.adminSjOfficer || '',
    adminPdfSjOfficer: r.adminPdfSjOfficer || '',
    totalKoli: r.totalKoli || '',
    totalPcs: r.totalPcs || '',
    totalPalet: r.totalPalet || '',
    waktuStartUnloading: r.waktuStartUnloading || '',
    waktuFinishUnloading: r.waktuFinishUnloading || '',
    waktuUploadSj: r.waktuUploadSj || '',
    waktuUploadPdfSj: r.waktuUploadPdfSj || '',
    pdfSjDoFileName: r.pdfSjDoFileName || '',
    pdfSjDoFileSize: Number(r.pdfSjDoFileSize) || 0,
    alasanLateAntrian: r.alasanLateAntrian || '',
    petugasAlasanAntrian: r.petugasAlasanAntrian || '',
    waktuInputAlasanAntrian: r.waktuInputAlasanAntrian || '',
    alasanDelayBongkar: r.alasanDelayBongkar || '',
    petugasAlasanBongkar: r.petugasAlasanBongkar || '',
    waktuInputAlasanBongkar: r.waktuInputAlasanBongkar || '',
    waktuStartReceive: r.waktuStartReceive || '',
    waktuFinishReceive: r.waktuFinishReceive || '',
    statusSlaReceive: r.statusSlaReceive || '',
    alasanDelayReceive: r.alasanDelayReceive || '',
    hasFotoStart: hasF1,
    hasFotoFinish: hasF2,
    hasFotoBarang: hasF3,
    hasFotoDokumen: hasF4,
    hasPdfSjDo: hasPdf
  };

  // Proteksi mutlak DB 3: bersihkan setiap string besar atau base64 agar bandwith DB 3 tetap super ringan
  for (const k of Object.keys(payload)) {
    if (typeof payload[k] === 'string' && (payload[k].startsWith('data:image') || payload[k].length > 4000)) {
      payload[k] = '';
    }
  }
  return payload;
}

function extractGatePhotoPayload(r) {
  const payload = {};
  if (r.fotoMasuk && String(r.fotoMasuk).startsWith('data:image')) payload.fotoMasuk = r.fotoMasuk;
  if (r.fotoKeluar && String(r.fotoKeluar).startsWith('data:image')) payload.fotoKeluar = r.fotoKeluar;
  return payload;
}

function extractUnloadingPhotoPayload(r) {
  const payload = {};
  if (r.fotoStartUnloading && String(r.fotoStartUnloading).startsWith('data:image')) payload.fotoStartUnloading = r.fotoStartUnloading;
  if (r.fotoFinishUnloading && String(r.fotoFinishUnloading).startsWith('data:image')) payload.fotoFinishUnloading = r.fotoFinishUnloading;
  if (r.fotoBarangUnloading && String(r.fotoBarangUnloading).startsWith('data:image')) payload.fotoBarangUnloading = r.fotoBarangUnloading;
  if (r.fotoDokumenUnloading && String(r.fotoDokumenUnloading).startsWith('data:image')) payload.fotoDokumenUnloading = r.fotoDokumenUnloading;
  return payload;
}

function extractFuSellerPayload(r) {
  if (!r) return null;
  const fuCase = sanitizeFuSellerCaseForCloud(r.fuSellerCase);
  const subs = (typeof normalizeFuSubmissions === 'function')
    ? normalizeFuSubmissions(r.fuSellerCase, r)
    : (Array.isArray(r.fuSellerCase?.submissions) ? r.fuSellerCase.submissions : []);

  let lastMsgAt = '';
  let lastMsgPreview = '';
  let latestMsgMs = 0;

  const cleanSubs = subs.map((s, idx) => {
    const fotoCount = Array.isArray(s.foto) ? s.foto.length : (Number(s.fotoCount) || 0);
    const hasFoto = Boolean(s.hasFoto || (Array.isArray(s.foto) && s.foto.length > 0));
    const cleanMsgs = (Array.isArray(s.messages) ? s.messages : []).map((m, mIdx) => {
      const mPhotos = Array.isArray(m.photos) ? m.photos.filter(Boolean) : [];
      const mTs = Number(m.createdAtMs) || 0;
      if (mTs >= latestMsgMs && (m.messageText || m.createdAt)) {
        latestMsgMs = mTs;
        lastMsgAt = m.createdAt || s.waktu || '';
        lastMsgPreview = `${m.senderName || 'Petugas'}: ${String(m.messageText || '').slice(0, 80)}`;
      }
      return {
        messageId: String(m.messageId || m.id || ('MSG-' + (mIdx + 1))),
        ticketId: String(m.ticketId || s.ticketId || s.id || ('FU-' + (idx + 1))),
        recordId: String(r.id || ''),
        senderName: String(m.senderName || m.pengirim || 'Petugas'),
        senderUsername: String(m.senderUsername || ''),
        senderRole: String(m.senderRole || 'QC Inbound'),
        messageText: String(m.messageText || m.text || ''),
        hasPhotos: Boolean(m.hasPhotos || mPhotos.length > 0),
        photoCount: mPhotos.length || Number(m.photoCount) || 0,
        createdAt: String(m.createdAt || ''),
        createdAtMs: mTs,
        isSystemEvent: Boolean(m.isSystemEvent),
        eventType: String(m.eventType || '')
      };
    });
    if (!lastMsgPreview && s.catatan && s.catatan !== '-') {
      lastMsgAt = s.waktu || '';
      lastMsgPreview = `${s.pengirim || 'Petugas'}: ${String(s.catatan).slice(0, 80)}`;
    }
    return {
      id: s.id || ('FU-' + (idx + 1)),
      ticketId: s.ticketId || s.id || ('FU-' + (idx + 1)),
      ticketNumber: Number(s.ticketNumber) || (idx + 1),
      skuKode: String(s.skuKode || ''),
      skuDeskripsi: String(s.skuDeskripsi || ''),
      waktu: s.waktu || '',
      createdAt: s.createdAt || s.waktu || '',
      createdAtMs: Number(s.createdAtMs) || 0,
      pengirim: s.pengirim || '-',
      createdBy: s.createdBy || s.pengirim || '-',
      createdByUsername: String(s.createdByUsername || ''),
      createdByRole: String(s.createdByRole || 'QC Inbound'),
      kolom: s.kolom || '-',
      kategoriKendala: s.kategoriKendala || s.kolom || '-',
      catatan: s.catatan || '-',
      catatanAwal: s.catatanAwal || s.catatan || '-',
      isDone: Boolean(s.isDone),
      status: s.isDone ? 'DONE' : 'OPEN',
      waktuDoneFeedback: s.waktuDoneFeedback || '',
      closedAt: s.closedAt || s.waktuDoneFeedback || '',
      closedAtMs: Number(s.closedAtMs) || 0,
      petugasDoneFeedback: s.petugasDoneFeedback || '-',
      closedBy: s.closedBy || s.petugasDoneFeedback || '-',
      closedByRole: String(s.closedByRole || ''),
      catatanDoneFeedback: s.catatanDoneFeedback || '-',
      closedNote: s.closedNote || s.catatanDoneFeedback || '-',
      hasFoto: hasFoto,
      hasPhotos: hasFoto,
      fotoCount: fotoCount,
      photoCount: fotoCount,
      messages: cleanMsgs,
      updatedAtMs: Number(s.updatedAtMs) || Number(r.updatedAtMs) || Date.now()
    };
  });

  const totalTickets = cleanSubs.length;
  const doneTickets = cleanSubs.filter(s => s.isDone).length;
  const openTickets = Math.max(0, totalTickets - doneTickets);
  const allClosed = totalTickets > 0 && openTickets === 0;
  const firstTicketTime = (cleanSubs[0] && cleanSubs[0].waktu) || r.waktuFuSeller || '';
  const doneTimes = cleanSubs.filter(s => s.isDone && s.waktuDoneFeedback).map(s => s.waktuDoneFeedback);
  const latestDoneTime = allClosed ? (doneTimes[doneTimes.length - 1] || r.waktuDoneFeedback || '') : '';

  return {
    id: String(r.id),
    recordId: String(r.id),
    noAntrian: r.noAntrian || '',
    noPolisi: r.noPolisi || '',
    namaSupplier: r.namaSupplier || '',
    namaBrand: r.namaBrand || '',
    tanggal: r.tanggal || '',
    statusFuSeller: allClosed ? 'Done Feedback' : (totalTickets > 0 ? 'Waiting Feedback' : (r.statusFuSeller || '')),
    kolomFuSeller: r.kolomFuSeller || (cleanSubs[cleanSubs.length - 1]?.kolom || ''),
    catatanFuSeller: r.catatanFuSeller || (cleanSubs[cleanSubs.length - 1]?.catatan || ''),
    waktuFuSeller: firstTicketTime,
    petugasFuSeller: r.petugasFuSeller || (cleanSubs[0]?.pengirim || ''),
    waktuDoneFeedback: latestDoneTime,
    catatanDoneFeedback: allClosed ? (r.catatanDoneFeedback || cleanSubs[cleanSubs.length - 1]?.catatanDoneFeedback || '') : '',
    petugasDoneFeedback: allClosed ? (r.petugasDoneFeedback || cleanSubs[cleanSubs.length - 1]?.petugasDoneFeedback || '') : '',
    totalTickets,
    openTickets,
    doneTickets,
    lastMessageAt: lastMsgAt,
    lastMessagePreview: lastMsgPreview,
    fuSellerCase: fuCase ? {
      ...fuCase,
      status: allClosed ? 'DONE' : 'PENDING',
      firstFuAt: firstTicketTime,
      doneAt: latestDoneTime,
      submissions: cleanSubs,
      updatedAtMs: Number(r.fuSellerCase?.updatedAtMs || r.updatedAtMs) || Date.now()
    } : null,
    updatedAtMs: Number(r.updatedAtMs) || Date.now()
  };
}

function extractFuSellerPhotoPayload(r) {
  if (!r) return {};
  const subs = (typeof normalizeFuSubmissions === 'function')
    ? normalizeFuSubmissions(r.fuSellerCase, r)
    : (Array.isArray(r.fuSellerCase?.submissions) ? r.fuSellerCase.submissions : []);
  const fuPhotos = {};
  let hasAnyFuPhoto = false;
  subs.forEach((s, idx) => {
    const tKey = s.id || String(idx);
    if (Array.isArray(s.foto) && s.foto.length > 0) {
      const validPhotos = s.foto.filter(f => f && String(f).startsWith('data:image'));
      if (validPhotos.length > 0) {
        fuPhotos[tKey] = validPhotos;
        hasAnyFuPhoto = true;
      }
    }
    if (Array.isArray(s.messages)) {
      s.messages.forEach(m => {
        if (m && m.messageId && Array.isArray(m.photos) && m.photos.length > 0) {
          const validMsgPhotos = m.photos.filter(f => f && String(f).startsWith('data:image'));
          if (validMsgPhotos.length > 0) {
            if (!fuPhotos.msgPhotos) fuPhotos.msgPhotos = {};
            if (!fuPhotos.msgPhotos[tKey]) fuPhotos.msgPhotos[tKey] = {};
            fuPhotos.msgPhotos[tKey][m.messageId] = validMsgPhotos;
            hasAnyFuPhoto = true;
          }
        }
      });
    }
  });
  return hasAnyFuPhoto ? fuPhotos : {};
}

function mergeGateAndUnloadingRecord(gateObj, unlObj, existingLocal = null, fallbackKey = '') {
  const base = existingLocal ? { ...existingLocal } : {};
  const g = gateObj || {};
  const u = unlObj || {};
  const hasRemoteUnl = Boolean(unlObj && typeof unlObj === 'object');
  const resolvedId = String(fallbackKey || g.id || u.id || base.id || `INB-${Date.now()}`).trim();

  // Smart conflict resolution untuk Admin SJ / PO / DO (Foto 4 & File PDF SJ/PO/DO DB 10):
  // Jangan biarkan upload SJ lokal yang sah ditimpa oleh data remote DB 3 yang masih kosong/tertinggal!
  const localHasSj = Boolean(
    base.waktuUploadSj ||
    base.hasFotoDokumen ||
    (base.fotoDokumenUnloading && String(base.fotoDokumenUnloading).startsWith('data:image'))
  );
  const remoteHasSj = Boolean(
    u.waktuUploadSj ||
    u.hasFotoDokumen ||
    (u.fotoDokumenUnloading && String(u.fotoDokumenUnloading).startsWith('data:image'))
  );

  const localHasPdf = Boolean(
    base.hasPdfSjDo ||
    base.waktuUploadPdfSj ||
    (base.pdfSjDoData && String(base.pdfSjDoData).startsWith('data:'))
  );
  const remoteHasPdf = Boolean(
    u.hasPdfSjDo ||
    u.waktuUploadPdfSj ||
    (u.pdfSjDoData && String(u.pdfSjDoData).startsWith('data:'))
  );

  const resolvedWaktuUploadSj = (remoteHasSj ? (u.waktuUploadSj || base.waktuUploadSj || '') : (localHasSj ? base.waktuUploadSj : '')) || '';
  const resolvedAdminSjOfficer = (remoteHasSj ? (u.adminSjOfficer || base.adminSjOfficer || '') : (localHasSj ? base.adminSjOfficer : '')) || '';
  const resolvedTotalPcs = (remoteHasSj && u.totalPcs ? u.totalPcs : '') || base.totalPcs || (hasRemoteUnl ? (u.totalPcs || '') : '') || '';
  const resolvedTotalKoli = (remoteHasSj && u.totalKoli ? u.totalKoli : '') || base.totalKoli || (hasRemoteUnl ? (u.totalKoli || '') : '') || '';

  const resolvedWaktuUploadPdfSj = (remoteHasPdf ? (u.waktuUploadPdfSj || base.waktuUploadPdfSj || '') : (localHasPdf ? base.waktuUploadPdfSj : '')) || '';
  const resolvedAdminPdfSjOfficer = (remoteHasPdf ? (u.adminPdfSjOfficer || base.adminPdfSjOfficer || '') : (localHasPdf ? base.adminPdfSjOfficer : '')) || '';
  const resolvedPdfSjDoFileName = (remoteHasPdf ? (u.pdfSjDoFileName || base.pdfSjDoFileName || '') : (localHasPdf ? base.pdfSjDoFileName : '')) || '';
  const resolvedPdfSjDoFileSize = Number(remoteHasPdf ? (u.pdfSjDoFileSize || base.pdfSjDoFileSize || 0) : (localHasPdf ? base.pdfSjDoFileSize : 0)) || 0;
  const resolvedPdfSjDoData = (u.pdfSjDoData && String(u.pdfSjDoData).startsWith('data:'))
    ? u.pdfSjDoData
    : (base.pdfSjDoData || '');

  // Foto Masuk & Keluar
  const resolvedFotoMasuk = (g.fotoMasuk && String(g.fotoMasuk).startsWith('data:image')) ? g.fotoMasuk : (base.fotoMasuk || '');
  const resolvedFotoKeluar = (g.fotoKeluar && String(g.fotoKeluar).startsWith('data:image')) ? g.fotoKeluar : (base.fotoKeluar || '');

  // Foto-foto Unloading 1 - 4 (Pertahankan foto lokal jika remote tidak mengirim data:image)
  const resolvedFotoStart = (u.fotoStartUnloading && String(u.fotoStartUnloading).startsWith('data:image'))
    ? u.fotoStartUnloading
    : (base.fotoStartUnloading || g.fotoStartUnloading || '');

  const resolvedFotoFinish = (u.fotoFinishUnloading && String(u.fotoFinishUnloading).startsWith('data:image'))
    ? u.fotoFinishUnloading
    : (base.fotoFinishUnloading || g.fotoFinishUnloading || '');

  const resolvedFotoBarang = (u.fotoBarangUnloading && String(u.fotoBarangUnloading).startsWith('data:image'))
    ? u.fotoBarangUnloading
    : (base.fotoBarangUnloading || g.fotoBarangUnloading || '');

  const resolvedFotoDokumen = (u.fotoDokumenUnloading && String(u.fotoDokumenUnloading).startsWith('data:image'))
    ? u.fotoDokumenUnloading
    : (base.fotoDokumenUnloading || g.fotoDokumenUnloading || '');

  const hasIn = Boolean(g.hasFotoMasuk || base.hasFotoMasuk || resolvedFotoMasuk);
  const hasOut = Boolean(g.hasFotoKeluar || base.hasFotoKeluar || resolvedFotoKeluar);
  const hasF1 = Boolean(u.hasFotoStart || base.hasFotoStart || resolvedFotoStart || u.waktuStartUnloading || base.waktuStartUnloading);
  const hasF2 = Boolean(u.hasFotoFinish || base.hasFotoFinish || resolvedFotoFinish || u.waktuFinishUnloading || base.waktuFinishUnloading);
  const hasF3 = Boolean(u.hasFotoBarang || base.hasFotoBarang || resolvedFotoBarang);
  const hasF4 = Boolean(remoteHasSj || localHasSj || u.hasFotoDokumen || base.hasFotoDokumen || resolvedFotoDokumen || resolvedWaktuUploadSj);
  const hasPdf = Boolean(remoteHasPdf || localHasPdf || resolvedPdfSjDoData || resolvedWaktuUploadPdfSj);

  // Evaluasi status unloading secara progresif (v1.5.5: Selesai Lengkap dicapai setelah Foto SJ + File PDF SJ/PO/DO terupload)
  let resolvedUnloadingStatus = 'Menunggu Bongkar';
  const rawStatus = hasRemoteUnl ? (u.unloadingStatus || 'Menunggu Bongkar') : (base.unloadingStatus || 'Menunggu Bongkar');
  if (hasPdf && (localHasSj || remoteHasSj || hasF4)) {
    if (hasF2 || (rawStatus && (rawStatus.includes('Finish') || rawStatus.includes('Selesai')))) {
      resolvedUnloadingStatus = 'Selesai Lengkap (QC + SJ/PO/DO)';
    } else {
      resolvedUnloadingStatus = rawStatus;
    }
  } else if (hasF2 || (rawStatus && (rawStatus.includes('Finish') || rawStatus === 'Selesai Bongkar' || rawStatus.includes('Selesai Lengkap')))) {
    resolvedUnloadingStatus = 'Finish Unloading QC';
  } else if (hasF1 || (rawStatus && (rawStatus.includes('Sedang') || rawStatus === 'Sedang Dibongkar'))) {
    resolvedUnloadingStatus = 'Sedang Dibongkar';
  } else {
    resolvedUnloadingStatus = rawStatus;
  }

  const merged = {
    ...base,
    ...g,
    ...u,
    id: resolvedId,
    createdAtMs: Number(g.createdAtMs || base.createdAtMs || Date.now()),
    updatedAtMs: Math.max(Number(g.updatedAtMs) || 0, Number(u.updatedAtMs) || 0, Number(base.updatedAtMs) || 0),
    namaBrand: hasRemoteUnl ? (u.namaBrand || base.namaBrand || '-') : (g.namaBrand || base.namaBrand || '-'),
    unloadingStatus: resolvedUnloadingStatus,
    qcOfficer: hasRemoteUnl ? (u.qcOfficer || base.qcOfficer || '') : (g.qcOfficer || base.qcOfficer || ''),
    adminSjOfficer: resolvedAdminSjOfficer,
    adminPdfSjOfficer: resolvedAdminPdfSjOfficer,
    totalKoli: resolvedTotalKoli,
    totalPcs: resolvedTotalPcs,
    totalPalet: hasRemoteUnl ? (u.totalPalet || base.totalPalet || '') : (g.totalPalet || base.totalPalet || ''),
    waktuStartUnloading: hasRemoteUnl ? (u.waktuStartUnloading || base.waktuStartUnloading || '') : (g.waktuStartUnloading || base.waktuStartUnloading || ''),
    waktuFinishUnloading: hasRemoteUnl ? (u.waktuFinishUnloading || base.waktuFinishUnloading || '') : (g.waktuFinishUnloading || base.waktuFinishUnloading || ''),
    waktuUploadSj: resolvedWaktuUploadSj,
    waktuUploadPdfSj: resolvedWaktuUploadPdfSj,
    pdfSjDoFileName: resolvedPdfSjDoFileName,
    pdfSjDoFileSize: resolvedPdfSjDoFileSize,
    alasanLateAntrian: hasRemoteUnl ? (u.alasanLateAntrian || base.alasanLateAntrian || '') : (g.alasanLateAntrian || base.alasanLateAntrian || ''),
    petugasAlasanAntrian: hasRemoteUnl ? (u.petugasAlasanAntrian || base.petugasAlasanAntrian || '') : (g.petugasAlasanAntrian || base.petugasAlasanAntrian || ''),
    waktuInputAlasanAntrian: hasRemoteUnl ? (u.waktuInputAlasanAntrian || base.waktuInputAlasanAntrian || '') : (g.waktuInputAlasanAntrian || base.waktuInputAlasanAntrian || ''),
    alasanDelayBongkar: hasRemoteUnl ? (u.alasanDelayBongkar || base.alasanDelayBongkar || '') : (g.alasanDelayBongkar || base.alasanDelayBongkar || ''),
    petugasAlasanBongkar: hasRemoteUnl ? (u.petugasAlasanBongkar || base.petugasAlasanBongkar || '') : (g.petugasAlasanBongkar || base.petugasAlasanBongkar || ''),
    waktuInputAlasanBongkar: hasRemoteUnl ? (u.waktuInputAlasanBongkar || base.waktuInputAlasanBongkar || '') : (g.waktuInputAlasanBongkar || base.waktuInputAlasanBongkar || ''),
    // Urusan FU Seller/BD murni diselaraskan secara eksklusif via DB 11 (bukan DB 3 atau DB 1)
    statusFuSeller: base.statusFuSeller || '',
    fuSellerCase: base.fuSellerCase || null,
    kolomFuSeller: base.kolomFuSeller || '',
    catatanFuSeller: base.catatanFuSeller || '',
    waktuFuSeller: base.waktuFuSeller || '',
    petugasFuSeller: base.petugasFuSeller || '',
    waktuDoneFeedback: base.waktuDoneFeedback || '',
    catatanDoneFeedback: base.catatanDoneFeedback || '',
    petugasDoneFeedback: base.petugasDoneFeedback || '',
    waktuStartReceive: hasRemoteUnl ? (u.waktuStartReceive || base.waktuStartReceive || '') : (g.waktuStartReceive || base.waktuStartReceive || ''),
    waktuFinishReceive: hasRemoteUnl ? (u.waktuFinishReceive || base.waktuFinishReceive || '') : (g.waktuFinishReceive || base.waktuFinishReceive || ''),
    statusSlaReceive: hasRemoteUnl ? (u.statusSlaReceive || base.statusSlaReceive || '') : (g.statusSlaReceive || base.statusSlaReceive || ''),
    alasanDelayReceive: hasRemoteUnl ? (u.alasanDelayReceive || base.alasanDelayReceive || '') : (g.alasanDelayReceive || base.alasanDelayReceive || ''),
    scheduleId: g.scheduleId || u.scheduleId || base.scheduleId || ''
  };

  merged.fotoMasuk = resolvedFotoMasuk;
  merged.fotoKeluar = resolvedFotoKeluar;
  merged.fotoStartUnloading = resolvedFotoStart;
  merged.fotoFinishUnloading = resolvedFotoFinish;
  merged.fotoBarangUnloading = resolvedFotoBarang;
  merged.fotoDokumenUnloading = resolvedFotoDokumen;
  merged.pdfSjDoData = resolvedPdfSjDoData;

  merged.hasFotoMasuk = hasIn;
  merged.hasFotoKeluar = hasOut;
  merged.hasFotoStart = hasF1;
  merged.hasFotoFinish = hasF2;
  merged.hasFotoBarang = hasF3;
  merged.hasFotoDokumen = hasF4;
  merged.hasPdfSjDo = hasPdf;

  return merged;
}

let _lastWakeSyncAt = 0;

async function initCloudSync() {
  loadLocalCloudMeta();
  const db1Url = getCloudDbUrl('db1');
  if (!db1Url) {
    updateCloudBadge(false);
    return;
  }

  if (cloudEventSource) {
    cloudEventSource.close();
    cloudEventSource = null;
  }
  if (cloudPollTimer) {
    clearInterval(cloudPollTimer);
    cloudPollTimer = null;
  }

  await ensureValidFirebaseIdToken().catch(() => '');

  // Hydrate cache lokal secara instan (0 byte jaringan) sebelum meta check tunggal
  if (typeof hydrateNotificationsFromIDB === 'function') {
    hydrateNotificationsFromIDB().catch(() => null);
  }
  if (typeof loadBaInboundFromDB6 === 'function') {
    loadBaInboundFromDB6(false).catch(() => null);
  }
  if (typeof loadMasterSkuFromDB8 === 'function') {
    loadMasterSkuFromDB8(false).catch(() => null);
  }
  if (typeof loadScheduleInboundFromDB9 === 'function') {
    loadScheduleInboundFromDB9(false).catch(() => null);
  }
  if (typeof loadCreatePoFromDB12 === 'function') {
    loadCreatePoFromDB12(false).catch(() => null);
  }

  await checkMetaAndSyncSilent(true);

  if (typeof renderBandwidthTelemetryUI === 'function') {
    renderBandwidthTelemetryUI();
  }

  startCloudStream();
  cloudPollTimer = setInterval(cloudPollTick, CLOUD_POLL_TICK_MS);
}

// Satu siklus polling fallback: HANYA jalan saat SSE EventSource tidak OPEN,
// atau untuk safety-net >6 jam. TIDAK PERNAH memanggil loadNotificationsFromDB7() periodik!
function cloudPollTick() {
  if (document.hidden) return;
  if (!getCloudDbUrl('db1')) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const sseOpen = Boolean(cloudEventSource && typeof EventSource !== 'undefined' && cloudEventSource.readyState === EventSource.OPEN);
  if (Date.now() - lastFullPullAt >= CLOUD_FULL_PULL_INTERVAL_MS) {
    lastFullPullAt = Date.now();
    pullFromCloudSilent(true, true).catch(() => null);
  } else if (!sseOpen) {
    checkMetaAndSyncSilent(false).catch(() => null);
  }
}

// Koneksi stream meta (SSE) dengan auto-reconnect + token ?auth=
function startCloudStream() {
  const db1Url = getCloudDbUrl('db1');
  if (!db1Url || typeof EventSource === 'undefined') return;
  if (cloudEventSource) {
    cloudEventSource.close();
    cloudEventSource = null;
  }
  try {
    const streamUrl = appendFirebaseAuthToUrl(`${db1Url}/oxygen_bekasi/meta.json`);
    cloudEventSource = new EventSource(streamUrl);
    cloudEventSource.onopen = () => {
      cloudStreamRetryDelay = 5000;
      updateCloudBadge(true);
    };
    cloudEventSource.onerror = () => {
      updateCloudBadge(false);
      if (cloudEventSource && cloudEventSource.readyState === EventSource.CLOSED) {
        scheduleCloudStreamRetry();
      }
    };
    const triggerDebouncedMetaCheck = () => {
      if (cloudDebounceTimer) clearTimeout(cloudDebounceTimer);
      cloudDebounceTimer = setTimeout(() => checkMetaAndSyncSilent(false).catch(() => null), 450);
    };
    cloudEventSource.addEventListener('put', triggerDebouncedMetaCheck);
    cloudEventSource.addEventListener('patch', triggerDebouncedMetaCheck);
  } catch (e) {
    console.warn('SSE meta fallback ke polling:', e);
    scheduleCloudStreamRetry();
  }
}

function scheduleCloudStreamRetry() {
  const delay = cloudStreamRetryDelay || 5000;
  cloudStreamRetryDelay = Math.min(delay * 2, 60000);
  setTimeout(async () => {
    if (document.hidden) return;
    if (!getCloudDbUrl('db1')) return;
    await ensureValidFirebaseIdToken().catch(() => '');
    startCloudStream();
  }, delay);
}

// Penanganan "bangun dari idle": selalu cek meta ringan dulu (ETag 304 -> 0 byte bila sama),
// tidak lagi memaksa reload DB 6/7/8/9/11/12 secara membabi buta!
async function resumeCloudSyncAfterWake(reason) {
  if (!getCloudDbUrl('db1')) return;
  const now = Date.now();
  if ((now - _lastWakeSyncAt) < CLOUD_WAKE_THROTTLE_MS && reason !== 'online') {
    return;
  }
  _lastWakeSyncAt = now;
  const idleMs = now - Math.max(lastCloudSyncAt, lastFullPullAt);

  await ensureValidFirebaseIdToken().catch(() => '');

  if (!cloudEventSource || (typeof EventSource !== 'undefined' && cloudEventSource.readyState === EventSource.CLOSED)) {
    cloudStreamRetryDelay = 5000;
    startCloudStream();
  }
  if (!cloudPollTimer) {
    cloudPollTimer = setInterval(cloudPollTick, CLOUD_POLL_TICK_MS);
  }

  try {
    if (idleMs >= CLOUD_IDLE_FULL_PULL_MS) {
      lastFullPullAt = Date.now();
      await checkMetaAndSyncSilent(true);
      console.info(`Sinkronisasi meta pasca idle panjang (${reason}), jeda ${(idleMs / 1000).toFixed(0)} detik.`);
    } else {
      await checkMetaAndSyncSilent(true);
    }
  } catch (e) {
    console.warn('Gagal resume sinkronisasi cloud:', e);
  }
}

// Bangun dari tab tersembunyi / tidur perangkat
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !getCloudDbUrl('db1')) return;
  resumeCloudSyncAfterWake('visibilitychange');
});

// Jaringan kembali setelah offline
window.addEventListener('online', () => {
  resumeCloudSyncAfterWake('online');
});

// Jaringan terputus / offline
window.addEventListener('offline', () => {
  updateCloudBadge(false);
});

// Halaman dipulihkan dari bfcache (tombol back/forward setelah lama)
window.addEventListener('pageshow', (e) => {
  if (e && e.persisted) resumeCloudSyncAfterWake('pageshow');
});

async function syncWithCloudNow(forceRefreshChart = true) {
  const db1Url = getCloudDbUrl('db1');
  if (!db1Url) return;
  const icon = getEl('iconSyncSpin');
  if (icon) icon.classList.add('fa-spin');
  if (typeof showCustomToast === 'function') {
    showCustomToast('Menyinkronkan seluruh klaster 12-DB Cloud...', true);
  }
  try {
    await Promise.all([
      pullFromCloudSilent(forceRefreshChart, true, true),
      (typeof loadBaInboundFromDB6 === 'function' ? loadBaInboundFromDB6(true).catch(e => console.warn('Sync DB6 err:', e)) : Promise.resolve()),
      (typeof loadNotificationsFromDB7 === 'function' ? loadNotificationsFromDB7(true, { force: true }).catch(e => console.warn('Sync DB7 err:', e)) : Promise.resolve()),
      (typeof loadMasterSkuFromDB8 === 'function' ? loadMasterSkuFromDB8(true).catch(e => console.warn('Sync DB8 err:', e)) : Promise.resolve()),
      (typeof loadScheduleInboundFromDB9 === 'function' ? loadScheduleInboundFromDB9(true).catch(e => console.warn('Sync DB9 err:', e)) : Promise.resolve()),
      (typeof loadFuSellerFromDB11 === 'function' ? loadFuSellerFromDB11(true).catch(e => console.warn('Sync DB11 err:', e)) : Promise.resolve()),
      (typeof loadCreatePoFromDB12 === 'function' ? loadCreatePoFromDB12(true).catch(e => console.warn('Sync DB12 err:', e)) : Promise.resolve())
    ]);

    const activeCount = Array.isArray(allRecords) ? allRecords.filter(r => r && r.status === 'Masuk').length : 0;
    const baCount = Array.isArray(baInboundRecords) ? baInboundRecords.length : 0;
    const skuCount = Array.isArray(masterSkuRecords) ? masterSkuRecords.length : 0;
    const schedCount = Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords.length : 0;
    const fuCount = Array.isArray(allRecords) ? allRecords.filter(r => r && (r.waktuFuSeller || r.statusFuSeller || r.fuSellerCase)).length : 0;
    const poCount = Array.isArray(createPoRecords) ? createPoRecords.length : 0;

    if (typeof showInteractiveActionNotification === 'function') {
      showInteractiveActionNotification({
        title: 'Sinkronisasi Data Cloud Selesai!',
        subtitle: 'Seluruh data antrian, progres bongkar, akun, role, BA Inbound, Log Notifikasi, Master SKU, Schedule Inbound, Feedback Inbound, & Template PO telah diperbarui.',
        badgeText: '12-DB CLOUD SYNC',
        theme: 'sky',
        icon: 'fa-cloud-bolt',
        details: [
          { label: 'Total Antrian Inbound', value: `${allRecords.length} Armada (${activeCount} Aktif)` },
          { label: 'Rekap Data BA (DB 6)', value: `${baCount} Dokumen` },
          { label: 'Master SKU (DB 8)', value: `${skuCount} SKU Aktif` },
          { label: 'Schedule Inbound (DB 9)', value: `${schedCount} Jadwal` },
          { label: 'Feedback Inbound (DB 11)', value: `${fuCount} Kasus` },
          { label: 'Template PO (DB 12)', value: `${poCount} Dokumen PO` }
        ],
        autoCloseMs: 4200
      });
    } else if (typeof showCustomToast === 'function') {
      showCustomToast(`Sinkronisasi Cloud Selesai! (${allRecords.length} Antrian, ${skuCount} SKU, ${schedCount} Jadwal, ${poCount} PO)`, true);
    }
  } catch (err) {
    console.error('Gagal syncWithCloudNow:', err);
    if (typeof showCustomAlert === 'function') {
      showCustomAlert('Sinkronisasi Cloud Mengalami Kendala: ' + (err.message || err));
    }
  } finally {
    if (icon) icon.classList.remove('fa-spin');
  }
}

function normalizeQueueRecordList(rawQueues) {
  if (!rawQueues) return [];
  const deletedSet = getDeletedRecordIdsSet();
  let list = [];
  if (Array.isArray(rawQueues)) {
    list = rawQueues.filter(Boolean).map((item, idx) => ({
      ...item,
      id: (item.id && String(item.id) !== 'undefined') ? String(item.id) : `INB-${item.createdAtMs || (Date.now() + idx)}`
    }));
  } else {
    list = Object.entries(rawQueues)
      .filter(([, val]) => Boolean(val))
      .map(([key, val], idx) => ({
        ...val,
        id: (val.id && String(val.id) !== 'undefined') ? String(val.id) : (key || `INB-${val.createdAtMs || (Date.now() + idx)}`)
      }));
  }
  return list.filter(item => item && item.id && !deletedSet.has(String(item.id).trim()));
}

async function checkMetaAndSyncSilent(forceRefreshChart = false) {
  const db1Url = getCloudDbUrl('db1');
  if (!db1Url || !acquireCloudSyncLock()) return;

  try {
    const metaFetch = await fetchFirebaseJson(`${db1Url}/oxygen_bekasi/meta.json`, {
      dbKey: 'db1',
      etagKey: 'meta_db1',
      decrypt: false,
      force: Boolean(forceRefreshChart && allRecords.length === 0)
    });
    if (!metaFetch.ok) throw new Error('HTTP ' + metaFetch.status);
    updateCloudBadge(true);

    const localUsersHaveCreds = typeof getUsersList === 'function'
      ? getUsersList().some(u => u && (u.passwordHash || u.password))
      : true;

    if (metaFetch.notModified && allRecords.length > 0 && localUsersHaveCreds) {
      lastCloudSyncAt = Date.now();
      return;
    }

    const remoteMeta = metaFetch.data;
    if (!remoteMeta) {
      releaseCloudSyncLock();
      await pullFromCloudSilent(forceRefreshChart, true);
      return;
    }

    if (remoteMeta.clusterUrls) {
      applyRemoteClusterUrlsIfValid(remoteMeta.clusterUrls);
    }

    if (Array.isArray(remoteMeta.deletedIds) && remoteMeta.deletedIds.length > 0 && remoteMeta.lastAction === 'SINGLE_DELETE') {
      addDeletedRecordIdsToLocal(remoteMeta.deletedIds);
    }

    const remoteQueueTs = Math.max(Number(remoteMeta.queuesUpdatedAt) || 0, Number(remoteMeta.gateUpdatedAt) || 0, Number(remoteMeta.unloadingUpdatedAt) || 0);
    const localQueueTs = Math.max(Number(localCloudMeta.queuesUpdatedAt) || 0, Number(localCloudMeta.gateUpdatedAt) || 0, Number(localCloudMeta.unloadingUpdatedAt) || 0);

    const isAfterDeleteOrClear = remoteMeta.lastAction === 'SINGLE_DELETE' || remoteMeta.lastAction === 'CLEAR_ALL' || remoteMeta.lastQueueAction === 'SINGLE_DELETE' || remoteMeta.lastQueueAction === 'CLEAR_ALL';

    // Gunakan pointer antrian terisolasi agar aksi DB lain (PO/FU/Schedule/Notif/BA/SKU) TIDAK memicu full pull DB 1/2/3!
    const remoteQueueAction = remoteMeta.lastQueueAction || (QUEUE_META_ACTIONS.has(String(remoteMeta.lastAction || '')) ? remoteMeta.lastAction : '');
    const remoteQueueRecId = remoteMeta.lastQueueRecordId || (QUEUE_META_ACTIONS.has(String(remoteMeta.lastAction || '')) ? remoteMeta.lastRecordId : '');
    const remotePointerChanged = Boolean(
      (remoteQueueAction && remoteQueueAction !== (localCloudMeta.lastQueueAction || '')) ||
      (remoteQueueRecId && String(remoteQueueRecId) !== String(localCloudMeta.lastQueueRecordId || ''))
    );

    let remoteDqsSeq = null;
    if (remoteMeta.maxDailySeqDate) {
      if (
        (remoteQueueTs > localQueueTs || remotePointerChanged || isAfterDeleteOrClear) &&
        remoteMeta.maxDailySeqDate === getTodayDateStr()
      ) {
        remoteDqsSeq = await fetchDailyQueueSequenceFromCloud(remoteMeta.maxDailySeqDate);
      }
      const remMax = remoteDqsSeq !== null ? remoteDqsSeq : (Number(remoteMeta.maxDailySeqVal) || 0);
      if (typeof reconcileDailyMaxSeqFromCloud === 'function') {
        reconcileDailyMaxSeqFromCloud(remoteMeta.maxDailySeqDate, remMax, allRecords);
      } else if (typeof setSavedDailyMaxSeqForDate === 'function') {
        const curLocalMax = getSavedDailyMaxSeqForDate(remoteMeta.maxDailySeqDate);
        if (remoteQueueAction === 'SINGLE_DELETE' || remMax > curLocalMax) {
          setSavedDailyMaxSeqForDate(remoteMeta.maxDailySeqDate, remMax);
        }
      }
    }

    const urls = getMultiDbUrls();
    let needUiRefresh = false;

    if ((remoteMeta.rolesUpdatedAt || 0) > localCloudMeta.rolesUpdatedAt) {
      const rFetch = await fetchFirebaseJson(`${urls.db2}/oxygen_bekasi/roles.json`, { dbKey: 'db2' }).catch(() => null);
      if (rFetch && rFetch.ok && Array.isArray(rFetch.data) && rFetch.data.length > 0) {
        safeSetItem(ROLES_STORAGE_KEY, JSON.stringify(normalizeRolesArray(rFetch.data)));
        if (currentUser && typeof applyRolePermissionsUI === 'function') applyRolePermissionsUI(false);
        localCloudMeta.rolesUpdatedAt = remoteMeta.rolesUpdatedAt;
      }
    }

    if (((remoteMeta.usersUpdatedAt || 0) > localCloudMeta.usersUpdatedAt) || !localUsersHaveCreds) {
      if (typeof syncUsersDirectoryFromCloud === 'function') {
        await syncUsersDirectoryFromCloud(remoteMeta.usersUpdatedAt, { forceDirectFetch: !localUsersHaveCreds }).catch(() => null);
      } else {
        const uFetch = await fetchFirebaseJson(`${urls.db2}/oxygen_bekasi/users.json`, { dbKey: 'db2' }).catch(() => null);
        if (uFetch && uFetch.ok && Array.isArray(uFetch.data) && uFetch.data.length > 0) {
          const protectFn = typeof mergeAndProtectUsers === 'function' ? mergeAndProtectUsers : null;
          const currentLocal = (typeof getUsersList === 'function') ? getUsersList() : [];
          const mergedUsers = protectFn ? protectFn(uFetch.data, currentLocal) : uFetch.data;
          safeSetItem(USERS_STORAGE_KEY, JSON.stringify(mergedUsers));
        }
      }
      localCloudMeta.usersUpdatedAt = remoteMeta.usersUpdatedAt;
    }

    if ((remoteMeta.baUpdatedAt || 0) > (localCloudMeta.baUpdatedAt || 0)) {
      if (typeof loadBaInboundFromDB6 === 'function') {
        await loadBaInboundFromDB6(true, { remoteUpdatedAt: remoteMeta.baUpdatedAt }).catch(() => null);
      }
      localCloudMeta.baUpdatedAt = remoteMeta.baUpdatedAt;
    }

    if ((remoteMeta.notificationsUpdatedAt || 0) > (localCloudMeta.notificationsUpdatedAt || 0)) {
      if (typeof loadNotificationsFromDB7 === 'function') {
        await loadNotificationsFromDB7(true, { remoteUpdatedAt: remoteMeta.notificationsUpdatedAt }).catch(() => null);
      }
      localCloudMeta.notificationsUpdatedAt = remoteMeta.notificationsUpdatedAt;
    }

    if ((remoteMeta.masterSkuUpdatedAt || 0) > (localCloudMeta.masterSkuUpdatedAt || 0)) {
      if (typeof loadMasterSkuFromDB8 === 'function') {
        await loadMasterSkuFromDB8(true, { remoteUpdatedAt: remoteMeta.masterSkuUpdatedAt }).catch(() => null);
      }
      localCloudMeta.masterSkuUpdatedAt = remoteMeta.masterSkuUpdatedAt;
    }

    if ((remoteMeta.scheduleUpdatedAt || 0) > (localCloudMeta.scheduleUpdatedAt || 0)) {
      if (typeof loadScheduleInboundFromDB9 === 'function') {
        await loadScheduleInboundFromDB9(true, { remoteUpdatedAt: remoteMeta.scheduleUpdatedAt }).catch(() => null);
      }
      localCloudMeta.scheduleUpdatedAt = remoteMeta.scheduleUpdatedAt;
    }

    if ((remoteMeta.fuSellerUpdatedAt || 0) > (localCloudMeta.fuSellerUpdatedAt || 0)) {
      if (typeof loadFuSellerFromDB11 === 'function') {
        await loadFuSellerFromDB11(true, { remoteUpdatedAt: remoteMeta.fuSellerUpdatedAt }).catch(() => null);
      }
      localCloudMeta.fuSellerUpdatedAt = remoteMeta.fuSellerUpdatedAt;
    }

    if ((remoteMeta.createPoUpdatedAt || 0) > (localCloudMeta.createPoUpdatedAt || 0)) {
      if (typeof loadCreatePoFromDB12 === 'function') {
        await loadCreatePoFromDB12(true, { remoteUpdatedAt: remoteMeta.createPoUpdatedAt }).catch(() => null);
      }
      localCloudMeta.createPoUpdatedAt = remoteMeta.createPoUpdatedAt;
    }

    if (
      remoteQueueTs > localQueueTs ||
      remotePointerChanged ||
      (allRecords.length === 0 && !isAfterDeleteOrClear)
    ) {
      if (
        localQueueTs > 0 &&
        remoteQueueAction === 'SINGLE_DELETE' &&
        remoteQueueRecId
      ) {
        const idsToDelete = String(remoteQueueRecId).split(',').map(s => s.trim()).filter(Boolean);
        addDeletedRecordIdsToLocal(idsToDelete);
        const nonUnloadedDates = new Set();
        const pendingLocalDeletes = [];
        for (const delId of idsToDelete) {
          const existingRec = findRecordByIdRobust(delId);
          if (existingRec) {
            if (typeof hasRecordUnloadingActivity === 'function' && hasRecordUnloadingActivity(existingRec)) {
              if (typeof lockDailySeqBeforeDelete === 'function') {
                lockDailySeqBeforeDelete(existingRec);
              }
            } else if (existingRec.tanggal) {
              nonUnloadedDates.add(existingRec.tanggal);
            }
          }
          allRecords = allRecords.filter(x => String(x.id).trim() !== String(delId).trim());
          if (typeof window !== 'undefined') window.allRecords = allRecords;
          recordByIdMap.delete(String(delId).trim());
          pendingLocalDeletes.push(delId);
        }
        await deleteLocalRecordsNoReload(pendingLocalDeletes);
        await loadAllRecordsFromDB(true);
        if (typeof recalculateDailyMaxSeqForDate === 'function') {
          nonUnloadedDates.forEach(d => recalculateDailyMaxSeqForDate(d, allRecords));
        }
        if (remoteMeta.maxDailySeqDate && typeof reconcileDailyMaxSeqFromCloud === 'function') {
          const postDelRemMax = remoteDqsSeq !== null ? remoteDqsSeq : (Number(remoteMeta.maxDailySeqVal) || 0);
          reconcileDailyMaxSeqFromCloud(remoteMeta.maxDailySeqDate, postDelRemMax, allRecords);
        }
      } else if (
        localQueueTs > 0 &&
        allRecords.length > 0 &&
        remoteQueueAction === 'SINGLE_UPDATE' &&
        remoteQueueRecId
      ) {
        const targetId = remoteQueueRecId;
        const [gFetch, uFetch] = await Promise.all([
          fetchFirebaseJson(`${urls.db1}/oxygen_bekasi/queues_gate/${encodeURIComponent(targetId)}.json`, { dbKey: 'db1' }).catch(() => null),
          fetchFirebaseJson(`${urls.db3}/oxygen_bekasi/queues_unloading/${encodeURIComponent(targetId)}.json`, { dbKey: 'db3' }).catch(() => null)
        ]);
        const gateItem = (gFetch && gFetch.ok) ? gFetch.data : null;
        const unlItem = (uFetch && uFetch.ok) ? uFetch.data : null;

        if (gateItem || unlItem) {
          const existingLocal = findRecordByIdRobust(targetId);
          const merged = mergeGateAndUnloadingRecord(gateItem, unlItem, existingLocal, targetId);
          await upsertSingleLocalRecord(merged, true);
          if (gateItem && gateItem.status === 'Masuk' && window.GateInSpeakerAlerts && typeof window.GateInSpeakerAlerts.handleRemoteGateIn === 'function') {
            window.GateInSpeakerAlerts.handleRemoteGateIn(gateItem);
          }
        } else {
          const legFetch = await fetchFirebaseJson(`${urls.db1}/oxygen_bekasi/queues/${encodeURIComponent(targetId)}.json`, { dbKey: 'db1' }).catch(() => null);
          if (legFetch && legFetch.ok && legFetch.data) {
            const legItem = legFetch.data;
            await upsertSingleLocalRecord(legItem, true);
            if (legItem.status === 'Masuk' && window.GateInSpeakerAlerts && typeof window.GateInSpeakerAlerts.handleRemoteGateIn === 'function') {
              window.GateInSpeakerAlerts.handleRemoteGateIn(legItem);
            }
          }
        }
      } else if (remoteQueueAction === 'CLEAR_ALL') {
        if (typeof setSavedDailyMaxSeqForDate === 'function') {
          setSavedDailyMaxSeqForDate(getTodayDateStr(), 0);
        }
        await replaceLocalQueueStore([], true);
      } else {
        releaseCloudSyncLock();
        await pullFromCloudSilent(true, true);
        return;
      }

      localCloudMeta.queuesUpdatedAt = remoteQueueTs;
      localCloudMeta.gateUpdatedAt = Number(remoteMeta.gateUpdatedAt) || remoteQueueTs;
      localCloudMeta.unloadingUpdatedAt = Number(remoteMeta.unloadingUpdatedAt) || remoteQueueTs;
      localCloudMeta.lastRecordId = remoteMeta.lastRecordId || '';
      localCloudMeta.lastAction = remoteMeta.lastAction || '';
      localCloudMeta.lastQueueRecordId = remoteQueueRecId || '';
      localCloudMeta.lastQueueAction = remoteQueueAction || '';
      needUiRefresh = true;
    }

    saveLocalCloudMeta();
    lastCloudSyncAt = Date.now();
    if (needUiRefresh && forceRefreshChart) {
      updateUIState(true);
    }
  } catch (err) {
    console.warn('Gagal cek meta Cloud:', err);
    updateCloudBadge(false);
  } finally {
    releaseCloudSyncLock();
  }
}

async function pullFromCloudSilent(forceRefreshChart = false, forceFullPull = false, forceLock = false) {
  if (!forceFullPull) {
    return checkMetaAndSyncSilent(forceRefreshChart);
  }

  const db1Url = getCloudDbUrl('db1');
  if (!db1Url || !acquireCloudSyncLock(forceLock)) return;

  try {
    let remoteMeta = null;
    const metaFetch = await fetchFirebaseJson(`${db1Url}/oxygen_bekasi/meta.json`, {
      dbKey: 'db1',
      etagKey: 'meta_db1_full',
      decrypt: false,
      force: true
    }).catch(() => null);
    if (metaFetch && metaFetch.ok && metaFetch.data) {
      remoteMeta = metaFetch.data;
      if (remoteMeta.clusterUrls) {
        applyRemoteClusterUrlsIfValid(remoteMeta.clusterUrls);
      }
      if (Array.isArray(remoteMeta.deletedIds) && remoteMeta.deletedIds.length > 0 && remoteMeta.lastAction === 'SINGLE_DELETE') {
        addDeletedRecordIdsToLocal(remoteMeta.deletedIds);
      }
      if (remoteMeta.maxDailySeqDate && typeof setSavedDailyMaxSeqForDate === 'function') {
        const curMax = getSavedDailyMaxSeqForDate(remoteMeta.maxDailySeqDate);
        const remMax = Number(remoteMeta.maxDailySeqVal) || 0;
        if (remoteMeta.lastAction === 'SINGLE_DELETE' || remMax > curMax) {
          setSavedDailyMaxSeqForDate(remoteMeta.maxDailySeqDate, remMax);
        }
      }
    }

    const urls = getMultiDbUrls();
    const todayStr = getTodayDateStr();

    const [rolesFetch, gateFetch, unlFetch, dqsRes] = await Promise.all([
      fetchFirebaseJson(`${urls.db2}/oxygen_bekasi/roles.json`, { dbKey: 'db2' }).catch(() => null),
      fetchFirebaseJson(`${urls.db1}/oxygen_bekasi/queues_gate.json`, { dbKey: 'db1', etagKey: 'queues_gate_db1', decryptMode: 'collection', skipUndecryptable: true, force: true }).catch(() => null),
      fetchFirebaseJson(`${urls.db3}/oxygen_bekasi/queues_unloading.json`, { dbKey: 'db3', etagKey: 'queues_unl_db3', decryptMode: 'collection', skipUndecryptable: true, force: true }).catch(() => null),
      fetchNoCache(`${urls.db1}/oxygen_bekasi/daily_queue_sequence/${encodeURIComponent(todayStr)}.json`).catch(() => null)
    ]);

    updateCloudBadge(true);

    let rolesData = (rolesFetch && rolesFetch.ok) ? rolesFetch.data : null;
    if (!rolesData && urls.db2 !== urls.db1) {
      const fbRoles = await fetchFirebaseJson(`${urls.db1}/oxygen_bekasi/roles.json`, { dbKey: 'db1' }).catch(() => null);
      if (fbRoles && fbRoles.ok) rolesData = fbRoles.data;
    }
    if (Array.isArray(rolesData) && rolesData.length > 0) {
      safeSetItem(ROLES_STORAGE_KEY, JSON.stringify(normalizeRolesArray(rolesData)));
      if (currentUser && typeof applyRolePermissionsUI === 'function') applyRolePermissionsUI(false);
    } else if (!rolesFetch || rolesFetch.status !== 401) {
      await pushRolesToCloud(getRolesList());
    }

    if (typeof syncUsersDirectoryFromCloud === 'function') {
      await syncUsersDirectoryFromCloud(Number(remoteMeta && remoteMeta.usersUpdatedAt) || 0).catch(() => null);
    } else {
      const usersFetch = await fetchFirebaseJson(`${urls.db2}/oxygen_bekasi/users.json`, { dbKey: 'db2' }).catch(() => null);
      const usersData = (usersFetch && usersFetch.ok) ? usersFetch.data : null;
      const protectFn = typeof mergeAndProtectUsers === 'function' ? mergeAndProtectUsers : null;
      const localUsers = (typeof getUsersList === 'function') ? getUsersList() : [];
      if (Array.isArray(usersData) && usersData.length > 0) {
        const mergedUsers = protectFn ? protectFn(usersData, localUsers) : usersData;
        safeSetItem(USERS_STORAGE_KEY, JSON.stringify(mergedUsers));
      }
    }

    let gateMap = (gateFetch && gateFetch.ok) ? gateFetch.data : null;
    let unlMap = (unlFetch && unlFetch.ok) ? unlFetch.data : null;

    const hasModernQueueHistory = Boolean(
      remoteMeta && (
        remoteMeta.lastAction === 'SINGLE_DELETE' ||
        remoteMeta.lastAction === 'CLEAR_ALL' ||
        remoteMeta.gateUpdatedAt
      )
    );

    if (!gateMap && !hasModernQueueHistory) {
      const legacyFetch = await fetchFirebaseJson(`${urls.db1}/oxygen_bekasi/queues.json`, { dbKey: 'db1', decryptMode: 'collection', skipUndecryptable: true }).catch(() => null);
      if (legacyFetch && legacyFetch.ok && legacyFetch.data) {
        const legacyList = normalizeQueueRecordList(legacyFetch.data);
        if (legacyList.length > 0) {
          gateMap = {};
          unlMap = unlMap || {};
          legacyList.forEach(item => {
            gateMap[item.id] = item;
            unlMap[item.id] = item;
          });
        }
      }
    }

    const localMap = new Map();
    allRecords.forEach(r => {
      if (r && r.id) localMap.set(String(r.id), r);
    });

    const cloudIds = new Set(Object.keys(gateMap || {}));
    const mergedRecords = [];

    cloudIds.forEach(id => {
      if (!id || id === 'undefined') return;
      const gItem = gateMap ? gateMap[id] : null;
      const uItem = unlMap ? (unlMap[id] || (gItem && gItem.id ? unlMap[gItem.id] : null)) : null;
      const locItem = localMap.get(String(id)) || (gItem && gItem.id ? localMap.get(String(gItem.id)) : null);
      if (gItem) {
        const merged = mergeGateAndUnloadingRecord(gItem, uItem, locItem, id);
        mergedRecords.push(merged);
      }
    });

    const dqsData = (dqsRes && dqsRes.ok) ? await dqsRes.json().catch(() => null) : null;
    const dqsSeq = (dqsData && typeof dqsData.last_sequence !== 'undefined')
      ? Math.max(0, parseInt(dqsData.last_sequence, 10) || 0)
      : null;
    const remTodayMetaSeq = (remoteMeta && remoteMeta.maxDailySeqDate === todayStr)
      ? Math.max(0, parseInt(remoteMeta.maxDailySeqVal, 10) || 0)
      : 0;
    const authoritativeTodaySeq = dqsSeq !== null ? dqsSeq : remTodayMetaSeq;
    if (typeof reconcileDailyMaxSeqFromCloud === 'function') {
      reconcileDailyMaxSeqFromCloud(todayStr, authoritativeTodaySeq, mergedRecords);
      if (remoteMeta && remoteMeta.maxDailySeqDate && remoteMeta.maxDailySeqDate !== todayStr) {
        reconcileDailyMaxSeqFromCloud(remoteMeta.maxDailySeqDate, Number(remoteMeta.maxDailySeqVal) || 0, mergedRecords);
      }
    } else if (typeof setSavedDailyMaxSeqForDate === 'function') {
      setSavedDailyMaxSeqForDate(todayStr, authoritativeTodaySeq);
    }

    await replaceLocalQueueStore(mergedRecords, forceRefreshChart);
    if (window.GateInSpeakerAlerts && typeof window.GateInSpeakerAlerts.checkRemoteGateIns === 'function') {
      window.GateInSpeakerAlerts.checkRemoteGateIns(mergedRecords);
    }

    const remoteGateTs = Number(remoteMeta && remoteMeta.gateUpdatedAt) || 0;
    const remoteUnlTs = Number(remoteMeta && remoteMeta.unloadingUpdatedAt) || 0;
    const remoteQueuesTs = Number(remoteMeta && remoteMeta.queuesUpdatedAt) || 0;
    const remoteRolesTs = Number(remoteMeta && remoteMeta.rolesUpdatedAt) || 0;
    const remoteUsersTs = Number(remoteMeta && remoteMeta.usersUpdatedAt) || 0;
    const remoteBaTs = Number(remoteMeta && remoteMeta.baUpdatedAt) || 0;
    const remoteNotifTs = Number(remoteMeta && remoteMeta.notificationsUpdatedAt) || 0;
    const remoteSkuTs = Number(remoteMeta && remoteMeta.masterSkuUpdatedAt) || 0;
    const remoteSchedTs = Number(remoteMeta && remoteMeta.scheduleUpdatedAt) || 0;
    const remoteFuTs = Number(remoteMeta && remoteMeta.fuSellerUpdatedAt) || 0;
    const remoteCreatePoTs = Number(remoteMeta && remoteMeta.createPoUpdatedAt) || 0;

    localCloudMeta.rolesUpdatedAt = Math.max(Number(localCloudMeta.rolesUpdatedAt) || 0, remoteRolesTs);
    localCloudMeta.usersUpdatedAt = Math.max(Number(localCloudMeta.usersUpdatedAt) || 0, remoteUsersTs);
    localCloudMeta.gateUpdatedAt = Math.max(Number(localCloudMeta.gateUpdatedAt) || 0, remoteGateTs);
    localCloudMeta.unloadingUpdatedAt = Math.max(Number(localCloudMeta.unloadingUpdatedAt) || 0, remoteUnlTs);
    localCloudMeta.queuesUpdatedAt = Math.max(Number(localCloudMeta.queuesUpdatedAt) || 0, remoteQueuesTs);
    localCloudMeta.baUpdatedAt = Math.max(Number(localCloudMeta.baUpdatedAt) || 0, remoteBaTs);
    localCloudMeta.notificationsUpdatedAt = Math.max(Number(localCloudMeta.notificationsUpdatedAt) || 0, remoteNotifTs);
    localCloudMeta.masterSkuUpdatedAt = Math.max(Number(localCloudMeta.masterSkuUpdatedAt) || 0, remoteSkuTs);
    localCloudMeta.scheduleUpdatedAt = Math.max(Number(localCloudMeta.scheduleUpdatedAt) || 0, remoteSchedTs);
    localCloudMeta.fuSellerUpdatedAt = Math.max(Number(localCloudMeta.fuSellerUpdatedAt) || 0, remoteFuTs);
    localCloudMeta.createPoUpdatedAt = Math.max(Number(localCloudMeta.createPoUpdatedAt) || 0, remoteCreatePoTs);
    if (remoteMeta) {
      localCloudMeta.lastRecordId = remoteMeta.lastRecordId || localCloudMeta.lastRecordId || '';
      localCloudMeta.lastAction = remoteMeta.lastAction || localCloudMeta.lastAction || '';
      if (remoteMeta.lastQueueRecordId) localCloudMeta.lastQueueRecordId = remoteMeta.lastQueueRecordId;
      if (remoteMeta.lastQueueAction) localCloudMeta.lastQueueAction = remoteMeta.lastQueueAction;
    }
    saveLocalCloudMeta();
    lastCloudSyncAt = Date.now();
    lastFullPullAt = Date.now();
  } catch (err) {
    console.warn('Gagal sinkronisasi ke Multi-DB Cloud:', err);
    updateCloudBadge(false);
  } finally {
    releaseCloudSyncLock();
  }
}

async function forceBidirectionalSyncAllDbs() {
  const perm = (typeof currentUser === 'object' && currentUser && typeof getRolePermission === 'function') ? getRolePermission(currentUser.role) : null;
  const isSuper = typeof currentUser === 'object' && currentUser && String(currentUser.role).toLowerCase() === 'superuser';
  const allowed = isSuper ? (perm?.canForceDb2Ways !== false) : !!perm?.canForceDb2Ways;
  if (!allowed) {
    if (typeof showCustomAlert === 'function') {
      showCustomAlert('Akses Dibatasi: Fitur Force Sync DB 2-ways hanya diizinkan untuk Superuser yang memiliki hak akses aktif.');
    }
    return;
  }

  const statusEl = getEl('multiDbHealthText');
  if (statusEl) {
    statusEl.textContent = 'Sedang Menyinkronkan 12 DB...';
    statusEl.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800';
  }
  await pullFromCloudSilent(true, true);
  if (allRecords.length > 0) {
    await pushQueuesToCloud(allRecords, { includePhotos: false });
  }

  // Jalankan sinkronisasi DB pendukung secara paralel agar respon instan & cepat
  await Promise.all([
    pushRolesToCloud(getRolesList()).catch(e => console.warn('Push roles err:', e)),
    pushUsersToCloud(getUsersList()).catch(e => console.warn('Push users err:', e)),
    (typeof loadBaInboundFromDB6 === 'function' ? loadBaInboundFromDB6(true).catch(e => console.warn('Load BA err:', e)) : Promise.resolve()),
    (typeof loadMasterSkuFromDB8 === 'function' ? loadMasterSkuFromDB8(true).catch(e => console.warn('Load SKU err:', e)) : Promise.resolve()),
    (typeof loadScheduleInboundFromDB9 === 'function' ? loadScheduleInboundFromDB9(true).catch(e => console.warn('Load Sched err:', e)) : Promise.resolve()),
    (typeof loadFuSellerFromDB11 === 'function' ? loadFuSellerFromDB11(true).catch(e => console.warn('Load FU err:', e)) : Promise.resolve()),
    (typeof loadCreatePoFromDB12 === 'function' ? loadCreatePoFromDB12(true).catch(e => console.warn('Load PO err:', e)) : Promise.resolve())
  ]);

  const fuCount = Array.isArray(allRecords) ? allRecords.filter(r => r && (r.waktuFuSeller || r.statusFuSeller || r.fuSellerCase)).length : 0;
  const poCount = Array.isArray(createPoRecords) ? createPoRecords.length : 0;

  if (statusEl) {
    statusEl.textContent = `Tersinkron (${allRecords.length} Antrian • ${baInboundRecords.length} BA • ${(masterSkuRecords || []).length} SKU • ${fuCount} FU • ${poCount} PO)`;
    statusEl.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800';
  }
  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      title: 'Sinkronisasi 2 Arah (12 DB) Selesai!',
      subtitle: 'Seluruh data antrian, foto, akun, role, BA Inbound, Master SKU, Schedule Inbound, Feedback Inbound, dan Template PO telah diselaraskan antara Browser dan ke-12 Database Cloud.',
      badgeText: '12 DB CLUSTER SYNCED',
      theme: 'emerald',
      icon: 'fa-cloud-arrow-up',
      details: [
        { label: 'Data Antrian (DB 1,3,4,5)', value: `${allRecords.length} Armada` },
        { label: 'Rekap BA Inbound (DB 6)', value: `${baInboundRecords.length} Dokumen` },
        { label: 'Master SKU (DB 8)', value: `${(masterSkuRecords || []).length} SKU` },
        { label: 'Schedule Inbound (DB 9)', value: `${(scheduleInboundRecords || []).length} Jadwal` },
        { label: 'Feedback Inbound (DB 11)', value: `${fuCount} Kasus` },
        { label: 'Template PO (DB 12)', value: `${poCount} Dokumen PO` }
      ],
      autoCloseMs: 4000
    });
  }
}

async function handleForceSyncMenuClick() {
  const perm = (typeof currentUser === 'object' && currentUser && typeof getRolePermission === 'function') ? getRolePermission(currentUser.role) : null;
  const isSuper = typeof currentUser === 'object' && currentUser && String(currentUser.role).toLowerCase() === 'superuser';
  const allowed = isSuper ? (perm?.canForceDb2Ways !== false) : !!perm?.canForceDb2Ways;
  if (!allowed) {
    if (typeof showCustomAlert === 'function') {
      showCustomAlert('Akses Dibatasi: Fitur Force Sync DB 2-ways hanya aktif untuk Superuser yang memiliki izin.');
    }
    return;
  }

  const icon = getEl('iconForceSyncSpin');
  if (icon) icon.classList.add('fa-spin');
  try {
    await forceBidirectionalSyncAllDbs();
  } catch (err) {
    console.error('Force Sync 2-ways error:', err);
    if (typeof showCustomAlert === 'function') {
      showCustomAlert('Gagal melakukan Force Sync 2-ways: ' + (err.message || err));
    }
  } finally {
    if (icon) icon.classList.remove('fa-spin');
  }
}

async function ensureRecordPhotosLoaded(recordId, options = { gate: true, unloading: true }) {
  const r = findRecordByIdRobust(recordId);
  if (!r) return null;
  if (typeof isArchiveViewMode !== 'undefined' && isArchiveViewMode) return r;
  const urls = getMultiDbUrls();
  let updated = false;

  const needGatePhoto = options.gate !== false && (
    (r.hasFotoMasuk && !r.fotoMasuk) ||
    (r.hasFotoKeluar && !r.fotoKeluar) ||
    (!r.fotoMasuk && r.waktuMasuk)
  );

  if (needGatePhoto) {
    try {
      let pGate = null;
      const gFetch = await fetchFirebaseJson(`${urls.db4}/oxygen_bekasi/photos_gate/${encodeURIComponent(r.id)}.json`, { dbKey: 'db4' }).catch(() => null);
      if (gFetch && gFetch.ok) pGate = gFetch.data;
      if (!pGate) {
        const legFetch = await fetchFirebaseJson(`${urls.db1}/oxygen_bekasi/queues/${encodeURIComponent(r.id)}.json`, { dbKey: 'db1' }).catch(() => null);
        if (legFetch && legFetch.ok) pGate = legFetch.data;
      }
      if (pGate) {
        if (pGate.fotoMasuk && String(pGate.fotoMasuk).startsWith('data:image')) {
          r.fotoMasuk = pGate.fotoMasuk;
          r.hasFotoMasuk = true;
          updated = true;
        }
        if (pGate.fotoKeluar && String(pGate.fotoKeluar).startsWith('data:image')) {
          r.fotoKeluar = pGate.fotoKeluar;
          r.hasFotoKeluar = true;
          updated = true;
        }
      }
    } catch (e) {
      console.warn('Gagal mengambil foto gate dari DB 4:', e);
    }
  }

  const needUnlPhoto = options.unloading !== false && (
    (r.hasFotoStart && !r.fotoStartUnloading) ||
    (r.hasFotoFinish && !r.fotoFinishUnloading) ||
    (r.hasFotoBarang && !r.fotoBarangUnloading) ||
    (r.hasFotoDokumen && !r.fotoDokumenUnloading) ||
    (!r.fotoStartUnloading && r.waktuStartUnloading)
  );

  let pUnl = null;
  if (needUnlPhoto) {
    try {
      const uFetch = await fetchFirebaseJson(`${urls.db5}/oxygen_bekasi/photos_unloading/${encodeURIComponent(r.id)}.json`, { dbKey: 'db5' }).catch(() => null);
      if (uFetch && uFetch.ok) pUnl = uFetch.data;
      if (!pUnl) {
        const legFetch = await fetchFirebaseJson(`${urls.db1}/oxygen_bekasi/queues/${encodeURIComponent(r.id)}.json`, { dbKey: 'db1' }).catch(() => null);
        if (legFetch && legFetch.ok) pUnl = legFetch.data;
      }
      if (pUnl) {
        if (pUnl.fotoStartUnloading && String(pUnl.fotoStartUnloading).startsWith('data:image')) {
          r.fotoStartUnloading = pUnl.fotoStartUnloading;
          r.hasFotoStart = true;
          updated = true;
        }
        if (pUnl.fotoFinishUnloading && String(pUnl.fotoFinishUnloading).startsWith('data:image')) {
          r.fotoFinishUnloading = pUnl.fotoFinishUnloading;
          r.hasFotoFinish = true;
          updated = true;
        }
        if (pUnl.fotoBarangUnloading && String(pUnl.fotoBarangUnloading).startsWith('data:image')) {
          r.fotoBarangUnloading = pUnl.fotoBarangUnloading;
          r.hasFotoBarang = true;
          updated = true;
        }
        if (pUnl.fotoDokumenUnloading && String(pUnl.fotoDokumenUnloading).startsWith('data:image')) {
          r.fotoDokumenUnloading = pUnl.fotoDokumenUnloading;
          r.hasFotoDokumen = true;
          updated = true;
        }
      }
    } catch (e) {
      console.warn('Gagal mengambil foto bongkar dari DB 5:', e);
    }
  }

  if (options.unloading !== false && r.fuSellerCase) {
    try {
      const subs = (typeof normalizeFuSubmissions === 'function') ? normalizeFuSubmissions(r.fuSellerCase, r) : (r.fuSellerCase.submissions || []);
      const needFuPics = subs.some(s => s.hasFoto && (!Array.isArray(s.foto) || s.foto.length === 0));
      if (needFuPics) {
        let photosMap = null;
        if (typeof fetchRecordFuPhotosFromDB11 === 'function') {
          photosMap = await fetchRecordFuPhotosFromDB11(r.id).catch(() => null);
        }
        if (!photosMap && pUnl && pUnl.fuPhotos && typeof pUnl.fuPhotos === 'object') {
          photosMap = pUnl.fuPhotos;
        }
        if (photosMap && typeof photosMap === 'object') {
          let fuUpdated = false;
          subs.forEach((s, idx) => {
            const key = s.id || String(idx);
            const cloudPics = photosMap[key];
            if (Array.isArray(cloudPics) && cloudPics.length > 0 && (!s.foto || !s.foto.length)) {
              s.foto = cloudPics;
              fuUpdated = true;
            }
          });
          if (fuUpdated) {
            r.fuSellerCase.submissions = subs;
            updated = true;
          }
        }
      }
    } catch (e) {
      console.warn('Gagal mengambil foto FU Seller dari DB 11:', e);
    }
  }

  if (updated) {
    await upsertSingleLocalRecord(r, false);
  }
  return r;
}

// ============================================================================
// MODUL DATABASE 10 (DB 10): UPLOAD & LAZY-LOAD FILE PDF SJ/PO/DO (v1.5.5)
// ============================================================================
async function saveRecordPdfSjToDB10(recordId, pdfPayload = {}) {
  if (!recordId) return false;
  const urls = getMultiDbUrls();
  const db10Url = cleanFirebaseUrl(urls.db10 || "https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db10Url) return false;

  const encodedId = encodeURIComponent(String(recordId).trim());
  const bodyObj = {
    id: String(recordId).trim(),
    pdfSjDoData: pdfPayload.pdfSjDoData || '',
    pdfSjDoFileName: pdfPayload.pdfSjDoFileName || 'Dokumen_SJ_PO_DO.pdf',
    pdfSjDoFileSize: Number(pdfPayload.pdfSjDoFileSize) || 0,
    waktuUploadPdfSj: pdfPayload.waktuUploadPdfSj || '',
    adminPdfSjOfficer: pdfPayload.adminPdfSjOfficer || '',
    noPolisi: pdfPayload.noPolisi || '',
    namaSupplier: pdfPayload.namaSupplier || '',
    tanggal: pdfPayload.tanggal || '',
    updatedAtMs: Date.now()
  };

  try {
    const wireObj = await prepareEncryptedWireObject(bodyObj, { updatedAtMs: bodyObj.updatedAtMs, indexFields: { updatedAtMs: bodyObj.updatedAtMs } });
    const res = await fetchNoCache(`${db10Url}/oxygen_bekasi/pdf_sj_do/${encodedId}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(wireObj),
      timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
    });
    return Boolean(res && res.ok);
  } catch (err) {
    console.warn('Gagal menyimpan PDF SJ/PO/DO ke DB 10:', err);
    return false;
  }
}

async function fetchSingleRecordPdfSjFromDB10(recordId) {
  if (!recordId) return null;
  const urls = getMultiDbUrls();
  const db10Url = cleanFirebaseUrl(urls.db10 || "https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db10Url) return null;

  const encodedId = encodeURIComponent(String(recordId).trim());
  try {
    const fRes = await fetchFirebaseJson(`${db10Url}/oxygen_bekasi/pdf_sj_do/${encodedId}.json`, {
      dbKey: 'db10',
      timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
    });
    if (!fRes || !fRes.ok) return null;
    const data = fRes.data;
    return (data && typeof data === 'object' && data.pdfSjDoData) ? data : null;
  } catch (err) {
    console.warn('Gagal mengambil PDF SJ/PO/DO dari DB 10:', err);
    return null;
  }
}

async function deleteRecordPdfSjFromDB10(recordId) {
  if (!recordId) return false;
  const urls = getMultiDbUrls();
  const db10Url = cleanFirebaseUrl(urls.db10 || "https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db10Url) return false;

  const encodedId = encodeURIComponent(String(recordId).trim());
  try {
    const res = await fetchNoCache(`${db10Url}/oxygen_bekasi/pdf_sj_do/${encodedId}.json`, {
      method: 'DELETE'
    });
    return Boolean(res && res.ok);
  } catch (err) {
    console.warn('Gagal menghapus PDF SJ/PO/DO dari DB 10:', err);
    return false;
  }
}

async function ensureRecordPdfSjLoaded(recordId) {
  const r = findRecordByIdRobust(recordId);
  if (!r) return null;
  if (typeof isArchiveViewMode !== 'undefined' && isArchiveViewMode) return r;
  if (r.pdfSjDoData && String(r.pdfSjDoData).startsWith('data:')) {
    return r;
  }
  const cloudPdf = await fetchSingleRecordPdfSjFromDB10(r.id);
  if (cloudPdf && cloudPdf.pdfSjDoData) {
    r.pdfSjDoData = cloudPdf.pdfSjDoData;
    r.pdfSjDoFileName = cloudPdf.pdfSjDoFileName || r.pdfSjDoFileName || 'Dokumen_SJ_PO_DO.pdf';
    r.pdfSjDoFileSize = Number(cloudPdf.pdfSjDoFileSize || r.pdfSjDoFileSize || 0);
    r.waktuUploadPdfSj = cloudPdf.waktuUploadPdfSj || r.waktuUploadPdfSj || '';
    r.adminPdfSjOfficer = cloudPdf.adminPdfSjOfficer || r.adminPdfSjOfficer || '';
    r.hasPdfSjDo = true;
    await upsertSingleLocalRecord(r, false);
  }
  return r;
}

if (typeof window !== 'undefined') {
  window.saveRecordPdfSjToDB10 = saveRecordPdfSjToDB10;
  window.fetchSingleRecordPdfSjFromDB10 = fetchSingleRecordPdfSjFromDB10;
  window.deleteRecordPdfSjFromDB10 = deleteRecordPdfSjFromDB10;
  window.ensureRecordPdfSjLoaded = ensureRecordPdfSjLoaded;
}

// ============================================================================
// MODUL DATABASE 11 (DB 11): STORAGE LOG & DATA FITUR FU SELLER/BD (v1.5.5 Ultra-Efficient Edition)
// Link: https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app
// Optimasi Spark Plan Firebase (Free Tier max 10GB/mo):
// 1. Teks kasus, status, dan ringkasan disimpan terpisah dari payload foto base64.
// 2. Fetch bulk list hanya mengambil node teks ringan (~20KB total untuk puluhan kasus).
// 3. Foto bukti di-lazy load secara on-demand per record spesifik via ensureRecordFuSellerLoaded.
// ============================================================================
async function saveRecordFuSellerToDB11(recordId, recordData = null) {
  if (!recordId) return false;
  const r = recordData || findRecordByIdRobust(recordId);
  if (!r) return false;

  const subs = (typeof getFuSellerSubmissions === 'function')
    ? getFuSellerSubmissions(r)
    : (Array.isArray(r.fuSellerCase?.submissions) ? r.fuSellerCase.submissions : []);

  if (subs.length === 0 && !r.waktuFuSeller && !r.fuSellerCase) {
    return await deleteRecordFuSellerFromDB11(recordId);
  }

  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return false;

  const encodedId = encodeURIComponent(String(recordId).trim());
  const fuTextPayload = extractFuSellerPayload(r);
  const fuPhotosPayload = extractFuSellerPhotoPayload(r);
  const nowTs = Date.now();

  try {
    const encFuText = await prepareEncryptedWireObject(fuTextPayload, { updatedAtMs: nowTs, indexFields: { updatedAtMs: nowTs } });
    const tasks = [
      fetchNoCache(`${db11Url}/oxygen_bekasi/fu_seller/${encodedId}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(encFuText)
      })
    ];

    if (fuTextPayload && fuTextPayload.fuSellerCase && Array.isArray(fuTextPayload.fuSellerCase.submissions)) {
      const ticketsMap = {};
      const messagesByTicketMap = {};
      for (let tIdx = 0; tIdx < fuTextPayload.fuSellerCase.submissions.length; tIdx++) {
        const t = fuTextPayload.fuSellerCase.submissions[tIdx];
        const tId = String(t.ticketId || t.id || `TKT-${tIdx + 1}`);
        const { messages: tMsgs, ...ticketHeader } = t;
        ticketsMap[tId] = await prepareEncryptedWireObject({
          ...ticketHeader,
          ticketId: tId,
          recordId: String(recordId),
          updatedAtMs: nowTs
        }, { updatedAtMs: nowTs, indexFields: { updatedAtMs: nowTs, status: ticketHeader.status || 'OPEN' } });
        const msgMap = {};
        const msgList = Array.isArray(tMsgs) ? tMsgs : [];
        for (let mIdx = 0; mIdx < msgList.length; mIdx++) {
          const m = msgList[mIdx];
          const mId = String(m.messageId || `MSG-${mIdx + 1}`);
          msgMap[mId] = await prepareEncryptedWireObject({
            ...m,
            messageId: mId,
            ticketId: tId,
            recordId: String(recordId)
          }, { updatedAtMs: nowTs, indexFields: { updatedAtMs: nowTs, ticketId: tId } });
        }
        messagesByTicketMap[tId] = msgMap;
      }
      tasks.push(
        fetchNoCache(`${db11Url}/oxygen_bekasi/fu_tickets/${encodedId}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(ticketsMap)
        }).catch(() => null),
        fetchNoCache(`${db11Url}/oxygen_bekasi/fu_messages/${encodedId}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(messagesByTicketMap)
        }).catch(() => null)
      );
    }

    if (fuPhotosPayload && Object.keys(fuPhotosPayload).length > 0) {
      const encFuPhotos = await prepareEncryptedWireObject(fuPhotosPayload, { updatedAtMs: nowTs });
      tasks.push(
        fetchNoCache(`${db11Url}/oxygen_bekasi/fu_photos/${encodedId}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(encFuPhotos),
          timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
        }).catch(err => console.warn('Gagal kirim foto FU ke DB 11:', err))
      );
    }

    localCloudMeta.fuSellerUpdatedAt = Math.max(Number(localCloudMeta.fuSellerUpdatedAt) || 0, nowTs);
    saveLocalCloudMeta();

    await Promise.all(tasks);

    fetchNoCache(`${db11Url}/oxygen_bekasi/meta_db11.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fuSellerUpdatedAt: nowTs, lastAction: 'SAVE_FU', lastRecordId: String(recordId) })
    }).catch(() => null);

    updateCloudMeta({
      fuSellerUpdatedAt: nowTs,
      lastRecordId: String(recordId),
      lastAction: 'FU_UPDATE'
    }).catch(() => null);

    if (typeof updateFeedbackInboundBadgeUI === 'function') {
      updateFeedbackInboundBadgeUI();
    }

    return true;
  } catch (err) {
    console.warn('Gagal menyimpan FU Seller ke DB 11:', err);
    return false;
  }
}

async function saveFuTicketToDB11(recordId, ticketObj) {
  if (!recordId || !ticketObj) return false;
  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return false;

  const encodedRecId = encodeURIComponent(String(recordId).trim());
  const ticketId = String(ticketObj.ticketId || ticketObj.id || `TKT-${Date.now()}`).trim();
  const encodedTktId = encodeURIComponent(ticketId);
  const { messages, foto, ...cleanTicket } = ticketObj;
  try {
    const tktObj = await prepareEncryptedWireObject({ ...cleanTicket, ticketId, recordId: String(recordId) }, { indexFields: { updatedAtMs: Date.now(), status: cleanTicket.status || 'OPEN' } });
    await fetchNoCache(`${db11Url}/oxygen_bekasi/fu_tickets/${encodedRecId}/${encodedTktId}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tktObj)
    });
    return true;
  } catch (e) {
    console.warn('Gagal simpan ticket ke DB 11:', e);
    return false;
  }
}

async function saveFuChatMessageToDB11(recordId, ticketId, messageObj) {
  if (!recordId || !ticketId || !messageObj) return false;
  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return false;

  const encodedRecId = encodeURIComponent(String(recordId).trim());
  const encodedTktId = encodeURIComponent(String(ticketId).trim());
  const msgId = String(messageObj.messageId || `MSG-${Date.now()}`).trim();
  const encodedMsgId = encodeURIComponent(msgId);
  const { photos, ...cleanMsg } = messageObj;
  try {
    const msgWire = await prepareEncryptedWireObject({
      ...cleanMsg,
      messageId: msgId,
      ticketId: String(ticketId),
      recordId: String(recordId),
      hasPhotos: Boolean(messageObj.hasPhotos || (Array.isArray(photos) && photos.length > 0)),
      photoCount: Array.isArray(photos) ? photos.length : (Number(messageObj.photoCount) || 0)
    }, { indexFields: { updatedAtMs: Date.now(), ticketId: String(ticketId) } });
    await fetchNoCache(`${db11Url}/oxygen_bekasi/fu_messages/${encodedRecId}/${encodedTktId}/${encodedMsgId}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(msgWire)
    });
    return true;
  } catch (e) {
    console.warn('Gagal simpan chat message ke DB 11:', e);
    return false;
  }
}

async function fetchRecordFuTicketsAndMessagesFromDB11(recordId) {
  if (!recordId) return null;
  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return null;

  const encodedId = encodeURIComponent(String(recordId).trim());
  try {
    const [tktFetch, msgFetch] = await Promise.all([
      fetchFirebaseJson(`${db11Url}/oxygen_bekasi/fu_tickets/${encodedId}.json`, { dbKey: 'db11', decryptMode: 'collection', skipUndecryptable: true }).catch(() => null),
      fetchFirebaseJson(`${db11Url}/oxygen_bekasi/fu_messages/${encodedId}.json`, { dbKey: 'db11', decryptMode: 'collection', skipUndecryptable: true }).catch(() => null)
    ]);
    const tickets = (tktFetch && tktFetch.ok) ? tktFetch.data : null;
    const messages = (msgFetch && msgFetch.ok) ? msgFetch.data : null;
    return { tickets, messages };
  } catch (e) {
    return null;
  }
}

async function fetchSingleRecordFuSellerFromDB11(recordId) {
  if (!recordId) return null;
  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return null;

  const encodedId = encodeURIComponent(String(recordId).trim());
  try {
    const fRes = await fetchFirebaseJson(`${db11Url}/oxygen_bekasi/fu_seller/${encodedId}.json`, { dbKey: 'db11' });
    if (!fRes || !fRes.ok) return null;
    return fRes.data;
  } catch (e) {
    console.warn('Gagal fetch single FU record dari DB 11:', e);
    return null;
  }
}

async function fetchRecordFuPhotosFromDB11(recordId) {
  if (!recordId) return null;
  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return null;

  const encodedId = encodeURIComponent(String(recordId).trim());
  try {
    const fRes = await fetchFirebaseJson(`${db11Url}/oxygen_bekasi/fu_photos/${encodedId}.json`, {
      dbKey: 'db11',
      timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
    });
    if (!fRes || !fRes.ok) return null;
    return fRes.data;
  } catch (e) {
    console.warn('Gagal fetch foto FU dari DB 11:', e);
    return null;
  }
}

async function ensureRecordFuSellerLoaded(recordId) {
  const r = findRecordByIdRobust(recordId);
  if (!r) return null;
  let updated = false;

  // Cek apakah submissions belum lengkap atau belum punya data FU
  if (!r.fuSellerCase || !Array.isArray(r.fuSellerCase.submissions) || r.fuSellerCase.submissions.length === 0) {
    const cloudFu = await fetchSingleRecordFuSellerFromDB11(r.id);
    if (cloudFu && cloudFu.fuSellerCase) {
      r.fuSellerCase = cloudFu.fuSellerCase;
      if (cloudFu.waktuFuSeller) r.waktuFuSeller = cloudFu.waktuFuSeller;
      if (cloudFu.statusFuSeller) r.statusFuSeller = cloudFu.statusFuSeller;
      if (cloudFu.kolomFuSeller) r.kolomFuSeller = cloudFu.kolomFuSeller;
      if (cloudFu.catatanFuSeller) r.catatanFuSeller = cloudFu.catatanFuSeller;
      if (cloudFu.waktuDoneFeedback) r.waktuDoneFeedback = cloudFu.waktuDoneFeedback;
      if (cloudFu.petugasDoneFeedback) r.petugasDoneFeedback = cloudFu.petugasDoneFeedback;
      if (cloudFu.catatanDoneFeedback) r.catatanDoneFeedback = cloudFu.catatanDoneFeedback;
      updated = true;
    }
  }

  // Lazy-load foto jika ada submission atau pesan chat yang memiliki foto tapi array foto masih kosong
  const subs = (typeof normalizeFuSubmissions === 'function')
    ? normalizeFuSubmissions(r.fuSellerCase, r)
    : (Array.isArray(r.fuSellerCase?.submissions) ? r.fuSellerCase.submissions : []);
  const needPhotos = subs.some(s =>
    (s.hasFoto && (!Array.isArray(s.foto) || s.foto.length === 0)) ||
    (Array.isArray(s.messages) && s.messages.some(m => m.hasPhotos && (!Array.isArray(m.photos) || m.photos.length === 0)))
  );

  if (needPhotos) {
    // 1. Fetch dari DB 11
    let photosMap = await fetchRecordFuPhotosFromDB11(r.id);
    // 2. Fallback jika masih tersisa foto di DB 5
    if (!photosMap) {
      const urls = getMultiDbUrls();
      if (urls.db5) {
        try {
          const fbFetch = await fetchFirebaseJson(`${urls.db5}/oxygen_bekasi/photos_unloading/${encodeURIComponent(r.id)}/fuPhotos.json`, { dbKey: 'db5' });
          if (fbFetch && fbFetch.ok) photosMap = fbFetch.data;
        } catch (e) {}
      }
    }

    if (photosMap && typeof photosMap === 'object') {
      const msgPhotosObj = (photosMap.msgPhotos && typeof photosMap.msgPhotos === 'object') ? photosMap.msgPhotos : {};
      subs.forEach((s, idx) => {
        const key = s.id || String(idx);
        const pics = photosMap[key];
        if (Array.isArray(pics) && pics.length > 0) {
          s.foto = pics;
          s.fotoCount = pics.length;
          updated = true;
        }
        if (Array.isArray(s.messages)) {
          const tMsgPhotos = msgPhotosObj[key] || {};
          s.messages.forEach(m => {
            if (m && m.messageId && Array.isArray(tMsgPhotos[m.messageId]) && tMsgPhotos[m.messageId].length > 0) {
              m.photos = tMsgPhotos[m.messageId];
              m.photoCount = m.photos.length;
              m.hasPhotos = true;
              updated = true;
            } else if (m && m.eventType === 'CREATE_TICKET' && Array.isArray(s.foto) && s.foto.length > 0 && (!Array.isArray(m.photos) || m.photos.length === 0)) {
              m.photos = s.foto;
              m.photoCount = s.foto.length;
              m.hasPhotos = true;
              updated = true;
            }
          });
        }
      });
      if (!r.fuSellerCase) {
        r.fuSellerCase = { submissions: subs };
      } else {
        r.fuSellerCase.submissions = subs;
      }
    }
  }

  if (updated) {
    await upsertSingleLocalRecord(r, false);
  }
  return r;
}

async function deleteRecordFuSellerFromDB11(recordId) {
  if (!recordId) return false;
  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return false;

  const encodedId = encodeURIComponent(String(recordId).trim());
  const nowTs = Date.now();
  try {
    const tasks = [
      fetchNoCache(`${db11Url}/oxygen_bekasi/fu_seller/${encodedId}.json`, { method: 'DELETE' }),
      fetchNoCache(`${db11Url}/oxygen_bekasi/fu_tickets/${encodedId}.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${db11Url}/oxygen_bekasi/fu_messages/${encodedId}.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${db11Url}/oxygen_bekasi/fu_photos/${encodedId}.json`, { method: 'DELETE' }),
      fetchNoCache(`${db11Url}/oxygen_bekasi/meta_db11.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fuSellerUpdatedAt: nowTs, lastAction: 'DELETE_FU', lastRecordId: String(recordId) })
      })
    ];

    // Jika ada residual fields di DB 3, bersihkan juga secara paralel
    if (urls.db3) {
      tasks.push(
        fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading/${encodedId}.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fuSellerCase: null,
            statusFuSeller: null,
            kolomFuSeller: null,
            catatanFuSeller: null,
            waktuFuSeller: null,
            petugasFuSeller: null,
            waktuDoneFeedback: null,
            catatanDoneFeedback: null,
            petugasDoneFeedback: null
          })
        }).catch(() => null)
      );
    }

    localCloudMeta.fuSellerUpdatedAt = Math.max(Number(localCloudMeta.fuSellerUpdatedAt) || 0, nowTs);
    saveLocalCloudMeta();

    await Promise.all(tasks);

    // Broadcast meta update ke DB 1 coordinator untuk live SSE event
    updateCloudMeta({
      fuSellerUpdatedAt: nowTs,
      lastRecordId: String(recordId),
      lastAction: 'FU_DELETE'
    }).catch(() => null);

    // Bersihkan objek lokal seketika agar tidak ada ghost state
    const r = findRecordByIdRobust(recordId);
    if (r) {
      r.waktuFuSeller = '';
      r.waktuDoneFeedback = '';
      r.kolomFuSeller = '';
      r.catatanFuSeller = '';
      r.petugasFuSeller = '';
      r.petugasDoneFeedback = '';
      r.catatanDoneFeedback = '';
      r.statusFuSeller = '';
      r.fuSellerCase = null;
      r.updatedAtMs = nowTs;
      await upsertSingleLocalRecord(r, false);
    }

    return true;
  } catch (e) {
    console.warn('Gagal menghapus FU dari DB 11:', e);
    return false;
  }
}

async function loadFuSellerFromDB11(forceRemote = false, options = {}) {
  const urls = getMultiDbUrls();
  const db11Url = cleanFirebaseUrl(urls.db11 || "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db11Url) return;

  try {
    if (!forceRemote) {
      const metaFetch = await fetchFirebaseJson(`${db11Url}/oxygen_bekasi/meta_db11.json`, {
        dbKey: 'db11',
        etagKey: 'meta_db11',
        decrypt: false
      }).catch(() => null);
      if (metaFetch && metaFetch.notModified) return;
      const remoteMetaTs = Number(metaFetch && metaFetch.data && metaFetch.data.fuSellerUpdatedAt) || 0;
      if (remoteMetaTs > 0 && remoteMetaTs <= (Number(localCloudMeta.fuSellerUpdatedAt) || 0)) {
        return;
      }
    }

    const resFetch = await fetchFirebaseJson(`${db11Url}/oxygen_bekasi/fu_seller.json`, {
      dbKey: 'db11',
      etagKey: 'fu_seller_db11',
      decryptMode: 'collection',
      skipUndecryptable: true,
      force: forceRemote
    });
    if (!resFetch || !resFetch.ok || resFetch.notModified) return;
    const data = resFetch.data;
    const activeMap = (data && typeof data === 'object') ? data : {};
    if (options && options.remoteUpdatedAt) {
      localCloudMeta.fuSellerUpdatedAt = Math.max(Number(localCloudMeta.fuSellerUpdatedAt) || 0, Number(options.remoteUpdatedAt) || 0);
      saveLocalCloudMeta();
    }

    let updatedAny = false;

    // 1. Terapkan data FU aktif dari DB 11 ke records lokal
    for (const [id, fuItem] of Object.entries(activeMap)) {
      if (!fuItem || !id) continue;
      const rec = findRecordByIdRobust(id);
      if (rec) {
        const localTs = Number(rec.fuSellerCase?.updatedAtMs || rec.updatedAtMs) || 0;
        const remoteTs = Number(fuItem.fuSellerCase?.updatedAtMs || fuItem.updatedAtMs) || 0;
        if (forceRemote || !rec.fuSellerCase || remoteTs >= localTs || fuItem.statusFuSeller === 'Done Feedback') {
          if (fuItem.fuSellerCase) {
            rec.fuSellerCase = mergeFuSellerCase(fuItem.fuSellerCase, rec.fuSellerCase, rec);
          }
          if (fuItem.statusFuSeller) rec.statusFuSeller = fuItem.statusFuSeller;
          if (fuItem.waktuFuSeller) rec.waktuFuSeller = fuItem.waktuFuSeller;
          if (fuItem.petugasFuSeller) rec.petugasFuSeller = fuItem.petugasFuSeller;
          if (fuItem.kolomFuSeller) rec.kolomFuSeller = fuItem.kolomFuSeller;
          if (fuItem.catatanFuSeller) rec.catatanFuSeller = fuItem.catatanFuSeller;
          if (fuItem.waktuDoneFeedback) rec.waktuDoneFeedback = fuItem.waktuDoneFeedback;
          if (fuItem.petugasDoneFeedback) rec.petugasDoneFeedback = fuItem.petugasDoneFeedback;
          if (fuItem.catatanDoneFeedback) rec.catatanDoneFeedback = fuItem.catatanDoneFeedback;
          updatedAny = true;
        }
      }
    }

    // 2. REKONSILIASI PENGHAPUSAN:
    // Jika record di lokal memiliki riwayat FU tetapi di DB 11 sudah TIDAK ADA (dihapus),
    // bersihkan status FU di memori lokal agar tidak mental kembali!
    for (const rec of allRecords) {
      if (!rec || !rec.id) continue;
      const hasLocalFu = Boolean(rec.waktuFuSeller || rec.statusFuSeller || rec.fuSellerCase);
      if (hasLocalFu && !activeMap[rec.id]) {
        rec.waktuFuSeller = '';
        rec.waktuDoneFeedback = '';
        rec.statusFuSeller = '';
        rec.kolomFuSeller = '';
        rec.catatanFuSeller = '';
        rec.petugasFuSeller = '';
        rec.catatanDoneFeedback = '';
        rec.petugasDoneFeedback = '';
        rec.fuSellerCase = null;
        updatedAny = true;
      }
    }

    if (updatedAny) {
      await replaceLocalQueueStore(allRecords, false);
      if (typeof renderMonitoringTable === 'function') renderMonitoringTable();
      if (typeof renderUnloadingSection === 'function') renderUnloadingSection();
      if (typeof renderFeedbackInboundSection === 'function') renderFeedbackInboundSection();
    }
    if (typeof updateFeedbackInboundBadgeUI === 'function') {
      updateFeedbackInboundBadgeUI();
    }
  } catch (e) {
    console.warn('Gagal load FU Seller dari DB 11:', e);
  }
}

if (typeof window !== 'undefined') {
  window.saveRecordFuSellerToDB11 = saveRecordFuSellerToDB11;
  window.saveFuTicketToDB11 = saveFuTicketToDB11;
  window.saveFuChatMessageToDB11 = saveFuChatMessageToDB11;
  window.fetchRecordFuTicketsAndMessagesFromDB11 = fetchRecordFuTicketsAndMessagesFromDB11;
  window.fetchSingleRecordFuSellerFromDB11 = fetchSingleRecordFuSellerFromDB11;
  window.fetchRecordFuPhotosFromDB11 = fetchRecordFuPhotosFromDB11;
  window.ensureRecordFuSellerLoaded = ensureRecordFuSellerLoaded;
  window.deleteRecordFuSellerFromDB11 = deleteRecordFuSellerFromDB11;
  window.loadFuSellerFromDB11 = loadFuSellerFromDB11;
}

// ============================================================================
// MODUL DATABASE 12 (DB 12): TEMPLATE PO / CREATE PO & PDF GENERATOR (v1.5.6)
// Link: https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app
// Nodes:
// - /oxygen_bekasi/po_templates/{poId}.json
// - /oxygen_bekasi/meta_db12.json
// ============================================================================
function normalizeSingleCreatePoRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const poId = String(raw.id || raw.poId || `PO-${Date.now()}`).trim();
  const rawItems = Array.isArray(raw.items) ? raw.items : (raw.items && typeof raw.items === 'object' ? Object.values(raw.items) : []);
  const items = rawItems.filter(Boolean).map((it, idx) => ({
    rowNo: Number(it.rowNo) || (idx + 1),
    skuProduk: String(it.skuProduk || it.kodeSku || it.sku || '').trim(),
    skuDeskripsi: String(it.skuDeskripsi || it.deskripsi || '').trim(),
    skuVarian: String(it.skuVarian || it.varian || '').trim(),
    qty: Math.max(0, Number(it.qty) || 0),
    basePrice: it.basePrice !== undefined && it.basePrice !== null && String(it.basePrice).trim() !== '' ? String(it.basePrice).trim() : '',
    tanggalKadaluarsa: String(it.tanggalKadaluarsa || it.expiredDate || '').trim()
  }));
  const totalQty = items.reduce((acc, it) => acc + (Number(it.qty) || 0), 0);
  return {
    id: poId,
    poId,
    nomorPoAsn: String(raw.nomorPoAsn || raw.nomorPo || raw.nomorAsn || '-').trim(),
    nomorPo: String(raw.nomorPo || raw.nomorPoAsn || '').trim(),
    nomorAsn: String(raw.nomorAsn || raw.nomorIn || '').trim(),
    tanggalPo: String(raw.tanggalPo || raw.tanggalKedatangan || (typeof getTodayDateStr === 'function' ? getTodayDateStr() : '')).trim(),
    namaPtSupplier: String(raw.namaPtSupplier || raw.namaSupplier || '-').trim().toUpperCase(),
    namaBrand: String(raw.namaBrand || '-').trim(),
    scheduleId: String(raw.scheduleId || '').trim(),
    sourceMode: String(raw.sourceMode || 'MANUAL').trim().toUpperCase(),
    fileName: String(raw.fileName || '').trim(),
    catatan: String(raw.catatan || '').trim(),
    items,
    totalSkus: items.length,
    totalQty,
    createdBy: String(raw.createdBy || 'Seller / Admin'),
    createdByRole: String(raw.createdByRole || ''),
    createdAt: String(raw.createdAt || ''),
    createdAtMs: Number(raw.createdAtMs) || Date.now(),
    updatedBy: String(raw.updatedBy || raw.createdBy || 'Seller / Admin'),
    updatedAtMs: Number(raw.updatedAtMs) || Date.now()
  };
}

function normalizeCreatePoArray(rawData) {
  if (!rawData) return [];
  let arr = [];
  if (Array.isArray(rawData)) {
    arr = rawData;
  } else if (typeof rawData === 'object') {
    arr = Object.entries(rawData).map(([k, v]) => (v && typeof v === 'object' ? { ...v, id: v.id || k } : null));
  }
  const normalized = arr.map(normalizeSingleCreatePoRecord).filter(Boolean);
  normalized.sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
  return normalized;
}

function updateCreatePoBadgeUI() {
  const list = Array.isArray(createPoRecords) ? createPoRecords : [];
  const count = list.length;
  const navBadge = getEl('navBadgeCreatePo');
  if (navBadge) {
    navBadge.textContent = String(count);
    navBadge.classList.toggle('hidden', count === 0);
  }
  const db12Badge = getEl('cloudDb12CountBadge');
  if (db12Badge) {
    db12Badge.textContent = `${count} Dokumen PO`;
  }
}

function saveCreatePoToLocalCache(list) {
  const normalized = normalizeCreatePoArray(list);
  createPoRecords = normalized;
  if (typeof window !== 'undefined') window.createPoRecords = createPoRecords;
  if (typeof CREATE_PO_STORAGE_KEY !== 'undefined') {
    safeSetItem(CREATE_PO_STORAGE_KEY, JSON.stringify(createPoRecords));
  }
  updateCreatePoBadgeUI();
  return createPoRecords;
}

async function loadCreatePoFromDB12(forceRemote = false, options = {}) {
  let hasLocalCache = false;
  if (typeof CREATE_PO_STORAGE_KEY !== 'undefined') {
    try {
      const cached = JSON.parse(localStorage.getItem(CREATE_PO_STORAGE_KEY) || 'null');
      if (Array.isArray(cached) && cached.length > 0) {
        hasLocalCache = true;
        if (createPoRecords.length === 0) {
          saveCreatePoToLocalCache(cached);
          if (typeof renderCreatePoSection === 'function') renderCreatePoSection();
        }
      }
    } catch (e) {}
  }

  const urls = getMultiDbUrls();
  const db12Url = cleanFirebaseUrl(urls.db12 || "https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app");
  if (!db12Url) return createPoRecords;

  try {
    if (!forceRemote && hasLocalCache) {
      const metaFetch = await fetchFirebaseJson(`${db12Url}/oxygen_bekasi/meta_db12.json`, {
        dbKey: 'db12',
        etagKey: 'meta_db12',
        decrypt: false
      }).catch(() => null);
      if (metaFetch && metaFetch.notModified) return createPoRecords;
      const remoteMetaTs = Number(metaFetch && metaFetch.data && metaFetch.data.createPoUpdatedAt) || 0;
      if (remoteMetaTs > 0 && remoteMetaTs <= (Number(localCloudMeta.createPoUpdatedAt) || 0)) {
        return createPoRecords;
      }
    }

    const resFetch = await fetchFirebaseJson(`${db12Url}/oxygen_bekasi/po_templates.json`, {
      dbKey: 'db12',
      etagKey: 'po_templates_db12',
      decryptMode: 'collection',
      skipUndecryptable: true,
      force: forceRemote
    });
    if (!resFetch || !resFetch.ok || resFetch.notModified) return createPoRecords;
    const remoteList = normalizeCreatePoArray(resFetch.data);
    saveCreatePoToLocalCache(remoteList);
    if (options && options.remoteUpdatedAt) {
      localCloudMeta.createPoUpdatedAt = Math.max(Number(localCloudMeta.createPoUpdatedAt) || 0, Number(options.remoteUpdatedAt) || 0);
      saveLocalCloudMeta();
    }
    if (typeof renderCreatePoSection === 'function') renderCreatePoSection();
    if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
    return createPoRecords;
  } catch (err) {
    console.warn('Gagal memuat Template PO dari DB 12:', err);
    return createPoRecords;
  }
}

async function saveSingleCreatePoToDB12(poPayload) {
  const norm = normalizeSingleCreatePoRecord(poPayload);
  if (!norm) throw new Error('Data Template PO tidak valid.');

  const urls = getMultiDbUrls();
  const db12Url = cleanFirebaseUrl(urls.db12 || "https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app");
  const nowTs = Date.now();
  norm.updatedAtMs = nowTs;

  const existingIdx = (createPoRecords || []).findIndex(p => String(p.id) === String(norm.id));
  if (existingIdx >= 0) {
    createPoRecords[existingIdx] = norm;
  } else {
    createPoRecords.unshift(norm);
  }
  saveCreatePoToLocalCache(createPoRecords);
  localCloudMeta.createPoUpdatedAt = Math.max(Number(localCloudMeta.createPoUpdatedAt) || 0, nowTs);
  saveLocalCloudMeta();

  if (db12Url) {
    const encId = encodeURIComponent(norm.id);
    const wirePo = await prepareEncryptedWireObject(norm, { updatedAtMs: nowTs, indexFields: { updatedAtMs: nowTs } });
    await fetchNoCache(`${db12Url}/oxygen_bekasi/po_templates/${encId}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(wirePo)
    });
    fetchNoCache(`${db12Url}/oxygen_bekasi/meta_db12.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        createPoUpdatedAt: nowTs,
        totalPoTemplates: createPoRecords.length,
        lastAction: 'UPSERT_PO_TEMPLATE',
        lastPoId: norm.id
      })
    }).catch(() => null);
    updateCloudMeta({
      createPoUpdatedAt: nowTs,
      lastAction: 'CREATE_PO_UPDATE'
    }).catch(() => null);
  }

  if (typeof renderCreatePoSection === 'function') renderCreatePoSection();
  if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
  return norm;
}

async function deleteCreatePoFromDB12(poId) {
  if (!poId) return false;
  const cleanId = String(poId).trim();
  const urls = getMultiDbUrls();
  const db12Url = cleanFirebaseUrl(urls.db12 || "https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app");
  const nowTs = Date.now();

  createPoRecords = (createPoRecords || []).filter(p => String(p.id) !== cleanId);
  saveCreatePoToLocalCache(createPoRecords);
  localCloudMeta.createPoUpdatedAt = Math.max(Number(localCloudMeta.createPoUpdatedAt) || 0, nowTs);
  saveLocalCloudMeta();

  if (db12Url) {
    const encId = encodeURIComponent(cleanId);
    await fetchNoCache(`${db12Url}/oxygen_bekasi/po_templates/${encId}.json`, { method: 'DELETE' }).catch(() => null);
    fetchNoCache(`${db12Url}/oxygen_bekasi/meta_db12.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        createPoUpdatedAt: nowTs,
        totalPoTemplates: createPoRecords.length,
        lastAction: 'DELETE_PO_TEMPLATE',
        lastPoId: cleanId
      })
    }).catch(() => null);
    updateCloudMeta({
      createPoUpdatedAt: nowTs,
      lastAction: 'CREATE_PO_DELETE'
    }).catch(() => null);
  }

  if (typeof renderCreatePoSection === 'function') renderCreatePoSection();
  if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
  return true;
}

if (typeof window !== 'undefined') {
  window.normalizeSingleCreatePoRecord = normalizeSingleCreatePoRecord;
  window.normalizeCreatePoArray = normalizeCreatePoArray;
  window.updateCreatePoBadgeUI = updateCreatePoBadgeUI;
  window.saveCreatePoToLocalCache = saveCreatePoToLocalCache;
  window.loadCreatePoFromDB12 = loadCreatePoFromDB12;
  window.saveSingleCreatePoToDB12 = saveSingleCreatePoToDB12;
  window.deleteCreatePoFromDB12 = deleteCreatePoFromDB12;
}

async function pushRolesToCloud(rolesArray) {
  const db2Url = getCloudDbUrl('db2');
  if (!db2Url) return;
  try {
    const cleanRoles = normalizeRolesArray(rolesArray);
    const wireRoles = await prepareEncryptedWireObject(cleanRoles, { updatedAtMs: Date.now() });
    await fetchNoCache(`${db2Url}/oxygen_bekasi/roles.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(wireRoles)
    });
    await updateCloudMeta({ rolesUpdatedAt: Date.now() });
    updateCloudBadge(true);
  } catch (e) {
    console.warn('Gagal push roles ke DB 2:', e);
  }
}

function sanitizeDirectoryUserRecord(u) {
  if (!u || typeof u !== 'object') return null;
  const uname = String(u.username || '').trim();
  if (!uname) return null;
  const uid = String(u.uid || ('u_' + uname.toLowerCase().replace(/[^a-z0-9_-]/g, '_')));
  return {
    uid,
    username: uname,
    fullName: String(u.fullName || uname),
    role: String(u.role || 'Staff'),
    department: String(u.department || ''),
    active: u.active !== false,
    authVersion: Number(u.authVersion) || 2,
    updatedAtMs: Number(u.updatedAtMs) || Date.now()
  };
}

async function pushUsersToCloud(usersArray) {
  const db2Url = getCloudDbUrl('db2');
  if (!db2Url) return;
  try {
    // Jangan pernah menulis password plaintext / email / nomor HP / tanggal lahir ke node publik users_directory / users.json!
    const directoryMap = {};
    const roleIndexMap = {};
    const sanitizedList = (Array.isArray(usersArray) ? usersArray : []).map(u => {
      const cleanDir = sanitizeDirectoryUserRecord(u);
      if (!cleanDir) return null;
      directoryMap[cleanDir.uid] = cleanDir;
      roleIndexMap[cleanDir.uid] = { role: cleanDir.role, active: cleanDir.active !== false, username: cleanDir.username };
      // Simpan passwordHash HANYA jika bukan plaintext (opsional fallback offline tanpa PII)
      const safeUser = { ...cleanDir };
      if (u.passwordHash && typeof u.passwordHash === 'object') {
        safeUser.passwordHash = u.passwordHash;
      }
      if (u.privateSalt) {
        safeUser.privateSalt = u.privateSalt;
      }
      return safeUser;
    }).filter(Boolean);

    const encDirectory = await prepareEncryptedWireObject(sanitizedList, { updatedAtMs: Date.now() });
    await Promise.all([
      fetchNoCache(`${db2Url}/oxygen_bekasi/users_directory.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(directoryMap)
      }),
      fetchNoCache(`${db2Url}/oxygen_bekasi/user_roles_index.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(roleIndexMap)
      }),
      fetchNoCache(`${db2Url}/oxygen_bekasi/users.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(encDirectory)
      })
    ]);
    await updateCloudMeta({ usersUpdatedAt: Date.now() });
    updateCloudBadge(true);
  } catch (e) {
    console.warn('Gagal push user directory ke DB 2:', e);
  }
}

async function pushSingleRecordToCloud(record, options = { includePhotos: true }) {
  if (!record || !record.id) return;
  const urls = getMultiDbUrls();
  if (!urls.db1) return;

  const nowTs = Date.now();
  record.updatedAtMs = nowTs;
  const gateText = extractGateTextPayload(record);
  const unlText = extractUnloadingTextPayload(record);
  const gatePhotos = extractGatePhotoPayload(record);
  const unlPhotos = extractUnloadingPhotoPayload(record);
  const encodedId = encodeURIComponent(String(record.id).trim());

  try {
    const [encGate, encUnl] = await Promise.all([
      prepareEncryptedWireObject(gateText, {
        updatedAtMs: nowTs,
        indexFields: { tanggal: gateText.tanggal || '', updatedAtMs: nowTs }
      }),
      prepareEncryptedWireObject(unlText, {
        updatedAtMs: nowTs,
        indexFields: { updatedAtMs: nowTs }
      })
    ]);

    const textTasks = [
      fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate/${encodedId}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(encGate)
      }),
      fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading/${encodedId}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(encUnl)
      })
    ];
    await Promise.all(textTasks);

    const photoTasks = [];
    if (options.includePhotos !== false && Object.keys(gatePhotos).length > 0) {
      const hasWdk = (typeof OxyCrypto !== 'undefined' && OxyCrypto && OxyCrypto.hasUnlockedWdk());
      const wireGatePhotos = hasWdk
        ? await prepareEncryptedWireObject(gatePhotos, { updatedAtMs: nowTs })
        : gatePhotos;
      photoTasks.push(
        fetchNoCache(`${urls.db4}/oxygen_bekasi/photos_gate/${encodedId}.json`, {
          method: hasWdk ? 'PUT' : 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(wireGatePhotos),
          timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
        }).catch(err => console.warn('Gagal kirim foto gate ke DB 4:', err))
      );
    }

    if (options.includePhotos !== false && Object.keys(unlPhotos).length > 0) {
      const hasWdk = (typeof OxyCrypto !== 'undefined' && OxyCrypto && OxyCrypto.hasUnlockedWdk());
      const wireUnlPhotos = hasWdk
        ? await prepareEncryptedWireObject(unlPhotos, { updatedAtMs: nowTs })
        : unlPhotos;
      photoTasks.push(
        fetchNoCache(`${urls.db5}/oxygen_bekasi/photos_unloading/${encodedId}.json`, {
          method: hasWdk ? 'PUT' : 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(wireUnlPhotos),
          timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
        }).catch(err => console.warn('Gagal kirim foto bongkar ke DB 5:', err))
      );
    }

    if (options.includePhotos !== false && record.pdfSjDoData && String(record.pdfSjDoData).startsWith('data:')) {
      photoTasks.push(
        saveRecordPdfSjToDB10(record.id, {
          pdfSjDoData: record.pdfSjDoData,
          pdfSjDoFileName: record.pdfSjDoFileName || 'Dokumen_SJ_PO_DO.pdf',
          pdfSjDoFileSize: record.pdfSjDoFileSize || 0,
          waktuUploadPdfSj: record.waktuUploadPdfSj || '',
          adminPdfSjOfficer: record.adminPdfSjOfficer || '',
          noPolisi: record.noPolisi || '',
          namaSupplier: record.namaSupplier || '',
          tanggal: record.tanggal || ''
        }).catch(err => console.warn('Gagal kirim PDF SJ/PO/DO ke DB 10:', err))
      );
    }

    if (record.waktuFuSeller || record.fuSellerCase || record.statusFuSeller) {
      photoTasks.push(
        saveRecordFuSellerToDB11(record.id, record).catch(err => console.warn('Gagal kirim FU ke DB 11:', err))
      );
    } else {
      photoTasks.push(
        deleteRecordFuSellerFromDB11(record.id).catch(() => null)
      );
    }

    if (photoTasks.length > 0) {
      await Promise.all(photoTasks);
    }

    const metaPatch = {
      gateUpdatedAt: nowTs,
      unloadingUpdatedAt: nowTs,
      queuesUpdatedAt: nowTs,
      lastRecordId: String(record.id),
      lastAction: 'SINGLE_UPDATE'
    };
    if (options && options.isNewGateIn && record.tanggal) {
      const recSeq = parseInt(String(record.noAntrian || '').replace(/\D/g, ''), 10) || 0;
      const savedSeq = typeof getSavedDailyMaxSeqForDate === 'function' ? getSavedDailyMaxSeqForDate(record.tanggal) : 0;
      metaPatch.maxDailySeqDate = record.tanggal;
      metaPatch.maxDailySeqVal = Math.max(savedSeq, recSeq);
    }
    await updateCloudMeta(metaPatch);
    updateCloudBadge(true);
  } catch (e) {
    console.warn('Gagal push antrian ke Multi-DB Cloud:', e);
  }
}

async function pushQueuesToCloud(recordsArray, options = { includePhotos: false }) {
  const urls = getMultiDbUrls();
  if (!urls.db1) return;
  try {
    const gateMap = {};
    const unlMap = {};
    const gatePhotoMap = {};
    const unlPhotoMap = {};
    const nowTs = Date.now();

    const deletedSet = getDeletedRecordIdsSet();
    const cleanRecords = (recordsArray || []).filter(r => r && r.id && !deletedSet.has(String(r.id).trim()));
    for (let i = 0; i < cleanRecords.length; i++) {
      const r = cleanRecords[i];
      const gt = extractGateTextPayload(r);
      const ut = extractUnloadingTextPayload(r);
      gateMap[r.id] = await prepareEncryptedWireObject(gt, { updatedAtMs: nowTs, indexFields: { tanggal: gt.tanggal || '', updatedAtMs: nowTs } });
      unlMap[r.id] = await prepareEncryptedWireObject(ut, { updatedAtMs: nowTs, indexFields: { updatedAtMs: nowTs } });
      if (options && options.includePhotos === true) {
        const gp = extractGatePhotoPayload(r);
        if (Object.keys(gp).length > 0) gatePhotoMap[r.id] = await prepareEncryptedWireObject(gp, { updatedAtMs: nowTs });
        const up = extractUnloadingPhotoPayload(r);
        if (Object.keys(up).length > 0) unlPhotoMap[r.id] = await prepareEncryptedWireObject(up, { updatedAtMs: nowTs });
      }
    }

    const tasks = [
      fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gateMap)
      }),
      fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(unlMap)
      })
    ];

    if (options && options.includePhotos === true && Object.keys(gatePhotoMap).length > 0) {
      tasks.push(
        fetchNoCache(`${urls.db4}/oxygen_bekasi/photos_gate.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(gatePhotoMap),
          timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
        }).catch(err => console.warn('Gagal push bulk foto gate:', err))
      );
    }

    if (options && options.includePhotos === true && Object.keys(unlPhotoMap).length > 0) {
      tasks.push(
        fetchNoCache(`${urls.db5}/oxygen_bekasi/photos_unloading.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(unlPhotoMap),
          timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
        }).catch(err => console.warn('Gagal push bulk foto unloading:', err))
      );
    }

    await Promise.all(tasks);
    const todayStr = getTodayDateStr();
    const todayMaxInArr = (recordsArray || []).reduce((mx, r) => {
      if (r && r.tanggal === todayStr && !deletedSet.has(String(r.id || '').trim())) {
        const n = parseInt(String(r.noAntrian || '').replace(/\D/g, ''), 10) || 0;
        if (n > mx) return n;
      }
      return mx;
    }, 0);
    const savedTodaySeq = typeof getSavedDailyMaxSeqForDate === 'function' ? getSavedDailyMaxSeqForDate(todayStr) : 0;
    const finalTodaySeq = Math.max(todayMaxInArr, savedTodaySeq);
    await syncDailyQueueSequenceNodeToCloud(todayStr, finalTodaySeq);
    await updateCloudMeta({
      gateUpdatedAt: nowTs,
      unloadingUpdatedAt: nowTs,
      queuesUpdatedAt: nowTs,
      lastRecordId: '',
      lastAction: 'BULK_REPLACE',
      maxDailySeqDate: todayStr,
      maxDailySeqVal: finalTodaySeq
    });
    updateCloudBadge(true);
  } catch (e) {
    console.warn('Gagal push semua antrian ke Multi-DB:', e);
  }
}

function initIndexedDB() {
  return new Promise((resolve) => {
    if (!window.indexedDB) {
      resolve(null);
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_QUEUES)) {
        db.createObjectStore(STORE_QUEUES, { keyPath: 'id' });
      }
      if (typeof STORE_APP_CACHE !== 'undefined' && !db.objectStoreNames.contains(STORE_APP_CACHE)) {
        db.createObjectStore(STORE_APP_CACHE, { keyPath: 'key' });
      }
    };
    request.onsuccess = (e) => {
      dbInstance = e.target.result;
      resolve(dbInstance);
    };
    request.onerror = () => resolve(null);
  });
}

function hasIdbAppCacheStore() {
  return Boolean(
    dbInstance &&
    typeof STORE_APP_CACHE !== 'undefined' &&
    dbInstance.objectStoreNames &&
    dbInstance.objectStoreNames.contains(STORE_APP_CACHE)
  );
}

function writeAppCacheToIDB(cacheKey, payload) {
  if (!hasIdbAppCacheStore() || !cacheKey) return Promise.resolve(false);
  return new Promise((resolve) => {
    try {
      const tx = dbInstance.transaction(STORE_APP_CACHE, 'readwrite');
      tx.objectStore(STORE_APP_CACHE).put({ key: String(cacheKey), payload, updatedAt: Date.now() });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (e) {
      resolve(false);
    }
  });
}

function readAppCacheFromIDB(cacheKey) {
  if (!hasIdbAppCacheStore() || !cacheKey) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const tx = dbInstance.transaction(STORE_APP_CACHE, 'readonly');
      const req = tx.objectStore(STORE_APP_CACHE).get(String(cacheKey));
      req.onsuccess = () => resolve(req.result ? req.result.payload : null);
      req.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
}

function deleteAppCacheFromIDB(cacheKey) {
  if (!hasIdbAppCacheStore() || !cacheKey) return Promise.resolve(false);
  return new Promise((resolve) => {
    try {
      const tx = dbInstance.transaction(STORE_APP_CACHE, 'readwrite');
      tx.objectStore(STORE_APP_CACHE).delete(String(cacheKey));
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (e) {
      resolve(false);
    }
  });
}

// ============================================================================
// PENULIS/PEMBACA TANPA RELOAD UI: dipakai operasi batch (bulk) supaya tidak
// memicu getAll() penuh + updateUIState() berulang kali di dalam satu loop.
// ============================================================================
function getLocalFallbackQueues() {
  try {
    const raw = localStorage.getItem('oxy_fallback_queues');
    const parsed = raw ? JSON.parse(raw) : [];
    return normalizeQueueRecordList(Array.isArray(parsed) ? parsed : []);
  } catch (e) {
    console.warn('[DB] Gagal membaca oxy_fallback_queues:', e);
    return [];
  }
}

async function putLocalRecordNoReload(record) {
  if (!record || !record.id) return;
  if (!dbInstance) {
    const list = getLocalFallbackQueues();
    const idx = list.findIndex(x => String(x.id) === String(record.id));
    if (idx >= 0) list[idx] = record;
    else list.unshift(record);
    safeSetItem('oxy_fallback_queues', JSON.stringify(list));
    return;
  }
  await new Promise((resolve) => {
    const tx = dbInstance.transaction(STORE_QUEUES, 'readwrite');
    tx.objectStore(STORE_QUEUES).put(record);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

async function putLocalRecordsNoReload(records) {
  const list = (records || []).filter(r => r && r.id);
  if (list.length === 0) return;
  if (!dbInstance) {
    const existing = getLocalFallbackQueues();
    const byId = new Map(existing.map(x => [String(x.id), x]));
    list.forEach(r => byId.set(String(r.id), r));
    safeSetItem('oxy_fallback_queues', JSON.stringify(Array.from(byId.values())));
    return;
  }
  await new Promise((resolve) => {
    const tx = dbInstance.transaction(STORE_QUEUES, 'readwrite');
    const store = tx.objectStore(STORE_QUEUES);
    list.forEach(r => store.put(r));
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

async function deleteLocalRecordNoReload(recordId) {
  if (!recordId) return;
  const cleanId = String(recordId).trim();
  if (!dbInstance) {
    const list = getLocalFallbackQueues();
    safeSetItem('oxy_fallback_queues', JSON.stringify(list.filter(x => String(x.id).trim() !== cleanId)));
    return;
  }
  await new Promise((resolve) => {
    const tx = dbInstance.transaction(STORE_QUEUES, 'readwrite');
    tx.objectStore(STORE_QUEUES).delete(cleanId);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

async function deleteLocalRecordsNoReload(recordIds) {
  const ids = (recordIds || []).map(x => String(x || '').trim()).filter(Boolean);
  if (ids.length === 0) return;
  if (!dbInstance) {
    const set = new Set(ids);
    const list = getLocalFallbackQueues();
    safeSetItem('oxy_fallback_queues', JSON.stringify(list.filter(x => !set.has(String(x.id).trim()))));
    return;
  }
  await new Promise((resolve) => {
    const tx = dbInstance.transaction(STORE_QUEUES, 'readwrite');
    const store = tx.objectStore(STORE_QUEUES);
    ids.forEach(id => store.delete(id));
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

async function upsertSingleLocalRecord(record, refreshChart = false) {
  if (!record || !record.id) return;
  await putLocalRecordNoReload(record);
  await loadAllRecordsFromDB(refreshChart);
}

async function deleteSingleLocalRecord(recordId, refreshChart = false) {
  if (!recordId) return;
  const cleanId = String(recordId).trim();
  allRecords = allRecords.filter(x => String(x.id).trim() !== cleanId);
  if (typeof window !== 'undefined') window.allRecords = allRecords;
  await deleteLocalRecordNoReload(cleanId);
  await loadAllRecordsFromDB(refreshChart);
}

// ============================================================================
// FUNGSI HAPUS SATUAN & MULTI-DATA (BULK DELETE) SESUAI ATURAN SEQUENCE
// ============================================================================
async function deleteMultipleRecordsFromDBAndCloud(recordIdsArray) {
  const ids = (recordIdsArray || []).map(id => String(id || '').trim()).filter(Boolean);
  if (ids.length === 0) return 0;

  if (!acquireCloudSyncLock()) return 0;
  try {
    const deletedIds = [];
    const deletedSignatures = new Set();
    const nonUnloadedDates = new Set();
    const affectedDates = new Set();
    const unloadedLockedMaxByDate = new Map();

    for (const rawId of ids) {
      const r = findRecordByIdRobust(rawId);
      if (r) {
        if (r.tanggal) affectedDates.add(r.tanggal);
        const hadUnloading = typeof hasRecordUnloadingActivity === 'function' ? hasRecordUnloadingActivity(r) : false;
        if (hadUnloading) {
          if (typeof lockDailySeqBeforeDelete === 'function') {
            lockDailySeqBeforeDelete(r);
          }
          if (r.tanggal) {
            const seq = parseInt(String(r.noAntrian).replace(/\D/g, ''), 10) || 0;
            const prevLock = unloadedLockedMaxByDate.get(r.tanggal) || 0;
            if (seq > prevLock) unloadedLockedMaxByDate.set(r.tanggal, seq);
          }
        } else if (r.tanggal) {
          nonUnloadedDates.add(r.tanggal);
        }
        const targetId = String(r.id).trim();
        deletedIds.push(targetId);
        deletedSignatures.add(`${r.tanggal || ''}__${r.noAntrian || ''}__${r.noPolisi || ''}`);

        if (selectedPendingVehicleId === targetId) selectedPendingVehicleId = "";
        if (selectedActiveCardId === targetId) selectedActiveCardId = "";
        if (selectedUnloadingRecordId === targetId) {
          selectedUnloadingRecordId = "";
          isUnloadingFormOpen = false;
        }
        if (selectedDeleteRecordIds) selectedDeleteRecordIds.delete(targetId);
      } else {
        deletedIds.push(rawId);
        if (selectedDeleteRecordIds) selectedDeleteRecordIds.delete(rawId);
      }
    }

    addDeletedRecordIdsToLocal(deletedIds);

    const delSet = new Set(deletedIds);
    const remainingRecords = allRecords.filter(x => {
      if (!x) return false;
      const xId = String(x.id || '').trim();
      const xSig = `${x.tanggal || ''}__${x.noAntrian || ''}__${x.noPolisi || ''}`;
      return !delSet.has(xId) && !deletedSignatures.has(xSig);
    });

    if (typeof recalculateDailyMaxSeqForDate === 'function') {
      nonUnloadedDates.forEach(dateStr => {
        const recalcMax = recalculateDailyMaxSeqForDate(dateStr, remainingRecords);
        const lockedUnlMax = unloadedLockedMaxByDate.get(dateStr) || 0;
        if (lockedUnlMax > recalcMax && typeof setSavedDailyMaxSeqForDate === 'function') {
          setSavedDailyMaxSeqForDate(dateStr, lockedUnlMax);
        }
      });
    }

    await replaceLocalQueueStore(remainingRecords, true);

    const urls = getMultiDbUrls();
    if (urls.db1) {
      const deleteTasks = [];
      deletedIds.forEach(targetId => {
        const enc = encodeURIComponent(targetId);
        deleteTasks.push(
          fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate/${enc}.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db1}/oxygen_bekasi/queues/${enc}.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading/${enc}.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db4}/oxygen_bekasi/photos_gate/${enc}.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db5}/oxygen_bekasi/photos_unloading/${enc}.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db10}/oxygen_bekasi/pdf_sj_do/${enc}.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_seller/${enc}.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_photos/${enc}.json`, { method: 'DELETE' }).catch(() => null)
        );
      });

      // Sinkronkan juga objek map tersisa ke DB 1 dan DB 3 agar record yang dihapus 100% hilang dari Cloud Database
      const gateMap = {};
      const unlMap = {};
      remainingRecords.forEach(r => {
        if (!r || !r.id) return;
        gateMap[r.id] = extractGateTextPayload(r);
        unlMap[r.id] = extractUnloadingTextPayload(r);
      });

      deleteTasks.push(
        fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(gateMap)
        }).catch(() => null),
        fetchNoCache(`${urls.db1}/oxygen_bekasi/queues.json`, {
          method: 'DELETE'
        }).catch(() => null),
        fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(unlMap)
        }).catch(() => null)
      );

      const todayStr = getTodayDateStr();
      affectedDates.add(todayStr);
      affectedDates.forEach(dateStr => {
        const seqForDate = typeof getSavedDailyMaxSeqForDate === 'function' ? getSavedDailyMaxSeqForDate(dateStr) : 0;
        deleteTasks.push(syncDailyQueueSequenceNodeToCloud(dateStr, seqForDate).catch(() => null));
      });

      await Promise.all(deleteTasks);

      const nowTs = Date.now();
      const todaySeqVal = typeof getSavedDailyMaxSeqForDate === 'function' ? getSavedDailyMaxSeqForDate(todayStr) : 0;
      await updateCloudMeta({
        gateUpdatedAt: nowTs,
        unloadingUpdatedAt: nowTs,
        queuesUpdatedAt: nowTs,
        lastRecordId: deletedIds.join(','),
        deletedIds: Array.from(getDeletedRecordIdsSet()).slice(-200),
        lastAction: 'SINGLE_DELETE',
        maxDailySeqDate: todayStr,
        maxDailySeqVal: todaySeqVal
      });
      updateCloudBadge(true);
    }

    return deletedIds.length;
  } finally {
    releaseCloudSyncLock();
  }
}

async function deleteSingleRecordFromDBAndCloud(recordId) {
  return deleteMultipleRecordsFromDBAndCloud([recordId]);
}

async function resetMultipleRecordsUnloadingInDBAndCloud(recordIdsArray) {
  const ids = (recordIdsArray || []).map(id => String(id || '').trim()).filter(Boolean);
  if (ids.length === 0) return 0;

  if (!acquireCloudSyncLock()) return 0;
  try {
    const urls = getMultiDbUrls();
    const cloudTasks = [];
    let resetCount = 0;

    for (const rawId of ids) {
      const r = findRecordByIdRobust(rawId);
      if (!r) continue;

      r.namaBrand = '-';
      r.unloadingStatus = r.status === 'Tolak' ? 'Armada Ditolak' : 'Menunggu Bongkar';
      r.qcOfficer = '';
      r.adminSjOfficer = '';
      r.totalKoli = '';
      r.totalPcs = '';
      r.totalPalet = '';
      r.waktuStartUnloading = '';
      r.waktuFinishUnloading = '';
      r.fotoStartUnloading = '';
      r.fotoFinishUnloading = '';
      r.fotoBarangUnloading = '';
      r.fotoDokumenUnloading = '';
      r.hasFotoStart = false;
      r.hasFotoFinish = false;
      r.hasFotoBarang = false;
      r.hasFotoDokumen = false;
      r.hasPdfSjDo = false;
      r.pdfSjDoData = '';
      r.pdfSjDoFileName = '';
      r.pdfSjDoFileSize = 0;
      r.waktuUploadPdfSj = '';
      r.adminPdfSjOfficer = '';
      r.alasanDelayBongkar = '';
      r.petugasAlasanBongkar = '';
      r.waktuInputAlasanBongkar = '';
      r.statusFuSeller = '';
      r.kolomFuSeller = '';
      r.catatanFuSeller = '';
      r.waktuFuSeller = '';
      r.petugasFuSeller = '';
      r.waktuDoneFeedback = '';
      r.catatanDoneFeedback = '';
      r.petugasDoneFeedback = '';
      r.fuSellerCase = null;
      r.waktuStartReceive = '';
      r.waktuFinishReceive = '';
      r.statusSlaReceive = '';
      r.alasanDelayReceive = '';
      r.updatedAtMs = Date.now();

      if (selectedUnloadingRecordId === String(r.id).trim()) {
        unloadingPhotosState = { foto1: '', time1: '', foto2: '', time2: '', foto3: '', foto4: '', pdf5: '', pdf5FileName: '', pdf5FileSize: 0, time5: '' };
      }

      // Tulis lokal tanpa reload UI; reload penuh dilakukan sekali setelah loop
      // (recalculateDailyMaxSeqForDate di bawah hanya membaca tanggal/noAntrian,
      // yang tidak berubah oleh proses reset ini).
      await putLocalRecordNoReload(r);
      if (selectedDeleteRecordIds) selectedDeleteRecordIds.delete(String(r.id).trim());
      if (r.tanggal && typeof recalculateDailyMaxSeqForDate === 'function') {
        recalculateDailyMaxSeqForDate(r.tanggal, allRecords);
      }
      resetCount++;

      if (urls.db1) {
        const gateText = extractGateTextPayload(r);
        const unlText = extractUnloadingTextPayload(r);
        const enc = encodeURIComponent(String(r.id).trim());
        const nowResetTs = Date.now();
        const [wireGate, wireUnl] = await Promise.all([
          prepareEncryptedWireObject(gateText, { updatedAtMs: nowResetTs, indexFields: { tanggal: gateText.tanggal || '', updatedAtMs: nowResetTs } }),
          prepareEncryptedWireObject(unlText, { updatedAtMs: nowResetTs, indexFields: { updatedAtMs: nowResetTs } })
        ]);
        cloudTasks.push(
          fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate/${enc}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(wireGate)
          }).catch(() => null),
          fetchNoCache(`${urls.db1}/oxygen_bekasi/queues/${enc}.json`, {
            method: 'DELETE'
          }).catch(() => null),
          fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading/${enc}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(wireUnl)
          }).catch(() => null),
          fetchNoCache(`${urls.db5}/oxygen_bekasi/photos_unloading/${enc}.json`, {
            method: 'DELETE'
          }).catch(() => null),
          fetchNoCache(`${urls.db10}/oxygen_bekasi/pdf_sj_do/${enc}.json`, {
            method: 'DELETE'
          }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_seller/${enc}.json`, {
            method: 'DELETE'
          }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_photos/${enc}.json`, {
            method: 'DELETE'
          }).catch(() => null)
        );
      }
    }

    await loadAllRecordsFromDB(true);

    if (cloudTasks.length > 0) {
      await Promise.all(cloudTasks);
      const nowTs = Date.now();
      await updateCloudMeta({
        gateUpdatedAt: nowTs,
        unloadingUpdatedAt: nowTs,
        queuesUpdatedAt: nowTs,
        lastRecordId: ids.length === 1 ? ids[0] : '',
        lastAction: ids.length === 1 ? 'SINGLE_UPDATE' : 'BULK_REPLACE'
      });
      updateCloudBadge(true);
    }

    return resetCount;
  } finally {
    releaseCloudSyncLock();
  }
}

async function resetSingleRecordUnloadingInDBAndCloud(recordId) {
  return resetMultipleRecordsUnloadingInDBAndCloud([recordId]);
}

async function replaceLocalQueueStore(newRecords, refreshChart = false) {
  const normalized = normalizeQueueRecordList(newRecords);
  if (!dbInstance) {
    safeSetItem('oxy_fallback_queues', JSON.stringify(normalized));
  } else {
    await new Promise((resolve) => {
      const tx = dbInstance.transaction(STORE_QUEUES, 'readwrite');
      const store = tx.objectStore(STORE_QUEUES);
      store.clear();
      normalized.forEach(r => store.put(r));
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  }
  await loadAllRecordsFromDB(refreshChart);
}

async function loadAllRecordsFromDB(refreshChart = false) {
  let loaded = [];
  if (!dbInstance) {
    loaded = getLocalFallbackQueues();
  } else {
    loaded = await new Promise((resolve) => {
      const tx = dbInstance.transaction(STORE_QUEUES, 'readonly');
      const store = tx.objectStore(STORE_QUEUES);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  }
  allRecords = normalizeQueueRecordList(loaded);
  allRecords.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  if (typeof window !== 'undefined') {
    window.allRecords = allRecords;
  }
  updateUIState(refreshChart);
}

async function saveRecordToDB(record, options = { includePhotos: true }) {
  if (typeof isArchiveViewMode !== 'undefined' && isArchiveViewMode) {
    alert('Aplikasi sedang dalam Mode Arsip (Hanya Lihat). Anda tidak dapat menyimpan atau mengubah data operasional saat melihat arsip backup.');
    return false;
  }
  if (!record.id || String(record.id) === 'undefined') {
    record.id = 'INB-' + (record.createdAtMs || Date.now());
  }
  removeDeletedRecordIdFromLocal(record.id);

  // Kunci sequence antrian seketika ke persistent storage
  if (record.tanggal && record.noAntrian) {
    if (typeof registerAllocatedQueueNumber === 'function') {
      registerAllocatedQueueNumber(record.tanggal, record.noAntrian);
    }
  }

  // Sinkronkan memori allRecords dan window.allRecords seketika
  const existingIdx = allRecords.findIndex(x => String(x.id).trim() === String(record.id).trim());
  if (existingIdx >= 0) {
    allRecords[existingIdx] = record;
  } else {
    allRecords.unshift(record);
  }
  if (typeof window !== 'undefined') {
    window.allRecords = allRecords;
  }

  await upsertSingleLocalRecord(record, true);
  await pushSingleRecordToCloud(record, options);

  if (typeof window !== 'undefined' && typeof window.reconcileScheduleAndInboundRecords === 'function') {
    try { window.reconcileScheduleAndInboundRecords({ syncToCloud: false }); } catch (e) {}
  }
}

function populateCloudDbForm() {
  const perm = currentUser ? getRolePermission(currentUser.role) : {};
  const isSuper = currentUser && currentUser.role === 'Superuser';
  const urls = getMultiDbUrls();

  const inputs = [
    { id: 'inputCloudDbUrl1', val: urls.db1 },
    { id: 'inputCloudDbUrl2', val: urls.db2 },
    { id: 'inputCloudDbUrl3', val: urls.db3 },
    { id: 'inputCloudDbUrl4', val: urls.db4 },
    { id: 'inputCloudDbUrl5', val: urls.db5 },
    { id: 'inputCloudDbUrl6', val: urls.db6 },
    { id: 'inputCloudDbUrl7', val: urls.db7 },
    { id: 'inputCloudDbUrl8', val: urls.db8 },
    { id: 'inputCloudDbUrl9', val: urls.db9 },
    { id: 'inputCloudDbUrl10', val: urls.db10 },
    { id: 'inputCloudDbUrl11', val: urls.db11 },
    { id: 'inputCloudDbUrl12', val: urls.db12 }
  ];

  inputs.forEach(item => {
    const el = getEl(item.id);
    if (el) {
      el.value = item.val || '';
      el.readOnly = !isSuper;
      el.classList.toggle('bg-slate-100', !isSuper);
      el.classList.toggle('cursor-not-allowed', !isSuper);
    }
  });

  if (typeof updateCreatePoBadgeUI === 'function') {
    updateCreatePoBadgeUI();
  }

  const fbKeyInput = getEl('inputFirebaseApiKey');
  if (fbKeyInput) {
    const cfg = getFirebaseAuthConfig();
    fbKeyInput.value = cfg.apiKey || '';
    fbKeyInput.readOnly = !isSuper;
  }

  const secBadge = getEl('securityClusterStatusBadge');
  if (secBadge) {
    const hasWdk = (typeof OxyCrypto !== 'undefined' && OxyCrypto && OxyCrypto.hasUnlockedWdk());
    const hasFbTok = Boolean(_firebaseAuthState && _firebaseAuthState.idToken);
    secBadge.textContent = hasWdk
      ? (hasFbTok ? 'E2EE AES-256-GCM + Firebase Auth Aktif' : 'E2EE AES-256-GCM Aktif (Offline Token)')
      : 'WDK Terkunci / Legacy Mode';
  }

  if (typeof renderBandwidthTelemetryUI === 'function') {
    renderBandwidthTelemetryUI();
  }

  const btnSaveEl = getEl('btnSaveCloudUrl');
  if (btnSaveEl) btnSaveEl.classList.toggle('hidden', !isSuper);

  if (typeof filterCloudDbView === 'function') {
    filterCloudDbView('all');
  }
}

function openDbModal() {
  const perm = currentUser ? getRolePermission(currentUser.role) : {};
  if (!currentUser || (currentUser.role !== 'Superuser' && !perm.canManageCloudDb)) {
    alert('Akses Ditolak: Menu Cloud & DB hanya dapat diakses oleh Role Superuser!');
    return;
  }
  if (typeof switchTab === 'function') {
    switchTab('clouddb');
  }
}

function closeDbModal() {
  if (typeof switchTab === 'function') {
    switchTab('home');
  }
}

function copyDbUrlToClipboard(inputId, btnEl) {
  const input = getEl(inputId);
  if (!input || !input.value) {
    if (typeof showCustomToast === 'function') {
      showCustomToast('URL Database masih kosong!', false);
    }
    return;
  }
  const val = input.value.trim();
  const doFeedback = () => {
    if (btnEl) {
      const icon = btnEl.querySelector('i');
      if (icon) {
        const oldClass = icon.className;
        icon.className = 'fa-solid fa-check text-emerald-600';
        setTimeout(() => {
          icon.className = oldClass;
        }, 1500);
      }
    }
    if (typeof showCustomToast === 'function') {
      showCustomToast('URL Database berhasil disalin ke clipboard!', true);
    }
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(val).then(doFeedback).catch(() => {
      input.select();
      document.execCommand('copy');
      doFeedback();
    });
  } else {
    input.select();
    document.execCommand('copy');
    doFeedback();
  }
}

function filterCloudDbView(filter) {
  const cards = document.querySelectorAll('.cloud-db-card');
  const tabAll = getEl('tabDbFilter_all');
  const tabText = getEl('tabDbFilter_text');
  const tabMedia = getEl('tabDbFilter_media');

  [tabAll, tabText, tabMedia].forEach(btn => {
    if (btn) {
      btn.className = 'px-2.5 py-1 rounded-md text-slate-600 hover:text-slate-900 transition cursor-pointer';
    }
  });

  const activeBtn = filter === 'text' ? tabText : (filter === 'media' ? tabMedia : tabAll);
  if (activeBtn) {
    activeBtn.className = 'px-2.5 py-1 rounded-md bg-[#1d236e] text-white shadow-2xs transition cursor-pointer';
  }

  cards.forEach(card => {
    const type = card.getAttribute('data-db-type');
    if (filter === 'all' || type === filter) {
      card.classList.remove('hidden');
    } else {
      card.classList.add('hidden');
    }
  });
}

async function saveCloudDbUrl() {
  if (!currentUser || currentUser.role !== 'Superuser') {
    alert('Hanya Role Superuser yang dapat mengubah link URL database!');
    return;
  }
  const def = (typeof DEFAULT_MULTI_DB_URLS === 'object' && DEFAULT_MULTI_DB_URLS) ? DEFAULT_MULTI_DB_URLS : {};
  const db1 = cleanFirebaseUrl(getEl('inputCloudDbUrl1') ? getEl('inputCloudDbUrl1').value : '') || def.db1;
  const db2 = cleanFirebaseUrl(getEl('inputCloudDbUrl2') ? getEl('inputCloudDbUrl2').value : '') || def.db2;
  const db3 = cleanFirebaseUrl(getEl('inputCloudDbUrl3') ? getEl('inputCloudDbUrl3').value : '') || def.db3;
  const db4 = cleanFirebaseUrl(getEl('inputCloudDbUrl4') ? getEl('inputCloudDbUrl4').value : '') || def.db4;
  const db5 = cleanFirebaseUrl(getEl('inputCloudDbUrl5') ? getEl('inputCloudDbUrl5').value : '') || def.db5;
  const db6 = cleanFirebaseUrl(getEl('inputCloudDbUrl6') ? getEl('inputCloudDbUrl6').value : '') || def.db6;
  const db7 = cleanFirebaseUrl(getEl('inputCloudDbUrl7') ? getEl('inputCloudDbUrl7').value : '') || def.db7;
  const db8 = cleanFirebaseUrl(getEl('inputCloudDbUrl8') ? getEl('inputCloudDbUrl8').value : '') || def.db8;
  const db9 = cleanFirebaseUrl(getEl('inputCloudDbUrl9') ? getEl('inputCloudDbUrl9').value : '') || def.db9;
  const db10 = cleanFirebaseUrl(getEl('inputCloudDbUrl10') ? getEl('inputCloudDbUrl10').value : '') || def.db10;
  const db11 = cleanFirebaseUrl(getEl('inputCloudDbUrl11') ? getEl('inputCloudDbUrl11').value : '') || def.db11;
  const db12 = cleanFirebaseUrl(getEl('inputCloudDbUrl12') ? getEl('inputCloudDbUrl12').value : '') || def.db12;

  const newConfig = { db1, db2, db3, db4, db5, db6, db7, db8, db9, db10, db11, db12, forceUpdate: true };
  saveMultiDbUrlsToLocal(newConfig);
  localStorage.removeItem(CLOUD_META_STORAGE_KEY);

  await updateCloudMeta({
    clusterUrls: newConfig,
    queuesUpdatedAt: Date.now()
  });

  await initCloudSync();
  await forceBidirectionalSyncAllDbs();
  populateCloudDbForm();
  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      type: 'success',
      title: 'Konfigurasi Cloud DB Disimpan',
      subtitle: 'Multi-DB Cluster Synced',
      message: 'Konfigurasi 12 URL Database Cloud berhasil disimpan dan disinkronkan ke seluruh cluster.',
      metaItems: [
        { icon: 'fa-server', label: 'Cluster', value: '12 Database Aktif' },
        { icon: 'fa-check-circle', label: 'Status', value: 'Sinkronisasi Sukses' }
      ]
    });
  } else {
    alert('Konfigurasi 12 Database Cloud berhasil disimpan & disinkronkan!');
  }
}

async function saveFirebaseAuthSettingsFromUi() {
  if (!currentUser || currentUser.role !== 'Superuser') {
    alert('Hanya Role Superuser yang dapat mengubah konfigurasi keamanan Firebase Auth!');
    return;
  }
  const keyEl = getEl('inputFirebaseApiKey');
  const apiKey = keyEl ? String(keyEl.value || '').trim() : '';
  saveFirebaseAuthConfig({ apiKey, projectId: 'imsoxycom' });
  populateCloudDbForm();
  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      type: 'success',
      title: 'Konfigurasi Firebase Auth Disimpan',
      subtitle: apiKey ? 'Web API Key Aktif di Browser Lokal' : 'Web API Key Dikosongkan',
      message: 'Konfigurasi Firebase Authentication lokal berhasil diperbarui.'
    });
  } else {
    alert('Konfigurasi Firebase Auth lokal berhasil disimpan!');
  }
}

function backupDatabaseJson() {
  // Sanitasi user list di file backup: JANGAN sertakan password plaintext, hash, maupun privateSalt!
  const safeUsers = (getUsersList() || []).map(u => ({
    uid: u.uid || '',
    username: u.username,
    fullName: u.fullName || '',
    role: u.role || 'Staff',
    department: u.department || '',
    active: u.active !== false
  }));
  const backupObj = {
    version: APP_VERSION,
    e2eeProtectedExport: Boolean(typeof OxyCrypto !== 'undefined' && OxyCrypto && OxyCrypto.hasUnlockedWdk()),
    exportedAt: formatDateTimeFull(new Date()),
    multiDbUrls: getMultiDbUrls(),
    roles: getRolesList(),
    users: safeUsers,
    records: allRecords,
    baInboundRecords: baInboundRecords || [],
    masterSkuRecords: masterSkuRecords || [],
    scheduleInboundRecords: scheduleInboundRecords || [],
    createPoRecords: createPoRecords || []
  };
  const blob = new Blob([JSON.stringify(backupObj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Backup_DB_Inbound_Oxygen_${getTodayDateStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

async function restoreDatabaseJson(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async function (e) {
    try {
      const data = JSON.parse(e.target.result);
      if (data.multiDbUrls && typeof data.multiDbUrls === 'object') {
        saveMultiDbUrlsToLocal(data.multiDbUrls);
      }
      if (data.roles) await saveRolesList(data.roles);
      if (Array.isArray(data.records)) {
        await replaceLocalQueueStore(data.records, true);
        await pushQueuesToCloud(data.records, { includePhotos: false });
      }
      if (Array.isArray(data.baInboundRecords) && data.baInboundRecords.length > 0) {
        baInboundDocuments = normalizeBaDocumentList(data.baInboundRecords);
        baInboundRecords = baInboundDocuments;
        await persistBaInboundCache(baInboundDocuments, baInboundLegacyRecords);
        if (typeof renderBaInboundSection === 'function') renderBaInboundSection();
      }
      if (Array.isArray(data.masterSkuRecords) && data.masterSkuRecords.length > 0) {
        if (typeof saveMasterSkuToLocalCache === 'function') {
          await saveMasterSkuToLocalCache(data.masterSkuRecords);
        } else {
          masterSkuRecords = data.masterSkuRecords;
          if (typeof window !== 'undefined') window.masterSkuRecords = masterSkuRecords;
        }
        if (typeof renderMasterSkuSection === 'function') renderMasterSkuSection();
      }
      if (Array.isArray(data.scheduleInboundRecords) && data.scheduleInboundRecords.length > 0) {
        if (typeof saveScheduleInboundToLocalCache === 'function') {
          await saveScheduleInboundToLocalCache(data.scheduleInboundRecords);
        } else {
          scheduleInboundRecords = data.scheduleInboundRecords;
          if (typeof window !== 'undefined') window.scheduleInboundRecords = scheduleInboundRecords;
          safeSetItem(SCHEDULE_INBOUND_STORAGE_KEY, JSON.stringify(scheduleInboundRecords));
        }
        if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
      }
      if (Array.isArray(data.createPoRecords) && data.createPoRecords.length > 0) {
        saveCreatePoToLocalCache(data.createPoRecords);
        if (typeof renderCreatePoSection === 'function') renderCreatePoSection();
      }
      populateCloudDbForm();
      alert('Database berhasil di-restore & disinkronkan secara terenkripsi ke 12 Database!');
    } catch (err) {
      alert('File JSON tidak valid!');
    }
  };
  reader.readAsText(file);
}

// ============================================================================
// MODE ARSIP / ARCHIVE VIEWER ENGINE (v1.5.5 - View Backup Data Secara Interaktif)
// Membaca file backup dari Google Drive / Komputer lokal tanpa mengubah DB Cloud
// ============================================================================
let isArchiveViewMode = false;
let savedLiveStateBeforeArchive = null;

function pauseCloudSyncForArchive() {
  if (cloudEventSource) {
    try { cloudEventSource.close(); } catch (e) {}
    cloudEventSource = null;
  }
  if (cloudPollTimer) {
    try { clearInterval(cloudPollTimer); } catch (e) {}
    cloudPollTimer = null;
  }
}

async function loadArchiveBackupFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async function (e) {
    try {
      const data = JSON.parse(e.target.result);
      if (!data || (!Array.isArray(data.records) && !Array.isArray(data.allRecords))) {
        alert('File JSON tidak valid atau bukan file backup resmi IMS Oxygen!');
        return;
      }

      const backupRecords = Array.isArray(data.records) ? data.records : (data.allRecords || []);
      const backupBa = Array.isArray(data.baInboundRecords) ? data.baInboundRecords : (Array.isArray(data.baInboundDocuments) ? data.baInboundDocuments : []);
      const backupSchedule = Array.isArray(data.scheduleInboundRecords) ? data.scheduleInboundRecords : [];
      const backupSku = Array.isArray(data.masterSkuRecords) ? data.masterSkuRecords : [];
      const backupCreatePo = Array.isArray(data.createPoRecords) ? data.createPoRecords : [];

      // Simpan state live jika belum masuk mode arsip
      if (!isArchiveViewMode) {
        savedLiveStateBeforeArchive = {
          records: Array.isArray(allRecords) ? JSON.parse(JSON.stringify(allRecords)) : [],
          baRecords: Array.isArray(baInboundRecords) ? JSON.parse(JSON.stringify(baInboundRecords)) : [],
          scheduleRecords: Array.isArray(scheduleInboundRecords) ? JSON.parse(JSON.stringify(scheduleInboundRecords)) : [],
          skuRecords: Array.isArray(masterSkuRecords) ? JSON.parse(JSON.stringify(masterSkuRecords)) : [],
          poRecords: Array.isArray(createPoRecords) ? JSON.parse(JSON.stringify(createPoRecords)) : []
        };
      }

      // Hentikan sync cloud sementara agar data arsip tidak tertimpa data live
      pauseCloudSyncForArchive();
      isArchiveViewMode = true;
      if (typeof window !== 'undefined') {
        window.isArchiveViewMode = true;
      }

      // Muat data arsip ke state aplikasi
      allRecords = backupRecords;
      if (typeof window !== 'undefined') window.allRecords = allRecords;
      if (backupBa.length > 0) {
        baInboundRecords = backupBa;
        baInboundDocuments = backupBa;
      }
      if (backupSchedule.length > 0) scheduleInboundRecords = backupSchedule;
      if (backupSku.length > 0) masterSkuRecords = backupSku;
      if (backupCreatePo.length > 0) {
        createPoRecords = backupCreatePo;
        if (typeof window !== 'undefined') window.createPoRecords = createPoRecords;
      }

      // Set filter tanggal monitoring ke ALL agar semua data arsip langsung tampil
      const filterDateModeEl = getEl('filterDateMode');
      if (filterDateModeEl) filterDateModeEl.value = 'ALL';

      // Update banner arsip
      const banner = getEl('archiveModeBanner');
      const bannerText = getEl('archiveModeBannerText');
      if (banner) {
        banner.classList.remove('hidden');
        banner.classList.add('flex');
      }
      const periodDesc = (data.period && data.period.description) 
        ? data.period.description 
        : (data.period && data.period.startDate ? `${data.period.startDate} s/d ${data.period.endDate}` : file.name);
      if (bannerText) {
        bannerText.textContent = `MODE ARSIP (HANYA LIHAT): Menampilkan ${backupRecords.length} armada arsip periode [${periodDesc}]. Database Live aman & tidak terpengaruh.`;
      }

      // Perbarui tampilan antarmuka
      updateUIState(true);

      // Pindahkan tampilan langsung ke tab Monitoring
      if (typeof switchTab === 'function') {
        switchTab('monitor');
      }

      if (typeof showInteractiveActionNotification === 'function') {
        showInteractiveActionNotification({
          type: 'success',
          title: 'Mode Arsip Aktif (Hanya Lihat)',
          subtitle: `${backupRecords.length} Armada Dimuat`,
          message: `File arsip "${file.name}" berhasil dimuat. Anda dapat meninjau antrian, foto, dan SLA layaknya aplikasi IMS normal.`,
          metaItems: [
            { icon: 'fa-box-archive', label: 'File', value: file.name },
            { icon: 'fa-truck', label: 'Total Armada', value: `${backupRecords.length} Record` },
            { icon: 'fa-lock', label: 'Status', value: 'Read-Only Mode' }
          ]
        });
      } else {
        alert(`Mode Arsip Aktif! Menampilkan ${backupRecords.length} data armada dari file backup "${file.name}".`);
      }
    } catch (err) {
      console.error('Gagal memuat file arsip:', err);
      alert('Terjadi kesalahan saat memproses file backup JSON: ' + (err.message || err));
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

async function exitArchiveMode() {
  if (!isArchiveViewMode) return;

  // Sembunyikan banner
  const banner = getEl('archiveModeBanner');
  if (banner) {
    banner.classList.add('hidden');
    banner.classList.remove('flex');
  }

  // Pulihkan data live
  if (savedLiveStateBeforeArchive) {
    allRecords = savedLiveStateBeforeArchive.records || [];
    if (typeof window !== 'undefined') window.allRecords = allRecords;
    if (savedLiveStateBeforeArchive.baRecords) baInboundRecords = savedLiveStateBeforeArchive.baRecords;
    if (savedLiveStateBeforeArchive.scheduleRecords) scheduleInboundRecords = savedLiveStateBeforeArchive.scheduleRecords;
    if (savedLiveStateBeforeArchive.skuRecords) masterSkuRecords = savedLiveStateBeforeArchive.skuRecords;
    if (savedLiveStateBeforeArchive.poRecords) {
      createPoRecords = savedLiveStateBeforeArchive.poRecords;
      if (typeof window !== 'undefined') window.createPoRecords = createPoRecords;
    }
    savedLiveStateBeforeArchive = null;
  }

  isArchiveViewMode = false;
  if (typeof window !== 'undefined') {
    window.isArchiveViewMode = false;
  }

  // Reset filter monitoring ke default (Hari Ini + Armada Aktif)
  const filterDateModeEl = getEl('filterDateMode');
  if (filterDateModeEl) filterDateModeEl.value = 'DEFAULT_TODAY_PENDING';

  // Hidupkan kembali sinkronisasi cloud
  await initCloudSync();
  await checkMetaAndSyncSilent(true);
  updateUIState(true);

  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      type: 'info',
      title: 'Kembali ke Operasional Live',
      subtitle: 'Sinkronisasi Cloud Aktif',
      message: 'Anda telah keluar dari Mode Arsip. Sistem kembali menampilkan data operasional live dari 12 Database Firebase.',
      metaItems: [
        { icon: 'fa-tower-broadcast', label: 'Mode', value: 'Live Operational' },
        { icon: 'fa-database', label: 'Database', value: '12 Cluster Multi-DB' }
      ]
    });
  } else {
    alert('Keluar dari Mode Arsip. Kembali ke data live operasional.');
  }
}

function openGdriveSetupModal() {
  const modal = getEl('gdriveSetupModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
}

function closeGdriveSetupModal() {
  const modal = getEl('gdriveSetupModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

// ============================================================================
// FUNGSI RESET MASING-MASING DATABASE SPESIFIK (DB 1 S/D DB 6 - v1.5.1)
// ============================================================================
async function resetSpecificCloudDatabase(dbKey) {
  const cleanKey = String(dbKey || '').toLowerCase().trim();
  const dbInfoMap = {
    db1: {
      code: 'DB 1',
      name: 'DB 1 — Gate Text & Meta Coordinator',
      desc: 'Menghapus seluruh data teks antrian Gate-In/Gate-Out & mereset sequence antrian harian di DB 1.'
    },
    db2: {
      code: 'DB 2',
      name: 'DB 2 — Authentication, Users & Roles',
      desc: 'Menghapus seluruh akun tambahan & mereset konfigurasi Role kembali ke bawaan pabrik (hanya menyisakan akun Superuser) di DB 2.'
    },
    db3: {
      code: 'DB 3',
      name: 'DB 3 — Unloading Progress, Qty, SLA & FU Seller',
      desc: 'Menghapus seluruh progres bongkar, kuantitas (Brand/Palet/Pcs/Koli), alasan SLA, & FU Seller di DB 3 (kembali ke Menunggu Bongkar).'
    },
    db4: {
      code: 'DB 4',
      name: 'DB 4 — Storage Foto Gate-In & Gate-Out',
      desc: 'Menghapus seluruh penyimpanan foto armada Gate-In & Gate-Out di DB 4.'
    },
    db5: {
      code: 'DB 5',
      name: 'DB 5 — Storage 4 Foto Proses Bongkar & SJ/PO/DO',
      desc: 'Menghapus seluruh penyimpanan 4 foto dokumentasi proses bongkar & foto Surat Jalan/PO/DO di DB 5.'
    },
    db6: {
      code: 'DB 6',
      name: 'DB 6 — Rekap Data BA Inbound & Berita Acara SKU',
      desc: 'Menghapus seluruh baris data Rekap Berita Acara (BA) Inbound & detail pemeriksaan SKU barang di DB 6.'
    },
    db7: {
      code: 'DB 7',
      name: 'DB 7 — Log & Notifikasi Aktivitas Realtime',
      desc: 'Menghapus seluruh rekaman log notifikasi aktivitas operasional (gate, bongkar, dokumen, hapus data) di DB 7.'
    },
    db8: {
      code: 'DB 8',
      name: 'DB 8 — Master SKU Gudang (Warehouse Setup)',
      desc: 'Menghapus seluruh katalog Master SKU di DB 8 & memori lokal.'
    },
    db9: {
      code: 'DB 9',
      name: 'DB 9 — Schedule Inbound & Kalender Kedatangan',
      desc: 'Menghapus seluruh jadwal kedatangan inbound seller di DB 9 & memori lokal.'
    },
    db10: {
      code: 'DB 10',
      name: 'DB 10 — Storage File PDF SJ/PO/DO',
      desc: 'Menghapus seluruh dokumen file PDF SJ/PO/DO armada di DB 10 & mengembalikan status bongkar ke Pending PDF SJ/PO/DO.'
    },
    db11: {
      code: 'DB 11',
      name: 'DB 11 — Storage Log & Data Feedback Inbound / FU Seller',
      desc: 'Menghapus seluruh rekaman log kasus, riwayat ticket, pesan chat, dan bukti foto Feedback Inbound / FU Seller di DB 11.'
    },
    db12: {
      code: 'DB 12',
      name: 'DB 12 — Template PO (Create PO & Generate PDF)',
      desc: 'Menghapus seluruh dokumen Template PO / Create PO di DB 12 & memori lokal.'
    }
  };

  const info = dbInfoMap[cleanKey];
  if (!info) return;

  const confirmed = await showCustomConfirm({
    title: `Reset Data ${info.code}`,
    message: `Yakin ingin menghapus dan mereset seluruh data pada ${info.name}?\n\nDetail: ${info.desc}`,
    confirmText: `Ya, Reset ${info.code}`,
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  const urls = getMultiDbUrls();
  const nowTs = Date.now();

  try {
    if (cleanKey === 'db1') {
      selectedPendingVehicleId = '';
      selectedActiveCardId = '';
      selectedUnloadingRecordId = '';
      isUnloadingFormOpen = false;
      if (selectedDeleteRecordIds) selectedDeleteRecordIds.clear();
      localStorage.removeItem(DELETED_IDS_STORAGE_KEY);
      if (typeof setSavedDailyMaxSeqForDate === 'function') {
        setSavedDailyMaxSeqForDate(getTodayDateStr(), 0);
      }
      await replaceLocalQueueStore([], true);

      if (urls.db1) {
        await Promise.all([
          fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db1}/oxygen_bekasi/queues.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db1}/oxygen_bekasi/daily_queue_sequence.json`, { method: 'DELETE' }).catch(() => null)
        ]);
        await updateCloudMeta({
          gateUpdatedAt: nowTs,
          queuesUpdatedAt: nowTs,
          lastRecordId: '',
          lastAction: 'CLEAR_DB1',
          maxDailySeqDate: getTodayDateStr(),
          maxDailySeqVal: 0
        });
      }
    } else if (cleanKey === 'db2') {
      const defaultRoles = JSON.parse(JSON.stringify(INITIAL_ROLES));
      safeSetItem(ROLES_STORAGE_KEY, JSON.stringify(defaultRoles));

      // BENTENG PERTAHANAN AKUN: Data akun staf tidak boleh dihapus saat membersihkan DB
      const currentUsers = (typeof getUsersList === 'function') ? getUsersList() : [];
      const protectFn = typeof mergeAndProtectUsers === 'function' ? mergeAndProtectUsers : (typeof ensureOnlySuperuserSeedAndCleanUsers === 'function' ? ensureOnlySuperuserSeedAndCleanUsers : null);
      const safeUsers = protectFn ? protectFn([], currentUsers) : currentUsers;
      safeSetItem(USERS_STORAGE_KEY, JSON.stringify(safeUsers));

      if (urls.db2) {
        // HANYA reset roles.json, JANGAN PERNAH DELETE users.json!
        await fetchNoCache(`${urls.db2}/oxygen_bekasi/roles.json`, { method: 'DELETE' }).catch(() => null);
        await pushRolesToCloud(defaultRoles);
        await pushUsersToCloud(safeUsers);
      }
      if (currentUser && typeof applyRolePermissionsUI === 'function') {
        applyRolePermissionsUI(false);
      }
    } else if (cleanKey === 'db3') {
      for (const r of allRecords) {
        r.namaBrand = '';
        r.totalPalet = '';
        r.totalPcs = '';
        r.totalKoli = '';
        r.unloadingStatus = r.status === 'Tolak' ? 'Armada Ditolak' : 'Menunggu Bongkar';
        r.qcOfficer = '';
        r.adminSjOfficer = '';
        r.waktuStartUnloading = '';
        r.waktuFinishUnloading = '';
        r.waktuUploadSj = '';
        r.alasanLateAntrian = '';
        r.alasanDelayBongkar = '';
        r.kolomFuSeller = '';
        r.catatanFuSeller = '';
        r.waktuFuSeller = '';
        r.petugasFuSeller = '';
        r.statusFuSeller = '';
        r.waktuDoneFeedback = '';
        r.petugasDoneFeedback = '';
        r.catatanDoneFeedback = '';
        r.fuSellerCase = null;
        r.updatedAtMs = nowTs;
      }
      await replaceLocalQueueStore(allRecords, true);

      if (urls.db3) {
        await fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading.json`, { method: 'DELETE' }).catch(() => null);
      }
      await updateCloudMeta({
        unloadingUpdatedAt: nowTs,
        queuesUpdatedAt: nowTs,
        lastRecordId: '',
        lastAction: 'CLEAR_DB3'
      });
    } else if (cleanKey === 'db4') {
      for (const r of allRecords) {
        r.fotoMasuk = '';
        r.hasFotoMasuk = false;
        r.fotoKeluar = '';
        r.hasFotoKeluar = false;
        r.updatedAtMs = nowTs;
      }
      await replaceLocalQueueStore(allRecords, true);

      if (urls.db4) {
        await fetchNoCache(`${urls.db4}/oxygen_bekasi/photos_gate.json`, { method: 'DELETE' }).catch(() => null);
      }
      if (urls.db1 && allRecords.length > 0) {
        await pushQueuesToCloud(allRecords);
      }
    } else if (cleanKey === 'db5') {
      for (const r of allRecords) {
        r.fotoStartUnloading = '';
        r.hasFotoStart = false;
        r.fotoFinishUnloading = '';
        r.hasFotoFinish = false;
        r.fotoBarangUnloading = '';
        r.hasFotoBarang = false;
        r.fotoDokumenUnloading = '';
        r.hasFotoDokumen = false;
        if (r.unloadingStatus === 'Selesai Lengkap (QC + SJ/PO/DO)') {
          r.unloadingStatus = 'Finish Unloading QC';
        }
        r.updatedAtMs = nowTs;
      }
      await replaceLocalQueueStore(allRecords, true);

      if (urls.db5) {
        await fetchNoCache(`${urls.db5}/oxygen_bekasi/photos_unloading.json`, { method: 'DELETE' }).catch(() => null);
      }
      if (urls.db3 && allRecords.length > 0) {
        await pushQueuesToCloud(allRecords);
      }
    } else if (cleanKey === 'db6') {
      baInboundDocuments = [];
      baInboundLegacyRecords = [];
      baInboundRecords = [];
      try { localStorage.removeItem(BA_INBOUND_STORAGE_KEY); } catch (e) {}
      try { localStorage.removeItem('oxy_db6_meta_cache_v2'); } catch (e) {}
      deleteAppCacheFromIDB(BA_INBOUND_STORAGE_KEY).catch(() => null);
      safeSetItem('oxy_db6_cleared_v150', '1');
      if (typeof renderBaInboundSection === 'function') renderBaInboundSection();

      if (urls.db6) {
        await Promise.all([
          fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_documents.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_photos.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_inbound.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db6}/oxygen_bekasi/meta_db6.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ detailsUpdatedAt: nowTs, baUpdatedAt: nowTs, hasLegacy: false, lastAction: 'CLEAR_DB6', lastId: '' })
          }).catch(() => null)
        ]);
      }
      localCloudMeta.baUpdatedAt = nowTs;
      saveLocalCloudMeta();
      await updateCloudMeta({ baUpdatedAt: nowTs, lastAction: 'CLEAR_DB6' });
    } else if (cleanKey === 'db7') {
      if (typeof NOTIFICATIONS_STORAGE_KEY !== 'undefined') {
        localStorage.removeItem(NOTIFICATIONS_STORAGE_KEY);
      }
      localStorage.removeItem('oxy_activity_notifications_v153_db7');
      localStorage.removeItem('oxy_activity_notifications_v153');
      localStorage.removeItem('oxy_activity_notifications_v152');
      localStorage.removeItem('oxy_db7_meta_cache_v2');
      deleteAppCacheFromIDB('db7_notifications_v2').catch(() => null);
      if (urls.db7) {
        await Promise.all([
          fetchNoCache(`${urls.db7}/oxygen_bekasi/notifications.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db7}/oxygen_bekasi/meta_db7.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ updatedAtMs: nowTs, lastId: '', lastAction: 'CLEAR_DB7' })
          }).catch(() => null)
        ]);
      }
      localCloudMeta.notificationsUpdatedAt = nowTs;
      saveLocalCloudMeta();
      await updateCloudMeta({ notificationsUpdatedAt: nowTs, lastAction: 'CLEAR_DB7' });
      if (typeof renderNotificationUI === 'function') renderNotificationUI();
    } else if (cleanKey === 'db8') {
      masterSkuRecords = [];
      if (typeof window !== 'undefined') window.masterSkuRecords = masterSkuRecords;
      localStorage.removeItem(MASTER_SKU_STORAGE_KEY);
      localStorage.removeItem('oxy_db8_meta_cache_v2');
      deleteAppCacheFromIDB('db8_master_sku_v2').catch(() => null);
      safeSetItem('oxy_db8_cleared_v154', '1');
      if (urls.db8) {
        await Promise.all([
          fetchNoCache(`${urls.db8}/oxygen_bekasi/master_sku.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db8}/oxygen_bekasi/master_sku_bundle.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db8}/oxygen_bekasi/meta_db8.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ updatedAtMs: nowTs, totalSkus: 0, lastAction: 'CLEAR_DB8' })
          }).catch(() => null)
        ]);
      }
      localCloudMeta.masterSkuUpdatedAt = nowTs;
      saveLocalCloudMeta();
      await updateCloudMeta({ masterSkuUpdatedAt: nowTs });
      if (typeof renderMasterSkuSection === 'function') renderMasterSkuSection();
    } else if (cleanKey === 'db9') {
      scheduleInboundRecords = [];
      if (typeof window !== 'undefined') window.scheduleInboundRecords = scheduleInboundRecords;
      localStorage.removeItem(SCHEDULE_INBOUND_STORAGE_KEY);
      if (urls.db9) {
        await Promise.all([
          fetchNoCache(`${urls.db9}/oxygen_bekasi/schedule_inbound.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db9}/oxygen_bekasi/meta_db9.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ updatedAtMs: nowTs, totalSchedules: 0, lastAction: 'CLEAR_DB9' })
          }).catch(() => null)
        ]);
      }
      await updateCloudMeta({ scheduleUpdatedAt: nowTs });
      if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
    } else if (cleanKey === 'db10') {
      for (const r of allRecords) {
        r.pdfSjDoData = '';
        r.pdfSjDoFileName = '';
        r.pdfSjDoFileSize = 0;
        r.waktuUploadPdfSj = '';
        r.adminPdfSjOfficer = '';
        r.hasPdfSjDo = false;
        if (r.unloadingStatus === 'Selesai Lengkap (QC + SJ/PO/DO)') {
          r.unloadingStatus = 'Finish Unloading QC';
        }
        r.updatedAtMs = nowTs;
      }
      await replaceLocalQueueStore(allRecords, true);
      if (urls.db10) {
        await fetchNoCache(`${urls.db10}/oxygen_bekasi/pdf_sj_do.json`, { method: 'DELETE' }).catch(() => null);
      }
      if (urls.db3 && allRecords.length > 0) {
        await pushQueuesToCloud(allRecords);
      }
      if (typeof window !== 'undefined' && typeof window.reconcileScheduleAndInboundRecords === 'function') {
        try { window.reconcileScheduleAndInboundRecords({ syncToCloud: true }); } catch (e) {}
      }
    } else if (cleanKey === 'db11') {
      for (const r of allRecords) {
        r.waktuFuSeller = '';
        r.petugasFuSeller = '';
        r.kolomFuSeller = '';
        r.catatanFuSeller = '';
        r.statusFuSeller = '';
        r.waktuDoneFeedback = '';
        r.petugasDoneFeedback = '';
        r.catatanDoneFeedback = '';
        r.fuSellerCase = null;
        r.updatedAtMs = nowTs;
      }
      await replaceLocalQueueStore(allRecords, true);
      if (urls.db11) {
        await Promise.all([
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_seller.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_tickets.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_messages.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_photos.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db11}/oxygen_bekasi/meta_db11.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fuSellerUpdatedAt: nowTs, lastAction: 'CLEAR_DB11', totalRecords: 0 })
          }).catch(() => null)
        ]);
      }
      if (urls.db3 && allRecords.length > 0) {
        await pushQueuesToCloud(allRecords);
      }
      await updateCloudMeta({ fuSellerUpdatedAt: nowTs, lastAction: 'CLEAR_DB11' });
      if (typeof renderMonitoringTable === 'function') renderMonitoringTable();
      if (typeof renderUnloadingSection === 'function') renderUnloadingSection();
      if (typeof renderFeedbackInboundSection === 'function') renderFeedbackInboundSection();
    } else if (cleanKey === 'db12') {
      createPoRecords = [];
      if (typeof window !== 'undefined') window.createPoRecords = createPoRecords;
      if (typeof CREATE_PO_STORAGE_KEY !== 'undefined') {
        localStorage.removeItem(CREATE_PO_STORAGE_KEY);
      }
      if (typeof updateCreatePoBadgeUI === 'function') updateCreatePoBadgeUI();
      if (urls.db12) {
        await Promise.all([
          fetchNoCache(`${urls.db12}/oxygen_bekasi/po_templates.json`, { method: 'DELETE' }).catch(() => null),
          fetchNoCache(`${urls.db12}/oxygen_bekasi/meta_db12.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ createPoUpdatedAt: nowTs, totalPoTemplates: 0, lastAction: 'CLEAR_DB12' })
          }).catch(() => null)
        ]);
      }
      await updateCloudMeta({ createPoUpdatedAt: nowTs, lastAction: 'CLEAR_DB12' });
      if (typeof renderCreatePoSection === 'function') renderCreatePoSection();
      if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
    }

    if (typeof pushSystemNotification === 'function' && cleanKey !== 'db7') {
      pushSystemNotification({
        type: 'RESET_DATABASE',
        title: `Reset Data ${info.code}`,
        message: `Database ${info.name} telah direset/dikosongkan.`,
        icon: 'fa-database',
        badgeClass: 'bg-rose-100 text-rose-800'
      });
    }

    const statusEl = getEl('multiDbHealthText');
    if (statusEl) {
      statusEl.textContent = `${info.code} Berhasil Direset`;
      statusEl.className = 'text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800';
    }

    if (typeof showInteractiveActionNotification === 'function') {
      showInteractiveActionNotification({
        title: `Reset Data ${info.code} Berhasil!`,
        subtitle: info.desc,
        badgeText: `${info.code} RESET COMPLETED`,
        theme: 'rose',
        icon: 'fa-database',
        details: [
          { label: 'Target Database', value: info.name },
          { label: 'Status Cloud & Lokal', value: 'Dikosongkan / Direset Permanen' }
        ],
        autoCloseMs: 4200
      });
    }
  } catch (err) {
    console.warn(`Gagal mereset ${info.code}:`, err);
    if (typeof showCustomToast === 'function') {
      showCustomToast(`Gagal mereset ${info.code}. Periksa koneksi internet.`, false);
    }
  }
}

// ============================================================================
// TOMBOL HAPUS DATA DB (RESET ALL DATA DB 1 HINGGA DB 6 - v1.5.1)
// ============================================================================
async function clearAllQueueData() {
  if (typeof isArchiveViewMode !== 'undefined' && isArchiveViewMode) {
    alert('Aplikasi sedang dalam Mode Arsip (Hanya Lihat). Keluar dari Mode Arsip terlebih dahulu.');
    return;
  }
  const confirmed = await showCustomConfirm({
    title: 'Hapus Data DB (Reset All DB 1 s/d DB 6)',
    message: 'Yakin ingin menghapus seluruh data yang ada di DB 1 hingga DB 6 (Antrian Gate, Users/Roles selain Superuser, Proses Bongkar, Foto Gate, Foto Bongkar/SJ, serta Rekap Data BA Inbound)?',
    confirmText: 'Ya, Hapus Data DB (DB 1 - DB 6)',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  selectedPendingVehicleId = '';
  selectedActiveCardId = '';
  selectedUnloadingRecordId = '';
  isUnloadingFormOpen = false;
  if (selectedDeleteRecordIds) selectedDeleteRecordIds.clear();
  localStorage.removeItem(DELETED_IDS_STORAGE_KEY);
  if (typeof setSavedDailyMaxSeqForDate === 'function') {
    setSavedDailyMaxSeqForDate(getTodayDateStr(), 0);
  }

  // 1. Kosongkan antrian lokal (DB 1, DB 3, DB 4, DB 5)
  await replaceLocalQueueStore([], true);

  // 2. Pertahankan seluruh akun staf operasional (DB 2) — kebal dari reset database
  const currentUsers = (typeof getUsersList === 'function') ? getUsersList() : [];
  const protectFn = typeof mergeAndProtectUsers === 'function' ? mergeAndProtectUsers : (typeof ensureOnlySuperuserSeedAndCleanUsers === 'function' ? ensureOnlySuperuserSeedAndCleanUsers : null);
  const preservedUsers = protectFn ? protectFn([], currentUsers) : currentUsers;
  safeSetItem(USERS_STORAGE_KEY, JSON.stringify(preservedUsers));

  const defaultRoles = JSON.parse(JSON.stringify(INITIAL_ROLES));
  safeSetItem(ROLES_STORAGE_KEY, JSON.stringify(defaultRoles));

  // 3. Kosongkan Rekap Data BA Inbound lokal (DB 6)
  baInboundDocuments = [];
  baInboundLegacyRecords = [];
  baInboundRecords = [];
  try { localStorage.removeItem(BA_INBOUND_STORAGE_KEY); } catch (e) {}
  deleteAppCacheFromIDB(BA_INBOUND_STORAGE_KEY).catch(() => null);
  safeSetItem('oxy_db6_cleared_v150', '1');
  if (typeof renderBaInboundSection === 'function') renderBaInboundSection();

  const urls = getMultiDbUrls();
  const nowTs = Date.now();

  try {
    await Promise.all([
      // DB 1
      fetchNoCache(`${urls.db1}/oxygen_bekasi/queues_gate.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${urls.db1}/oxygen_bekasi/queues.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${urls.db1}/oxygen_bekasi/daily_queue_sequence.json`, { method: 'DELETE' }).catch(() => null),
      // DB 2: HANYA reset roles.json, users.json DILINDUNGI & TIDAK DI-DELETE
      fetchNoCache(`${urls.db2}/oxygen_bekasi/roles.json`, { method: 'DELETE' }).catch(() => null),
      // DB 3
      fetchNoCache(`${urls.db3}/oxygen_bekasi/queues_unloading.json`, { method: 'DELETE' }).catch(() => null),
      // DB 4
      fetchNoCache(`${urls.db4}/oxygen_bekasi/photos_gate.json`, { method: 'DELETE' }).catch(() => null),
      // DB 5
      fetchNoCache(`${urls.db5}/oxygen_bekasi/photos_unloading.json`, { method: 'DELETE' }).catch(() => null),
      // DB 6
      fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_documents.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_photos.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_inbound.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${urls.db6}/oxygen_bekasi/meta_db6.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ detailsUpdatedAt: nowTs, baUpdatedAt: nowTs, hasLegacy: false, lastAction: 'CLEAR_ALL', lastId: '' })
      }).catch(() => null),
      // DB 7
      fetchNoCache(`${urls.db7}/oxygen_bekasi/notifications.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${urls.db7}/oxygen_bekasi/meta_db7.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updatedAtMs: nowTs, lastId: '', lastAction: 'CLEAR_ALL' })
      }).catch(() => null),
      // DB 10
      fetchNoCache(`${urls.db10}/oxygen_bekasi/pdf_sj_do.json`, { method: 'DELETE' }).catch(() => null),
      // DB 11
      fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_seller.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${urls.db11}/oxygen_bekasi/fu_photos.json`, { method: 'DELETE' }).catch(() => null),
      fetchNoCache(`${urls.db11}/oxygen_bekasi/meta_db11.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fuSellerUpdatedAt: nowTs, lastAction: 'CLEAR_ALL', totalRecords: 0 })
      }).catch(() => null)
    ]);

    // Push ulang akun staf yang dilindungi & default roles ke DB 2
    await Promise.all([
      pushUsersToCloud(preservedUsers),
      pushRolesToCloud(defaultRoles),
      updateCloudMeta({
        gateUpdatedAt: nowTs,
        unloadingUpdatedAt: nowTs,
        queuesUpdatedAt: nowTs,
        rolesUpdatedAt: nowTs,
        usersUpdatedAt: nowTs,
        lastRecordId: '',
        lastAction: 'CLEAR_ALL',
        maxDailySeqDate: getTodayDateStr(),
        maxDailySeqVal: 0
      })
    ]);

    if (typeof pushSystemNotification === 'function') {
      pushSystemNotification({
        type: 'RESET_ALL_DATABASE',
        title: 'Reset Seluruh Database (DB 1 - DB 7)',
        message: 'Seluruh database operasional (DB 1 - DB 7) berhasil dikosongkan ke setelan awal.',
        icon: 'fa-trash-can',
        badgeClass: 'bg-rose-100 text-rose-800'
      });
    }
  } catch (e) {
    console.warn('Gagal menghapus seluruh data DB 1 - DB 7 di cloud:', e);
  }

  closeDbModal();

  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      title: 'Seluruh Data DB 1 s/d DB 7 Berhasil Dikosongkan!',
      subtitle: 'Semua data Antrian Gate (DB 1), Users/Roles Tambahan (DB 2), Progres Bongkar (DB 3), Foto Gate (DB 4), Foto Bongkar/SJ (DB 5), Rekap BA Inbound (DB 6), dan Log Notifikasi (DB 7) telah dihapus secara permanen.',
      badgeText: 'ALL 7 DATABASES CLEARED',
      theme: 'rose',
      icon: 'fa-trash-can',
      details: [
        { label: 'Cakupan Penghapusan', value: 'DB 1, DB 2, DB 3, DB 4, DB 5, DB 6 & DB 7' },
        { label: 'Sequence Antrian Berikutnya', value: `#${getNextDailyQueueNumber()}` }
      ],
      autoCloseMs: 4500
    });
  }
}

// ============================================================================
// CLEAR CACHE APLIKASI (TERSEDIA UNTUK SEMUA ROLE DI SIDEBAR - v1.5.1)
// ============================================================================
async function clearApplicationCache() {
  const confirmed = await showCustomConfirm({
    title: 'Clear Cache Aplikasi',
    message: 'Bersihkan memori cache browser lokal dan muat ulang data terbaru dari Cloud Database? (Sesi login Anda tetap aktif dan tidak akan keluar).',
    confirmText: 'Ya, Bersihkan Cache',
    cancelText: 'Batal',
    isDanger: false
  });
  if (!confirmed) return;

  try {
    // Pertahankan sesi login & override superuser
    const activeSessionRaw = localStorage.getItem(SESSION_STORAGE_KEY);
    const superOverrideRaw = localStorage.getItem(SUPERUSER_OVERRIDE_STORAGE_KEY);

    localStorage.removeItem('oxy_fallback_queues');
    localStorage.removeItem(CLOUD_META_STORAGE_KEY);
    localStorage.removeItem(DELETED_IDS_STORAGE_KEY);
    localStorage.removeItem(BA_INBOUND_STORAGE_KEY);
    localStorage.removeItem(MASTER_SKU_STORAGE_KEY);
    localStorage.removeItem(SCHEDULE_INBOUND_STORAGE_KEY);
    if (typeof FU_SELLER_STORAGE_KEY !== 'undefined') {
      localStorage.removeItem(FU_SELLER_STORAGE_KEY);
    }
    if (typeof CREATE_PO_STORAGE_KEY !== 'undefined') {
      localStorage.removeItem(CREATE_PO_STORAGE_KEY);
    }
    if (typeof NOTIFICATIONS_STORAGE_KEY !== 'undefined') {
      localStorage.removeItem(NOTIFICATIONS_STORAGE_KEY);
    }

    if (activeSessionRaw) safeSetItem(SESSION_STORAGE_KEY, activeSessionRaw);
    if (superOverrideRaw) safeSetItem(SUPERUSER_OVERRIDE_STORAGE_KEY, superOverrideRaw);

    if (dbInstance) {
      await new Promise((resolve) => {
        const stores = [STORE_QUEUES];
        if (hasIdbAppCacheStore()) stores.push(STORE_APP_CACHE);
        const tx = dbInstance.transaction(stores, 'readwrite');
        tx.objectStore(STORE_QUEUES).clear();
        if (hasIdbAppCacheStore()) tx.objectStore(STORE_APP_CACHE).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    }

    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }

    await pullFromCloudSilent(true, true);
    if (typeof loadBaInboundFromDB6 === 'function') {
      await loadBaInboundFromDB6(true);
    }
    if (typeof loadNotificationsFromDB7 === 'function') {
      await loadNotificationsFromDB7(true);
    }
    if (typeof loadMasterSkuFromDB8 === 'function') {
      await loadMasterSkuFromDB8(true);
    }
    if (typeof loadScheduleInboundFromDB9 === 'function') {
      await loadScheduleInboundFromDB9(true);
    }
    if (typeof loadFuSellerFromDB11 === 'function') {
      await loadFuSellerFromDB11(true);
    }
    if (typeof loadCreatePoFromDB12 === 'function') {
      await loadCreatePoFromDB12(true);
    }

    if (typeof closeSidebarExplicit === 'function') closeSidebarExplicit();

    if (typeof showInteractiveActionNotification === 'function') {
      showInteractiveActionNotification({
        title: 'Cache Aplikasi Berhasil Dibersihkan!',
        subtitle: 'Memori cache lokal telah disegarkan dan data terbaru dari Cloud Database berhasil dimuat ulang tanpa memutus sesi login Anda.',
        badgeText: 'CACHE CLEARED',
        theme: 'emerald',
        icon: 'fa-broom',
        details: [
          { label: 'Status Sesi Login', value: 'Tetap Aktif (' + (currentUser ? currentUser.username : '-') + ')' },
          { label: 'Data Cloud Dimuat', value: `${allRecords.length} Antrian & ${baInboundRecords.length} BA` }
        ],
        autoCloseMs: 4000
      });
    }
  } catch (err) {
    console.warn('Gagal membersihkan cache:', err);
    showCustomToast('Cache lokal berhasil disegarkan!', true);
  }
}

// ============================================================================
// MODUL DATABASE 6 (DB 6): REKAP DATA BA INBOUND — SPLIT TEKS VS FOTO + ETAG + E2EE
// Node Ringan : /oxygen_bekasi/ba_documents/{baId}.json (tanpa base64 foto)
// Node Media  : /oxygen_bekasi/ba_photos/{baId}.json (lazy-loaded + cache IndexedDB)
// Meta Gate   : /oxygen_bekasi/meta_db6.json + DB 1 meta.baUpdatedAt
// ============================================================================
const DB6_META_STORAGE_KEY = 'oxy_db6_meta_cache_v2';
let _db6LoadInFlightPromise = null;

function readDb6LocalMeta() {
  try {
    return JSON.parse(localStorage.getItem(DB6_META_STORAGE_KEY) || '{}') || { baUpdatedAt: 0, hasLegacy: null };
  } catch (_e) {
    return { baUpdatedAt: 0, hasLegacy: null };
  }
}

function saveDb6LocalMeta(meta) {
  try {
    safeSetItem(DB6_META_STORAGE_KEY, JSON.stringify({
      baUpdatedAt: Number(meta && meta.baUpdatedAt) || 0,
      hasLegacy: meta && meta.hasLegacy !== undefined ? meta.hasLegacy : null,
      lastCheckedAtMs: Number(meta && meta.lastCheckedAtMs) || Date.now()
    }));
  } catch (_e) {}
}

function getBaLineStableKey(line, idx) {
  if (line && line.lineKey) return String(line.lineKey);
  const sjPart = String((line && line.noSj) || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24);
  const skuPart = String((line && line.sku) || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24);
  return `line_${idx}_${sjPart || 'sj'}_${skuPart || 'sku'}`;
}

function extractBaDocPhotoMap(doc) {
  const photoMap = {};
  if (!doc || !Array.isArray(doc.lines)) return photoMap;
  doc.lines.forEach((line, idx) => {
    if (!line || typeof line !== 'object') return;
    const key = getBaLineStableKey(line, idx);
    const pics = [];
    if (Array.isArray(line.fotoBarang)) {
      pics.push(...line.fotoBarang.filter(p => typeof p === 'string' && p.startsWith('data:image')));
    } else if (typeof line.fotoBarang === 'string' && line.fotoBarang.startsWith('data:image')) {
      pics.push(line.fotoBarang);
    }
    if (Array.isArray(line.fotoBarangExtra)) {
      pics.push(...line.fotoBarangExtra.filter(p => typeof p === 'string' && p.startsWith('data:image')));
    }
    if (pics.length > 0) {
      photoMap[key] = pics;
    }
  });
  return photoMap;
}

function extractBaDocTextPayload(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  const lines = (Array.isArray(doc.lines) ? doc.lines : []).map((line, idx) => {
    if (!line || typeof line !== 'object') return line;
    const key = getBaLineStableKey(line, idx);
    const pics = [];
    if (Array.isArray(line.fotoBarang)) {
      pics.push(...line.fotoBarang.filter(p => typeof p === 'string' && p.startsWith('data:image')));
    } else if (typeof line.fotoBarang === 'string' && line.fotoBarang.startsWith('data:image')) {
      pics.push(line.fotoBarang);
    }
    if (Array.isArray(line.fotoBarangExtra)) {
      pics.push(...line.fotoBarangExtra.filter(p => typeof p === 'string' && p.startsWith('data:image')));
    }
    const copy = { ...line };
    delete copy.fotoBarang;
    delete copy.fotoBarangExtra;
    copy.lineKey = key;
    copy.fotoCount = pics.length > 0 ? pics.length : (Number(line.fotoCount) || 0);
    copy.hasFoto = Boolean(copy.fotoCount > 0 || line.hasFoto);
    copy.photoKeys = pics.length > 0 ? [key] : (Array.isArray(line.photoKeys) ? line.photoKeys : (copy.hasFoto ? [key] : []));
    return copy;
  });
  return {
    ...doc,
    schemaVersion: 3,
    lines
  };
}

function stripBaPhotosForLocalCache(docs, legacy) {
  const safeDocs = (Array.isArray(docs) ? docs : []).map(doc => extractBaDocTextPayload(doc));
  const safeLegacy = (Array.isArray(legacy) ? legacy : []).map(item => {
    if (!item || typeof item !== 'object') return item;
    const copy = { ...item };
    delete copy.fotoBarang;
    delete copy.fotoBarangExtra;
    delete copy.foto;
    return copy;
  });
  return { documents: safeDocs, legacy: safeLegacy };
}

async function readBaInboundCache() {
  const idbCached = await readAppCacheFromIDB(BA_INBOUND_STORAGE_KEY);
  if (idbCached) return idbCached;
  try {
    return JSON.parse(localStorage.getItem(BA_INBOUND_STORAGE_KEY) || 'null');
  } catch (e) {
    return null;
  }
}

async function persistBaInboundCache(docs, legacy) {
  const slimPayload = stripBaPhotosForLocalCache(docs, legacy);
  const savedToIdb = await writeAppCacheToIDB(BA_INBOUND_STORAGE_KEY, slimPayload);
  if (savedToIdb) {
    try { localStorage.removeItem(BA_INBOUND_STORAGE_KEY); } catch (e) {}
    return true;
  }
  const slimJson = JSON.stringify(slimPayload);
  if (slimJson.length <= 1500000) {
    return safeSetItem(BA_INBOUND_STORAGE_KEY, slimJson);
  }
  try { localStorage.removeItem(BA_INBOUND_STORAGE_KEY); } catch (e) {}
  return false;
}

async function ensureBaDocPhotosLoaded(baId) {
  if (!baId) return null;
  const list = Array.isArray(baInboundDocuments) ? baInboundDocuments : [];
  const doc = list.find(d => d && String(d.id) === String(baId));
  if (!doc) return null;
  if (typeof isArchiveViewMode !== 'undefined' && isArchiveViewMode) return doc;

  const lines = Array.isArray(doc.lines) ? doc.lines : [];
  const needsLoad = lines.some((l, idx) => {
    const key = getBaLineStableKey(l, idx);
    const expectsPhoto = Boolean(l && (l.hasFoto || (Number(l.fotoCount) || 0) > 0 || (Array.isArray(l.photoKeys) && l.photoKeys.length > 0)));
    const loadedPics = Array.isArray(l && l.fotoBarang) ? l.fotoBarang.filter(p => typeof p === 'string' && p.startsWith('data:image')) : [];
    return expectsPhoto && loadedPics.length === 0 && Boolean(key);
  });
  if (!needsLoad) return doc;

  // 1. Cek IndexedDB cache foto BA spesifik dokumen terlebih dahulu (0 byte jaringan!)
  const idbPhotoKey = `oxy_ba_photos_${doc.id}`;
  let photoMap = await readAppCacheFromIDB(idbPhotoKey).catch(() => null);

  // 2. Jika belum ada di IDB, lazy-fetch dari /ba_photos/{baId}.json (terenkripsi E2EE)
  if (!photoMap || typeof photoMap !== 'object' || Object.keys(photoMap).length === 0) {
    const db6Url = getMultiDbUrls().db6;
    if (db6Url) {
      try {
        const resFetch = await fetchFirebaseJson(`${db6Url}/oxygen_bekasi/ba_photos/${encodeURIComponent(doc.id)}.json`, {
          dbKey: 'db6',
          timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
        });
        if (resFetch && resFetch.ok && resFetch.data && typeof resFetch.data === 'object') {
          photoMap = resFetch.data;
          await writeAppCacheToIDB(idbPhotoKey, photoMap).catch(() => {});
        }
      } catch (e) {
        console.warn('Gagal lazy-load foto BA dari DB 6:', e);
      }
    }
  }

  if (photoMap && typeof photoMap === 'object') {
    lines.forEach((l, idx) => {
      if (!l) return;
      const key = getBaLineStableKey(l, idx);
      const pics = photoMap[key];
      if (Array.isArray(pics) && pics.length > 0) {
        l.lineKey = key;
        l.fotoBarang = pics;
        l.hasFoto = true;
        l.fotoCount = pics.length;
      }
    });
  }
  return doc;
}

async function loadBaInboundFromDB6(forceRemote = false, options = {}) {
  if (_db6LoadInFlightPromise && !forceRemote) {
    return _db6LoadInFlightPromise;
  }
  const runPromise = (async () => {
    const db6Url = getMultiDbUrls().db6;
    const localMeta = readDb6LocalMeta();
    let hasCachedDocs = Array.isArray(baInboundDocuments) && baInboundDocuments.length > 0;

    if (!forceRemote || !hasCachedDocs) {
      try {
        const cached = await readBaInboundCache();
        if (Array.isArray(cached) && cached.length > 0) {
          baInboundLegacyRecords = cached;
        } else if (cached && typeof cached === 'object') {
          const normCached = normalizeBaDocumentList(cached.documents);
          if (normCached.length > 0) {
            baInboundDocuments = normCached;
            hasCachedDocs = true;
          }
          baInboundLegacyRecords = Array.isArray(cached.legacy) ? cached.legacy : [];
        }
        baInboundRecords = baInboundDocuments;
        if (typeof renderBaInboundSection === 'function') renderBaInboundSection();
      } catch (e) {}
    }

    if (!db6Url) return baInboundDocuments;

    const hintUpdatedAt = Number(options && options.remoteUpdatedAt) || 0;
    if (!forceRemote && hasCachedDocs && hintUpdatedAt > 0 && hintUpdatedAt <= (localMeta.baUpdatedAt || 0)) {
      return baInboundDocuments;
    }

    // Cek meta_db6.json ringan (< 200 byte + ETag 304) sebelum menarik ba_documents.json
    let remoteMetaTs = hintUpdatedAt;
    let remoteHasLegacy = localMeta.hasLegacy;
    if (!forceRemote) {
      try {
        const metaFetch = await fetchFirebaseJson(`${db6Url}/oxygen_bekasi/meta_db6.json`, {
          dbKey: 'db6',
          etagKey: 'meta_db6',
          decrypt: false
        });
        if (metaFetch && metaFetch.notModified && hasCachedDocs) {
          return baInboundDocuments;
        }
        if (metaFetch && metaFetch.ok && metaFetch.data && typeof metaFetch.data === 'object') {
          remoteMetaTs = Math.max(remoteMetaTs, Number(metaFetch.data.baUpdatedAt || metaFetch.data.detailsUpdatedAt) || 0);
          if (typeof metaFetch.data.hasLegacy === 'boolean') {
            remoteHasLegacy = metaFetch.data.hasLegacy;
          }
          if (hasCachedDocs && remoteMetaTs > 0 && remoteMetaTs <= (localMeta.baUpdatedAt || 0)) {
            saveDb6LocalMeta({ baUpdatedAt: localMeta.baUpdatedAt, hasLegacy: remoteHasLegacy, lastCheckedAtMs: Date.now() });
            return baInboundDocuments;
          }
        }
      } catch (_mErr) {}
    }

    try {
      const docsFetch = await fetchFirebaseJson(`${db6Url}/oxygen_bekasi/ba_documents.json`, {
        dbKey: 'db6',
        etagKey: 'ba_documents_db6',
        decryptMode: 'collection',
        skipUndecryptable: true,
        force: forceRemote
      });

      if (docsFetch && docsFetch.notModified && hasCachedDocs) {
        saveDb6LocalMeta({ baUpdatedAt: Math.max(localMeta.baUpdatedAt || 0, remoteMetaTs), hasLegacy: remoteHasLegacy, lastCheckedAtMs: Date.now() });
        return baInboundDocuments;
      }

      const rawDocs = (docsFetch && docsFetch.ok) ? docsFetch.data : null;
      const toList = (raw) => {
        if (!raw || typeof raw !== 'object') return [];
        return Array.isArray(raw) ? raw.filter(Boolean) : Object.entries(raw).filter(([, v]) => v).map(([id, v]) => ({ ...v, id: v.id || id }));
      };

      if (rawDocs !== null) {
        const prevMap = new Map((baInboundDocuments || []).map(d => [String(d.id), d]));
        const nextDocs = normalizeBaDocumentList(toList(rawDocs));
        // Simpan cache foto di IDB bila dokumen belum dimigrasi split foto (inline fotoBarang),
        // lalu bersihkan foto inline dari state RAM tabel list agar tetap ringan!
        for (let i = 0; i < nextDocs.length; i++) {
          const doc = nextDocs[i];
          const inlinePhotos = extractBaDocPhotoMap(doc);
          if (Object.keys(inlinePhotos).length > 0) {
            await writeAppCacheToIDB(`oxy_ba_photos_${doc.id}`, inlinePhotos).catch(() => {});
          } else {
            // Pertahankan foto yang sudah ter-lazy-load di RAM sesi ini jika updatedAtMs sama
            const prev = prevMap.get(String(doc.id));
            if (prev && Number(prev.updatedAtMs) === Number(doc.updatedAtMs) && Array.isArray(prev.lines)) {
              doc.lines.forEach((l, lIdx) => {
                const prevL = prev.lines[lIdx];
                if (prevL && Array.isArray(prevL.fotoBarang) && prevL.fotoBarang.length > 0) {
                  l.fotoBarang = prevL.fotoBarang;
                }
              });
            }
          }
        }
        baInboundDocuments = nextDocs;
      }

      // Hanya cek legacy /ba_inbound.json jika belum pernah dipastikan kosong atau hasLegacy === true
      const legacyConfirmedEmpty = (remoteHasLegacy === false) || (localStorage.getItem('oxy_db6_legacy_empty_v2') === '1');
      if (!legacyConfirmedEmpty || forceRemote) {
        const oldFetch = await fetchFirebaseJson(`${db6Url}/oxygen_bekasi/ba_inbound.json`, {
          dbKey: 'db6',
          etagKey: 'ba_inbound_legacy_db6',
          decryptMode: 'collection',
          skipUndecryptable: true,
          force: forceRemote
        }).catch(() => null);
        if (oldFetch && oldFetch.ok && !oldFetch.notModified) {
          const legList = toList(oldFetch.data);
          baInboundLegacyRecords = legList;
          remoteHasLegacy = legList.length > 0;
          if (!remoteHasLegacy) {
            safeSetItem('oxy_db6_legacy_empty_v2', '1');
          } else {
            try { localStorage.removeItem('oxy_db6_legacy_empty_v2'); } catch (_e) {}
          }
        }
      }

      baInboundDocuments.sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
      baInboundRecords = baInboundDocuments;
      await persistBaInboundCache(baInboundDocuments, baInboundLegacyRecords);

      const resolvedTs = Math.max(remoteMetaTs, Number(baInboundDocuments[0] && baInboundDocuments[0].updatedAtMs) || Date.now());
      saveDb6LocalMeta({ baUpdatedAt: resolvedTs, hasLegacy: remoteHasLegacy, lastCheckedAtMs: Date.now() });
      localCloudMeta.baUpdatedAt = Math.max(Number(localCloudMeta.baUpdatedAt) || 0, resolvedTs);
      saveLocalCloudMeta();

      if (typeof renderBaInboundSection === 'function') renderBaInboundSection();
    } catch (err) {
      console.warn('Gagal memuat data BA Inbound dari DB 6:', err);
    }
    return baInboundDocuments;
  })();

  if (!forceRemote) _db6LoadInFlightPromise = runPromise;
  try {
    return await runPromise;
  } finally {
    if (!forceRemote) _db6LoadInFlightPromise = null;
  }
}

function normalizeBaDocumentList(docs) {
  return (Array.isArray(docs) ? docs : []).filter(Boolean).map(doc => {
    const clean = { ...doc };
    delete clean.statusVerifikasi;
    delete clean.verifiedBy;
    delete clean.verifiedAt;
    return {
      ...clean,
      armada: Array.isArray(doc.armada) ? doc.armada : [],
      lines: (Array.isArray(doc.lines) ? doc.lines : []).map((line, idx) => {
        const pics = [];
        if (Array.isArray(line.fotoBarang)) pics.push(...line.fotoBarang.filter(p => typeof p === 'string' && p.startsWith('data:image')));
        else if (typeof line.fotoBarang === 'string' && line.fotoBarang.startsWith('data:image')) pics.push(line.fotoBarang);
        if (Array.isArray(line.fotoBarangExtra)) pics.push(...line.fotoBarangExtra.filter(p => typeof p === 'string' && p.startsWith('data:image')));
        const key = getBaLineStableKey(line, idx);
        const fotoCount = pics.length > 0 ? pics.length : (Number(line.fotoCount) || 0);
        const hasFoto = Boolean(fotoCount > 0 || line.hasFoto);
        return {
          ...line,
          lineKey: key,
          hasFoto,
          fotoCount,
          photoKeys: Array.isArray(line.photoKeys) ? line.photoKeys : (hasFoto ? [key] : []),
          kategoriTolakan: typeof normalizeBaKategori === 'function' ? normalizeBaKategori(line.kategoriTolakan) : line.kategoriTolakan,
          fotoBarang: pics
        };
      }),
      picInbound: dedupeNameList(doc.picInbound || [])
    };
  });
}

async function saveBaInboundRecordToDB6(baRecord) {
  if (!baRecord) throw new Error('Data BA kosong.');
  const doc = { ...baRecord, id: String(baRecord.id || `BA-${Date.now()}`), schemaVersion: 3 };
  doc.namaSupplier = String(doc.namaSupplier || '').trim().toUpperCase();
  doc.tanggal = String(doc.tanggal || '').trim();
  doc.armada = Array.isArray(doc.armada) ? doc.armada : [];
  doc.picInbound = dedupeNameList(doc.picInbound || []);
  doc.lines = Array.isArray(doc.lines) ? doc.lines : [];
  const nowTs = Date.now();
  doc.updatedAtMs = nowTs;
  doc.updatedBy = currentUser ? currentUser.fullName : '';
  delete doc.statusVerifikasi;
  delete doc.verifiedBy;
  delete doc.verifiedAt;
  if (!doc.namaSupplier || !doc.tanggal || !doc.lines.length) throw new Error('Nama Supplier, tanggal inbound, dan minimal satu SKU wajib diisi.');
  for (let i = 0; i < doc.lines.length; i++) {
    const line = doc.lines[i];
    if (!line.noSj || !line.sku || !line.namaBarang) throw new Error('Nomor SJ, Kode Barang, dan Deskripsi wajib diisi untuk setiap baris SKU.');
    line.lineKey = getBaLineStableKey(line, i);
    const kategori = typeof normalizeBaKategori === 'function' ? normalizeBaKategori(line.kategoriTolakan) : String(line.kategoriTolakan || '').trim();
    const fotoAda = (Array.isArray(line.fotoBarang) && line.fotoBarang.filter(Boolean).length > 0) || Boolean(line.hasFoto || (Number(line.fotoCount) || 0) > 0);
    if (['Barang Damage','Near Expired Date <18 Bulan','Expired'].includes(kategori) && !fotoAda) throw new Error(`Foto wajib untuk kategori ${kategori} (${line.sku}).`);
  }
  const urls = getMultiDbUrls();
  if (!urls.db6) throw new Error('DB6 tidak terkonfigurasi.');
  if (!Array.isArray(baInboundDocuments)) baInboundDocuments = [];
  const isNew = !baInboundDocuments.some(x => String(x.id) === doc.id);
  if (isNew && baInboundDocuments.some(x => String(x.namaSupplier || '').toUpperCase() === doc.namaSupplier && x.tanggal === doc.tanggal)) throw new Error('Dokumen BA untuk supplier dan tanggal tersebut sudah ada.');
  if (isNew) { doc.createdAtMs = doc.updatedAtMs; doc.createdBy = currentUser ? currentUser.fullName : ''; }

  const lightDoc = extractBaDocTextPayload(doc);
  const photoMap = extractBaDocPhotoMap(doc);
  const encId = encodeURIComponent(doc.id);

  // Split: simpan metadata ringan ke ba_documents & foto terpisah ke ba_photos (keduanya terenkripsi E2EE)
  const wireDoc = await prepareEncryptedWireObject(lightDoc, {
    updatedAtMs: nowTs,
    indexFields: { tanggal: doc.tanggal, updatedAtMs: nowTs }
  });
  const writeTasks = [
    fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_documents/${encId}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(wireDoc)
    })
  ];

  if (Object.keys(photoMap).length > 0) {
    const wirePhotos = await prepareEncryptedWireObject(photoMap, { updatedAtMs: nowTs });
    writeTasks.push(
      fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_photos/${encId}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wirePhotos),
        timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
      })
    );
    await writeAppCacheToIDB(`oxy_ba_photos_${doc.id}`, photoMap).catch(() => {});
  }

  const results = await Promise.all(writeTasks);
  if (!results[0] || !results[0].ok) throw new Error('DB6 menolak penyimpanan BA.');

  const idx = baInboundDocuments.findIndex(x => String(x.id) === doc.id);
  if (idx < 0) baInboundDocuments.unshift(doc); else baInboundDocuments[idx] = doc;
  baInboundRecords = baInboundDocuments;
  await persistBaInboundCache(baInboundDocuments, baInboundLegacyRecords);

  saveDb6LocalMeta({ baUpdatedAt: nowTs, hasLegacy: baInboundLegacyRecords.length > 0, lastCheckedAtMs: nowTs });
  localCloudMeta.baUpdatedAt = Math.max(Number(localCloudMeta.baUpdatedAt) || 0, nowTs);
  saveLocalCloudMeta();

  fetchNoCache(`${urls.db6}/oxygen_bekasi/meta_db6.json`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ detailsUpdatedAt: nowTs, baUpdatedAt: nowTs, hasLegacy: baInboundLegacyRecords.length > 0, lastAction: 'UPSERT_BA_DOCUMENT', lastId: doc.id })
  }).catch(() => null);
  updateCloudMeta({ baUpdatedAt: nowTs, lastAction: 'BA_UPDATE' }).catch(() => null);

  if (typeof renderBaInboundSection === 'function') renderBaInboundSection();
  return doc;
}

async function deleteBaInboundRecordFromDB6(baId) {
  const urls = getMultiDbUrls();
  const encId = encodeURIComponent(baId);
  const nowTs = Date.now();
  const [res] = await Promise.all([
    fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_documents/${encId}.json`, { method: 'DELETE' }),
    fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_photos/${encId}.json`, { method: 'DELETE' }).catch(() => null)
  ]);
  if (!res || !res.ok) throw new Error('Gagal menghapus dokumen BA.');
  if (!Array.isArray(baInboundDocuments)) baInboundDocuments = [];
  baInboundDocuments = baInboundDocuments.filter(x => String(x.id) !== String(baId));
  baInboundRecords = baInboundDocuments;
  deleteAppCacheFromIDB(`oxy_ba_photos_${baId}`).catch(() => null);
  await persistBaInboundCache(baInboundDocuments, baInboundLegacyRecords);

  saveDb6LocalMeta({ baUpdatedAt: nowTs, hasLegacy: baInboundLegacyRecords.length > 0, lastCheckedAtMs: nowTs });
  localCloudMeta.baUpdatedAt = Math.max(Number(localCloudMeta.baUpdatedAt) || 0, nowTs);
  saveLocalCloudMeta();

  fetchNoCache(`${urls.db6}/oxygen_bekasi/meta_db6.json`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ detailsUpdatedAt: nowTs, baUpdatedAt: nowTs, lastAction: 'DELETE_BA_DOCUMENT', lastId: String(baId) })
  }).catch(() => null);
  updateCloudMeta({ baUpdatedAt: nowTs, lastAction: 'BA_DELETE' }).catch(() => null);

  if (typeof renderBaInboundSection === 'function') renderBaInboundSection();
  return true;
}

async function saveBaInboundDocumentToDB6(doc) { return saveBaInboundRecordToDB6(doc); }
async function loadLegacyBaInboundRecordsFromDB6() { return baInboundLegacyRecords; }

// ============================================================================
// ONE-CLICK SECURITY & BANDWIDTH MIGRATION UTILITY (SUPERUSER ONLY)
// Mengenkripsi record plaintext DB 1-12, memecah foto BA DB 6 -> ba_photos,
// memangkas log DB 7 -> maks 120 terbaru, & memigrasikan DB 2 ke hash PBKDF2 + E2EE.
// ============================================================================
async function runSuperuserSecurityMigration() {
  if (!currentUser || String(currentUser.role || '').toLowerCase() !== 'superuser') {
    alert('Hanya Superuser yang diizinkan menjalankan migrasi keamanan & enkripsi klaster!');
    return null;
  }
  const hasCrypto = (typeof OxyCrypto !== 'undefined' && OxyCrypto && OxyCrypto.hasSubtleCrypto());
  if (!hasCrypto) {
    alert('Web Crypto API tidak tersedia di browser ini.');
    return null;
  }

  const okConfirm = typeof showCustomConfirm === 'function'
    ? await showCustomConfirm({
        title: 'Migrasi Enkripsi E2EE & Optimasi DB 1–12',
        message: 'Utilitas ini akan:\n1. Memastikan WDK AES-256-GCM aktif & mengunci password/PII DB 2.\n2. Mengenkripsi ulang record plaintext lama pada DB 1 s/d DB 12.\n3. Memecah foto inline BA DB 6 ke node ba_photos terpisah.\n4. Memangkas riwayat DB 7 agar hanya menyimpan maksimal 120 log terbaru.\n\nLanjutkan sekarang?',
        confirmText: 'Jalankan Migrasi Aman',
        cancelText: 'Batal'
      })
    : true;
  if (!okConfirm) return null;

  const stats = { queuesEncrypted: 0, baSplitDocs: 0, notifPruned: 0, otherDbsEncrypted: 0, usersMigrated: 0 };
  const urls = getMultiDbUrls();

  try {
    if (!OxyCrypto.hasUnlockedWdk()) {
      await OxyCrypto.generateWorkspaceDataKey('v1');
      if (typeof ensureActiveUserKeyringProvisioned === 'function') {
        await ensureActiveUserKeyringProvisioned().catch(() => {});
      }
    }

    // 1. DB 6: Split & encrypt BA docs + photos
    if (urls.db6) {
      await loadBaInboundFromDB6(true).catch(() => null);
      for (const doc of (baInboundDocuments || [])) {
        if (!doc || !doc.id) continue;
        await ensureBaDocPhotosLoaded(doc.id).catch(() => null);
        const lightDoc = extractBaDocTextPayload(doc);
        const photoMap = extractBaDocPhotoMap(doc);
        const encId = encodeURIComponent(doc.id);
        const ts = Number(doc.updatedAtMs) || Date.now();
        const wireDoc = await prepareEncryptedWireObject(lightDoc, { updatedAtMs: ts, indexFields: { tanggal: doc.tanggal || '', updatedAtMs: ts } });
        await fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_documents/${encId}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(wireDoc)
        });
        if (Object.keys(photoMap).length > 0) {
          const wirePhotos = await prepareEncryptedWireObject(photoMap, { updatedAtMs: ts });
          await fetchNoCache(`${urls.db6}/oxygen_bekasi/ba_photos/${encId}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(wirePhotos),
            timeoutMs: CLOUD_FETCH_PHOTO_TIMEOUT_MS
          });
        }
        stats.baSplitDocs += 1;
      }
    }

    // 2. DB 7: Auto-prune excess notifications (> 120)
    if (typeof pruneOldNotificationsInDB7 === 'function') {
      stats.notifPruned = await pruneOldNotificationsInDB7(true).catch(() => 0);
    }

    // 3. DB 1 & DB 3: Encrypt queue records
    if (Array.isArray(allRecords) && allRecords.length > 0) {
      await pushQueuesToCloud(allRecords, { includePhotos: false });
      stats.queuesEncrypted = allRecords.length;
    }

    // 4. DB 8, 9, 12, 2 Roles/Directory
    await pushRolesToCloud(getRolesList()).catch(() => {});
    if (typeof migrateUsersDb2ToZeroPlaintext === 'function') {
      stats.usersMigrated = await migrateUsersDb2ToZeroPlaintext().catch(() => 0);
    } else {
      await pushUsersToCloud(getUsersList()).catch(() => {});
    }
    if (typeof pushBulkMasterSkuToDB8 === 'function' && Array.isArray(masterSkuRecords) && masterSkuRecords.length > 0) {
      await pushBulkMasterSkuToDB8(masterSkuRecords, { forceFullOverwrite: false }).catch(() => {});
      stats.otherDbsEncrypted += 1;
    }
    if (Array.isArray(createPoRecords) && createPoRecords.length > 0 && urls.db12) {
      for (const po of createPoRecords) {
        if (po && po.id) {
          const wirePo = await prepareEncryptedWireObject(po, { updatedAtMs: Number(po.updatedAtMs) || Date.now(), indexFields: { updatedAtMs: Number(po.updatedAtMs) || Date.now() } });
          await fetchNoCache(`${urls.db12}/oxygen_bekasi/po_templates/${encodeURIComponent(po.id)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(wirePo)
          }).catch(() => {});
        }
      }
      stats.otherDbsEncrypted += 1;
    }

    populateCloudDbForm();

    if (typeof showInteractiveActionNotification === 'function') {
      showInteractiveActionNotification({
        type: 'success',
        title: 'Migrasi Keamanan E2EE & Bandwidth Selesai!',
        subtitle: 'DB 1–DB 12 Terenkripsi & Dioptimasi',
        badgeText: 'SECURITY MIGRATED',
        theme: 'emerald',
        icon: 'fa-shield-halved',
        details: [
          { label: 'Queue Terenkripsi (DB 1/3)', value: `${stats.queuesEncrypted} Record` },
          { label: 'BA Split Foto (DB 6)', value: `${stats.baSplitDocs} Dokumen` },
          { label: 'Log DB 7 Dipangkas', value: `${stats.notifPruned} Node Lama` },
          { label: 'Akun DB 2 Dihardening', value: `${stats.usersMigrated} Akun` }
        ],
        autoCloseMs: 6500
      });
    }
    return stats;
  } catch (err) {
    console.error('Gagal migrasi keamanan E2EE:', err);
    if (typeof showCustomAlert === 'function') {
      showCustomAlert('Migrasi E2EE mengalami kendala: ' + (err.message || err));
    }
    return stats;
  }
}

if (typeof window !== 'undefined') {
  window.updateCloudBadge = updateCloudBadge;
  window.fetchDailyQueueSequenceFromCloud = fetchDailyQueueSequenceFromCloud;
  window.syncDailyQueueSequenceNodeToCloud = syncDailyQueueSequenceNodeToCloud;
  window.allocateNextDailyQueueNumberFromCloud = allocateNextDailyQueueNumberFromCloud;
  window.forceBidirectionalSyncAllDbs = forceBidirectionalSyncAllDbs;
  window.handleForceSyncMenuClick = handleForceSyncMenuClick;
  window.isArchiveViewMode = isArchiveViewMode;
  window.loadArchiveBackupFile = loadArchiveBackupFile;
  window.exitArchiveMode = exitArchiveMode;
  window.openGdriveSetupModal = openGdriveSetupModal;
  window.closeGdriveSetupModal = closeGdriveSetupModal;
  window.fetchFirebaseJson = fetchFirebaseJson;
  window.prepareEncryptedWireObject = prepareEncryptedWireObject;
  window.decodeWireObject = decodeWireObject;
  window.appendFirebaseAuthToUrl = appendFirebaseAuthToUrl;
  window.ensureValidFirebaseIdToken = ensureValidFirebaseIdToken;
  window.firebaseAuthIdentityRequest = firebaseAuthIdentityRequest;
  window.getFirebaseAuthConfig = getFirebaseAuthConfig;
  window.saveFirebaseAuthConfig = saveFirebaseAuthConfig;
  window.tryAutoDiscoverFirebaseHostingConfig = tryAutoDiscoverFirebaseHostingConfig;
  window.getFirebaseAuthState = getFirebaseAuthState;
  window.setFirebaseAuthState = setFirebaseAuthState;
  window.clearFirebaseAuthState = clearFirebaseAuthState;
  window.saveFirebaseAuthSettingsFromUi = saveFirebaseAuthSettingsFromUi;
  window.trackBandwidthMetric = trackBandwidthMetric;
  window.getBandwidthTelemetrySummary = getBandwidthTelemetrySummary;
  window.resetBandwidthTelemetry = resetBandwidthTelemetry;
  window.renderBandwidthTelemetryUI = renderBandwidthTelemetryUI;
  window.readClusterEtag = readClusterEtag;
  window.saveClusterEtag = saveClusterEtag;
  window.clearClusterEtags = clearClusterEtags;
  window.ensureBaDocPhotosLoaded = ensureBaDocPhotosLoaded;
  window.runSuperuserSecurityMigration = runSuperuserSecurityMigration;
  window.sanitizeDirectoryUserRecord = sanitizeDirectoryUserRecord;
}
