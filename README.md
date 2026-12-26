# BI TIK Dunia

Dashboard Business Intelligence (PWA) tentang Teknologi Informasi dan Komunikasi antarnegara.

**Aplikasi live:** https://USERNAME.github.io/bi-tik/

## Fitur
- 6 indikator TIK, data tahunan sejak 2000
- KPI, peringkat negara, tren, dan perbandingan dua negara
- Insight otomatis, pencarian, unduh CSV
- Bisa di-install di HP dan desktop; data yang sudah dibuka tersimpan untuk mode offline

## Sumber data
[World Bank Open Data](https://data.worldbank.org), World Development Indicators, lisensi CC BY 4.0.
Data diambil langsung dari World Bank Indicators API saat aplikasi dibuka.

| Indikator | Kode |
|---|---|
| Pengguna internet (% penduduk) | IT.NET.USER.ZS |
| Broadband tetap (per 100 orang) | IT.NET.BBND.P2 |
| Langganan seluler (per 100 orang) | IT.CEL.SETS.P2 |
| Server internet aman (per 1 juta orang) | IT.NET.SECR.P6 |
| Ekspor jasa TIK (% ekspor jasa) | BX.GSR.CCIS.ZS |
| Ekspor barang TIK (% ekspor barang) | TX.VAL.ICTG.ZS.UN |

## Alur BI
1. Extract: data diambil dari API
2. Transform: agregat wilayah dan nilai kosong dibuang, data dikelompokkan per negara dan tahun
3. Visualize: KPI, grafik, tabel, dan insight

## Teknologi
HTML, CSS, JavaScript (tanpa library), Service Worker, GitHub Pages.

## Menjalankan di lokal
    python -m http.server 8000
Buka http://localhost:8000
