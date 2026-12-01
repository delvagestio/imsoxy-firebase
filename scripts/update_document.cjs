const fs = require('fs');
const path = require('path');
const { svgFlowchart } = require('./generate_updated_flowchart.cjs');

const htmlDocument = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Alur Proses Inbound Management System (IMS) — SOP 21 Langkah & Diagram</title>
  <style>
    @page {
      size: A3 landscape;
      margin: 6mm 8mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, 'Helvetica Neue', Arial, sans-serif;
      color: #1e293b;
      background: #f8fafc;
    }
    .page-sheet {
      width: 100%;
      height: 100%;
      background: #ffffff;
      padding: 0;
      display: flex;
      flex-direction: column;
    }
    .page-break {
      page-break-after: always;
      break-after: page;
    }
    .diagram-container {
      width: 100%;
      height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    svg {
      width: 100%;
      height: auto;
      max-height: 98vh;
    }
    
    /* Styling Halaman 2: Tabel SOP 21 Langkah */
    .report-page {
      padding: 14px 20px;
      font-size: 10px;
      line-height: 1.4;
    }
    .header-box {
      border-bottom: 2px solid #1d236e;
      padding-bottom: 8px;
      margin-bottom: 10px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .header-title {
      font-size: 18px;
      font-weight: 800;
      color: #1d236e;
      letter-spacing: -0.5px;
    }
    .header-subtitle {
      font-size: 11px;
      color: #0077d8;
      font-weight: 600;
      margin-top: 2px;
    }
    .meta-tag {
      text-align: right;
      font-size: 9.5px;
      color: #64748b;
      line-height: 1.35;
    }
    
    table.sop-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 4px;
      font-size: 9.5px;
    }
    table.sop-table th {
      background: #1d236e;
      color: #ffffff;
      font-weight: 700;
      padding: 6px 8px;
      border: 1px solid #0f172a;
      text-align: left;
    }
    table.sop-table td {
      padding: 5px 7px;
      border: 1px solid #cbd5e1;
      vertical-align: top;
    }
    table.sop-table tr:nth-child(even) {
      background: #f8fafc;
    }
    .badge {
      display: inline-block;
      padding: 1.5px 5px;
      border-radius: 4px;
      font-size: 8.5px;
      font-weight: 700;
      white-space: nowrap;
    }
    .badge-blue { background: #dbeafe; color: #1e40af; border: 1px solid #bfdbfe; }
    .badge-green { background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }
    .badge-amber { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }
    .badge-rose { background: #ffe4e6; color: #9f1239; border: 1px solid #fecdd3; }
    .badge-purple { background: #f3e8ff; color: #6b21a8; border: 1px solid #e9d5ff; }
  </style>
</head>
<body>

  <!-- ======================================================== -->
  <!-- HALAMAN 1: FLOWCHART BERSIH TANPA GARIS MERAH PUTUS-PUTUS -->
  <!-- ======================================================== -->
  <div class="page-sheet page-break">
    <div class="diagram-container">
      ${svgFlowchart}
    </div>
  </div>

  <!-- ======================================================== -->
  <!-- HALAMAN 2: PENJABARAN LENGKAP 21 LANGKAH ALUR PROSES    -->
  <!-- ======================================================== -->
  <div class="page-sheet report-page">
    <div class="header-box">
      <div>
        <div class="header-title">Penjabaran Detail 21 Langkah Alur Operasional Inbound Management System (IMS)</div>
        <div class="header-subtitle">Oxygen Commerce Warehouse Bekasi • Standard Operating Procedure (SOP) Inbound End-to-End (v1.5.6)</div>
      </div>
      <div class="meta-tag">
        Dokumen Resmi SOP Pergudangan<br>
        Multi-DB Firebase Architecture (12-Cluster RTDB)
      </div>
    </div>

    <table class="sop-table">
      <thead>
        <tr>
          <th style="width: 4%; text-align: center;">No</th>
          <th style="width: 13%;">Aktor / Role</th>
          <th style="width: 16%;">Tahapan &amp; Modul IMS</th>
          <th style="width: 38%;">Rincian Prosedur Operasional</th>
          <th style="width: 14%;">Kondisi / Kriteria</th>
          <th style="width: 15%;">Database &amp; Status Output</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align: center; font-weight: bold;">1</td>
          <td><span class="badge badge-purple">Seller</span></td>
          <td><strong>Buat ASN &amp; Jadwal Inbound</strong><br>Portal Oxygen &amp; Menu IMS</td>
          <td>Seller membuat ASN di Portal Oxygen Commerce dan mengisi Form Jadwal Inbound di IMS (Tanggal Kedatangan, No ASN/IN, No PO, Nama Supplier, Nama Brand, Qty in pcs, Keterangan).</td>
          <td>Cutoff Jam 20.00 WIB, Larangan Same-Day &amp; Lampau, Skip Hari Minggu/Libur.</td>
          <td><span class="badge badge-blue">DB 9</span> Status: <code>Belum Datang</code> / <code>Ada di Jadwal</code></td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">2</td>
          <td><span class="badge badge-blue">Security</span></td>
          <td><strong>Gate-In &amp; Tukar ID Driver</strong><br>Menu Input Antrian Inbound</td>
          <td>Security melakukan Gate-In saat kendaraan tiba di luar gerbang, melampirkan foto fisik truk (Watermark Canvas), memberikan nomor antrean fisik berurutan, dan menukar dengan kartu identitas (SIM/KTP driver). Notifikasi suara (TTS) berbunyi.</td>
          <td>Reset harian nomor urut antrean ke 001. Evaluasi SLA Antrean dimulai.</td>
          <td><span class="badge badge-blue">DB 1 &amp; DB 4</span> Status: <code>Masuk</code> / <code>Menunggu Bongkar</code></td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">3</td>
          <td><span class="badge badge-blue">Security</span></td>
          <td><strong>Validasi Kesesuaian Jadwal</strong><br>Dropdown Jadwal Hari Ini</td>
          <td>Security memvalidasi apakah armada terdaftar di jadwal kedatangan hari ini:<br>• <strong>3a. Ada di Jadwal</strong> ➔ Lanjut ke proses bongkar (Poin 4).<br>• <strong>3b. Tidak Ada di Jadwal</strong> ➔ Follow up ke Seller melalui BD (Poin 14).</td>
          <td>Pencocokan supplier, nopol, dan tanggal kedatangan.</td>
          <td>3a: Terhubung aktif ke <span class="badge badge-blue">DB 9</span><br>3b: <span class="badge badge-amber">Tidak Ada di Jadwal</span></td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">4</td>
          <td><span class="badge badge-green">QC Inbound</span></td>
          <td><strong>Unloading &amp; QC Fisik</strong><br>Menu Proses Bongkar (Tab Unloading)</td>
          <td>QC mengambil 3 foto bertahap di IMS:<br>• Foto 1 (Mulai Bongkar) ➔ Status menjadi <code>Sedang Bongkar</code> (SLA Antrean &le; 2 Jam selesai).<br>• Foto 2 (Selesai Bongkar) ➔ Saat armada kosong, status menjadi <code>Selesai Bongkar</code>.<br>• Foto 3 (Barang / Pallet) ➔ Status menjadi <code>Finish Unloading QC</code> (SLA Bongkar &le; 4 Jam selesai). Input jumlah palet &amp; brand.</td>
          <td>Kepatuhan SLA Antrean &le; 2 Jam &amp; SLA Bongkar &le; 4 Jam.</td>
          <td><span class="badge badge-blue">DB 3 &amp; DB 5</span> Status: <code>Finish Unloading QC</code></td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">5</td>
          <td><span class="badge badge-green">QC Inbound</span></td>
          <td><strong>Pemeriksaan Kendala Fisik</strong><br>Proses Bongkar</td>
          <td>Evaluasi kondisi barang saat pembongkaran berlangsung:<br>• <strong>5a. Ditemukan Kendala:</strong> Barang Damage, NED (&le;18 Bln), Beda Kemasan, Selisih ➔ Lanjut Poin 6.<br>• <strong>5b. Tidak Ada Kendala:</strong> Fisik barang sempurna sesuai standar ➔ Langsung lompat ke Poin 10.</td>
          <td>Kategori: Damage, NED, Kemasan Beda, Selisih Qty.</td>
          <td>5a ➔ Buka Jalur Eskalasi<br>5b ➔ Lanjut ke Admin</td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">6</td>
          <td><span class="badge badge-green">QC Inbound</span></td>
          <td><strong>Input Kasus FU Seller / BD</strong><br>Tombol FU Seller/BD</td>
          <td>QC mengklik tombol FU Seller/BD di menu proses bongkar, memilih kategori kendala, mengisi catatan deskripsi, melampirkan foto barang kendala. Dapat diinput lebih dari 1x kasus secara mandiri.</td>
          <td>Multi-submission kasus independen. Foto kendala diisolasi di DB 11.</td>
          <td><span class="badge badge-blue">DB 11 &amp; DB 3</span> Status: <code>Waiting Feedback</code></td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">7</td>
          <td><span class="badge badge-purple">BD (Business Dev)</span></td>
          <td><strong>Koordinasi Kendala dgn Seller</strong><br>Komunikasi Eksternal</td>
          <td>BD menerima informasi follow up kendala inbound dan melakukan koordinasi langsung dengan Seller untuk memperoleh instruksi resmi tindak lanjut (terima bersyarat, potong tagihan, atau retur).</td>
          <td>Menghubungi PIC Seller / Supplier.</td>
          <td>Status Eskalasi: <code>In Review by Seller</code></td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">8</td>
          <td><span class="badge badge-purple">BD</span> &amp; <span class="badge badge-green">QC</span></td>
          <td><strong>Done Feedback FU Inbound</strong><br>Modal FU Seller/BD</td>
          <td>Setelah menerima instruksi dari Seller, BD menginfokan ke QC Inbound. QC mengklik <em>Done FU</em> pada masing-masing kasus atau <em>Selesai Seluruh FU</em> sekaligus.</td>
          <td>Semua item kendala gantung wajib diselesaikan.</td>
          <td><span class="badge badge-blue">DB 11 &amp; DB 3</span> Timestamp <code>waktuDoneFeedback</code> terkunci</td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">9</td>
          <td><span class="badge badge-blue">Admin Inbound</span></td>
          <td><strong>Penerbitan Berita Acara (BA)</strong><br>Menu Data BA Inbound</td>
          <td>Admin Inbound menginput kendala yang ditemukan sesuai tindak lanjut seller di menu Data BA Inbound: rincian selisih/rusak per SKU, foto pendukung per SKU, tanda tangan digital PIC, dan generate PDF BA formal.</td>
          <td>Menyesuaikan keputusan tindak lanjut seller.</td>
          <td><span class="badge badge-blue">DB 6</span> Dokumen Berita Acara (BA) terarsip resmi</td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">10</td>
          <td><span class="badge badge-blue">Admin Inbound</span></td>
          <td><strong>Upload Foto 4 SJ &amp; Qty Fisik</strong><br>Menu Proses Bongkar (Kolom Foto 4)</td>
          <td>Lanjut dari 5b atau poin 9: Setelah Foto 1, 2, dan 3 selesai, Admin Inbound mengunggah Foto 4 (Surat Jalan/PO/DO fisik) dan menginput angka Total Pcs Aktual serta Total Koli Aktual sesuai hasil bongkar.</td>
          <td>Validasi dokumen fisik SJ dari driver.</td>
          <td><span class="badge badge-blue">DB 3 &amp; DB 5</span> Status: <code>Pending Upload PDF SJ/PO/DO</code></td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">11</td>
          <td><span class="badge badge-blue">Admin Inbound</span></td>
          <td><strong>Upload File PDF SJ &amp; Serah Fisik</strong><br>Modal Upload File PDF SJ</td>
          <td>Admin mengunggah file hasil scan PDF SJ/PO/DO beserta BA Inbound yang telah ditandatangani driver ke cloud storage DB 10. Menyerahkan fisik lembar SJ/PO/DO dan BA ke driver sebagai arsip supplier dan proses Good Receipt (GR).</td>
          <td>Format file PDF (.pdf). File tersimpan di DB 10 terpisah.</td>
          <td><span class="badge badge-blue">DB 10</span> Status: <code>Done</code> / <code>Selesai Lengkap (QC + SJ/PO/DO)</code></td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">12</td>
          <td><span class="badge badge-blue">Security</span></td>
          <td><strong>Gate-Out Checkout Armada</strong><br>Antrian Aktif / Input Antrian</td>
          <td>Security memproses Gate-Out armada yang telah selesai tahap report SJ &amp; BA (atau armada ditolak). Security mengambil Foto Gate-Out (Watermark Canvas <em>GATE-KELUAR</em>). Status berubah menjadi <code>Keluar</code>. <strong>Alur Armada Selesai.</strong></td>
          <td>Evaluasi SLA Turnaround Armada &le; 16 Jam terhitung dari Gate-In s/d Gate-Out.</td>
          <td><span class="badge badge-blue">DB 1 &amp; DB 4</span> Status: <code>Keluar</code> (SLA Turnaround terkunci)</td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">13</td>
          <td><span class="badge badge-green">QC Inbound</span></td>
          <td><strong>Proses Putaway Gudang</strong><br>Operasional WMS Gudang</td>
          <td>Barang yang berada di area staging inbound dipindahkan dan ditata ke rak / bin lokasi penyimpanan aktif (WMS) oleh tim inbound gudang. <strong>Alur Barang Selesai.</strong></td>
          <td>Penataan palet dari staging ke active racking storage.</td>
          <td>Inventory tercatat aktif di WMS Gudang (Selesai Fisik)</td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">14</td>
          <td><span class="badge badge-blue">Security</span></td>
          <td><strong>Lapor Non-Jadwal ke PIC Gudang</strong><br>Komunikasi Operasional</td>
          <td>Lanjut dari 3b: Jika armada datang tidak ada di jadwal, Security menahan kendaraan di area parkir luar dan segera lapor ke PIC Gudang yang sedang bertugas untuk eskalasi.</td>
          <td>Kendaraan ditahan sementara di pos luar.</td>
          <td>Status Armada: <code>Menunggu Keputusan Non-Jadwal</code></td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">15</td>
          <td><span class="badge badge-amber">PIC Gudang</span></td>
          <td><strong>Follow Up Non-Jadwal ke BD</strong><br>Komunikasi Internal</td>
          <td>PIC Gudang melakukan follow up kepada tim BD terkait kendaraan inbound yang tiba di lokasi tanpa reservasi slot jadwal kedatangan resmi sebelumnya.</td>
          <td>Melampirkan info nopol, driver, supplier &amp; muatan.</td>
          <td>Eskalasi internal Gudang ➔ BD</td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">16</td>
          <td><span class="badge badge-purple">BD</span></td>
          <td><strong>Info Non-Jadwal ke Pihak Seller</strong><br>Komunikasi Seller</td>
          <td>Tim BD menginformasikan kepada pihak Seller bahwa armada mereka telah tiba di gudang tanpa jadwal, serta menanyakan instruksi resmi terkait ketersediaan kapasitas dan urgensi muatan.</td>
          <td>Koordinasi darurat penerimaan armada.</td>
          <td>Menunggu Keputusan Manajemen Seller</td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">17</td>
          <td><span class="badge badge-purple">Seller</span></td>
          <td><strong>Keputusan Tindak Lanjut Seller</strong><br>Instruksi Resmi Seller</td>
          <td>Seller memberikan instruksi resmi atas kedatangan armada non-jadwal:<br>• <strong>17a. Tindak Lanjut Tolak:</strong> Barang tidak boleh dibongkar ➔ Lanjut Poin 18.<br>• <strong>17b. Tindak Lanjut Terima:</strong> Diberikan persetujuan penerimaan darurat ➔ Lanjut Poin 21.</td>
          <td>Keputusan mutlak dari perwakilan Seller/Supplier.</td>
          <td>17a ➔ Jalur Tolak Armada<br>17b ➔ Jalur Terima Armada</td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">18</td>
          <td><span class="badge badge-purple">BD</span></td>
          <td><strong>Info Tindak Lanjut Tolak ke Inbound</strong><br>Komunikasi Internal</td>
          <td>Lanjut dari 17a: Tim BD mengabarkan kepada tim Inbound gudang bahwa keputusan resmi dari Seller adalah menolak kedatangan kendaraan tersebut.</td>
          <td>Konfirmasi penolakan tertulis / resmi.</td>
          <td>Instruksi: <code>Reject Inbound</code></td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">19</td>
          <td><span class="badge badge-amber">PIC Gudang</span></td>
          <td><strong>Instruksi Security untuk Tolak</strong><br>Komunikasi Lapangan</td>
          <td>PIC Gudang menginstruksikan kepada Security pos gerbang untuk melakukan penolakan fisik dan administrasi terhadap kendaraan inbound tersebut atas dasar instruksi Seller.</td>
          <td>Penerusan komando operasional ke pos gerbang.</td>
          <td>Security siap eksekusi penolakan gerbang</td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">20</td>
          <td><span class="badge badge-blue">Security</span></td>
          <td><strong>Eksekusi Tolak &amp; Checkout</strong><br>Input Antrian / Antrian Aktif</td>
          <td>Security mengupdate status armada menjadi <code>Reject / Ditolak</code>, mengembalikan identitas driver, menarik tiket antrean, mengambil foto bukti tolak. Armada ditolak ini **tidak ditampilkan pada kalender jadwal inbound (Daily, Weekly, Monthly)**, namun tetap tercatat di monitoring inbound sebagai riwayat audit. Lanjut ke Gate-Out (Poin 12) ➔ <strong>Selesai.</strong></td>
          <td>Data penolakan tersimpan di sistem. Kalender tetap bersih dari slot armada reject.</td>
          <td><span class="badge badge-rose">DB 1 &amp; DB 4</span> Status: <code>Ditolak / Reject</code> ➔ Gate-Out Selesai</td>
        </tr>
        <tr>
          <td style="text-align: center; font-weight: bold;">21</td>
          <td><span class="badge badge-amber">PIC Gudang</span> &amp; <span class="badge badge-green">QC</span></td>
          <td><strong>Penerimaan Inbound Non-Jadwal</strong><br>Antrian Aktif ➔ Proses Bongkar</td>
          <td>Lanjut dari 17b: Karena tindak lanjut dari Seller adalah terima, armada diarahkan menuju loading bay dan **lanjut ke proses Poin 4 (Proses Unloading &amp; QC Fisik)**. Armada tetap membawa status <code>Tidak Ada di Jadwal</code> sebagai catatan audit.</td>
          <td>Truk masuk antrean bongkar aktif.</td>
          <td>Alur kembali bersatu ke <strong>Poin 4 (QC Unloading)</strong></td>
        </tr>
      </tbody>
    </table>
  </div>

</body>
</html>
`;

const targetDocPath = path.resolve('scripts/flowchart_document.html');
fs.writeFileSync(targetDocPath, htmlDocument, 'utf8');
console.log('✓ SUCCESS: scripts/flowchart_document.html updated with clean flowchart & 21-step SOP table');
