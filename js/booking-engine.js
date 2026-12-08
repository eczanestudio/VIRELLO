/*
 * VIRELLO — enjin tempahan (MOD DEMO)
 * ---------------------------------------------------------------
 * Logik ketersediaan, tahanan 10 minit, dan aliran bukti pembayaran.
 *
 * PERINGATAN KESELAMATAN:
 *  - Semakan ketersediaan di sini ialah SALINAN UI. Dalam production, semua
 *    semakan ini MESTI dilaksanakan di Cloud Functions dengan Firestore transaction
 *    (Phase 3). Frontend tidak boleh dipercayai untuk mengesahkan ketersediaan.
 *  - Muat naik bukti DuitNow QR TIDAK mengesahkan pembayaran. Status kekal
 *    "Menunggu semakan" sehingga admin mengesahkannya secara manual.
 *  - Tiada pengesahan pembayaran automatik ditiru di sini.
 */
(function (V) {
  'use strict';

  const C = V.config;
  const U = V.utils;
  const S = V.store;
  const P = V.pricing;
  const E = {};

  // Status yang menduduki malam (Holding hanya jika belum tamat tempoh)
  const OCCUPYING = ['Holding', 'Awaiting Payment', 'Confirmed', 'Checked-in', 'Completed'];

  // Peralihan status yang dibenarkan
  const TRANSITIONS = {
    'Holding': ['Awaiting Payment', 'Expired', 'Cancelled'],
    'Awaiting Payment': ['Confirmed', 'Expired', 'Cancelled'],
    'Confirmed': ['Checked-in', 'Cancelled'],
    'Checked-in': ['Completed'],
    'Completed': [],
    'Cancelled': [],
    'Expired': [],
    'Refund Pending': ['Refunded'],
    'Refunded': []
  };

  E.TRANSITIONS = TRANSITIONS;

  E.isActive = (b, now) => {
    if (!OCCUPYING.includes(b.bookingStatus)) return false;
    if (b.bookingStatus === 'Holding' && b.holdExpiresAt && b.holdExpiresAt <= (now || Date.now())) return false;
    return true;
  };

  /**
   * Peta ketersediaan malam dalam julat [from, to) (to tidak termasuk).
   * Return Map: 'YYYY-MM-DD' => { type: 'booked' | 'hold' | 'blocked', ref }
   * Tempahan yang sah mengatasi tahanan, dan tahanan mengatasi tarikh disekat.
   */
  E.occupancy = (from, to, excludeId) => {
    const map = new Map();
    const now = Date.now();
    const rank = { booked: 3, hold: 2, blocked: 1 };

    S.all('bookings').forEach((b) => {
      if (b.id === excludeId || !E.isActive(b, now)) return;
      const ci = b.stay.checkIn;
      const co = b.stay.checkOut;
      if (co <= from || ci >= to) return;
      const type = b.bookingStatus === 'Holding' ? 'hold' : 'booked';
      U.nightList(ci < from ? from : ci, co > to ? to : co).forEach((d) => {
        const prev = map.get(d);
        if (!prev || rank[type] > rank[prev.type]) map.set(d, { type, ref: b.id });
      });
    });

    S.all('blockedDates').forEach((r) => {
      if (r.id >= from && r.id < to && !map.has(r.id)) map.set(r.id, { type: 'blocked', ref: r.id });
    });

    return map;
  };

  // Semak julat penginapan [checkIn, checkOut). Return { ok, conflicts[] }
  E.check = (checkIn, checkOut, excludeId) => {
    const occ = E.occupancy(checkIn, checkOut, excludeId);
    const conflicts = [...occ.keys()].sort();
    return { ok: conflicts.length === 0, conflicts };
  };

  // Pengesahan input penginapan. Return senarai ralat (kosong = sah).
  E.validateStay = (stay, settings, opts) => {
    const e = P.effective(settings);
    const errs = [];
    const today = U.todayIso();
    if (!U.isIso(stay.checkIn) || !U.isIso(stay.checkOut)) return ['Sila pilih tarikh check-in dan check-out.'];
    if (!(opts && opts.allowPast) && stay.checkIn < today) errs.push('Tarikh check-in tidak boleh pada waktu lalu.');
    if (stay.checkOut <= stay.checkIn) errs.push('Tarikh check-out mestilah selepas check-in.');
    const n = U.nightsBetween(stay.checkIn, stay.checkOut);
    if (n > 0) {
      if (n < e.minNights) errs.push(`Tempoh minimum penginapan ialah ${e.minNights} malam.`);
      if (e.maxNights && n > e.maxNights) errs.push(`Tempoh maksimum penginapan ialah ${e.maxNights} malam.`);
    }
    const guests = (Number(stay.adults) || 0) + (Number(stay.children) || 0);
    if (!Number.isInteger(Number(stay.adults)) || Number(stay.adults) < 1) errs.push('Sekurang-kurangnya seorang dewasa diperlukan.');
    if (Number(stay.children) < 0 || !Number.isInteger(Number(stay.children))) errs.push('Bilangan kanak-kanak tidak sah.');
    if (e.maxGuests === null) errs.push('Kapasiti tetamu belum ditetapkan oleh pemilik.');
    else if (guests > e.maxGuests) errs.push(`Kapasiti maksimum ialah ${e.maxGuests} tetamu.`);
    return errs;
  };

  E.validateGuest = (g) => {
    const errs = {};
    if (!g.name || g.name.trim().length < 3) errs.name = 'Sila masukkan nama penuh (minimum 3 aksara).';
    if (!U.phoneOk(g.phone)) errs.phone = 'Nombor telefon Malaysia tidak sah (cth. 012-3456789).';
    if (!U.emailOk(g.email)) errs.email = 'Alamat e-mel tidak sah.';
    if (!g.terms) errs.terms = 'Anda mesti bersetuju dengan terma dan dasar privasi.';
    return errs;
  };

  E.touchGuest = (b) => {
    const id = U.normPhone(b.customer.phone);
    const prev = S.get('guests', id) || {};
    S.put('guests', {
      ...prev,
      id,
      name: b.customer.name,
      phone: b.customer.phone,
      email: b.customer.email,
      notes: prev.notes || '',
      isDemo: C.mode === 'DEMO'
    });
  };

  /**
   * Cipta tempahan.
   * opts.status: 'Holding' (lalai, tahanan 10 minit) | 'Awaiting Payment' | 'Confirmed' (manual admin)
   * opts.source: 'Website' | 'Walk-in' | 'WhatsApp' | 'Telefon' | 'Lain'
   */
  E.createBooking = (input, opts) => {
    opts = opts || {};
    const s = S.settings();
    const stay = {
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      nights: U.nightsBetween(input.checkIn, input.checkOut),
      adults: Number(input.adults) || 0,
      children: Number(input.children) || 0
    };

    const errs = E.validateStay(stay, s, { allowPast: !!opts.allowPast });
    if (errs.length) throw new Error(errs.join(' '));

    if (opts.status !== 'Confirmed' && opts.status !== 'Awaiting Payment') {
      const g = E.validateGuest(input.guest || {});
      const first = Object.values(g)[0];
      if (first) throw new Error(first);
    }

    const avail = E.check(stay.checkIn, stay.checkOut);
    if (!avail.ok) {
      throw new Error('Tarikh yang dipilih tidak tersedia (' + avail.conflicts.map(U.fmtDate).join(', ') + ').');
    }

    const q = P.quote(stay, s);
    if (q.missing.length) {
      throw new Error('Kadar belum lengkap untuk: ' + q.missing.join(', ') + '. Sila hubungi pemilik.');
    }

    const guest = input.guest || {};
    const status = opts.status || 'Holding';
    const id = S.nextNumber('booking', s.system.bookingPrefix || 'HMS');
    const booking = {
      id,
      propertyId: s.property.id || 'main-property',
      customer: {
        name: (guest.name || '').trim(),
        phone: U.normPhone(guest.phone) || '',
        email: (guest.email || '').trim()
      },
      stay,
      pricing: q,
      paymentPlan: null,
      requiredAmount: null,
      paymentSummary: { paid: 0, status: 'Unpaid' },
      bookingStatus: status,
      holdExpiresAt: status === 'Holding' ? Date.now() + C.holdSeconds * 1000 : null,
      source: opts.source || 'Website',
      requests: (input.requests || '').trim(),
      consent: { terms: !!guest.terms, whatsapp: !!guest.whatsapp },
      isDemo: C.mode === 'DEMO'
    };

    S.put('bookings', booking);
    if (booking.customer.phone) E.touchGuest(booking);
    S.audit('Tempahan dicipta', `${id} · ${stay.checkIn} → ${stay.checkOut} · ${booking.source}`, id);
    return booking;
  };

  E.choosePlan = (id, plan) => {
    const b = S.get('bookings', id);
    if (!b) throw new Error('Tempahan tidak dijumpai.');
    const required = P.requiredFor(b.pricing.total, plan, S.settings());
    if (required === null) throw new Error('Pilihan deposit belum dikonfigurasi oleh pemilik.');
    b.paymentPlan = plan;
    b.requiredAmount = required;
    S.put('bookings', b);
    return b;
  };

  /**
   * Hantar bukti pembayaran (DuitNow QR). TIDAK mengesahkan pembayaran.
   * Status tempahan => Awaiting Payment. Payment => Pending.
   */
  E.submitProof = (id, proof) => {
    const b = S.get('bookings', id);
    if (!b) throw new Error('Tempahan tidak dijumpai.');
    if (!['Holding', 'Awaiting Payment'].includes(b.bookingStatus)) throw new Error('Tempahan ini tidak lagi menunggu pembayaran.');
    if (b.bookingStatus === 'Holding' && b.holdExpiresAt <= Date.now()) {
      E.sweep();
      throw new Error('Tempoh tahanan 10 minit telah tamat. Sila buat tempahan semula.');
    }
    const amount = Number(proof.amount);
    if (!Number.isInteger(amount) || amount <= 0) throw new Error('Jumlah bayaran tidak sah.');
    if (amount > b.pricing.total) throw new Error('Jumlah bayaran melebihi jumlah tempahan.');
    if (!U.isIso(proof.paidDate)) throw new Error('Tarikh bayaran tidak sah.');

    const payment = {
      id: U.uid('pay'),
      bookingId: b.id,
      method: 'DuitNow QR',
      kind: b.paymentPlan || 'full',
      amount,
      paidDate: proof.paidDate,
      proof: { fileName: proof.fileName || '', fileSize: proof.fileSize || 0 },
      status: 'Pending',
      note: proof.note || '',
      isDemo: C.mode === 'DEMO'
    };
    S.put('payments', payment);

    b.bookingStatus = 'Awaiting Payment';
    b.holdExpiresAt = null;
    b.paymentSummary = { ...b.paymentSummary, status: 'Pending' };
    S.put('bookings', b);
    S.audit('Bukti pembayaran dimuat naik', `${b.id} · ${U.rm(amount)} · menunggu semakan`, b.id);
    return payment;
  };

  // Kira semula ringkasan bayaran dan status tempahan berdasarkan rekod payment
  E.recalc = (bookingId) => {
    const b = S.get('bookings', bookingId);
    if (!b) return null;
    const pays = S.all('payments').filter((p) => p.bookingId === bookingId);
    const paid = pays.filter((p) => p.status === 'Paid').reduce((a, p) => a + p.amount, 0);
    const pending = pays.some((p) => p.status === 'Pending');
    const lastRejected = pays.length && pays.slice().sort((a, c) => c.createdAt - a.createdAt)[0].status === 'Failed';
    const total = b.pricing.total;
    const required = b.requiredAmount || total;

    let pay;
    if (pending) pay = 'Pending';
    else if (paid === 0) pay = lastRejected ? 'Failed' : 'Unpaid';
    else if (paid < total) pay = 'Partially Paid';
    else pay = 'Paid';

    b.paymentSummary = { paid, status: pay };
    if (paid >= required && paid > 0 && ['Holding', 'Awaiting Payment'].includes(b.bookingStatus)) {
      b.bookingStatus = 'Confirmed';
      b.holdExpiresAt = null;
      S.audit('Tempahan disahkan', `${b.id} · dibayar ${U.rm(paid)}`, b.id);
    }
    S.put('bookings', b);
    return b;
  };

  // Admin: lulus atau tolak bukti pembayaran (manual)
  E.reviewPayment = (payId, approve, note) => {
    const p = S.get('payments', payId);
    if (!p) throw new Error('Rekod bayaran tidak dijumpai.');
    if (p.status !== 'Pending') throw new Error('Rekod ini telah disemak.');
    p.status = approve ? 'Paid' : 'Failed';
    p.reviewNote = (note || '').trim();
    p.reviewedAt = Date.now();
    S.put('payments', p);
    S.audit(approve ? 'Pembayaran diluluskan' : 'Pembayaran ditolak', `${p.bookingId} · ${U.rm(p.amount)}${note ? ' · ' + note : ''}`, p.bookingId);
    return E.recalc(p.bookingId);
  };

  // Tukar status tempahan dengan semakan peralihan
  E.setStatus = (id, to, note) => {
    const b = S.get('bookings', id);
    if (!b) throw new Error('Tempahan tidak dijumpai.');
    if (!(TRANSITIONS[b.bookingStatus] || []).includes(to)) {
      throw new Error(`Peralihan dari "${b.bookingStatus}" ke "${to}" tidak dibenarkan.`);
    }
    let target = to;
    // Pembatalan yang sudah ada bayaran tidak boleh terus dianggap dibatalkan; ia perlu bayaran balik (manual).
    if (to === 'Cancelled' && b.paymentSummary.paid > 0) target = 'Refund Pending';
    b.bookingStatus = target;
    if (target !== 'Holding') b.holdExpiresAt = null;
    S.put('bookings', b);

    if (target === 'Completed') {
      S.put('housekeeping', { id: b.propertyId || 'main-property', status: 'Cleaning Required' });
    }
    S.audit('Status tempahan: ' + target, `${b.id}${note ? ' · ' + note : ''}`, b.id);
    return b;
  };

  // Tandakan tarikh sebagai disekat / buka semula (tidak boleh jika ada tempahan)
  E.blockDate = (date, reason) => {
    const occ = E.occupancy(date, U.addDays(date, 1));
    if (occ.has(date) && occ.get(date).type !== 'blocked') throw new Error('Tarikh ini mempunyai tempahan aktif.');
    S.put('blockedDates', { id: date, reason: reason || 'Disekat oleh pemilik', isDemo: C.mode === 'DEMO' });
    S.audit('Tarikh disekat', date, date);
  };

  E.unblockDate = (date) => {
    S.del('blockedDates', date);
    S.audit('Tarikh dibuka semula', date, date);
  };

  // Tamatkan tahanan yang telah lepas tempoh. Mengembalikan bilangan yang ditamatkan.
  E.sweep = () => {
    const now = Date.now();
    let n = 0;
    S.all('bookings').forEach((b) => {
      if (b.bookingStatus === 'Holding' && b.holdExpiresAt && b.holdExpiresAt <= now) {
        b.bookingStatus = 'Expired';
        b.holdExpiresAt = null;
        S.put('bookings', b);
        S.audit('Tahanan tamat tempoh', b.id, b.id);
        n++;
      }
    });
    return n;
  };

  // Data contoh (DEMO sahaja) — ditandakan isDemo supaya mudah dipadam
  E.seedDemo = () => {
    const today = U.todayIso();
    const d = (n) => U.addDays(today, n);
    const guest = (name, phone, email) => ({ name, phone, email, terms: true, whatsapp: true });
    const make = (ci, co, adults, children, g, status, source) => {
      const b = E.createBooking({ checkIn: ci, checkOut: co, adults, children, guest: g }, { status, source: source || 'Website', allowPast: status === 'Completed' });
      return b;
    };
    try {
      const a = make(d(3), d(6), 2, 1, guest('Aminah binti Ahmad', '012-3456789', 'aminah@example.com'), 'Confirmed');
      E.recalcPaidDemo(a);
      const b2 = make(d(10), d(12), 4, 0, guest('Razak bin Omar', '013-2233445', 'razak@example.com'), 'Awaiting Payment', 'WhatsApp');
      E.submitProof(b2.id, { amount: 1000, paidDate: d(0), fileName: 'bukti-demo.jpg', fileSize: 120000 });
      make(d(20), d(23), 2, 0, guest('Siti Nurhaliza', '011-22334455', 'siti@example.com'), 'Confirmed', 'Walk-in');
      const past = make(d(-10), d(-8), 3, 0, guest('Lim Wei Ming', '016-7788990', 'weiming@example.com'), 'Completed', 'Website');
      E.recalcPaidDemo(past);
      E.blockDate(d(15), 'Penyelenggaraan (demo)');
      S.put('housekeeping', { id: 'main-property', status: 'Ready' });
      S.audit('Data contoh DEMO dimuat', 'Ditandakan isDemo', '');
    } catch (err) {
      console.warn('[VIRELLO] Seed demo gagal:', err.message);
      throw err;
    }
  };

  // Tandakan bayaran penuh sebagai Paid untuk data contoh sahaja
  E.recalcPaidDemo = (b) => {
    const p = { id: U.uid('pay'), bookingId: b.id, method: 'DuitNow QR', kind: 'full', amount: b.pricing.total, paidDate: b.stay.checkIn, proof: { fileName: 'demo', fileSize: 0 }, status: 'Paid', note: 'Data contoh DEMO', isDemo: true };
    S.put('payments', p);
    E.recalc(b.id);
  };

  V.engine = E;
})(window.VIRELLO);
