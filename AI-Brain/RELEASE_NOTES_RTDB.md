# Catatan Rilis &bull; Release Notes — Inbound Management System (IMS)
## Oxygen Commerce Warehouse Bekasi &bull; Versi 1.5.7 (Security Hardening E2EE & Zero-Leak Bandwidth Edition)

**Tanggal Rilis Versi 1.5.7:** 16 November 2026  
**Status Audit & Kualitas:** 1,558 Skenario Uji Terotomasi Mandiri (100% Lulus / 0 Gagal)  
* Termasuk 354 Pengujian QA/QC v1.5.4 (`tests/qa-audit-v153.test.cjs` — 100% Lulus)
* 27 Skenario Audit Isolasi Klaster DB 11 (`tests/qa-db11.test.cjs` — 100% Lulus)
* 1,154 Skenario UAT End-to-End Simulation (`tests/uat-1000-scenarios.test.cjs` — 100% Lulus)
* 15 Skenario QA/QC DB 12 Create PO & DB 11 Chat (`tests/qa-v156.test.cjs` — 100% Lulus)
* 8 Skenario Komprehensif Security E2EE & Zero-Leak Bandwidth (`tests/qa-security-bandwidth.test.cjs` — 100% Lulus)

### Daftar Periksa Deploy Produksi (Production Deployment Checklist v1.5.7)
1. **Aktifkan Firebase Authentication (Email/Password):** Buka Firebase Console proyek `imsoxycom` &rarr; Authentication &rarr; Sign-in method &rarr; aktifkan **Email/Password** (dan masukkan Firebase Web API Key di menu Cloud & DB jika tidak terdeteksi otomatis via `/__/firebase/init.json`).
2. **Deploy Firebase Security Rules & Indexes (`database.rules.json`):** Terapkan `database.rules.json` ke ke-12 instance Firebase RTDB (`db1` s/d `db12`) melalui Firebase Console atau CLI `firebase deploy --only database` setelah mengonfigurasi target masing-masing DB agar akses publik anonim diblokir penuh dan `.indexOn` aktif.
3. **Konfigurasi Google Apps Script (`PropertiesService`):** Pada Apps Script Editor (`google-apps-script/Code.gs`), isi Script Properties: `FIREBASE_WEB_API_KEY`, `FIREBASE_SERVICE_EMAIL`, `FIREBASE_SERVICE_PASSWORD` (atau `FIREBASE_DATABASE_SECRET` legacy) untuk akun layanan backup Drive.
4. **Jalankan Migrasi Keamanan 1-Klik & Setup Superuser:** Login sebagai **Superuser** (atau buat akun via banner **First-Time Superuser Setup** jika DB 2 kosong) lalu jalankan tombol **Jalankan Migrasi E2EE & Optimasi Klaster** di menu **Cloud & DB** untuk mengenkripsi data legacy DB 1–12, memecah foto BA DB 6 ke `ba_photos`, memangkas log DB 7 >120 item, serta mengeraskan DB 2 ke PBKDF2 + Zero-Knowledge.

---

## Rilis Sebelumnya: Versi 1.5.6 (12-Cluster, Template PO DB 12 & Feedback Inbound Multi-Ticket Chat DB 11)

**Tanggal Rilis Versi 1.5.6:** 14 November 2026  
**Status Audit & Kualitas:** 1,546 Skenario Uji Terotomasi Mandiri (100% Lulus / 0 Gagal)  
* Termasuk 350 Skenario QA/QC v1.5.4 (100% Lulus)
* 27 Skenario Audit Isolasi Klaster DB 11 (100% Lulus)
* 1,154 Skenario UAT End-to-End Simulation (100% Lulus)
* 15 Skenario QA/QC v1.5.6: Klaster DB 12 Template PO & DB 11 Multi-Ticket Group Chat (100% Lulus)  
**Arsitektur Basis Data:** 12-Cluster Multi-Database Firebase Realtime Database (RTDB)  
**Pengembang:** Delva Gestio  

> **Tautan Terkait (Brain Graph):**  
> [[PROJECT_IMS_RTDB]] • [[CURRENT_TASK_RTDB]] • [[DECISIONS_RTDB]] • [[GEMINI_RTDB]] • [[PANDUAN_SETUP_GDRIVE_RTDB]]

---

## 1. Ringkasan Eksekutif Rilis Versi 1.5.6 (12-Cluster, Template PO DB 12 & Feedback Inbound Multi-Ticket Chat DB 11)

Pembaruan **Versi 1.5.6** memperluas arsitektur operasional pergudangan Oxygen Commerce Warehouse Bekasi menjadi **12-Cluster Multi-Database** dengan memperkenalkan klaster **DB 12 (`ims-oxy-db12-createpo`)** untuk fitur **Template PO / Create PO (Dokumen Purchase Order & Receiving ASN untuk Driver Supplier)** yang terhubung langsung dengan **Schedule Inbound (DB 9)** dan **Master SKU (DB 8)**, serta menghadirkan menu khusus **Feedback Inbound (Multi-Ticket `#TKT-001` & Group Chat Multi-Role di DB 11)** dengan penambahan 2 Role baru (`Leader Inbound` dan `BD Partnership`).

### A. Klaster DB 12 — Template PO / Create PO & Generator PDF Anti-Orphan
* **Integrasi Penuh Schedule Inbound (DB 9) & Menu Mandiri:** Seller dan Admin dapat membuat dokumen PO langsung dari form/detail jadwal inbound (otomatis mengisi No. PO / ASN, Tanggal Kedatangan, Nama PT Supplier, dan Nama Brand) maupun melalui menu mandiri **Template PO (Create PO)**.
* **2 Mode Input Item SKU:**
  1. **Bulk Upload Excel/CSV (`Template_Upload_PO.xlsx` sheet `IMPORT`):** Kolom `SKU Produk | Qty | Base Price | Tanggal Kadaluarsa`.
  2. **Input Manual 1 per 1:** Live lookup auto-suggest ke Master SKU (DB 8).
* **Validasi Penolakan Ketat terhadap Master SKU (DB 8):** Menolak penyimpanan secara penuh jika terdapat `SKU Produk` yang belum terdaftar di DB 8 atau memiliki `skuDeskripsi` kosong, disertai daftar nomor baris + kode SKU yang wajib dilengkapi terlebih dahulu.
* **Desain PDF `Template_PO.pdf` Padat & Header Lanjutan Cerdas Anti-Orphan:** Kertas A4 portrait margin `10mm`, baris tabel compact, header kiri logo Oxygen + `PT TIRTA MAKMUR GEMILANG`, header kanan `PURCHASE ORDER & RECEIVING (ASN)` + kotak `SUPPLIER:`, banner navy `NO. PO / ASN`, tabel 5 kolom, baris `TOTAL KESELURUHAN (QTY)`, serta pengulangan header di halaman 2+ yang **hanya dicetak jika masih terdapat baris item SKU** (tidak pernah mencetak header tabel yatim pada halaman yang hanya berisi SOP Gudang & tanda tangan Driver/Checker).

### B. Menu "Feedback Inbound" — Multi-Ticket & Group Chat Multi-Role (DB 11)
* **Menu Khusus & Sinkronisasi Dua Arah:** Terhubung real-time dengan tombol `FU Seller` di **Proses Bongkar**.
* **Multi-Tiket Kendala (`#TKT-001`..`#TKT-00N`) & Group Chat Multi-Role:** Mendukung banyak tiket kendala per armada beserta ruang diskusi chat (`QC Inbound`, `Admin Inbound`, `Leader Inbound`, `Koordinator`, `Seller`, `BD Partnership`, `Superuser`) dengan lampiran foto terkompresi di DB 11 (`fu_tickets`, `fu_messages`, `fu_photos`).
* **Logika SLA Multi-Tiket:** `waktuFuSeller` diambil dari tiket pertama; selama masih ada tiket `Open` maka status tetap `Waiting Feedback`; ketika seluruh tiket ditutup (`Closed`), `waktuDoneFeedback` dikunci dari waktu penutupan tiket paling terakhir.
* **Penambahan 2 Role Baru & 10 Parameter RBAC Granular:** Menambahkan role `Leader Inbound` dan `BD Partnership` beserta 5 izin granular Template PO (`canViewCreatePo`, `canCreatePoManual`, `canBulkUploadPo`, `canEditDeletePo`, `canDownloadPdfPo`) dan 5 izin granular Feedback Inbound (`canViewFeedbackInbound`, `canCreateFuTicket`, `canReplyFeedbackChat`, `canCloseFuTicket`, `canDeleteFuTicket`).

---

## 2. Ringkasan Eksekutif Rilis Versi 1.5.5

Pembaruan **Versi 1.5.5** menyempurnakan arsitektur operasional pergudangan Oxygen Commerce Warehouse Bekasi menjadi **11-Cluster Multi-Database**, memperkenalkan klaster **DB 10 (Storage File PDF SJ/PO/DO)** untuk dokumen digital asli supplier, dan klaster **DB 11 (Storage Log & Foto FU Seller/BD)** yang memisahkan seluruh riwayat kasus kendala dan foto bukti fisik kendala demi menjaga efisiensi kuota Firebase Spark Plan. Rilis ini juga mengintegrasikan verifikasi otomatis melalui **1,531 skenario pengujian komprehensif** (terdiri dari 350 Skenario QA/QC v1.5.4, 27 Skenario Audit DB 11, dan 1,154 Skenario UAT End-to-End).

---

## 2. Sorotan Pembaruan Versi 1.5.5 (11-Cluster & Multi-Case FU)

### A. Klaster DB 10 — Storage File PDF Surat Jalan / PO / DO
* Menyimpan dokumen PDF digital surat jalan asli dari supplier secara aman di node `/oxygen_bekasi/pdf_sj_do/`.
* Admin Inbound dapat mengunggah berkas PDF secara langsung mendampingi bukti foto fisik.

### B. Klaster DB 11 — Storage Log & Kasus Follow-Up Seller/BD
* Isolasi menyeluruh riwayat kasus kendala (Damage, Expired/NED, Kemasan Berbeda) ke node `/oxygen_bekasi/fu_seller/`.
* Penyimpanan foto bukti kendala fisik secara terpisah pada `/oxygen_bekasi/fu_photos/` dengan pemanggilan on-demand (*lazy load*).
* Menghilangkan seluruh beban foto kendala dari DB 3 dan DB 5.

### C. Konsolidasi Dokumentasi AI-Brain
* Restrukturisasi seluruh dokumen teknis, catatan keputusan (ADR), arsitektur database, dan status tugas ke dalam direktori khusus `AI-Brain/` demi menjaga kebersihan direktori utama.

---

## 3. Ringkasan Eksekutif Rilis Versi 1.5.4 (Fondasi Utama)

Pembaruan **Versi 1.5.4** merupakan lompatan penting (*major milestone*) dalam evolusi sistem manajemen operasional inbound Oxygen Commerce Warehouse Bekasi. Rilis ini memperkenalkan arsitektur basis data **9-Cluster Multi-Database**, fitur **Master SKU Gudang (DB 8)** dengan kalkulasi CBM ($m^3$) otomatis, modul **Schedule Inbound Seller & Monitoring Kalender Interaktif (DB 9)** yang mematuhi aturan operasional **Cutoff Pukul 20.00 WIB**, sinkronisasi akurasi kedatangan **"Ada di Jadwal"** dan **"Tidak Ada di Jadwal"**, restrukturisasi tabel reporting, penyesuaian desain kalender yang lebih flat dan elegan (*anti-chamfer & padding tuning*), serta standarisasi hak cipta aplikasi.

Seluruh fungsionalitas dan logika bisnis telah diaudit secara ketat melalui **350 skenario pengujian QA/QC otomatis end-to-end** dengan tingkat kelulusan **100% (350/350 Passed)**.

---

## 2. Sorotan Pembaruan Fitur Utama (Major Highlights)

### A. Arsitektur 9 Basis Data Firebase RTDB Terpisah
Sistem memecah beban data operasional ke dalam **9 klaster database Firebase independen** untuk menjamin skalabilitas, isolasi kuota, dan performa tinggi:
1. **DB 1 (Gate Text & Meta Coordinator):** Data antrian teks gerbang, sequence lock nomor antrian harian (`001`, `002`...), dan koordinasi SSE `meta.json`.
2. **DB 2 (Auth, Users & Roles):** Basis data kredensial akun pengguna dan matriks hak akses Role-Based Access Control (RBAC).
3. **DB 3 (Unloading Progress & Qty):** Data alur bongkar muat, SLA, nama brand, koli, palet, pcs, dan riwayat multi-submission FU Seller/BD.
4. **DB 4 (Storage Foto Gate):** Penyimpanan foto bukti Gate-In (Masuk) dan Gate-Out (Keluar/Tolak) dengan watermark Canvas otomatis.
5. **DB 5 (Storage Foto Bongkar):** Penyimpanan foto Foto 1 (Start), Foto 2 (Finish), Foto 3 (Total Pallet), dan Foto 4 (Dokumen SJ/PO/DO).
6. **DB 6 (Rekap BA Inbound & SKU):** Dokumen Berita Acara (BA) Terima Kekurangan/Kelebihan & pemeriksaan fisik SKU.
7. **DB 7 (Log Aktivitas & Notifikasi):** Feed real-time log aktivitas sistem dengan dialog rincian teks lengkap (*text-only*).
8. **DB 8 (Master SKU Gudang — Warehouse Setup):** Katalog 2.051+ SKU aktif gudang, berat gr, dimensi cm, kalkulasi otomatis CBM ($m^3$), rules FEFO/FIFO, serta upload template Excel.
9. **DB 9 (Schedule Inbound Seller & Kalender Monitoring):** Reservasi jadwal kedatangan armada supplier, kalender interaktif (Daily, Weekly, Monthly), dan Tabel Reporting H+1.

---

### B. Modul Schedule Inbound Seller & Kalender Monitoring (DB 9)
* **Form Input Jadwal Inbound:**
  * Sub-judul disempurnakan: *"Reservasi kedatangan inbound supplier"*.
  * Keterangan tanggal kedatangan: *"(Tersedia Senin - Sabtu, kecuali hari Minggu & Hari Libur Nasional tidak ada jadwal operasional gudang)"*.
  * Multi-Input tag chip modern untuk **No. ASN / IN** dan **No. PO (Purchase Order)** (mendukung input lebih dari satu nomor dokumen secara fleksibel).
  * Label supplier diselaraskan menjadi **Nama Supplier**.
* **Aturan Cutoff 20.00 WIB, Larangan Hari Berjalan, & Skip Hari Libur:**
  * **Larangan Hari Berjalan (*Same-Day*) & Tanggal Lampau:** Jadwal tidak dapat dibuat, di-reschedule, atau digeser ke hari yang sedang berjalan (`target === today`) maupun tanggal lampau (`target < today`).
  * **Cutoff Pukul 20.00 WIB:**
    * Pendaftaran sebelum 20.00 WIB $\rightarrow$ jadwal kedatangan paling cepat adalah **H+1** (esok hari).
    * Pendaftaran mulai 20.00 WIB $\rightarrow$ kuota H+1 ditutup, tanggal paling cepat otomatis melompat ke **H+2** (lusa).
  * **Lompatan Hari Minggu & Libur Nasional:** Jika tanggal tercepat jatuh pada Hari Minggu atau Hari Libur Nasional resmi Indonesia (auto-link kalender libur nasional), sistem otomatis melompat (*skip*) ke hari kerja aktif operasional berikutnya.
  * **Konsistensi Drag & Drop dan Reschedule:** Fitur pergeseran tanggal drag & drop pada kalender serta modal Reschedule mematuhi aturan cutoff operasional yang identik secara 100%.

---

### C. Standarisasi Status Akurasi: "Ada di Jadwal" & "Tidak Ada di Jadwal"
* **"Ada di Jadwal" (Pengganti 'Telah Dijadwalkan' / 'Done'):** Diberikan kepada armada antrian yang tiba sesuai jadwal inbound yang telah terdaftar.
* **"Tidak Ada di Jadwal" (Pengganti 'Diluar Jadwal' / 'Armada diluar jadwal'):** Diberikan kepada armada yang tiba tanpa reservasi jadwal sebelumnya.
* **Sinkronisasi Menyeluruh:**
  * **Tabel Monitoring Antrian Inbound:** Ditampilkan tepat di bawah informasi kuantitas koli dan palet pada kolom Nama Supplier.
  * **Kalender Monitoring Inbound (Daily, Weekly, Monthly):** Ditampilkan berdampingan dengan status operasional bongkar (*Belum Datang, Sudah di Gudang, Sedang Bongkar, Selesai Bongkar, Done, Reschedule*).
  * **Tabel Jadwal Inbound:** Terintegrasi di kolom *Status Jadwal*.
  * **Filter Status Independen:** Dropdown filter kalender dan filter tabel memuat opsi "Ada di Jadwal" dan "Tidak Ada di Jadwal".

---

### D. Restrukturisasi Tabel Jadwal Inbound & Proteksi Aksi
* **Penyederhanaan Kolom:** Kolom *"NAMA PT SUPPLIER & BRAND"* disederhanakan menjadi **"NAMA SUPPLIER"**.
* **Penggabungan Kolom "STATUS JADWAL":** Kolom *STATUS* dan *AKURASI JADWAL* digabung menjadi satu kolom terstruktur stacked (atas-bawah) bernama **"STATUS JADWAL"** yang menampilkan status progres operasional bongkar dan status akurasi jadwal.
* **Kolom Keterangan Proporsional:** Lebar kolom Keterangan diperluas agar teks catatan terbaca dengan nyaman tanpa memotong layout.
* **Proteksi Integritas Status Selesai:**
  * Jika jadwal berstatus **Done**, tombol **Edit Jadwal** dan **Reschedule** otomatis disembunyikan/dinonaktifkan.
  * Jika jadwal berstatus **Reschedule**, tombol **Edit Jadwal** dan **Reschedule** otomatis disembunyikan/dinonaktifkan.
  * Tombol **Detail** tetap selalu tersedia untuk melihat riwayat lengkap.

---

### E. Desain Kalender Interaktif, Anti-Chamfer & Padding Tuning
* **Sudut Lebih Flat (*Slightly Flat, Anti-Chamfer*):**
  * Radius sudut kartu harian, kolom mingguan, dan sel bulanan diturunkan dari `rounded-2xl` (16px) menjadi **`rounded-xl` / 12px** (`0.75rem`). Menghilangkan kesan sudut terlalu membulat (*too rounded chamfer*), menghasilkan tampilan modern dan tegas.
  * Badge chip status (*Ada / Tidak Ada di Jadwal*, status operasional bongkar, nomor antrian) disesuaikan menjadi **`rounded-lg` / `rounded-md`**.
* **Jarak Aman Border ke Tulisan (*Padding Tuning*):**
  * Ditetapkan padding pas sebesar **`14px 16px`** (`p-3.5 sm:p-4`) pada kartu kalender harian, memastikan teks dan badge tidak lagi menempel atau terjepit ke garis batas/border.
* **Animasi Mikro-Interaksi Halus:**
  * **Daily View:** Efek hover kartu terangkat (`translateY(-4px)`), bayangan lembut, aksen garis atas gradien (biru-indigo untuk Ada di Jadwal, kuning-amber untuk Tidak Ada di Jadwal), dan indikator panah detail pada teks brand.
  * **Weekly View:** Header kolom hari dinamis (Hari Ini dengan *pulse indicator*, Besok H+1, Hari Libur/Minggu, hari normal). Kartu mingguan terangkat (`translateY(-3px)`) dan gagang drag & drop menyala saat disentuh.
  * **Monthly View:** Sel bulanan terangkat lembut (`translateY(-2px)`), tombol nomor tanggal interaktif, preview pill jadwal dengan mikro-skala (`scale(1.02)`), dan tombol `+X Jadwal Lainnya...` dengan inversi warna modern.

---

### F. Pemisahan Hak Akses Edit Data & Edit Foto Antrian di Role Management
* **Pemisahan Izin Mandiri (Granular RBAC):**
  * Pada menu **Role Management** &gt; Kategori **Antrian Aktif Inbound**, kini dipisahkan menjadi dua fungsi izin tersendiri:
    1. **Edit Data Antrian (`canEditActiveVehicle`):** Mengizinkan revisi nopol, tipe armada, driver, supplier, dan dokumen.
    2. **Edit Foto Antrian (`canEditActiveVehiclePhoto`):** Mengizinkan ambil ulang atau ganti bukti foto Gate-In via kamera/galeri.
* **Integrasi Tepat Guna Tanpa Redundansi Tombol:**
  * Tombol aksi pada kartu armada antrian aktif dipertahankan bersih tanpa tombol redundant (*hanya menampilkan "Bukti Foto Gate-In" dan "Edit Data"*).
  * Opsi ambil ulang foto (Kamera / Galeri) tersedia eksklusif di dalam modal pop-up **Bukti Foto Gate-In**.
  * Jika fungsi *Edit Foto Antrian* dinonaktifkan pada role tertentu, panel fitur ambil ulang foto otomatis disembunyikan seutuhnya dari modal.

---

### G. Pembaruan Hak Cipta & Identitas Footer
* **Hak Cipta / Copyright:** Diperbarui menjadi **`© 2026 Delva Gestio. All rights reserved.`**
* **Kredit Pembuat:** Diperbarui menjadi **`Created by Delva Gestio`** (menghilangkan frasa 'Powered by AI').

---

## 3. Matriks Pengujian QA/QC: 350 Skenario Terotomasi (100% Lulus)

Seluruh logika sistem divalidasi melalui test suite komprehensif `tests/qa-audit-v153.test.cjs` yang mencakup **350 pemeriksaan mandiri**:

| No | Kategori / Sektor Pengujian | Jumlah Skenario | Status |
| :---: | :--- | :---: | :---: |
| 1 | **Engine Nomor Antrian (`queue-seq.js`)** — Anti duplikasi, sequence lock harian, reset pergantian tanggal | 9 Skenario | **LULUS (100%)** |
| 2 | **Menu Export CSV/Excel** — Jenis laporan, filter kolom dinamis, checklist terintegrasi | 22 Skenario | **LULUS (100%)** |
| 3 | **Filter Mobile & Frozen/Sticky Header** — Toggle compact filter, CSS sticky offset desktop/mobile | 16 Skenario | **LULUS (100%)** |
| 4 | **Filter Kelola & Hapus Data** — Mode tanggal, sub-bar rentang tanggal, filter BA Inbound | 24 Skenario | **LULUS (100%)** |
| 5 | **Integritas Build & Sintaks JavaScript VM** — Node -c pada seluruh 10 modul `public/*.js` | 10 Skenario | **LULUS (100%)** |
| 6 | **Stabilitas DOM & ID Unik HTML** — Verifikasi keberadaan dan keunikan seluruh elemen DOM utama | 28 Skenario | **LULUS (100%)** |
| 7 | **Audit Keamanan & Otorisasi RBAC** — Hak akses Superuser, Superuser force sync, isolasi role non-Superuser | 20 Skenario | **LULUS (100%)** |
| 8 | **Fitur Master SKU Gudang (DB 8)** — Validasi input SKU, rules FEFO/FIFO, auto-kalkulasi CBM ($m^3$) | 35 Skenario | **LULUS (100%)** |
| 9 | **Fitur Schedule Inbound (DB 9)** — Form input schedule, kalender monitoring, tabel reporting H+1 | 30 Skenario | **LULUS (100%)** |
| 10 | **Aturan Cutoff 20.00 WIB, Drag & Drop, & Reschedule** — 100 skenario simulasi tanggal & waktu WIB | 100 Skenario | **LULUS (100%)** |
| 11 | **Pembaruan Fitur, Tampilan & Animasi v1.5.4** — Status Ada/Tidak Ada, filter independen, proteksi tombol, styling chamfer & padding, footer copyright | 56 Skenario | **LULUS (100%)** |
| **TOTAL** | **RINGKASAN AKHIR PENGUJIAN QA / QC v1.5.4** | **350 Skenario** | **100% LULUS** |

---

## 4. Panduan Verifikasi & Deployment

```bash
# 1. Menjalankan Server Pengembangan Lokal
npm run dev

# 2. Menjalankan Pengujian 350 Skenario QA/QC
npm test

# 3. Melakukan Kompilasi Bundling Produksi ke dist/
npm run build

# 4. Melakukan Deployment ke Firebase Hosting
npm run deploy
```

---
*Dokumentasi Resmi Rilis Inbound Management System v1.5.6 &bull; Oxygen Commerce Warehouse Bekasi &bull; Dikembangkan oleh Delva Gestio.*
