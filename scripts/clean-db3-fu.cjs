const https = require('https');

function request(url, options = {}, body = null) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, options, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, data }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function cleanDb3Fu() {
  const getRes = await request('https://ims-oxy-db3-unloading-default-rtdb.asia-southeast1.firebasedatabase.app/oxygen_bekasi/queues_unloading.json');
  const json = JSON.parse(getRes.data || '{}');
  const patchObj = {};
  const fuKeys = ['fuSellerCase', 'statusFuSeller', 'kolomFuSeller', 'catatanFuSeller', 'waktuFuSeller', 'petugasFuSeller', 'waktuDoneFeedback', 'catatanDoneFeedback', 'petugasDoneFeedback'];

  for (const [id, rec] of Object.entries(json)) {
    if (!rec) continue;
    let hasFu = false;
    const cleanFields = {};
    fuKeys.forEach(k => {
      if (rec[k] !== undefined) {
        cleanFields[k] = null;
        hasFu = true;
      }
    });
    if (hasFu) {
      patchObj[id] = cleanFields;
    }
  }

  console.log('Records to clean in DB 3:', Object.keys(patchObj));
  for (const [id, fields] of Object.entries(patchObj)) {
    const encodedId = encodeURIComponent(id);
    const pRes = await request(
      `https://ims-oxy-db3-unloading-default-rtdb.asia-southeast1.firebasedatabase.app/oxygen_bekasi/queues_unloading/${encodedId}.json`,
      { method: 'PATCH', headers: { 'Content-Type': 'application/json' } },
      JSON.stringify(fields)
    );
    console.log(`Cleaned DB 3 FU for ${id}: HTTP ${pRes.status}`);
  }

  // Update meta DB 3
  const nowTs = Date.now();
  await request(
    'https://ims-oxy-db1-gate-default-rtdb.asia-southeast1.firebasedatabase.app/oxygen_bekasi/meta.json',
    { method: 'PATCH', headers: { 'Content-Type': 'application/json' } },
    JSON.stringify({ unloadingUpdatedAt: nowTs, lastAction: 'PURGE_FU_FROM_DB3' })
  );
  console.log('Updated meta in DB 1 coordinator.');
}

cleanDb3Fu().catch(console.error);
