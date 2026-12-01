# DECISIONS.md — Catatan Keputusan Arsitektural & Bisnis (ADR)
## Oxygen Commerce Warehouse Bekasi • Inbound Management System (IMS v1.5.6)

Dokumen ini mendokumentasikan keputusan-keputusan penting (*Architectural & Business Decision Records*) yang telah diambil sepanjang pengembangan sistem **Inbound Management System (IMS)**, mencakup konteks masalah, alasan pemilihan solusi, dan konsekuensi operasionalnya.

> **Tautan Terkait (Brain Graph):**  
> [[PROJECT_IMS_RTDB]] • [[CURRENT_TASK_RTDB]] • [[RELEASE_NOTES_RTDB]] • [[GEMINI_RTDB]] • [[PANDUAN_SETUP_GDRIVE_RTDB]]

---

## 1. Ringkasan Indeks Keputusan (Decision Index)

| ID | Judul Keputusan | Kategori | Tanggal Efektif | Status |
| :---: | :--- | :---: | :---: | :---: |
| **ADR-001** | Arsitektur Multi-Database 12-Klaster Firebase RTDB | Arsitektur / Kuota | November 2026 | **Diterapkan** |
| **ADR-002** | Isolasi Modul, Multi-Tiket & Group Chat Feedback Inbound ke DB 11 | Performa / Kuota | November 2026 | **Diterapkan** |
| **ADR-003** | Penggunaan Vanilla JavaScript Modular Tanpa Runtime Framework | Arsitektur Frontend | Awal Proyek | **Diterapkan** |
| **ADR-004** | Aturan Operasional Cutoff Pukul 20.00 WIB & Larangan Same-Day | Logika Bisnis | Oktober 2026 | **Diterapkan** |
| **ADR-005** | Standarisasi Batasan & Formula Baku Service Level Agreement (SLA) | Logika Bisnis | September 2026 | **Diterapkan** |
| **ADR-006** | Pop-up Dialog Rincian Log Notifikasi Berupa Text-Only | Performa / UX | Oktober 2026 | **Diterapkan** |
| **ADR-007** | Otomatisasi Watermark Timestamp via HTML5 Canvas API | Keamanan & Integritas | Awal Proyek | **Diterapkan** |
| **ADR-008** | Restriksi Tombol "Force Sync DB 2-Ways" Khusus Role Superuser | Keamanan / RBAC | Oktober 2026 | **Diterapkan** |
| **ADR-009** | Pemisahan Hak Akses Edit Data vs Ambil Ulang Foto Antrian Aktif | RBAC / UI | Oktober 2026 | **Diterapkan** |
| **ADR-010** | Redesain Kalender Chamfer Terukur (rounded-xl) & Padding Tuning | Desain UI / UX | Oktober 2026 | **Diterapkan** |
| **ADR-011** | Standarisasi Status Akurasi "Ada di Jadwal" & "Tidak Ada di Jadwal" | Standarisasi Istilah | Oktober 2026 | **Diterapkan** |
| **ADR-012** | Arsitektur Offline-First Berbasis IndexedDB Local Storage | Keandalan Sistem | Awal Proyek | **Diterapkan** |
| **ADR-013** | Alokasi Atomik `daily_queue_sequence` & Rekonsiliasi Sequence Cloud | Integritas Data / DB 1 | November 2026 | **Diterapkan** |
| **ADR-014** | Penyimpanan Cache BA Inbound di IndexedDB & Migrasi API Libur CORS-Friendly | Keandalan / Storage | November 2026 | **Diterapkan** |
| **ADR-015** | Klaster DB 12 Template PO (Create PO), Auto-Link Ketat DB 8 & Anti-Orphan PDF | Arsitektur / Dokumen | November 2026 | **Diterapkan** |
| **ADR-016** | Menu Feedback Inbound Multi-Ticket (`#TKT-001`) & Group Chat Multi-Role di DB 11 | Kolaborasi / SLA | November 2026 | **Diterapkan** |
| **ADR-019** | Isolasi Mobile UI (`< 1024px`), Konsolidasi Profil/Logout Drawer & Posisi Speaker CSS | Desain UI / Mobile UX | November 2026 | **Diterapkan** |
| **ADR-020** | Compact Mobile Form Input Antrian Inbound (`< 640px`) & Sticky Submit Bar (`bottom-16`) | Desain UI / Mobile UX | November 2026 | **Diterapkan** |
| **ADR-021** | Desain Mobile Google Calendar Schedule Inbound (`< 640px`) & Collapsible Filter Scope `schedule` | Desain UI / Mobile UX | November 2026 | **Diterapkan** |
| **ADR-022** | Bottom/Full-Sheet Mobile Modals (`#scheduleInputModal`, `#createPoFormModal`, Reject & PDF Preview) & Perbaikan Stacking Context | Desain UI / Mobile UX | November 2026 | **Diterapkan** |
| **ADR-023** | Bottom-Sheet Mobile `#scheduleDetailModal` & Konsolidasi Kartu KPI/SLA ke Tab `Performance SLA` pada `#monitorMobileTabBar` (`< 640px`) | Desain UI / Mobile UX | November 2026 | **Diterapkan** |
| **ADR-024** | Penggantian Kartu Metrik Waiting Feedback dengan Akurasi Jadwal (Ada di Jadwal vs Tidak Ada di Jadwal) pada Monitoring Inbound | Metrik Bisnis & UI | November 2026 | **Diterapkan** |

---

## 2. Rincian Catatan Keputusan (Detailed Records)

### ADR-001: Arsitektur Multi-Database 12-Klaster Firebase RTDB
* **Konteks & Masalah:**
  Firebase Realtime Database pada Spark Plan (Gratis) memiliki batasan transfer data sebesar 10 GB/bulan dan kapasitas penyimpanan 1 GB per basis data, serta batas 100 concurrent connection. Ketika seluruh data operasional (metadata antrian, teks progres bongkar muat, ribuan foto base64, berkas PDF dokumen, log aktivitas, tiket chat kendala, dan dokumen PO) disimpan dalam satu database tunggal, kuota bulanan habis dalam waktu beberapa hari dan pembacaan data teks antrian menjadi lambat.
* **Keputusan yang Diambil:**
  Memecah basis data menjadi **12 klaster Firebase RTDB independen**:
  * DB 1: Gate Text & Meta Coordinator
  * DB 2: Auth, Users & Roles
  * DB 3: Unloading Progress & Qty (Teks Murni)
  * DB 4: Storage Foto Gate
  * DB 5: Storage Foto Bongkar Muat
  * DB 6: Rekap BA Inbound & SKU Discrepancies
  * DB 7: Log Aktivitas & Notifikasi
  * DB 8: Master SKU Gudang
  * DB 9: Schedule Inbound & Kalender Monitoring
  * DB 10: Storage File PDF SJ/PO/DO
  * DB 11: Storage Log, Multi-Tiket & Group Chat Feedback Inbound (FU Seller/BD)
  * DB 12: Create PO / Template PO (Driver Supplier)
* **Konsekuensi & Dampak:**
  * Konsumsi kuota Firebase Spark Plan terbagi rata dan efisien, mencegah terjadinya *quota exceeded lock*.
  * Query data teks (antrian dan monitoring) berjalan sangat kencang karena tidak pernah menyentuh payload gambar atau PDF.
  * Foto dan berkas dokumen hanya diunduh saat pengguna membuka modal pratinjau (*on-demand loading*).

---

### ADR-002: Isolasi Modul & Foto FU Seller ke Klaster DB 11
* **Konteks & Masalah:**
  Fitur Follow-Up Seller/BD digunakan untuk mencatat kendala fisik produk (*Barang Damage, Barang NED, Kemasan Berbeda*). Setiap kasus kendala sering kali menyertakan foto bukti fisik barang rusak. Sebelumnya, data ini sempat ditempatkan pada DB 3 (progres bongkar) dan DB 5 (foto bongkar), yang mengakibatkan proses update status QC bongkar menjadi berat dan berisiko mengalami *rate limiting*.
* **Keputusan yang Diambil:**
  Membangun klaster **DB 11 (`ims-oxy-db11-followup`)** khusus untuk menampung riwayat multi-submission kasus FU Seller dan foto bukti kendalanya. DB 3 hanya menyimpan metadata minimalis yaitu timestamp `waktuFuSeller` (saat kasus pertama dibuka) dan `waktuDoneFeedback` (saat seluruh kasus diselesaikan). Foto kendala di DB 11 dimuat dengan pola *lazy load* via fungsi `fetchRecordFuPhotosFromDB11`.
* **Konsekuensi & Dampak:**
  * Payload DB 3 bersih 100% dari string gambar dan array kasus FU.
  * Tim QC dapat mengelola banyak kasus kendala secara paralel tanpa memperlambat sinkronisasi progres bongkar muat utama.

---

### ADR-003: Penggunaan Vanilla JavaScript Modular Tanpa Runtime Framework
* **Konteks & Masalah:**
  Pengembangan aplikasi modern sering kali mengandalkan framework seperti React, Vue, atau Angular. Namun, lingkungan kerja operasional gudang Oxygen Commerce Bekasi melibatkan perangkat dengan keterbatasan memori (RAM), seperti tablet Android entry-level untuk tim QC di dock bongkar muat dan smartphone Android milik personel security di pos gerbang luar.
* **Keputusan yang Diambil:**
  Aplikasi dibangun menggunakan **Vanilla JavaScript modular (ES6+) murni** yang di-bundle menggunakan Vite, tanpa dependensi runtime framework berat. Kode dipecah menjadi file-file modular spesifik di folder `public/` (`auth.js`, `core.js`, `db.js`, `ops.js`, `monitor.js`, `export.js`, `speaker-alert.js`, `master-sku.js`, `schedule-inbound.js`).
* **Konsekuensi & Dampak:**
  * Ukuran bundle produksi sangat kecil dan waktu muat awal (*initial load time*) berada di bawah 1 detik.
  * Konsumsi memori RAM browser sangat stabil dan tidak rentan terhadap kebocoran memori virtual DOM.
  * Modifikasi dan debugging langsung pada modul fungsional tanpa overhead kompilasi framework yang kompleks.

---

### ADR-004: Aturan Operasional Cutoff Pukul 20.00 WIB & Larangan Same-Day
* **Konteks & Masalah:**
  Sering terjadi armada supplier tiba mendadak di gudang tanpa reservasi sebelumnya, atau mendaftar jadwal di hari yang sama (*same-day*) saat truk sudah berada di perjalanan. Hal ini mengakibatkan penumpukan truk di gerbang luar, dock bongkar penuh, serta ketidaksiapan tenaga kerja bongkar dan palet kosong pada malam hari.
* **Keputusan yang Diambil:**
  Menerapkan aturan operasional ketat dengan batasan **Cutoff Pukul 20.00 WIB**:
  1. **Larangan Same-Day & Tanggal Lampau:** Jadwal tidak dapat dibuat atau dipindahkan ke hari yang sedang berjalan maupun tanggal yang telah lewat.
  2. **Cutoff Pukul 20.00 WIB:**
     * Pendaftaran sebelum jam 20.00 WIB $\rightarrow$ tanggal kedatangan paling cepat adalah **H+1** (besok).
     * Pendaftaran mulai jam 20.00 WIB $\rightarrow$ kuota H+1 ditutup, kedatangan paling cepat beralih ke **H+2** (lusa).
  3. **Auto-Skip Hari Minggu & Libur Nasional:** Jika tanggal tercepat jatuh pada Hari Minggu atau Hari Libur Nasional resmi, sistem otomatis melompat ke hari kerja berikutnya.
  4. Aturan ini diterapkan identik secara 100% pada form input reservasi, aksi geser drag & drop kalender, dan modal reschedule.
* **Konsekuensi & Dampak:**
  * Tim operasional gudang memiliki kepastian jadwal sejak malam hari untuk mempersiapkan alokasi dock, tenaga bongkar, dan palet staging esok hari.
  * Terjadi penurunan drastis pada antrian armada liar di pos gerbang luar.

---

### ADR-005: Standarisasi Batasan & Formula Baku Service Level Agreement (SLA)
* **Konteks & Masalah:**
  Sebelum adanya standarisasi digital, tidak ada batas waktu baku untuk mengukur apakah suatu armada ditangani secara cepat atau terlambat. Ketidakpastian ini menyulitkan evaluasi performa kerja tim security, QC, dan komitmen waktu vendor ekspedisi.
* **Keputusan yang Diambil:**
  Mengunci batas waktu SLA operasional di level core aplikasi:
  * **SLA Antrian:** Maksimum **2 Jam** (dihitung dari `waktuMasuk` sampai `waktuStartUnloading`).
  * **SLA Bongkar:** Maksimum **4 Jam** (dihitung dari `waktuStartUnloading` sampai `waktuFinishUnloading`).
  * **SLA Turnaround Armada:** Maksimum **16 Jam** (dihitung dari `waktuMasuk` sampai `waktuKeluar`).
  * Jika realisasi waktu melewati batas SLA, status otomatis berubah menjadi **Late** dan sistem mewajibkan pengisian alasan keterlambatan.
* **Konsekuensi & Dampak:**
  * Menjadi metrik baku untuk KPI operasional gudang dan laporan SLA harian.
  * Formula terkunci ketat (*tamper-proof*) dan tidak dapat diubah sembarangan oleh operator.

---

### ADR-006: Pop-up Dialog Rincian Log Notifikasi Berupa Text-Only
* **Konteks & Masalah:**
  Fitur lonceng notifikasi mencatat seluruh jejak audit sistem. Pengguna sering kali mengeklik notifikasi untuk melihat siapa yang memproses armada tertentu. Jika modal rincian notifikasi menyertakan foto gerbang atau foto bongkar muat, akan terjadi pemborosan kuota data pengguna mobile dan memperlambat interaksi pop-up.
* **Keputusan yang Diambil:**
  Menetapkan bahwa modal rincian log aktivitas pada lonceng notifikasi disajikan secara **murni tulisan (text-only)** tanpa muatan gambar. Informasi yang ditampilkan difokuskan pada integritas data audit: kategori aksi, nama petugas, waktu WIB formal dan relatif, ringkasan pesan, nomor antrian, nomor polisi, nama supplier, nama supir, status gerbang, status bongkar, serta ID teknis.
* **Konsekuensi & Dampak:**
  * Modal terbuka secara instan (0 milidetik latensi unduhan gambar).
  * Sangat hemat kuota data internet saat diakses melalui smartphone petugas di lapangan.

---

### ADR-007: Otomatisasi Watermark Timestamp via HTML5 Canvas API
* **Konteks & Masalah:**
  Bukti foto gerbang masuk, keluar, dan proses bongkar muat rentan disalahgunakan atau menggunakan foto lama jika tidak disertai bukti waktu yang valid. Manipulasi jam kedatangan dapat memalsukan kepatuhan SLA armada.
* **Keputusan yang Diambil:**
  Setiap kali foto diambil menggunakan kamera langsung atau dipilih dari galeri perangkat, sistem melewatkan data gambar ke **HTML5 Canvas API** untuk menempelkan stempel watermark permanen di bagian bawah foto dengan format:
  `OXYGEN COMMERCE WH BEKASI • [NAMA PROSES] • TIMESTAMP: YYYY-MM-DD HH:mm:ss WIB`
  sebelum data dikonversi ke Base64 dan diunggah ke cloud database.
* **Konsekuensi & Dampak:**
  * Foto memiliki bukti forensik digital yang tidak dapat disunting manual.
  * Menjamin keaslian data saat dilakukan audit fisik dengan supplier atau vendor ekspedisi.

---

### ADR-008: Restriksi Tombol "Force Sync DB 2-Ways" Khusus Role Superuser
* **Konteks & Masalah:**
  Fitur sinkronisasi paksa dua arah (*force bidirectional sync*) memicu operasi pembacaan dan penulisan massal ke seluruh 11 klaster database cloud dan IndexedDB lokal. Jika tombol ini dapat ditekan sembarangan oleh staf biasa, risiko terjadinya tabrakan data (*race condition*) dan lonjakan kuota Firebase sangat tinggi.
* **Keputusan yang Diambil:**
  Parameter izin `canForceDb2Ways` dikunci secara default **hanya bernilai `true` untuk role `Superuser`**, dan disembunyikan secara default (`false`) untuk seluruh role lainnya. Pengaktifan untuk role lain hanya dapat dilakukan secara sadar oleh Superuser melalui menu Role Management.
* **Konsekuensi & Dampak:**
  * Menghindari pemicu sinkronisasi massal yang tidak perlu oleh operator lapangan.
  * Menjaga integritas data multi-user tetap stabil.

---

### ADR-009: Pemisahan Hak Akses Edit Data vs Ambil Ulang Foto Antrian Aktif
* **Konteks & Masalah:**
  Pada menu Antrian Aktif Inbound, sering kali Komandan Security atau Admin perlu memperbaiki kesalahan ketik pada nomor polisi atau nama supir tanpa perlu mengambil ulang foto kendaraan yang sudah masuk ke area parkir. Sebaliknya, security di gerbang mungkin perlu mengganti foto yang kabur tanpa berhak mengedit data nomor polisi.
* **Keputusan yang Diambil:**
  Memecah izin RBAC menjadi dua parameter mandiri:
  1. `canEditActiveVehicle`: Mengizinkan revisi teks data armada.
  2. `canEditActiveVehiclePhoto`: Mengizinkan ambil ulang bukti foto Gate-In.
  Tombol ambil ulang foto ditiadakan dari tampilan kartu antrian utama (menghindari tampilan penuh/redundant) dan disematkan secara rapi di dalam modal Bukti Foto Gate-In.
* **Konsekuensi & Dampak:**
  * Pemisahan wewenang yang tegas antara staf administrasi dan staf lapangan pos gerbang.
  * Tampilan antarmuka kartu antrian aktif tetap rapi dan bersih.

---

### ADR-010: Redesain Kalender Chamfer Terukur (rounded-xl) & Padding Tuning
* **Konteks & Masalah:**
  Desain awal kalender interaktif menerapkan radius sudut ekstrem (`rounded-3xl` / 24px) yang membuat kartu terlihat terlalu melengkung (*too rounded chamfer*), memakan ruang konten berguna, dan menyebabkan teks jadwal menempel langsung pada garis batas (*border*).
* **Keputusan yang Diambil:**
  Menstandarisasi radius sudut menjadi **`rounded-xl` / 12px** (`0.75rem`) dan menetapkan padding internal yang lega sebesar **`p-3.5 sm:p-4`** (`14px–16px`). Sudut badge chip status juga disesuaikan menjadi `rounded-lg` / `rounded-md`.
* **Konsekuensi & Dampak:**
  * Tampilan antarmuka kalender harian, mingguan, dan bulanan tampak modern, tegas, dan profesional.
  * Teks dan badge status memiliki ruang bernapas yang cukup dan tidak pernah terpotong garis batas.

---

### ADR-011: Standarisasi Status Akurasi "Ada di Jadwal" & "Tidak Ada di Jadwal"
* **Konteks & Masalah:**
  Sebelumnya digunakan beragam istilah seperti "Telah Dijadwalkan", "Done", "Diluar Jadwal", atau "Armada Diluar Jadwal" di berbagai tabel dan kartu, yang menimbulkan kerancuan persepsi antara status proses bongkar dan status reservasi kedatangan.
* **Keputusan yang Diambil:**
  Menetapkan dua status akurasi baku yang berlaku seragam di seluruh sistem:
  * **"Ada di Jadwal"**: Armada datang sesuai registrasi reservasi jadwal inbound yang dibuat sebelumnya.
  * **"Tidak Ada di Jadwal"**: Armada datang langsung tanpa registrasi jadwal sebelumnya.
* **Konsekuensi & Dampak:**
  * Konsistensi informasi di seluruh tabel monitoring, kalender, laporan, dan filter pencarian.
  * Mempermudah evaluasi kepatuhan supplier terhadap kewajiban reservasi inbound.

---

### ADR-012: Arsitektur Offline-First Berbasis IndexedDB Local Storage
* **Konteks & Masalah:**
  Koneksi internet di area gudang sering kali tidak stabil, terutama di pos gerbang luar atau area dock terdalam. Aplikasi web murni yang bergantung 100% pada koneksi langsung ke cloud akan macet (*blank/error*) ketika jaringan terputus beberapa detik.
* **Keputusan yang Diambil:**
  Menerapkan penyimpanan lokal peramban **IndexedDB (`OxygenInboundLocalDB`)** sebagai lapisan penyimpanan data primer di sisi browser. Saat data diinput atau diperbarui, perubahan langsung ditulis ke IndexedDB lokal terlebih dahulu, kemudian disinkronkan secara asinkron ke klaster Firebase RTDB.
* **Konsekuensi & Dampak:**
  * Aplikasi tetap responsif dan dapat dioperasikan meskipun koneksi internet terputus sesaat.
  * Data operasional tidak pernah hilang dan secara otomatis disinkronkan ke cloud saat koneksi internet pulih.

---

### ADR-013: Alokasi Atomik `daily_queue_sequence` & Rekonsiliasi Sequence Cloud
* **Konteks & Masalah:**
  Ketika antrian tanpa aktivitas bongkar dihapus oleh satu perangkat, `lastAction: SINGLE_DELETE` sempat tertimpa oleh aksi `SINGLE_UPDATE` perangkat lain sebelum seluruh klien menarik pembaruan. Akibatnya, klien dengan `localStorage` lebih tinggi terus menulis balik nilai `maxDailySeqVal` yang sudah usang ke `meta.json` melalui `updateCloudMeta`, memicu lompatan nomor antrian (contoh: `005` langsung melompat ke `007`).
* **Keputusan yang Diambil:**
  * Menetapkan `/oxygen_bekasi/daily_queue_sequence/{YYYY-MM-DD}` di DB 1 sebagai sumber otoritatif sequence cloud, dialokasikan secara atomik menggunakan Firebase RTDB `X-Firebase-ETag` / `If-Match` pada saat submit Gate-In (`allocateNextDailyQueueNumberFromCloud`).
  * Menghentikan penulisan `maxDailySeqVal` pada `updateCloudMeta` rutin selain aksi Gate-In baru, hapus (`SINGLE_DELETE`), atau reset (`CLEAR_DB1` / `CLEAR_ALL`).
  * Menambahkan `reconcileDailyMaxSeqFromCloud` agar `localStorage` klien selalu direkonsiliasi dua arah mengikuti data cloud aktual.
* **Konsekuensi & Dampak:**
  * Penomoran antrian harian tetap berurutan ketat tanpa lompatan maupun bentrokan meski multi-device beroperasi bersamaan.

---

### ADR-014: Penyimpanan Cache BA Inbound di IndexedDB & Migrasi API Libur CORS-Friendly
* **Konteks & Masalah:**
  1. Dokumen BA Inbound (`ba_documents`) menyimpan foto bukti base64 yang ukurannya dapat melebihi batas kuota `localStorage` (5 MB), sehingga memicu `QuotaExceededError` saat `loadBaInboundFromDB6` menyimpan ke `oxy_local_ba_inbound_v150` sekaligus menghapus cache lain.
  2. Layanan `day-off-api.vercel.app` berhenti beroperasi (`402 Payment Required / DEPLOYMENT_DISABLED`) tanpa header `Access-Control-Allow-Origin`, menyebabkan error CORS di konsol peramban.
* **Keputusan yang Diambil:**
  * Memindahkan cache lengkap BA Inbound (termasuk foto) ke object store `app_cache` di IndexedDB (`OxygenInboundLocalDB` v2), dengan fallback `localStorage` bebas foto (`stripBaPhotosForLocalCache`).
  * Mengganti endpoint libur nasional ke `https://raw.githubusercontent.com/guangrei/APIHariLibur_V2/main/holidays.json` yang mendukung CORS (`Access-Control-Allow-Origin: *`).
* **Konsekuensi & Dampak:**
  * Tidak ada lagi `QuotaExceededError` pada penyimpanan lokal maupun pembersihan paksa cache lain.
  * Pembaruan data hari libur nasional berjalan tanpa error CORS di browser.

---

### ADR-015: Klaster DB 12 Template PO (Create PO), Auto-Link Ketat DB 8 & Anti-Orphan PDF
* **Konteks & Masalah:**
  Supplier dan Seller membutuhkan dokumen standar **Purchase Order & Receiving (ASN)** (`Template_PO.pdf`) yang wajib dibawa oleh driver saat mengirimkan barang ke gudang Oxygen Commerce Bekasi. Pembuatan manual rawan kesalahan ketik deskripsi/varian SKU, dan dokumen PDF multi-halaman lama sering menyisakan ruang kosong berlebih atau mencetak header tabel tanpa isi (*orphan table header*) pada halaman terakhir yang hanya memuat blok SOP & tanda tangan.
* **Keputusan yang Diambil:**
  1. Menyediakan klaster mandiri **DB 12 (`ims-oxy-db12-createpo`)** untuk menyimpan dokumen Template PO (`/oxygen_bekasi/po_templates/{poId}`) yang terintegrasi langsung dengan **Schedule Inbound (DB 9)**.
  2. Menerapkan **Auto-Link & Validasi Penolakan Ketat terhadap Master SKU (DB 8)**: setiap `SKU Produk` (baik dari Bulk Upload Excel/CSV maupun Input Manual) wajib terdaftar di DB 8 dan memiliki `skuDeskripsi` tidak kosong; jika ada satu saja SKU yang belum terdaftar/kosong, penyimpanan ditolak penuh dan sistem menampilkan daftar baris + SKU yang wajib dilengkapi di Master SKU terlebih dahulu.
  3. Mendesain generator PDF `Template_PO` (`jsPDF` + `jspdf-autotable`) dengan margin A4 proporsional (`10mm`), baris tabel compact, dan **logika anti-orphan continuation header** (`showHead: 'firstPage'` + pemeriksaan posisi Y sebelum blok tanda tangan) sehingga header tabel hanya diulang di halaman 2+ apabila halaman tersebut benar-benar memuat baris item SKU.
* **Konsekuensi & Dampak:**
  * Standarisasi 100% antara data Master SKU Gudang (DB 8), jadwal kedatangan (DB 9), dan dokumen fisik `Template_PO.pdf` yang dibawa driver.
  * Hasil cetak PDF jauh lebih padat, rapi, dan bebas dari *orphan table header* di halaman tanda tangan.

---

### ADR-016: Menu Feedback Inbound Multi-Ticket (`#TKT-001`) & Group Chat Multi-Role di DB 11
* **Konteks & Masalah:**
  Saat satu armada inbound memiliki beberapa temuan kendala fisik sekaligus (misal SKU A *damage* dan SKU B *near expired*), koordinasi tindak lanjut antara tim gudang (`QC Inbound`, `Admin Inbound`, `Leader Inbound`, `Koordinator`) dan pihak eksternal/komersial (`Seller`, `BD Partnership`) membutuhkan ruang diskusi real-time per tiket tanpa mencampuradukkan status penyelesaian tiap kendala.
* **Keputusan yang Diambil:**
  1. Menghadirkan menu khusus **Feedback Inbound** yang terhubung dua arah dengan tombol `FU Seller` di Proses Bongkar, disimpan sepenuhnya di **DB 11** (`fu_seller`, `fu_tickets`, `fu_messages`, `fu_photos`).
  2. Mendukung **Multi-Ticket per Armada** (`#TKT-001`, `#TKT-002`...) beserta **Group Chat Multi-Role** per tiket dengan lampiran foto terkompresi.
  3. Menetapkan **Aturan Kalkulasi SLA Feedback Multi-Tiket**: `waktuFuSeller` diambil dari tiket pertama yang dibuka; selama masih ada minimal 1 tiket berstatus `Open`, SLA Feedback armada tetap berjalan (`Waiting Feedback`); `waktuDoneFeedback` hanya dikunci dari timestamp tiket terakhir yang ditutup ketika seluruh tiket pada armada tersebut telah berstatus `Closed`.
* **Konsekuensi & Dampak:**
  * Kolaborasi penyelesaian kendala inbound antara Gudang, Seller, dan BD Partnership terekam transparan dalam satu ruang chat per tiket tanpa membebani kuota DB 3/DB 5.
  * Perhitungan SLA Feedback mencerminkan durasi penyelesaian seluruh tiket kendala secara akurat.

### ADR-017: Zero-Leak Bandwidth Optimization (DB 6, DB 7, DB 8 & Global Meta/ETag) & Telemetry
* **Konteks & Masalah:**
  Pemakaian bandwidth Firebase Spark Plan melampaui kuota 10 GB akibat: (1) `cloudPollTick()` memanggil full `loadNotificationsFromDB7(true)` tiap 20 detik tanpa limit maupun pruning; (2) DB 8 (~805+ KB `master_sku.json`) disimpan di `localStorage` dan ditarik paksa saat startup/wake/`switchTab` tanpa `ETag`; (3) DB 6 (`ba_documents`) menyatukan base64 foto dengan metadata teks tanpa lazy-load maupun cek `meta_db6`; serta (4) `lastAction` global non-queue di DB 1 `meta.json` memicu full pull DB 1/2/3 (`remotePointerChanged`).
* **Keputusan yang Diambil:**
  1. **DB 7:** Menghentikan polling DB 7 di `cloudPollTick()`, menambahkan `meta_db7.json` + DB 1 `notificationsUpdatedAt`, bounded query `limitToLast=60`, `If-None-Match` ETag 304, throttle klik lonceng 12s, auto-pruning >120 node via `?shallow=true` + multi-path `PATCH null`, serta memperbaiki endpoint `Code.gs` menjadi `/notifications.json`.
  2. **DB 8:** Memindahkan cache ke IndexedDB (`db8_master_sku_v2`), single-flight promise lock, version hash + `meta_db8.json` + ETag 304, menghapus pemanggilan paksa di `resumeCloudSyncAfterWake`, & delta diff `PATCH`.
  3. **DB 6:** Memecah foto inline dari `ba_documents/{baId}` ke `ba_photos/{baId}` (lazy-loaded on-demand + IndexedDB), kompresi 800px quality `0.72`, `meta_db6.json` + DB 1 `baUpdatedAt` + ETag, & membersihkan reset/delete DB 6.
  4. **Global & Telemetri:** Mengisolasi `lastQueueAction`/`lastQueueRecordId`, menaikkan `CLOUD_IDLE_FULL_PULL_MS` ke 4 jam & `CLOUD_FULL_PULL_INTERVAL_MS` ke 6 jam (SSE-aware), query `allocateNextDailyQueueNumberFromCloud` terfilter `tanggal`, & menambahkan widget **Monitor Telemetri Bandwidth RTDB** per klaster di `#viewCloudDb`.

---

### ADR-018: Hardening Firebase Rules, Zero-Plaintext DB 2 & Client-Side E2EE (`public/crypto-engine.js`)
* **Konteks & Masalah:**
  URL Firebase RTDB bersifat dapat diakses publik bila `.read: true`, akun bawaan (`INITIAL_USERS`) dan password plaintext tersimpan di source/DB 2/`localStorage`, dan payload operasional tersimpan plaintext di RTDB.
* **Keputusan yang Diambil:**
  1. Menerapkan `database.rules.json` ketat (root `.read: false, .write: false`, kewajiban `auth != null`, isolasi `users_private/$uid` dan `user_keyrings/$uid` hanya ke `auth.uid === $uid`, serta `.indexOn` untuk DB 1/7/9/11/12).
  2. Menghapus seluruh password/PII hardcoded (`INITIAL_USERS = []`), menyediakan **First-Time Superuser Setup**, menggunakan `PBKDF2-SHA256` (120.000 iterasi + salt acak), dan mengenkripsi `users_private/$uid` menggunakan Personal Encryption Key (PEK) di RAM.
  3. Menghasilkan random 256-bit Workspace Master Data Key (WDK) yang di-wrap dengan PEK tiap user di `user_keyrings/$uid`, serta mengenkripsi seluruh record operasional DB 1–12 dengan `AES-256-GCM` + pre-kompresi `gzip` (`_oxyEnc: 2`). Menyediakan **Utilitas Migrasi Keamanan 1-Klik (Superuser-Only)** di menu Cloud & DB.

---

### ADR-019: Isolasi Mobile UI (`< 1024px`), Konsolidasi Profil/Logout Drawer & Posisi Speaker CSS
* **Konteks & Masalah:**
  Pada tampilan mobile (`< 1024px`), header menampung tombol hamburger, avatar dropdown, dan logout bersama lonceng notifikasi sehingga sempit di layar `360px`–`412px`, sementara floating kontrol **Suara** (`#gateInSpeakerControl`) menggunakan posisi inline `bottom:24px;z-index:60` yang menutupi tab kanan `#mobileBottomNav` (`Profile`/`Schedule`).
* **Keputusan yang Diambil:**
  1. Membatasi header mobile `< 1024px` hanya menampilkan logo kiri & `#headerNotificationDropdownWrapper` di pojok kanan atas (`#btnHeaderSidebarToggle` dan `#headerDesktopLogoutBtn` menggunakan `hidden lg:flex`; `#headerUserDropdownWrapper` disembunyikan). Drawer mobile tetap diakses lewat edge swipe kiri-ke-kanan (`initSidebarTouchSwipeGesture`).
  2. Memindahkan elemen `#cloudStatusRow`/`#cloudStatusBadgeMenu` (tanpa duplikasi ID) dan tombol `#btnSidebarMobileLogout` (`lg:hidden`) ke footer `#appSidebar`, serta menjadikan `#sidebarUserAccountWrap` tombol klik ke `switchTab('account')` + `closeSidebarExplicit()` tanpa mengubah footer/header desktop (`>= 1024px`).
  3. Mengganti positioning inline `speaker-alert.js` menjadi class CSS `.oxy-speaker-control` dengan media query `< 1024px` (`bottom: calc(64px + env(safe-area-inset-bottom, 0px) + 10px); z-index: 35;`) agar selalu responsif di atas `#mobileBottomNav` (`h-16`, `z-[38]`) namun tetap di bawah overlay modal.
* **Konsekuensi & Dampak:**
  * Header mobile bebas sesak/overflow di `360px`–`412px`, kontrol akun & logout terkonsolidasi rapi di drawer mobile, dan seluruh tab `#mobileBottomNav` 100% dapat diklik tanpa tertutup kontrol speaker, sementara tampilan desktop `>= 1024px` tidak berubah sedikit pun.

---

### ADR-020: Compact Mobile Form Input Antrian Inbound (`< 640px`) & Sticky Submit Bar (`bottom-16`)
* **Konteks & Masalah:**
  Pada tampilan mobile (`390×844`), seluruh field pada `#formSecurityInbound` menumpuk 1 kolom sehingga total tinggi halaman mencapai `1325px` (`viewHeight: 1172px`) dan tombol simpan berada jauh di bawah lipatan layar (`y=1176px`).
* **Keputusan yang Diambil:**
  1. Memadatkan header form, jarak vertikal, dan pasangan input (`grid-cols-2`) menggunakan class mobile-first dengan override `sm:`/`lg:` untuk mengembalikan tampilan desktop `100%` seperti semula tanpa menyentuh `id`, `name`, `onchange`, `onsubmit`, maupun logic `public/ops.js`.
  2. Menetapkan aturan CSS `@media (max-width: 639.98px) #formSecurityInbound` dengan `min-height: 36px` (`37px`) & `font-size: 13px` guna memenuhi tap target & mencegah auto-zoom iOS.
  3. Menggunakan `overflow-x-clip lg:overflow-hidden` pada kontainer kartu agar `#inboundSubmitBar` dapat berposisi `sticky bottom-16 lg:static` tepat di atas `#mobileBottomNav`, sembari menyesuaikan offset `.oxy-speaker-control` saat `#viewInputSecurity` terbuka.
* **Konsekuensi & Dampak:**
  * Tinggi `#viewInputSecurity` pada `390×844` berkurang **45.4%** (`1172px` $\rightarrow$ `640px`), selaras palet Oxygen Commerce, dan seluruh mode `Masuk`/`Keluar`/`Tolak` berfungsi identik di mobile & desktop.

---

### ADR-021: Desain Mobile Google Calendar Schedule Inbound (`< 640px`) & Collapsible Filter Scope `schedule`
* **Konteks & Masalah:**
  Menu Schedule Inbound (`#viewMonitorSchedule`) sebelumnya memaksa tampilan Mingguan 7 kartu bertumpuk dan grid Bulanan `min-w-[560px]` dengan horizontal scroll di layar `< 640px`, disertai toolbar + banner + dropdown status besar di atas lipatan serta tabel HTML `<table>` yang lebar pada layar smartphone `360px`–`412px`.
* **Keputusan yang Diambil:**
  1. Menginisialisasi `scheduleCalendarMode = 'DAILY'` fokus hari ini hanya saat boot pertama di `< 640px` tanpa preferensi user (`_scheduleCalendarUserPickedMode`), sambil mempertahankan mode `'WEEKLY'` default di desktop dan semua pilihan mode user berikutnya.
  2. Menghubungkan scope `'schedule'` pada `core.js` ke panel `#scheduleSearchFilter.compact-filter-panel` + `#mobileScheduleFilterToggle`, menyisakan slim bar 1 baris (`#scheduleMobileSlimHeader`) saat collapsed, serta mereset CSS `#scheduleSearchFilter` ke `position: static` pada `>= 640.02px` agar alur & dropdown desktop tidak berubah.
  3. Merender blok mobile `sm:hidden` berarsitektur Google Calendar (Daily Schedule view via helper bersama `renderMobileScheduleAgendaHtml()`, Weekly 7-day strip + `selectMobileScheduleFocusDate()`, Monthly grid `44px` dot/indicator `+N` + swipe touch gesture via `initScheduleGridSwipeGesture()`) dan `#scheduleReportMobileList` (stacked 2-line cards) berdampingan dengan markup desktop `hidden sm:...` tanpa mengubah fungsi bisnis/RBAC/DB 9 mana pun.
* **Konsekuensi & Dampak:**
  * Zero horizontal overflow pada `360px`, `390px`, `412px`, dan `1440px`, navigasi harian/mingguan/bulanan jauh lebih ringan dan cepat satu tangan dengan `pb-20 sm:pb-0` aman di atas `#mobileBottomNav`, sedangkan desktop `>= 640px` identik 100% tanpa regresi.

---

### ADR-022: Bottom/Full-Sheet Mobile Modals (`#scheduleInputModal`, `#createPoFormModal`, Reject & PDF Preview) & Perbaikan Stacking Context
* **Konteks & Masalah:**
  Pada viewport smartphone (`< 640px`), `#scheduleInputModal` terjebak di dalam stacking context `<main id="mainAppContent" class="relative z-10">` sehingga bagian atas dan bawahnya tertindih `<header.oxygen-ribbon z-50>` dan `<nav id="mobileBottomNav" z-[38]>`, sementara panjang kontennya mencapai `1058px` (`1.25×` tinggi layar `390×844`). Di sisi lain, `#createPoFormModal`, `#createPoSkuRejectModal`, dan `#createPoPdfPreviewModal` memicu wrapping switcher (`min-w-[300px]`), tabel sempit horizontal di mobile, serta keterbatasan ruang dropdown SKU manual.
* **Keputusan yang Diambil:**
  1. Memindahkan `#scheduleInputModal` ke luar `<main>` (sebelum `#scheduleDetailModal`) pada `index.html` serta menambahkan penanganan tombol `Escape` berurutan di `public/core.js` untuk modal Create PO & Schedule Inbound.
  2. Menerapkan bottom-sheet (`max-h-[94dvh]`) dengan header/footer sticky safe-area (`44px`), chip Akun 1 baris, 2-tab switcher ASN/PO mobile, textarea auto-grow `min-height: 44px`, dan helper CSS `13px`/`min-h-36px` (tanpa mengubah desktop `sm:`/`lg:`).
  3. Mengubah `#createPoFormModal` dan `#createPoPdfPreviewModal` menjadi full-height sheet (`100dvh`) serta `#createPoSkuRejectModal` menjadi bottom-sheet dengan Info PO auto-collapse khusus saat seluruh 4 field header sudah terisi + prefill, segmented control proporsional, panel Manual `grid-cols-12` (mencegah tumpang tindih ikon kalender pada `Exp Date`), kartu draft `sm:hidden` (`#createPoDraftItemsMobileList`) + `#createPoSkuRejectMobileList`, dan badge footer unik (`#createPoFooterMobileRowsBadge`, `#createPoFooterMobileQtyBadge`).
* **Konsekuensi & Dampak:**
  * `#scheduleInputModal` tidak lagi tertutup header maupun `#mobileBottomNav` (`coveredByHeader = false`), tinggi konten form berkurang **39.9%** (`1058px` $\rightarrow$ `636px`), seluruh tap target `>= 36px` (`>= 44px` di footer), zero horizontal overflow (`360px`/`390px`/`412px`), serta desktop `>= 640px` tetap identik 100%.

---

### ADR-023: Bottom-Sheet Mobile `#scheduleDetailModal` & Konsolidasi Kartu KPI/SLA ke Tab `Performance SLA` pada `#monitorMobileTabBar` (`< 640px`)
* **Konteks & Masalah:**
  1. Pada layar smartphone (`< 640px`), popup Rincian Jadwal Inbound (`#scheduleDetailModal`) sebelumnya tampil sebagai dialog tengah dengan Baris 1 bertumpuk vertikal (`grid-cols-1 sm:grid-cols-3`) sehingga memakan tinggi vertikal berlebih dan tombol tutup serta footer kurang optimal dijangkau satu tangan.
  2. Pada menu Live Monitoring (`#viewLiveMonitoring`), tab mobile `#monitorMobileTabBar` perlu menggunakan penamaan operasional yang lebih jelas (`Tabel Monitoring`, `Performance SLA`, `Traffic Inbound`, `Antrian Aktif`) dan menyatukan kartu metrik ringkasan (`#monitorMetricsSection`) serta 4 kartu rincian SLA (`#monitorSlaBreakdownSection`) eksklusif di dalam tab **`Performance SLA`** agar tab `Tabel Monitoring`, `Traffic Inbound`, dan `Antrian Aktif` langsung menampilkan konten utamanya di atas lipatan layar tanpa terdorong oleh deretan kartu KPI/SLA.
* **Keputusan yang Diambil:**
  1. Mengubah `#scheduleDetailModal` menjadi bottom-sheet pada `< 640px` (`items-end sm:items-center p-0 sm:p-5`, `rounded-t-2xl rounded-b-none sm:rounded-2xl max-h-[92dvh] sm:max-h-[90vh]`), header Oxygen gradient compact dengan tombol Exit `X` `w-9 h-9` (`fa-xmark`, `aria-label="Tutup Detail Jadwal Inbound"`), Baris 1 `grid-cols-3 gap-1.5 sm:gap-3` (Tanggal Kedatangan + PO Release, Nama Brand, Estimasi Qty), Baris 2 `grid-cols-2 gap-2 sm:gap-3` (Nomor ASN/IN & Nomor PO), kartu Koneksi Armada compact, serta sticky safe-area footer (`min-h-[38px]`) dengan mempertahankan seluruh 25 ID & tampilan desktop `>= 640px`.
  2. Memperbarui label tab pada `#monitorMobileTabBar` menjadi **`Tabel Monitoring`**, **`Performance SLA`**, **`Traffic Inbound`**, dan **`Antrian Aktif`**, serta memperbarui `switchMobileMonitorTab(tabKey)` di `public/auth.js` untuk menerapkan `.mobile-kpi-hidden` (`data-mobile-tab-hidden="true"`) pada `#monitorMetricsSection` dan `#monitorSlaBreakdownSection` ketika tab aktif bukan `'pie'` / `'metrics'`. Karena `.mobile-kpi-hidden` dibatasi di `@media (max-width: 639.98px)`, tampilan desktop `>= 640px` tetap menampilkan seluruh kartu metrik, 4 kartu SLA, grafik, dan tabel secara simultan.
* **Konsekuensi & Dampak:**
  * `#scheduleDetailModal` di mobile hemat ruang vertikal dengan 3 kolom ringkasan Baris 1 dan 2 kolom dokumen Baris 2 yang langsung terbaca tanpa scroll panjang.
  * Pada Live Monitoring mobile, tab `Tabel Monitoring`, `Traffic Inbound`, dan `Antrian Aktif` langsung fokus ke kontennya, sementara tab `Performance SLA` menyatukan kartu ringkasan armada, 4 kartu SLA, dan Pie Chart SLA dalam satu tampilan analitik terpadu.

---

### ADR-024: Penggantian Kartu Metrik Waiting Feedback dengan Akurasi Jadwal (Ada di Jadwal vs Tidak Ada di Jadwal) pada Monitoring Inbound
* **Konteks & Masalah:**
  Pada baris kartu 4 Breakdown SLA (`#monitorSlaBreakdownSection`), kartu ke-4 sebelumnya dialokasikan untuk "Waiting Feedback" (Follow Up Seller/BD). Seiring dengan evolusi fitur Feedback Inbound menjadi modul mandiri di DB 11, pengawasan operasional gerbang gudang lebih membutuhkan visibilitas langsung terhadap kepatuhan jadwal kedatangan fisik armada: berapa banyak armada yang tiba sesuai Schedule Inbound resmi ("Ada di Jadwal") berbanding dengan armada yang langsung datang tanpa reservasi jadwal sebelumnya ("Tidak Ada di Jadwal").
* **Keputusan yang Diambil:**
  1. Mengganti isi kartu ke-4 pada `#cardSlaFuSellerBox` menjadi **`AKURASI JADWAL`** dengan ikon kalender biru Oxygen `<i class="fa-solid fa-calendar-check text-[#0077d8]"></i>` (menyelaraskan dengan nomenklatur Akurasi Jadwal pada ADR-011).
  2. Menempatkan dua sub-kartu interaktif:
     - Kiri: `Ada di Jadwal` (`#slaCardScheduleMatched`, latar `bg-sky-50`, teks `text-sky-700`, klik memicu `handleInteractiveMetricClick('SLA', 'IN_SCHEDULE')`).
     - Kanan: `Tidak Ada di Jadwal` (`#slaCardScheduleUnmatched`, latar `bg-amber-50`, teks `text-amber-600`, klik memicu `handleInteractiveMetricClick('SLA', 'OUT_OF_SCHEDULE')`).
  3. Mempertahankan ID kontainer `#cardSlaFuSellerBox` agar tetap terlindungi hak akses Role Management (`perm.canViewMonitorSlaFuSeller`) tanpa menimbulkan regresi breaking changes.
  4. Menambahkan opsi `<option value="IN_SCHEDULE">` dan `<option value="OUT_OF_SCHEDULE">` pada filter dropdown `#filterSla`, serta memperbarui filter tabel dan perhitungan dashboard pada `public/monitor.js`.
* **Konsekuensi & Dampak:**
  * Operator, Supervisor, dan Security dapat langsung mengetahui kepatuhan kedatangan armada terhadap jadwal inbound secara real-time di Desktop maupun Mobile.
  * Klik pada kartu langsung memfilter tabel antrian armada secara instan ke kelompok yang diinginkan.
  * Zero regression pada modul Feedback Inbound, DB 11, maupun sistem otorisasi RBAC yang telah berjalan.

---
*Arsip Keputusan Desain & Arsitektur &bull; Inbound Management System (IMS) Oxygen Commerce &bull; Delva Gestio.*
