/**
 * QA / QC AUDIT TEST SUITE — SECURITY HARDENING, E2EE & ZERO-LEAK BANDWIDTH (v1.5.7)
 * Memverifikasi perbaikan menyeluruh Bagian 1 (DB 6, DB 7, DB 8 & Global Sync) & Bagian 2 (Auth, DB 2 Zero-Knowledge, E2EE AES-256-GCM).
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const nodeCrypto = require('crypto');

console.log('======================================================================');
console.log('TEST SUITE: QA SECURITY HARDENING, E2EE & RTDB BANDWIDTH (v1.5.7)');
console.log('======================================================================\n');

const rootDir = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const coreJs = fs.readFileSync(path.join(rootDir, 'public', 'core.js'), 'utf8');
const cryptoJs = fs.readFileSync(path.join(rootDir, 'public', 'crypto-engine.js'), 'utf8');
const dbJs = fs.readFileSync(path.join(rootDir, 'public', 'db.js'), 'utf8');
const authJs = fs.readFileSync(path.join(rootDir, 'public', 'auth.js'), 'utf8');
const exportJs = fs.readFileSync(path.join(rootDir, 'public', 'export.js'), 'utf8');
const masterSkuJs = fs.readFileSync(path.join(rootDir, 'public', 'master-sku.js'), 'utf8');
const scheduleJs = fs.readFileSync(path.join(rootDir, 'public', 'schedule-inbound.js'), 'utf8');
const speakerJs = fs.readFileSync(path.join(rootDir, 'public', 'speaker-alert.js'), 'utf8');
const codeGs = fs.readFileSync(path.join(rootDir, 'google-apps-script', 'Code.gs'), 'utf8');
const rulesRaw = fs.readFileSync(path.join(rootDir, 'database.rules.json'), 'utf8');

let passed = 0;
const asyncQueue = [];

function test(desc, fn) {
  try {
    fn();
    console.log(`  [PASS] ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${desc}: ${err.message}`);
    process.exit(1);
  }
}

function testAsync(desc, fn) {
  asyncQueue.push({ desc, fn });
}

// ============================================================================
// BAGIAN 1: ZERO-LEAK BANDWIDTH ARCHITECTURE (DB 7, DB 8, DB 6 & GLOBAL)
// ============================================================================
console.log('--- BAGIAN 1: AUDIT KEBOCORAN BANDWIDTH RTDB (DB 6, DB 7, DB 8 & ALL DBs) ---');

test('DB 7: cloudPollTick tidak lagi memanggil loadNotificationsFromDB7 secara periodik & throttle klik lonceng aktif', () => {
  const pollMatch = dbJs.match(/function cloudPollTick\(\)\s*\{[\s\S]*?\n\}/);
  assert(pollMatch, 'cloudPollTick harus terdefinisi di db.js');
  assert(!pollMatch[0].includes('loadNotificationsFromDB7'), 'cloudPollTick dilarang memanggil loadNotificationsFromDB7');
  assert(coreJs.includes('DB7_FETCH_LIMIT = 60'), 'DB7 wajib memakai limit query terbatas 60');
  assert(coreJs.includes('DB7_RETENTION_MAX = 120'), 'DB7 wajib memiliki auto-pruning max 120');
  assert(coreJs.includes('limitToLast='), 'DB7 fetch wajib memakai query limitToLast');
  assert(coreJs.includes('meta_db7.json'), 'DB7 fetch wajib mengecek meta_db7.json ringan lebih dulu');
  assert(coreJs.includes('If-None-Match'), 'DB7 wajib mendukung HTTP 304 ETag If-None-Match');
  assert(coreJs.includes('DB7_BELL_THROTTLE_MS'), 'Klik ikon lonceng harus ter-throttle');
  assert(codeGs.includes('/oxygen_bekasi/notifications.json') && !codeGs.includes('/oxygen_bekasi/notifikasi.json'), 'Typo Code.gs /notifikasi.json wajib diperbaiki');
});

test('DB 8: Cache dipindah dari localStorage ke IndexedDB + Meta-Gate + ETag + Delta PATCH + nol wake force call', () => {
  assert(masterSkuJs.includes('DB8_IDB_CACHE_KEY'), 'master-sku.js wajib menyimpan cache di IndexedDB');
  assert(masterSkuJs.includes('localStorage.removeItem(MASTER_SKU_STORAGE_KEY)'), 'master-sku.js wajib membersihkan key >800KB di localStorage');
  assert(masterSkuJs.includes('_db8LoadInFlightPromise'), 'master-sku.js wajib memiliki single-flight promise lock');
  assert(masterSkuJs.includes('computeMasterSkuVersionHash'), 'master-sku.js wajib memeriksa versionHash lokal');
  assert(masterSkuJs.includes('meta_db8.json'), 'master-sku.js wajib cek meta_db8.json ringan');
  assert(masterSkuJs.includes("method: 'PATCH'"), 'pushBulkMasterSkuToDB8 wajib mendukung delta PATCH');
  const wakeMatch = dbJs.match(/async function resumeCloudSyncAfterWake\([^)]*\)\s*\{[\s\S]*?\n\}/);
  assert(wakeMatch, 'resumeCloudSyncAfterWake terdefinisi');
  assert(!wakeMatch[0].includes('loadMasterSkuFromDB8(true)'), 'resumeCloudSyncAfterWake dilarang memanggil paksa loadMasterSkuFromDB8(true)');
  assert(!wakeMatch[0].includes('loadBaInboundFromDB6(true)'), 'resumeCloudSyncAfterWake dilarang memanggil paksa loadBaInboundFromDB6(true)');
  assert(!wakeMatch[0].includes('loadScheduleInboundFromDB9(true)'), 'resumeCloudSyncAfterWake dilarang memanggil paksa loadScheduleInboundFromDB9(true)');
  assert(!wakeMatch[0].includes('loadNotificationsFromDB7('), 'resumeCloudSyncAfterWake tidak memanggil loadNotificationsFromDB7 membabi buta');
});

test('DB 6: Foto BA dipisah ke ba_photos, lazy load PDF/edit, kompresi 800px 0.72, delete & reset bersih', () => {
  assert(dbJs.includes('function extractBaDocTextPayload'), 'extractBaDocTextPayload harus tersedia di db.js');
  assert(dbJs.includes('function extractBaDocPhotoMap'), 'extractBaDocPhotoMap harus tersedia di db.js');
  assert(dbJs.includes('async function ensureBaDocPhotosLoaded'), 'ensureBaDocPhotosLoaded harus tersedia di db.js');
  assert(dbJs.includes('/oxygen_bekasi/ba_photos/'), 'Media foto BA harus disimpan ke node terpisah ba_photos');
  assert(dbJs.includes('meta_db6.json'), 'DB6 harus menggunakan meta_db6.json');
  assert(dbJs.includes('localCloudMeta.baUpdatedAt'), 'DB6 harus menyinkronkan timestamp baUpdatedAt ke localCloudMeta & DB1 meta');
  assert(exportJs.includes('maxDimension = 800') && exportJs.includes('0.72'), 'Kompresi upload foto BA dioptimalkan ke max 800px quality 0.72');
  assert(exportJs.includes('ensureBaDocPhotosLoaded'), 'export.js wajib lazy-load foto BA sebelum edit & generate PDF');
  assert(exportJs.includes('viewBaLinePhotoLazy'), 'Tabel BA wajib lazy-load foto saat tombol foto diklik');
  const resetDbMatch = dbJs.match(/cleanKey === 'db6'[\s\S]*?cleanKey === 'db7'/);
  assert(resetDbMatch && resetDbMatch[0].includes('ba_documents.json') && resetDbMatch[0].includes('ba_photos.json'), 'resetSpecificCloudDatabase(db6) wajib menghapus ba_documents & ba_photos');
});

test('Global Sync: Idle threshold >= 4 jam, SSE-aware tick, queue pointer terisolasi, tab switch non-forced & telemetry aktif', () => {
  assert(dbJs.includes('CLOUD_IDLE_FULL_PULL_MS = 4 * 60 * 60 * 1000'), 'CLOUD_IDLE_FULL_PULL_MS >= 4 jam');
  assert(dbJs.includes('CLOUD_FULL_PULL_INTERVAL_MS = 6 * 60 * 60 * 1000'), 'CLOUD_FULL_PULL_INTERVAL_MS >= 6 jam');
  assert(dbJs.includes('lastQueueAction') && dbJs.includes('QUEUE_META_ACTIONS'), 'Pointer aksi antrian terisolasi agar update PO/FU/Schedule tidak memicu full pull DB1/2/3');
  assert(dbJs.includes('orderBy=${encodeURIComponent(\'"tanggal"\')}&equalTo='), 'allocateNextDailyQueueNumberFromCloud wajib menggunakan query terfilter tanggal');
  assert(!authJs.includes('loadFuSellerFromDB11(true)') && !authJs.includes('loadCreatePoFromDB12(true)'), 'switchTab tidak boleh memaksa force pull DB11/DB12 setiap klik tab');
  assert(indexHtml.includes('id="bwTelemetryTotalRead"') && indexHtml.includes('id="bwTelemetryPerDbGrid"'), 'UI Monitor Telemetri Bandwidth RTDB tersedia di Cloud & DB');
  assert(scheduleJs.includes('meta_db9.json') && scheduleJs.includes('schedule_inbound_db9'), 'DB9 menggunakan meta_db9 + ETag 304');
  assert(speakerJs.includes('cloudEventSource') && speakerJs.includes('fetchFirebaseJson'), 'speaker-alert.js menghormati SSE & memakai wrapper autentikasi + dekripsi');
});

// ============================================================================
// BAGIAN 2: KEAMANAN AKUN (DB 2 ZERO-KNOWLEDGE), RULES & E2EE AES-256-GCM
// ============================================================================
console.log('\n--- BAGIAN 2: KEAMANAN DATABASE RULES, AUTH, & E2EE AES-256-GCM ---');

test('Zero-Hardcoded-Secrets: Tidak ada password plaintext di core.js, auth.js, index.html, maupun Code.gs', () => {
  assert(!coreJs.includes("password: '123456'"), 'core.js bebas dari password hardcoded');
  assert(!authJs.includes("|| '123456'"), 'auth.js tidak memiliki fallback password 123456');
  assert(authJs.includes('delete copy.password'), 'stripSensitiveFieldsFromUser wajib menghapus password');
  assert(!authJs.includes("setVal('myProfilePassword', currentUser.password)"), 'populateMyProfileForm tidak pernah mengisi field DOM dengan password lama');
  assert(indexHtml.includes('/crypto-engine.js?v=1.5.7-sec1'), 'index.html memuat crypto-engine.js sebelum db.js');
  assert(indexHtml.includes('id="firstTimeSetupModal"') && authJs.includes('handleFirstTimeSetupSubmit'), 'Mekanisme First-Time Setup Superuser tersedia');
  assert(codeGs.includes('PropertiesService.getScriptProperties()'), 'Code.gs membaca secret Auth melalui PropertiesService');
});

test('database.rules.json valid secara struktural, mengunci akses publik, mengisolasi users_private/$uid, & memasang index', () => {
  const rules = JSON.parse(rulesRaw);
  assert.strictEqual(rules.rules['.read'], false, 'Root .read wajib false');
  assert.strictEqual(rules.rules['.write'], false, 'Root .write wajib false');
  const rootOxy = rules.rules.oxygen_bekasi;
  assert.strictEqual(rootOxy['.read'], false, 'oxygen_bekasi default .read wajib false');
  assert.strictEqual(rootOxy['.write'], false, 'oxygen_bekasi default .write wajib false');
  assert(rootOxy.users_private.$uid['.read'].includes('auth.uid === $uid'), 'users_private/$uid hanya dapat dibaca pemilik akun');
  assert(rootOxy.user_keyrings.$uid['.read'].includes('auth.uid === $uid'), 'user_keyrings/$uid hanya dapat dibaca pemilik akun');
  assert(rootOxy.notifications['.read'].includes('auth != null'), 'notifications mensyaratkan auth != null');
  assert(Array.isArray(rootOxy.notifications['.indexOn']) && rootOxy.notifications['.indexOn'].includes('createdAtMs'), 'DB7 memiliki .indexOn');
  assert(Array.isArray(rootOxy.queues_gate['.indexOn']) && rootOxy.queues_gate['.indexOn'].includes('tanggal'), 'DB1 queues_gate memiliki .indexOn tanggal');
  assert(Array.isArray(rootOxy.schedule_inbound['.indexOn']), 'DB9 schedule_inbound memiliki .indexOn');
  assert(Array.isArray(rootOxy.fu_tickets['.indexOn']) && Array.isArray(rootOxy.fu_messages['.indexOn']), 'DB11 memiliki .indexOn');
  assert(Array.isArray(rootOxy.po_templates['.indexOn']), 'DB12 memiliki .indexOn');
});

testAsync('Web Crypto E2EE Engine: PBKDF2-SHA256 (>=100k iter), PEK Zero-Knowledge, WDK Key-Wrap & AES-256-GCM Gzip', async () => {
  const cryptoCtx = {
    console, Date, Math, JSON, Array, Object, String, Number, Boolean, Set, Map, Uint8Array, Promise, Error, Buffer,
    TextEncoder, TextDecoder,
    CompressionStream: typeof CompressionStream !== 'undefined' ? CompressionStream : undefined,
    DecompressionStream: typeof DecompressionStream !== 'undefined' ? DecompressionStream : undefined,
    Response: typeof Response !== 'undefined' ? Response : undefined,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    crypto: nodeCrypto.webcrypto
  };
  cryptoCtx.window = cryptoCtx;
  cryptoCtx.globalThis = cryptoCtx;
  vm.createContext(cryptoCtx);
  vm.runInContext(cryptoJs, cryptoCtx);
  const OxyCrypto = cryptoCtx.OxyCrypto;
  assert.strictEqual(OxyCrypto.hasSubtleCrypto(), true, 'WebCrypto subtle tersedia di runtime uji');

  // 1. PBKDF2 Hash & Verifikasi
  const salt = OxyCrypto.generateSalt(16);
  const hashObj = await OxyCrypto.hashPassword('Sand!Kuat2026', salt, 120000);
  assert.strictEqual(hashObj.scheme, 'PBKDF2-SHA256');
  assert(hashObj.iterations >= 100000, 'Iterasi PBKDF2 minimal 100.000');
  assert.strictEqual(await OxyCrypto.verifyPassword('Sand!Kuat2026', hashObj), true, 'Password valid terverifikasi');
  assert.strictEqual(await OxyCrypto.verifyPassword('SalahPassword', hashObj), false, 'Password salah wajib ditolak');

  // 2. PEK Isolasi User (users_private/$uid tidak bisa didekripsi user lain)
  const privSaltUserA = OxyCrypto.generateSalt(16);
  const privSaltUserB = OxyCrypto.generateSalt(16);
  const pekA = await OxyCrypto.derivePersonalEncryptionKey('PasswordUserA#1', privSaltUserA, 120000);
  const pekB = await OxyCrypto.derivePersonalEncryptionKey('PasswordUserB#2', privSaltUserB, 120000);
  const privPayload = { email: 'userA@oxygencommerce.com', phone: '081299990001', birthDate: '1997-01-01' };
  const encPriv = await OxyCrypto.encryptPrivateProfile(privPayload, pekA);
  assert.strictEqual(OxyCrypto.isEncryptedEnvelope(encPriv), true);
  assert(!JSON.stringify(encPriv).includes('081299990001'), 'Ciphertext users_private tidak boleh membocorkan PII plaintext');
  const decPrivA = await OxyCrypto.decryptPrivateProfile(encPriv, pekA);
  assert.strictEqual(decPrivA.email, 'userA@oxygencommerce.com');
  let decryptByWrongUserFailed = false;
  try {
    await OxyCrypto.decryptPrivateProfile(encPriv, pekB);
  } catch (_e) {
    decryptByWrongUserFailed = true;
  }
  assert.strictEqual(decryptByWrongUserFailed, true, 'User B dilarang bisa mendekripsi users_private milik User A');

  // 3. WDK Generate, Wrap/Unwrap & AES-256-GCM Gzip DB 1-12
  const wdkGen = await OxyCrypto.generateWorkspaceDataKey('v1');
  const wrapped = await OxyCrypto.wrapWorkspaceKeyWithPek(wdkGen.rawBytes, pekA, 'v1');
  OxyCrypto.lockAllKeys();
  assert.strictEqual(OxyCrypto.hasUnlockedWdk(), false, 'lockAllKeys wajib menghapus kunci dari RAM');
  const unwrapped = await OxyCrypto.unwrapWorkspaceKeyWithPek(wrapped, pekA);
  assert.strictEqual(unwrapped.byteLength, 32, 'WDK unwrapped wajib 256-bit (32 byte)');

  const sensitiveQueueRecord = {
    id: 'INB-TEST-E2EE-001',
    tanggal: '2026-11-16',
    noPolisi: 'B 9876 OXY',
    namaDriver: 'Budi Santoso',
    noHpDriver: '081234567890',
    namaSupplier: 'PT RAHASIA SUPPLIER BESAR',
    catatanInternal: 'Catatan sensitif inbound ' + 'lorem ipsum '.repeat(30)
  };
  const wireEnvelope = await OxyCrypto.encryptPayload(sensitiveQueueRecord, {
    indexFields: { tanggal: sensitiveQueueRecord.tanggal, updatedAtMs: 1700000000000 }
  });
  assert.strictEqual(wireEnvelope._oxyEnc, 2);
  assert.strictEqual(wireEnvelope.alg, 'AES-256-GCM');
  assert.strictEqual(wireEnvelope.tanggal, '2026-11-16', 'Safe query index field dipertahankan untuk query RTDB');
  const wireStr = JSON.stringify(wireEnvelope);
  assert(!wireStr.includes('PT RAHASIA SUPPLIER BESAR'), 'Field sensitif tidak boleh muncul dalam ciphertext RTDB');
  assert(!wireStr.includes('081234567890'), 'Nomor HP tidak boleh muncul dalam ciphertext RTDB');

  const decryptedRecord = await OxyCrypto.decryptPayload(wireEnvelope);
  assert.deepStrictEqual(decryptedRecord, sensitiveQueueRecord, 'Dekripsi AES-256-GCM mengembalikan data asli 100% identik');
});

testAsync('Simulasi Runtime DB 7, DB 8, & DB 6: 0-byte fetch bila meta tidak berubah & Split Foto BA berhasil', async () => {
  const storageMap = new Map();
  let fetchLog = [];
  const sampleSkus = Array.from({ length: 5 }, (_, i) => ({
    id: `SKU_${i + 1}`,
    kodeSku: `OXY-${100 + i}`,
    skuDeskripsi: `PRODUK UJI ${i + 1}`,
    uom: 'PCS',
    cbm: 0.015,
    status: 'Active',
    updatedAtMs: 1700000000100
  }));

  const idbStore = new Map();
  const sandbox = {
    console,
    Date, Math, JSON, Array, Object, String, Number, Boolean, Set, Map, RegExp, Promise, Error, Buffer,
    Uint8Array, Response, TextEncoder, TextDecoder, AbortController, encodeURIComponent, decodeURIComponent, btoa, atob, setTimeout, clearTimeout,
    CompressionStream: typeof CompressionStream !== 'undefined' ? CompressionStream : undefined,
    DecompressionStream: typeof DecompressionStream !== 'undefined' ? DecompressionStream : undefined,
    crypto: nodeCrypto.webcrypto,
    addEventListener: () => {},
    removeEventListener: () => {},
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: (k) => storageMap.delete(k)
    },
    sessionStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {}
    },
    document: { hidden: false, getElementById: () => null, querySelectorAll: () => [], addEventListener: () => {} },
    navigator: { onLine: true },
    fetch: async (url, opts = {}) => {
      const u = String(url);
      fetchLog.push({ url: u, method: (opts.method || 'GET').toUpperCase(), headers: opts.headers || {}, body: opts.body || '' });
      if (u.includes('meta_db7.json')) {
        const hasMatch = opts.headers && opts.headers['If-None-Match'] === '"etag-db7-v1"';
        if (hasMatch) return { ok: true, status: 304, headers: { get: () => '"etag-db7-v1"' }, text: async () => '' };
        const body = JSON.stringify({ updatedAtMs: 1700000005000, lastId: 'notif_001' });
        return { ok: true, status: 200, headers: { get: (h) => h.toLowerCase() === 'etag' ? '"etag-db7-v1"' : null }, text: async () => body, json: async () => JSON.parse(body) };
      }
      if (u.includes('notifications.json?shallow=true')) {
        const keys = {};
        for (let i = 1; i <= 130; i++) keys[`notif_${String(1700000000000 + i).padStart(13, '0')}_abc`] = true;
        return { ok: true, status: 200, headers: { get: () => null }, json: async () => keys, text: async () => JSON.stringify(keys) };
      }
      if (u.includes('notifications.json') && (!opts.method || opts.method === 'GET')) {
        const body = JSON.stringify({ notif_001: { id: 'notif_001', title: 'Test Log', message: 'OK', createdAtMs: 1700000005000, time: new Date(1700000005000).toISOString() } });
        return { ok: true, status: 200, headers: { get: (h) => h.toLowerCase() === 'etag' ? '"etag-notif-v1"' : null }, text: async () => body, json: async () => JSON.parse(body) };
      }
      if (u.includes('meta_db8.json')) {
        const body = JSON.stringify({ updatedAtMs: 1700000000100, totalSkus: 5 });
        return { ok: true, status: 200, headers: { get: (h) => h.toLowerCase() === 'etag' ? '"etag-db8-v1"' : null }, text: async () => body, json: async () => JSON.parse(body) };
      }
      if (u.includes('master_sku.json')) {
        const map = {};
        sampleSkus.forEach(s => { map[s.id] = s; });
        const body = JSON.stringify(map);
        return { ok: true, status: 200, headers: { get: (h) => h.toLowerCase() === 'etag' ? '"etag-sku-v1"' : null }, text: async () => body, json: async () => map };
      }
      if (u.includes('ba_photos/')) {
        const body = JSON.stringify({ 'line_0_SJ1_OXY-1': ['data:image/jpeg;base64,/9j/FAKEPHOTO'] });
        return { ok: true, status: 200, headers: { get: () => null }, text: async () => body, json: async () => JSON.parse(body) };
      }
      return { ok: true, status: 200, headers: { get: () => null }, text: async () => '{}', json: async () => ({}) };
    },
    writeAppCacheToIDB: async (k, v) => { idbStore.set(k, v); return true; },
    readAppCacheFromIDB: async (k) => (idbStore.has(k) ? idbStore.get(k) : null),
    deleteAppCacheFromIDB: async (k) => { idbStore.delete(k); return true; }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(coreJs, sandbox);
  vm.runInContext(cryptoJs, sandbox);
  vm.runInContext(dbJs, sandbox);
  vm.runInContext(masterSkuJs, sandbox);
  // Override IDB cache helpers after db.js load so our mock Map backs IDB
  sandbox.writeAppCacheToIDB = async (k, v) => { idbStore.set(k, v); return true; };
  sandbox.readAppCacheFromIDB = async (k) => (idbStore.has(k) ? idbStore.get(k) : null);

  // Test DB 7 bounded query + subsequent 304 zero-byte check
  await sandbox.loadNotificationsFromDB7(true);
  const firstNotifFetch = fetchLog.filter(f => f.url.includes('notifications.json'));
  assert.strictEqual(firstNotifFetch.length, 1, 'Load awal DB7 menembak notifications.json sekali dengan limitToLast');
  assert(firstNotifFetch[0].url.includes('limitToLast=60'), 'Query DB7 wajib membatasi limitToLast=60');
  fetchLog = [];
  await sandbox.loadNotificationsFromDB7(true);
  const secondNotifFetch = fetchLog.filter(f => f.url.includes('notifications.json'));
  assert.strictEqual(secondNotifFetch.length, 0, 'Load ulang DB7 tanpa perubahan harus 0 request ke notifications.json (ETag 304 / meta match)');

  // Test DB 7 pruning > 120 items
  fetchLog = [];
  const pruned = await sandbox.pruneOldNotificationsInDB7(true);
  assert.strictEqual(pruned, 10, '130 notifikasi harus dipangkas 10 terlama agar tersisa 120');
  const prunePatch = fetchLog.find(f => f.method === 'PATCH' && f.url.includes('notifications.json'));
  assert(prunePatch, 'Auto-pruning wajib mengirim PATCH multi-path null');
  assert.strictEqual(Object.keys(JSON.parse(prunePatch.body)).length, 10);

  // Test DB 8 Master SKU IDB migration + second call 0-byte skip
  fetchLog = [];
  const skus1 = await sandbox.loadMasterSkuFromDB8(false);
  assert.strictEqual(skus1.length, 5, 'Load DB8 awal berhasil memuat 5 SKU');
  assert.strictEqual(storageMap.get('oxy_local_master_sku_v154'), undefined, 'Cache Master SKU tidak disimpan lagi ke localStorage');
  assert(Array.isArray(idbStore.get('db8_master_sku_v2')), 'Cache Master SKU tersimpan di IndexedDB');
  fetchLog = [];
  await sandbox.loadMasterSkuFromDB8(false);
  const secondSkuFetch = fetchLog.filter(f => f.url.includes('master_sku.json'));
  assert.strictEqual(secondSkuFetch.length, 0, 'Panggilan DB8 berikutnya harus 0 bytes fetch master_sku.json karena meta_db8 cocok!');

  // Test DB 6 split text vs photos + lazy load
  const fullBaDoc = {
    id: 'BA-TEST-001',
    tanggal: '2026-11-16',
    namaSupplier: 'PT SAMPLE',
    picInbound: ['Andi'],
    lines: [{ noSj: 'SJ1', sku: 'OXY-1', namaBarang: 'Barang 1', qtyPcs: 2, kategoriTolakan: 'Barang Damage', fotoBarang: ['data:image/jpeg;base64,/9j/FAKEPHOTO'] }]
  };
  const lightDoc = sandbox.extractBaDocTextPayload(fullBaDoc);
  const photoMap = sandbox.extractBaDocPhotoMap(fullBaDoc);
  assert(!JSON.stringify(lightDoc).includes('data:image'), 'Payload ba_documents harus bebas base64 foto');
  assert.strictEqual(lightDoc.lines[0].hasFoto, true);
  assert.strictEqual(lightDoc.lines[0].fotoCount, 1);
  assert.strictEqual(Object.keys(photoMap).length, 1, 'extractBaDocPhotoMap menghasilkan map foto per lineKey');

  sandbox._testLightBaDoc = lightDoc;
  vm.runInContext('baInboundDocuments = [_testLightBaDoc];', sandbox);
  const hydratedDoc = await sandbox.ensureBaDocPhotosLoaded('BA-TEST-001');
  assert(hydratedDoc && hydratedDoc.lines[0].fotoBarang.length === 1 && hydratedDoc.lines[0].fotoBarang[0].startsWith('data:image'), 'ensureBaDocPhotosLoaded wajib lazy-load foto BA saat diperlukan');

  // Test DB 8 Delta Diff PATCH (ubah 1 SKU dari 5 -> payload PATCH hanya memuat 1 SKU, bukan 5!)
  fetchLog = [];
  const modifiedList = sampleSkus.map((s, idx) => idx === 0 ? { ...s, cbm: 0.099, updatedAtMs: 1700000099999 } : s);
  await sandbox.pushBulkMasterSkuToDB8(modifiedList, 'DELTA_EDIT_TEST');
  const skuPatchReq = fetchLog.find(f => f.method === 'PATCH' && f.url.includes('master_sku.json'));
  assert(skuPatchReq, 'pushBulkMasterSkuToDB8 wajib mengirim PATCH delta ketika katalog sebelumnya ada');
  const patchKeys = Object.keys(JSON.parse(skuPatchReq.body));
  assert.deepStrictEqual(patchKeys, ['SKU_1'], 'Delta PATCH hanya mengirim 1 SKU yang berubah, bukan seluruh katalog');

  // Test persistSession strips sensitive fields
  sandbox.persistSession({ username: 'tester', role: 'Admin Inbound', password: 'secret', passwordHash: { hash: 'h' }, idToken: 'tok', department: 'Ops' });
  const savedSess = JSON.parse(storageMap.get('oxy_active_session_v10'));
  assert.strictEqual(savedSess.password, undefined, 'Session tidak boleh menyimpan password');
  assert.strictEqual(savedSess.passwordHash, undefined, 'Session tidak boleh menyimpan passwordHash');
  assert.strictEqual(savedSess.idToken, undefined, 'Session tidak boleh menyimpan idToken');
});

testAsync('Pemulihan Login Real-World: Akun DB 2 Legacy + Cache Lokal Tanpa Hash + Firebase INVALID_LOGIN_CREDENTIALS tetap berhasil login & auto-hash PBKDF2', async () => {
  const storageMap = new Map();
  // Simulasikan cache lokal rusak yang kehilangan password & belum punya passwordHash
  storageMap.set('oxy_local_users_v10', JSON.stringify([
    { uid: 'u_delvajah', username: 'delvajah', fullName: 'Delva Gestio', role: 'Superuser' }
  ]));
  // Simulasikan Firebase Auth Web API Key terpasang dari /__/firebase/init.json
  storageMap.set('oxy_firebase_auth_cfg_v157', JSON.stringify({ apiKey: 'AIzaTestWebKey', projectId: 'imsoxycom' }));
  // Simulasikan localCloudMeta sudah sama dengan cloud agar test memverifikasi bypass saat localUsersHaveCreds === false
  storageMap.set('oxy_cloud_meta_state_v149', JSON.stringify({ usersUpdatedAt: 1700000000000 }));

  const domElements = {
    loginUsername: { value: 'delvajah' },
    loginPassword: { value: 'RahasiaLegacy#2026' },
    authAlert: { classList: { add: () => {}, remove: () => {} }, innerHTML: '' },
    loginSection: { classList: { add: () => {}, remove: () => {} } },
    appSection: { classList: { add: () => {}, remove: () => {} } }
  };

  let enteredAppCalled = false;
  const loginSandbox = {
    console,
    Date, Math, JSON, Array, Object, String, Number, Boolean, Set, Map, RegExp, Promise, Error, Buffer,
    Uint8Array, Response, TextEncoder, TextDecoder, AbortController, encodeURIComponent, decodeURIComponent, btoa, atob, setTimeout, clearTimeout,
    CompressionStream: typeof CompressionStream !== 'undefined' ? CompressionStream : undefined,
    DecompressionStream: typeof DecompressionStream !== 'undefined' ? DecompressionStream : undefined,
    crypto: nodeCrypto.webcrypto,
    addEventListener: () => {},
    removeEventListener: () => {},
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: (k) => storageMap.delete(k)
    },
    sessionStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {}
    },
    document: {
      hidden: false,
      documentElement: { setAttribute: () => {}, removeAttribute: () => {} },
      getElementById: (id) => domElements[id] || null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    navigator: { onLine: true },
    fetch: async (url) => {
      const u = String(url);
      // Simulasikan Firebase Email Enumeration Protection mengembalikan INVALID_LOGIN_CREDENTIALS karena akun DB 2 belum ada di Firebase Auth
      if (u.includes('identitytoolkit.googleapis.com')) {
        return {
          ok: false,
          status: 400,
          headers: { get: () => null },
          json: async () => ({ error: { message: 'INVALID_LOGIN_CREDENTIALS' } })
        };
      }
      if (u.includes('/oxygen_bekasi/meta.json')) {
        const body = JSON.stringify({ usersUpdatedAt: 1700000000000 });
        return { ok: true, status: 200, headers: { get: () => null }, text: async () => body, json: async () => JSON.parse(body) };
      }
      if (u.includes('/oxygen_bekasi/users.json')) {
        const body = JSON.stringify([
          { username: 'delvajah', password: 'RahasiaLegacy#2026', fullName: 'Delva Gestio', role: 'Superuser' }
        ]);
        return { ok: true, status: 200, headers: { get: () => null }, text: async () => body, json: async () => JSON.parse(body) };
      }
      return { ok: true, status: 200, headers: { get: () => null }, text: async () => 'null', json: async () => null };
    }
  };
  loginSandbox.window = loginSandbox;
  loginSandbox.globalThis = loginSandbox;
  vm.createContext(loginSandbox);
  vm.runInContext(coreJs, loginSandbox);
  vm.runInContext(cryptoJs, loginSandbox);
  vm.runInContext(dbJs, loginSandbox);
  vm.runInContext(authJs, loginSandbox);

  loginSandbox.enterApplication = () => { enteredAppCalled = true; };
  loginSandbox.initCloudSync = async () => {};

  await loginSandbox.submitLogin({ preventDefault: () => {}, target: { id: 'formLogin' } });

  assert.strictEqual(enteredAppCalled, true, 'User DB 2 legacy wajib berhasil masuk (enterApplication terpanggil) tanpa tertolak oleh Firebase INVALID_LOGIN_CREDENTIALS!');
  assert.strictEqual(loginSandbox.OxyCrypto.hasUnlockedWdk(), true, 'WDK wajib otomatis terbuka saat login berhasil');
  const upgradedLocal = JSON.parse(storageMap.get('oxy_local_users_v10'));
  const selfLocal = upgradedLocal.find(u => u.username === 'delvajah');
  assert(selfLocal && selfLocal.passwordHash && selfLocal.passwordHash.scheme === 'PBKDF2-SHA256', 'Setelah login, akun wajib tersimpan dengan PBKDF2-SHA256 hash');
  assert.strictEqual(selfLocal.password, undefined, 'Password plaintext wajib terhapus bersih setelah auto-upgrade login');
});

(async () => {
  for (const item of asyncQueue) {
    try {
      await item.fn();
      console.log(`  [PASS] ${item.desc}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] ${item.desc}: ${err.message}\n${err.stack}`);
      process.exit(1);
    }
  }
  console.log(`\n======================================================================`);
  console.log(`SEMUA ${passed} PENGUJIAN SECURITY E2EE & ZERO-LEAK BANDWIDTH LULUS (100% PASS)`);
  console.log(`======================================================================\n`);
})();
