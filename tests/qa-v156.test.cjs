/**
 * QA / QC AUDIT TEST SUITE — IMS v1.5.6
 * Menguji secara menyeluruh:
 * 1. Upgrade Versi Global v1.5.6, Hardcoded DB 12 & Pembaruan Label 12 RTDB
 * 2. Fitur 1: Template PO / Create PO (DB 12), Validasi Master SKU (DB 8) & PDF Generator Cerdas
 * 3. Fitur 2: Menu Feedback Inbound (Multi-Ticket & Group Chat DB 11), Role Baru & SLA Multi-Tiket
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

console.log('======================================================================');
console.log('TEST SUITE: QA / QC AUDIT IMS v1.5.6 (12-DB CLUSTER, CREATE PO & FEEDBACK INBOUND)');
console.log('======================================================================\n');

const pkgJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const coreJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'core.js'), 'utf8');
const dbJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'db.js'), 'utf8');
const authJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'auth.js'), 'utf8');
const opsJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'ops.js'), 'utf8');
const monitorJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'monitor.js'), 'utf8');
const exportJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'export.js'), 'utf8');
const scheduleJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'schedule-inbound.js'), 'utf8');
const codeGs = fs.readFileSync(path.join(__dirname, '..', 'google-apps-script', 'Code.gs'), 'utf8');

const EXPECTED_DB12_URL = 'https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app';

let passed = 0;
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

// ============================================================================
// BAGIAN 1: UPGRADE VERSI KE v1.5.6, HARDCODED DB 12 & LABEL 12 RTDB
// ============================================================================
console.log('--- BAGIAN 1: UPGRADE VERSI v1.5.6 & ARSITEKTUR 12-DB ---');

test('package.json memiliki version "1.5.7"', () => {
  assert.strictEqual(pkgJson.version, '1.5.7');
});

test('public/core.js memiliki APP_VERSION = "1.5.7" dan APP_RELEASE_VERSION = "1.5.7"', () => {
  assert(coreJs.includes('const APP_VERSION = "1.5.7"'), 'APP_VERSION harus 1.5.7');
  assert(coreJs.includes('const APP_RELEASE_VERSION = "1.5.7"'), 'APP_RELEASE_VERSION harus 1.5.7');
});

test('index.html menampilkan Version 1.5.7 di sidebar & cache-busting ?v=1.5.7-sec1', () => {
  assert(indexHtml.includes('<span id="sidebarVersionLabel">Version 1.5.7</span>'), 'Sidebar version label harus Version 1.5.7');
  assert(indexHtml.includes('?v=1.5.7-sec1'), 'Cache-busting query string harus ?v=1.5.7-sec1');
  assert(indexHtml.includes('data-previous-version="Version 1.5.5"'), 'Release notes modal menyimpan data-previous-version Version 1.5.5');
  assert(indexHtml.includes('100% Verified (12-DB Cluster)'), 'Release notes modal menampilkan 100% Verified (12-DB Cluster)');
});

test('URL Hardcoded DB 12 terkonfigurasi di core.js, db.js, index.html, dan Code.gs', () => {
  assert(coreJs.includes(EXPECTED_DB12_URL), 'DEFAULT_MULTI_DB_URLS.db12 wajib ada di core.js');
  assert(dbJs.includes(EXPECTED_DB12_URL), 'Fallback URL db12 wajib ada di db.js');
  assert(indexHtml.includes('id="inputCloudDbUrl12"'), 'Input #inputCloudDbUrl12 wajib ada di index.html');
  assert(indexHtml.includes(`placeholder="${EXPECTED_DB12_URL}"`), 'Placeholder DB 12 harus sesuai di index.html');
  assert(indexHtml.includes("resetSpecificCloudDatabase('db12')"), 'Tombol reset db12 harus tersedia di index.html');
  assert(codeGs.includes(EXPECTED_DB12_URL), 'URL DB 12 wajib terdaftar di google-apps-script/Code.gs');
  assert(codeGs.includes('appVersion: "1.5.7"'), 'Code.gs memiliki appVersion 1.5.7');
});

test('Seluruh label RTDB & Sync diperbarui menjadi 12 RTDB / 12 DB', () => {
  assert(indexHtml.includes('<span id="rtdb-tooltip-title">12 RTDB Digunakan</span>'), 'Tooltip RTDB menampilkan 12 RTDB Digunakan');
  assert(indexHtml.includes('Paksa Sinkron 2 Arah (Lokal &harr; 12 DB)'), 'Tombol Force Sync menampilkan 12 DB');
  assert(dbJs.includes("'12 RTDB Digunakan'"), 'updateCloudBadge menggunakan 12 RTDB Digunakan');
  assert(dbJs.includes('Menyinkronkan seluruh klaster 12-DB Cloud...'), 'syncWithCloudNow menggunakan 12-DB Cloud');
  assert(dbJs.includes('12-DB CLOUD SYNC'), 'Badge menggunakan 12-DB CLOUD SYNC');
  assert(dbJs.includes('Sedang Menyinkronkan 12 DB...'), 'forceBidirectionalSyncAllDbs menggunakan 12 DB');
  assert(dbJs.includes('Sinkronisasi 2 Arah (12 DB) Selesai!'), 'Notifikasi menggunakan 12 DB');
  assert(dbJs.includes('12 DB CLUSTER SYNCED'), 'Status menggunakan 12 DB CLUSTER SYNCED');
});

// ============================================================================
// INISIALISASI SANDBOX VM UNTUK UJI FUNGSIONAL FITUR 1 & FITUR 2
// ============================================================================
const storageMap = new Map();
const localStorageMock = {
  getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
  setItem: (k, v) => storageMap.set(k, String(v)),
  removeItem: (k) => storageMap.delete(k),
  clear: () => storageMap.clear()
};

const domElements = new Map();
const documentMock = {
  getElementById: (id) => {
    if (!domElements.has(id)) {
      domElements.set(id, {
        id,
        value: '',
        innerText: '',
        innerHTML: '',
        textContent: '',
        disabled: false,
        style: {},
        classList: {
          contains: () => false,
          add: () => {},
          remove: () => {},
          toggle: () => {}
        },
        setAttribute: () => {},
        getAttribute: () => null,
        addEventListener: () => {},
        focus: () => {},
        click: () => {}
      });
    }
    return domElements.get(id);
  },
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener: () => {},
  removeEventListener: () => {},
  body: { style: {}, appendChild: () => {}, removeChild: () => {} }
};

const sandbox = {
  console: { log: () => {}, warn: () => {}, error: console.error, info: () => {} },
  window: {},
  document: documentMock,
  localStorage: localStorageMock,
  addEventListener: () => {},
  removeEventListener: () => {},
  setTimeout: (fn) => typeof fn === 'function' && fn(),
  clearTimeout: () => {},
  setInterval: () => 1,
  clearInterval: () => {},
  fetch: async () => ({ ok: true, status: 200, json: async () => ({}) }),
  Math,
  Date,
  parseInt,
  parseFloat,
  isNaN,
  Number,
  String,
  Array,
  Object,
  Boolean,
  Map,
  Set,
  RegExp,
  JSON,
  Promise,
  encodeURIComponent,
  decodeURIComponent,
  SLA_ANTRIAN_LIMIT_SECONDS: 7200,
  SLA_ANTRIAN_WARN_SECONDS: 5400,
  SLA_BONGKAR_LIMIT_SECONDS: 14400,
  SLA_BONGKAR_WARN_SECONDS: 10800,
  SLA_ARMADA_LIMIT_SECONDS: 57600,
  SLA_ARMADA_WARN_SECONDS: 50400
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;

vm.runInNewContext(coreJs, sandbox);
vm.runInNewContext(monitorJs, sandbox);
vm.runInNewContext(scheduleJs, sandbox);

// ============================================================================
// BAGIAN 2: FITUR 1 — TEMPLATE PO / CREATE PO (DB 12) & VALIDASI MASTER SKU
// ============================================================================
console.log('\n--- BAGIAN 2: FITUR 1 — TEMPLATE PO / CREATE PO (DB 12) ---');

test('Menu & View Create PO (#tabBtnCreatePo, #viewCreatePo) serta modal tersedia di index.html & auth.js', () => {
  assert(indexHtml.includes('id="tabBtnCreatePo"'), '#tabBtnCreatePo harus ada di Sidebar');
  assert(indexHtml.includes('id="viewCreatePo"'), '#viewCreatePo harus ada di index.html');
  assert(indexHtml.includes('id="createPoFormModal"'), '#createPoFormModal harus ada di index.html');
  assert(indexHtml.includes('id="createPoSkuRejectModal"'), '#createPoSkuRejectModal harus ada di index.html');
  assert(indexHtml.includes('id="createPoPdfPreviewModal"'), '#createPoPdfPreviewModal harus ada di index.html');
  assert(authJs.includes("createpo: { label: 'Template PO'"), 'DESKTOP_TAB_META.createpo harus terdaftar di auth.js');
});

test('Integrasi langsung dari Schedule Inbound (openCreatePoFromSchedule & openCreatePoFromScheduleFormModal)', () => {
  assert.strictEqual(typeof sandbox.openCreatePoFromSchedule, 'function', 'openCreatePoFromSchedule harus berupa fungsi');
  assert.strictEqual(typeof sandbox.openCreatePoFromScheduleFormModal, 'function', 'openCreatePoFromScheduleFormModal harus berupa fungsi');
  assert.strictEqual(typeof sandbox.handleCreatePoScheduleSelect, 'function', 'handleCreatePoScheduleSelect harus berupa fungsi');
  assert(indexHtml.includes('openCreatePoFromScheduleFormModal('), 'Tombol shortcut di modal Schedule Inbound harus ada');
});

test('Parser Excel/CSV Template PO (parseCreatePoWorkbookRows) mempertahankan baris duplikat multi-batch & menjumlahkan Qty akurat', () => {
  // Simulasikan data persis seperti Template__Upload_PO.xlsx (baris duplikat SKU 72409052122 dengan batch/qty berbeda)
  const sampleSheetRows = [
    { 'SKU Produk': '72409052122', 'Qty': 200, 'Base Price': '', 'Tanggal Kadaluarsa': '' },
    { 'SKU Produk': '72409052108', 'Qty': 200, 'Base Price': '', 'Tanggal Kadaluarsa': '' },
    { 'SKU Produk': '72409052122', 'Qty': 250, 'Base Price': '', 'Tanggal Kadaluarsa': '' },
    { 'SKU Produk': '72409052108', 'Qty': 250, 'Base Price': '', 'Tanggal Kadaluarsa': '' },
    { 'SKU Produk': '72409052146', 'Qty': 440, 'Base Price': '', 'Tanggal Kadaluarsa': '' }
  ];
  const parsed = sandbox.parseCreatePoWorkbookRows(sampleSheetRows);
  assert.strictEqual(Boolean(parsed.error), false, 'Tidak boleh ada error pada format valid');
  assert.strictEqual(parsed.items.length, 5, 'Harus mempertahankan kelima baris (termasuk SKU yang sama pada batch berbeda)');
  const totalQty = parsed.items.reduce((acc, it) => acc + it.qty, 0);
  assert.strictEqual(totalQty, 1340, 'Total keseluruhan Qty harus akurat 1.340 (200+200+250+250+440)');
});

test('Auto-Link ke Master SKU (DB 8) & Validasi Penolakan Ketat jika SKU tidak ditemukan atau deskripsi kosong', () => {
  // Isi Master SKU DB 8 di memory sandbox
  sandbox.masterSkuRecords = [
    { kodeSku: '72409052122', skuDeskripsi: 'Skintific 5X Ceramide Barrier Moisture Gel 30g', skuVarian: '30g' },
    { kodeSku: '72409052108', skuDeskripsi: 'Skintific 5X Ceramide Soothing Toner 80ml', skuVarian: '80ml' },
    { kodeSku: 'SKU-KOSONG-DESC', skuDeskripsi: '   ', skuVarian: '10ml' }
  ];

  // Kasus 1: Semua SKU terdaftar & memiliki deskripsi -> Valid
  const validCheck = sandbox.validateCreatePoItemsAgainstMasterSku([
    { rowNumber: 2, skuProduk: '72409052122', qty: 200 },
    { rowNumber: 3, skuProduk: '72409052108', qty: 250 }
  ]);
  assert.strictEqual(validCheck.valid, true, 'Harus valid jika seluruh SKU ada di DB 8 dan punya deskripsi');
  assert.strictEqual(validCheck.resolvedItems[0].skuDeskripsi, 'Skintific 5X Ceramide Barrier Moisture Gel 30g');
  assert.strictEqual(validCheck.resolvedItems[0].skuVarian, '30g');

  // Kasus 2: Terdapat SKU yang belum terdaftar di DB 8 ATAU deskripsinya kosong -> Tolak Penuh!
  const invalidCheck = sandbox.validateCreatePoItemsAgainstMasterSku([
    { rowNumber: 2, skuProduk: '72409052122', qty: 200 },
    { rowNumber: 3, skuProduk: 'SKU-TIDAK-ADA-999', qty: 100 },
    { rowNumber: 4, skuProduk: 'SKU-KOSONG-DESC', qty: 50 }
  ]);
  assert.strictEqual(invalidCheck.valid, false, 'Wajib ditolak penuh (valid === false) jika ada SKU tidak terdaftar atau deskripsi kosong');
  assert.strictEqual(invalidCheck.missingList.length, 2, 'Daftar penolakan harus mencatat tepat 2 baris bermasalah');
  assert.strictEqual(invalidCheck.missingList[0].rowNumber, 3);
  assert.strictEqual(invalidCheck.missingList[0].skuProduk, 'SKU-TIDAK-ADA-999');
  assert.strictEqual(invalidCheck.missingList[1].rowNumber, 4);
  assert.strictEqual(invalidCheck.missingList[1].skuProduk, 'SKU-KOSONG-DESC');
});

test('Generator PDF Template PO (buildCreatePoPdfDoc) memiliki tata letak padat & Anti-Orphan Continuation Header Cerdas', () => {
  assert(scheduleJs.includes('function buildCreatePoPdfDoc'), 'buildCreatePoPdfDoc harus terdefinisi');
  assert(scheduleJs.includes('PT TIRTA MAKMUR GEMILANG'), 'Header PDF wajib mencantumkan PT TIRTA MAKMUR GEMILANG');
  assert(scheduleJs.includes('PURCHASE ORDER & RECEIVING (ASN)'), 'Header PDF wajib mencantumkan PURCHASE ORDER & RECEIVING (ASN)');
  assert(scheduleJs.includes('TOTAL KESELURUHAN (QTY)'), 'Baris penutup wajib mencantumkan TOTAL KESELURUHAN (QTY)');
  assert(scheduleJs.includes('drawContinuationPoBanner'), 'Logika anti-orphan continuation header wajib menggunakan drawContinuationPoBanner di dalam didDrawPage');
  assert(scheduleJs.includes('currentY + requiredBottomBlockHeight > maxAllowedY'), 'Blok SOP & Tanda Tangan dipindah setelah autoTable selesai agar bebas orphan table header');

  // Simulasi eksekusi buildCreatePoPdfDoc dengan Mock jsPDF untuk menguji skenario Orphan Signature Page vs Multi-Page Table
  function runPdfSimulation(finalTableY, simulateTableSpanningPage2) {
    const pageTexts = { 1: [], 2: [] };
    let currentPage = 1;
    let totalPages = 1;

    class MockJsPDF {
      constructor() {
        this.lastAutoTable = { finalY: finalTableY };
        this.internal = {
          getNumberOfPages: () => totalPages
        };
      }
      setFont() {}
      setFontSize() {}
      setTextColor() {}
      setFillColor() {}
      setDrawColor() {}
      setLineWidth() {}
      rect() {}
      roundedRect() {}
      line() {}
      addImage() {}
      splitTextToSize(str) { return [String(str)]; }
      addPage() {
        totalPages++;
        currentPage = totalPages;
      }
      setPage(p) {
        currentPage = p;
      }
      text(txt) {
        const str = Array.isArray(txt) ? txt.join(' ') : String(txt);
        if (!pageTexts[currentPage]) pageTexts[currentPage] = [];
        pageTexts[currentPage].push(str);
      }
      autoTable(opts) {
        if (opts && typeof opts.didDrawPage === 'function') {
          opts.didDrawPage({ pageNumber: 1 });
          if (simulateTableSpanningPage2) {
            this.addPage();
            opts.didDrawPage({ pageNumber: 2 });
          }
        }
        this.lastAutoTable = { finalY: finalTableY };
      }
    }

    sandbox.jspdf = { jsPDF: MockJsPDF };
    sandbox.buildCreatePoPdfDoc({
      id: 'PO-TEST-01',
      nomorPoAsn: 'IN26111400123',
      tanggalPo: '2026-11-14',
      namaPtSupplier: 'PT PARAMA GLOBAL INSPIRA',
      namaBrand: 'SKINTIFIC',
      items: [
        { skuProduk: '72409052122', skuDeskripsi: 'Skintific 5X Ceramide Gel', skuVarian: '30g', qty: 200 },
        { skuProduk: '72409052108', skuDeskripsi: 'Skintific 5X Ceramide Toner', skuVarian: '80ml', qty: 250 }
      ]
    });
    return { pageTexts, totalPages };
  }

  // Skenario 1: Tabel selesai di bagian bawah halaman 1 (Y = 240mm), sehingga blok SOP & Tanda Tangan pindah ke Halaman 2.
  // Halaman 2 HANYA berisi blok SOP & Tanda Tangan (tidak ada baris item SKU di Halaman 2).
  // Pastikan Halaman 2 TIDAK mencetak strip header lanjutan "NO. PO / ASN : IN26111400123"!
  const orphanSigTest = runPdfSimulation(240, false);
  assert.strictEqual(orphanSigTest.totalPages, 2, 'Harus membuat halaman ke-2 untuk blok SOP & Tanda Tangan ketika Y=240mm');
  const page2HasContinuationBanner = (orphanSigTest.pageTexts[2] || []).some(t => t.includes('NO. PO / ASN : IN26111400123'));
  assert.strictEqual(page2HasContinuationBanner, false, 'Halaman 2 yang hanya berisi Tanda Tangan & SOP TIDAK BOLEH mencetak header tabel / banner PO kosong (Anti-Orphan Header)');
  const page2HasSignature = (orphanSigTest.pageTexts[2] || []).some(t => t.includes('DISERAHKAN OLEH: PENGEMUDI / DRIVER'));
  assert.strictEqual(page2HasSignature, true, 'Halaman 2 memuat kotak tanda tangan Driver & Checker secara utuh');

  // Skenario 2: Baris item SKU memang berlanjut ke Halaman 2 (simulateTableSpanningPage2 = true, selesai di Y = 120mm).
  // Pastikan Halaman 2 MENCETAK strip lanjutan "NO. PO / ASN : IN26111400123"!
  const multiPageTableTest = runPdfSimulation(120, true);
  assert.strictEqual(multiPageTableTest.totalPages, 2, 'Tabel multi-halaman memiliki 2 halaman');
  const page2WithRowsHasBanner = (multiPageTableTest.pageTexts[2] || []).some(t => t.includes('NO. PO / ASN : IN26111400123'));
  assert.strictEqual(page2WithRowsHasBanner, true, 'Halaman 2 yang memiliki lanjutan baris SKU WAJIB mencetak strip NO. PO / ASN');
});

test('Engine DB 12 (saveSingleCreatePoToDB12, deleteCreatePoFromDB12, loadCreatePoFromDB12) tersedia di db.js', () => {
  assert(dbJs.includes('async function saveSingleCreatePoToDB12'), 'saveSingleCreatePoToDB12 harus ada di db.js');
  assert(dbJs.includes('async function deleteCreatePoFromDB12'), 'deleteCreatePoFromDB12 harus ada di db.js');
  assert(dbJs.includes('async function loadCreatePoFromDB12'), 'loadCreatePoFromDB12 harus ada di db.js');
  assert(dbJs.includes('/oxygen_bekasi/po_templates/'), 'Endpoint DB 12 menggunakan /oxygen_bekasi/po_templates/');
  assert(dbJs.includes('createPoUpdatedAt'), 'Koordinasi metadata DB 1 menggunakan createPoUpdatedAt');
});

// ============================================================================
// BAGIAN 3: FITUR 2 — MENU FEEDBACK INBOUND (MULTI-TICKET & GROUP CHAT DB 11)
// ============================================================================
console.log('\n--- BAGIAN 3: FITUR 2 — MENU FEEDBACK INBOUND (MULTI-TICKET & GROUP CHAT DB 11) ---');

test('Role baru "Leader Inbound" dan "BD Partnership" beserta 10 permission baru terdaftar lengkap', () => {
  const roleNames = sandbox.INITIAL_ROLES.map(r => r.roleName);
  assert(roleNames.includes('Leader Inbound'), 'INITIAL_ROLES wajib memuat Leader Inbound');
  assert(roleNames.includes('BD Partnership'), 'INITIAL_ROLES wajib memuat BD Partnership');

  // Zero-Hardcoded-Secrets: INITIAL_USERS tidak lagi menyimpan akun/password plaintext bawaan
  assert.strictEqual(Array.isArray(sandbox.INITIAL_USERS), true, 'INITIAL_USERS tetap terdefinisi sebagai array');
  assert.strictEqual(sandbox.INITIAL_USERS.length, 0, 'INITIAL_USERS wajib kosong (tanpa password/PII hardcoded)');
  assert(!authJs.includes("|| '123456'"), 'auth.js tidak memiliki fallback password hardcoded 123456');

  const requiredNewPerms = [
    'canViewCreatePo', 'canCreatePoManual', 'canBulkUploadPo', 'canEditDeletePo', 'canDownloadPdfPo',
    'canViewFeedbackInbound', 'canCreateFuTicket', 'canReplyFeedbackChat', 'canCloseFuTicket', 'canDeleteFuTicket'
  ];

  sandbox.INITIAL_ROLES.forEach(role => {
    requiredNewPerms.forEach(perm => {
      assert.strictEqual(typeof role[perm], 'boolean', `Role ${role.roleName} wajib memiliki boolean permission ${perm}`);
    });
  });

  // Verifikasi matriks khusus Leader Inbound, BD Partnership, dan Seller
  const leaderRole = sandbox.INITIAL_ROLES.find(r => r.roleName === 'Leader Inbound');
  const bdRole = sandbox.INITIAL_ROLES.find(r => r.roleName === 'BD Partnership');
  const sellerRole = sandbox.INITIAL_ROLES.find(r => r.roleName === 'Seller');

  assert.strictEqual(leaderRole.canViewFeedbackInbound, true);
  assert.strictEqual(leaderRole.canCreateFuTicket, true);
  assert.strictEqual(leaderRole.canCloseFuTicket, true);
  assert.strictEqual(leaderRole.canDeleteFuTicket, false, 'Leader Inbound default tidak menghapus tiket');

  assert.strictEqual(bdRole.canViewFeedbackInbound, true);
  assert.strictEqual(bdRole.canReplyFeedbackChat, true);
  assert.strictEqual(bdRole.canCloseFuTicket, true);

  assert.strictEqual(sellerRole.canViewCreatePo, true);
  assert.strictEqual(sellerRole.canBulkUploadPo, true);
  assert.strictEqual(sellerRole.canReplyFeedbackChat, true);
  assert.strictEqual(sellerRole.canDeleteFuTicket, false, 'Seller tidak dapat menghapus tiket');
});

test('Normalisasi Multi-Tiket (#TKT-001..#TKT-00N) & Pesan Group Chat (normalizeFuSubmissions & normalizeFuTicketMessages)', () => {
  const rawCase = {
    submissions: [
      {
        id: 'FU-101',
        waktu: '2026-11-14 09:00:00',
        pengirim: 'QC Inbound',
        createdByRole: 'QC Inbound',
        kolom: 'BARANG DAMAGE (BARANG TIDAK LAYAK JUAL)',
        catatan: ' ditemukan 5 pcs kardus penyok',
        foto: ['data:image/jpeg;base64,abc'],
        isDone: false,
        messages: [
          {
            id: 'MSG-1',
            ticketId: 'FU-101',
            senderName: 'Seller Official',
            senderRole: 'Seller',
            text: 'Mohon diretur ke driver, akan kami ganti di pengiriman besok.',
            createdAt: '2026-11-14 09:15:00'
          }
        ]
      },
      {
        id: 'FU-102',
        waktu: '2026-11-14 09:30:00',
        pengirim: 'Admin Inbound',
        createdByRole: 'Admin Inbound',
        kolom: 'SELISIH QTY SURAT JALAN / PO',
        catatan: 'Kurang 10 pcs dari SJ',
        foto: [],
        isDone: true,
        waktuDoneFeedback: '2026-11-14 10:00:00'
      }
    ]
  };

  const subs = sandbox.normalizeFuSubmissions(rawCase);
  assert.strictEqual(subs.length, 2, 'Harus menghasilkan 2 tiket mandiri');
  assert.strictEqual(subs[0].ticketCode, '#TKT-001', 'Tiket pertama otomatis mendapat nomor #TKT-001');
  assert.strictEqual(subs[1].ticketCode, '#TKT-002', 'Tiket kedua otomatis mendapat nomor #TKT-002');
  assert.strictEqual(subs[0].messages.length, 1, 'Tiket pertama memuat 1 pesan balasan chat');
  assert.strictEqual(subs[0].messages[0].senderRole, 'Seller');
});

test('Kalkulasi SLA Feedback Multi-Tiket (calculateSlaFuSellerStatus) akurat sesuai aturan bisnis', () => {
  // Skenario A: 2 Tiket (Tiket 1 sudah Done jam 10:00, Tiket 2 masih Open dari jam 09:30)
  // Maka status keseluruhan armada WAJIB masih Waiting Feedback dan dihitung dari tiket pertama (09:00:00)
  const recPartialOpen = {
    id: 'INB-MULTI-1',
    waktuFuSeller: '2026-11-14 09:00:00',
    statusFuSeller: 'Waiting Feedback',
    fuSellerCase: {
      submissions: [
        { id: 'FU-1', waktu: '2026-11-14 09:00:00', kolom: 'DAMAGE', catatan: 'Case 1', isDone: true, waktuDoneFeedback: '2026-11-14 10:00:00' },
        { id: 'FU-2', waktu: '2026-11-14 09:30:00', kolom: 'NED', catatan: 'Case 2', isDone: false }
      ]
    }
  };
  const slaPartial = sandbox.calculateSlaFuSellerStatus(recPartialOpen);
  assert.strictEqual(slaPartial.isRunning, true, 'Selama masih ada 1 tiket Open, SLA harus terus berjalan (isRunning: true)');
  assert.strictEqual(slaPartial.code, 'WAITING_FEEDBACK', 'Kode status harus WAITING_FEEDBACK');
  assert.strictEqual(slaPartial.openTickets, 1, 'openTickets harus 1');
  assert.strictEqual(slaPartial.doneTickets, 1, 'doneTickets harus 1');
  assert.strictEqual(slaPartial.totalTickets, 2, 'totalTickets harus 2');

  // Skenario B: Kedua tiket sudah ditutup (Tiket 1 selesai 10:00:00, Tiket 2 selesai 11:30:00)
  // Maka SLA selesai (Done Feedback) dengan durasi dari tiket pertama (09:00:00) s/d tiket terakhir ditutup (11:30:00) = 02:30:00
  const recAllClosed = {
    id: 'INB-MULTI-2',
    waktuFuSeller: '2026-11-14 09:00:00',
    waktuDoneFeedback: '2026-11-14 11:30:00',
    statusFuSeller: 'Done Feedback',
    fuSellerCase: {
      submissions: [
        { id: 'FU-1', waktu: '2026-11-14 09:00:00', kolom: 'DAMAGE', catatan: 'Case 1', isDone: true, waktuDoneFeedback: '2026-11-14 10:00:00' },
        { id: 'FU-2', waktu: '2026-11-14 09:30:00', kolom: 'NED', catatan: 'Case 2', isDone: true, waktuDoneFeedback: '2026-11-14 11:30:00' }
      ]
    }
  };
  const slaClosed = sandbox.calculateSlaFuSellerStatus(recAllClosed);
  assert.strictEqual(slaClosed.isRunning, false, 'Jika seluruh tiket selesai, SLA berhenti (isRunning: false)');
  assert.strictEqual(slaClosed.code, 'DONE_FEEDBACK', 'Kode status harus DONE_FEEDBACK');
  assert.strictEqual(slaClosed.durationText, '02:30:00', `Durasi total dari 09:00:00 ke 11:30:00 harus 02:30:00 (aktual: ${slaClosed.durationText})`);
});

test('Menu Feedback Inbound (#tabBtnFeedbackInbound, #viewFeedbackInbound, #feedbackInboundChatModal) & API DB 11 lengkap', () => {
  assert(indexHtml.includes('id="tabBtnFeedbackInbound"'), '#tabBtnFeedbackInbound harus ada di Sidebar');
  assert(indexHtml.includes('id="viewFeedbackInbound"'), '#viewFeedbackInbound harus ada di index.html');
  assert(indexHtml.includes('id="feedbackInboundChatModal"'), '#feedbackInboundChatModal harus ada di index.html');
  assert(opsJs.includes('function renderFeedbackInboundSection'), 'renderFeedbackInboundSection harus ada di ops.js');
  assert(opsJs.includes('async function openFeedbackInboundForRecord'), 'openFeedbackInboundForRecord harus ada di ops.js');
  assert(opsJs.includes('async function handleSendFeedbackChatMessage'), 'handleSendFeedbackChatMessage harus ada di ops.js');
  assert(dbJs.includes('async function saveFuTicketToDB11'), 'saveFuTicketToDB11 harus ada di db.js');
  assert(dbJs.includes('async function saveFuChatMessageToDB11'), 'saveFuChatMessageToDB11 harus ada di db.js');
  assert(dbJs.includes('async function fetchRecordFuTicketsAndMessagesFromDB11'), 'fetchRecordFuTicketsAndMessagesFromDB11 harus ada di db.js');
  assert(dbJs.includes('async function deleteRecordFuSellerFromDB11'), 'deleteRecordFuSellerFromDB11 harus ada di db.js');
});

console.log(`\n======================================================================`);
console.log(`SEMUA ${passed} PENGUJIAN QA / QC IMS v1.5.6 BERHASIL DILALUI DENGAN SUKSES (100% PASS)`);
console.log(`======================================================================\n`);
