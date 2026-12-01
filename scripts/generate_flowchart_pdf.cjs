const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// 1. High-Precision SVG Swimlane Flowchart
const svgFlowchart = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 950" width="100%" height="100%" style="background:#ffffff; font-family:'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif;">
  <defs>
    <!-- Sharp Arrowheads -->
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#000000" />
    </marker>
    <marker id="arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#0077d8" />
    </marker>
    <marker id="arrow-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#1b5e20" />
    </marker>
    <marker id="arrow-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#c62828" />
    </marker>
  </defs>

  <!-- Outer Frame -->
  <rect x="2" y="2" width="1596" height="946" fill="#ffffff" stroke="#000000" stroke-width="1.6" />

  <!-- Top Title Bar -->
  <rect x="2" y="2" width="1596" height="42" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="800" y="27" text-anchor="middle" font-size="15" font-weight="700" letter-spacing="0.5" fill="#000000">Alur Proses Inbound Management System (IMS) — Oxygen Commerce Warehouse Bekasi</text>

  <!-- Left 'Process' Vertical Ribbon -->
  <rect x="2" y="44" width="38" height="904" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="21" y="496" text-anchor="middle" font-size="14" font-weight="700" letter-spacing="4" fill="#000000" transform="rotate(-90 21 496)">PROCESS</text>

  <!-- Horizontal Divider below Column Headers -->
  <line x1="40" y1="80" x2="1598" y2="80" stroke="#000000" stroke-width="1.4" />

  <!-- 4 Swimlanes Headers & Vertical Dividers -->
  <!-- Lane 1: Seller (width: 330) -->
  <text x="205" y="66" text-anchor="middle" font-size="14" font-weight="700" fill="#000000">Seller</text>
  <line x1="370" y1="44" x2="370" y2="948" stroke="#000000" stroke-width="1.2" />

  <!-- Lane 2: Security (width: 350) -->
  <text x="545" y="66" text-anchor="middle" font-size="14" font-weight="700" fill="#000000">Security</text>
  <line x1="720" y1="44" x2="720" y2="948" stroke="#000000" stroke-width="1.2" />

  <!-- Lane 3: Inbound (QC & Admin) (width: 560) -->
  <text x="1000" y="66" text-anchor="middle" font-size="14" font-weight="700" fill="#000000">Inbound (QC &amp; Admin)</text>
  <line x1="1280" y1="44" x2="1280" y2="948" stroke="#000000" stroke-width="1.2" />

  <!-- Lane 4: BD (width: 318) -->
  <text x="1440" y="66" text-anchor="middle" font-size="14" font-weight="700" fill="#000000">BD (Business Development)</text>

  <!-- ========================================================== -->
  <!-- LANE 1: SELLER                                             -->
  <!-- ========================================================== -->
  <!-- Start Node -->
  <rect x="165" y="98" width="80" height="34" rx="17" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="205" y="120" text-anchor="middle" font-size="12" font-weight="600" fill="#000000">Start</text>

  <path d="M 205 132 L 205 156" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- Buat ASN dan Jadwal Inbound -->
  <rect x="65" y="156" width="280" height="95" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="205" y="177" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">Buat ASN dan isi Form Jadwal Kedatangan</text>
  <text x="205" y="196" text-anchor="middle" font-size="9" fill="#333333">Isi Form jadwal inbound pada sistem dengan lengkap:</text>
  <text x="205" y="209" text-anchor="middle" font-size="9" font-weight="600" fill="#111111">No. ASN / No. IN (Multi-Input), Tanggal Kedatangan,</text>
  <text x="205" y="222" text-anchor="middle" font-size="9" font-weight="600" fill="#111111">Nomor PO (Multi-Input), Supplier, Brand, QTY, Keterangan.</text>
  <text x="205" y="238" text-anchor="middle" font-size="8.5" fill="#555555">(Cutoff 20.00 WIB • Cegah Same-Day • Skip Libur &amp; Minggu)</text>

  <!-- Arrow dari Seller ke Security -->
  <path d="M 345 203 L 420 203" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- Seller: Terima Informasi dari BD Oxygen -->
  <rect x="65" y="440" width="280" height="66" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="205" y="462" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">Terima Informasi dari BD Oxygen</text>
  <text x="205" y="479" text-anchor="middle" font-size="9" fill="#333333">Terima notifikasi penolakan kedatangan / kasus kendala</text>
  <text x="205" y="492" text-anchor="middle" font-size="9" fill="#333333">dan tindak lanjut reschedule booking slot kedatangan</text>

  <!-- Flow ke Selesai Seller -->
  <path d="M 205 506 L 205 545" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />
  <rect x="165" y="545" width="80" height="34" rx="17" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="205" y="567" text-anchor="middle" font-size="12" font-weight="600" fill="#000000">Selesai</text>

  <!-- ========================================================== -->
  <!-- LANE 2: SECURITY                                           -->
  <!-- ========================================================== -->
  <!-- Driver Tiba & Validasi -->
  <rect x="420" y="156" width="250" height="95" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="545" y="177" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">Driver tiba. Validasi jadwal,</text>
  <text x="545" y="192" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">tukar ID, &amp; foto fisik truk</text>
  <text x="545" y="210" text-anchor="middle" font-size="9" fill="#333333">Input data kedatangan mobil lengkap pada sistem</text>
  <text x="545" y="223" text-anchor="middle" font-size="9" fill="#333333">Ambil Foto Gate-In (Watermark Canvas) &amp; Voice TTS</text>
  <text x="545" y="238" text-anchor="middle" font-size="8.5" font-weight="600" fill="#0077d8">Generate Nomor Antrean harian reset otomatis (001...)</text>

  <!-- Arrow down to Decision -->
  <path d="M 545 251 L 545 277" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- Decision: Jadwal Sesuai? -->
  <polygon points="545,280 610,314 545,348 480,314" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="545" y="318" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">Jadwal Sesuai?</text>

  <!-- Branch Tolak (Down) -->
  <text x="555" y="366" font-size="10" font-weight="700" fill="#c62828">Tolak</text>
  <path d="M 545 348 L 545 380" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow-red)" />

  <!-- Tolak mobil Supplier -->
  <rect x="420" y="380" width="250" height="90" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="545" y="401" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">Tolak mobil Supplier yang datang</text>
  <text x="545" y="419" text-anchor="middle" font-size="9" fill="#333333">Input data penolakan dengan update status Reject</text>
  <text x="545" y="433" text-anchor="middle" font-size="8.5" fill="#444444">Jika jadwal tidak terdaftar, kolom supplier diisi:</text>
  <text x="545" y="446" text-anchor="middle" font-size="9" font-weight="700" fill="#c62828">"Diluar jadwal pada sistem"</text>
  <text x="545" y="460" text-anchor="middle" font-size="8" fill="#666666">(Tersimpan di DB 1 &amp; DB 4 sebagai histori tolak)</text>

  <!-- Connector dari Tolak mobil ke BD -->
  <path d="M 670 425 L 1315 425" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />
  <text x="735" y="418" font-size="8.5" font-weight="600" fill="#222222">Eskalasi armada ditolak ke sistem monitoring BD ➔</text>

  <!-- Alur Tolak mobil langsung ke Gate-Out -->
  <path d="M 480 470 L 480 710" fill="none" stroke="#000000" stroke-width="1.3" stroke-dasharray="4,3" marker-end="url(#arrow)" />
  <text x="485" y="590" font-size="8.5" fill="#555555" transform="rotate(-90 485 590)">Armada ditolak langsung Gate-Out</text>

  <!-- Security: Gate-Out Armada (Fitur Inti IMS) -->
  <rect x="420" y="710" width="250" height="98" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.5" />
  <text x="545" y="732" text-anchor="middle" font-size="12" font-weight="700" fill="#000000">Proses Gate-Out Armada</text>
  <text x="545" y="750" text-anchor="middle" font-size="9" fill="#333333">Security periksa fisik armada kosong / ditolak</text>
  <text x="545" y="763" text-anchor="middle" font-size="9" fill="#333333">Ambil Foto Gate-Out (Watermark Canvas resmi)</text>
  <text x="545" y="777" text-anchor="middle" font-size="9" font-weight="700" fill="#0077d8">Status berubah menjadi: "Keluar"</text>
  <text x="545" y="792" text-anchor="middle" font-size="8.5" font-weight="700" fill="#111111">Kalkulasi SLA Turnaround Armada (Max 16 Jam)</text>
  <text x="545" y="804" text-anchor="middle" font-size="8" fill="#555555">Waktu masuk s/d keluar tersimpan di DB 1 &amp; DB 4</text>

  <!-- Flow ke Selesai Security -->
  <path d="M 545 808 L 545 848" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />
  <rect x="505" y="848" width="80" height="34" rx="17" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="545" y="870" text-anchor="middle" font-size="12" font-weight="600" fill="#000000">Selesai</text>

  <!-- ========================================================== -->
  <!-- LANE 3: INBOUND (QC & ADMIN)                               -->
  <!-- ========================================================== -->
  <!-- Branch Ya (Security -> Inbound Unloading) -->
  <text x="620" y="306" font-size="10.5" font-weight="700" fill="#1b5e20">Ya</text>
  <path d="M 610 314 L 685 314 L 685 203 L 760 203" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow-green)" />

  <!-- Subroutine: Proses Unloading & QC Fisik -->
  <rect x="765" y="156" width="480" height="102" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <line x1="779" y1="156" x2="779" y2="258" stroke="#000000" stroke-width="1.3" />
  <line x1="1231" y1="156" x2="1231" y2="258" stroke="#000000" stroke-width="1.3" />
  <text x="1005" y="177" text-anchor="middle" font-size="12.5" font-weight="700" fill="#000000">Proses Unloading &amp; QC Fisik</text>
  <text x="1005" y="195" text-anchor="middle" font-size="9" fill="#333333">• Status antrean awal: "Menunggu Bongkar" (Evaluasi SLA Antrean Max 2 Jam)</text>
  <text x="1005" y="209" text-anchor="middle" font-size="9" fill="#333333">• QC ambil Foto 1 (Mulai Bongkar) ➔ Status berubah "Sedang Dibongkar"</text>
  <text x="1005" y="223" text-anchor="middle" font-size="9" fill="#333333">• QC ambil Foto 2 (Selesai Bongkar) &amp; Foto 3 (Total Palet / Susunan Barang)</text>
  <text x="1005" y="238" text-anchor="middle" font-size="9" font-weight="600" fill="#0077d8">Input Nama Brand &amp; Qty Palet ➔ Status "Finish Unloading QC"</text>
  <text x="1005" y="251" text-anchor="middle" font-size="8.5" fill="#555555">(Penilaian SLA Bongkar Max 4 Jam • Tercatat di DB 3 &amp; DB 5)</text>

  <!-- Arrow down to Decision Kendala -->
  <path d="M 1005 258 L 1005 285" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- Decision: Ada Kendala? -->
  <polygon points="1005,288 1085,324 1005,360 925,324" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="1005" y="321" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">Ada Kendala?</text>
  <text x="1005" y="334" text-anchor="middle" font-size="8" fill="#555555">(Damage/NED/Beda Kemasan/Selisih)</text>

  <!-- Branch Ada Kendala (Right of Diamond) -->
  <text x="1092" y="316" font-size="9.5" font-weight="700" fill="#c62828">Ada Kendala</text>
  <path d="M 1085 324 L 1118 324" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow-red)" />

  <!-- Box Input Kasus FU Seller -->
  <rect x="1120" y="298" width="145" height="70" rx="5" fill="#ffffff" stroke="#000000" stroke-width="1.3" />
  <text x="1192" y="318" text-anchor="middle" font-size="10.5" font-weight="700" fill="#000000">Input Kasus FU Seller</text>
  <text x="1192" y="332" text-anchor="middle" font-size="8.5" fill="#333333">Multi-FU: Damage, NED,</text>
  <text x="1192" y="344" text-anchor="middle" font-size="8.5" fill="#333333">Kemasan beda, Selisih</text>
  <text x="1192" y="358" text-anchor="middle" font-size="8.5" font-weight="600" fill="#c62828">(Status: Waiting Feedback)</text>

  <!-- Arrow dari Input FU ke BD -->
  <path d="M 1265 333 L 1315 333" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- Arrow Return dari BD ke Done Feedback FU -->
  <path d="M 1315 358 L 1285 358 L 1285 418 L 1267 418" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- Box Done Feedback FU -->
  <rect x="1120" y="388" width="145" height="60" rx="5" fill="#ffffff" stroke="#000000" stroke-width="1.3" />
  <text x="1192" y="407" text-anchor="middle" font-size="10.5" font-weight="700" fill="#000000">Done Feedback FU</text>
  <text x="1192" y="422" text-anchor="middle" font-size="8.5" fill="#333333">Selesaikan feedback per kasus</text>
  <text x="1192" y="434" text-anchor="middle" font-size="8.5" fill="#333333">atau tutup seluruh FU (DB 3)</text>

  <!-- Arrow down dari Done FU ke Penerbitan BA Inbound -->
  <path d="M 1192 448 L 1192 472 L 1050 472 L 1050 492" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- Subroutine: Penerbitan Berita Acara (BA) Inbound -->
  <rect x="765" y="492" width="480" height="74" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <line x1="779" y1="492" x2="779" y2="566" stroke="#000000" stroke-width="1.3" />
  <line x1="1231" y1="492" x2="1231" y2="566" stroke="#000000" stroke-width="1.3" />
  <text x="1005" y="513" text-anchor="middle" font-size="12" font-weight="700" fill="#000000">Penerbitan Berita Acara (BA) Inbound</text>
  <text x="1005" y="530" text-anchor="middle" font-size="9" fill="#333333">Input Berita Acara fisik/SKU selisih quantity (kurang/lebih) &amp; barang rusak (DB 6)</text>
  <text x="1005" y="543" text-anchor="middle" font-size="9" fill="#333333">Lampirkan foto pendukung per SKU dan tanda tangan digital resmi</text>
  <text x="1005" y="557" text-anchor="middle" font-size="8.5" fill="#555555">Export Dokumen BA formal PDF dengan filter default 'Today &amp; Active'</text>

  <!-- Branch Fisik Sesuai (Tanpa Kendala) Bypass BA -->
  <text x="898" y="320" font-size="9.5" font-weight="700" fill="#1b5e20">Fisik Sesuai</text>
  <text x="895" y="332" font-size="8" fill="#555555">(Tanpa Kendala)</text>
  <!-- Route around BA directly to Admin Inbound -->
  <path d="M 925 324 L 880 324 L 880 575 L 945 575 L 945 595" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow-green)" />

  <!-- Arrow down dari BA ke Admin Inbound -->
  <path d="M 1005 566 L 1005 595" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- Subroutine: Admin Inbound Upload SJ/PO/DO -->
  <rect x="765" y="596" width="480" height="92" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <line x1="779" y1="596" x2="779" y2="688" stroke="#000000" stroke-width="1.3" />
  <line x1="1231" y1="596" x2="1231" y2="688" stroke="#000000" stroke-width="1.3" />
  <text x="1005" y="618" text-anchor="middle" font-size="12" font-weight="700" fill="#000000">Admin Inbound: Upload SJ / PO / DO &amp; Rekonsiliasi Qty</text>
  <text x="1005" y="636" text-anchor="middle" font-size="9" fill="#333333">• Admin validasi dokumen fisik dan upload Foto 4 (SJ / PO / DO)</text>
  <text x="1005" y="649" text-anchor="middle" font-size="9" fill="#333333">• Input Total Pcs &amp; Total Koli dokumen pada sistem</text>
  <text x="1005" y="664" text-anchor="middle" font-size="9.5" font-weight="700" fill="#0077d8">Status berubah menjadi: "Selesai Lengkap (QC + SJ/PO/DO)"</text>
  <text x="1005" y="678" text-anchor="middle" font-size="8.5" fill="#555555">(Tercatat waktuUploadSj &amp; adminSjOfficer di DB 3 &amp; DB 5)</text>

  <!-- 2 Outcomes dari Admin Inbound: -->
  <!-- 1. Armada Fisik Kosong -> Security Gate Out -->
  <path d="M 765 642 L 705 642 L 705 745 L 672 745" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow-blue)" />
  <text x="688" y="634" font-size="8.5" font-weight="700" fill="#0077d8">Armada Kosong Siap Checkout ➔</text>

  <!-- 2. Barang Fisik -> Proses Putaway Gudang -->
  <path d="M 1005 688 L 1005 726" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />

  <!-- Subroutine: Proses Putaway Gudang -->
  <rect x="865" y="728" width="280" height="66" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <line x1="879" y1="728" x2="879" y2="794" stroke="#000000" stroke-width="1.3" />
  <line x1="1131" y1="728" x2="1131" y2="794" stroke="#000000" stroke-width="1.3" />
  <text x="1005" y="749" text-anchor="middle" font-size="12" font-weight="700" fill="#000000">Proses Putaway Gudang</text>
  <text x="1005" y="766" text-anchor="middle" font-size="9" fill="#333333">Pemindahan &amp; penataan palet barang dari staging inbound</text>
  <text x="1005" y="779" text-anchor="middle" font-size="9" fill="#333333">ke rak / bin lokasi penyimpanan aktif (WMS)</text>

  <!-- Flow ke Selesai Receiving Inbound -->
  <path d="M 1005 794 L 1005 848" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />
  <rect x="930" y="848" width="150" height="34" rx="17" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="1005" y="870" text-anchor="middle" font-size="12" font-weight="600" fill="#000000">Selesai Receiving</text>

  <!-- ========================================================== -->
  <!-- LANE 4: BD (BUSINESS DEVELOPMENT)                          -->
  <!-- ========================================================== -->
  <!-- BD: Koordinasi Kasus FU Kendala Barang -->
  <rect x="1318" y="298" width="254" height="70" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="1445" y="320" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">Terima Info Kendala (FU Seller)</text>
  <text x="1445" y="335" text-anchor="middle" font-size="11" font-weight="700" fill="#000000">&amp; Koordinasi Bersama Seller</text>
  <text x="1445" y="352" text-anchor="middle" font-size="8.5" fill="#333333">Dapatkan instruksi terima/retur dari Seller</text>

  <!-- BD: Terima Info Mobil Ditolak -->
  <rect x="1318" y="396" width="254" height="66" rx="6" fill="#ffffff" stroke="#000000" stroke-width="1.4" />
  <text x="1445" y="418" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">Terima Info Armada Ditolak</text>
  <text x="1445" y="432" text-anchor="middle" font-size="11.5" font-weight="700" fill="#000000">&amp; Teruskan ke Seller</text>
  <text x="1445" y="448" text-anchor="middle" font-size="8.5" fill="#333333">Monitor armada status "Diluar jadwal pada sistem"</text>

  <!-- Connector dari BD ke Seller (Terima Informasi dari BD Oxygen) -->
  <path d="M 1318 436 L 730 436 L 730 473 L 347 473" fill="none" stroke="#000000" stroke-width="1.3" marker-end="url(#arrow)" />
  <text x="1000" y="430" text-anchor="middle" font-size="8.5" font-weight="600" fill="#222222">Kirim informasi penolakan &amp; arahan jadwal ulang ke Seller ➔</text>
</svg>
`;

// 2. High-Quality HTML Document with CSS Page Breaks
const htmlDocument = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Dokumen Perbandingan & Alur Proses Inbound Management System (IMS)</title>
  <style>
    @page {
      size: A3 landscape;
      margin: 8mm 10mm;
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
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    
    /* Styling Halaman 2: Matriks Perbandingan */
    .report-page {
      padding: 16px 24px;
      font-size: 11px;
      line-height: 1.45;
    }
    .header-box {
      border-bottom: 2px solid #0077d8;
      padding-bottom: 10px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .header-title {
      font-size: 20px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.5px;
    }
    .header-subtitle {
      font-size: 12px;
      color: #0077d8;
      font-weight: 600;
      margin-top: 3px;
    }
    .meta-tag {
      text-align: right;
      font-size: 10.5px;
      color: #64748b;
      line-height: 1.4;
    }
    
    table.comp-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 4px;
      font-size: 10.5px;
    }
    table.comp-table th {
      background: #f1f5f9;
      color: #0f172a;
      font-weight: 700;
      padding: 7px 9px;
      border: 1px solid #cbd5e1;
      text-align: left;
    }
    table.comp-table td {
      padding: 7px 9px;
      border: 1px solid #e2e8f0;
      vertical-align: top;
    }
    table.comp-table tr:nth-child(even) {
      background: #f8fafc;
    }
    .badge {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 9px;
      font-weight: 700;
      margin-bottom: 3px;
    }
    .badge-red { background: #fee2e2; color: #b91c1c; }
    .badge-green { background: #dcfce7; color: #15803d; }
    .badge-blue { background: #e0f2fe; color: #0369a1; }
    
    .sla-banner {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-left: 4px solid #16a34a;
      border-radius: 4px;
      padding: 10px 14px;
      margin-top: 12px;
      display: flex;
      justify-content: space-around;
      align-items: center;
    }
    .sla-item {
      text-align: center;
    }
    .sla-val {
      font-size: 15px;
      font-weight: 800;
      color: #15803d;
    }
    .sla-lbl {
      font-size: 9.5px;
      color: #475569;
      font-weight: 600;
    }
  </style>
</head>
<body>

  <!-- ======================================================== -->
  <!-- HALAMAN 1: FLOWCHART RESMI LENGKAP (STYLE IDENTIK USER)  -->
  <!-- ======================================================== -->
  <div class="page-sheet page-break">
    <div class="diagram-container">
      ${svgFlowchart}
    </div>
  </div>

  <!-- ======================================================== -->
  <!-- HALAMAN 2: MATRIKS PERBANDINGAN DAN ANALISIS FITUR       -->
  <!-- ======================================================== -->
  <div class="page-sheet report-page">
    <div class="header-box">
      <div>
        <div class="header-title">Analisis Perbandingan: Flowchart Awal vs Flowchart Rekomendasi IMS</div>
        <div class="header-subtitle">Oxygen Commerce Warehouse Bekasi • Inbound Management System (IMS v1.5.4)</div>
      </div>
      <div class="meta-tag">
        Dokumen QA &amp; SOP Operasional Gudang<br>
        Standard Operating Procedure (SOP) Inbound End-to-End
      </div>
    </div>

    <!-- Tabel Matriks Perbandingan Komprehensif -->
    <table class="comp-table">
      <thead>
        <tr>
          <th style="width: 14%;">Fase / Titik Alur</th>
          <th style="width: 32%;">Flowchart Awal (Versi Pengguna)</th>
          <th style="width: 38%;">Flowchart Rekomendasi (Sesuai Aplikasi IMS)</th>
          <th style="width: 16%;">Alasan &amp; Dampak Sistem</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>1. Penjadwalan (Seller)</strong></td>
          <td>Mencatat No. ASN, Tanggal, No. PO, Supplier, Brand, Qty, &amp; Catatan Tambahan.</td>
          <td>
            <span class="badge badge-blue">SAMA + ATURAN CUTOFF</span>
            <br>Mendukung Multi-PO &amp; Multi-ASN (DB 9) dengan validasi otomatis:
            <strong>Cutoff Jam 20.00 WIB</strong> (H+1 / H+2), larangan Same-Day &amp; lampau, serta skip otomatis Hari Minggu &amp; Libur Nasional.
          </td>
          <td>Mencegah vendor booking mendadak yang merusak kapasitas bongkar gudang harian.</td>
        </tr>
        <tr>
          <td><strong>2. Pos Security (Gate-In)</strong></td>
          <td>Validasi jadwal, tukar ID, foto fisik truk, dan deteksi jadwal sesuai/tidak.</td>
          <td>
            <span class="badge badge-green">LENGKAP DENGAN AUTOMATION</span>
            <br>Menghasilkan <strong>Nomor Antrean Harian</strong> otomatis (reset ke 001 tiap hari via DB 1), Watermark Canvas pada foto truk (DB 4), dan <strong>Audio Alert TTS</strong> armada masuk.
          </td>
          <td>Integritas data antrean dan penanda jam kedatangan valid (WIB) pada foto bukti gerbang.</td>
        </tr>
        <tr>
          <td><strong>3. Armada Ditolak (Reject)</strong></td>
          <td>Tolak mobil &amp; update status Reject / "Diluar jadwal pada sistem" ➔ Info ke BD ➔ Seller ➔ Selesai.</td>
          <td>
            <span class="badge badge-blue">ALUR IDENTIK DIPERKUAT</span>
            <br>Pencatatan status Reject / "Diluar jadwal pada sistem" di DB 1 &amp; DB 4. Informasi diteruskan ke BD untuk klarifikasi Seller, dan armada ditolak <strong>melalui Gate-Out</strong> agar tercatat resmi keluar.
          </td>
          <td>Menjamin tidak ada armada 'gantung' di kawasan gudang tanpa log keluar fisik.</td>
        </tr>
        <tr>
          <td><strong>4. Unloading &amp; QC Fisik</strong></td>
          <td>Proses Unloading (Menunggu Bongkar, Sedang dibongkar, Finish Unloading, Pending SJ/PO/DO) ➔ QC &amp; Receive.</td>
          <td>
            <span class="badge badge-green">3-STEP FOTO &amp; SLA VALIDATION</span>
            <br>Pemisahan peran QC Inbound:
            <br>• <strong>Foto 1 (Mulai Bongkar)</strong>: Status 'Sedang Dibongkar' (Evaluasi SLA Antrean ≤ 2 Jam).
            <br>• <strong>Foto 2 &amp; 3 (Selesai &amp; Palet)</strong>: Status 'Finish Unloading QC' (Evaluasi SLA Bongkar ≤ 4 Jam) di DB 3 &amp; DB 5.
          </td>
          <td>Kepatuhan penilaian KPI tim inbound terhadap SLA 2 Jam antrean &amp; 4 Jam bongkar.</td>
        </tr>
        <tr>
          <td><strong>5. Kendala Barang (FU Seller)</strong></td>
          <td><span class="badge badge-red">BELUM ADA</span><br>Alur langsung turun ke proses QC &amp; Receive tanpa opsi jika fisik barang rusak/bermasalah.</td>
          <td>
            <span class="badge badge-green">FITUR UTAMA BARU (MULTI-FU)</span>
            <br>Percabangan <strong>Ada Kendala?</strong>:
            <br>• QC input kasus FU: <em>Barang Damage, NED (&le;18 Bln), Beda Kemasan, Selisih</em>.
            <br>• Multi-FU mandiri: status <em>Waiting Feedback</em> ➔ koordinasi BD/Seller ➔ <em>Done Feedback FU</em>.
          </td>
          <td>Mencegah barang cacat/rusak langsung masuk inventory tanpa persetujuan resmi seller.</td>
        </tr>
        <tr>
          <td><strong>6. Berita Acara (BA) Inbound</strong></td>
          <td><span class="badge badge-red">BELUM ADA</span><br>Tidak tercantum penerbitan dokumen Berita Acara untuk barang selisih/rusak.</td>
          <td>
            <span class="badge badge-green">FITUR RESMI SISTEM (DB 6)</span>
            <br>Pembuatan dokumen Berita Acara (BA) Inbound resmi per SKU:
            <br>• Rekapitulasi selisih quantity (kurang/lebih) &amp; barang rusak.
            <br>• Foto bukti per SKU, tanda tangan digital, &amp; ekspor laporan PDF formal.
          </td>
          <td>Dasar hukum klaim pergudangan dan penyesuaian penagihan / inventory holding.</td>
        </tr>
        <tr>
          <td><strong>7. Serah Terima SJ/PO/DO</strong></td>
          <td>Disebutkan dalam status ringkas "Pending SJ/PO/DO" pada proses unloading.</td>
          <td>
            <span class="badge badge-green">PEMISAHAN PERAN ADMIN</span>
            <br>Khusus Role <strong>Admin Inbound</strong>:
            <br>• Upload <strong>Foto 4 (Surat Jalan/PO/DO)</strong> dan input Total Pcs serta Koli dokumen.
            <br>• Mengubah status menjadi <strong>"Selesai Lengkap (QC + SJ/PO/DO)"</strong>.
          </td>
          <td>Pemisahan tugas (Segregation of Duties) antara petugas fisik (QC) dan administrasi (Admin).</td>
        </tr>
        <tr>
          <td><strong>8. Gate-Out Armada</strong></td>
          <td><span class="badge badge-red">BELUM ADA</span><br>Diagram berakhir di "Proses Putaway ➔ Selesai" tanpa kepulangan truk fisik.</td>
          <td>
            <span class="badge badge-green">FITUR KRUSIAL SISTEM IMS</span>
            <br>Armada fisik kembali ke Pos Security untuk <strong>Gate-Out</strong>:
            <br>• Foto truk keluar dengan watermark <em>GATE-KELUAR</em> (DB 4).
            <br>• Status 'Keluar' &amp; kalkulasi <strong>SLA Turnaround Armada (Max 16 Jam)</strong>.
          </td>
          <td>Menghitung total durasi truk di area gudang (Turnaround Time KPI logistik).</td>
        </tr>
      </tbody>
    </table>

    <!-- Grid Ringkasan SLA Baku Sistem -->
    <div class="sla-banner">
      <div class="sla-item">
        <div class="sla-val">&le; 2 Jam</div>
        <div class="sla-lbl">SLA Antrean Gerbang (Masuk ➔ Mulai Bongkar)</div>
      </div>
      <div style="height: 30px; width: 1px; background: #cbd5e1;"></div>
      <div class="sla-item">
        <div class="sla-val">&le; 4 Jam</div>
        <div class="sla-lbl">SLA Proses Bongkar QC (Mulai ➔ Selesai Bongkar)</div>
      </div>
      <div style="height: 30px; width: 1px; background: #cbd5e1;"></div>
      <div class="sla-item">
        <div class="sla-val">&le; 16 Jam</div>
        <div class="sla-lbl">SLA Turnaround Armada (Gate-In ➔ Gate-Out)</div>
      </div>
      <div style="height: 30px; width: 1px; background: #cbd5e1;"></div>
      <div class="sla-item">
        <div class="sla-val">20.00 WIB</div>
        <div class="sla-lbl">Batas Cutoff Jadwal Harian (Next Day H+1 / H+2)</div>
      </div>
    </div>

    <!-- Catatan Implementasi Teknis Multi-DB -->
    <div style="margin-top: 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 14px;">
      <span style="font-weight: 700; color: #0f172a;">Catatan Integrasi Multi-Database Firebase RTDB:</span>
      <span style="color: #475569; margin-left: 6px;">
        Alur di atas secara otomatis terintegrasi dengan <strong>DB 1</strong> (Teks Antrean &amp; Gate-In/Out), <strong>DB 3</strong> (Unloading, Palet &amp; Multi-FU), <strong>DB 4</strong> (Storage Foto Gerbang), <strong>DB 5</strong> (Storage Foto Bongkar &amp; SJ), <strong>DB 6</strong> (Berita Acara SKU), dan <strong>DB 9</strong> (Schedule Inbound). Seluruh status terkoordinasi secara realtime tanpa reload halaman melalui EventSource SSE <code>meta.json</code>.
      </span>
    </div>
  </div>

</body>
</html>
`;

// 3. Compile and Run PDF Generation
const outputHtmlPath = path.resolve('scripts/flowchart_document.html');
const outputPdfPath = path.resolve('Flowchart_Inbound_Management_System_Oxygen.pdf');

fs.writeFileSync(outputHtmlPath, htmlDocument, 'utf8');

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const cmd = `"${edgePath}" --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf="${outputPdfPath}" "${outputHtmlPath}"`;

console.log('Generating PDF via Microsoft Edge Headless...');
try {
  execSync(cmd, { stdio: 'inherit' });
  if (fs.existsSync(outputPdfPath)) {
    const stats = fs.statSync(outputPdfPath);
    console.log('SUCCESS! PDF generated successfully:');
    console.log('Path:', outputPdfPath);
    console.log('Size:', (stats.size / 1024).toFixed(1), 'KB');
  } else {
    console.error('Failed to generate PDF: File does not exist.');
  }
} catch (err) {
  console.error('Error generating PDF:', err.message);
}
