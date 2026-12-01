// =========================================================================
// OXYGEN IMS — CLIENT-SIDE CRYPTOGRAPHY & E2EE ENGINE (v2)
// Handles PBKDF2-SHA256 Password Hashing, Personal Encryption Key (PEK),
// Workspace Master Data Key (WDK) Key-Wrapping, Gzip Pre-Compression,
// and AES-256-GCM Payload Encryption for DB 1 s/d DB 12 + users_private.
// Zero hardcoded keys in client source code.
// =========================================================================
(function (root) {
  'use strict';

  const DEFAULT_PBKDF2_ITERATIONS = 120000;
  const ENC_FORMAT_VERSION = 2;
  const KEY_ID_CURRENT = 'v1';
  const SESSION_WRAPPED_WDK_KEY = 'oxy_ses_wrapped_wdk_v2';
  const IDB_CRYPTO_NAME = 'OxygenInboundCryptoStore';
  const IDB_CRYPTO_STORE = 'session_keys';
  const PEK_SALT_DOMAIN = 'OXY_IMS_PEK_V2|';

  // Keys live exclusively inside this closure in RAM — never exposed to localStorage.
  let _ramWdkRawBytes = null;
  let _ramWdkCryptoKey = null;
  let _ramWdkKid = KEY_ID_CURRENT;
  let _ramPekCryptoKey = null;
  let _ramUid = '';

  function getWebCrypto() {
    if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) {
      return globalThis.crypto;
    }
    if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
      return window.crypto;
    }
    if (typeof self !== 'undefined' && self.crypto && self.crypto.subtle) {
      return self.crypto;
    }
    return null;
  }

  function hasSubtleCrypto() {
    return !!getWebCrypto();
  }

  function bytesToBase64Url(bytes) {
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < u8.length; i += chunkSize) {
      const slice = u8.subarray(i, Math.min(i + chunkSize, u8.length));
      binary += String.fromCharCode.apply(null, slice);
    }
    let b64 = '';
    if (typeof btoa === 'function') {
      b64 = btoa(binary);
    } else if (typeof Buffer !== 'undefined') {
      b64 = Buffer.from(u8).toString('base64');
    } else {
      throw new Error('Base64 encoder tidak tersedia di environment ini.');
    }
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function base64UrlToBytes(b64u) {
    const clean = String(b64u || '').replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (clean.length % 4)) % 4;
    const padded = clean + '='.repeat(padLen);
    if (typeof atob === 'function') {
      const binary = atob(padded);
      const out = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        out[i] = binary.charCodeAt(i);
      }
      return out;
    }
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(padded, 'base64'));
    }
    throw new Error('Base64 decoder tidak tersedia di environment ini.');
  }

  function utf8Encode(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(String(str));
    }
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(String(str), 'utf8'));
    }
    const s = unescape(encodeURIComponent(String(str)));
    const arr = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) arr[i] = s.charCodeAt(i);
    return arr;
  }

  function utf8Decode(u8) {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder().decode(u8);
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(u8).toString('utf8');
    }
    let s = '';
    for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return decodeURIComponent(escape(s));
  }

  function constantTimeEqualB64(a, b) {
    const sa = String(a || '');
    const sb = String(b || '');
    if (sa.length !== sb.length || sa.length === 0) return false;
    let diff = 0;
    for (let i = 0; i < sa.length; i++) {
      diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
    }
    return diff === 0;
  }

  function randomBytes(length = 16) {
    const wc = getWebCrypto();
    const out = new Uint8Array(length);
    if (wc && typeof wc.getRandomValues === 'function') {
      wc.getRandomValues(out);
      return out;
    }
    throw new Error('CSPRNG (crypto.getRandomValues) tidak tersedia.');
  }

  function generateSalt(byteLength = 16) {
    return bytesToBase64Url(randomBytes(byteLength));
  }

  // =======================================================================
  // 1. PBKDF2-SHA256 PASSWORD HASHING (>= 100,000 ITERATIONS)
  // =======================================================================
  async function hashPassword(password, saltB64, iterations = DEFAULT_PBKDF2_ITERATIONS) {
    const pwd = String(password || '');
    if (!pwd) throw new Error('Password tidak boleh kosong untuk hashing.');
    const wc = getWebCrypto();
    if (!wc) throw new Error('Web Crypto API tidak tersedia.');
    const salt = saltB64 || generateSalt(16);
    const iter = Math.max(100000, Number(iterations) || DEFAULT_PBKDF2_ITERATIONS);

    const baseKey = await wc.subtle.importKey(
      'raw',
      utf8Encode(pwd),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const bits = await wc.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: base64UrlToBytes(salt),
        iterations: iter,
        hash: 'SHA-256'
      },
      baseKey,
      256
    );
    return {
      scheme: 'PBKDF2-SHA256',
      iterations: iter,
      salt: salt,
      hash: bytesToBase64Url(new Uint8Array(bits))
    };
  }

  async function verifyPassword(password, storedHashObj) {
    if (!password || !storedHashObj || typeof storedHashObj !== 'object') return false;
    if (storedHashObj.scheme && storedHashObj.scheme !== 'PBKDF2-SHA256') return false;
    if (!storedHashObj.salt || !storedHashObj.hash) return false;
    const derived = await hashPassword(
      password,
      storedHashObj.salt,
      Math.max(100000, Number(storedHashObj.iterations) || DEFAULT_PBKDF2_ITERATIONS)
    );
    return constantTimeEqualB64(derived.hash, storedHashObj.hash);
  }

  // =======================================================================
  // 2. PERSONAL ENCRYPTION KEY (PEK) & WORKSPACE DATA KEY (WDK)
  // =======================================================================
  async function derivePersonalEncryptionKey(password, privateSalt, iterations = DEFAULT_PBKDF2_ITERATIONS) {
    const pwd = String(password || '');
    if (!pwd) throw new Error('Password dibutuhkan untuk derivasi PEK.');
    const wc = getWebCrypto();
    if (!wc) throw new Error('Web Crypto API tidak tersedia.');
    const saltStr = String(privateSalt || '');
    if (!saltStr) throw new Error('Private salt user tidak tersedia.');
    const iter = Math.max(100000, Number(iterations) || DEFAULT_PBKDF2_ITERATIONS);

    const domainSaltBytes = utf8Encode(PEK_SALT_DOMAIN + saltStr);
    const baseKey = await wc.subtle.importKey(
      'raw',
      utf8Encode(pwd),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );
    return wc.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: domainSaltBytes,
        iterations: iter,
        hash: 'SHA-256'
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function importRawAesGcmKey(rawBytes, extractable = false) {
    const wc = getWebCrypto();
    if (!wc) throw new Error('Web Crypto API tidak tersedia.');
    const u8 = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
    if (u8.byteLength !== 32) throw new Error('Kunci AES-256 harus tepat 32 byte.');
    return wc.subtle.importKey(
      'raw',
      u8,
      { name: 'AES-GCM', length: 256 },
      !!extractable,
      ['encrypt', 'decrypt']
    );
  }

  async function generateWorkspaceDataKey(kid = KEY_ID_CURRENT) {
    const raw = randomBytes(32);
    const key = await importRawAesGcmKey(raw, false);
    _ramWdkRawBytes = raw;
    _ramWdkCryptoKey = key;
    _ramWdkKid = kid || KEY_ID_CURRENT;
    return { kid: _ramWdkKid, rawBytes: new Uint8Array(raw), cryptoKey: key };
  }

  function hasUnlockedWdk() {
    return !!_ramWdkCryptoKey;
  }

  function getCurrentWdkKid() {
    return _ramWdkKid || KEY_ID_CURRENT;
  }

  function hasUnlockedPek() {
    return !!_ramPekCryptoKey;
  }

  function setRamPek(pekCryptoKey, uid = '') {
    _ramPekCryptoKey = pekCryptoKey || null;
    if (uid) _ramUid = String(uid);
  }

  function getRamPek() {
    return _ramPekCryptoKey;
  }

  function getRamWdkRawCopy() {
    return _ramWdkRawBytes ? new Uint8Array(_ramWdkRawBytes) : null;
  }

  async function setRamWdkFromRawBytes(rawBytes, kid = KEY_ID_CURRENT) {
    const copy = rawBytes instanceof Uint8Array ? new Uint8Array(rawBytes) : new Uint8Array(rawBytes);
    const key = await importRawAesGcmKey(copy, false);
    _ramWdkRawBytes = copy;
    _ramWdkCryptoKey = key;
    _ramWdkKid = kid || KEY_ID_CURRENT;
    return key;
  }

  function setRamWdkCryptoKeyOnly(cryptoKey, kid = KEY_ID_CURRENT) {
    _ramWdkCryptoKey = cryptoKey || null;
    _ramWdkKid = kid || KEY_ID_CURRENT;
  }

  function lockAllKeys() {
    if (_ramWdkRawBytes && typeof _ramWdkRawBytes.fill === 'function') {
      _ramWdkRawBytes.fill(0);
    }
    _ramWdkRawBytes = null;
    _ramWdkCryptoKey = null;
    _ramPekCryptoKey = null;
    _ramUid = '';
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(SESSION_WRAPPED_WDK_KEY);
      }
    } catch (_e) {}
    clearSessionCryptoKeyIDB().catch(() => {});
  }

  // Wrap raw WDK with user's PEK so it can be safely stored at db2/oxygen_bekasi/user_keyrings/$uid
  async function wrapWorkspaceKeyWithPek(wdkRawBytes, pekCryptoKey, kid = KEY_ID_CURRENT) {
    const wc = getWebCrypto();
    if (!wc) throw new Error('Web Crypto API tidak tersedia.');
    const raw = wdkRawBytes || _ramWdkRawBytes;
    if (!raw || raw.byteLength !== 32) {
      throw new Error('WDK tidak tersedia di RAM untuk dibungkus (wrap).');
    }
    const pek = pekCryptoKey || _ramPekCryptoKey;
    if (!pek) throw new Error('PEK tidak tersedia di RAM.');

    const iv = randomBytes(12);
    const ctBuf = await wc.subtle.encrypt(
      { name: 'AES-GCM', iv },
      pek,
      raw
    );
    return {
      _oxyKeyWrap: 1,
      alg: 'AES-256-GCM',
      kid: kid || KEY_ID_CURRENT,
      iv: bytesToBase64Url(iv),
      ct: bytesToBase64Url(new Uint8Array(ctBuf)),
      updatedAtMs: Date.now()
    };
  }

  async function unwrapWorkspaceKeyWithPek(wrappedObj, pekCryptoKey) {
    const wc = getWebCrypto();
    if (!wc) throw new Error('Web Crypto API tidak tersedia.');
    if (!wrappedObj || !wrappedObj.iv || !wrappedObj.ct) {
      throw new Error('Keyring terenkripsi tidak valid.');
    }
    const pek = pekCryptoKey || _ramPekCryptoKey;
    if (!pek) throw new Error('PEK belum di-unlock.');

    const iv = base64UrlToBytes(wrappedObj.iv);
    const ct = base64UrlToBytes(wrappedObj.ct);
    const plainBuf = await wc.subtle.decrypt(
      { name: 'AES-GCM', iv },
      pek,
      ct
    );
    const raw = new Uint8Array(plainBuf);
    const kid = wrappedObj.kid || KEY_ID_CURRENT;
    await setRamWdkFromRawBytes(raw, kid);
    return raw;
  }

  // =======================================================================
  // 3. NON-EXTRACTABLE SESSION KEY CONTINUITY FOR F5 PAGE REFRESH
  // Stores a non-extractable AES-GCM wrapping CryptoKey in IndexedDB and the
  // encrypted WDK ciphertext in sessionStorage (tab-scoped, never localStorage).
  // =======================================================================
  function openCryptoIDB() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      try {
        const req = indexedDB.open(IDB_CRYPTO_NAME, 1);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains(IDB_CRYPTO_STORE)) {
            db.createObjectStore(IDB_CRYPTO_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_e) {
        resolve(null);
      }
    });
  }

  async function clearSessionCryptoKeyIDB() {
    const db = await openCryptoIDB();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_CRYPTO_STORE, 'readwrite');
        tx.objectStore(IDB_CRYPTO_STORE).delete('active_session_wrap_key');
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => { db.close(); resolve(); };
      } catch (_e) {
        try { db.close(); } catch (_e2) {}
        resolve();
      }
    });
  }

  async function persistSessionWdkBridge(uid) {
    const wc = getWebCrypto();
    if (!wc || !_ramWdkRawBytes || typeof sessionStorage === 'undefined') return false;
    const db = await openCryptoIDB();
    if (!db) return false;
    try {
      const sesWrapKey = await wc.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false, // NON-EXTRACTABLE CryptoKey stored via IndexedDB structured clone
        ['encrypt', 'decrypt']
      );
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_CRYPTO_STORE, 'readwrite');
        tx.objectStore(IDB_CRYPTO_STORE).put(sesWrapKey, 'active_session_wrap_key');
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = (err) => { db.close(); reject(err); };
      });
      const iv = randomBytes(12);
      const ctBuf = await wc.subtle.encrypt(
        { name: 'AES-GCM', iv },
        sesWrapKey,
        _ramWdkRawBytes
      );
      sessionStorage.setItem(SESSION_WRAPPED_WDK_KEY, JSON.stringify({
        uid: String(uid || _ramUid || ''),
        kid: _ramWdkKid || KEY_ID_CURRENT,
        iv: bytesToBase64Url(iv),
        ct: bytesToBase64Url(new Uint8Array(ctBuf)),
        ts: Date.now()
      }));
      return true;
    } catch (_e) {
      try { db.close(); } catch (_e2) {}
      return false;
    }
  }

  async function restoreSessionWdkBridge(expectedUid) {
    if (_ramWdkCryptoKey) return true;
    const wc = getWebCrypto();
    if (!wc || typeof sessionStorage === 'undefined') return false;
    const rawStr = sessionStorage.getItem(SESSION_WRAPPED_WDK_KEY);
    if (!rawStr) return false;
    let parsed = null;
    try { parsed = JSON.parse(rawStr); } catch (_e) { return false; }
    if (!parsed || !parsed.iv || !parsed.ct) return false;
    if (expectedUid && parsed.uid && String(parsed.uid) !== String(expectedUid)) {
      return false;
    }
    const db = await openCryptoIDB();
    if (!db) return false;
    try {
      const sesWrapKey = await new Promise((resolve) => {
        const tx = db.transaction(IDB_CRYPTO_STORE, 'readonly');
        const req = tx.objectStore(IDB_CRYPTO_STORE).get('active_session_wrap_key');
        req.onsuccess = () => { db.close(); resolve(req.result || null); };
        req.onerror = () => { db.close(); resolve(null); };
      });
      if (!sesWrapKey) return false;
      const plainBuf = await wc.subtle.decrypt(
        { name: 'AES-GCM', iv: base64UrlToBytes(parsed.iv) },
        sesWrapKey,
        base64UrlToBytes(parsed.ct)
      );
      await setRamWdkFromRawBytes(new Uint8Array(plainBuf), parsed.kid || KEY_ID_CURRENT);
      _ramUid = String(parsed.uid || expectedUid || '');
      return true;
    } catch (_e) {
      try { db.close(); } catch (_e2) {}
      return false;
    }
  }

  // =======================================================================
  // 4. GZIP PRE-COMPRESSION (CompressionStream)
  // =======================================================================
  async function gzipCompressBytes(u8) {
    if (typeof CompressionStream === 'undefined') {
      return { bytes: u8, comp: 'none' };
    }
    if (!u8 || u8.byteLength < 180) {
      return { bytes: u8, comp: 'none' };
    }
    try {
      const cs = new CompressionStream('gzip');
      const writer = cs.writable.getWriter();
      writer.write(u8);
      writer.close();
      const resp = new Response(cs.readable);
      const buf = await resp.arrayBuffer();
      const compressed = new Uint8Array(buf);
      if (compressed.byteLength > 0 && compressed.byteLength < u8.byteLength) {
        return { bytes: compressed, comp: 'gzip' };
      }
      return { bytes: u8, comp: 'none' };
    } catch (_e) {
      return { bytes: u8, comp: 'none' };
    }
  }

  async function gzipDecompressBytes(u8, comp) {
    if (comp !== 'gzip') return u8;
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Browser tidak mendukung DecompressionStream gzip untuk membaca payload.');
    }
    const ds = new DecompressionStream('gzip');
    const writer = ds.writable.getWriter();
    writer.write(u8);
    writer.close();
    const resp = new Response(ds.readable);
    const buf = await resp.arrayBuffer();
    return new Uint8Array(buf);
  }

  // =======================================================================
  // 5. AES-256-GCM PAYLOAD ENCRYPTION / DECRYPTION
  // =======================================================================
  function isEncryptedEnvelope(val) {
    return Boolean(
      val &&
      typeof val === 'object' &&
      Number(val._oxyEnc) >= 1 &&
      typeof val.iv === 'string' &&
      typeof val.ct === 'string'
    );
  }

  async function encryptWithKey(data, aesKey, options = {}) {
    const wc = getWebCrypto();
    if (!wc) throw new Error('Web Crypto API tidak tersedia.');
    if (!aesKey) throw new Error('Kunci enkripsi belum aktif.');

    const jsonStr = JSON.stringify(data === undefined ? null : data);
    const rawUtf8 = utf8Encode(jsonStr);
    const useCompression = options.compress !== false;
    const compressed = useCompression
      ? await gzipCompressBytes(rawUtf8)
      : { bytes: rawUtf8, comp: 'none' };

    const iv = randomBytes(12);
    const ctBuf = await wc.subtle.encrypt(
      { name: 'AES-GCM', iv },
      aesKey,
      compressed.bytes
    );

    const envelope = {
      _oxyEnc: ENC_FORMAT_VERSION,
      alg: 'AES-256-GCM',
      comp: compressed.comp,
      kid: options.kid || _ramWdkKid || KEY_ID_CURRENT,
      iv: bytesToBase64Url(iv),
      ct: bytesToBase64Url(new Uint8Array(ctBuf)),
      updatedAtMs: Number(options.updatedAtMs) || Date.now()
    };

    // Optional minimal RTDB query index metadata ONLY (never sensitive fields)
    if (options.indexFields && typeof options.indexFields === 'object') {
      const ALLOWED_INDEX_KEYS = ['tanggal', 'planDate', 'createdAtMs', 'updatedAtMs', 'time', 'ticketId', 'status'];
      ALLOWED_INDEX_KEYS.forEach((k) => {
        if (options.indexFields[k] !== undefined && options.indexFields[k] !== null) {
          envelope[k] = options.indexFields[k];
        }
      });
    }
    return envelope;
  }

  async function decryptWithKey(envelope, aesKey) {
    if (!isEncryptedEnvelope(envelope)) return envelope;
    const wc = getWebCrypto();
    if (!wc) throw new Error('Web Crypto API tidak tersedia.');
    if (!aesKey) {
      const err = new Error('Kunci dekripsi tidak tersedia atau belum di-unlock.');
      err.code = 'KEY_LOCKED';
      throw err;
    }
    const iv = base64UrlToBytes(envelope.iv);
    const ct = base64UrlToBytes(envelope.ct);
    const plainBuf = await wc.subtle.decrypt(
      { name: 'AES-GCM', iv },
      aesKey,
      ct
    );
    const decompressed = await gzipDecompressBytes(new Uint8Array(plainBuf), envelope.comp || 'none');
    const jsonStr = utf8Decode(decompressed);
    return JSON.parse(jsonStr);
  }

  async function encryptPayload(data, options = {}) {
    if (!_ramWdkCryptoKey) {
      const err = new Error('Workspace Data Key (WDK) belum aktif di RAM.');
      err.code = 'WDK_LOCKED';
      throw err;
    }
    return encryptWithKey(data, _ramWdkCryptoKey, options);
  }

  async function decryptPayload(val, options = {}) {
    if (val === null || val === undefined) return val;
    if (isEncryptedEnvelope(val)) {
      if (!_ramWdkCryptoKey) {
        if (options.throwIfLocked !== false) {
          const err = new Error('Data terenkripsi tidak dapat dibaca sebelum kunci workspace dibuka.');
          err.code = 'WDK_LOCKED';
          throw err;
        }
        return { _oxyLocked: true, updatedAtMs: val.updatedAtMs || 0 };
      }
      return decryptWithKey(val, _ramWdkCryptoKey);
    }
    return val;
  }

  // Decrypts a Firebase collection node that may either be:
  // (a) a single encrypted envelope containing the full collection object/array, OR
  // (b) a map { key1: encryptedEnvelope1, key2: encryptedEnvelope2, ... }, OR
  // (c) legacy plaintext map/array.
  async function decryptCollectionMapOrArray(rawVal, options = {}) {
    if (rawVal === null || rawVal === undefined) return rawVal;
    if (isEncryptedEnvelope(rawVal)) {
      return decryptPayload(rawVal, options);
    }
    if (Array.isArray(rawVal)) {
      const outArr = [];
      for (let i = 0; i < rawVal.length; i++) {
        outArr.push(await decryptCollectionMapOrArray(rawVal[i], options));
      }
      return outArr;
    }
    if (typeof rawVal === 'object') {
      const keys = Object.keys(rawVal);
      const outObj = {};
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        const v = rawVal[k];
        if (isEncryptedEnvelope(v)) {
          try {
            outObj[k] = await decryptPayload(v, options);
          } catch (err) {
            if (options.skipUndecryptable) {
              continue;
            }
            throw err;
          }
        } else {
          outObj[k] = v;
        }
      }
      return outObj;
    }
    return rawVal;
  }

  async function encryptPrivateProfile(profileObj, pekCryptoKey) {
    const pek = pekCryptoKey || _ramPekCryptoKey;
    if (!pek) throw new Error('PEK dibutuhkan untuk mengenkripsi users_private.');
    return encryptWithKey(profileObj, pek, { compress: true, kid: 'pek-v1' });
  }

  async function decryptPrivateProfile(envelope, pekCryptoKey) {
    if (!isEncryptedEnvelope(envelope)) return envelope;
    const pek = pekCryptoKey || _ramPekCryptoKey;
    if (!pek) throw new Error('PEK dibutuhkan untuk mendekripsi users_private.');
    return decryptWithKey(envelope, pek);
  }

  // Non-reversible password token fingerprint for legacy bridge check if ever needed
  async function sha256B64Url(text) {
    const wc = getWebCrypto();
    if (!wc) throw new Error('Web Crypto API tidak tersedia.');
    const digest = await wc.subtle.digest('SHA-256', utf8Encode(String(text || '')));
    return bytesToBase64Url(new Uint8Array(digest));
  }

  // Export wrapped WDK package in raw base64 ONLY for explicit Admin Security Export / Apps Script setup modal
  // (Never written to repo or localStorage).
  function exportWdkBase64ForAppsScript() {
    if (!_ramWdkRawBytes) return '';
    return bytesToBase64Url(_ramWdkRawBytes);
  }

  async function importWdkFromBase64(b64u, kid = KEY_ID_CURRENT) {
    const bytes = base64UrlToBytes(b64u);
    await setRamWdkFromRawBytes(bytes, kid);
    return true;
  }

  const api = {
    DEFAULT_PBKDF2_ITERATIONS,
    ENC_FORMAT_VERSION,
    KEY_ID_CURRENT,
    SESSION_WRAPPED_WDK_KEY,
    hasSubtleCrypto,
    bytesToBase64Url,
    base64UrlToBytes,
    generateSalt,
    hashPassword,
    verifyPassword,
    derivePersonalEncryptionKey,
    generateWorkspaceDataKey,
    hasUnlockedWdk,
    hasUnlockedPek,
    getCurrentWdkKid,
    setRamPek,
    getRamPek,
    getRamWdkRawCopy,
    setRamWdkFromRawBytes,
    setRamWdkCryptoKeyOnly,
    lockAllKeys,
    wrapWorkspaceKeyWithPek,
    unwrapWorkspaceKeyWithPek,
    persistSessionWdkBridge,
    restoreSessionWdkBridge,
    gzipCompressBytes,
    gzipDecompressBytes,
    isEncryptedEnvelope,
    encryptWithKey,
    decryptWithKey,
    encryptPayload,
    decryptPayload,
    decryptCollectionMapOrArray,
    encryptPrivateProfile,
    decryptPrivateProfile,
    sha256B64Url,
    exportWdkBase64ForAppsScript,
    importWdkFromBase64
  };

  if (typeof root !== 'undefined' && root) {
    root.OxyCrypto = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
