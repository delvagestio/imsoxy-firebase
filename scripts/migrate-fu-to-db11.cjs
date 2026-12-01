/**
 * MIGRATION SCRIPT: Pindahkan Semua Data FU Seller/BD ke DB 11
 * Source: DB 1 (Gate), DB 3 (Unloading), DB 5 (Foto Bongkar)
 * Destination: DB 11 (https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app)
 */

const https = require('https');

const DB1_URL = 'https://ims-oxy-db1-gate-default-rtdb.asia-southeast1.firebasedatabase.app';
const DB3_URL = 'https://ims-oxy-db3-unloading-default-rtdb.asia-southeast1.firebasedatabase.app';
const DB5_URL = 'https://ims-oxy-db5-fotobongkar-default-rtdb.asia-southeast1.firebasedatabase.app';
const DB11_URL = 'https://ims-oxy-db11-followup-default-rtdb.asia-southeast1.firebasedatabase.app';

function requestJson(url, options = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const reqOptions = {
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      method: options.method || 'GET',
      headers: options.headers || {}
    };

    const req = https.request(reqOptions, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(data ? JSON.parse(data) : null);
        } catch (e) {
          resolve(data);
        }
      });
    });

    req.on('error', reject);
    if (options.body) req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
    req.end();
  });
}

async function migrate() {
  console.log('--- MEMULAI MIGRASI DATA FU SELLER/BD KE DB 11 ---');

  const [db1Data, db3Data, db5Data] = await Promise.all([
    requestJson(`${DB1_URL}/oxygen_bekasi/queues_gate.json`),
    requestJson(`${DB3_URL}/oxygen_bekasi/queues_unloading.json`),
    requestJson(`${DB5_URL}/oxygen_bekasi/photos_unloading.json`)
  ]);

  const targetIds = new Set();
  for (const [id, rec] of Object.entries(db3Data || {})) {
    if (rec && (rec.waktuFuSeller || rec.fuSellerCase || rec.statusFuSeller)) {
      targetIds.add(id);
    }
  }
  for (const [id, rec] of Object.entries(db5Data || {})) {
    if (rec && rec.fuPhotos) {
      targetIds.add(id);
    }
  }

  console.log(`Ditemukan ${targetIds.size} record dengan data/foto FU Seller.`);

  const nowTs = Date.now();
  let migratedCount = 0;

  for (const id of targetIds) {
    const gate = (db1Data && db1Data[id]) || {};
    const unl = (db3Data && db3Data[id]) || {};
    const photos = (db5Data && db5Data[id]) || {};

    const fuCase = unl.fuSellerCase || {
      status: unl.statusFuSeller === 'Done Feedback' ? 'DONE' : 'PENDING',
      firstFuAt: unl.waktuFuSeller || '',
      doneAt: unl.waktuDoneFeedback || '',
      doneBy: unl.petugasDoneFeedback || '',
      doneNote: unl.catatanDoneFeedback || '',
      submissions: []
    };

    let subs = Array.isArray(fuCase.submissions) ? fuCase.submissions : (fuCase.submissions ? Object.values(fuCase.submissions) : []);
    if (subs.length === 0 && (unl.waktuFuSeller || unl.statusFuSeller)) {
      subs = [{
        id: 'FU-LEGACY-01',
        waktu: unl.waktuFuSeller || '',
        pengirim: unl.petugasFuSeller || 'Petugas',
        kolom: unl.kolomFuSeller || '-',
        catatan: unl.catatanFuSeller || '-',
        isDone: unl.statusFuSeller === 'Done Feedback',
        waktuDoneFeedback: unl.waktuDoneFeedback || '',
        petugasDoneFeedback: unl.petugasDoneFeedback || '-',
        catatanDoneFeedback: unl.catatanDoneFeedback || '-'
      }];
    }

    const fuPhotosMap = photos.fuPhotos || {};
    const cleanSubs = subs.map((s, idx) => {
      const key = s.id || String(idx);
      const attachedPics = fuPhotosMap[key] || (Array.isArray(s.foto) ? s.foto : []);
      const count = Array.isArray(attachedPics) ? attachedPics.length : 0;
      return {
        id: s.id || ('FU-' + (idx + 1)),
        waktu: s.waktu || unl.waktuFuSeller || '',
        pengirim: s.pengirim || unl.petugasFuSeller || 'Petugas',
        kolom: s.kolom || unl.kolomFuSeller || '-',
        catatan: s.catatan || unl.catatanFuSeller || '-',
        isDone: Boolean(s.isDone || unl.statusFuSeller === 'Done Feedback'),
        waktuDoneFeedback: s.waktuDoneFeedback || unl.waktuDoneFeedback || '',
        petugasDoneFeedback: s.petugasDoneFeedback || unl.petugasDoneFeedback || '-',
        catatanDoneFeedback: s.catatanDoneFeedback || unl.catatanDoneFeedback || '-',
        hasFoto: Boolean(count > 0 || s.hasFoto),
        fotoCount: count || Number(s.fotoCount) || 0
      };
    });

    const fuTextRecord = {
      id: String(id),
      recordId: String(id),
      noPolisi: gate.noPolisi || '',
      namaSupplier: gate.namaSupplier || '',
      tanggal: gate.tanggal || '',
      statusFuSeller: unl.statusFuSeller || (fuCase.status === 'DONE' ? 'Done Feedback' : ''),
      kolomFuSeller: unl.kolomFuSeller || (cleanSubs[0] ? cleanSubs[0].kolom : ''),
      catatanFuSeller: unl.catatanFuSeller || (cleanSubs[0] ? cleanSubs[0].catatan : ''),
      waktuFuSeller: unl.waktuFuSeller || fuCase.firstFuAt || (cleanSubs[0] ? cleanSubs[0].waktu : ''),
      petugasFuSeller: unl.petugasFuSeller || (cleanSubs[0] ? cleanSubs[0].pengirim : ''),
      waktuDoneFeedback: unl.waktuDoneFeedback || fuCase.doneAt || '',
      catatanDoneFeedback: unl.catatanDoneFeedback || fuCase.doneNote || '',
      petugasDoneFeedback: unl.petugasDoneFeedback || fuCase.doneBy || '',
      fuSellerCase: {
        status: fuCase.status || (unl.statusFuSeller === 'Done Feedback' ? 'DONE' : 'PENDING'),
        firstFuAt: fuCase.firstFuAt || unl.waktuFuSeller || (cleanSubs[0] ? cleanSubs[0].waktu : ''),
        doneAt: fuCase.doneAt || unl.waktuDoneFeedback || '',
        doneBy: fuCase.doneBy || unl.petugasDoneFeedback || '',
        doneNote: fuCase.doneNote || unl.catatanDoneFeedback || '',
        submissions: cleanSubs
      },
      updatedAtMs: Number(unl.updatedAtMs) || nowTs
    };

    console.log(`Mengunggah data teks FU untuk record ${id} (${gate.noPolisi || '-'} - ${gate.namaSupplier || '-'}) ke DB 11...`);
    await requestJson(`${DB11_URL}/oxygen_bekasi/fu_seller/${encodeURIComponent(id)}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: fuTextRecord
    });

    if (Object.keys(fuPhotosMap).length > 0) {
      console.log(`  -> Mengunggah ${Object.keys(fuPhotosMap).length} set foto FU untuk record ${id} ke DB 11...`);
      await requestJson(`${DB11_URL}/oxygen_bekasi/fu_photos/${encodeURIComponent(id)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: fuPhotosMap
      });

      // Hapus fuPhotos dari DB 5 untuk menghemat storage & bandwidth DB 5
      console.log(`  -> Menghapus fuPhotos dari DB 5 untuk record ${id}...`);
      await requestJson(`${DB5_URL}/oxygen_bekasi/photos_unloading/${encodeURIComponent(id)}/fuPhotos.json`, {
        method: 'DELETE'
      });
    }

    migratedCount++;
  }

  // Set meta di DB 11
  console.log('Memperbarui meta di DB 11...');
  await requestJson(`${DB11_URL}/oxygen_bekasi/meta_db11.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: {
      fuSellerUpdatedAt: nowTs,
      migratedAt: nowTs,
      totalMigratedRecords: migratedCount,
      lastAction: 'INITIAL_MIGRATION'
    }
  });

  // Update DB 1 meta koordinasi
  console.log('Memperbarui meta koordinasi di DB 1...');
  await requestJson(`${DB1_URL}/oxygen_bekasi/meta.json`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: {
      fuSellerUpdatedAt: nowTs,
      lastAction: 'FU_MIGRATION'
    }
  });

  console.log(`=== MIGRASI SELESAI: ${migratedCount} record FU berhasil dipindahkan ke DB 11! ===`);
}

migrate().catch(console.error);
