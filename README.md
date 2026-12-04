# Oxygen Commerce — Inbound Management System (IMS)

![Version](https://img.shields.io/badge/version-1.5.7-blue)
![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?logo=vite&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Hosting_%26_12--Cluster_RTDB-FFCA28?logo=firebase&logoColor=black)

**Inbound Management System (IMS) — Warehouse Bekasi** adalah platform operasional gudang berbasis web untuk mengelola seluruh siklus inbound di **Oxygen Commerce Warehouse Bekasi**: mulai dari penjadwalan kedatangan (*Schedule Inbound*) dan pembuatan *Purchase Order* (PO), pencatatan antrian armada di pos keamanan (*Gate Security*), proses bongkar muat dan pemeriksaan kualitas (QC), komunikasi tindak lanjut penjual (*Follow-Up Seller*), penerbitan dokumen Berita Acara (BA) Inbound, hingga pemantauan *Multi-SLA* dan ekspor laporan.

> **Dibuat oleh:** Delva Gestio

---

## 📋 Daftar Isi

- [Gambaran Umum & Alur Operasional](#-gambaran-umum--alur-operasional)
- [Fitur Utama](#-fitur-utama)
- [Arsitektur 12-DB Firebase RTDB Split](#-arsitektur-12-db-firebase-rtdb-split)
- [Keamanan & Zero-Leak Quota Optimizer](#-keamanan--zero-leak-quota-optimizer)
- [Tech Stack](#-tech-stack)
- [Struktur Direktori](#-struktur-direktori)
- [Panduan Menjalankan Lokal (Quick Start)](#-panduan-menjalankan-lokal-quick-start)
- [Pengujian (QA & UAT)](#-pengujian-qa--uat)
- [Deployment & Backup Otomatis](#-deployment--backup-otomatis)
- [Catatan Repositori](#-catatan-repositori)

---

## 🔄 Gambaran Umum & Alur Operasional

Aplikasi ini dirancang untuk menyatukan tim **Security**, **QC Inbound**, **Admin**, **Leader**, **Koordinator**, **Seller**, dan **BD Partnership** dalam satu sistem terpadu secara *real-time*.

```mermaid
flowchart LR
    A["Schedule Inbound / Create PO"] --> B["Gate-In Security & Nomor Antrian"]
    B --> C["Armada Aktif & Proses Bongkar (QC)"]
    C --> D["Upload Foto & PDF Surat Jalan"]
    D --> E["Feedback Inbound / Follow-Up Seller"]
    E --> F["Berita Acara (BA) Inbound"]
    F --> G["Gate-Out / Selesai & Reporting"]
```

Diagram visual lengkap alur operasional inbound juga tersedia langsung di repositori:

![Alur Operasional Inbound Management System](./IMS%20Flow%20Inbound.png)

Dokumen versi PDF tersedia pada [IMS Flow Inbound.pdf](./IMS%20Flow%20Inbound.pdf) dan [Flowchart_Inbound_Management_System_Oxygen.pdf](./Flowchart_Inbound_Management_System_Oxygen.pdf).

---

## ✨ Fitur Utama

### 1. Portal Login, Autentikasi & Manajemen Peran (RBAC)
- **Zero-Knowledge Auth & Multi-Role (`public/auth.js`)**: Mendukung pengelolaan pengguna dan hak akses granular berbasis peran (*Role-Based Access Control*) untuk `Superuser`, `Koordinator`, `Leader`, `Admin`, `QC Inbound`, `Security`, `Seller`, dan `BD Partnership`.
- **Fast Boot Session (`public/boot-session.js`)**: Memulihkan sesi login sebelum script utama aplikasi berjalan untuk mencegah kedipan layar login saat halaman dimuat ulang.

### 2. Gate Security, Daily Queue & Speaker Alert
- **Daily Queue Sequence Engine (`public/queue-seq.js`)**: Menjamin penomoran antrian harian (`001`, `002`, `003`, dst.) berurutan secara konsisten, tersinkronisasi *real-time*, dan mencegah duplikasi nomor antrian maupun *race condition*.
- **Notifikasi Speaker Gate-In TTS (`public/speaker-alert.js`)**: Fitur pengumuman suara otomatis saat armada masuk (*Gate-In*) dengan kontrol izin peran (`canReceiveGateInSpeakerAlert`, default nonaktif dan dapat diaktifkan oleh Administrator pada Role Management).

### 3. Operasional Bongkar, Foto Dokumentasi & Feedback Inbound
- **Operational Engine (`public/ops.js`)**: Mengelola antrian gerbang keamanan, status armada aktif, pencatatan proses bongkar, unggah foto gerbang, foto proses bongkar, unggah dokumen PDF Surat Jalan, serta alasan keterlambatan SLA.
- **Feedback Inbound Multi-Ticket Group Chat (DB 11)**: Komunikasi tindak lanjut temuan/ketidaksesuaian inbound bersama tim dan *Seller* secara terstruktur per tiket.
- **Berita Acara (BA) Inbound**: Pembuatan, pengelolaan, dan riwayat dokumen BA Inbound.

### 4. Dashboard Monitoring & Multi-SLA Real-Time
- **Multi-SLA Engine (`public/monitor.js`)**: Memantau kepatuhan waktu operasional secara *real-time* dengan ambang batas SLA berikut:
  - **SLA Antrian**: Batas `2 jam` (peringatan di `90 menit`).
  - **SLA Bongkar**: Batas `4 jam` (peringatan di `3 jam`).
  - **SLA Receive**: Batas `4 jam`.
  - **SLA Turnaround Armada**: Batas `16 jam` (peringatan di `14 jam`).
  - **SLA Follow-Up Seller**: Batas `2 jam`.
- Dilengkapi grafik interaktif, ringkasan KPI armada (Total, Aktif/Sedang Bongkar, Selesai), dan tabel monitoring yang dapat difilter.

### 5. Schedule Inbound & Template / Create PO Engine
- **Schedule Inbound (`public/schedule-inbound.js`)**: Kalender penjadwalan kedatangan inbound dengan mode tampilan `DAILY`, `WEEKLY` (default), dan `MONTHLY`, termasuk pengelolaan hari libur.
- **Create PO & Template PO**: Pengelolaan pembuatan dan templat *Purchase Order* pada klaster database terpisah.

### 6. Master SKU & Warehouse Setup
- **Master SKU (`public/master-sku.js` & `public/master-sku-seed.json`)**: Manajemen data master SKU dengan paginasi dan sinkronisasi terdedikasi pada DB 8.

### 7. Export Engine (Excel `.xlsx`, CSV & PDF Report)
- **Custom Export & Report (`public/export.js`)**: Mendukung ekspor data ke format Excel (`.xlsx`), CSV, dan laporan PDF beserta preset ekspor kustom serta fitur pengelolaan/hapus data terpilih.

---

## 🗄️ Arsitektur 12-DB Firebase RTDB Split

Untuk menghindari *bottleneck* trafik, menjaga batas kuota Firebase Realtime Database, serta memisahkan data ringan dan data biner (foto/PDF), aplikasi membagi penyimpanan cloud ke dalam **12 klaster Firebase RTDB** (`DEFAULT_MULTI_DB_URLS` di `public/core.js`):

| Klaster | Endpoint / Nama Klaster | Peruntukan Data |
| :--- | :--- | :--- |
| **DB 1** | `ims-oxy-db1-gate` | Antrian Gate Security, metadata sinkronisasi (`meta`), pengaturan aplikasi, hari libur, counter antrian, dan lock |
| **DB 2** | `ims-oxy-db2-auth` | Direktori pengguna, peran (`roles`), indeks role, data privat terenkripsi, dan *user keyrings* |
| **DB 3** | `ims-oxy-db3-unloading` | Data proses bongkar (*unloading*), histori aktivitas, dan catatan operasional |
| **DB 4** | `ims-oxy-db4-fotogate` | Dokumentasi foto kedatangan armada di Gate Security |
| **DB 5** | `ims-oxy-db5-fotobongkar` | Dokumentasi foto selama proses bongkar muat |
| **DB 6** | `ims-oxy-db6-inbdtl` | Data detail Berita Acara (BA) Inbound dan foto terkait |
| **DB 7** | `ims-oxy-db7-notifikasi` | Stream notifikasi operasional aplikasi |
| **DB 8** | `ims-oxy-db8-mastersku` | Data Master SKU warehouse |
| **DB 9** | `ims-oxy-db9-scheduleinb` | Data jadwal kedatangan armada (*Schedule Inbound*) |
| **DB 10** | `ims-oxy-db10-uploadsjpdf` | Penyimpanan dokumen PDF Surat Jalan |
| **DB 11** | `ims-oxy-db11-followup` | Data tiket komunikasi *Feedback Inbound / Follow-Up Seller* |
| **DB 12** | `ims-oxy-db12-createpo` | Data *Create PO* dan templat PO |

Aplikasi juga menyimpan cache lokal di **IndexedDB (`OxygenInboundLocalDB`)** dan `localStorage` untuk performa responsif serta ketahanan saat koneksi tidak stabil.

---

## 🔒 Keamanan & Zero-Leak Quota Optimizer

- **Client-Side E2EE (`public/crypto-engine.js`)**:
  - Hashing kata sandi menggunakan **PBKDF2-SHA256**.
  - Enkripsi payload dengan **AES-256-GCM** dan pra-kompresi **Gzip**.
  - Manajemen kunci menggunakan *Personal Encryption Key* (PEK) dan *Workspace Master Data Key* (WDK) key-wrapping tanpa kunci hardcoded di kode klien.
- **Firebase Realtime Database Security Rules (`database.rules.json`)**:
  - Membatasi seluruh akses baca/tulis (`auth != null`) dan memvalidasi hak tulis sensitif (seperti `roles`, `users`, `user_roles_index`, `users_private`, dan `user_keyrings`) berdasarkan UID pengguna atau peran `Superuser`.
- **Zero-Leak Quota Optimizer & Telemetry (`public/db.js`)**:
  - Cache **ETag** per klaster untuk memaksimalkan respons `304 Not Modified` dan telemetri pemakaian bandwidth harian per klaster (`DB 1` s/d `DB 12`).
- **HTTP Security Headers (`firebase.json`)**:
  - Menyertakan header `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, dan `Referrer-Policy: strict-origin-when-cross-origin`.

---

## 🛠️ Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Build Tool & Dev Server** | Vite (`^8.3.0`), TypeScript (`^7.0.2`), `tsx` |
| **Frontend & UI** | HTML5, Vanilla JS Modular (`public/*.js`), React (`^19.0.1`), Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, Motion |
| **Database & Hosting** | Firebase Realtime Database (12-DB Split), Firebase Hosting, IndexedDB (`OxygenInboundLocalDB`) |
| **Kriptografi** | Web Crypto API (PBKDF2-SHA256, AES-256-GCM, Key Wrapping) |
| **Automasi Backup** | Google Apps Script (`google-apps-script/Code.gs`) ke Google Drive |
| **Pengujian** | Node.js Test Runner / Custom QA & UAT Scripts (`tests/*.test.cjs`) |

---

## 📁 Struktur Direktori

```text
inbound-management-system/
├── index.html                   # Entry point utama antarmuka IMS
├── package.json                 # Konfigurasi npm scripts & dependensi (v1.5.7)
├── vite.config.ts               # Konfigurasi Vite, React plugin, dan Tailwind CSS v4
├── firebase.json                # Konfigurasi Firebase Hosting & security headers
├── .firebaserc                  # Alias project Firebase (`imsoxycom`)
├── database.rules.json          # Security rules Firebase Realtime Database
├── public/
│   ├── core.js                  # Konfigurasi global, daftar 12-DB URL, konstanta SLA & state
│   ├── db.js                    # Database engine 12-DB split, ETag cache & bandwidth telemetry
│   ├── auth.js                  # Autentikasi, Firebase Auth bridge & Role Management
│   ├── boot-session.js          # Pemulihan sesi synchronous sebelum render awal
│   ├── crypto-engine.js         # Mesin kriptografi E2EE client-side (PBKDF2, PEK/WDK, AES-GCM)
│   ├── ops.js                   # Mesin operasional Gate, Bongkar, BA Inbound & Feedback DB 11
│   ├── monitor.js               # Dashboard monitoring, Multi-SLA engine & grafik interaktif
│   ├── export.js                # Mesin ekspor Excel (.xlsx), CSV, PDF & kelola hapus data
│   ├── master-sku.js            # Modul Master SKU & Warehouse Setup (DB 8)
│   ├── schedule-inbound.js      # Kalender Schedule Inbound (DB 9) & Create PO (DB 12)
│   ├── queue-seq.js             # Engine penomoran antrian harian Security
│   ├── speaker-alert.js         # Notifikasi suara TTS Gate-In Security
│   ├── styles.css               # Stylesheet utama aplikasi
│   └── ...                      # Aset gambar, ikon, dan seed Master SKU
├── google-apps-script/
│   └── Code.gs                  # Script backup mingguan & historis 12-DB ke Google Drive
├── scripts/                     # Script utilitas migrasi, audit data, ekspor & flowchart
├── tests/                       # Suite pengujian QA & UAT (termasuk 1000 skenario UAT)
└── IMS Flow Inbound.png         # Diagram visual alur operasional inbound
```

---

## 🚀 Panduan Menjalankan Lokal (Quick Start)

### Prasyarat
- **Node.js** (disarankan v18+ atau v20+) dan **npm**

### Langkah Instalasi & Menjalankan
1. **Clone repositori**
   ```bash
   git clone https://github.com/delvagestio/imsoxy-firebase.git
   cd imsoxy-firebase
   ```
2. **Instal dependensi**
   ```bash
   npm install
   ```
3. **Jalankan server pengembangan (port `3000`)**
   ```bash
   npm run dev
   ```
   Aplikasi dapat diakses melalui `http://localhost:3000`.
4. **Build produksi & preview lokal**
   ```bash
   npm run build
   npm run preview
   ```

---

## 🧪 Pengujian (QA & UAT)

Proyek dilengkapi 8 suite pengujian QA dan UAT yang mencakup audit keamanan, kuota bandwidth, sinkronisasi DB 11, tampilan mobile, dan 1.000 skenario UAT:

```bash
# Menjalankan seluruh suite pengujian QA & UAT
npm test

# Menjalankan khusus 1.000 skenario UAT
npm run test:uat
```

Daftar skrip pengujian di folder `tests/`:
- `qa-audit-v153.test.cjs`
- `qa-db11.test.cjs`
- `uat-1000-scenarios.test.cjs`
- `qa-v156.test.cjs`
- `qa-security-bandwidth.test.cjs`
- `qa-mobile-ui.test.cjs`
- `qa-mobile-schedule.test.cjs`
- `qa-mobile-modals.test.cjs`

---

## ☁️ Deployment & Backup Otomatis

### Deploy ke Firebase Hosting
Pastikan Anda sudah login ke Firebase CLI (`firebase login`) dengan akses ke project pada `.firebaserc` (`imsoxycom`):
```bash
npm run deploy
```
Perintah ini menjalankan `vite build` lalu `firebase deploy --only hosting`.

### Backup Otomatis ke Google Drive
File `google-apps-script/Code.gs` berisi Google Apps Script untuk mencadangkan data dari seluruh 12 klaster Firebase RTDB secara mingguan maupun historis ke Google Drive pada struktur folder `Oxygen Commerce > Project Apps > backup_database > [Bulan] > [Rentang Tanggal]`.

---

## 📌 Catatan Repositori

- **File Env & Rahasia**: File `.env*` dikecualikan melalui `.gitignore` dan aplikasi tidak menyimpan kunci enkripsi secara hardcoded di kode klien.
- **Dump SQL Migrasi (`migration_sql/`)**: Folder dump SQL hasil migrasi berukuran besar (termasuk file PDF dokumen > 100 MB) dikecualikan melalui `.gitignore` agar sesuai dengan batas ukuran file maksimum GitHub (`100 MB` per file).
