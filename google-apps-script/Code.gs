/**
 * ==============================================================================
 * GOOGLE APPS SCRIPT: AUTOMATED WEEKLY & HISTORICAL BACKUP TO GOOGLE DRIVE (v1.5.6)
 * Aplikasi    : Inbound Management System (IMS) - Oxygen Commerce Warehouse Bekasi
 * Target Akun : delva.gestio@gmail.com
 * Path Folder : Oxygen Commerce > Project Apps > backup_database > [Bulan] > [Rentang Tanggal]
 *               Contoh: ... > backup_database > November > 2 Nov - 8 Nov
 *               Contoh: ... > backup_database > Oktober  > 26 Okt - 1 Nov
 * ==============================================================================
 */

// 1. Konfigurasi 12 Klaster URL Firebase RTDB & Google Drive
const CONFIG = {
  appName: "Inbound Management System - Oxygen Commerce Warehouse Bekasi",
  appVersion: "1.5.7",
  targetEmail: "delva.gestio@gmail.com",
  baseFolderPath: ["Oxygen Commerce", "Project Apps", "backup_database"],
  timezone: "Asia/Jakarta", // WIB (GMT+7)
  multiDbUrls: {
    db1: "https://ims-oxy-db1-gate-default-rtdb.asia-southeast1.firebasedatabase.app",
    db2: "https://ims-oxy-db2-auth-default-rtdb.asia-southeast1.firebasedatabase.app",
    db3: "https://ims-oxy-db3-unloading-default-rtdb.asia-southeast1.firebasedatabase.app",
    db4: "https://ims-oxy-db4-fotogate-default-rtdb.asia-southeast1.firebasedatabase.app",
    db5: "https://ims-oxy-db5-fotobongkar-default-rtdb.asia-southeast1.firebasedatabase.app",
    db6: "https://ims-oxy-db6-inbdtl-default-rtdb.asia-southeast1.firebasedatabase.app",
    db7: "https://ims-oxy-db7-notifikasi-default-rtdb.asia-southeast1.firebasedatabase.app",
    db8: "https://ims-oxy-db8-mastersku-default-rtdb.asia-southeast1.firebasedatabase.app",
    db9: "https://ims-oxy-db9-scheduleinb-default-rtdb.asia-southeast1.firebasedatabase.app",
    db10: "https://ims-oxy-db10-uploadsjpdf-default-rtdb.asia-southeast1.firebasedatabase.app",
    db11: "https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app",
    db12: "https://ims-oxy-db12-createpo-default-rtdb.asia-southeast1.firebasedatabase.app"
  }
};

const NAMA_BULAN_INDO = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

const NAMA_BULAN_PENDEK_INDO = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
];

// ==============================================================================
// 2. FUNGSI UTAMA BATCH HISTORICAL: BACKUP DARI AWAL DATA S/D MINGGU KEMARIN
// (Memecah seluruh data lama menjadi per pekan ke folder Google Drive masing-masing)
// ==============================================================================
function backupHistoricalUntilLastWeek() {
  const now = new Date();
  // Cutoff batas akhir adalah hari Minggu kemarin (8 November 2026 / 2 Nov - 8 Nov)
  const prevSunday = getPreviousSunday(now);
  const cutoffEndDateStr = formatDateIso(prevSunday);

  Logger.log("=================================================================");
  Logger.log("MEMULAI BATCH BACKUP HISTORIKAL IMS PER PEKAN (AWAL DATA S/D MINGGU KEMARIN)");
  Logger.log("Batas Akhir (Cutoff): " + cutoffEndDateStr + " (Minggu Kemarin)");
  Logger.log("=================================================================");

  return executeBatchHistoricalBackup(null, cutoffEndDateStr);
}

/**
 * Core Batch Engine: Memproses dan menyimpan data per pekan ke Google Drive
 */
function executeBatchHistoricalBackup(customStartDate, customCutoffDate) {
  const now = new Date();

  // 1. Tarik dataset ringan dari Firebase (DB1, DB3, DB6, DB7, DB8, DB9, DB11, DB2)
  Logger.log("Mengambil data antrian & operasional dari Firebase RTDB...");
  const rawDataset = fetchLightweightClustersData();

  const allQueues = rawDataset.queuesList;
  if (!allQueues || allQueues.length === 0) {
    Logger.log("Tidak ada data antrian ditemukan di Firebase DB 1!");
    return { success: false, message: "Data antrian kosong" };
  }
  Logger.log("Total Armada di Database: " + allQueues.length + " Record");

  // 2. Deteksi tanggal data paling awal
  let earliestDateStr = customStartDate;
  if (!earliestDateStr) {
    let minDate = "9999-99-99";
    allQueues.forEach(r => {
      const recDate = String(r.tanggal || (r.waktuMasuk ? String(r.waktuMasuk).split(' ')[0] : '')).trim();
      if (recDate && recDate < minDate && recDate.startsWith('20')) {
        minDate = recDate;
      }
    });
    earliestDateStr = minDate === "9999-99-99" ? formatDateIso(now) : minDate;
  }

  // 3. Tentukan batas akhir (Cutoff Sunday)
  let cutoffDateStr = customCutoffDate;
  if (!cutoffDateStr) {
    const prevSunday = getPreviousSunday(now);
    cutoffDateStr = formatDateIso(prevSunday);
  }

  Logger.log("Tanggal Awal Terdeteksi : " + earliestDateStr);
  Logger.log("Batas Akhir Pekan (Cutoff): " + cutoffDateStr);

  // 4. Buat irisan pekan (Senin s/d Minggu)
  const weeklySlices = generateWeeklySlices(earliestDateStr, cutoffDateStr);
  Logger.log("Total Pekan yang Akan Diproses: " + weeklySlices.length + " Pekan\n");

  const results = [];
  let totalArchivedRecords = 0;

  // 5. Iterasi dan proses setiap pekan
  weeklySlices.forEach((slice, index) => {
    Logger.log("-----------------------------------------------------------------");
    Logger.log(`[Pekan ${index + 1}/${weeklySlices.length}] Memproses: ${slice.rangeFolderName} (${slice.startIso} s/d ${slice.endIso})`);

    // Filter armada untuk pekan ini
    const weekRecords = [];
    const weekRecordIds = [];
    allQueues.forEach(r => {
      const recDate = String(r.tanggal || (r.waktuMasuk ? String(r.waktuMasuk).split(' ')[0] : '')).trim();
      if (recDate >= slice.startIso && recDate <= slice.endIso) {
        weekRecords.push(r);
        if (r.id) weekRecordIds.push(r.id);
      }
    });

    const weekBa = (rawDataset.baList || []).filter(ba => {
      const bDate = String(ba.tanggal || '').trim();
      return bDate >= slice.startIso && bDate <= slice.endIso;
    });

    const weekSchedule = (rawDataset.scheduleList || []).filter(sch => {
      const sDate = String(sch.tanggalKedatangan || '').trim();
      return sDate >= slice.startIso && sDate <= slice.endIso;
    });

    if (weekRecords.length === 0 && weekBa.length === 0 && weekSchedule.length === 0) {
      Logger.log(`-> Dilewati: Tidak ada aktivitas data pada pekan ${slice.rangeFolderName}.`);
      return;
    }

    // Dapatkan folder tujuan di Google Drive: backup_database > [Bulan] > [Rentang Tanggal]
    const targetFolder = resolveTargetBackupFolder(slice);

    Logger.log(`-> Mengambil foto bukti (DB4, DB5) & menyimpan file PDF (DB10) untuk ${weekRecordIds.length} armada...`);
    // Tarik aset foto & simpan file PDF ke subfolder PDF_Surat_Jalan
    const weekAssets = fetchAndSaveWeekAssets(weekRecords, targetFolder);

    // Satukan data armada pekan ini (JSON memuat seluruh foto bukti + link file PDF di Drive)
    const consolidatedRecords = weekRecords.map(r => {
      const recId = r.id;
      const unlData = rawDataset.unlMap[recId] || {};
      const assets = weekAssets[recId] || {};
      const gPhotos = assets.gate || {};
      const uPhotos = assets.unl || {};
      const pdfMeta = assets.pdf || {};
      const fuData = rawDataset.fuSellerMap[recId] || null;
      const fuPhotos = assets.fuPhotos || null;

      return {
        ...r,
        ...unlData,
        fotoMasuk: gPhotos.fotoMasuk || r.fotoMasuk || "",
        fotoKeluar: gPhotos.fotoKeluar || r.fotoKeluar || "",
        fotoStartUnloading: uPhotos.fotoStartUnloading || r.fotoStartUnloading || "",
        fotoFinishUnloading: uPhotos.fotoFinishUnloading || r.fotoFinishUnloading || "",
        fotoBarangUnloading: uPhotos.fotoBarangUnloading || r.fotoBarangUnloading || "",
        fotoDokumenUnloading: uPhotos.fotoDokumenUnloading || r.fotoDokumenUnloading || "",
        pdfDriveUrl: pdfMeta.pdfDriveUrl || r.pdfDriveUrl || "",
        pdfSjDoFileName: pdfMeta.fileName || r.pdfSjDoFileName || "",
        waktuUploadPdfSj: pdfMeta.waktuUpload || r.waktuUploadPdfSj || "",
        adminPdfSjOfficer: pdfMeta.adminOfficer || r.adminPdfSjOfficer || "",
        statusPdfSjDo: (pdfMeta.pdfDriveUrl || r.waktuUploadPdfSj || r.pdfSjDoFileName) ? "Sudah Upload" : "Belum Upload",
        fuSellerData: fuData || r.fuSellerData || null,
        fuPhotos: fuPhotos || r.fuPhotos || null
      };
    });

    const payload = {
      appName: CONFIG.appName,
      version: CONFIG.appVersion,
      backupType: "HISTORICAL_WEEKLY_ARCHIVE",
      exportedAt: Utilities.formatDate(now, CONFIG.timezone, "yyyy-MM-dd HH:mm:ss") + " WIB",
      executedBy: "Google Apps Script Batch Backfill (" + CONFIG.targetEmail + ")",
      period: {
        startDate: slice.startIso,
        endDate: slice.endIso,
        description: slice.description
      },
      summary: {
        totalRecords: consolidatedRecords.length,
        totalBaInbound: weekBa.length,
        totalSchedule: weekSchedule.length,
        totalCreatePo: (rawDataset.createPoList || []).length,
        totalMasterSku: (rawDataset.skuList || []).length
      },
      records: consolidatedRecords,
      baInboundRecords: weekBa,
      scheduleInboundRecords: weekSchedule,
      createPoRecords: rawDataset.createPoList || [],
      masterSkuRecords: rawDataset.skuList || [],
      notifications: rawDataset.notifList || [],
      users: rawDataset.usersList || [],
      roles: rawDataset.rolesList || []
    };

    // Simpan file JSON ke Google Drive (format kompak, ukuran aman ~15-25 MB, bebas batas 50MB)
    const fileName = `Backup_IMS_Mingguan_${slice.startIso}_sd_${slice.endIso}.json`;
    const jsonContent = JSON.stringify(payload);

    const existingFiles = targetFolder.getFilesByName(fileName);
    let savedFile;
    if (existingFiles.hasNext()) {
      const oldFile = existingFiles.next();
      oldFile.setContent(jsonContent);
      savedFile = oldFile;
      Logger.log(`-> File JSON diperbarui: ${fileName} (${Math.round(savedFile.getSize() / 1024)} KB)`);
    } else {
      savedFile = targetFolder.createFile(fileName, jsonContent, MimeType.PLAIN_TEXT);
      Logger.log(`-> File JSON baru dibuat: ${fileName} (${Math.round(savedFile.getSize() / 1024)} KB)`);
    }

    totalArchivedRecords += consolidatedRecords.length;
    results.push({
      period: slice.rangeFolderName,
      month: slice.parentMonthName,
      records: consolidatedRecords.length,
      file: fileName
    });
  });

  Logger.log("\n=================================================================");
  Logger.log("RINGKASAN BATCH HISTORICAL BACKUP SELESAI");
  Logger.log(`Total Pekan Berhasil Dibackup: ${results.length} Pekan`);
  Logger.log(`Total Seluruh Armada Terarsip: ${totalArchivedRecords} Record`);
  Logger.log("=================================================================");

  return {
    success: true,
    totalWeeks: results.length,
    totalRecords: totalArchivedRecords,
    details: results
  };
}

// ==============================================================================
// 3. FUNGSI UTAMA TRIGGER REGULER: SETIAP MINGGU JAM 00:30 WIB
// ==============================================================================
function weeklyBackupJob() {
  const now = new Date();
  Logger.log("=== MEMULAI BACKUP OTOMATIS MINGGUAN IMS OXYGEN COMMERCE ===");
  Logger.log("Waktu Eksekusi: " + Utilities.formatDate(now, CONFIG.timezone, "yyyy-MM-dd HH:mm:ss") + " WIB");

  const dateRange = getMondayToSundayRange(now);
  Logger.log("Periode Data: " + dateRange.startDate + " s/d " + dateRange.endDate + " (" + dateRange.description + ")");
  Logger.log("Folder Bulan: " + dateRange.parentMonthName + ", Subfolder Rentang: " + dateRange.rangeFolderName);

  const rawDataset = fetchLightweightClustersData();
  const allQueues = rawDataset.queuesList;

  const weekRecords = [];
  allQueues.forEach(r => {
    const recDate = String(r.tanggal || (r.waktuMasuk ? String(r.waktuMasuk).split(' ')[0] : '')).trim();
    if (recDate >= dateRange.startDate && recDate <= dateRange.endDate) {
      weekRecords.push(r);
    }
  });

  const weekBa = (rawDataset.baList || []).filter(ba => {
    const bDate = String(ba.tanggal || '').trim();
    return bDate >= dateRange.startDate && bDate <= dateRange.endDate;
  });

  const weekSchedule = (rawDataset.scheduleList || []).filter(sch => {
    const sDate = String(sch.tanggalKedatangan || sch.planDate || '').trim();
    return sDate >= dateRange.startDate && sDate <= dateRange.endDate;
  });

  const targetFolder = resolveTargetBackupFolder(dateRange);
  const weekAssets = fetchAndSaveWeekAssets(weekRecords, targetFolder);

  const consolidatedRecords = weekRecords.map(r => {
    const recId = r.id;
    const unlData = rawDataset.unlMap[recId] || {};
    const assets = weekAssets[recId] || {};
    const gPhotos = assets.gate || {};
    const uPhotos = assets.unl || {};
    const pdfMeta = assets.pdf || {};
    const fuData = rawDataset.fuSellerMap[recId] || null;
    const fuPhotos = assets.fuPhotos || null;

    return {
      ...r,
      ...unlData,
      fotoMasuk: gPhotos.fotoMasuk || r.fotoMasuk || "",
      fotoKeluar: gPhotos.fotoKeluar || r.fotoKeluar || "",
      fotoStartUnloading: uPhotos.fotoStartUnloading || r.fotoStartUnloading || "",
      fotoFinishUnloading: uPhotos.fotoFinishUnloading || r.fotoFinishUnloading || "",
      fotoBarangUnloading: uPhotos.fotoBarangUnloading || r.fotoBarangUnloading || "",
      fotoDokumenUnloading: uPhotos.fotoDokumenUnloading || r.fotoDokumenUnloading || "",
      pdfDriveUrl: pdfMeta.pdfDriveUrl || r.pdfDriveUrl || "",
      pdfSjDoFileName: pdfMeta.fileName || r.pdfSjDoFileName || "",
      waktuUploadPdfSj: pdfMeta.waktuUpload || r.waktuUploadPdfSj || "",
      adminPdfSjOfficer: pdfMeta.adminOfficer || r.adminPdfSjOfficer || "",
      statusPdfSjDo: (pdfMeta.pdfDriveUrl || r.waktuUploadPdfSj || r.pdfSjDoFileName) ? "Sudah Upload" : "Belum Upload",
      fuSellerData: fuData || r.fuSellerData || null,
      fuPhotos: fuPhotos || r.fuPhotos || null
    };
  });

  const payload = {
    appName: CONFIG.appName,
    version: CONFIG.appVersion,
    backupType: "WEEKLY_AUTOMATED_GDRIVE",
    exportedAt: Utilities.formatDate(now, CONFIG.timezone, "yyyy-MM-dd HH:mm:ss") + " WIB",
    executedBy: "Google Apps Script Automated Cron (" + CONFIG.targetEmail + ")",
    period: {
      startDate: dateRange.startDate,
      endDate: dateRange.endDate,
      description: dateRange.description
    },
    summary: {
      totalRecords: consolidatedRecords.length,
      totalBaInbound: weekBa.length,
      totalSchedule: weekSchedule.length,
      totalCreatePo: (rawDataset.createPoList || []).length,
      totalMasterSku: (rawDataset.skuList || []).length
    },
    records: consolidatedRecords,
    baInboundRecords: weekBa,
    baPhotosMap: rawDataset.baPhotosMap || {},
    scheduleInboundRecords: weekSchedule,
    createPoRecords: rawDataset.createPoList || [],
    masterSkuRecords: rawDataset.skuList || [],
    notifications: rawDataset.notifList || [],
    users: rawDataset.usersList || [],
    roles: rawDataset.rolesList || []
  };

  const fileName = `Backup_IMS_Mingguan_${dateRange.startDate}_sd_${dateRange.endDate}.json`;
  const jsonContent = JSON.stringify(payload);

  const existingFiles = targetFolder.getFilesByName(fileName);
  let savedFile;
  if (existingFiles.hasNext()) {
    const oldFile = existingFiles.next();
    oldFile.setContent(jsonContent);
    savedFile = oldFile;
    Logger.log("File backup sudah ada, isi diperbarui: " + fileName);
  } else {
    savedFile = targetFolder.createFile(fileName, jsonContent, MimeType.PLAIN_TEXT);
    Logger.log("File backup baru dibuat: " + fileName);
  }

  const fileSizeKb = Math.round(savedFile.getSize() / 1024);
  Logger.log("Ukuran File: " + fileSizeKb + " KB | Total Record: " + payload.records.length);
  Logger.log("=== BACKUP OTOMATIS BERHASIL SELESAI ===");

  return {
    success: true,
    fileName: fileName,
    fileId: savedFile.getId(),
    parentMonth: dateRange.parentMonthName,
    rangeFolderName: dateRange.rangeFolderName,
    totalRecords: payload.records.length,
    fileSizeKb: fileSizeKb
  };
}

// ==============================================================================
// 4. PENARIKAN FOTO (DB4, DB5) & PENYIMPANAN PDF ASLI KE DRIVE (AMAN DARI 50MB)
// ==============================================================================
function fetchAndSaveWeekAssets(weekRecords, targetFolder) {
  const assetsMap = {};
  if (!weekRecords || weekRecords.length === 0) return assetsMap;

  weekRecords.forEach(r => {
    assetsMap[r.id] = { gate: {}, unl: {}, pdf: {}, fuPhotos: null };
  });

  const requests = [];
  const reqMeta = [];

  weekRecords.forEach(r => {
    const encId = encodeURIComponent(r.id);

    // Foto Gate DB 4
    requests.push({
      url: `${CONFIG.multiDbUrls.db4}/oxygen_bekasi/photos_gate/${encId}.json`,
      method: "get",
      muteHttpExceptions: true
    });
    reqMeta.push({ id: r.id, type: 'gate' });

    // Foto Unloading DB 5
    requests.push({
      url: `${CONFIG.multiDbUrls.db5}/oxygen_bekasi/photos_unloading/${encId}.json`,
      method: "get",
      muteHttpExceptions: true
    });
    reqMeta.push({ id: r.id, type: 'unl' });

    // PDF SJ/PO/DO DB 10
    requests.push({
      url: `${CONFIG.multiDbUrls.db10}/oxygen_bekasi/pdf_sj_do/${encId}.json`,
      method: "get",
      muteHttpExceptions: true
    });
    reqMeta.push({ id: r.id, type: 'pdf' });

    // Foto FU DB 11
    requests.push({
      url: `${CONFIG.multiDbUrls.db11}/oxygen_bekasi/fu_photos/${encId}.json`,
      method: "get",
      muteHttpExceptions: true
    });
    reqMeta.push({ id: r.id, type: 'fuPhotos' });
  });

  // Eksekusi paralel per batch 25 request agar cepat & stabil
  const CHUNK_SIZE = 25;
  for (let i = 0; i < requests.length; i += CHUNK_SIZE) {
    const chunkReqs = requests.slice(i, i + CHUNK_SIZE);
    const chunkMeta = reqMeta.slice(i, i + CHUNK_SIZE);
    try {
      const responses = UrlFetchApp.fetchAll(chunkReqs);
      for (let j = 0; j < responses.length; j++) {
        const resp = responses[j];
        const meta = chunkMeta[j];
        if (resp && resp.getResponseCode() === 200) {
          const text = resp.getContentText();
          if (text && text !== 'null') {
            try {
              const parsed = JSON.parse(text);
              if (parsed && typeof parsed === 'object') {
                assetsMap[meta.id][meta.type] = parsed;
              }
            } catch (e) {}
          }
        }
      }
    } catch (err) {
      Logger.log("Warning fetchAll chunk: " + err.message);
    }
  }

  // Simpan file PDF asli ke subfolder PDF_Surat_Jalan agar file JSON tetap ramping (< 50MB)
  let pdfSubFolder = null;
  weekRecords.forEach(r => {
    const rawPdf = assetsMap[r.id] && assetsMap[r.id].pdf;
    if (rawPdf && (rawPdf.pdfSjDoData || rawPdf.pdfData)) {
      try {
        if (!pdfSubFolder) {
          const subFolders = targetFolder.getFoldersByName("PDF_Surat_Jalan");
          pdfSubFolder = subFolders.hasNext() ? subFolders.next() : targetFolder.createFolder("PDF_Surat_Jalan");
        }

        const dataStr = String(rawPdf.pdfSjDoData || rawPdf.pdfData || '').trim();
        const base64Clean = dataStr.replace(/^data:application\/pdf;base64,/, '').trim();
        const pdfBytes = Utilities.base64Decode(base64Clean);

        const cleanPlate = String(r.noPolisi || r.id).replace(/[^a-zA-Z0-9]/g, '_');
        const defaultName = `SJ_${cleanPlate}_${r.id}.pdf`;
        const fileName = (rawPdf.pdfSjDoFileName || rawPdf.fileName || defaultName).replace(/[\\/:*?"<>|]/g, '_');

        const pdfBlob = Utilities.newBlob(pdfBytes, 'application/pdf', fileName);

        const existingPdfs = pdfSubFolder.getFilesByName(fileName);
        let pdfFile;
        if (existingPdfs.hasNext()) {
          pdfFile = existingPdfs.next();
        } else {
          pdfFile = pdfSubFolder.createFile(pdfBlob);
        }

        // Simpan metadata & link Google Drive ke record (tanpa menyimpan base64 raksasa di JSON)
        assetsMap[r.id].pdf = {
          fileName: fileName,
          pdfDriveUrl: pdfFile.getUrl(),
          waktuUpload: rawPdf.waktuUploadPdfSj || rawPdf.waktuUpload || '',
          adminOfficer: rawPdf.adminPdfSjOfficer || rawPdf.adminSjOfficer || ''
        };
      } catch (e) {
        Logger.log(`Warning simpan file PDF ${r.id}: ${e.message}`);
      }
    }
  });

  return assetsMap;
}

// ==============================================================================
// 5. PENARIKAN DATA RINGAN DARI FIREBASE (DB 1, 3, 6, 7, 8, 9, 11, 12, 2)
// ==============================================================================
function fetchLightweightClustersData() {
  // DB 1: Queues Antrian Gate
  let db1QueuesRaw = fetchFirebaseEndpoint(CONFIG.multiDbUrls.db1, "/oxygen_bekasi/queues_gate.json");
  if (!db1QueuesRaw || (typeof db1QueuesRaw === 'object' && Object.keys(db1QueuesRaw).length === 0)) {
    db1QueuesRaw = fetchFirebaseEndpoint(CONFIG.multiDbUrls.db1, "/oxygen_bekasi/queues.json") || {};
  }
  const queuesList = Array.isArray(db1QueuesRaw) ? db1QueuesRaw.filter(Boolean) : Object.values(db1QueuesRaw);

  // DB 3: Progress & Qty Bongkar
  const db3UnloadingRaw = fetchFirebaseEndpoint(CONFIG.multiDbUrls.db3, "/oxygen_bekasi/queues_unloading.json") || {};
  const unlMap = {};
  if (typeof db3UnloadingRaw === 'object' && db3UnloadingRaw !== null) {
    Object.keys(db3UnloadingRaw).forEach(k => { if (db3UnloadingRaw[k]) unlMap[k] = db3UnloadingRaw[k]; });
  }

  // DB 11: Teks Log Kasus FU Seller & Multi-Ticket Feedback Inbound
  const db11FuRaw = fetchFirebaseEndpoint(CONFIG.multiDbUrls.db11, "/oxygen_bekasi/fu_seller.json") || {};
  const fuSellerMap = (typeof db11FuRaw === 'object' && db11FuRaw !== null) ? db11FuRaw : {};

  // DB 6: Berita Acara (BA) Inbound (Teks Dokumen + Split Media Foto BA)
  const db6BaRaw = fetchFirebaseEndpoint(CONFIG.multiDbUrls.db6, "/oxygen_bekasi/ba_documents.json") ||
                   fetchFirebaseEndpoint(CONFIG.multiDbUrls.db6, "/oxygen_bekasi/ba_inbound.json") || {};
  const baList = Array.isArray(db6BaRaw) ? db6BaRaw.filter(Boolean) : Object.values(db6BaRaw);
  const db6BaPhotosRaw = fetchFirebaseEndpoint(CONFIG.multiDbUrls.db6, "/oxygen_bekasi/ba_photos.json") || {};

  // DB 7: Notifikasi Log Aktivitas (Path resmi: /notifications.json, dibatasi 120 terbaru)
  const db7NotifRaw = fetchFirebaseEndpoint(CONFIG.multiDbUrls.db7, "/oxygen_bekasi/notifications.json?orderBy=%22$key%22&limitToLast=120") || {};
  const notifList = Array.isArray(db7NotifRaw) ? db7NotifRaw.filter(Boolean) : Object.values(db7NotifRaw);

  // DB 8: Master SKU Katalog
  const db8SkuRaw = fetchFirebaseEndpoint(CONFIG.multiDbUrls.db8, "/oxygen_bekasi/master_sku.json") || {};
  const skuList = Array.isArray(db8SkuRaw) ? db8SkuRaw.filter(Boolean) : Object.values(db8SkuRaw);

  // DB 9: Schedule Inbound
  const db9ScheduleRaw = fetchFirebaseEndpoint(CONFIG.multiDbUrls.db9, "/oxygen_bekasi/schedule_inbound.json") || {};
  const scheduleList = Array.isArray(db9ScheduleRaw) ? db9ScheduleRaw.filter(Boolean) : Object.values(db9ScheduleRaw);

  // DB 12: Template PO / Create PO
  const db12PoRaw = fetchFirebaseEndpoint(CONFIG.multiDbUrls.db12, "/oxygen_bekasi/po_templates.json") || {};
  const createPoList = Array.isArray(db12PoRaw) ? db12PoRaw.filter(Boolean) : Object.values(db12PoRaw);

  // DB 2: Directory Akun Aman & Roles (tidak pernah membaca users_private)
  const db2UsersRaw = fetchFirebaseEndpoint(CONFIG.multiDbUrls.db2, "/oxygen_bekasi/users_directory.json") ||
                      fetchFirebaseEndpoint(CONFIG.multiDbUrls.db2, "/oxygen_bekasi/users.json") || [];
  const db2RolesRaw = fetchFirebaseEndpoint(CONFIG.multiDbUrls.db2, "/oxygen_bekasi/roles.json") || [];

  return {
    queuesList: queuesList,
    unlMap: unlMap,
    fuSellerMap: fuSellerMap,
    baList: baList,
    baPhotosMap: (typeof db6BaPhotosRaw === 'object' && db6BaPhotosRaw !== null) ? db6BaPhotosRaw : {},
    notifList: notifList,
    skuList: skuList,
    scheduleList: scheduleList,
    createPoList: createPoList,
    usersList: Array.isArray(db2UsersRaw) ? db2UsersRaw : Object.values(db2UsersRaw),
    rolesList: Array.isArray(db2RolesRaw) ? db2RolesRaw : Object.values(db2RolesRaw)
  };
}

/**
 * Mengambil token autentikasi Firebase dari Script Properties (PropertiesService),
 * tanpa menanam kredensial rahasia di dalam kode sumber (Zero-Hardcoded-Secrets).
 * Properties yang didukung:
 * - FIREBASE_WEB_API_KEY + FIREBASE_SERVICE_EMAIL + FIREBASE_SERVICE_PASSWORD
 * - atau FIREBASE_AUTH_DATABASE_SECRET (legacy fallback)
 */
function getFirebaseAuthQueryParam() {
  try {
    const cache = CacheService.getScriptCache();
    const cachedToken = cache.get("ims_fb_id_token");
    if (cachedToken) return "auth=" + encodeURIComponent(cachedToken);

    const props = PropertiesService.getScriptProperties();
    const apiKey = props.getProperty("FIREBASE_WEB_API_KEY");
    const email = props.getProperty("FIREBASE_SERVICE_EMAIL");
    const password = props.getProperty("FIREBASE_SERVICE_PASSWORD");
    if (apiKey && email && password) {
      const authUrl = "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + encodeURIComponent(apiKey);
      const authRes = UrlFetchApp.fetch(authUrl, {
        method: "post",
        contentType: "application/json",
        muteHttpExceptions: true,
        payload: JSON.stringify({ email: email, password: password, returnSecureToken: true })
      });
      if (authRes.getResponseCode() === 200) {
        const parsed = JSON.parse(authRes.getContentText());
        if (parsed && parsed.idToken) {
          cache.put("ims_fb_id_token", parsed.idToken, 3000);
          return "auth=" + encodeURIComponent(parsed.idToken);
        }
      }
    }

    const dbSecret = props.getProperty("FIREBASE_DATABASE_SECRET");
    if (dbSecret) return "auth=" + encodeURIComponent(dbSecret);
  } catch (e) {
    Logger.log("Auth token warning: " + e.message);
  }
  return "";
}

function fetchFirebaseEndpoint(baseUrl, path) {
  try {
    const cleanBase = baseUrl.replace(/\/+$/, '');
    const cleanPath = path.startsWith('/') ? path : '/' + path;
    const authParam = getFirebaseAuthQueryParam();
    const sep = cleanPath.indexOf('?') !== -1 ? '&' : '?';
    const fullUrl = cleanBase + cleanPath + (authParam ? (sep + authParam) : '');
    const response = UrlFetchApp.fetch(fullUrl, {
      method: "get",
      muteHttpExceptions: true,
      headers: { "Cache-Control": "no-cache" }
    });
    if (response.getResponseCode() === 200) {
      return JSON.parse(response.getContentText());
    }
  } catch (e) {
    Logger.log("Error fetch endpoint " + path + ": " + e.message);
  }
  return null;
}

// ==============================================================================
// 6. HELPER PENANGGALAN PEKAN OPERASIONAL & BATCH SLICES
// ==============================================================================
function getMondayToSundayRange(refDate) {
  const d = new Date(refDate.getTime());
  const day = d.getDay(); // 0 = Minggu

  let monday, sunday;
  if (day === 0) {
    sunday = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 6);
  } else {
    monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (day - 1));
    sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  }

  const startIso = formatDateIso(monday);
  const endIso = formatDateIso(sunday);

  const startDay = monday.getDate();
  const startMonthAbbr = NAMA_BULAN_PENDEK_INDO[monday.getMonth()];
  const endDay = sunday.getDate();
  const endMonthAbbr = NAMA_BULAN_PENDEK_INDO[sunday.getMonth()];

  const rangeFolderName = startDay + " " + startMonthAbbr + " - " + endDay + " " + endMonthAbbr;
  const parentMonthName = NAMA_BULAN_INDO[monday.getMonth()];

  const startDesc = startDay + " " + NAMA_BULAN_INDO[monday.getMonth()] + " " + monday.getFullYear();
  const endDesc = endDay + " " + NAMA_BULAN_INDO[sunday.getMonth()] + " " + sunday.getFullYear();

  return {
    startDate: startIso,
    endDate: endIso,
    parentMonthName: parentMonthName,
    rangeFolderName: rangeFolderName,
    description: "Senin, " + startDesc + " s/d Minggu, " + endDesc
  };
}

function getPreviousSunday(refDate) {
  const d = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const day = d.getDay(); // 0 = Minggu
  const diff = day === 0 ? -7 : -day; // Hari Minggu pekan lalu
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + diff);
}

function parseDateIso(str) {
  const parts = String(str).split('-');
  return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
}

function getMondayOfDate(d) {
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + diff);
}

function generateWeeklySlices(earliestDateStr, cutoffSundayDateStr) {
  const earliestDate = parseDateIso(earliestDateStr);
  const cutoffSunday = parseDateIso(cutoffSundayDateStr);

  let currentMonday = getMondayOfDate(earliestDate);
  const slices = [];

  while (currentMonday <= cutoffSunday) {
    const currentSunday = new Date(currentMonday.getFullYear(), currentMonday.getMonth(), currentMonday.getDate() + 6);

    const startIso = formatDateIso(currentMonday);
    const endIso = formatDateIso(currentSunday);

    const startDay = currentMonday.getDate();
    const startMonthAbbr = NAMA_BULAN_PENDEK_INDO[currentMonday.getMonth()];
    const endDay = currentSunday.getDate();
    const endMonthAbbr = NAMA_BULAN_PENDEK_INDO[currentSunday.getMonth()];

    const rangeFolderName = startDay + " " + startMonthAbbr + " - " + endDay + " " + endMonthAbbr;
    const parentMonthName = NAMA_BULAN_INDO[currentMonday.getMonth()];

    const startDesc = startDay + " " + NAMA_BULAN_INDO[currentMonday.getMonth()] + " " + currentMonday.getFullYear();
    const endDesc = endDay + " " + NAMA_BULAN_INDO[currentSunday.getMonth()] + " " + currentSunday.getFullYear();

    slices.push({
      startIso: startIso,
      endIso: endIso,
      parentMonthName: parentMonthName,
      rangeFolderName: rangeFolderName,
      description: "Senin, " + startDesc + " s/d Minggu, " + endDesc
    });

    currentMonday = new Date(currentMonday.getFullYear(), currentMonday.getMonth(), currentMonday.getDate() + 7);
  }

  return slices;
}

function formatDateIso(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + "-" + m + "-" + day;
}

// ==============================================================================
// 7. NAVIGASI / PEMBUATAN STRUKTUR FOLDER GOOGLE DRIVE
// ==============================================================================
function resolveTargetBackupFolder(dateRange) {
  let currentFolder = DriveApp.getRootFolder();

  // 1. Telusuri folder hierarki: Oxygen Commerce > Project Apps > backup_database
  for (let i = 0; i < CONFIG.baseFolderPath.length; i++) {
    const name = CONFIG.baseFolderPath[i];
    const folders = currentFolder.getFoldersByName(name);
    if (folders.hasNext()) {
      currentFolder = folders.next();
    } else {
      currentFolder = currentFolder.createFolder(name);
      Logger.log("Folder dibuat: " + name);
    }
  }

  // 2. Folder Bulan Induk (Contoh: "Oktober" atau "November")
  const monthName = dateRange.parentMonthName;
  let monthFolder;
  const monthFolders = currentFolder.getFoldersByName(monthName);
  if (monthFolders.hasNext()) {
    monthFolder = monthFolders.next();
  } else {
    monthFolder = currentFolder.createFolder(monthName);
    Logger.log("Folder Bulan dibuat: " + monthName);
  }

  // 3. Subfolder Rentang Tanggal Mingguan (Contoh: "2 Nov - 8 Nov" atau "26 Okt - 1 Nov")
  const rangeFolderName = dateRange.rangeFolderName;
  let rangeFolder;
  const rangeFolders = monthFolder.getFoldersByName(rangeFolderName);
  if (rangeFolders.hasNext()) {
    rangeFolder = rangeFolders.next();
  } else {
    rangeFolder = monthFolder.createFolder(rangeFolderName);
    Logger.log("Folder Rentang Tanggal Mingguan dibuat: " + rangeFolderName);
  }

  return rangeFolder;
}

// ==============================================================================
// 8. PEMASANG TRIGGER OTOMATIS (RUN 1 KALI UNTUK MENGAKTIFKAN JADWAL MINGGU 00:30)
// ==============================================================================
function setupSundayTrigger() {
  const triggers = ScriptApp.getProjectTriggers();
  for (let i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'weeklyBackupJob') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }

  ScriptApp.newTrigger('weeklyBackupJob')
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.SUNDAY)
    .atHour(0)
    .create();

  Logger.log("=================================================================");
  Logger.log("BERHASIL! Trigger otomatis telah dipasang.");
  Logger.log("Jadwal: Setiap Hari Minggu jam 00:00 - 01:00 WIB (00:30 WIB).");
  Logger.log("Lokasi Folder: Oxygen Commerce > Project Apps > backup_database > [Bulan] > [Rentang Tanggal]");
  Logger.log("=================================================================");
}

// ==============================================================================
// 9. UJI COBA MANUAL SINGLE PEKAN SEKARANG
// ==============================================================================
function runManualBackupNow() {
  Logger.log("Menjalankan uji coba backup manual untuk 1 pekan...");
  const result = weeklyBackupJob();
  Logger.log("Hasil Uji Coba: " + JSON.stringify(result));
}
