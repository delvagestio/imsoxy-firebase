# Panduan Backup Otomatis & Batch Historikal ke Google Drive (delva.gestio@gmail.com)

Dokumen ini menjelaskan cara menggunakan script Google Apps Script (GAS) untuk:
1. **Mem-backup seluruh data masa lalu (Historikal dari awal data s/d minggu kemarin 2 Nov - 8 Nov)** dan otomatis membaginya per pekan ke foldernya masing-masing di Google Drive.
2. **Menjalankan backup otomatis mingguan** setiap Hari Minggu jam 00:30 WIB.
3. **Membuka dan melihat kembali data arsip tersebut** di aplikasi Inbound Management System (IMS v1.5.6).

> **Tautan Terkait (Brain Graph):**  
> [[PROJECT_IMS_RTDB]] • [[CURRENT_TASK_RTDB]] • [[DECISIONS_RTDB]] • [[RELEASE_NOTES_RTDB]] • [[GEMINI_RTDB]]

---

## 1. Spesifikasi Struktur Folder di Google Drive

Lokasi target: `Drive Saya > Oxygen Commerce > Project Apps > backup_database > [Bulan] > [Rentang Tanggal]`

Contoh hasil struktur folder yang otomatis terbentuk:
```text
Oxygen Commerce/
└── Project Apps/
    └── backup_database/
        ├── September/
        │   ├── 14 Sep - 20 Sep/
        │   │   └── Backup_IMS_Mingguan_2026-09-14_sd_2026-09-20.json
        │   ├── 21 Sep - 27 Sep/
        │   │   └── Backup_IMS_Mingguan_2026-09-21_sd_2026-09-27.json
        │   └── 28 Sep - 4 Okt/
        │       └── Backup_IMS_Mingguan_2026-09-28_sd_2026-10-04.json
        ├── Oktober/
        │   ├── 5 Okt - 11 Okt/
        │   │   └── Backup_IMS_Mingguan_2026-10-05_sd_2026-10-11.json
        │   ├── 12 Okt - 18 Okt/
        │   │   └── Backup_IMS_Mingguan_2026-10-12_sd_2026-10-18.json
        │   ├── 19 Okt - 25 Okt/
        │   │   └── Backup_IMS_Mingguan_2026-10-19_sd_2026-10-25.json
        │   └── 26 Okt - 1 Nov/
        │       └── Backup_IMS_Mingguan_2026-10-26_sd_2026-11-01.json
        └── November/
            └── 2 Nov - 8 Nov/
                └── Backup_IMS_Mingguan_2026-11-02_sd_2026-11-08.json
```

Setiap file `.json` adalah **arsip utuh (*self-contained*)** yang memuat:
* Data teks antrian gerbang (DB 1) & proses bongkar (DB 3)
* Foto bukti armada Gate-In & Gate-Out (DB 4)
* Foto bukti bongkar QC 1-3 & foto dokumen SJ (DB 5)
* File PDF Surat Jalan / PO / DO (DB 10)
* Riwayat kendala, multi-tiket & group chat Follow-Up Seller (DB 11)
* Berita Acara (BA) Inbound & SKU (DB 6)
* Master SKU katalog (DB 8), Schedule Inbound (DB 9), & Dokumen Template PO / Create PO (DB 12)

---

## 2. Cara Backup Seluruh Data Lama (Dari Awal Data s/d 2 Nov - 8 Nov)

Untuk memecah dan mengarsipkan seluruh data historikal yang ada di Firebase ke Google Drive:

1. Buka browser dan login ke **`delva.gestio@gmail.com`**.
2. Masuk ke **[https://script.google.com/home](https://script.google.com/home)** dan buka project script Anda (atau buat project baru jika belum).
3. Pastikan isi editor script sudah menggunakan kode terbaru dari [`google-apps-script/Code.gs`](./Code.gs).
4. Pada dropdown daftar fungsi di bagian atas (sebelah tombol **Run**), pilih fungsi:
   **`backupHistoricalUntilLastWeek`**
5. Klik tombol **`Run`** (Jalankan).
6. Script akan otomatis:
   * Menarik data dari ke-12 cluster Firebase dalam satu tarikan cepat (< 10 detik).
   * Mendeteksi tanggal paling awal data dicatat di gudang.
   * Menghitung irisan pekan (Senin s/d Minggu) sampai batas akhir **8 November (2 Nov - 8 Nov)**.
   * Membuat folder bulan dan folder rentang tanggal di Google Drive.
   * Menyimpan file backup `.json` untuk setiap pekan yang memiliki data.
7. Lihat *Execution log* di bagian bawah untuk memantau progres tiap pekannya. Selesai!

---

## 3. Cara Memasang Otomatisasi Mingguan Rutin (Hari Minggu Jam 00:30 WIB)

Setelah seluruh data lama tersimpan rapi, aktifkan jadwal otomatis agar pekan-pekan berikutnya dibackup sendiri tanpa manual:

1. Pada dropdown daftar fungsi di Google Apps Script, pilih:
   **`setupSundayTrigger`**
2. Klik **`Run`**.
3. Pemicu otomatis mingguan langsung aktif dan akan berjalan setiap Hari Minggu pukul 00:30 WIB.

---

## 4. Cara Melihat & Menjelajahi Data Backup di Aplikasi IMS

Kapan saja Anda ingin memeriksa data lama, mencari nopol/supplier, atau melihat foto bukti bongkar:

1. Buka Google Drive Anda, masuk ke folder pekan yang ingin dilihat (misal: `November > 2 Nov - 8 Nov`).
2. Unduh file `.json` tersebut ke laptop atau HP.
3. Buka aplikasi **Inbound Management System (IMS)**.
4. Masuk ke menu **Cloud DB & Database** (atau klik ikon database di sidebar).
5. Pada kotak **"Mode Arsip & Backup Otomatis Google Drive"**, klik tombol **`Buka & Lihat Arsip`**.
6. Pilih file `.json` yang baru diunduh.
7. Aplikasi seketika menampilkan seluruh data pekan tersebut dalam **Mode Arsip (Read-Only)**:
   * Tabel monitoring menampilkan antrian pekan tersebut lengkap dengan durasi SLA antrian, bongkar, dan turnaround.
   * Tombol **Bukti Foto** dapat diklik untuk melihat foto masuk, keluar, proses bongkar QC, dan SJ.
   * Tab Berita Acara (BA) dan Schedule menampilkan data pekan terkait.
   * Data live di cloud Firebase aman dan tidak tersentuh.
8. Klik tombol **`Keluar Mode Arsip`** pada banner atas kapan saja untuk kembali ke operasional hari ini.
