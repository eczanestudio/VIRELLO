# VIRELLO — Smart Stay Management System

**Manage Smarter. Host Better.**

VIRELLO ialah sistem pengurusan hartanah penginapan dan tempahan dalam talian. Projek ini dibina dengan HTML5, CSS3 dan Vanilla JavaScript. Penerimaan awal ialah **Homestay Raisya**.

## Status semasa: Phase 1 — Frontend (MOD DEMO)

| Komponen | Fail | Status |
|---|---|---|
| Customer Website (tempahan tetamu) | `index.html` | Siap (demo) |
| Admin Dashboard (VIRELLO Control) | `admin.html` | Siap (demo) |
| Enjin harga & ketersediaan | `js/pricing.js`, `js/booking-engine.js` | Salinan UI sahaja |
| Lapisan data | `js/store.js` | LocalStorage (demo) |

Belum dibina: Firebase (Auth, Firestore, Cloud Functions, Security Rules), gateway pembayaran, Fonnte, Cloudinary, eksport laporan, dan deployment. Lihat bahagian **Roadmap**.

## Jalankan secara tempatan

Tiada pemasangan diperlukan. Buka terus fail berikut dalam pelayar moden:

- `index.html` — laman tetamu
- `admin.html` — dashboard pentadbir

Akaun demo pentadbir: `admin@virello.demo` / `demo1234`. Kelayakan ini hanya untuk ujian.

Nota: fon Google (Playfair Display, Poppins) dimuatkan melalui CDN. Tanpa sambungan internet, fon sistem akan digunakan.

## Struktur fail

```
index.html            Laman tetamu (Customer Website)
admin.html            Dashboard pentadbir (Virello Control)
css/
  base.css            Token reka bentuk, komponen kongsi
  customer.css        Gaya laman tetamu
  admin.css           Gaya dashboard
js/
  config.js           Konfigurasi & tetapan lalai (null = belum diisi)
  utils.js            Tarikh (Asia/Kuala_Lumpur), wang (sen), pengesahan input
  ui.js               Ikon SVG, toast, modal
  store.js            Lapisan data DEMO (LocalStorage), API seakan Firestore
  pricing.js          Enjin harga (keutamaan: Tarikh Khas > Cuti Umum > Cuti Sekolah > Hujung Minggu > Hari Biasa)
  booking-engine.js   Ketersediaan malam, tahanan 10 minit, bukti bayaran, status
  customer.js         Logik laman tetamu
  admin.js            Logik dashboard (14 modul)
```

Fail backend (`functions/`, `firebase.json`, `firestore.rules`, `firestore.indexes.json`) akan ditambah pada Phase 2.

## Peraturan asas

- **Nilai `null` = belum diisi.** Maklumat seperti alamat, kapasiti, kadar, dasar pembatalan dan kaedah bayaran tidak diandaikan.
- **Mod DEMO sahaja** menggunakan nilai contoh (`demoFallback` dalam `config.js`). Nilai ini dipaparkan dengan label DEMO dan mesti dibuang sebelum production.
- **Wang disimpan dalam sen** (integer). Contoh: RM430.00 = `43000`.
- **Malam penginapan** ialah `[check-in, check-out)`. Tarikh check-out tidak diduduki.
- **Muat naik bukti pembayaran tidak mengesahkan pembayaran.** Status kekal "Menunggu semakan" sehingga admin menyemak secara manual.
- **Tiada kebergantungan frontend tambahan.** Ikon ialah SVG sebaris bergaya Lucide.

## Had keselamatan (mod DEMO)

Kod frontend tidak boleh dipercayai untuk keselamatan atau ketersediaan sebenar:

- Log masuk admin ialah simulasi. Kelayakan demo ada dalam kod.
- Semakan ketersediaan dan harga dilakukan dalam pelayar sahaja. Dalam production, semua ini mesti dijalankan di Cloud Functions menggunakan transaksi Firestore (Phase 3).
- LocalStorage tidak selari antara tab dan tidak selamat.
- Fail bukti pembayaran hanya disimpan sebagai metadata (nama dan saiz).

## Roadmap

1. **Phase 1 — Frontend** (siap, demo)
2. **Phase 2 — Firebase**: Authentication (email/kata laluan), Firestore, peranan admin/staf, Security Rules, tetapan
3. **Phase 3 — Enjin tempahan**: ketersediaan sebenar, tahanan 10 minit di server, pengiraan harga, transaksi atomik, pencegahan double-booking
4. **Phase 4 — Pembayaran**: DuitNow QR (semakan manual), adapter gateway (selepas penyedia dipilih), webhook, deposit, invois, resit, refund manual
5. **Phase 5 — Automasi & media**: Fonnte WhatsApp (melalui Cloud Functions), templat, log penghantaran, Cloudinary untuk gambar
6. **Phase 6 — Operasi & produksi**: housekeeping lanjutan, penyelenggaraan, ulasan berpautan token, perbelanjaan, laporan dan eksport, sandaran, audit keselamatan, deployment Firebase Hosting

## Lesen & maklumat

Projek dalaman. Kandungan dasar (privasi, terma, pembatalan) belum disahkan dan mesti disemak mengikut PDPA 2010 sebelum production.
