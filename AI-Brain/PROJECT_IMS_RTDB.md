# PROJECT_IMS_RTDB.md — Inbound Management System (IMS)
## Oxygen Commerce Warehouse Bekasi • Arsitektur Multi-Database Firebase RTDB

Dokumentasi komprehensif, arsitektur teknis, peta klaster Multi-Database Firebase Realtime Database (RTDB), skema data, kredensial pengguna, matriks hak akses (RBAC), alur siklus hidup operasional, dan seluruh fitur pada aplikasi **Inbound Management System (IMS)** Oxygen Commerce Warehouse Bekasi.

> **Tautan Terkait (Brain Graph):**  
> [[CURRENT_TASK_RTDB]] • [[DECISIONS_RTDB]] • [[RELEASE_NOTES_RTDB]] • [[GEMINI_RTDB]] • [[PANDUAN_SETUP_GDRIVE_RTDB]]

---

## 1. Ringkasan Eksekutif Sistem

| Atribut | Keterangan |
| :--- | :--- |
| **Nama Aplikasi** | Inbound Management System (IMS) — Oxygen Commerce Warehouse Bekasi |
| **Versi Aktif** | `v1.5.7` (E2EE Security, Zero-Knowledge Auth & Zero-Leak Bandwidth Edition) |
| **Pengembang** | Delva Gestio |
| **Tujuan Sistem** | Mengelola seluruh siklus operasional penerimaan barang (inbound logistics) pergudangan secara digital, transparan, dan real-time: reservasi jadwal kedatangan supplier, pembuatan dokumen Template PO / Create PO berbasis SKU (DB 12), antrian gerbang masuk/keluar, proses fisik bongkar muat & QC, pencatatan multi-tiket kendala & group chat Feedback Inbound (DB 11), verifikasi dokumen SJ/PO/DO, penanganan Berita Acara (BA) ketidaksesuaian/kerusakan/kelebihan barang, hingga audit SLA pergudangan. |
| **Arsitektur Frontend** | Vanilla JavaScript Modular (ES6+), HTML5 Single Page Application, Tailwind CSS (v4 / CDN) |
| **Arsitektur Backend** | 12-Cluster Multi-Database Firebase Realtime Database (RTDB) + IndexedDB Local Storage Fallback |
| **Target Hosting** | Firebase Hosting (`imsoxycom`) |
| **Pustaka Eksternal** | Font Awesome 6.5.1, SheetJS (XLSX v0.18.5), jsPDF (v2.5.1) + AutoTable (v3.5.31), Web Speech API (TTS) |

---

## 2. Arsitektur Multi-Database Firebase RTDB (12-Cluster Split Architecture)

Untuk mengatasi keterbatasan kuota bandwidth Spark Plan Firebase (10 GB transfer/bulan dan 1 GB storage per basis data) serta mencegah *bottleneck* performa akibat pemuatan data gambar dan dokumen berat, sistem menerapkan **pemisahan 12 basis data independen**.

Prefix root data di seluruh klaster cloud: `/oxygen_bekasi/`.

### 2.1. Tabel Rangkuman Klaster Database

| Klaster | Nama & Peran Basis Data | URL Endpoint Firebase RTDB |
| :---: | :--- | :--- |
| **DB 1** | **Gate Text & Meta Coordinator** | `https://ims-oxy-db1-gate-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 2** | **Auth, Users & Roles** | `https://ims-oxy-db2-auth-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 3** | **Unloading Progress & Qty** | `https://ims-oxy-db3-unloading-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 4** | **Storage Foto Gate (Masuk/Keluar)** | `https://ims-oxy-db4-fotogate-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 5** | **Storage Foto Bongkar Muat (QC & SJ)** | `https://ims-oxy-db5-fotobongkar-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 6** | **Rekap BA Inbound & SKU Discrepancies** | `https://ims-oxy-db6-inbdtl-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 7** | **Log Aktivitas & Notifikasi Realtime** | `https://ims-oxy-db7-notifikasi-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 8** | **Master SKU Gudang (Warehouse Setup)** | `https://ims-oxy-db8-mastersku-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 9** | **Schedule Inbound & Kalender Monitoring** | `https://ims-oxy-db9-scheduleinb-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 10** | **Storage File PDF SJ / PO / DO** | `https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 11** | **Storage Log, Multi-Tiket & Group Chat Feedback Inbound (FU Seller/BD)** | `https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app` |
| **DB 12** | **Create PO / Template PO (Driver Supplier)** | `https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app` |

---

### 2.2. Struktur Node & Skema Data per Database

#### 1. DB 1 — Gate Text & Meta Coordinator
* **URL:** `https://ims-oxy-db1-gate-default-rtdb.asia-southeast1.firebasedatabase.app`
* **Node Koordinasi SSE:** `/oxygen_bekasi/meta.json`
  * Berfungsi sebagai *hub* koordinasi pembaruan real-time antar pengguna. Browser mendengarkan endpoint ini melalui Server-Sent Events (`EventSource`).
  ```json
  {
    "gateUpdatedAt": 1730000000000,
    "unloadingUpdatedAt": 1730000000000,
    "queuesUpdatedAt": 1730000000000,
    "rolesUpdatedAt": 1730000000000,
    "usersUpdatedAt": 1730000000000,
    "masterSkuUpdatedAt": 1730000000000,
    "scheduleUpdatedAt": 1730000000000,
    "fuSellerUpdatedAt": 1730000000000,
    "createPoUpdatedAt": 1730000000000,
    "lastRecordId": "rec_1730000000000_abc12",
    "lastAction": "GATE_IN"
  }
  ```
* **Node Data Gerbang:** `/oxygen_bekasi/queues_gate/{recordId}.json`
  ```json
  {
    "id": "rec_1730000000000_abc12",
    "noAntrian": "001",
    "nomorPolisi": "B 9876 XYZ",
    "namaDriver": "Budi Santoso",
    "namaVendorEkspedisi": "JNE Cargo",
    "namaSupplier": "PT Herbal Sejahtera",
    "jenisArmada": "CDD Box",
    "tujuan": "Inbound Regular",
    "waktuMasuk": "2026-11-12 08:30:00",
    "waktuKeluar": "",
    "status": "Masuk",
    "securityGateIn": "sec1",
    "securityGateOut": "",
    "gateKeterangan": "Pintu Belakang Disegel",
    "alasanTolak": "",
    "createdAt": 1730000000000,
    "updatedAt": 1730000000000
  }
  ```
* **Node Kunci Antrian Harian:** `/oxygen_bekasi/sequence_locks/{dateStr}.json` (misal `2026-11-12`)
  ```json
  {
    "currentMaxSeq": 15,
    "lastAssignedAt": "2026-11-12 14:20:11"
  }
  ```

#### 2. DB 2 — Auth, Users & Roles
* **URL:** `https://ims-oxy-db2-auth-default-rtdb.asia-southeast1.firebasedatabase.app`
* **Node Roles:** `/oxygen_bekasi/roles.json`
  * Menyimpan array konfigurasi role dan granular permissions matriks RBAC.
* **Node Users:** `/oxygen_bekasi/users.json`
  ```json
  {
    "username": "superuser",
    "password": "hashed_or_plain_credential",
    "fullName": "Delva Gestio (Superuser)",
    "role": "Superuser",
    "email": "delva@oxygencommerce.com",
    "phone": "081200000001",
    "birthDate": "1996-08-08",
    "gender": "Laki-laki",
    "department": "Operations Management",
    "isActive": true,
    "lastLogin": "2026-11-12 08:00:00"
  }
  ```

#### 3. DB 3 — Unloading Progress & Qty
* **URL:** `https://ims-oxy-db3-unloading-default-rtdb.asia-southeast1.firebasedatabase.app`
* **Node Progres Bongkar:** `/oxygen_bekasi/queues_unloading/{recordId}.json`
  ```json
  {
    "id": "rec_1730000000000_abc12",
    "namaBrand": "Brand A, Brand B",
    "totalPalet": 4,
    "totalKoli": 120,
    "totalPcs": 3600,
    "statusBongkar": "Selesai Lengkap (QC + SJ/PO/DO)",
    "qcOfficer": "qc1",
    "adminSjOfficer": "admin",
    "nomorSjDo": "SJ/2026/XI/0089",
    "catatanQcBongkar": "Kondisi kardus luar mulus",
    "waktuStartUnloading": "2026-11-12 09:15:00",
    "waktuFinishUnloading": "2026-11-12 11:45:00",
    "waktuUploadSj": "2026-11-12 12:00:00",
    "slaAntrianStatus": "On-Time",
    "slaAntrianDuration": 2700,
    "alasanLateAntrian": "",
    "slaBongkarStatus": "On-Time",
    "slaBongkarDuration": 9000,
    "alasanDelayBongkar": "",
    "slaTurnaroundStatus": "On-Time",
    "slaTurnaroundDuration": 14400,
    "waktuFuSeller": "2026-11-12 10:00:00",
    "waktuDoneFeedback": "2026-11-12 10:45:00"
  }
  ```

#### 4. DB 4 — Storage Foto Gate
* **URL:** `https://ims-oxy-db4-fotogate-default-rtdb.asia-southeast1.firebasedatabase.app`
* **Node Foto Gate:** `/oxygen_bekasi/photos_gate/{recordId}.json`
  ```json
  {
    "fotoGateIn": "data:image/jpeg;base64,...",
    "fotoGateOut": "data:image/jpeg;base64,...",
    "fotoTolak": ""
  }
  ```
  *(Setiap foto telah diberi stempel watermark Canvas otomatis sebelum diunggah).*

#### 5. DB 5 — Storage Foto Bongkar Muat
* **URL:** `https://ims-oxy-db5-fotobongkar-default-rtdb.asia-southeast1.firebasedatabase.app`
* **Node Foto Bongkar:** `/oxygen_bekasi/photos_unloading/{recordId}.json`
  ```json
  {
    "fotoStartUnloading": "data:image/jpeg;base64,...",
    "fotoFinishUnloading": "data:image/jpeg;base64,...",
    "fotoTotalBarang": "data:image/jpeg;base64,...",
    "fotoSjDo": "data:image/jpeg;base64,..."
  }
  ```

#### 6. DB 6 — Rekap BA Inbound & SKU Discrepancies
* **URL:** `https://ims-oxy-db6-inbdtl-default-rtdb.asia-southeast1.firebasedatabase.app`
* **Node Dokumen BA:** `/oxygen_bekasi/ba_documents/{baId}.json`
  ```json
  {
    "id": "BA-20261112-001",
    "queueRecordId": "rec_1730000000000_abc12",
    "noBa": "BA/OXY-BKI/2026/11/001",
    "tanggalBa": "2026-11-12",
    "namaSupplier": "PT Herbal Sejahtera",
    "namaBrand": "Brand A",
    "nomorSj": "SJ/2026/XI/0089",
    "items": [
      {
        "skuCode": "SKU-HB-001",
        "skuName": "Herbal Tea 250ml",
        "qtySj": 500,
        "qtyFisik": 490,
        "qtySelisih": -10,
        "kondisi": "Kurang",
        "keterangan": "10 pcs bocor/hilang di transit",
        "fotoBukti": "data:image/jpeg;base64,..."
      }
    ],
    "tandaTanganAdmin": "data:image/png;base64,...",
    "tandaTanganDriver": "data:image/png;base64,...",
    "statusVerifikasi": "Disetujui"
  }
  ```
* **Node Metadata:** `/oxygen_bekasi/meta_db6.json` (`baUpdatedAt`)

#### 7. DB 7 — Log Aktivitas & Notifikasi Realtime
* **URL:** `https://ims-oxy-db7-notifikasi-default-rtdb.asia-southeast1.firebasedatabase.app`
* **Node Notifikasi:** `/oxygen_bekasi/notifications.json`
  ```json
  {
    "notif_1730000100": {
      "id": "notif_1730000100",
      "timestamp": 1730000100000,
      "timeFormattedWib": "12 Nov 2026, 08:30:15 WIB",
      "user": "sec1",
      "role": "Security",
      "action": "GATE_IN",
      "message": "Armada B 9876 XYZ (PT Herbal Sejahtera) tercatat Gate-In dengan Antrian #001",
      "recordId": "rec_1730000000000_abc12",
      "noAntrian": "001",
      "nomorPolisi": "B 9876 XYZ",
      "namaSupplier": "PT Herbal Sejahtera",
      "category": "OPERATIONAL_GATE"
    }
  }
  ```

#### 8. DB 8 — Master SKU Gudang (Warehouse Setup)
* **URL:** `https://ims-oxy-db8-mastersku-default-rtdb.asia-southeast1.firebasedatabase.app`
* **Node Master SKU:** `/oxygen_bekasi/master_sku.json`
  ```json
  {
    "SKU-HB-001": {
      "skuCode": "SKU-HB-001",
      "skuName": "Herbal Tea 250ml",
      "brand": "Brand A",
      "supplier": "PT Herbal Sejahtera",
      "category": "Beverage",
      "lengthCm": 10,
      "widthCm": 8,
      "heightCm": 15,
      "weightGr": 300,
      "cbm": 0.0012,
      "expRule": "FEFO",
      "barcode": "8991234567890",
      "isActive": true,
      "updatedAt": 1730000000000
    }
  }
  ```
* **Node Metadata:** `/oxygen_bekasi/meta_db8.json` (`masterSkuUpdatedAt`)

#### 9. DB 9 — Schedule Inbound Seller & Kalender Monitoring
* **URL:** `https://ims-oxy-db9-scheduleinb-default-rtdb.asia-southeast1.firebasedatabase.app`
* **Node Jadwal:** `/oxygen_bekasi/schedule_inbound/{scheduleId}.json`
  ```json
  {
    "id": "SCH-20261113-001",
    "tanggalKedatangan": "2026-11-13",
    "namaSupplier": "PT Herbal Sejahtera",
    "namaBrand": "Brand A",
    "nomorAsnInList": ["ASN-2026-1101", "IN-9921"],
    "nomorPoList": ["PO-OXY-8812"],
    "qtyPcsEstimasi": 5000,
    "keterangan": "Harap sediakan 6 palet kosong",
    "statusAkurasi": "Ada di Jadwal",
    "statusOperasional": "Belum Datang",
    "rescheduleDate": "",
    "rescheduleReason": "",
    "createdAt": 1730000000000,
    "createdBy": "seller",
    "updatedAt": 1730000000000
  }
  ```
* **Node Metadata:** `/oxygen_bekasi/meta_db9.json` (`scheduleUpdatedAt`)

#### 10. DB 10 — Storage File PDF SJ / PO / DO
* **URL:** `https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app`
* **Node Dokumen PDF:** `/oxygen_bekasi/pdf_sj_do/{recordId}.json`
  ```json
  {
    "pdfData": "data:application/pdf;base64,JVBERi0xLjQK...",
    "fileName": "Surat_Jalan_PT_Herbal_0089.pdf",
    "fileSize": 184520,
    "uploadedAt": "2026-11-12 12:00:00",
    "uploadedBy": "admin"
  }
  ```

#### 11. DB 11 — Storage Log, Multi-Tiket & Group Chat Feedback Inbound (FU Seller/BD)
* **URL:** `https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app`
* **Node Ringkasan & Tiket:** `/oxygen_bekasi/fu_seller/{recordId}.json` dan `/oxygen_bekasi/fu_tickets/{recordId}/{ticketId}.json`
  ```json
  {
    "id": "FU-SUB-1730000000000-1",
    "ticketCode": "#TKT-001",
    "category": "BARANG NED (EXPIRED <=18 BULAN)",
    "note": "Exp date produk tersisa 8 bulan",
    "status": "Done Feedback",
    "waktuFuSeller": "12 Nov 2026, 10.00 WIB",
    "waktuDoneFeedback": "12 Nov 2026, 10.45 WIB",
    "createdBy": "Dimas Arya Laksmana",
    "createdByRole": "QC Inbound",
    "closedBy": "TnT Beauty Shop",
    "closedNote": "Seller approve penerimaan dengan surat komitmen retur"
  }
  ```
* **Node Group Chat Multi-Role:** `/oxygen_bekasi/fu_messages/{recordId}/{ticketId}/{messageId}.json`
  ```json
  {
    "id": "MSG-1730000050000-abc",
    "ticketId": "FU-SUB-1730000000000-1",
    "senderUsername": "seller",
    "senderName": "TnT Beauty Shop",
    "senderRole": "Seller",
    "text": "Mohon diterima terlebih dahulu, surat komitmen retur kami lampirkan.",
    "photos": [],
    "createdAt": "12 Nov 2026, 10.20 WIB",
    "createdAtIso": "2026-11-12T03:20:00.000Z"
  }
  ```
* **Node Foto Kendala (Lazy Load):** `/oxygen_bekasi/fu_photos/{recordId}.json`
* **Node Metadata:** `/oxygen_bekasi/meta_db11.json` (`fuSellerUpdatedAt`)

#### 12. DB 12 — Create PO / Template PO (Driver Supplier)
* **URL:** `https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app`
* **Node Dokumen Template PO:** `/oxygen_bekasi/po_templates/{poId}.json`
  ```json
  {
    "id": "PO-1730000000000-XY12",
    "nomorPo": "IN2604141417486365",
    "tanggalPo": "2026-11-14",
    "namaPt": "PT TIRTA MAKMUR GEMILANG",
    "namaBrand": "Glad2Glow",
    "scheduleId": "SCH-20261113-001",
    "sourceMode": "UPLOAD",
    "status": "Ready PDF",
    "totalSkus": 16,
    "totalQty": 51192,
    "items": [
      {
        "no": 1,
        "kodeSku": "6932702102482",
        "skuDeskripsi": "Glad2Glow Peach Retinol Moisturizer 30g",
        "skuVarian": "MOISTURIZER",
        "qty": 2400,
        "basePrice": "",
        "tanggalKadaluarsa": ""
      }
    ],
    "createdBy": "seller",
    "createdByRole": "Seller",
    "createdAt": "2026-11-14T08:00:00.000Z",
    "updatedAt": "2026-11-14T08:00:00.000Z"
  }
  ```
* **Node Metadata:** `/oxygen_bekasi/meta_db12.json` (`createPoUpdatedAt`)

---

## 3. Kredensial Pengguna & Matriks Hak Akses (RBAC)

### 3.1. Daftar Akun Pengguna Bawaan Sistem

| Username | Password Bawaan | Nama Lengkap / Staf | Role | Departemen |
| :--- | :---: | :--- | :--- | :--- |
| `superuser` | `123456` | Delva Gestio (Superuser) | `Superuser` | Operations Management |
| `delvajah` | `123456` | Delva Gestio | `Superuser` | Supervisor Inbound |
| `delva` | `123456` | Delva Gestio | `Superuser` | Operations Management |
| `koordinator` | `123456` | Koordinator Inbound Bekasi | `Koordinator` | Inbound Operations |
| `koordinator1` | `123456` | Robby Rahayu | `Koordinator` | Inbound Operations |
| `koordinator2` | `123456` | Dwi Adi Saputra | `Koordinator` | Inbound Operations |
| `dansec` | `123456` | Komandan Security Gudang | `Komandan Security` | Security Gudang |
| `sec1` | `123456` | Iqbal Ardiyansah | `Security` | Security Gudang |
| `sec2` | `123456` | Muslimin | `Security` | Security Gudang |
| `sec3` | `123456` | Ahmad Sarjani | `Security` | Security Gudang |
| `SECURITY-BKI-MAULANA` | `123456` | Muhammad Maulana | `Security` | Security Gudang |
| `SECURITY-BKI-IQBAL` | `123456` | Ikbal Ardiansyah | `Security` | Security Gudang |
| `SECURITY-BKI-JAHAL` | `123456` | Charlesius Jahal | `Security` | Security Gudang |
| `SECURITY-BKI-MUSLIM` | `123456` | Muslimin | `Security` | Security Gudang |
| `SECURITY-BKI-FARHAD` | `123456` | Farhad | `Security` | Security Gudang |
| `SECURITY-BKI-SADEWO` | `123456` | Anggi Sadewo | `Security` | Security Gudang |
| `SECURITY-BKI-YUSUP` | `123456` | Muhamad Yusup | `Security` | Security Gudang |
| `SECURITY-BKI-FARHAN` | `123456` | Muhamad Farhan | `Security` | Security Gudang |
| `SECURITY-BKI-RAHMAT` | `123456` | Rahmat Anggi Mawardi | `Security` | Security Gudang |
| `SECURITY-BKI-SANTOSO` | `123456` | Edi Santoso | `Security` | Security Gudang |
| `admin` | `123456` | Admin Inbound Bekasi | `Admin Inbound` | Admin Inbound |
| `qc` | `123456` | Tim QC Inbound | `QC Inbound` | Quality Control Inbound |
| `qc1` | `123456` | Dimas Arya Laksmana | `QC Inbound` | Leader Inbound |
| `qc2` | `123456` | Chairul Hitami | `QC Inbound` | Quality Control Inbound |
| `leader` | `123456` | Leader Inbound Bekasi | `Leader Inbound` | Leader Inbound Operations |
| `seller` | `123456` | TnT Beauty Shop | `Seller` | Seller TnT Beauty Shop |
| `bd` | `123456` | Tim BD Partnership | `BD Partnership` | Business Development & Partnership |

---

### 3.2. Matriks Granular Hak Akses (RBAC — 9 Role & 47+ Parameter Izin)

Aplikasi memiliki **47+ parameter hak akses granular** pada 9 Role standar (termasuk `Leader Inbound` dan `BD Partnership`) yang dikonfigurasi melalui modul `public/core.js` dan `public/auth.js`:

* **Granular Permissions Fitur 1 — Template PO / Create PO (DB 12):**
  * `canViewCreatePo`: Melihat menu & daftar dokumen Template PO (`Superuser`, `Koordinator`, `Leader Inbound`, `QC Inbound`, `Admin Inbound`, `Seller`, `BD Partnership`).
  * `canCreatePoManual`: Membuat PO dengan input manual item SKU 1 per 1 (`Superuser`, `Koordinator`, `Leader Inbound`, `Admin Inbound`, `Seller`, `BD Partnership`).
  * `canBulkUploadPo`: Membuat PO dengan bulk upload Excel/CSV (`Superuser`, `Koordinator`, `Leader Inbound`, `Admin Inbound`, `Seller`, `BD Partnership`).
  * `canEditDeletePo`: Mengedit atau menghapus dokumen Template PO (`Superuser`, `Koordinator`, `Leader Inbound`, `Admin Inbound`, `Seller`).
  * `canDownloadPdfPo`: Mengunduh & mencetak PDF `Template_PO` (`Superuser`, `Koordinator`, `Leader Inbound`, `QC Inbound`, `Admin Inbound`, `Seller`, `BD Partnership`).
* **Granular Permissions Fitur 2 — Menu Feedback Inbound Multi-Ticket & Group Chat (DB 11):**
  * `canViewFeedbackInbound`: Membuka menu Feedback Inbound & melihat daftar tiket (`Superuser`, `Koordinator`, `Leader Inbound`, `QC Inbound`, `Admin Inbound`, `Seller`, `BD Partnership`).
  * `canCreateFuTicket`: Membuka tiket kendala baru `#TKT-001` (`Superuser`, `Koordinator`, `Leader Inbound`, `QC Inbound`, `Admin Inbound`).
  * `canReplyFeedbackChat`: Mengirim pesan & foto di ruang diskusi group chat (`Superuser`, `Koordinator`, `Leader Inbound`, `QC Inbound`, `Admin Inbound`, `Seller`, `BD Partnership`).
  * `canCloseFuTicket`: Menutup tiket kendala menjadi `Done Feedback` (`Superuser`, `Koordinator`, `Leader Inbound`, `QC Inbound`, `Admin Inbound`, `Seller`, `BD Partnership`).
  * `canDeleteFuTicket`: Menghapus tiket kendala (`Superuser`, `Koordinator`, `Leader Inbound`, `Admin Inbound`).

| Parameter Izin | Superuser | Koordinator | Dansec | Security | QC Inbound | Admin Inbound | Seller |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `canInputInbound` (Gate-In) | ✅ | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ |
| `canViewPending` (Antrian Aktif) | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| `canEditActiveVehicle` (Edit Data Antrian) | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| `canEditActiveVehiclePhoto` (Edit Foto Antrian) | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| `canDeleteActiveVehicle` | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `canViewUnloading` (Menu Bongkar) | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ❌ |
| `canInputQcPhotos` (Foto Bongkar 1-3) | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ |
| `canProcessUnloading` | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ |
| `canInputQcBrandPalet` | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ |
| `canInputAdminPcsKoli` | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ |
| `canInputSjDo` (No & Foto Dokumen) | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ |
| `canUploadPdfSjDo` (Upload PDF DB 10) | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ |
| `canActionFuSeller` (Kelola FU Seller DB 11) | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ❌ |
| `canInputSlaReason` (Isi Alasan Late SLA) | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ |
| `canManageBaInbound` (Buat & Edit BA DB 6) | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ❌ |
| `canVerifyBaInbound` (Verifikasi/Approve BA) | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ |
| `canExportPdf` (Unduh Laporan & BA PDF) | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ |
| `canExportCsv` (Ekspor Excel / CSV) | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ❌ |
| `canReceiveGateInSpeakerAlert` (TTS) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `canManageMasterSku` (Master SKU DB 8) | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ |
| `canInputScheduleInbound` (Input Jadwal DB 9) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| `canViewScheduleInbound` | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ |
| `canViewScheduleCalendar` | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ |
| `canViewScheduleTable` | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ |
| `canEditScheduleInbound` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| `canDeleteScheduleInbound` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| `canRescheduleInbound` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| `canExtendedEditScheduleInbound` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `canSuperuserEditDeleteSchedule` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `canViewMonitoring` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `canManageUsers` (Kelola Akun) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `canManageRoles` (Role Management) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `canManageCloudDb` (Konfigurasi URL DB) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `canForceDb2Ways` (Sinkronisasi Paksa 2-Arah) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `canDeleteInboundData` (Kelola & Hapus Data) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

---

## 4. Siklus Hidup Alur Operasional (Operational Workflow)

```mermaid
flowchart TD
    A["1. Reservasi Jadwal (Seller/Admin)<br>Schedule Inbound (DB 9)<br>Cutoff 20.00 WIB & Skip Minggu"] --> B["2. Gate-In (Security)<br>No. Antrian Harian 001, 002...<br>Foto Watermark Canvas (DB 1 & DB 4)<br>Speaker TTS Alert"]
    B --> C["3. Proses Bongkar Fisik & QC (QC Inbound)<br>Foto 1: Mulai Bongkar (Status 'Sedang Dibongkar')<br>Foto 2: Selesai Bongkar (Armada Kosong)<br>Foto 3: Total Pallet / Barang<br>Input Brand & Jml Palet (DB 3 & DB 5)"]
    C --> D{"Ada Kendala Fisik / SKU?"}
    D -- Ya --> E["4. Follow-Up Seller / BD (QC / Admin)<br>Catat Kasus Kendala ke DB 11<br>Upload Foto Bukti Kendala (DB 11)<br>Start FU & Tracking Feedback"]
    D -- Tidak --> F["5. Dokumen SJ/PO/DO (Admin Inbound)<br>Foto 4: Dokumen SJ / PO / DO<br>Upload PDF SJ/PO/DO (DB 10)<br>Input Total Pcs & Total Koli<br>SLA Reason jika Late"]
    E --> F
    F --> G{"Ada Selisih / Kerusakan Barang?"}
    G -- Ya --> H["6. Berita Acara Inbound (Admin Inbound)<br>Dokumen BA Inbound (DB 6)<br>Rincian Per SKU & Foto Selisih<br>Tanda Tangan Digital & Export PDF"]
    G -- Tidak --> I["7. Gate-Out / Checkout (Security)<br>Foto Gate-Out Watermark Canvas (DB 4)<br>Status 'Keluar' & Finalisasi SLA"]
    H --> I
```

### Penjelasan Tahapan:
1. **Reservasi Jadwal Inbound (Seller / Admin):**
   * Mengisi tanggal kedatangan, nama supplier, brand, estimasi pcs, catatan, serta multi-chip tags untuk **Nomor ASN / IN** dan **Nomor PO**.
   * Mematuhi **Aturan Cutoff Jam 20.00 WIB**:
     * Input sebelum jam 20.00 WIB $\rightarrow$ tanggal kedatangan paling cepat **H+1**.
     * Input mulai jam 20.00 WIB $\rightarrow$ kuota H+1 ditutup, kedatangan paling cepat **H+2**.
     * Tanggal Hari Berjalan (*Same-Day*) dan Tanggal Lampau diblokir mutlak.
     * Hari Minggu dan Hari Libur Nasional resmi otomatis dilewati (*skip* ke hari kerja berikutnya).
2. **Gate-In (Security):**
   * Armada tiba di pos gerbang. Security menginput nomor polisi, supir, vendor ekspedisi, supplier, jenis armada.
   * `queue-seq.js` menerbitkan nomor urut harian otomatis (`001`, `002`...).
   * Mengambil foto bukti fisik masuk dengan kamera/galeri. Canvas API membubuhkan watermark: `OXYGEN COMMERCE WH BEKASI • GATE-MASUK • TIMESTAMP: YYYY-MM-DD HH:mm:ss WIB`.
   * Teks disimpan ke DB 1, foto disimpan ke DB 4. Speaker TTS menyuarakan kedatangan armada.
3. **Proses Bongkar & QC Fisik (QC Inbound):**
   * Mengambil **Foto 1 (Mulai Bongkar)** saat pintu truk dibuka. Status berubah menjadi `Sedang Dibongkar`. Waktu start tercatat untuk menghitung SLA Antrian.
   * Setelah muatan kosong, mengambil **Foto 2 (Armada Kosong)** dan **Foto 3 (Total Barang / Pallet)**.
   * Menginput nama-nama brand dan jumlah palet fisik. Status menjadi `Finish Unloading QC`. Data teks ke DB 3, foto ke DB 5.
4. **Follow-Up Seller / BD (Opsional):**
   * Jika ada kendala (*Barang Damage*, *Barang NED*, *Kemasan Beda*, dll.), tim QC/Admin mencatat kasus kendala di modal FU Seller.
   * Log teks dan foto bukti kendala dialirkan ke **DB 11**.
   * Multi-case support: setiap kendala memiliki timestamp `Start FU` dan `Done Feedback` sendiri-sendiri, bisa ditutup per item atau serentak (*Done Sekaligus*).
5. **Administrasi SJ / PO / DO & Qty (Admin Inbound):**
   * Admin memeriksa fisik Surat Jalan, PO, dan Delivery Order.
   * Mengambil **Foto 4 (SJ/PO/DO)** dan mengunggah berkas PDF digital ke **DB 10**.
   * Menginput kuantitas nyata: **Total Pcs** dan **Total Koli**.
   * Status menjadi `Selesai Lengkap (QC + SJ/PO/DO)`.
6. **Berita Acara (BA) Inbound:**
   * Jika ada barang rusak, kurang, atau lebih dari surat jalan, Admin membuat dokumen BA Inbound di DB 6.
   * Menginput detail tiap SKU (qty SJ, qty fisik, selisih, foto barang rusak).
   * Dilengkapi penandatanganan digital di layar (Admin & Driver) dan ekspor PDF resmi.
7. **Gate-Out (Security):**
   * Armada meninggalkan gudang melalui pos gerbang. Security memvalidasi surat jalan jalan keluar.
   * Mengambil foto Gate-Out dengan watermark Canvas `GATE-KELUAR`. Status menjadi `Keluar`. Waktu keluar tercatat untuk kalkulasi SLA Turnaround total.

---

## 5. Formula & Batasan SLA (Service Level Agreement)

Aplikasi memiliki parameter SLA baku yang dikunci di level core (`public/core.js`):

| Jenis SLA | Titik Awal | Titik Akhir | Batas Maksimum | Kriteria Evaluasi |
| :--- | :--- | :--- | :---: | :--- |
| **SLA Antrian** | `waktuMasuk` (Gate-In) | `waktuStartUnloading` (Foto 1) | **$\le 2$ Jam** (120 Menit) | $\le 2$ jam: **On-Time**<br>$> 2$ jam: **Late** (Wajib isi alasan late antrian) |
| **SLA Bongkar** | `waktuStartUnloading` (Foto 1) | `waktuFinishUnloading` (Foto 2 & 3) | **$\le 4$ Jam** (240 Menit) | $\le 4$ jam: **On-Time**<br>$> 4$ jam: **Late / Delay** (Wajib isi alasan delay) |
| **SLA Turnaround Armada** | `waktuMasuk` (Gate-In) | `waktuKeluar` (Gate-Out) | **$\le 16$ Jam** (960 Menit) | $\le 16$ jam: **On-Time**<br>$> 16$ jam: **Late** |
| **SLA Follow-Up Seller** | `waktuMulai` (Start FU) | `waktuSelesai` (Done FU) | **$\le 2$ Jam** | Evaluasi responsivitas komunikasi seller |

---

## 6. Fitur-Fitur Utama Aplikasi

### 6.1. Modul Input Antrian & Engine Nomor Harian (`queue-seq.js`)
* Nomor antrian 3 digit (`001`, `002`...) yang berurutan dan terkunci per hari.
* Daily Sequence Lock tersimpan ganda di `localStorage` dan Firebase DB 1 untuk menjamin tidak ada duplikasi nomor saat reload browser atau multi-user bersamaan.
* Reset otomatis ke `001` setiap pergantian tanggal kalender (WIB).

### 6.2. Dashboard Monitoring Real-Time (`monitor.js`)
* **Live KPI Counters:** Total Masuk, Sedang Bongkar, Selesai Bongkar, Selesai Lengkap, Keluar, dan Ditolak.
* **Grafik Visual Interaktif:** Donut Chart status operasional dan Bar Chart perbandingan kepatuhan SLA (On-Time vs Late).
* **Tabel Monitoring Responsif:** Frozen/Sticky table thead, filter instan berdasarkan status, tanggal (Hari Ini, Kemarin, Rentang Kustom, Semua), dan pencarian nopol/vendor/supplier.
* **Photo Viewer Modal:** Menampilkan galeri foto Gate-In, Gate-Out, Foto 1-4 Bongkar, dan berkas PDF SJ/PO/DO.

### 6.3. Modul Schedule Inbound & Kalender Interaktif (`schedule-inbound.js`)
* **Multi-View Modes:** Tampilan Harian (Daily Card Chamfer `rounded-xl`), Mingguan (Weekly Pipeline), dan Bulanan (Monthly Grid).
* **Status Akurasi Kedatangan:** Sinkronisasi cerdas antara reservasi jadwal dan kedatangan fisik:
  * **"Ada di Jadwal"**: Armada datang sesuai registrasi jadwal sebelumnya.
  * **"Tidak Ada di Jadwal"**: Armada datang tanpa registrasi jadwal sebelumnya (*unscheduled*).
* **Proteksi Integritas Jadwal:** Jadwal yang berstatus *Done* atau *Reschedule* mengunci tombol edit dan reschedule secara otomatis.
* **Filter Independen:** Filter kalender dan filter tabel jadwal memiliki state independen (`scheduleCalendarActiveStatusFilter`).
* **Reporting H+1:** Tabel rekap jadwal kedatangan esok hari untuk persiapan kapasitas dock dan palet tim operasional malam.

### 6.4. Modul Master SKU Gudang (`master-sku.js` & DB 8)
* Katalog 2.051+ SKU aktif Oxygen Commerce.
* Auto-kalkulasi dimensi dan CBM (Cubic Meter / $m^3$): $\text{CBM} = \frac{P \times L \times T}{1.000.000}$.
* Aturan rotasi stok gudang: FEFO (*First Expired First Out*) atau FIFO (*First In First Out*).
* Import/Export massal menggunakan file Excel (.xlsx) dengan proteksi duplikasi kode SKU.

### 6.5. Modul Berita Acara Inbound (`export.js` & DB 6)
* Pembuatan BA fisik/SKU per supplier dan nomor surat jalan.
* Pencatatan selisih barang (kurang/lebih) dan barang rusak dengan foto bukti per SKU.
* Digital Signature Canvas pad untuk tanda tangan Admin Inbound dan Driver Vendor.
* Unduh Dokumen BA formal dalam format PDF standar A4 siap cetak.

### 6.6. Modul Feedback Inbound Multi-Tiket & Group Chat (`ops.js` & DB 11)
* Menu khusus **Feedback Inbound** (`#viewFeedbackInbound`) yang terhubung dua arah dengan tombol `FU Seller` di **Proses Bongkar**.
* Penanganan multi-tiket kendala per armada (`#TKT-001`, `#TKT-002`...): Barang Damage, Barang NED, Kemasan Beda, atau Kategori Baru.
* Ruang **Group Chat Multi-Role** per tiket (`QC Inbound`, `Admin Inbound`, `Leader Inbound`, `Koordinator`, `Seller`, `BD Partnership`, `Superuser`) dengan dukungan lampiran foto terkompresi.
* Logika SLA Multi-Tiket: `waktuFuSeller` diambil dari tiket pertama yang dibuka; selama masih ada tiket `Open` maka status tetap `Waiting Feedback`; ketika seluruh tiket ditutup (`Closed`), `waktuDoneFeedback` tercatat dari penutupan tiket paling terakhir.

### 6.6b. Modul Template PO / Create PO (`export.js` & DB 12)
* Pembuatan dokumen **Purchase Order & Receiving (ASN)** untuk dibawa pengemudi/driver supplier saat tiba di gudang Oxygen Commerce Bekasi.
* Terintegrasi langsung dengan **Schedule Inbound (DB 9)** (auto-fill No. PO/ASN, Tanggal Kedatangan, Nama PT Supplier, Nama Brand) serta memiliki menu mandiri **Template PO (Create PO)**.
* Dua mode input item SKU: **Bulk Upload Excel/CSV** (`Template_Upload_PO.xlsx` sheet `IMPORT`: `SKU Produk | Qty | Base Price | Tanggal Kadaluarsa`) dan **Input Manual 1 per 1** dengan live lookup ke **Master SKU (DB 8)**.
* **Validasi Penolakan Ketat Master SKU (DB 8):** Menolak penyimpanan secara penuh jika terdapat `SKU Produk` yang tidak terdaftar di DB 8 atau memiliki `skuDeskripsi` kosong, disertai daftar nomor baris + kode SKU yang wajib dilengkapi terlebih dahulu.
* **Generator PDF `Template_PO.pdf` Padat & Anti-Orphan:** Kertas A4 portrait margin `10mm`, baris tabel compact, dan header tabel lanjutan di halaman 2+ yang hanya dicetak jika masih terdapat baris item SKU (tidak pernah mencetak header tabel yatim di halaman tanda tangan/SOP).

### 6.7. Engine Stempel Watermark Canvas API
* Otomatisasi pembubuhan teks cap legalitas pada setiap foto fisik:
  * `OXYGEN COMMERCE WH BEKASI • [STATUS GERBANG / PROSES BONGKAR] • TIMESTAMP: YYYY-MM-DD HH:mm:ss WIB`.
  * Menjamin keaslian bukti audit dan mencegah manipulasi dokumen.

### 6.8. Notifikasi Lonceng & Detail Log Aktivitas Text-Only (`core.js`)
* Posisi notifikasi adaptif: dropdown desktop (`w-96`) dan mobile modal (`fixed inset-x-2 top-14`).
* Detail log interaktif: setiap baris log dapat diklik untuk membuka modal teks lengkap (nama staf pelaksana, timestamp WIB formal, data armada, no antrian, nopol, supplier, dan metadata teknis).
* **Text-Only Design:** Murni berbasis teks tanpa muatan foto untuk menghemat kuota data dan responsivitas seketika.

### 6.9. Text-to-Speech (TTS) Speaker Announcement (`speaker-alert.js`)
* Pengumuman suara otomatis melalui Web Speech API saat armada berhasil Gate-In.
* Format suara: *"Nomor antrian [001], armada [Nopol], supplier [Nama Supplier], silakan memasuki area parkir inbound"*.

### 6.10. Multi-Format Reporting & Export Engine (`export.js`)
* Ekspor data ke format **Excel (.xlsx)** dan **CSV**.
* Pemilih checklist kolom kustom (memilih kolom mana saja yang ingin disertakan).
* Ekspor laporan performa SLA dan ringkasan turnaround armada.

---

## 7. Penanganan Sinkronisasi & Mode Offline

1. **Sinkronisasi 2-Arah Otomatis:**
   * Browser berkomunikasi dengan Firebase RTDB menggunakan REST API dengan header `Cache-Control: no-cache`.
   * SSE listener pada `meta.json` mendeteksi mutasi data di klaster cloud dan memicu penarikan data secara *debounced* (500ms) tanpa me-reload antarmuka pengguna.
2. **IndexedDB Local Storage:**
   * Seluruh data armada disimpan ke IndexedDB browser (`OxygenInboundLocalDB`).
   * Jika koneksi internet terputus, sistem tetap dapat beroperasi (offline-first) dan otomatis mengirim antrian perubahan saat koneksi pulih (*auto-reconnect*).
3. **Proteksi Force Sync 2-Ways:**
   * Fitur sinkronisasi paksa dua arah dibatasi hanya untuk role `Superuser` guna mencegah konflik data dan lonjakan kuota Firebase.

---

## 8. Panduan Menjalankan & Perintah Operasional

```bash
# Menjalankan local dev server Vite (port 3000)
npm run dev

# Menjalankan seluruh rangkaian tes otomatis (1,546 skenario)
npm test

# Melakukan bundling kompilasi produksi ke folder dist/
npm run build

# Menjalankan server preview lokal dari folder dist/
npm run preview

# Melakukan deploy rilis ke Firebase Hosting
npm run deploy
```

---
*Dokumentasi Sistem Inbound Management System (IMS) &bull; Oxygen Commerce Warehouse Bekasi &bull; Dikelola oleh Delva Gestio.*
