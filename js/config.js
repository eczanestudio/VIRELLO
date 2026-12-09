/*
 * VIRELLO — konfigurasi utama
 * ---------------------------------------------------------------
 * Phase 1 (frontend): mod DEMO. Semua data disimpan dalam LocalStorage pelayar.
 *
 * Konvensyen penting:
 *  - Nilai `null` bermaksud MAKLUMAT BELUM DIISI oleh pemilik (placeholder).
 *  - Dalam mod DEMO sahaja, `demoFallback` digunakan supaya borang dan kalendar
 *    boleh diuji. Nilai ini DIPAPARKAN dengan label "DEMO" dan MESTI diganti
 *    atau dibuang sebelum mod PRODUCTION.
 *  - Jangan letak kunci API, token atau rahsia dalam fail ini. Kunci sebenar
 *    hanya disimpan di Cloud Functions (Phase 2+).
 */
window.VIRELLO = window.VIRELLO || {};

(function (V) {
  'use strict';

  V.config = {
    brand: { name: 'VIRELLO', tagline: 'Manage Smarter. Host Better.' },

    // 'DEMO' | 'PRODUCTION'. Tukar kepada PRODUCTION hanya selepas Phase 2–6 siap.
    mode: 'DEMO',

    currency: 'MYR',
    timezone: 'Asia/Kuala_Lumpur',
    storageKey: 'virello.demo.v1',
    sessionKey: 'virello.demo.session',
    pendingKey: 'virello.demo.pendingBooking',

    // Tempoh tahanan tempahan (saat). Spesifikasi: 600 saat (10 minit).
    holdSeconds: 600,

    // Kelayakan admin DEMO sahaja. Akan digantikan oleh Firebase Authentication (Phase 2).
    demoAdmin: { email: 'admin@virello.demo', password: 'demo1234' },

    // Nilai contoh untuk mod DEMO sahaja (bukan maklumat sebenar).
    demoFallback: {
      maxGuests: 6,
      baseGuests: 2,
      rates: { weekday: 18000, weekend: 25000, holiday: 30000, school: 22000 }, // sen
      cleaningFee: 0,
      extraGuestFee: 0,
      depositMode: 'percent',
      depositValue: 30
    },

    // Gambar contoh sementara (Unsplash, lesen percuma). BUKAN gambar sebenar Homestay Raisya.
    // Digunakan hanya apabila galeri admin masih kosong. Akan diganti dengan Cloudinary (Phase 5).
    sampleImages: (function () {
      const u = (id, w) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w || 1200}&q=70`;
      return {
        hero: u('photo-1522708323590-d24dbb6b0267', 1920),
        gallery: [
          { category: 'Luar Rumah', title: 'Bahagian luar rumah', url: u('photo-1564013799919-ab600027ffc6') },
          { category: 'Ruang Tamu', title: 'Ruang tamu', url: u('photo-1502672260266-1c1ef2d93688') },
          { category: 'Bilik Tidur', title: 'Bilik tidur', url: u('photo-1505693416388-ac5ce068fe85') },
          { category: 'Bilik Air', title: 'Bilik air', url: u('photo-1584622650111-993a426fbf0a') },
          { category: 'Dapur', title: 'Dapur', url: u('photo-1556909114-f6e7ad7d3136') },
          { category: 'Kemudahan', title: 'Kemudahan', url: u('photo-1571896349842-33c89424de2d') },
          { category: 'Persekitaran', title: 'Persekitaran', url: u('photo-1500530855697-b586d89ba3ee') }
        ]
      };
    })(),

    galleryCategories: [
      'Luar Rumah', 'Ruang Tamu', 'Bilik Tidur', 'Bilik Air',
      'Dapur', 'Kemudahan', 'Persekitaran'
    ],

    notificationEvents: [
      { key: 'bookingReceived', label: 'Tempahan diterima' },
      { key: 'paymentReminder', label: 'Peringatan pembayaran' },
      { key: 'paymentConfirmed', label: 'Pembayaran disahkan' },
      { key: 'depositReceived', label: 'Deposit diterima' },
      { key: 'balanceReminder', label: 'Peringatan baki bayaran' },
      { key: 'bookingConfirmation', label: 'Pengesahan tempahan' },
      { key: 'checkin3d', label: '3 hari sebelum check-in' },
      { key: 'checkin1d', label: '1 hari sebelum check-in' },
      { key: 'checkinDay', label: 'Hari check-in' },
      { key: 'checkoutReminder', label: 'Peringatan check-out' },
      { key: 'reviewRequest', label: 'Permintaan ulasan (selepas check-out)' }
    ],

    // Templat mesej. Pembolehubah: {nama} {id} {ci} {co} {jumlah}
    defaultTemplates: {
      bookingReceived: 'Salam {nama}, tempahan {id} untuk {ci} hingga {co} telah diterima. Sila buat pembayaran dalam masa yang ditetapkan.',
      paymentReminder: 'Salam {nama}, pembayaran untuk tempahan {id} masih belum diterima. Jumlah: {jumlah}.',
      paymentConfirmed: 'Salam {nama}, pembayaran untuk tempahan {id} telah disahkan. Terima kasih.',
      depositReceived: 'Salam {nama}, deposit untuk tempahan {id} telah diterima.',
      balanceReminder: 'Salam {nama}, baki bayaran untuk tempahan {id} ialah {jumlah}.',
      bookingConfirmation: 'Salam {nama}, tempahan {id} telah disahkan. Check-in: {ci}. Check-out: {co}.',
      checkin3d: 'Salam {nama}, tiga hari lagi anda akan check-in pada {ci}.',
      checkin1d: 'Salam {nama}, esok ialah tarikh check-in anda ({ci}).',
      checkinDay: 'Selamat datang {nama}! Hari ini ialah hari check-in anda.',
      checkoutReminder: 'Salam {nama}, tarikh check-out anda ialah {co}. Terima kasih kerana menginap.',
      reviewRequest: 'Salam {nama}, terima kasih kerana menginap bersama kami. Kami hargai ulasan anda.'
    }
  };

  /**
   * Tetapan lalai. Setiap medan yang belum dimaklumkan oleh pemilik bernilai null / kosong.
   * Simpanan sebenar dibuat di store.js (LocalStorage) dan kelak di Firestore (Phase 2).
   */
  V.defaults = function () {
    return {
      general: {
        businessName: 'Homestay Raisya',
        email: '',
        phone: '',
        whatsapp: '',
        currency: 'MYR',
        timezone: 'Asia/Kuala_Lumpur'
      },
      property: {
        id: 'main-property',
        name: 'Homestay Raisya',
        type: 'Seluruh rumah (entire property)',
        units: 1,
        description: '',
        address: '',
        lat: null,
        lng: null,
        mapsUrl: '',
        maxGuests: null,
        bedrooms: null,
        bathrooms: null,
        facilities: [],
        checkIn: '15:00',
        checkOut: '12:00',
        houseRules: '',
        emergencyContact: '',
        wifi: ''
      },
      pricing: {
        weekday: null,          // sen
        weekend: null,          // sen
        holiday: null,          // sen
        school: null,           // sen
        baseGuests: null,
        extraGuestFee: null,    // sen / tetamu / malam
        cleaningFee: null,      // sen
        securityDeposit: null,  // sen (dipulangkan)
        minNights: 1,
        maxNights: null,
        weekendDays: [5, 6],    // 0 = Ahad ... 6 = Sabtu. Lalai: Jumaat & Sabtu, boleh ditukar
        specialRates: {},       // { 'YYYY-MM-DD': { rate: sen, label: '' } }
        publicHolidays: [],     // ['YYYY-MM-DD']
        schoolRanges: []        // [{ from: 'YYYY-MM-DD', to: 'YYYY-MM-DD' }]
      },
      payment: {
        duitnowQr: '',          // URL imej QR (kelak Cloudinary)
        duitnowId: '',
        accountName: '',
        bankName: '',
        accountNo: '',
        instructions: '',
        gateway: 'Belum dipilih',
        depositMode: null,      // 'percent' | 'fixed' | null (tiada deposit)
        depositValue: null      // peratus, atau sen jika 'fixed'
      },
      integrations: {
        fonnteEnabled: false,
        cloudinaryCloudName: ''
      },
      notifications: {
        events: {},
        templates: {}
      },
      policies: {
        cancellation: '',
        privacy: '',
        terms: '',
        houseRules: ''
      },
      system: {
        bookingPrefix: 'HMS',
        invoicePrefix: 'INV',
        receiptPrefix: 'RCP'
      }
    };
  };
})(window.VIRELLO);
