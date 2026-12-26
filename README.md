# BI TIK Dunia Dashboard

Dashboard Business Intelligence (PWA) tentang perkembangan Teknologi Informasi dan Komunikasi (TIK) antarnegara, dengan fokus pada posisi Indonesia di dunia dan di ASEAN.

**Aplikasi live:** https://egilauren.github.io/bi-tik/

## Menu
| Tab | Isi |
|---|---|
| Ringkasan | Banner, KPI Indonesia per kategori, tabel Profil TIK Indonesia (peringkat dunia dan ASEAN), tren Indonesia vs dunia, perbandingan ASEAN |
| Eksplorasi | Pilih indikator, negara, pembanding, dan tahun; KPI, tren, 10 teratas, insight otomatis |
| Peta Dunia | Peta berwarna per negara (5 kelas kuantil), klik negara untuk detail |
| ASEAN | Peringkat dan tren negara ASEAN |
| Kelompok Pendapatan | Indonesia vs agregat World Bank: dunia, pendapatan tinggi, menengah atas, menengah bawah, rendah |
| Korelasi | Grafik sebar dua indikator, koefisien Pearson (r), R², garis tren, interpretasi |
| Proyeksi | Proyeksi 3 tahun dengan regresi linear dari 10 data terakhir |
| Peringkat & Data | Tabel seluruh negara (peringkat bersama untuk nilai sama), pencarian, unduh CSV |
| Sumber & Uji Akses | Hasil uji akses API secara langsung, metadata indikator, unduh dataset |
| Tentang | Alur BI, metode analisis, catatan data, teknologi, lisensi |

Setiap grafik punya tombol **Tabel** untuk melihat angka di baliknya. Tersedia tema terang/gelap, status online/offline, dan bisa di-install di HP maupun desktop.

## Sumber data
[World Bank Open Data](https://data.worldbank.org), World Development Indicators, lisensi CC BY 4.0. Data diambil langsung dari World Bank Indicators API saat aplikasi dibuka.

Batas negara pada peta (`world.json`) dibuat dari Natural Earth (domain publik) melalui paket world-atlas, dengan proyeksi Natural Earth.

| Kategori | Indikator | Kode |
|---|---|---|
| Akses & Infrastruktur | Pengguna internet (% penduduk) | IT.NET.USER.ZS |
| Akses & Infrastruktur | Langganan broadband tetap (per 100 orang) | IT.NET.BBND.P2 |
| Akses & Infrastruktur | Langganan seluler (per 100 orang) | IT.CEL.SETS.P2 |
| Akses & Infrastruktur | Langganan telepon tetap (per 100 orang) | IT.MLT.MAIN.P2 |
| Akses & Infrastruktur | Server internet aman (per 1 juta orang) | IT.NET.SECR.P6 |
| Akses & Infrastruktur | Akses listrik (% penduduk) | EG.ELC.ACCS.ZS |
| Ekonomi Digital | Ekspor jasa TIK (% ekspor jasa) | BX.GSR.CCIS.ZS |
| Ekonomi Digital | Ekspor jasa TIK (US$) | BX.GSR.CCIS.CD |
| Ekonomi Digital | Ekspor barang TIK (% ekspor barang) | TX.VAL.ICTG.ZS.UN |
| Ekonomi Digital | Impor barang TIK (% impor barang) | TM.VAL.ICTG.ZS.UN |
| Ekonomi Digital | Ekspor teknologi tinggi (% ekspor manufaktur) | TX.VAL.TECH.MF.ZS |
| Ekonomi Digital | Ekspor teknologi tinggi (US$) | TX.VAL.TECH.CD |
| Inovasi & Riset | Belanja riset dan pengembangan (% PDB) | GB.XPD.RSDV.GD.ZS |
| Inovasi & Riset | Artikel jurnal ilmiah dan teknis | IP.JRN.ARTC.SC |
| Inovasi & Riset | Permohonan paten oleh penduduk | IP.PAT.RESD |

## Alur BI
1. **Extract**: data diambil dari World Bank Indicators API
2. **Transform**: agregat wilayah dan nilai kosong dibuang, data dikelompokkan per indikator, negara, dan tahun
3. **Load**: data disimpan di memori browser dan cache Service Worker
4. **Visualize**: KPI, grafik, peta, tabel, dan insight otomatis
5. **Analyze**: korelasi Pearson dan proyeksi regresi linear

## Teknologi
HTML, CSS, JavaScript tanpa library, Service Worker, GitHub Pages.

## Menjalankan di lokal
    python -m http.server 8000
Buka http://localhost:8000
