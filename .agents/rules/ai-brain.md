# AI-Brain (Second Brain) Synchronization Rule — Inbound Management System (RTDB)

Folder Vault Memori Eksternal:
- Path Proyek: `./AI-Brain/` (di dalam folder root inbound-management-system)
- Path Absolut: `C:/Users/User - IDE/OneDrive/Desktop/Aplikasi Delva/Inbound Management System/inbound-management-system/AI-Brain/`

## File Memori Terkait Proyek Ini (RTDB Version):
1. `PROJECT_IMS_RTDB.md`: Dokumentasi arsitektur sistem, 12-cluster Firebase RTDB, alur operasional, dan indexedDB.
2. `CURRENT_TASK_RTDB.md`: Status pengerjaan aktif, daftar task yang baru saja diselesaikan, pengujian audit QA, dan task berjalan.
3. `DECISIONS_RTDB.md`: Catatan arsitektur & keputusan penting (ADR / Architecture Decision Records).
4. `RELEASE_NOTES_RTDB.md`: Log rilis dan riwayat changelog per versi Firebase RTDB.
5. `GEMINI_RTDB.md`: Pedoman pengembangan agentic coding.
6. `PANDUAN_SETUP_GDRIVE_RTDB.md`: Dokumentasi integrasi Google Drive API & Google Apps Script (`Code.gs`).

## Protokol Kerja Agen (Wajib Dipatuhi):
1. **Saat Awal Memulai Sesi / Thread Baru:**
   - Selalu periksa dan baca status terakhir di `AI-Brain/CURRENT_TASK_RTDB.md` dan `AI-Brain/DECISIONS_RTDB.md` agar konteks pekerjaan selalu nyambung dan tidak mengulang pekerjaan yang sudah selesai.
2. **Saat Menyelesaikan Fitur / Perbaikan / Pengujian:**
   - Setelah pekerjaan selesai dan terverifikasi, perbarui file `AI-Brain/CURRENT_TASK_RTDB.md` pada bagian "Completed Tasks" atau task aktif dengan ringkasan yang jelas, tanggal, dan statusnya.
   - Jika ada keputusan arsitektur baru, catat secara ringkas di `AI-Brain/DECISIONS_RTDB.md`.
3. **Integritas Multi-Device:**
   - Pastikan setiap perubahan file memori di AI-Brain ditulis dengan format Markdown rapi agar dapat langsung dibaca di aplikasi Obsidian pada Desktop maupun Laptop.
