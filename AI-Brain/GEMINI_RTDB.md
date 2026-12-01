# GEMINI.md — Inbound Management System (Oxygen Commerce Warehouse)

Panduan arsitektur sistem, alur operasional, basis data Multi-DB Firebase, otentikasi & RBAC, serta pedoman pengembangan AI untuk **Google Antigravity (Gemini)**.

> **Tautan Terkait (Brain Graph):**  
> [[PROJECT_IMS_RTDB]] • [[CURRENT_TASK_RTDB]] • [[DECISIONS_RTDB]] • [[RELEASE_NOTES_RTDB]] • [[PANDUAN_SETUP_GDRIVE_RTDB]]

---

## 1. Ringkasan Eksekutif & Karakteristik Aplikasi

| Atribut | Keterangan |
| :--- | :--- |
| **Nama Aplikasi** | Inbound Management System (IMS) — Oxygen Commerce Warehouse Bekasi |
| **Versi Rilis** | `v1.5.6` |
| **Pengembang Asli** | Delva Gestio • Powered by AI |
| **Teknologi Utama** | Vanilla JavaScript Modular (ES6+), Tailwind CSS (v4 / CDN), HTML5, Canvas API |
| **Pustaka Eksternal** | Font Awesome 6.5.1, SheetJS (XLSX v0.18.5), jsPDF (v2.5.1) + AutoTable (v3.5.31), Web Speech API |
| **Hosting & Target** | Firebase Hosting (`imsoxycom`), Vite dev/build tooling |
| **Basis Data** | 12-Cluster Multi-Database Firebase Realtime Database (RTDB) + IndexedDB Local Cache |

> **Prinsip Dasar:** Aplikasi **TIDAK MENGGUNAKAN FRAMEWORK RUNTIME BERAT** (bukan React/Vue/Angular), melainkan Vanilla JavaScript modular murni yang di-bundle menggunakan Vite. Setiap perubahan harus menjaga pemisahan modul di folder `public/`.

---

## 2. Struktur Proyek & Peta Modul

```
inbound-management-system/
├── dist/                       # Output build produksi (100% identik dengan public/ saat dideploy)
├── node_modules/               # Dependensi lokal (Vite, esbuild, dll.)
├── public/                     # Source script modular & aset statis utama
│   ├── auth.js                 # Autentikasi, Role Management (9 Role), Matriks Hak Akses & Session
│   ├── boot-session.js         # Bootstrap pre-render & theme persistence
│   ├── core.js                 # Helper global, State, Helper functions, Modal/Tab, Notifikasi (DB7)
│   ├── db.js                   # 12-DB Firebase RTDB engine, SSE live stream, offline cache, sync 2 arah
│   ├── export.js               # Berita Acara (BA) Inbound, Template PO / Create PO (DB12), Export CSV/Excel & PDF Report
│   ├── master-sku.js           # Master SKU Gudang (DB8), kalkulasi CBM (m3), upload/template Excel
│   ├── monitor.js              # Dashboard Monitoring, visual chart, kalkulasi SLA, Photo Modal
│   ├── ops.js                  # Alur operasional: Input Antrian, Gate-In, Gate-Out, Bongkar QC, Feedback Inbound Multi-Ticket & Group Chat (DB11)
│   ├── queue-seq.js            # Engine nomor antrian harian (001, 002...), daily sequence lock
│   ├── schedule-inbound.js     # Input Schedule Inbound & Kalender Monitoring Harian/Mingguan/Bulanan (DB9) + Pintasan Create PO
│   ├── speaker-alert.js        # Audio alert, text-to-speech notifikasi suara armada (TTS)
│   ├── styles.css              # Custom styling, print media query & scrollbar CSS
│   └── *.png / *.jpg           # Aset grafis resmi Oxygen Commerce
├── AI-Brain/                   # Pusat Dokumentasi & Second Brain Vault (Seluruh file .md proyek)
│   ├── PROJECT_IMS_RTDB.md     # Arsitektur 12-DB RTDB, URL, kredensial, RBAC & alur operasional
│   ├── CURRENT_TASK_RTDB.md    # Status task berjalan & histori penyelesaian (v1.5.6)
│   ├── DECISIONS_RTDB.md       # Catatan Keputusan Arsitektural & Bisnis (ADR)
│   ├── GEMINI_RTDB.md          # Panduan AI Google Antigravity / Gemini (Dokumen Ini)
│   ├── RELEASE_NOTES_RTDB.md   # Catatan rilis resmi v1.5.6, v1.5.5 & v1.5.4
│   └── PANDUAN_SETUP_GDRIVE_RTDB.md # Panduan setup automated backup Google Drive
├── tests/
│   ├── qa-audit-v153.test.cjs  # Test suite audit komprehensif (350 checks automated QA end-to-end)
│   ├── qa-db11.test.cjs        # Test suite audit isolasi klaster DB 11 (27 checks)
│   ├── uat-1000-scenarios.test.cjs # Test suite simulasi UAT end-to-end (1,154 checks)
│   └── qa-v156.test.cjs        # Test suite QA v1.5.6: DB 12 Template PO & DB 11 Multi-Ticket Group Chat (15 checks)
├── index.html                  # Entry point HTML tunggal aplikasi
├── package.json                # Skrip & metadata npm
├── vite.config.ts              # Konfigurasi bundling Vite
└── firebase.json               # Konfigurasi hosting Firebase
```

---

## 3. Klaster Multi-Database Firebase RTDB (12-DB Split Architecture)

Aplikasi memecah beban data ke dalam **12 Firebase Realtime Database terpisah** untuk optimasi kuota dan performa (didefinisikan di `public/core.js` dan `public/db.js`):

| DB | Nama & Fungsi | URL Endpoint Default |
| :---: | :--- | :--- |
| **DB 1** | **Gate Text & Meta Coordinator**<br>Data antrian gerbang (teks), sequence harian, koordinasi SSE `meta.json` | `https://ims-oxy-db1-gate-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 2** | **Auth, Users & Roles**<br>Penyimpanan akun pengguna dan tabel hak akses Role Management | `https://ims-oxy-db2-auth-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 3** | **Unloading Progress & Qty**<br>Data proses bongkar, nama brand, koli, palet, pcs, SLA antrian & bongkar | `https://ims-oxy-db3-unloading-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 4** | **Storage Foto Gate**<br>Foto bukti Gate-In (Masuk) & Gate-Out (Keluar/Tolak) | `https://ims-oxy-db4-fotogate-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 5** | **Storage Foto Bongkar**<br>Foto Start Unloading, Finish Unloading, Total Barang, dan SJ/PO/DO | `https://ims-oxy-db5-fotobongkar-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 6** | **Rekap BA Inbound & SKU**<br>Dokumen Berita Acara (BA) Terima Kekurangan/Kelebihan & pemeriksaan SKU | `https://ims-oxy-db6-inbdtl-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 7** | **Log Aktivitas & Notifikasi**<br>Feed realtime log aktivitas sistem operasional (klik detail text-only) | `https://ims-oxy-db7-notifikasi-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 8** | **Master SKU Gudang (Warehouse Setup)**<br>Katalog SKU aktif gudang, berat gr, dimensi cm, kalkulasi CBM ($m^3$), FEFO/FIFO | `https://ims-oxy-db8-mastersku-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 9** | **Schedule Inbound Seller & Kalender Monitoring**<br>Jadwal kedatangan inbound seller, kalender Daily/Weekly/Monthly, & Tabel Reporting H+1 | `https://ims-oxy-db9-scheduleinb-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 10** | **Storage File PDF SJ/PO/DO**<br>Dokumen digital PDF Surat Jalan, Purchase Order, Delivery Order | `https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 11** | **Storage Log, Tiket & Group Chat Feedback Inbound (FU Seller/BD)**<br>Log riwayat multi-tiket kendala (`#TKT-001`..`#TKT-00N`), group chat multi-role (`fu_messages`), & bukti foto kendala (`fu_photos`) | `https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 12** | **Create PO / Template PO (Driver Supplier)**<br>Dokumen Purchase Order & Receiving (ASN) berbasis item SKU (auto-link DB 8) & cetak PDF formal (`po_templates`) | `https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app` |

### Path Prefix Data Cloud:
* Seluruh data disimpan di bawah prefix `/oxygen_bekasi/`.
* EventSource realtime mendengarkan: `${db1Url}/oxygen_bekasi/meta.json`.
* Jika `meta.json` berubah (`gateUpdatedAt`, `unloadingUpdatedAt`, `queuesUpdatedAt`), aplikasi otomatis menarik pembaruan data secara silent tanpa mereload halaman.

---

## 4. Siklus Hidup Alur Operasional (Operational Workflow)

1. **Gate-In (Security):**
   * Diinput di menu **Input Antrian** / Gate-In.
   * Mengambil nomor antrian unik harian via `queue-seq.js` (`001`, `002`, `003`...). Reset otomatis ke `001` setiap pergantian tanggal.
   * Mengambil Foto Gate-In (Kamera / Galeri) dengan watermark otomatis Canvas: `OXYGEN COMMERCE WH BEKASI • GATE-MASUK • TIMESTAMP: YYYY-MM-DD HH:mm:ss WIB`.
   * Status awal: `Masuk`. Tersimpan ke DB 1 (teks) dan DB 4 (foto). Audio alert berbunyi via `speaker-alert.js`.

2. **Proses Bongkar & QC (Role QC Inbound):**
   * Di menu **Proses Bongkar** (tab `unloading`).
   * **Foto 1 (Start Unloading):** Mengubah status menjadi `Sedang Dibongkar`.
   * **Foto 2 (Finish Unloading):** Diambil saat armada kosong.
   * **Foto 3 (Total Barang / Pallet):** Diambil bersama Foto 2.
   * Input nama brand & jumlah palet. Status menjadi `Finish Unloading QC`. Tersimpan ke DB 3 (teks) dan DB 5 (foto).

3. **Follow-Up Seller / Kasus Kendala (Opsional):**
   * Jika ada kendala, tombol FU Seller mencatat riwayat submission kasus kendala.
   * **Kategori Kendala FU:** `BARANG DAMAGE (BARANG TIDAK LAYAK JUAL)`, `BARANG NED (EXPIRED <=18 BULAN)`, `KEMASAN BERBEDA (KEMASAN LAMA/KEMASAN BARU)`, `KATEGORI LAINNYA`, serta `+ Tambah Kategori Baru...` (tersimpan ke preferensi sistem).
   * **Manajemen Multi-FU:**
     * Setiap submission memiliki timestamp Start FU dan Done Feedback mandiri.
     * Tombol **Done FU** pada masing-masing item memungkinkan menutup feedback kasus yang sudah selesai terlebih dahulu sementara kasus lain tetap gantung (*Waiting Feedback*).
     * Tombol **Selesai Seluruh FU** (Done Sekaligus) tetap tersedia untuk menutup multi-FU secara serentak.
     * Tombol **Hapus FU** memungkinkan membatalkan/menghapus baris kiriman FU tertentu.
     * **Aturan Database Cloud (DB 3):** Mencatat `waktuFuSeller` dari timestamp kiriman FU yang pertama, dan `waktuDoneFeedback` dari penyelesaian yang paling terakhir (saat seluruh kiriman telah selesai).
   * **Hapus & Ganti Gambar (Foto):** Tersedia tombol hapus gambar pada preview foto Gate-In/Gate-Out, slot Foto Proses Bongkar 1-4, serta foto pendukung modal FU Seller.

4. **Upload SJ / PO / DO & Total Pcs/Koli (Role Admin Inbound):**
   * Diinput oleh Admin setelah QC selesai bongkar.
   * **Foto 4 (SJ / PO / DO):** Upload dokumen dan input total Pcs serta Koli.
   * Mengubah status menjadi `Selesai Lengkap (QC + SJ/PO/DO)`.
   * Mencatat `waktuUploadSj` dan `adminSjOfficer`.

5. **Gate-Out (Security):**
   * Armada yang telah selesai atau ditolak melakukan checkout di pos gerbang.
   * Mengambil Foto Gate-Out dengan watermark Canvas: `GATE-KELUAR`.
   * Status armada berubah menjadi `Keluar`. Waktu keluar (`waktuKeluar`) tercatat.

6. **Berita Acara (BA) Inbound:**
   * Di menu **Data BA Inbound**.
   * Badge navigasi sidebar `#navBadgeBaInbound` menghitung dokumen BA pada cakupan **Hari Ini + Armada Aktif** (bukan akumulasi seluruh riwayat tanggal).
   * Filter default di menu Data BA Inbound menggunakan mode `DEFAULT_TODAY_PENDING` (Hari Ini + Armada Aktif) dan dapat diganti ke `ALL` (Semua Tanggal Inbound) kapan saja oleh operator.
   * Pembuatan Berita Acara fisik/SKU per supplier, nomor SJ, foto per SKU barang rusak/kurang/lebih, dan export PDF BA formal dengan tanda tangan digital.

7. **Schedule Inbound Seller & Monitoring Kalender (DB 9):**
   * Di menu **Input Jadwal Inbound** & **Monitoring Schedule Inbound**.
   * **Form Input Jadwal:** Tanggal Kedatangan, PT Supplier, Nama Brand, Qty Pcs, Keterangan, serta **Multi-Input Nomor ASN / No. IN** (dapat diinput lebih dari 1 tag chip) dan **Nomor PO** (dapat diinput lebih dari 1 tag chip).
   * Informasi *Role Akun* dan *Input Tanggal PO Release* telah ditiadakan sesuai spesifikasi terbaru.
   * **Aturan Cutoff Jam 20.00 WIB (8 Malam), Larangan Hari Berjalan & Hari Libur:**
     * **Larangan Hari Berjalan (Same-Day) & Tanggal Lampau:** Jadwal tidak dapat dibuat, dipindahkan (drag & drop), atau di-reschedule ke hari yang sedang berjalan (`target === today`) maupun tanggal lampau (`target < today`).
     * **Cutoff Pukul 20.00 WIB:**
       * Pendaftaran / pemindahan jadwal sebelum pukul 20.00 WIB (`< 20.00`) $\rightarrow$ tanggal kedatangan paling cepat adalah **H+1** (hari esok).
       * Pendaftaran / pemindahan jadwal mulai pukul 20.00 WIB (`>= 20.00`) $\rightarrow$ kuota H+1 ditutup, tanggal paling cepat bergeser ke **H+2** (lusa).
     * **Lompatan Hari Minggu & Libur Nasional:** Jika tanggal tercepat jatuh pada Hari Minggu atau Hari Libur Nasional resmi Indonesia, sistem otomatis melompat (*skip*) ke hari kerja aktif operasional berikutnya (Senin–Sabtu).
     * **Konsistensi Drag & Drop dan Reschedule:** Fitur pergeseran tanggal drag & drop pada kalender serta modal Reschedule wajib mematuhi aturan cutoff operasional yang identik.
   * Kalender interaktif (Daily/Weekly/Monthly) auto-link dengan Libur Nasional, Tabel Reporting H+1, dan ekspor Excel/CSV lengkap dengan kolom Nomor PO & Nomor ASN/IN.

8. **Template PO / Create PO (DB 12):**
   * Di menu **Template PO (Create PO)** atau melalui tombol pintasan langsung pada form/detail **Schedule Inbound (DB 9)**.
   * Mendukung **2 Mode Input Item SKU**: Bulk Upload Excel/CSV (`Template_Upload_PO.xlsx` sheet `IMPORT`: `SKU Produk | Qty | Base Price | Tanggal Kadaluarsa`) dan Input Manual 1 per 1 dengan auto-suggest Master SKU (DB 8).
   * **Validasi Ketat Auto-Link Master SKU (DB 8):** Jika terdapat SKU yang belum terdaftar di DB 8 atau `skuDeskripsi` kosong, penyimpanan ditolak penuh dan menampilkan modal daftar SKU + nomor baris yang wajib dilengkapi di Master SKU terlebih dahulu.
   * **Cetak PDF (`Template_PO.pdf`):** Layout A4 portrait padat (`10mm` margin), header kiri logo Oxygen + `PT TIRTA MAKMUR GEMILANG`, header kanan `PURCHASE ORDER & RECEIVING (ASN)` + kotak `SUPPLIER:`, banner navy `NO. PO / ASN`, tabel 5 kolom (`SKU / BARCODE | SKU DESKRIPSI | VARIAN | QTY | CHECK FISIK`), baris `TOTAL KESELURUHAN (QTY)`, serta **header tabel lanjutan cerdas anti-orphan** (hanya dicetak ulang di halaman 2+ bila masih ada baris item SKU; tidak pernah mencetak header tabel yatim di halaman yang hanya berisi SOP Gudang & tanda tangan Driver/Checker).

9. **Menu Feedback Inbound — Multi-Ticket & Group Chat (DB 11):**
   * Di menu khusus **Feedback Inbound** (`#viewFeedbackInbound`) dan terintegrasi dua arah dengan tombol `FU Seller` di **Proses Bongkar**.
   * Mendukung pembuatan banyak tiket kendala per armada (`#TKT-001`, `#TKT-002`, dst.) dan ruang **Group Chat Multi-Role** per tiket (`QC Inbound`, `Admin Inbound`, `Leader Inbound`, `Koordinator`, `Seller`, `BD Partnership`, `Superuser`) lengkap dengan lampiran foto terkompresi.
   * **Logika SLA Multi-Tiket:** `waktuFuSeller` diambil dari tiket pertama; selama masih ada tiket berstatus `Open` maka SLA tetap berjalan (`Waiting Feedback`); ketika seluruh tiket telah `Closed`, `waktuDoneFeedback` otomatis diisi dari waktu penutupan tiket paling terakhir.

---

## 5. Formula & Batasan SLA (Service Level Agreement)

Aplikasi memiliki aturan SLA baku yang **tidak boleh diubah formulanya**:
* **SLA Antrian (Max 2 Jam):**
  * Dihitung dari `waktuMasuk` sampai `waktuStartUnloading`.
  * $\le 2$ jam $\rightarrow$ **On-Time**. $> 2$ jam $\rightarrow$ **Late**. Wajib mengisi alasan keterlambatan antrian.
* **SLA Bongkar (Max 4 Jam):**
  * Dihitung dari `waktuStartUnloading` sampai `waktuFinishUnloading`.
  * $\le 4$ jam $\rightarrow$ **On-Time**. $> 4$ jam $\rightarrow$ **Late / Delay**. Wajib mengisi alasan delay bongkar.
* **SLA Turnaround Armada (Max 16 Jam):**
  * Dihitung dari `waktuMasuk` sampai armada `waktuKeluar`.
  * $\le 16$ jam $\rightarrow$ **On-Time**. $> 16$ jam $\rightarrow$ **Late**.

---

## 6. Autentikasi & Role-Based Access Control (RBAC)

* **Akun Bawaan Utama:**
  * Username: `superuser`
  * Password: `123456`
  * Role: `Superuser`
* **Daftar Role Standar (9 Role):**
  1. `Superuser` (Akses penuh ke semua menu & pengaturan)
  2. `Koordinator` (Supervisi operasional, kelola akun, monitoring, Template PO, Feedback Inbound)
  3. `Leader Inbound` (Supervisi bongkar QC, BA, Master SKU, Template PO, Feedback Inbound & penutupan tiket)
  4. `Komandan Security` (Gate-In, Gate-Out, antrian)
  5. `Security` (Gate-In, Gate-Out)
  6. `QC Inbound` (Proses bongkar QC foto 1-3, palet, brand, BA, buat tiket & chat Feedback Inbound)
  7. `Admin Inbound` (Foto 4 SJ/DO, total pcs, total koli, BA, Template PO, Feedback Inbound, export report)
  8. `Seller` (Monitoring, Schedule Inbound, Template PO / Create PO, balasan chat Feedback Inbound)
  9. `BD Partnership` (Monitoring, Schedule Inbound, Template PO, balasan chat & penutupan tiket Feedback Inbound)

### Aturan Izin Tombol "Force Sync DB 2-Ways":
* Parameter izin: `canForceDb2Ways`.
* Default: **Hanya aktif pada role Superuser** (`true`), dan **tersembunyi (`false`) untuk seluruh role lainnya**.
* Pengaturan dapat diaktifkan / dinonaktifkan oleh Superuser sewaktu-waktu melalui menu **Role Management**.

### Aturan Izin Menu "Antrian Aktif Inbound":
* **Edit Data Antrian (`canEditActiveVehicle`):** Mengizinkan pengeditan data armada (nopol, supir, vendor, jenis armada).
* **Edit Foto Antrian (`canEditActiveVehiclePhoto`):** Mengizinkan pengambilan ulang foto Gate-In via modal Bukti Foto Gate-In.
* **Tampilan Tombol:** Kartu antrian aktif hanya menampilkan tombol "Bukti Foto Gate-In" dan "Edit Data" (jika diizinkan). Tombol ambil ulang foto tidak muncul di kartu armada antrian aktif, melainkan tersemat di dalam modal Bukti Foto Gate-In dan otomatis disembunyikan jika izin dinonaktifkan.

---

## 7. Fitur Lonceng Notifikasi & Detail Log Aktivitas

* **Penempatan Responsif:**
  * **Desktop:** Tampil di bawah tombol lonceng (`right-0 mt-2 w-96`).
  * **Mobile:** Memakai posisi `fixed inset-x-2 top-14 w-auto max-w-sm mx-auto` agar proporsional dan tidak pernah terpotong ke tepi layar.
* **Scrollable & Compact:** Container memakai `max-h-[62vh]` (mobile) / `max-h-84` (desktop) dengan padding ringkas.
* **Log Detail Modal (Text-Only):**
  * Setiap baris log aktivitas di lonceng notifikasi **dapat diklik**.
  * Menampilkan pop-up dialog rincian teks lengkap:
    * Kategori aksi & badge status
    * Waktu kejadian lengkap dalam WIB (format formal Indonesia) & waktu relatif
    * Petugas / Pelaksana aksi
    * Ringkasan pesan aktivitas
    * Detail data armada terkait (No. Antrian, Nopol, Supplier, Driver, Status Gate, Status Bongkar)
    * Metadata teknis (Log ID & Record ID)
    * Tombol *Salin Info Log* ke clipboard
  * Sesuai ketentuan operasional: **murni bentuk tulisan (text-only) tanpa menampilkan foto**.

---

## 8. Perintah Operasional & Development (Commands)

| Perintah | Deskripsi |
| :--- | :--- |
| `npm run dev` | Menjalankan local dev server Vite di port 3000 (`http://localhost:3000/` atau `http://192.168.0.230:3000/`) |
| `npm test` | Menjalankan comprehensive QA test suite (1,546 checks audit & UAT v1.5.6) |
| `npm run build` | Menjalankan Vite build dari `index.html` dan `public/` ke folder `dist/` |
| `npm run preview` | Menjalankan preview lokal dari isi folder `dist/` |
| `npm run deploy` | Melakukan build otomatis lalu deploy ke Firebase Hosting |

---

## 9. Pedoman Wajib untuk AI Agent (Golden Rules)

1. **Pertahankan Pendekatan Modular Vanilla JS:**
   * Jangan pernah menggabungkan file-file di dalam `public/` menjadi satu file besar.
   * Lakukan pengeditan pada modul spesifik yang bertanggung jawab (`auth.js`, `core.js`, `db.js`, `ops.js`, `monitor.js`, `export.js`, `speaker-alert.js`).
2. **Sinkronisasi Build (`dist/`):**
   * Folder produksi yang di-host di Firebase adalah `dist/`.
   * Setelah mengedit file di `public/` atau `index.html`, **selalu jalankan `npm test` atau `npm run build`** agar file di `dist/` sinkron.
3. **Cache Busting di `index.html`:**
   * Jika mengedit script di `public/*.js`, naikkan query string versinya di bagian bawah `index.html` (misal: `?v=1.5.3-sync2` $\rightarrow$ `?v=1.5.3-sync3`) agar browser klien tidak tertahan cache lama.
4. **Integritas Formula SLA & RBAC:**
   * Jangan mengubah batasan waktu SLA (Antrian 2 jam, Bongkar 4 jam, Armada 16 jam).
   * Jangan mengizinkan akses `canForceDb2Ways` pada role non-Superuser kecuali diubah via antarmuka Role Management.
5. **Verifikasi Selalu dengan `npm test`:**
   * Sebelum menyelesaikan sesi, pastikan `npm test` menghasilkan `350/350 PENGUJIAN LULUS (100%)`.
6. **Sinkronisasi AI-Brain (Second Brain Persistence):**
   * Proyek ini terhubung dengan Obsidian Vault di `./AI-Brain/` (atau `C:/Users/User - IDE/OneDrive/Desktop/Aplikasi Delva/Inbound Management System/inbound-management-system/AI-Brain/`).
   * Setiap awal sesi, periksa `AI-Brain/CURRENT_TASK_RTDB.md` untuk memahami konteks terakhir.
   * Setiap selesai tugas penting, update progres di `AI-Brain/CURRENT_TASK_RTDB.md` dan `AI-Brain/DECISIONS_RTDB.md`.
