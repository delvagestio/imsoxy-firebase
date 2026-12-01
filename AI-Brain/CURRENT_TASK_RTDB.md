# CURRENT_TASK.md — Status Tugas & Progres Pengembangan IMS
## Oxygen Commerce Warehouse Bekasi • Status Sistem & Fitur Berjalan

Dokumen ini mencatat ringkasan status operasional, versi sistem yang sedang berjalan, fitur-fitur yang telah selesai dikerjakan, hasil audit pengujian kualitas (*QA/QC & UAT*), serta tugas yang sedang berlangsung pada aplikasi **Inbound Management System (IMS)**.

> **Tautan Terkait (Brain Graph):**  
> [[PROJECT_IMS_RTDB]] • [[DECISIONS_RTDB]] • [[RELEASE_NOTES_RTDB]] • [[GEMINI_RTDB]] • [[PANDUAN_SETUP_GDRIVE_RTDB]]

---

## 1. Status & Metadata Sistem Saat Ini

| Parameter | Status / Nilai |
| :--- | :--- |
| **Versi Aplikasi Saat Ini** | `v1.5.7` (E2EE Security & Zero-Leak 12-Cluster Edition) |
| **Status Produksi** | Siap Deploy Rules + Hosting (`imsoxycom.web.app`) |
| **Arsitektur Basis Data** | 12-Cluster Multi-DB RTDB (Encrypted AES-256-GCM) + IndexedDB Local Cache |
| **Pengembang Utama** | Delva Gestio |
| **Total Skenario Uji Otomatis** | **1,601 Skenario Lulus across 8 Test Suites (100% Pass / 0 Gagal)** |
| **Tanggal Pembaruan Status** | 19 November 2026 |

---

## 2. Ringkasan Hasil Pengujian Kualitas (QA / QC & UAT)

Sistem telah melalui lima lapisan pengujian otomatis end-to-end tanpa kegagalan:

* **Test Suite 5: QA Security Hardening, E2EE & Zero-Leak Bandwidth v1.5.7 (`tests/qa-security-bandwidth.test.cjs`)**
  * **Hasil:** **9 / 9 Skenario Utama Lulus (100%)**
  * **Cakupan:** Eliminasi polling DB 7 & query `limitToLast=60` + pruning >120, migrasi cache DB 8 805 KB ke IndexedDB + delta PATCH + meta/ETag gate, split foto DB 6 (`ba_documents` vs `ba_photos`) + lazy load, SSE-aware idle threshold, `database.rules.json` zero-public access + `.indexOn`, PBKDF2-SHA256 (>=120k iterasi), PEK isolation `users_private/$uid`, WDK key-wrapping, & AES-256-GCM + gzip roundtrip.

* **Test Suite 6: QA / QC Mobile UI Redesign `< 1024px` (`tests/qa-mobile-ui.test.cjs`)**
  * **Hasil:** **14 / 14 Skenario Lulus (100%)**
  * **Cakupan:** Penyederhanaan header mobile (`#btnHeaderSidebarToggle` & `#headerDesktopLogoutBtn` `hidden lg:flex`, `#headerUserDropdownWrapper` tersembunyi, hanya `#headerNotificationDropdownWrapper` di pojok kanan atas), pemindahan `#cloudStatusBadgeMenu` ke `#appSidebar` tanpa duplikasi ID, footer akun `#sidebarUserAccountWrap` (`switchTab('account')` + `closeSidebarExplicit()`) + `#btnSidebarMobileLogout` (`lg:hidden` rose `handleLogout()`), null-safety `renderHeaderUserStatus()`, swipe gesture kiri-ke-kanan, pemosisian `.oxy-speaker-control` berbasis CSS (`bottom: calc(64px + env(safe-area-inset-bottom, 0px) + 10px)` pada `<1024px`), serta **Form Input Antrian Inbound Mobile Compact (`#viewInputSecurity`)** (grid 2 kolom berpasangan, tombol Kamera/Galeri sejajar, sticky submit bar `bottom-16`, seluruh 32 ID form utuh 100%, & uji runtime submit `Masuk` / `Keluar` / `Tolak`).

* **Test Suite 7: QA / QC Mobile Schedule Inbound `< 640px` (`tests/qa-mobile-schedule.test.cjs`)**
  * **Hasil:** **12 / 12 Skenario Lulus (100%)**
  * **Cakupan:** Default mode `'DAILY'` di `< 640px` saat `initScheduleInboundView()` tanpa pilihan tersimpan (desktop tetap `'WEEKLY'`, pilihan mode user lewat `setScheduleCalendarMode()` dipertahankan), panel filter collapsible `#scheduleSearchFilter` (`#mobileScheduleFilterToggle` + scope `'schedule'` di `core.js`), slim header 1 baris `[‹] [Periode] [›] [Hari Ini] [Filter] [+]`, tab mode `Hari | Minggu | Bulan` (`30px`) dengan label desktop utuh, tampilan mobile Google Calendar untuk Daily agenda rapat (`min-h-[44px]`) & empty bar ringkas, Weekly 7-day strip (`#0077d8` hari ini / `#1d236e` fokus) + swipe minggu, Monthly 7-kolom dot-grid (`44px`, `+N`, scrollable agenda), serta stacked 2-line cards `#scheduleReportMobileList` di Tabel Jadwal Inbound dengan `pb-20 sm:pb-0`.

* **Test Suite 8: QA / QC Mobile Modals & Live Monitoring Tabs `< 640px` (`tests/qa-mobile-modals.test.cjs`)**
  * **Hasil:** **16 / 16 Skenario Lulus (100%)**
  * **Cakupan:** Posisi `#scheduleInputModal` di luar stacking context `<main id="mainAppContent">` (`z-[70]` bebas dari tumpang tindih header/`#mobileBottomNav`), bottom-sheet mobile `#scheduleInputModal`, `#scheduleDetailModal` (`max-h-[92dvh]`, Oxygen gradient header, tombol Exit `X` `36px` `fa-xmark` + `aria-label="Tutup Detail Jadwal Inbound"`, Baris 1 `grid-cols-3`, Baris 2 `grid-cols-2`, 25 ID utuh) & `#createPoSkuRejectModal`, full-height `100dvh` `#createPoFormModal` & `#createPoPdfPreviewModal`, seluruh 59 frozen ID + 13 support ID unik tanpa duplikasi, zero `rounded-3xl`, zero em-dash, runtime VM (`switchScheduleInputNumberTab`, `autoGrowScheduleKeterangan`, `openScheduleDetailModal`, `renderSchedModalConnectionCard`, `closeScheduleDetailModal`, `openCreatePoModal` auto-collapse saat prefilled & tetap terbuka saat kosong, `toggleCreatePoInfoSectionMobile`, `switchCreatePoInputMode`, `selectCreatePoManualSkuSuggestion` menutup dropdown pasca pilih, `renderCreatePoDraftItemsTable` mobile cards & footer badges, `openCreatePoSkuRejectModal`), pill tab `#monitorMobileTabBar` (`Tabel Monitoring`, `Performance SLA`, `Traffic Inbound`, `Antrian Aktif`) & `switchMobileMonitorTab()` (menyembunyikan `#monitorMetricsSection` & `#monitorSlaBreakdownSection` via `.mobile-kpi-hidden` di luar tab `Performance SLA` khusus `< 640px`), serta urutan tombol `Escape` di `public/core.js`.

1. **Test Suite 1: QA Audit Komprehensif v1.5.5 (`tests/qa-audit-v153.test.cjs`)**
   * **Hasil:** **350 / 350 Skenario Lulus (100%)**
   * **Cakupan:**
     * Engine Nomor Antrian Harian (`queue-seq.js`): Anti duplikasi, sequence lock, reset harian (9 skenario).
     * Menu Export CSV/Excel: Jenis laporan, checklist kolom kustom, isolasi BA vs Inbound (22 skenario).
     * Tampilan Mobile & Sticky Header: Toggle filter kompak, offset sticky desktop/mobile (16 skenario).
     * Filter Kelola & Hapus Data: Mode tanggal, sub-bar rentang tanggal, filter BA (24 skenario).
     * Integritas Build & Sintaks JavaScript: Kompilasi sintaks Node VM pada seluruh 10 modul (10 skenario).
     * Stabilitas DOM HTML: Verifikasi elemen antarmuka, ID unik tanpa konflik (28 skenario).
     * Keamanan & Otorisasi RBAC: Hak akses Superuser, isolasi role non-Superuser, proteksi force sync (20 skenario).
     * Master SKU Gudang (DB 8): Validasi SKU, rules FEFO/FIFO, auto-kalkulasi CBM (35 skenario).
     * Schedule Inbound & Kalender (DB 9): Input jadwal, kalender interaktif, tabel H+1 (30 skenario).
     * Aturan Cutoff Jam 20.00 WIB, Drag & Drop, dan Reschedule: Simulasi waktu WIB & libur (100 skenario).
     * Pembaruan Fitur, Tampilan & Animasi v1.5.5: Status akurasi, filter independen, proteksi aksi (56 skenario).

2. **Test Suite 2: QA Audit Klaster DB 11 (`tests/qa-db11.test.cjs`)**
   * **Hasil:** **27 / 27 Skenario Lulus (100%)**
   * **Cakupan:**
     * Konfigurasi hardcoded DB 11 di `core.js`, `db.js`, dan antarmuka `index.html`.
     * Ekspor fungsi API DB 11 (`saveRecordFuSellerToDB11`, `fetchSingleRecordFuSellerFromDB11`, `fetchRecordFuPhotosFromDB11`, `deleteRecordFuSellerFromDB11`, `loadFuSellerFromDB11`).
     * Pembersihan payload teks DB 3 & DB 5 dari beban foto kendala FU Seller.
     * Integrasi tombol sync cloud 11 DB dan sinkronisasi dua arah.
     * Mekanisme lazy load foto bukti kendala pada modal FU Seller.

3. **Test Suite 3: UAT 1,000 Scenarios End-to-End Simulation (`tests/uat-1000-scenarios.test.cjs`)**
   * **Hasil:** **1,154 / 1,154 Skenario Lulus (100%)**
   * **Cakupan:**
     * Suite 1: Daily Queue Sequencing & Gate-In ID Engine (100 Skenario).
     * Suite 2: Schedule Cutoff & Holiday Validation (100 Skenario).
     * Suite 3: Multi-SLA Engine & Unscheduled Deferral Logic (250 Skenario).
     * Suite 4: Unloading QC Progression & Photos (100 Skenario).
     * Suite 5: FU Seller Multi-Cases & DB 11 Sync (100 Skenario).
     * Suite 6: SJ/PO/DO Reconciliation & DB 10 PDF Lifecycle (100 Skenario).
     * Suite 7: Gate-Out & Turnaround SLA Reconciliation (100 Skenario).
     * Suite 8: Berita Acara (BA) Inbound & Discrepancies (75 Skenario).
     * Suite 9: Master SKU, CBM Formula & RBAC Security (75 Skenario).

4. **Test Suite 4: QA Audit v1.5.6 — Klaster DB 12 Template PO & DB 11 Multi-Ticket Group Chat (`tests/qa-v156.test.cjs`)**
   * **Hasil:** **15 / 15 Skenario Lulus (100%)**
   * **Cakupan:**
     * Verifikasi versi `1.5.6`, URL hardcoded `db12`, dan label `12 RTDB Digunakan`.
     * Konfigurasi 9 Role (termasuk `Leader Inbound` dan `BD Partnership`) beserta 10 parameter izin granular baru.
     * Parser Excel/CSV `Template_Upload_PO`, validasi penolakan ketat terhadap Master SKU DB 8 (menolak bila SKU tidak ada atau `skuDeskripsi` kosong), dan kalkulasi total Qty multi-baris.
     * Engine Multi-Ticket (`#TKT-001`..`#TKT-00N`), kalkulasi SLA multi-tiket (`waktuFuSeller` tiket pertama, tetap berjalan bila masih ada tiket `Open`, `waktuDoneFeedback` dari tiket terakhir yang ditutup), serta struktur pesan group chat DB 11.
     * Generator PDF `Template_PO` dengan logika header lanjutan cerdas anti-orphan pada halaman tanda tangan/SOP.

---

## 3. Fitur yang Telah Diselesaikan (Completed Tasks)

### 3.1. Pemecahan Arsitektur 11 Klaster Database Firebase RTDB
* Pemisahan beban operasional ke dalam 11 klaster mandiri (DB 1 s/d DB 11) untuk mengamankan kuota gratis Firebase Spark Plan (10GB transfer/bulan) dan meningkatkan responsivitas aplikasi.
* Pengikatan SSE (`meta.json`) di DB 1 yang mendeteksi perubahan data cloud secara silent tanpa reload halaman.

### 3.2. Isolasi Modul FU Seller / BD ke DB 11
* Memisahkan data riwayat kasus kendala (teks) dan berkas foto bukti kendala (base64) ke DB 11.
* Menghilangkan beban foto kendala dari DB 3 (progres bongkar muat) dan DB 5 (foto bongkar muat).
* Penerapan mekanisme *on-demand lazy loading* untuk foto bukti kasus kendala FU Seller.

### 3.3. Penyimpanan Berkas PDF Digital Surat Jalan ke DB 10
* Penyimpanan berkas PDF digital untuk Surat Jalan, Purchase Order, dan Delivery Order di DB 10 (`/oxygen_bekasi/pdf_sj_do/`).
* Memungkinkan Admin mengunggah berkas PDF asli dokumen supplier selain mengambil foto fisik.

### 3.4. Penyempurnaan Modul Schedule Inbound Seller (DB 9)
* **Aturan Operasional Cutoff Pukul 20.00 WIB:**
  * Pendaftaran sebelum jam 20.00 WIB $\rightarrow$ tanggal kedatangan paling cepat adalah **H+1** (besok).
  * Pendaftaran mulai jam 20.00 WIB $\rightarrow$ kuota H+1 ditutup, tanggal paling cepat bergeser ke **H+2** (lusa).
  * Larangan mutlak memilih tanggal hari berjalan (*same-day*) maupun tanggal lampau.
  * Lompatan otomatis (*auto-skip*) pada Hari Minggu dan Hari Libur Nasional resmi Indonesia.
  * Konsistensi aturan 100% pada form pendaftaran, fitur drag & drop pergeseran tanggal, dan modal Reschedule.
* **Multi-Chip Tag Input:**
  * Mendukung input lebih dari 1 nomor untuk **No. ASN / IN** dan **No. PO (Purchase Order)** dalam bentuk tag chip interaktif.
* **Restrukturisasi Kolom Tabel Jadwal:**
  * Label kolom disederhanakan menjadi **"NAMA SUPPLIER"**.
  * Kolom status dan akurasi disatukan secara proporsional menjadi **"STATUS JADWAL"** dengan format stacked atas-bawah.
  * Pelebaran kolom catatan keterangan agar nyaman dibaca.
* **Proteksi Status Selesai:**
  * Jadwal dengan status **Done** atau **Reschedule** otomatis menonaktifkan dan menyembunyikan tombol Edit Jadwal dan Reschedule.

### 3.5. Standarisasi Status Akurasi Kedatangan
* Menggantikan istilah lama (*Telah Dijadwalkan*, *Armada Diluar Jadwal*) menjadi status baku yang komunikatif:
  * **"Ada di Jadwal"**: Armada datang sesuai registrasi reservasi inbound.
  * **"Tidak Ada di Jadwal"**: Armada datang langsung tanpa reservasi inbound terlebih dahulu.
* Integrasi status akurasi di seluruh antarmuka: Tabel Monitoring Antrian, Kalender Harian/Mingguan/Bulanan, Tabel Jadwal Inbound, dan Filter Status Independen.

### 3.6. Redesain Kalender Interaktif Chamfer Terukur & Padding Tuning
* Menyesuaikan kelengkungan kartu kalender menjadi **`rounded-xl` / 12px** (*anti-chamfer*), menghilangkan kesan sudut terlalu membulat yang memakan ruang.
* Mengatur padding internal yang lega dan proporsional **`14px 16px`** (`p-3.5 sm:p-4`) agar teks tidak terjepit ke border.
* Animasi mikro-interaksi halus saat kartu disentuh/hover pada mode Daily, Weekly, dan Monthly.

### 3.7. Pemisahan Hak Akses Mandiri pada Menu Antrian Aktif (Role Management)
* Pemisahan izin di matriks RBAC:
  1. **`canEditActiveVehicle` (Edit Data Antrian):** Mengizinkan pengeditan data teks armada (nopol, supir, vendor, supplier, jenis armada).
  2. **`canEditActiveVehiclePhoto` (Edit Foto Antrian):** Mengizinkan pengambilan ulang bukti foto Gate-In via modal Bukti Foto Gate-In.
* Menghilangkan tombol ambil ulang foto di kartu armada utama untuk mencegah redundansi tombol, dan memindahkannya ke dalam modal Bukti Foto Gate-In.

### 3.8. Lonceng Notifikasi & Modal Rincian Aktivitas Text-Only
* Penempatan adaptif lonceng notifikasi (dropdown desktop vs fixed modal mobile).
* Rincian log interaktif saat baris notifikasi diklik: menyajikan data lengkap staf, waktu WIB, nomor antrian, nopol, status gate, dan status bongkar dalam format **murni tulisan (text-only)** tanpa muatan foto demi efisiensi kuota.

### 3.9. Standarisasi Hak Cipta & Footer
* Hak cipta diperbarui menjadi: **`© 2026 Delva Gestio. All rights reserved.`**
* Kredit footer diselaraskan menjadi: **`Created by Delva Gestio`**.

### 3.10. Perbaikan Logic & Sinkronisasi Atomik `daily_queue_sequence` DB 1 (12 November 2026)
* **Perbaikan Kode Lokal (Sudah di-build ke `dist/`, BELUM di-deploy ke `imsoxycom.web.app`):**
  * Menjadikan node `/oxygen_bekasi/daily_queue_sequence/{YYYY-MM-DD}` di DB 1 sebagai sumber otoritatif sequence antrian harian cloud dengan alokasi atomik berbasis Firebase `ETag` (`If-Match`) di `allocateNextDailyQueueNumberFromCloud` (`public/db.js`).
  * Mencegah `updateCloudMeta` rutin (QC bongkar, Admin SJ, FU Seller, edit kendaraan) menimpa `meta.maxDailySeqVal` dari `localStorage` perangkat lain yang belum tersinkron pasca penghapusan antrian.
  * Menambahkan `reconcileDailyMaxSeqFromCloud` di `public/queue-seq.js` dan memanggilnya pada `checkMetaAndSyncSilent`, `pullFromCloudSilent`, serta menyinkronkan `daily_queue_sequence` pada `deleteMultipleRecordsFromDBAndCloud`, `resetSpecificCloudDatabase('db1')`, dan `clearAllQueueData`.
  * Memperbarui `handleInboundSubmit` di `public/ops.js` agar mengalokasikan nomor antrian secara atomik saat submit (`isNewGateIn: true`), serta menaikkan cache-buster skrip ke `?v=1.5.5-v189` di `index.html`.
* **Perbaikan Data Produksi Firebase RTDB `2026-11-12`:**
  * Penyesuaian batch 1 (14:13 WIB): `007..011` $\rightarrow$ `006..010` (`INB-1794461681093` s/d `INB-1794465235990` + jadwal `SCH-1794395654801` & `SCH-1794395683953`).
  * Penyesuaian batch 2 (16:11 WIB): `INB-1794474173268` (`PT. MEISHANG KOSMETIK INDONESIA`) dan `SCH-1794303128442` diperbaiki dari `014` $\rightarrow$ `013` setelah antrian `011` (`PT BUANA INTIPRIMA`) & `012` (`PT AKASHA WIRA INTERNASIONAL`) masuk berurutan, sehingga urutan `2026-11-12` menjadi lengkap **`001` s/d `013`**, `daily_queue_sequence/2026-11-12.last_sequence = 13`, dan `meta.maxDailySeqVal = 13` (dengan `lastAction: "SINGLE_DELETE"`, `lastRecordId: ""` agar browser aktif versi lama ikut mereset `localStorage`-nya).
* **Catatan Penting Lintas Device (Handover Context):**
  * Selama `npm run deploy` belum dijalankan ke Firebase Hosting (`imsoxycom.web.app`), browser operator yang masih memuat skrip lama dapat kembali menulis nilai `localStorage` lamanya ke `meta.json` saat melakukan `SINGLE_UPDATE` (unloading/SJ/FU).
  * Segera setelah siap merilis pembaruan frontend ke production, jalankan `npm run build && firebase deploy --only hosting` (atau `npm run deploy`) agar bug penimpaan `maxDailySeqVal` berhenti permanen di seluruh perangkat.

### 3.11. Perbaikan Error Console Browser: TDZ `remoteQueueTs`, CORS API Hari Libur, & Quota BA Inbound (12 November 2026)
* **Fix `ReferenceError: Cannot access 'remoteQueueTs' before initialization` (`public/db.js`):** Memindahkan deklarasi `remoteQueueTs`, `localQueueTs`, `isAfterDeleteOrClear`, dan `remotePointerChanged` sebelum blok `if (remoteMeta.maxDailySeqDate)` di `checkMetaAndSyncSilent`.
* **Fix CORS & 402 `day-off-api.vercel.app` (`public/schedule-inbound.js`):** Mengganti endpoint `https://day-off-api.vercel.app/api` (yang mengalami `402 Payment Required / DEPLOYMENT_DISABLED` tanpa header CORS) dengan sumber JSON statis ramah-CORS `https://raw.githubusercontent.com/guangrei/APIHariLibur_V2/main/holidays.json` beserta deduplikasi fetch lintas tahun.
* **Fix `QuotaExceededError` `oxy_local_ba_inbound_v150` (`public/core.js`, `public/db.js`):** Menambahkan object store `app_cache` pada `OxygenInboundLocalDB` (`DB_VERSION = 2`) untuk menyimpan cache penuh dokumen BA Inbound beserta foto base64 di IndexedDB, serta membersihkan/membatasi fallback `localStorage` hanya versi tanpa foto (`stripBaPhotosForLocalCache`).
* **Cache Busting & Build:** Menaikkan versi skrip `core.js`, `db.js`, dan `schedule-inbound.js` ke `?v=1.5.5-v190` di `index.html`, serta melakukan build ulang `dist/` (`npm run build`) dan verifikasi penuh `npm test` (1.531/1.531 lulus).

### 3.12. Konsolidasi Eksklusif Seluruh File Dokumentasi ke Folder `AI-Brain/` (12 November 2026)
* Memusatkan seluruh dokumentasi proyek `.md` (`PROJECT_IMS_RTDB.md`, `CURRENT_TASK_RTDB.md`, `DECISIONS_RTDB.md`, `GEMINI_RTDB.md`, `RELEASE_NOTES_RTDB.md`, `PANDUAN_SETUP_GDRIVE_RTDB.md`) secara eksklusif di dalam folder `AI-Brain/`.
* Menghapus file `.md` yang tercecer di root direktori maupun di `google-apps-script/` agar struktur folder proyek bersih (*clean & tidy*).
* Menyesuaikan rujukan path dokumentasi pada `tests/qa-audit-v153.test.cjs`, `index.html`, dan `AI-Brain/GEMINI_RTDB.md` agar akses dokumentasi hanya melalui folder `AI-Brain/`.

### 3.13. Audit Kualitas Kode & Penyempurnaan Sinkronisasi 11-DB (13 November 2026)
* **Fix Rekonsiliasi Lokal Schedule & Inbound (`public/schedule-inbound.js`):** Memperbaiki penyimpanan lokal pada `reconcileScheduleAndInboundRecords` agar menulis perubahan `scheduleId` ke IndexedDB (`putLocalRecordsNoReload`) dan fallback `'oxy_fallback_queues'` tanpa memicu `ReferenceError: STORAGE_KEY is not defined`.
* **Penyempurnaan Lazy-Load Foto FU Seller DB 11 & Sinkronisasi Meta (`public/db.js`):**
  * Memisahkan blok lazy-load foto bukti FU Seller DB 11 pada `ensureRecordPhotosLoaded` agar tetap memuat foto kendala dari DB 11 meskipun armada belum memiliki foto proses bongkar di DB 5.
  * Menambahkan pemanggilan `loadFuSellerFromDB11` saat inisialisasi awal (`initCloudSync`), saat perangkat bangun dari mode tidur (`resumeCloudSyncAfterWake`), dan saat pembersihan cache (`clearApplicationCache`), serta menyinkronkan timestamp `masterSkuUpdatedAt`, `scheduleUpdatedAt`, dan `fuSellerUpdatedAt` pada `localCloudMeta`.
  * Melengkapi pembersihan state `fuSellerCase` dan properti FU Seller saat reset bongkar/reset DB 3, pembersihan key `NOTIFICATIONS_STORAGE_KEY` saat reset DB 7, serta pemulihan penuh koleksi 11-DB pada fitur Restore JSON.
* **Pembersihan Duplikasi Properti Role & Animasi Lonceng Notifikasi (`public/core.js`, `public/speaker-alert.js`):** Menghapus deklarasi properti ganda pada `INITIAL_ROLES` dan memperbarui selektor ikon lonceng header (`.material-symbols-outlined`) agar animasi visual lonceng aktif saat pengumuman suara antrian diputar.
* **Cache Busting & Verifikasi:** Menaikkan versi cache-buster skrip ke `?v=1.5.5-v191` di `index.html`, melakukan build produksi (`npm run build`), dan memverifikasi seluruh 1.531 skenario pengujian otomatis (`npm test`) lulus 100%.

### 3.14. Upgrade v1.5.6: Klaster DB 12 (Template PO / Create PO) & Menu Feedback Inbound Multi-Ticket Group Chat (DB 11) (14 November 2026)
* **Upgrade Versi Global (`1.5.5` $\rightarrow$ `1.5.6`) & Arsitektur 12-Cluster RTDB:**
  * Menambahkan klaster **DB 12 (`https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app`)** di `public/core.js`, `public/db.js`, `index.html` (`#viewCloudDb`), dan `google-apps-script/Code.gs`.
  * Memperbarui seluruh label `11 RTDB` / `11 DB` / `11 Cluster` menjadi `12` di seluruh antarmuka, status sinkronisasi, notifikasi, dan dokumentasi, serta menaikkan cache-buster skrip ke `?v=1.5.6-v192`.
* **Fitur 1 — Template PO / Create PO untuk Driver Supplier (DB 12):**
  * Menambahkan menu **Template PO (Create PO)** (`#viewCreatePo`) serta integrasi langsung dari form & detail **Schedule Inbound (DB 9)** untuk auto-fill No. PO/ASN, Tanggal Kedatangan, Nama PT Supplier, dan Nama Brand.
  * Menyediakan 2 mode input item SKU: **Bulk Upload Excel/CSV** (`Template_Upload_PO.xlsx` sheet `IMPORT`: `SKU Produk | Qty | Base Price | Tanggal Kadaluarsa`) dan **Input Manual 1 per 1** dengan live auto-suggest Master SKU (DB 8).
  * Menerapkan **Validasi Penolakan Ketat terhadap Master SKU (DB 8)**: menolak penyimpanan penuh bila ada `SKU Produk` yang belum terdaftar di DB 8 atau memiliki `skuDeskripsi` kosong, serta menampilkan modal daftar nomor baris + SKU yang wajib dilengkapi terlebih dahulu.
  * Membangun generator PDF `Template_PO.pdf` (`jsPDF` + `jspdf-autotable`) dengan layout A4 portrait padat (`10mm` margin), header kiri logo Oxygen + `PT TIRTA MAKMUR GEMILANG`, header kanan `PURCHASE ORDER & RECEIVING (ASN)` + kotak `SUPPLIER:`, banner navy `NO. PO / ASN`, tabel 5 kolom, baris `TOTAL KESELURUHAN (QTY)`, dan **header tabel lanjutan cerdas anti-orphan** (hanya dicetak ulang di halaman 2+ bila masih ada baris item SKU; tidak pernah mencetak header tabel yatim di halaman tanda tangan/SOP).
* **Fitur 2 — Menu "Feedback Inbound" Multi-Ticket & Group Chat Multi-Role (DB 11):**
  * Menambahkan menu khusus **Feedback Inbound** (`#viewFeedbackInbound`) yang terintegrasi dua arah secara real-time dengan tombol `FU Seller` di **Proses Bongkar**.
  * Mendukung pembuatan banyak tiket kendala per armada (`#TKT-001`, `#TKT-002`...) dan ruang **Group Chat Multi-Role** per tiket di DB 11 (`fu_tickets`, `fu_messages`, `fu_photos`) lengkap dengan lampiran foto terkompresi.
  * Menambahkan 2 Role baru (`Leader Inbound` dan `BD Partnership`) serta 10 parameter izin granular baru di Role Management (`canViewCreatePo`, `canCreatePoManual`, `canBulkUploadPo`, `canEditDeletePo`, `canDownloadPdfPo`, `canViewFeedbackInbound`, `canCreateFuTicket`, `canReplyFeedbackChat`, `canCloseFuTicket`, `canDeleteFuTicket`).
  * Memverifikasi seluruh **1,546 skenario pengujian otomatis (`npm test`)** lulus 100% dan menyinkronkan build produksi `dist/` (`npm run build`).

### 3.15. Penyederhanaan Mobile UI (`< 1024px` Only) — Header, Sidebar Profil/Logout, & Posisi Speaker (17 November 2026)
* **Header Mobile (`header.oxygen-ribbon` di `index.html`):**
  * Menyembunyikan `#btnHeaderSidebarToggle` dan `#headerDesktopLogoutBtn` khusus mobile (`hidden lg:flex`), serta menyembunyikan `#headerUserDropdownWrapper` (`hidden`) sambil menyisakan hanya `#headerNotificationDropdownWrapper` (lonceng notifikasi dengan titik indikator merah & panel `fixed inset-x-2`) di pojok kanan atas mobile (`h-14`).
  * Desktop (`>= 1024px`) tetap identik 100% dengan tombol hamburger, tab workspace, Help, dan Logout header.
* **Sidebar Mobile Drawer Footer (`#appSidebar`, `public/core.js`, `public/auth.js`):**
  * Memindahkan `#cloudStatusRow` + `#cloudStatusBadgeMenu` (*DB Cloud Sync*) ke dalam footer sidebar (`lg:hidden`) tanpa menduplikasi ID sehingga `updateCloudBadge()` di `db.js` tetap sinkron.
  * Mengaktifkan `#sidebarUserAccountWrap` (avatar, nama, role) sebagai tombol klik untuk membuka menu Profil Saya (`switchTab('account')`) dan menutup drawer (`closeSidebarExplicit()` pada `< 1024px`), serta menambahkan `#btnSidebarMobileLogout` (`lg:hidden`, ikon `logout`, aksen rose) di sebelah kanan area profil yang memanggil `handleLogout()`.
  * Menjaga `initSidebarTouchSwipeGesture()`, `handleSidebarOutsideClick()`, `updateDesktopSidebarLayout()`, dan null-safety `renderHeaderUserStatus()` tetap solid tanpa error saat elemen header mobile disembunyikan.
* **Tombol "Suara" (`public/speaker-alert.js` & `public/styles.css`):**
  * Mengganti inline `style.cssText` menjadi class CSS `.oxy-speaker-control` dengan media query `@media (max-width: 1023.98px)` (`bottom: calc(64px + env(safe-area-inset-bottom, 0px) + 10px)`, `z-index: 35` di bawah `#mobileBottomNav` `z-[38]` & modal `z-[60]+`, serta tampilan pill compact) sementara desktop (`>= 1024px`) tetap `bottom: 24px`.
* **Verifikasi & Cache-Busting:** Menaikkan cache-buster ke `?v=1.5.7-mob1` untuk `styles.css`, `core.js`, `auth.js`, dan `speaker-alert.js` di `index.html`, menambahkan `tests/qa-mobile-ui.test.cjs` ke `npm test`, memverifikasi di Chromium headless pada viewport `360×800`, `390×844`, `412×915`, dan `1440×900`, serta membangun `dist/` (`npm run build`) dan menjalankan seluruh suite `npm test` (1,570 skenario lulus 100%).

### 3.16. Tampilan Mobile Compact Menu "Input Antrian Inbound" (`#viewInputSecurity`, `< 640px` / `< 1024px`) (17 November 2026)
* **Header & Grid Form Compact (`index.html`, `public/styles.css`):**
  * Memadatkan header form navy (`px-3 py-2.5 sm:px-5 sm:py-4`) menjadi 1 baris ringkas dengan `#badgeNextQueue` sejajar di kanan, serta mengubah body `#formSecurityInbound` menjadi `p-3 sm:p-5 space-y-2.5 sm:space-y-4` dengan field berpasangan (`Status Armada` + `Security On-Duty`, `Nomor Antrian` + `Plat Nomor`, `Nama Driver` + `Nomor HP Driver`) ke `grid-cols-2 gap-2 sm:gap-3.5`.
  * Tinggi input/select mobile diset `37px` (`min-height: 36px`, `font-size: 13px` via CSS `@media (max-width: 639.98px) #formSecurityInbound`) agar ramah sentuhan dan mencegah auto-zoom iOS, sementara desktop (`sm:` / `lg:`) kembali 100% ke ukuran & tata letak semula.
* **Area Foto & Sticky Submit Button:**
  * Menyejajarkan tombol `Kamera` (`capture="environment"`) dan `Pilih dari Galeri` menjadi satu baris (`grid-cols-2 gap-2`), meringkas badge timestamp & tinggi thumbnail preview (`max-h-36 sm:max-h-64`).
  * Membuat wrapper tombol simpan `#inboundSubmitBar` menjadi `sticky bottom-16 lg:static` tepat di atas `#mobileBottomNav` (`btnSubmitInbound` tinggi `44px`) dengan mengubah kontainer luar dari `overflow-hidden` menjadi `overflow-x-clip lg:overflow-hidden` serta menggeser posisi `.oxy-speaker-control` saat form terbuka agar tidak bertumpuk.
* **Reduksi Tinggi Scroll & Verifikasi E2E:**
  * Tinggi `#viewInputSecurity` di viewport `390×844` turun dari `1172px` $\rightarrow$ `640px` (`-45.4%`), tinggi `<form>` turun dari `1045px` $\rightarrow$ `590px` (`-43.5%`), dan total tinggi halaman turun dari `1325px` $\rightarrow$ `844px` (`-36.3%`, langsung muat dalam 1 layar `390×844`).
  * Cache-buster `styles.css` dinaikkan ke `?v=1.5.7-mob2`, seluruh 32 ID & handler `ops.js` diverifikasi utuh termasuk alur `Masuk`, `Keluar`, dan `Tolak` di `tests/qa-mobile-ui.test.cjs` serta pengujian Chromium pada `360×800`, `390×844`, `412×915`, dan `1440×900` (`npm run build` & `npm test`: **1,573/1,573 lulus 100%**).

### 3.17. Tampilan Mobile Ala Google Calendar untuk Menu "Schedule Inbound" (`#viewMonitorSchedule`, `< 640px` Only) (17 November 2026)
* **Default Mode Mobile & Header Collapsible (`public/schedule-inbound.js`, `index.html`, `public/styles.css`):**
  * Memulai kalender pada mode `'DAILY'` fokus hari ini hanya pada inisialisasi pertama di `< 640px` (`window.matchMedia('(max-width: 640px)')`) via `initScheduleInboundView()`, tanpa menimpa pilihan mode eksplisit user (`_scheduleCalendarUserPickedMode`) dan tetap mempertahankan `'WEEKLY'` di desktop.
  * Membungkus toolbar mode (`Hari | Minggu | Bulan` `h-[30px]` di mobile), pencarian `#monitorScheduleSearchInput`, date picker `#scheduleCalendarJumpDate`, `#btnCalNewSchedule`, dan `#scheduleCalendarStatusFilterBar` ke panel `#scheduleSearchFilter` (`.compact-filter-panel`) yang terikat ke `#mobileScheduleFilterToggle` (`toggleCompactFilter('schedule')`, default collapsed di mobile) serta menambahkan bar 1 baris `#scheduleMobileSlimHeader` (`[‹] [Judul Periode] [›] [Hari Ini] [Filter] [+]`) dengan sinkronisasi RBAC `#btnCalNewScheduleMobile` di `auth.js` & `schedule-inbound.js`.
  * Mereset `#scheduleSearchFilter.compact-filter-panel` menjadi `position: static; overflow: visible` pada `>= 640.02px` via `public/styles.css` agar dropdown & aliran desktop tidak berubah sedikit pun.
* **Daily, Weekly 7-Day Strip, Monthly Dot-Grid, Swipe Gesture & Stacked Table (`public/schedule-inbound.js`, `index.html`):**
  * **Daily (`< 640px`):** Agenda rapat Google Calendar Schedule view (`renderMobileScheduleAgendaHtml()`, tinggi kartu `min-h-[44px]`, no. PO/antrian, supplier, brand, qty, badge status, quick PDF) dan baris kosong ringkas `"Tidak ada jadwal"`.
  * **Weekly (`< 640px`):** Strip 7 hari `Sen–Min` dengan lingkaran biru solid (`#0077d8`) untuk hari ini, navy (`#1d236e`) untuk tanggal fokus terpilih, titik status berwarna, tap tanggal tetap di mode `'WEEKLY'` via `selectMobileScheduleFocusDate()`, dan swipe kiri/kanan via `initScheduleGridSwipeGesture()`.
  * **Monthly (`< 640px`):** Grid 7 kolom rapat (`h-[44px]` per sel, filler luar bulan `opacity-40`, Minggu/libur merah, maks 2–3 titik status `4px` atau `+N`) dengan agenda scrollable di bawah kalender & swipe kiri/kanan bulan.
  * **Tabel Jadwal Inbound (`#scheduleTableSection`):** Header gradien ringkas (`p-2.5 sm:p-5`), grid filter 12-kolom presisi tanpa potongan teks, `#scheduleReportMobileList` (`sm:hidden`) berisi stacked 2-line cards dengan tombol aksi (`Export PDF`, `Buat PO`, `Edit`, `Detail`), serta jarak aman bawah `pb-20 sm:pb-0` pada `#viewMonitorSchedule`.
* **Verifikasi & Cache-Busting:** Menaikkan cache-buster ke `?v=1.5.7-mob3` (`styles.css`, `auth.js`, `schedule-inbound.js`), menambahkan `tests/qa-mobile-schedule.test.cjs` ke `package.json`, memverifikasi di Chromium headless pada viewport `360×800`, `390×844`, `412×915`, dan `1440×900` dengan nol overflow dan paritas desktop 100%, serta menyinkronkan `dist/` (`npm run build` & `npm test`).

### 3.18. Desain Ulang Tampilan Mobile Popup Input Jadwal (`#scheduleInputModal`) & Popup Upload/Buat Template PO (`#createPoFormModal`, `#createPoSkuRejectModal`, `#createPoPdfPreviewModal`) (`< 640px` Only) (19 November 2026)
* **Popup 1 — Form Input Jadwal Inbound (`#scheduleInputModal` di `index.html`, `public/styles.css`, `public/schedule-inbound.js`):**
  * Memindahkan `#scheduleInputModal` keluar dari `<main id="mainAppContent">` ke tepat sebelum `#scheduleDetailModal` agar `z-[70]` tidak lagi tertindih `<header.oxygen-ribbon z-50>` maupun `#mobileBottomNav z-[38]`.
  * Menerapkan bottom-sheet (`items-end sm:items-center`, `max-h-[94dvh]`), header sticky tipis (`subtitle` `hidden sm:block`, close button `36px` + `aria-label`), Akun 1-baris chip `#inputScheduleUser`, helper tanggal 1 baris mobile, 2-tab pill switcher `No. ASN / IN` vs `No. PO` (`switchScheduleInputNumberTab()`, tetap `sm:grid-cols-2` di desktop), Brand + Qty `grid-cols-2`, textarea `#inputScheduleKeterangan` `rows="1"` auto-grow (`min-height: 44px` mobile via CSS agar 2 baris placeholder tidak terpotong), shortcut PO 1 baris, dan sticky safe-area footer (`44px`).
  * Mengukur penurunan `formScrollHeight` pada `390×844` dari `1058px` $\rightarrow$ `636px` (**-39.9%**, melewati target $\ge 35\%$), `viewportFitRatio` `1.25` $\rightarrow$ `0.75`.
* **Popup 2 — Template PO (`#createPoFormModal`, `#createPoSkuRejectModal`, `#createPoPdfPreviewModal` di `index.html`, `public/styles.css`, `public/schedule-inbound.js`, `public/core.js`):**
  * Menerapkan full-height sheet `100dvh` (`#createPoFormModal` & `#createPoPdfPreviewModal` dengan iframe `h-[calc(100dvh-52px)]`) dan bottom-sheet `92dvh` (`#createPoSkuRejectModal`).
  * Membagi form menjadi 4 langkah visual: Info PO collapsible (`syncCreatePoInfoCollapseState()` auto-collapse hanya saat `<= 639.98px` & ke-4 field terisi, auto-expand sebelum validasi `.focus()`, serta `lg:order-1..4` mempertahankan urutan desktop), segmented switcher Upload `.xlsx` vs Manual SKU tanpa `min-w-[300px]` di mobile, dropzone Bulk 1 baris + chip `[Ganti]`/`[Hapus]`, panel Manual SKU (`grid-cols-12` sehingga `Exp Date` `col-span-5` nyaman tanpa menumpuk ikon kalender, dropdown `max-h-44` otomatis tertutup usai pilih saran, tombol `Tambah` `min-h-[40px]`), daftar draft dual-layout (`#createPoDraftItemsMobileList` kartu compact `sm:hidden` + tabel desktop `hidden sm:block`), sticky footer dengan badge ringkasan `#createPoFooterMobileRowsBadge`/`#createPoFooterMobileQtyBadge` & tombol `44px`, `#createPoSkuRejectMobileList` kartu compact, dan penanganan `Escape` bertingkat di `public/core.js`.
* **Verifikasi & Cache-Busting:** Menaikkan cache-buster ke `?v=1.5.7-mob4` (`styles.css`, `core.js`, `schedule-inbound.js`), menambahkan `tests/qa-mobile-modals.test.cjs` ke `package.json`, menjalankan verifikasi Chromium (`360×800`, `390×844`, `412×915`, `1280×800`) + seluruh alur E2E + `npm run build` & `npm test` (**8 suites / 1,597 skenario lulus 100%**).

### 3.19. Redesain Mobile Popup Rincian Jadwal Inbound (`#scheduleDetailModal`) & Tab Live Monitoring Mobile (`#monitorMobileTabBar` + Visibilitas Kartu KPI/SLA) (`< 640px` Only) (19 November 2026)
* **Tugas 1 — Popup Rincian Jadwal Inbound (`#scheduleDetailModal` di `index.html` & `public/schedule-inbound.js`):**
  * Mengubah `#scheduleDetailModal` menjadi bottom-sheet mobile (`items-end sm:items-center p-0 sm:p-5`, dialog card `rounded-t-2xl rounded-b-none sm:rounded-2xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden`).
  * Menerapkan header bergradien Oxygen (`from-[#1d236e] via-[#1a3285] to-[#0077d8] px-3.5 py-2.5 sm:px-5 sm:py-4`) dengan tombol Exit (`X`) compact `36×36px` (`w-9 h-9 sm:w-8 sm:h-8`, `fa-xmark`, `aria-label="Tutup Detail Jadwal Inbound"`).
  * Memadatkan body scrollable (`p-3 sm:p-5 space-y-2.5 sm:space-y-3.5 overflow-y-auto flex-1 min-h-0 overscroll-contain`): Baris 1 (Tanggal Kedatangan + PO Release, Nama Brand, Estimasi Qty Inbound) menjadi 3 kolom sejajar di mobile (`grid-cols-3 gap-1.5 sm:gap-3`), Baris 2 (Nomor ASN / No. IN & Nomor PO) 2 kolom seimbang (`grid-cols-2 gap-2 sm:gap-3`), serta kartu Keterangan, Status, Notice Lock (`#schedModalRescheduleLockNotice`), Koneksi Armada (`#schedModalConnectionContainer`), dan Panel Reschedule (`#schedModalReschedulePanel`) yang ringkas di mobile.
  * Menambahkan sticky footer ber-safe-area (`pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:pb-3`) dengan tombol aksi `min-h-[38px]` (`#btnSchedModalCreatePo`, `#btnSchedModalEdit`, `#btnSchedModalReschedule`, `#btnSchedModalDelete`) dan `Tutup`, sambil menjaga seluruh 25 ID & tampilan desktop (`>= 640px`) 100% utuh.
* **Tugas 2 — Penamaan Tab Mobile Live Monitoring (`#monitorMobileTabBar`) & Konsolidasi Visibilitas Kartu KPI/SLA (`index.html`, `public/auth.js`, `public/monitor.js`, `public/styles.css`):**
  * Memperbarui label pill tab pada `#monitorMobileTabBar` menjadi: **`Tabel Monitoring`** (`#mobTabBtn_table` + `#mobTabBadge_table`), **`Performance SLA`** (`#mobTabBtn_pie` + `#mobTabBadge_pie`), **`Traffic Inbound`** (`#mobTabBtn_bar`), dan **`Antrian Aktif`** (`#mobTabBtn_ticker` + dot ping hijau + `#mobTabBadge_ticker`), serta mempertahankan `#mobTabBtn_metrics` untuk fallback RBAC.
  * Memperbarui `switchMobileMonitorTab(tabKey)` di `public/auth.js` agar pada layar mobile (`< 640px`) `#monitorMetricsSection` (4 kartu ringkasan trafik armada) dan `#monitorSlaBreakdownSection` (4 kartu SLA: `#cardSlaAntrianBox`, `#cardSlaBongkarBox`, `#cardSlaArmadaBox`, `#cardSlaFuSellerBox`) **hanya ditampilkan** saat tab aktif adalah **`Performance SLA`** (`activeMobileMonitorTab === 'pie' || activeMobileMonitorTab === 'metrics'`) bersama Pie Chart (`#monitorPieChartCard`), dan disembunyikan via `.mobile-kpi-hidden` (`data-mobile-tab-hidden="true"`) saat tab aktif adalah `Tabel Monitoring` (`'table'`), `Traffic Inbound` (`'bar'`), atau `Antrian Aktif` (`'ticker'`). Pada Desktop (`>= 640px`), `.mobile-kpi-hidden` tidak berlaku sehingga seluruh kartu metrik, 4 kartu SLA, grafik, dan tabel tampil bersamaan secara permanen.
* **Verifikasi & Cache-Busting:** Menaikkan cache-buster ke `?v=1.5.7-mob5` (`styles.css`, `core.js`, `auth.js`, `schedule-inbound.js`), memperluas `tests/qa-mobile-modals.test.cjs` menjadi 16 skenario komprehensif, memverifikasi visual & DOM via Chromium headless pada `360×800`, `390×844`, `412×915`, dan `1280×800` (`scrollWidth <= clientWidth`), serta menjalankan `npm run build` (`dist/index.html 553.17 kB`) dan `npm test` (**8 suites / 1,601 skenario lulus 100%**).

### 3.20. Penggantian Kartu Metrik Waiting Feedback dengan Akurasi Jadwal (Ada di Jadwal & Tidak Ada di Jadwal) pada Desktop dan Mobile (19 November 2026)
* **Konteks & Latar Belakang:**
  * Pengguna meminta agar kartu metrik ke-4 pada baris SLA breakdown (`#cardSlaFuSellerBox` sebelumnya "Waiting Feedback" / "Follow Up Seller/BD") diganti dengan metrik **Akurasi Jadwal** (diselaraskan dari label awal Kesesuaian Jadwal menjadi **AKURASI JADWAL** sesuai standar ADR-011): armada yang datang **Ada di Jadwal** dan **Tidak Ada di Jadwal**, yang berlaku baik pada tampilan **Desktop** maupun **Mobile**.
* **Pembaruan Markup & Interaktivitas Filter (`index.html`, `public/monitor.js`, `public/styles.css`):**
  * Mempertahankan ID kontainer `#cardSlaFuSellerBox` agar kompatibel dengan otorisasi RBAC (`perm.canViewMonitorSlaFuSeller`), styling CSS, dan test suite yang ada.
  * Mengubah judul kartu menjadi **`AKURASI JADWAL`**, mengganti ikon menjadi `<i class="fa-solid fa-calendar-check"></i>` dengan aksen tema Oxygen biru (`bg-sky-50 border-sky-100 text-[#0077d8]`).
  * Sub-kartu kiri (Biru Langit): `onclick="handleInteractiveMetricClick('SLA', 'IN_SCHEDULE')"` berlabel `Ada di Jadwal` dengan elemen nilai `#slaCardScheduleMatched`.
  * Sub-kartu kanan (Amber): `onclick="handleInteractiveMetricClick('SLA', 'OUT_OF_SCHEDULE')"` berlabel `Tidak Ada di Jadwal` dengan elemen nilai `#slaCardScheduleUnmatched`.
  * Teks footer kartu: `Armada datang sesuai vs di luar jadwal`.
  * Menambahkan opsi filter `<option value="IN_SCHEDULE">Ada di Jadwal Inbound</option>` dan `<option value="OUT_OF_SCHEDULE">Tidak Ada di Jadwal Inbound</option>` pada dropdown `#filterSla`.
* **Kalkulasi & Filtering Runtime (`public/monitor.js`):**
  * Di dalam `renderMonitoringDashboard()`: Menghitung armada yang datang sesuai vs di luar jadwal secara akurat (`schedMatched` dan `schedUnmatched`) menggunakan `isRecordInSchedule(r)` dari seluruh `scopedRecords` (termasuk armada yang berstatus `Tolak` jika memiliki jadwal kedatangan) dan memperbarui `#slaCardScheduleMatched` serta `#slaCardScheduleUnmatched`.
  * Di dalam `getFilteredRecordsForTable()`: Menerapkan filter `IN_SCHEDULE` (`!isRecordInSchedule(r) => false`) dan `OUT_OF_SCHEDULE` (`isRecordInSchedule(r) => false`) sehingga klik interaktif pada sub-kartu langsung memfilter daftar tabel antrian secara instan.
* **Verifikasi, Cache-Buster & Build:**
  * Menaikkan cache-buster ke `?v=1.5.7-mob6` (`styles.css`, `core.js`, `auth.js`, `schedule-inbound.js`).
  * Menambahkan uji unit & VM `tests/qa-mobile-modals.test.cjs` (total 17 skenario).
  * Menjalankan build `npm run build` (`dist/index.html 553.40 kB`) dan test otomatis `npm test` (**8 suites / 1,602 skenario LULUS 100%**).
  * Mengambil screenshot bukti visual headless Chromium Desktop (`phase1-sched-card-desktop-1280.png`) dan Mobile (`phase1-sched-card-mobile-390.png`).

---

## 4. Tugas yang Sedang Berjalan & Langkah Berikutnya (Current & Ongoing Tasks)

1. **Pemeliharaan Stabilitas Konektivitas SSE Multi-DB di Area Gudang:**
   * Menguji ketahanan koneksi EventSource `meta.json` terhadap fluktuasi sinyal Wi-Fi gudang dan hotspot security di pos gerbang luar.
   * Mengoptimalkan mekanisme *exponential backoff retry* pada koneksi realtime yang terputus.

2. **Optimalisasi Memori Cache IndexedDB untuk Skala Ribuan Record:**
   * Melakukan profiling konsumsi memori browser saat IndexedDB menampung riwayat data inbound lebih dari 3 bulan (ribuan transaksi armada).
   * Memastikan mekanisme paginasi dan filter tabel tetap instan tanpa lag di perangkat tablet Android operasional.

---
*Status Progres Proyek &bull; Inbound Management System (IMS) Oxygen Commerce &bull; Delva Gestio.*
