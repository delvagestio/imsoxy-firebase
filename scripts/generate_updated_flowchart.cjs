const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// ============================================================================
// HIGH-PRECISION SVG SWIMLANE FLOWCHART (IMS v1.5.6 - CLEAN CORE PROCESSES)
// Standar: Clean & Formal (Hanya Menampilkan Proses Inti, Garis Merah Putus-putus
// Ditiadakan & Dipindahkan ke Tabel Rincian Prosedur di Bawahnya)
// ============================================================================
const svgFlowchart = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1060" width="100%" height="100%" style="background:#ffffff; font-family:Arial, 'Segoe UI', -apple-system, sans-serif;">
  <defs>
    <!-- Sharp Arrowhead Markers -->
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#000000" />
    </marker>
  </defs>

  <!-- Outer Frame -->
  <rect x="2" y="2" width="1596" height="1056" fill="#ffffff" stroke="#000000" stroke-width="1.6" />

  <!-- Top Title Bar -->
  <rect x="2" y="2" width="1596" height="42" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="800" y="27" text-anchor="middle" font-size="15" font-weight="700" letter-spacing="0.5" fill="#000000">Alur Proses Inbound Management System (IMS) — Oxygen Commerce Warehouse Bekasi</text>

  <!-- Left 'Process' Vertical Ribbon -->
  <rect x="2" y="44" width="38" height="1014" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="21" y="550" text-anchor="middle" font-size="14" font-weight="700" letter-spacing="4" fill="#000000" transform="rotate(-90 21 550)">Process</text>

  <!-- Horizontal Divider below Column Headers -->
  <line x1="40" y1="80" x2="1598" y2="80" stroke="#000000" stroke-width="1.4" />

  <!-- 4 Swimlanes Headers & Vertical Dividers -->
  <!-- Lane 1: Seller (width: 330) -->
  <text x="205" y="66" text-anchor="middle" font-size="14" font-weight="700" fill="#000000">Seller</text>
  <line x1="370" y1="44" x2="370" y2="1058" stroke="#000000" stroke-width="1.2" />

  <!-- Lane 2: Security (width: 350) -->
  <text x="545" y="66" text-anchor="middle" font-size="14" font-weight="700" fill="#000000">Security</text>
  <line x1="720" y1="44" x2="720" y2="1058" stroke="#000000" stroke-width="1.2" />

  <!-- Lane 3: Inbound (QC, Admin & PIC Gudang) (width: 560) -->
  <text x="1000" y="66" text-anchor="middle" font-size="14" font-weight="700" fill="#000000">Inbound (QC, Admin &amp; PIC Gudang)</text>
  <line x1="1280" y1="44" x2="1280" y2="1058" stroke="#000000" stroke-width="1.2" />

  <!-- Lane 4: BD (Business Development) (width: 318) -->
  <text x="1440" y="66" text-anchor="middle" font-size="14" font-weight="700" fill="#000000">BD (Business Development)</text>

  <!-- ========================================================== -->
  <!-- 1. SELLER LANE                                             -->
  <!-- ========================================================== -->
  <!-- Start Node -->
  <rect x="165" y="96" width="80" height="34" rx="17" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="205" y="118" text-anchor="middle" font-size="12" font-weight="600" fill="#000000">Start</text>

  <path d="M 205 130 L 205 158" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 1. Buat ASN dan isi Form Jadwal Kedatangan -->
  <rect x="90" y="158" width="230" height="60" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="205" y="181" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">1. Buat ASN &amp; Isi Form</text>
  <text x="205" y="198" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">Jadwal Kedatangan</text>
  <text x="205" y="211" text-anchor="middle" font-size="9" fill="#555555">(Portal Oxygen &amp; IMS)</text>

  <!-- Connector from 1 to 2 (Security) -->
  <path d="M 320 188 L 418 188" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 17. Keputusan Tindak Lanjut Seller (Tanpa Jadwal) -->
  <polygon points="205,370 290,410 205,450 120,410" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="205" y="405" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">17. Keputusan Seller:</text>
  <text x="205" y="420" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">Terima / Tolak?</text>

  <!-- Branch 17b: Terima -> Lanjut ke Poin 4 (Inbound QC Unloading) -->
  <text x="300" y="405" font-size="10.5" font-weight="700" fill="#000000">Terima (17b)</text>
  <path d="M 290 410 L 345 410 L 345 228 L 778 228" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- Branch 17a: Tolak -> Ke Step 18 (BD) -->
  <text x="215" y="475" font-size="10" font-weight="700" fill="#000000">Tolak (17a)</text>
  <path d="M 205 450 L 205 500 L 1320 500" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- ========================================================== -->
  <!-- 2. SECURITY LANE                                           -->
  <!-- ========================================================== -->
  <!-- 2. Validasi Kedatangan, Gate-In & Tukar ID -->
  <rect x="420" y="158" width="250" height="60" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="545" y="181" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">2. Validasi Kedatangan,</text>
  <text x="545" y="198" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">Gate-In &amp; Tukar ID</text>
  <text x="545" y="211" text-anchor="middle" font-size="9" fill="#555555">(Foto Gate-In &amp; Tiket Antrean)</text>

  <!-- Arrow down to Decision 3 -->
  <path d="M 545 218 L 545 248" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 3. Decision: Ada di Jadwal? -->
  <polygon points="545,250 625,285 545,320 465,285" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="545" y="281" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">3. Apakah Ada</text>
  <text x="545" y="295" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">di Jadwal?</text>

  <!-- Branch 3a: Ya (Ada di Jadwal) -> Inbound Poin 4 -->
  <text x="635" y="278" font-size="10.5" font-weight="700" fill="#000000">Ya (3a)</text>
  <path d="M 625 285 L 700 285 L 700 188 L 778 188" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- Branch 3b: Tidak (Tidak Ada di Jadwal) -> Lapor PIC Gudang -->
  <text x="555" y="340" font-size="10" font-weight="700" fill="#000000">Tidak (3b)</text>
  <path d="M 545 320 L 545 358" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 14. Lapor ke PIC Gudang (Tanpa Jadwal) -->
  <rect x="430" y="360" width="230" height="56" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="545" y="383" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">14. Lapor ke PIC Gudang</text>
  <text x="545" y="401" text-anchor="middle" font-size="10.5" fill="#333333">(Armada Tidak Ada di Jadwal)</text>

  <!-- Arrow dari 14 ke 15 (PIC Gudang di Lane Inbound) -->
  <path d="M 660 388 L 778 388" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 20. Tolak Kendaraan Inbound -->
  <rect x="420" y="650" width="250" height="56" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="545" y="674" text-anchor="middle" font-size="12" font-weight="700" fill="#000000">20. Tolak Kendaraan</text>
  <text x="545" y="692" text-anchor="middle" font-size="12" font-weight="700" fill="#000000">Inbound</text>

  <!-- Arrow down from 20 to 12 (Gate-Out) -->
  <path d="M 545 706 L 545 778" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 12. Proses Gate-Out Armada -->
  <rect x="420" y="780" width="250" height="60" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.5" />
  <text x="545" y="805" text-anchor="middle" font-size="12.5" font-weight="700" fill="#000000">12. Proses Gate-Out</text>
  <text x="545" y="824" text-anchor="middle" font-size="12.5" font-weight="700" fill="#000000">Armada</text>

  <!-- Arrow down to Selesai Security -->
  <path d="M 545 840 L 545 906" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />
  <rect x="505" y="906" width="80" height="34" rx="17" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="545" y="928" text-anchor="middle" font-size="12" font-weight="600" fill="#000000">Selesai</text>

  <!-- ========================================================== -->
  <!-- 3. INBOUND LANE (QC, ADMIN & PIC GUDANG)                   -->
  <!-- ========================================================== -->
  <!-- 4. Subroutine: Proses Unloading & QC Fisik -->
  <rect x="780" y="158" width="225" height="60" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <line x1="795" y1="158" x2="795" y2="218" stroke="#000000" stroke-width="1.3" />
  <line x1="990" y1="158" x2="990" y2="218" stroke="#000000" stroke-width="1.3" />
  <text x="892" y="182" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">4. Proses Unloading &amp;</text>
  <text x="892" y="199" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">QC Fisik</text>
  <text x="892" y="211" text-anchor="middle" font-size="9" fill="#555555">(Foto 1, 2 &amp; 3 di IMS)</text>

  <!-- Arrow down to Decision 5 -->
  <path d="M 892 218 L 892 248" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 5. Decision: Ada Kendala? -->
  <polygon points="892,250 972,285 892,320 812,285" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="892" y="278" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">5. Ada</text>
  <text x="892" y="293" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">Kendala?</text>
  <text x="892" y="306" text-anchor="middle" font-size="7.5" fill="#555555">(Damage/NED/Beda/Selisih)</text>

  <!-- Branch 5a: Ya (Ada Kendala) -> Input FU Seller -->
  <text x="982" y="279" font-size="10" font-weight="700" fill="#000000">Ya (5a)</text>
  <path d="M 972 285 L 1088 285" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 6. Input Kasus FU Seller / BD -->
  <rect x="1090" y="260" width="175" height="50" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="1177" y="283" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">6. Input Kasus</text>
  <text x="1177" y="298" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">FU Seller / BD</text>

  <!-- Arrow from 6 to 7 (BD Lane) -->
  <path d="M 1265 285 L 1328 285" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 8. Done Feedback FU (Return dari BD) -->
  <rect x="1090" y="330" width="175" height="50" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="1177" y="353" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">8. Done Feedback</text>
  <text x="1177" y="368" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">FU Inbound</text>

  <!-- Arrow from 8 down to 9 (BA Inbound) -->
  <path d="M 1177 380 L 1177 428" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 9. Penerbitan Berita Acara (BA) Inbound -->
  <rect x="1075" y="430" width="190" height="56" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <line x1="1089" y1="430" x2="1089" y2="486" stroke="#000000" stroke-width="1.3" />
  <line x1="1251" y1="430" x2="1251" y2="486" stroke="#000000" stroke-width="1.3" />
  <text x="1170" y="454" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">9. Penerbitan Berita</text>
  <text x="1170" y="471" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">Acara (BA) Inbound</text>

  <!-- Branch 5b: Tidak (Tidak Ada Kendala) -> Langsung ke 10 -->
  <text x="904" y="345" font-size="10" font-weight="700" fill="#000000">Tidak (5b)</text>
  <path d="M 892 320 L 892 508" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- Arrow from 9 merges into 10 -->
  <path d="M 1075 458 L 1020 458 L 1020 538 L 1002 538" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 15. Follow Up ke BD (Tanpa Jadwal) - PIC Gudang -->
  <rect x="780" y="360" width="225" height="56" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="892" y="383" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">15. (PIC Gudang) Follow Up</text>
  <text x="892" y="400" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">ke BD atas Mobil Non-Jadwal</text>

  <!-- Arrow from 15 to 16 (BD Lane) -->
  <path d="M 1005 388 L 1328 388" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 19. (PIC Gudang) Instruksi Security Tolak Armada -->
  <rect x="780" y="650" width="225" height="56" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="892" y="674" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">19. (PIC Gudang) Instruksi</text>
  <text x="892" y="692" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">Security untuk Tolak</text>

  <!-- Arrow from 19 to 20 (Security Lane) -->
  <path d="M 780 678 L 672 678" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 10. Admin Inbound Upload Foto SJ & Rekonsiliasi Qty -->
  <rect x="770" y="510" width="230" height="58" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <line x1="784" y1="510" x2="784" y2="568" stroke="#000000" stroke-width="1.3" />
  <line x1="986" y1="510" x2="986" y2="568" stroke="#000000" stroke-width="1.3" />
  <text x="885" y="534" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">10. Upload Foto 4 SJ &amp;</text>
  <text x="885" y="551" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">Rekonsiliasi Qty Fisik</text>

  <!-- Arrow down to 11 -->
  <path d="M 885 568 L 885 598" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 11. Upload File PDF SJ/PO/DO (DB 10) & Serahkan Fisik SJ/BA -->
  <rect x="765" y="600" width="240" height="58" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <line x1="779" y1="600" x2="779" y2="658" stroke="#000000" stroke-width="1.3" />
  <line x1="991" y1="600" x2="991" y2="658" stroke="#000000" stroke-width="1.3" />
  <text x="885" y="624" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">11. Upload File PDF SJ/PO/DO</text>
  <text x="885" y="641" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">&amp; Serahkan Fisik Dokumen</text>

  <!-- Dua Jalur Penyelesaian Paralel dari 11: -->
  <!-- Jalur A: Armada Kosong Checkout -> Security Gate-Out (12) -->
  <path d="M 765 629 L 710 629 L 710 810 L 672 810" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />
  <text x="702" y="620" font-size="8.5" font-weight="600" fill="#000000" text-anchor="end">Armada Selesai Checkout ➔</text>

  <!-- Jalur B: Barang Masuk Putaway Gudang (13) -->
  <path d="M 885 658 L 885 738" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 13. Proses Putaway Gudang -->
  <rect x="780" y="740" width="210" height="56" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <line x1="794" y1="740" x2="794" y2="796" stroke="#000000" stroke-width="1.3" />
  <line x1="976" y1="740" x2="976" y2="796" stroke="#000000" stroke-width="1.3" />
  <text x="885" y="765" text-anchor="middle" font-size="12" font-weight="700" fill="#000000">13. Proses Putaway</text>
  <text x="885" y="783" text-anchor="middle" font-size="12" font-weight="700" fill="#000000">Gudang</text>

  <!-- Arrow down to Selesai Putaway -->
  <path d="M 885 796 L 885 860" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />
  <rect x="845" y="860" width="80" height="34" rx="17" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="885" y="882" text-anchor="middle" font-size="12" font-weight="600" fill="#000000">Selesai</text>

  <!-- ========================================================== -->
  <!-- 4. BD LANE (BUSINESS DEVELOPMENT)                          -->
  <!-- ========================================================== -->
  <!-- 7. Terima Info Kendala & Koordinasi Seller -->
  <rect x="1330" y="260" width="220" height="50" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="1440" y="283" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">7. Terima Info Kendala &amp;</text>
  <text x="1440" y="298" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">Koordinasi dgn Seller</text>

  <!-- Arrow from 7 down to 8 (Done Feedback di Lane Inbound) -->
  <path d="M 1440 310 L 1440 355 L 1267 355" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 16. Info ke Pihak Seller (Tanpa Jadwal) -->
  <rect x="1330" y="360" width="220" height="56" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="1440" y="383" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">16. Info ke Pihak Seller</text>
  <text x="1440" y="401" text-anchor="middle" font-size="10.5" fill="#333333">(Mobil Datang Tanpa Jadwal)</text>

  <!-- Arrow from 16 to 17 (Seller Lane) -->
  <path d="M 1440 416 L 1440 435 L 292 435" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- 18. Info Tindak Lanjut Tolak ke Inbound -->
  <rect x="1330" y="475" width="220" height="50" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="1440" y="497" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">18. Info ke Inbound:</text>
  <text x="1440" y="512" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">Tindak Lanjut Tolak</text>

  <!-- Arrow from 18 to 19 (PIC Gudang di Lane Inbound) -->
  <path d="M 1330 500 L 1020 500 L 1020 678 L 1007 678" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

</svg>
`;

// Save standalone HTML for 1-page PDF
const standaloneHtml = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Flowchart Inbound Management System (IMS) - Oxygen Commerce Warehouse Bekasi</title>
  <style>
    @page {
      size: A3 landscape;
      margin: 4mm 6mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: #ffffff;
    }
    .diagram-container {
      width: 100%;
      height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #ffffff;
    }
    svg {
      width: 100%;
      height: auto;
      max-height: 98vh;
    }
  </style>
</head>
<body>
  <div class="diagram-container">
    ${svgFlowchart}
  </div>
</body>
</html>
`;

const standaloneHtmlPath = path.resolve('scripts/flowchart_standalone.html');
fs.writeFileSync(standaloneHtmlPath, standaloneHtml, 'utf8');

// Target output files
const outputPdfPath = path.resolve('Flowchart_Inbound_Management_System_Oxygen.pdf');
const outputImsPdfPath = path.resolve('IMS Flow Inbound.pdf');
const outputPngPath = path.resolve('IMS Flow Inbound.png');
const outputJpegPath = path.resolve('IMS Flow Inbound.jpeg');

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const fileUri = 'file:///' + standaloneHtmlPath.replace(/\\/g, '/');
const cmdPdf1 = `"${edgePath}" --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf="${outputPdfPath}" "${standaloneHtmlPath}"`;
const cmdPdf2 = `"${edgePath}" --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf="${outputImsPdfPath}" "${standaloneHtmlPath}"`;
const cmdPng = `"${edgePath}" --headless=new --disable-gpu "--screenshot=${outputPngPath}" "--window-size=1600,1060" "${fileUri}"`;

console.log('Generating updated clean 1-page PDF & images matching exact user specification...');
try {
  execSync(cmdPdf1, { stdio: 'inherit' });
  console.log('✓ SUCCESS: Flowchart_Inbound_Management_System_Oxygen.pdf generated');
} catch (err) {
  console.error('Error generating PDF 1:', err.message);
}

try {
  execSync(cmdPdf2, { stdio: 'inherit' });
  console.log('✓ SUCCESS: IMS Flow Inbound.pdf generated');
} catch (err) {
  console.log('ℹ Note: IMS Flow Inbound.pdf might be open in viewer.');
}

try {
  execSync(cmdPng, { stdio: 'inherit' });
  console.log('✓ SUCCESS: IMS Flow Inbound.png generated');

  // Convert PNG to JPEG
  const convertScript = `Add-Type -AssemblyName System.Drawing; $img = [System.Drawing.Image]::FromFile('${outputPngPath}'); $img.Save('${outputJpegPath}', [System.Drawing.Imaging.ImageFormat]::Jpeg); $img.Dispose()`;
  execSync(`powershell -Command "${convertScript}"`, { stdio: 'inherit' });
  console.log('✓ SUCCESS: IMS Flow Inbound.jpeg generated');
} catch (err) {
  console.error('Error generating images:', err.message);
}

module.exports = { svgFlowchart };
