/*
 * VIRELLO Control — Admin Dashboard (MOD DEMO)
 * ---------------------------------------------------------------
 * Modul: Ringkasan · Tempahan · Kalendar · Tetamu · Hartanah · Harga · Pembayaran ·
 *        Galeri · Virello Connect (WhatsApp) · Housekeeping · Ulasan · Laporan ·
 *        Tetapan · Audit Log
 *
 * Keselamatan: log masuk di sini ialah SIMULASI demo. Tiada kawalan akses sebenar
 * sehingga Firebase Authentication + Security Rules disambung (Phase 2).
 */
(function (V) {
  'use strict';

  const C = V.config;
  const U = V.utils;
  const S = V.store;
  const E = V.engine;
  const P = V.pricing;
  const UI = V.ui;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = U.esc;
  const ic = UI.icon;

  /* ---------------- Senarai & label ---------------- */

  const NAV = [
    { group: 'Operasi', items: [
      ['overview', 'Ringkasan', 'grid'],
      ['bookings', 'Tempahan', 'list'],
      ['calendar', 'Kalendar', 'calendar'],
      ['guests', 'Tetamu', 'users']
    ] },
    { group: 'Hartanah & harga', items: [
      ['properties', 'Hartanah', 'home'],
      ['pricing', 'Harga', 'wallet'],
      ['gallery', 'Galeri', 'image']
    ] },
    { group: 'Kewangan', items: [
      ['payments', 'Pembayaran', 'wallet'],
      ['reports', 'Laporan (Insights)', 'file']
    ] },
    { group: 'Komunikasi & operasi', items: [
      ['whatsapp', 'Virello Connect', 'message'],
      ['housekeeping', 'Housekeeping', 'sparkle'],
      ['reviews', 'Ulasan', 'star']
    ] },
    { group: 'Sistem', items: [
      ['settings', 'Tetapan', 'settings'],
      ['audit', 'Audit Log', 'shield']
    ] }
  ];

  const BOOK_STATUSES = ['Holding', 'Awaiting Payment', 'Confirmed', 'Checked-in', 'Completed', 'Cancelled', 'Expired', 'Refund Pending', 'Refunded'];
  const PAY_STATUSES = ['Unpaid', 'Pending', 'Partially Paid', 'Paid', 'Failed', 'Refund Pending', 'Refunded'];
  const HK_STATUSES = ['Cleaning Required', 'Cleaning in Progress', 'Inspection Required', 'Ready', 'Maintenance Required'];
  const DAYS = [[0, 'Ahad'], [1, 'Isnin'], [2, 'Selasa'], [3, 'Rabu'], [4, 'Khamis'], [5, 'Jumaat'], [6, 'Sabtu']];

  const BOOK_KIND = {
    'Holding': 'warn', 'Awaiting Payment': 'warn', 'Confirmed': 'ok', 'Checked-in': 'info',
    'Completed': 'mute', 'Cancelled': 'bad', 'Expired': 'mute', 'Refund Pending': 'warn', 'Refunded': 'mute'
  };
  const PAY_KIND = {
    'Unpaid': 'mute', 'Pending': 'warn', 'Processing': 'info', 'Partially Paid': 'info',
    'Paid': 'ok', 'Failed': 'bad', 'Refund Pending': 'warn', 'Refunded': 'mute'
  };
  const PAY_LABEL = { Pending: 'Menunggu semakan', Paid: 'Diluluskan', Failed: 'Ditolak' };

  const A = {
    ov: { period: 'month', from: '', to: '' },
    bk: { q: '', status: '', pay: '', from: '', to: '' },
    cal: null,
    gal: { cat: '' },
    pay: { tab: 'pending' },
    guest: { q: '' },
    audit: { q: '' },
    stab: 'umum',
    hkMsg: ''
  };

  const badge = (text, kind) => `<span class="badge badge-${kind || 'mute'}">${esc(text)}</span>`;
  const bookBadge = (s) => badge(s, BOOK_KIND[s]);
  const payBadge = (s) => badge(s, PAY_KIND[s]);
  const opts = (list, sel, labelFn) => list.map((v) => {
    const [val, lab] = Array.isArray(v) ? v : [v, labelFn ? labelFn(v) : v];
    return `<option value="${esc(val)}"${String(val) === String(sel) ? ' selected' : ''}>${esc(lab)}</option>`;
  }).join('');
  const kv = (rows, cls) => `<dl class="kv ${cls || ''}">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const empty = (icon, text) => `<div class="empty">${ic(icon)}<p>${text}</p></div>`;
  const tagPh = () => '<span class="tag-placeholder">Placeholder</span>';
  const tagDemo = () => '<span class="badge badge-demo">DEMO</span>';
  const bookingRef = (id) => esc(id);
  const shortRef = (id) => '#' + String(id || '').slice(-4);
  const phoneKey = (p) => U.normPhone(p);

  function statCard(label, value, sub, accent) {
    return `<div class="stat${accent ? ' is-accent' : ''}"><div class="stat-label">${esc(label)}</div><div class="stat-value">${value}</div>${sub ? `<div class="stat-sub">${sub}</div>` : ''}</div>`;
  }

  function isDemoRecord(x) { return !!(x && x.isDemo); }

  /* ---------------- Ringkasan ---------------- */

  function ovRange() {
    const t = U.todayIso();
    const d = U.parseIso(t);
    const p = A.ov.period;
    if (p === 'today') return { from: t, to: t };
    if (p === 'week') {
      const back = (d.getUTCDay() + 6) % 7;
      const from = U.addDays(t, -back);
      return { from, to: U.addDays(from, 6) };
    }
    if (p === 'month') {
      const from = t.slice(0, 8) + '01';
      const last = U.isoOf(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
      return { from, to: last };
    }
    if (p === 'year') {
      const y = t.slice(0, 4);
      return { from: y + '-01-01', to: y + '-12-31' };
    }
    const from = U.isIso(A.ov.from) ? A.ov.from : t;
    const to = U.isIso(A.ov.to) && A.ov.to >= from ? A.ov.to : from;
    return { from, to };
  }

  function renderOverview() {
    const t = U.todayIso();
    const { from, to } = ovRange();
    const toEx = U.addDays(to, 1);
    const all = S.all('bookings');
    const payments = S.all('payments');
    const inRange = all.filter((b) => b.stay.checkIn >= from && b.stay.checkIn <= to && !['Cancelled', 'Expired'].includes(b.bookingStatus));
    const bookingValue = inRange.reduce((a, b) => a + b.pricing.total, 0);
    const received = payments.filter((p) => p.status === 'Paid' && p.paidDate >= from && p.paidDate <= to).reduce((a, p) => a + p.amount, 0);
    const pendingPay = payments.filter((p) => p.status === 'Pending');
    const days = U.nightList(from, toEx).length;
    const occ = E.occupancy(from, toEx);
    let booked = 0; let blocked = 0;
    occ.forEach((o) => { if (o.type === 'booked') booked++; if (o.type === 'blocked') blocked++; });
    const eligible = Math.max(0, days - blocked);
    const occRate = eligible ? Math.round((booked / eligible) * 100) : 0;
    const avg = inRange.length ? Math.round(bookingValue / inRange.length) : 0;

    const in7 = U.addDays(t, 7);
    const upIn = all.filter((b) => b.bookingStatus === 'Confirmed' && b.stay.checkIn >= t && b.stay.checkIn < in7)
      .sort((a, b) => a.stay.checkIn.localeCompare(b.stay.checkIn));
    const upOut = all.filter((b) => ['Confirmed', 'Checked-in'].includes(b.bookingStatus) && b.stay.checkOut >= t && b.stay.checkOut < in7)
      .sort((a, b) => a.stay.checkOut.localeCompare(b.stay.checkOut));

    // Hasil bulanan tahun semasa (berdasarkan bayaran yang diluluskan)
    const year = Number(t.slice(0, 4));
    const monthly = Array.from({ length: 12 }, (_, i) => {
      const prefix = `${year}-${U.pad(i + 1)}`;
      const sum = payments.filter((p) => p.status === 'Paid' && p.paidDate.startsWith(prefix)).reduce((a, p) => a + p.amount, 0);
      return { label: new Intl.DateTimeFormat('ms-MY', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(year, i, 1))), sum };
    });
    const maxM = Math.max(1, ...monthly.map((m) => m.sum));

    const recent = payments.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 6);
    const upcoming = all.filter((b) => b.stay.checkIn >= t && !['Cancelled', 'Expired', 'Refunded'].includes(b.bookingStatus))
      .sort((a, b) => a.stay.checkIn.localeCompare(b.stay.checkIn)).slice(0, 6);

    const hasDemo = all.some(isDemoRecord) || payments.some(isDemoRecord);

    return `
      <div class="page-actions">
        <div class="period">
          <div class="field"><label for="ovPeriod">Tempoh</label>
            <select id="ovPeriod" data-ov="period">${opts([['today', 'Hari ini'], ['week', 'Minggu ini'], ['month', 'Bulan ini'], ['year', 'Tahun ini'], ['custom', 'Julat tersuai']], A.ov.period)}</select></div>
          ${A.ov.period === 'custom' ? `
            <div class="field"><label for="ovFrom">Dari</label><input type="date" id="ovFrom" data-ov="from" value="${esc(from)}"></div>
            <div class="field"><label for="ovTo">Hingga</label><input type="date" id="ovTo" data-ov="to" value="${esc(to)}"></div>` : ''}
        </div>
        <p class="muted small">Julat: ${U.fmtDate(from)} – ${U.fmtDate(to)}${hasDemo ? ' · ' + tagDemo() : ''}</p>
      </div>

      <div class="stat-grid">
        ${statCard('Tempahan dalam julat', String(inRange.length), 'Mengikut tarikh check-in')}
        ${statCard('Nilai tempahan', U.rm(bookingValue), 'Nilai kontrak, bukan wang diterima')}
        ${statCard('Diterima (diluluskan)', U.rm(received), 'Bayaran yang telah disahkan manual')}
        ${statCard('Bayaran menunggu semakan', String(pendingPay.length), pendingPay.length ? 'Perlu tindakan' : 'Tiada tunggakan', pendingPay.length > 0)}
        ${statCard('Kadar penghunian', occRate + '%', `${booked} malam / ${eligible} malam boleh dijual`)}
        ${statCard('Purata nilai tempahan', U.rm(avg), 'Mengikut tempahan dalam julat')}
        ${statCard('Check-in 7 hari', String(upIn.length), 'Tempahan disahkan')}
        ${statCard('Check-out 7 hari', String(upOut.length), 'Tarikh check-out')}
      </div>

      <div class="grid-2">
        <section class="card">
          <div class="card-head"><h3>Hasil bulanan ${year}</h3><span class="small muted">Bayaran diluluskan</span></div>
          ${monthly.every((m) => m.sum === 0)
            ? empty('wallet', 'Belum ada bayaran yang diluluskan pada tahun ini.')
            : `<div class="bars" role="img" aria-label="Carta hasil bulanan">${monthly.map((m) => `
                <div class="bar-col"><div class="bar-value">${m.sum ? esc((m.sum / 100).toFixed(0)) : ''}</div>
                <div class="bar" style="height:${Math.max(2, Math.round((m.sum / maxM) * 100))}%" title="${esc(m.label)}: ${U.rm(m.sum)}"></div>
                <div class="bar-label">${esc(m.label)}</div></div>`).join('')}</div>`}
        </section>

        <section class="card">
          <div class="card-head"><h3>Tindakan segera</h3></div>
          <ul class="list">
            <li><span>Bayaran menunggu semakan</span>${pendingPay.length ? badge(String(pendingPay.length), 'warn') : badge('0', 'ok')}</li>
            <li><span>Check-in dalam 7 hari</span>${badge(String(upIn.length), 'info')}</li>
            <li><span>Check-out dalam 7 hari</span>${badge(String(upOut.length), 'info')}</li>
            <li><span>Tarikh disekat (semua)</span>${badge(String(S.all('blockedDates').length), 'mute')}</li>
          </ul>
        </section>
      </div>

      <div class="grid-2 section-gap">
        <section class="card">
          <div class="card-head"><h3>Tempahan akan datang</h3><a class="small" href="#/bookings">Lihat semua</a></div>
          ${upcoming.length ? `<ul class="list">${upcoming.map((b) => `
            <li><button class="list-action" type="button" data-open="${esc(b.id)}"><strong>${bookingRef(b.id)}</strong><div class="meta">${esc(b.customer.name)} · ${U.fmtDate(b.stay.checkIn)} → ${U.fmtDate(b.stay.checkOut)}</div></button>${bookBadge(b.bookingStatus)}</li>`).join('')}</ul>`
            : empty('calendar', 'Tiada tempahan akan datang.')}
        </section>
        <section class="card">
          <div class="card-head"><h3>Transaksi terkini</h3><a class="small" href="#/payments">Lihat semua</a></div>
          ${recent.length ? `<ul class="list">${recent.map((p) => `
            <li><div><strong>${U.rm(p.amount)}</strong><div class="meta">${esc(p.bookingId)} · ${U.fmtDate(p.paidDate)}</div></div>${payBadge(p.status === 'Paid' ? 'Paid' : p.status === 'Failed' ? 'Failed' : 'Pending')}</li>`).join('')}</ul>`
            : empty('wallet', 'Belum ada transaksi.')}
        </section>
      </div>`;
  }

  /* ---------------- Tempahan ---------------- */

  function filteredBookings() {
    const q = A.bk.q.trim().toLowerCase();
    return S.all('bookings')
      .filter((b) => {
        if (q) {
          const hay = [b.id, b.customer.name, b.customer.phone, b.customer.email].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (A.bk.status && b.bookingStatus !== A.bk.status) return false;
        if (A.bk.pay && b.paymentSummary.status !== A.bk.pay) return false;
        if (A.bk.from && b.stay.checkIn < A.bk.from) return false;
        if (A.bk.to && b.stay.checkIn > A.bk.to) return false;
        return true;
      })
      .sort((a, b) => b.stay.checkIn.localeCompare(a.stay.checkIn));
  }

  function renderBookings() {
    return `
      <div class="page-actions">
        <p class="muted">Urus tempahan, pembayaran dan status tetamu. Tempahan manual menahan malam dengan selamat.</p>
        <button class="btn btn-gold" type="button" data-action="new-booking">${ic('plus')} Tempahan manual</button>
      </div>
      <section class="card">
        <div class="toolbar">
          <div class="field search"><label for="bkQ">Cari</label>
            <input type="search" id="bkQ" data-bk="q" value="${esc(A.bk.q)}" placeholder="ID, nama, telefon atau e-mel"></div>
          <div class="field"><label for="bkStatus">Status tempahan</label>
            <select id="bkStatus" data-bk="status">${opts([['', 'Semua status'], ...BOOK_STATUSES.map((s) => [s, s])], A.bk.status)}</select></div>
          <div class="field"><label for="bkPay">Status bayaran</label>
            <select id="bkPay" data-bk="pay">${opts([['', 'Semua bayaran'], ...PAY_STATUSES.map((s) => [s, s])], A.bk.pay)}</select></div>
          <div class="field"><label for="bkFrom">Check-in dari</label><input type="date" id="bkFrom" data-bk="from" value="${esc(A.bk.from)}"></div>
          <div class="field"><label for="bkTo">Hingga</label><input type="date" id="bkTo" data-bk="to" value="${esc(A.bk.to)}"></div>
        </div>
        <div id="bkTable"></div>
      </section>`;
  }

  function refreshBookingTable() {
    const el = $('#bkTable');
    if (!el) return;
    const list = filteredBookings();
    if (!list.length) {
      el.innerHTML = empty('list', S.all('bookings').length ? 'Tiada tempahan yang sepadan dengan penapis.' : 'Belum ada tempahan. Tempahan daripada laman tetamu atau tempahan manual akan dipaparkan di sini.');
      return;
    }
    el.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>Tetamu</th><th>Tarikh</th><th class="num">Malam</th><th>Status</th><th>Bayaran</th><th class="num">Jumlah</th><th>Sumber</th></tr></thead>
        <tbody>${list.map((b) => `
          <tr class="row-click" tabindex="0" data-open="${esc(b.id)}" aria-label="Buka ${esc(b.id)}">
            <td><strong>${bookingRef(b.id)}</strong>${isDemoRecord(b) ? ' ' + tagDemo() : ''}</td>
            <td>${esc(b.customer.name)}<div class="small muted">${esc(b.customer.phone)}</div></td>
            <td>${U.fmtDate(b.stay.checkIn)}<div class="small muted">→ ${U.fmtDate(b.stay.checkOut)}</div></td>
            <td class="num">${b.stay.nights || U.nightsBetween(b.stay.checkIn, b.stay.checkOut)}</td>
            <td>${bookBadge(b.bookingStatus)}</td>
            <td>${payBadge(b.paymentSummary.status)}</td>
            <td class="num amount">${U.rm(b.pricing.total)}</td>
            <td class="small">${esc(b.source)}</td>
          </tr>`).join('')}</tbody>
      </table></div>
      <p class="small muted section-gap">${list.length} rekod</p>`;
  }

  function openBooking(id) {
    const b = S.get('bookings', id);
    if (!b) return UI.toast('Tempahan tidak dijumpai.', 'err');
    const p = b.pricing;
    const pays = S.all('payments').filter((x) => x.bookingId === id).sort((a, b2) => b2.createdAt - a.createdAt);
    const actions = [];
    if (['Holding', 'Awaiting Payment'].includes(b.bookingStatus)) actions.push(['Cancelled', 'Batal tempahan', 'btn-danger', true]);
    if (b.bookingStatus === 'Confirmed') {
      actions.push(['Checked-in', 'Rekod check-in', 'btn-success', false]);
      actions.push(['Cancelled', 'Batal tempahan', 'btn-danger', true]);
    }
    if (b.bookingStatus === 'Checked-in') actions.push(['Completed', 'Rekod check-out', 'btn-primary', true]);
    if (b.bookingStatus === 'Refund Pending') actions.push(['Refunded', 'Tandakan telah dibayar balik (manual)', 'btn-primary', true]);

    const body = `
      <div class="detail-head">
        <div>${bookBadge(b.bookingStatus)} ${payBadge(b.paymentSummary.status)} ${isDemoRecord(b) ? tagDemo() : ''}</div>
        <span class="small muted">Dicipta ${U.fmtDateTime(b.createdAt)} · ${esc(b.source)}</span>
      </div>

      <div class="grid-2 even">
        <section>
          <h3 style="font-size:1rem">Tetamu</h3>
          ${kv([
            ['Nama', esc(b.customer.name)],
            ['Telefon', b.customer.phone ? `<a href="tel:${esc(b.customer.phone)}">${esc(b.customer.phone)}</a>` : '—'],
            ['E-mel', b.customer.email ? esc(b.customer.email) : '—'],
            ['Permintaan', b.requests ? esc(b.requests) : '—'],
            ['WhatsApp', b.consent && b.consent.whatsapp ? 'Dipersetujui' : 'Tidak dipersetujui']
          ])}
        </section>
        <section>
          <h3 style="font-size:1rem">Penginapan</h3>
          ${kv([
            ['Check-in', U.fmtDateLong(b.stay.checkIn)],
            ['Check-out', U.fmtDateLong(b.stay.checkOut)],
            ['Malam', String(p.nightCount)],
            ['Tetamu', `${b.stay.adults} dewasa · ${b.stay.children} kanak-kanak`]
          ])}
        </section>
      </div>

      <h3 class="section-gap" style="font-size:1rem">Pecahan harga</h3>
      <div class="table-wrap"><table class="money-table">
        <thead><tr><th>Malam</th><th>Kategori</th><th class="num">Kadar</th></tr></thead>
        <tbody>${p.nights.map((n) => `<tr><td>${U.fmtDate(n.date)}</td><td>${esc(n.label)}</td><td class="num">${U.rm(n.rate)}</td></tr>`).join('')}</tbody>
        <tfoot>
          <tr><td colspan="2">Subjumlah</td><td class="num">${U.rm(p.subtotal)}</td></tr>
          ${p.extraGuests ? `<tr><td colspan="2">Tetamu tambahan</td><td class="num">${U.rm(p.extraGuests)}</td></tr>` : ''}
          ${p.cleaning ? `<tr><td colspan="2">Yuran pembersihan</td><td class="num">${U.rm(p.cleaning)}</td></tr>` : ''}
          ${p.securityDeposit ? `<tr><td colspan="2">Deposit keselamatan</td><td class="num">${U.rm(p.securityDeposit)}</td></tr>` : ''}
          <tr><td colspan="2">Jumlah tempahan</td><td class="num">${U.rm(p.total)}</td></tr>
          <tr><td colspan="2">Telah diluluskan</td><td class="num">${U.rm(b.paymentSummary.paid)}</td></tr>
          <tr><td colspan="2">Pelan / diperlukan</td><td class="num">${b.paymentPlan ? (b.paymentPlan === 'full' ? 'Penuh' : 'Deposit') + ' · ' + U.rm(b.requiredAmount || p.total) : 'Belum dipilih'}</td></tr>
        </tfoot>
      </table></div>

      <h3 class="section-gap" style="font-size:1rem">Rekod bayaran</h3>
      ${pays.length ? pays.map((x) => `
        <div class="pay-card">
          <div class="pay-card-head">
            <strong class="amount">${U.rm(x.amount)}</strong>${payBadge(x.status === 'Paid' ? 'Paid' : x.status === 'Failed' ? 'Failed' : 'Pending')}
          </div>
          <div class="small muted">${esc(x.method)} · tarikh bayaran ${U.fmtDate(x.paidDate)} · ${esc(x.proof.fileName || 'tiada fail')}</div>
          ${x.note ? `<div class="small">Nota pelanggan: ${esc(x.note)}</div>` : ''}
          ${x.reviewNote ? `<div class="small">Nota semakan: ${esc(x.reviewNote)}</div>` : ''}
          ${x.status === 'Pending' ? `<div class="actions">
            <button class="btn btn-success btn-sm" type="button" data-mpay="${esc(x.id)}" data-ok="1">${ic('check')} Lulus</button>
            <button class="btn btn-danger btn-sm" type="button" data-mpay="${esc(x.id)}" data-ok="0">Tolak</button>
          </div>` : ''}
        </div>`).join('') : `<p class="muted small">Belum ada rekod bayaran. Pelanggan perlu memuat naik bukti melalui laman tetamu.</p>`}

      <div class="section-gap" style="border-top:1px solid var(--c-line);padding-top:1rem">
        <p class="small muted">Tindakan lanjutan tersedia pada fasa berikutnya:
          ${tagPh()} jana invois/resit (Phase 4) · ${tagPh()} hantar semula WhatsApp (Phase 5)</p>
      </div>`;

    const footer = `
      <button type="button" class="btn btn-ghost" data-modal-close>Tutup</button>
      ${actions.map(([to, label, cls]) => `<button type="button" class="btn ${cls} btn-sm" data-mact="${to}">${esc(label)}</button>`).join('')}`;

    UI.modal({
      title: b.id,
      size: 'lg',
      body,
      footer,
      onOpen: (el, close) => {
        el.querySelectorAll('[data-mpay]').forEach((btn) => {
          btn.addEventListener('click', () => {
            openReview(btn.dataset.mpay, btn.dataset.ok === '1', () => { close(); route(); });
          });
        });
        el.querySelectorAll('[data-mact]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const to = btn.dataset.mact;
            const run = (note) => {
              try {
                E.setStatus(b.id, to, note);
                UI.toast('Status dikemas kini: ' + to, 'ok');
                close();
                route();
              } catch (err) { UI.toast(err.message, 'err'); }
            };
            if (to === 'Cancelled' || to === 'Completed' || to === 'Refunded') {
              const txt = to === 'Cancelled' ? 'Batalkan tempahan ini?' : to === 'Completed' ? 'Rekod check-out? Rumah akan ditanda "Cleaning Required".' : 'Sahkan bahawa bayaran balik telah dibuat secara manual?';
              UI.confirm('Sahkan tindakan', txt, () => run(''));
            } else run('');
          });
        });
      }
    });
  }

  function openReview(payId, approve, after) {
    const pay = S.get('payments', payId);
    if (!pay) return UI.toast('Rekod bayaran tidak dijumpai.', 'err');
    UI.modal({
      title: approve ? 'Lulus bayaran' : 'Tolak bayaran',
      size: 'sm',
      body: `
        <p class="small">Tempahan <strong>${esc(pay.bookingId)}</strong> · ${U.rm(pay.amount)} · ${U.fmtDate(pay.paidDate)}</p>
        <p class="small muted">Bukti: ${esc(pay.proof.fileName || 'tiada')}. Semak bukti secara manual sebelum mengesahkan. Tindakan ini mengemas kini status tempahan.</p>
        <div class="field"><label for="revNote">Nota semakan ${approve ? '(pilihan)' : '(wajib)'}</label>
          <textarea id="revNote" maxlength="300"></textarea><span class="err" id="revErr"></span></div>`,
      footer: `<button class="btn btn-ghost" type="button" data-modal-close>Batal</button>
               <button class="btn ${approve ? 'btn-success' : 'btn-danger'}" type="button" id="revGo">${approve ? 'Sahkan lulus' : 'Sahkan tolak'}</button>`,
      onOpen: (el, close) => {
        el.querySelector('#revGo').addEventListener('click', () => {
          const note = el.querySelector('#revNote').value.trim();
          if (!approve && !note) { el.querySelector('#revErr').textContent = 'Sila nyatakan sebab penolakan.'; return; }
          try {
            E.reviewPayment(payId, approve, note);
            UI.toast(approve ? 'Bayaran diluluskan.' : 'Bayaran ditolak.', approve ? 'ok' : 'warn');
            close();
            if (after) after();
          } catch (err) { UI.toast(err.message, 'err'); }
        });
      }
    });
  }

  function openManualBooking() {
    const t = U.todayIso();
    UI.modal({
      title: 'Tempahan manual',
      size: 'lg',
      body: `
        <p class="small muted">Untuk tempahan walk-in, WhatsApp atau telefon. Malam akan ditahan secara serentak dan tidak boleh bertindih dengan tempahan atau tarikh disekat.</p>
        <form id="manForm" novalidate>
          <div class="form-grid">
            <div class="field"><label for="mCi">Check-in</label><input type="date" id="mCi" min="${t}" required></div>
            <div class="field"><label for="mCo">Check-out</label><input type="date" id="mCo" min="${t}" required></div>
            <div class="field"><label for="mAd">Dewasa</label><input type="number" id="mAd" min="1" value="2" required></div>
            <div class="field"><label for="mCh">Kanak-kanak</label><input type="number" id="mCh" min="0" value="0"></div>
            <div class="field"><label for="mName">Nama tetamu</label><input type="text" id="mName" required></div>
            <div class="field"><label for="mPhone">Telefon</label><input type="tel" id="mPhone" placeholder="012-3456789"></div>
            <div class="field"><label for="mEmail">E-mel <span class="muted">(pilihan)</span></label><input type="email" id="mEmail"></div>
            <div class="field"><label for="mSrc">Sumber</label>
              <select id="mSrc">${opts(['Walk-in', 'WhatsApp', 'Telefon', 'Lain'], 'Walk-in')}</select></div>
            <div class="field span-2"><label for="mStatus">Status awal</label>
              <select id="mStatus">${opts([['Awaiting Payment', 'Menunggu bayaran'], ['Confirmed', 'Disahkan (pembayaran diuruskan luar sistem)']], 'Awaiting Payment')}</select>
              <span class="hint">Jika "Disahkan", pastikan bayaran telah diterima dan direkodkan dengan betul.</span></div>
            <div class="field span-2"><label for="mReq">Nota / permintaan</label><textarea id="mReq" maxlength="500"></textarea></div>
          </div>
          <div class="alert alert-warn small" id="mErr" style="display:none"></div>
        </form>`,
      footer: `<button class="btn btn-ghost" type="button" data-modal-close>Batal</button>
               <button class="btn btn-primary" type="submit" form="manForm">Simpan tempahan</button>`,
      onOpen: (el, close) => {
        el.querySelector('#manForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const err = el.querySelector('#mErr');
          const name = el.querySelector('#mName').value.trim();
          const phone = el.querySelector('#mPhone').value.trim();
          const email = el.querySelector('#mEmail').value.trim();
          const problems = [];
          if (name.length < 2) problems.push('Nama tetamu diperlukan.');
          if (phone && !U.phoneOk(phone)) problems.push('Nombor telefon tidak sah.');
          if (email && !U.emailOk(email)) problems.push('E-mel tidak sah.');
          if (problems.length) { err.style.display = ''; err.innerHTML = problems.join('<br>'); return; }
          try {
            const b = E.createBooking({
              checkIn: el.querySelector('#mCi').value,
              checkOut: el.querySelector('#mCo').value,
              adults: el.querySelector('#mAd').value,
              children: el.querySelector('#mCh').value || 0,
              requests: el.querySelector('#mReq').value,
              guest: { name, phone, email, terms: true, whatsapp: false }
            }, { status: el.querySelector('#mStatus').value, source: el.querySelector('#mSrc').value });
            UI.toast('Tempahan ' + b.id + ' disimpan.', 'ok');
            close();
            route();
          } catch (ex) {
            err.style.display = '';
            err.textContent = ex.message;
          }
        });
      }
    });
  }

  /* ---------------- Kalendar ---------------- */

  function renderCalendar() {
    const t = U.todayIso();
    if (!A.cal) { const d = U.parseIso(t); A.cal = { y: d.getUTCFullYear(), m: d.getUTCMonth() }; }
    const { y, m } = A.cal;
    const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const first = `${y}-${U.pad(m + 1)}-01`;
    const endEx = U.isoOf(new Date(Date.UTC(y, m + 1, 1)));
    const occ = E.occupancy(first, endEx);
    const offset = new Date(Date.UTC(y, m, 1)).getUTCDay();
    const wk = ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'];

    let cells = wk.map((w) => `<div class="cal-dow">${w}</div>`).join('');
    for (let i = 0; i < offset; i++) cells += '<span class="cal-dow-pad"></span>';
    for (let d = 1; d <= days; d++) {
      const iso = `${y}-${U.pad(m + 1)}-${U.pad(d)}`;
      const o = occ.get(iso);
      const past = iso < t;
      let cls = ''; let lbl = '';
      if (past) cls = 'is-past';
      else if (o && o.type === 'booked') { cls = 'is-booked'; lbl = shortRef(o.ref); }
      else if (o && o.type === 'hold') { cls = 'is-hold'; lbl = 'Tahanan'; }
      else if (o && o.type === 'blocked') { cls = 'is-blocked'; lbl = 'Disekat'; }
      else lbl = 'Tersedia';
      if (iso === t) cls += ' is-today';
      cells += `<button type="button" class="cal-day ${cls}" data-day="${iso}" data-type="${o ? o.type : 'free'}" data-ref="${esc(o ? o.ref : '')}"
        ${past ? 'disabled' : ''} aria-label="${U.fmtDate(iso)}: ${esc(lbl)}">${d}<small>${esc(lbl)}</small></button>`;
    }

    const monthTitle = U.monthLabel(y, m);
    return `
      <div class="page-actions">
        <div class="legend">
          <span><i class="swatch sw-avail"></i>Tersedia</span>
          <span><i class="swatch sw-booked"></i>Ditempah</span>
          <span><i class="swatch sw-hold"></i>Tahanan</span>
          <span><i class="swatch sw-block"></i>Disekat</span>
        </div>
        <button class="btn btn-gold btn-sm" type="button" data-action="new-booking">${ic('plus')} Tempahan manual</button>
      </div>
      <section class="card">
        <div class="card-head">
          <div style="display:flex;gap:.5rem;align-items:center">
            <button class="icon-btn" type="button" data-cal-nav="-1" aria-label="Bulan sebelumnya">${ic('left')}</button>
            <h3 style="min-width:12rem;text-align:center">${esc(monthTitle)}</h3>
            <button class="icon-btn" type="button" data-cal-nav="1" aria-label="Bulan seterusnya">${ic('right')}</button>
          </div>
          <button class="btn btn-ghost btn-sm" type="button" data-cal-nav="0">Hari ini</button>
        </div>
        <div class="cal-grid" role="grid" aria-label="${esc(monthTitle)}">${cells}</div>
        <p class="small muted section-gap">Klik tarikh kosong untuk <strong>menyekat</strong> (contoh: penyelenggaraan). Klik tarikh yang disekat untuk membuka semula. Klik tempahan untuk melihat butirannya.</p>
      </section>`;
  }

  function onCalDay(iso, type, ref) {
    if (type === 'booked' || type === 'hold') return openBooking(ref);
    if (type === 'blocked') {
      E.unblockDate(iso);
      UI.toast('Tarikh ' + U.fmtDate(iso) + ' dibuka semula.', 'ok');
    } else {
      try {
        E.blockDate(iso, 'Disekat oleh pemilik');
        UI.toast('Tarikh ' + U.fmtDate(iso) + ' disekat.', 'ok');
      } catch (err) { UI.toast(err.message, 'err'); return; }
    }
    route();
  }

  /* ---------------- Tetamu ---------------- */

  function guestRows() {
    const q = A.guest.q.trim().toLowerCase();
    const notes = {};
    S.all('guests').forEach((g) => { notes[g.id] = g; });
    const map = new Map();
    const paidBy = {};
    S.all('payments').forEach((p) => { if (p.status === 'Paid') paidBy[p.bookingId] = (paidBy[p.bookingId] || 0) + p.amount; });
    S.all('bookings').forEach((b) => {
      if (['Cancelled', 'Expired'].includes(b.bookingStatus)) return;
      const key = phoneKey(b.customer.phone) || b.customer.email || b.id;
      const row = map.get(key) || { key, name: b.customer.name, phone: b.customer.phone, email: b.customer.email, count: 0, spend: 0, last: '', demo: false };
      row.count++;
      row.spend += paidBy[b.id] || 0;
      if (b.stay.checkOut > row.last) row.last = b.stay.checkOut;
      if (b.isDemo) row.demo = true;
      row.name = b.customer.name || row.name;
      map.set(key, row);
    });
    return [...map.values()]
      .map((r) => ({ ...r, notes: notes[r.key] ? notes[r.key].notes : '' }))
      .filter((r) => !q || [r.name, r.phone, r.email].join(' ').toLowerCase().includes(q))
      .sort((a, b) => b.last.localeCompare(a.last));
  }

  function renderGuests() {
    return `
      <div class="page-actions"><p class="muted">Rekod tetamu dibina daripada tempahan. Data peribadi hanya dipaparkan kepada kakitangan yang dibenarkan.</p></div>
      <section class="card">
        <div class="toolbar"><div class="field search"><label for="gQ">Cari tetamu</label>
          <input type="search" id="gQ" data-guest="q" value="${esc(A.guest.q)}" placeholder="Nama, telefon atau e-mel"></div></div>
        <div id="gTable"></div>
      </section>`;
  }

  function refreshGuestTable() {
    const el = $('#gTable');
    if (!el) return;
    const rows = guestRows();
    if (!rows.length) { el.innerHTML = empty('users', 'Belum ada tetamu. Rekod akan muncul selepas tempahan pertama.'); return; }
    el.innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Nama</th><th>Telefon</th><th>E-mel</th><th class="num">Tempahan</th><th class="num">Jumlah diluluskan</th><th>Penginapan terakhir</th><th></th></tr></thead>
      <tbody>${rows.map((r) => `<tr>
        <td><strong>${esc(r.name)}</strong>${r.demo ? ' ' + tagDemo() : ''}${r.notes ? `<div class="small muted">${esc(r.notes).slice(0, 60)}</div>` : ''}</td>
        <td>${esc(r.phone)}</td><td class="small">${esc(r.email)}</td>
        <td class="num">${r.count}</td><td class="num amount">${U.rm(r.spend)}</td>
        <td>${U.fmtDate(r.last)}</td>
        <td><button class="btn btn-ghost btn-sm" type="button" data-guest-notes="${esc(r.key)}">Nota</button></td>
      </tr>`).join('')}</tbody></table></div>`;
  }

  function openGuestNotes(key) {
    const row = guestRows().find((r) => r.key === key);
    if (!row) return;
    UI.modal({
      title: 'Nota tetamu · ' + row.name,
      size: 'sm',
      body: `<form id="gnForm"><div class="field"><label for="gnText">Nota dalaman (hanya untuk kakitangan)</label><textarea id="gnText" maxlength="500">${esc(row.notes)}</textarea></div></form>`,
      footer: '<button class="btn btn-ghost" type="button" data-modal-close>Batal</button><button class="btn btn-primary" type="submit" form="gnForm">Simpan</button>',
      onOpen: (el, close) => {
        el.querySelector('#gnForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const prev = S.get('guests', key) || { id: key, name: row.name, phone: row.phone, email: row.email };
          S.put('guests', { ...prev, notes: el.querySelector('#gnText').value.trim() });
          UI.toast('Nota disimpan.', 'ok');
          close();
          route();
        });
      }
    });
  }

  /* ---------------- Hartanah ---------------- */

  function renderProperties() {
    const p = S.settings().property;
    const fac = (p.facilities || []).join('\n');
    const e = P.effective(S.settings());
    const demoNote = e.demo && p.maxGuests === null ? `<div class="alert alert-info small">${ic('alert')}<span>Kapasiti belum diisi. Laman tetamu menggunakan nilai contoh (${e.maxGuests} tetamu) dalam mod DEMO sahaja.</span></div>` : '';
    return `
      <div class="page-actions"><p class="muted">Maklumat ini dipaparkan kepada tetamu. Medan yang belum diisi kekal sebagai placeholder.</p></div>
      ${demoNote}
      <form class="card section-gap" id="propForm" novalidate>
        <fieldset class="form-section">
          <legend>Maklumat asas</legend>
          <div class="form-grid">
            <div class="field"><label for="pName">Nama hartanah</label><input id="pName" name="name" value="${esc(p.name)}" required></div>
            <div class="field"><label for="pType">Jenis</label><select id="pType" name="type">${opts(['Seluruh rumah (entire property)', 'Bilik', 'Villa', 'Chalet'], p.type)}</select></div>
            <div class="field span-2"><label for="pDesc">Penerangan</label><textarea id="pDesc" name="description" rows="5">${esc(p.description)}</textarea>
              <span class="hint">Biarkan kosong jika belum tersedia. Jangan isi dengan maklumat yang tidak disahkan.</span></div>
          </div>
        </fieldset>

        <fieldset class="form-section">
          <legend>Lokasi</legend>
          <div class="form-grid">
            <div class="field span-2"><label for="pAddr">Alamat penuh ${p.address ? '' : tagPh()}</label><textarea id="pAddr" name="address">${esc(p.address)}</textarea></div>
            <div class="field"><label for="pLat">Latitud</label><input id="pLat" name="lat" type="number" step="any" min="-90" max="90" value="${p.lat ?? ''}"></div>
            <div class="field"><label for="pLng">Longitud</label><input id="pLng" name="lng" type="number" step="any" min="-180" max="180" value="${p.lng ?? ''}"></div>
            <div class="field span-2"><label for="pMaps">Pautan Google Maps</label><input id="pMaps" name="mapsUrl" type="url" value="${esc(p.mapsUrl)}" placeholder="https://maps.google.com/..."></div>
          </div>
        </fieldset>

        <fieldset class="form-section">
          <legend>Kapasiti & bilik</legend>
          <div class="form-grid">
            <div class="field"><label for="pMax">Kapasiti maksimum (tetamu)</label><input id="pMax" name="maxGuests" type="number" min="1" value="${p.maxGuests ?? ''}"></div>
            <div class="field"><label for="pBed">Bilik tidur</label><input id="pBed" name="bedrooms" type="number" min="0" value="${p.bedrooms ?? ''}"></div>
            <div class="field"><label for="pBath">Bilik air</label><input id="pBath" name="bathrooms" type="number" min="0" value="${p.bathrooms ?? ''}"></div>
            <div class="field"><label for="pUnits">Bilangan unit</label><input id="pUnits" value="${esc(p.units || 1)}" disabled><span class="hint">Sistem sedia untuk berbilang hartanah melalui propertyId. Versi ini mengurus satu unit.</span></div>
          </div>
        </fieldset>

        <fieldset class="form-section">
          <legend>Kemudahan & masa</legend>
          <div class="form-grid">
            <div class="field span-2"><label for="pFac">Kemudahan (satu baris satu item)</label><textarea id="pFac" name="facilities" rows="5">${esc(fac)}</textarea></div>
            <div class="field"><label for="pIn">Waktu check-in</label><input id="pIn" name="checkIn" type="time" value="${esc(p.checkIn)}" required></div>
            <div class="field"><label for="pOut">Waktu check-out</label><input id="pOut" name="checkOut" type="time" value="${esc(p.checkOut)}" required></div>
          </div>
        </fieldset>

        <fieldset class="form-section">
          <legend>Operasi & keselamatan</legend>
          <div class="form-grid">
            <div class="field span-2"><label for="pRules">Peraturan rumah</label><textarea id="pRules" name="houseRules">${esc(p.houseRules)}</textarea></div>
            <div class="field"><label for="pEmerg">Hubungan kecemasan (kakitangan)</label><input id="pEmerg" name="emergencyContact" value="${esc(p.emergencyContact)}"></div>
            <div class="field"><label for="pWifi">Maklumat WiFi</label><input id="pWifi" name="wifi" value="${esc(p.wifi)}"><span class="hint">Hanya dihantar kepada tetamu yang disahkan (Phase 5).</span></div>
          </div>
        </fieldset>

        <div class="form-actions"><button class="btn btn-primary btn-lg" type="submit">Simpan maklumat hartanah</button></div>
      </form>`;
  }

  function saveProperty(form) {
    const f = new FormData(form);
    const g = (k) => String(f.get(k) || '').trim();
    const intOrNull = (k, min) => {
      const v = g(k);
      if (v === '') return null;
      const n = Number(v);
      return Number.isInteger(n) && n >= min ? n : NaN;
    };
    const numOrNull = (k, min, max) => {
      const v = g(k);
      if (v === '') return null;
      const n = Number(v);
      return !isNaN(n) && n >= min && n <= max ? n : NaN;
    };
    const timeOk = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
    const out = {
      name: g('name'),
      type: g('type'),
      description: g('description'),
      address: g('address'),
      lat: numOrNull('lat', -90, 90),
      lng: numOrNull('lng', -180, 180),
      mapsUrl: g('mapsUrl'),
      maxGuests: intOrNull('maxGuests', 1),
      bedrooms: intOrNull('bedrooms', 0),
      bathrooms: intOrNull('bathrooms', 0),
      facilities: g('facilities').split('\n').map((x) => x.trim()).filter(Boolean),
      checkIn: g('checkIn'),
      checkOut: g('checkOut'),
      houseRules: g('houseRules'),
      emergencyContact: g('emergencyContact'),
      wifi: g('wifi')
    };
    const errs = [];
    if (!out.name) errs.push('Nama hartanah diperlukan.');
    ['lat', 'lng', 'maxGuests', 'bedrooms', 'bathrooms'].forEach((k) => { if (Number.isNaN(out[k])) errs.push('Nilai ' + k + ' tidak sah.'); });
    if (out.mapsUrl && !/^https?:\/\//.test(out.mapsUrl)) errs.push('Pautan Google Maps mesti bermula dengan https://');
    if (!timeOk(out.checkIn) || !timeOk(out.checkOut)) errs.push('Format waktu mesti HH:MM.');
    if (errs.length) { UI.toast(errs[0], 'warn'); return; }
    const s = S.settings();
    S.setSettings({ property: { ...s.property, ...out } });
    S.audit('Maklumat hartanah dikemas kini', out.name, s.property.id);
    UI.toast('Maklumat hartanah disimpan.', 'ok');
    route();
  }

  /* ---------------- Harga ---------------- */

  function parseSchool(text) {
    const out = [];
    const bad = [];
    text.split('\n').map((x) => x.trim()).filter(Boolean).forEach((line) => {
      const m = line.match(/(\d{4}-\d{2}-\d{2})\s*(?:to|hingga|-|ke)\s*(\d{4}-\d{2}-\d{2})/i);
      if (m && U.isIso(m[1]) && U.isIso(m[2]) && m[1] <= m[2]) out.push({ from: m[1], to: m[2] });
      else bad.push(line);
    });
    return { out, bad };
  }

  function renderPricing() {
    const s = S.settings();
    const pr = s.pricing;
    const e = P.effective(s);
    const missing = ['weekday', 'weekend', 'holiday', 'school'].filter((k) => pr[k] === null);
    const demoBanner = e.demo && missing.length
      ? `<div class="alert alert-warn small">${ic('alert')}<span>Kadar belum diisi: ${missing.map((k) => esc(LBL_RATE[k])).join(', ')}. Mod DEMO menggunakan <strong>kadar contoh</strong> yang ditanda dengan label DEMO. Gantikan sebelum production.</span></div>`
      : '';

    // Kalendar harga
    const t = U.todayIso();
    const d0 = U.parseIso(t);
    if (!A.priceCal) A.priceCal = { y: d0.getUTCFullYear(), m: d0.getUTCMonth() };
    const { y, m } = A.priceCal;
    const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const offset = new Date(Date.UTC(y, m, 1)).getUTCDay();
    let cells = ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'].map((w) => `<div class="cal-dow">${w}</div>`).join('');
    for (let i = 0; i < offset; i++) cells += '<span></span>';
    for (let dd = 1; dd <= days; dd++) {
      const iso = `${y}-${U.pad(m + 1)}-${U.pad(dd)}`;
      const tier = P.tierFor(iso, e);
      const special = !!pr.specialRates[iso];
      const cls = tier.tier === 'weekday' ? '' : ' is-tier';
      cells += `<button type="button" class="cal-day${cls}${iso < t ? ' is-past' : ''}" style="${special ? 'box-shadow:inset 0 0 0 2px var(--c-gold)' : ''}" data-price-day="${iso}" ${iso < t ? 'disabled' : ''}
        aria-label="${U.fmtDate(iso)}, ${esc(tier.label)}, ${U.rm(tier.rate || 0)}">${dd}<small>${tier.rate ? (tier.rate / 100).toFixed(0) : '—'}</small></button>`;
    }

    const specials = Object.entries(pr.specialRates).sort(([a], [b]) => a.localeCompare(b));
    return `
      <div class="page-actions"><p class="muted">Keutamaan: Tarikh Khas → Cuti Umum → Cuti Sekolah → Hujung Minggu → Hari Biasa. Setiap malam dikira secara berasingan.</p></div>
      ${demoBanner}
      <div class="grid-2 section-gap">
        <div>
          <form class="card" id="ratesForm" novalidate>
            <fieldset class="form-section" style="margin-bottom:0">
              <legend>Kadar asas (RM)</legend>
              <div class="form-grid">
                ${['weekday', 'weekend', 'holiday', 'school'].map((k) => `
                  <div class="field"><label for="r_${k}">${esc(LBL_RATE[k])}</label>
                    <input id="r_${k}" name="${k}" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(U.fromSen(pr[k]))}" placeholder="${e.demo ? 'contoh demo' : 'belum diisi'}">
                    ${pr[k] === null ? `<span class="hint">${tagPh()} ${e.demo ? 'nilai contoh DEMO' : ''}</span>` : ''}</div>`).join('')}
                <div class="field"><label for="r_base">Tetamu termasuk dalam kadar</label><input id="r_base" name="baseGuests" type="number" min="0" value="${pr.baseGuests ?? ''}" placeholder="Belum diisi"></div>
                <div class="field"><label for="r_extra">Caj tetamu tambahan (RM / malam)</label><input id="r_extra" name="extraGuestFee" type="number" min="0" step="0.01" value="${esc(U.fromSen(pr.extraGuestFee))}"></div>
                <div class="field"><label for="r_clean">Yuran pembersihan (RM)</label><input id="r_clean" name="cleaningFee" type="number" min="0" step="0.01" value="${esc(U.fromSen(pr.cleaningFee))}" placeholder="Belum diisi"></div>
                <div class="field"><label for="r_dep">Deposit keselamatan (RM, dipulangkan)</label><input id="r_dep" name="securityDeposit" type="number" min="0" step="0.01" value="${esc(U.fromSen(pr.securityDeposit))}" placeholder="Belum diisi"></div>
                <div class="field"><label for="r_min">Malam minimum</label><input id="r_min" name="minNights" type="number" min="1" value="${pr.minNights || 1}"></div>
                <div class="field"><label for="r_max">Malam maksimum</label><input id="r_max" name="maxNights" type="number" min="1" value="${pr.maxNights ?? ''}" placeholder="Tiada had"></div>
              </div>
              <div class="field"><span class="label">Hari hujung minggu</span>
                <div class="chips">${DAYS.map(([v, lab]) => `<label class="chip" style="display:inline-flex;gap:.35rem"><input type="checkbox" name="weekend" value="${v}" ${pr.weekendDays.includes(v) ? 'checked' : ''}> ${lab}</label>`).join('')}</div>
              </div>
            </fieldset>
            <div class="form-actions"><button class="btn btn-primary" type="submit">Simpan kadar</button></div>
          </form>

          <form class="card section-gap" id="holidayForm" novalidate>
            <fieldset class="form-section" style="margin-bottom:0">
              <legend>Cuti umum &amp; cuti sekolah</legend>
              <div class="field"><label for="hol">Cuti umum (satu tarikh sebaris, format YYYY-MM-DD)</label>
                <textarea id="hol" name="holidays" rows="4">${esc(pr.publicHolidays.join('\n'))}</textarea></div>
              <div class="field"><label for="sch">Cuti sekolah (satu julat sebaris: YYYY-MM-DD to YYYY-MM-DD)</label>
                <textarea id="sch" name="school" rows="4">${esc(pr.schoolRanges.map((r) => r.from + ' to ' + r.to).join('\n'))}</textarea></div>
            </fieldset>
            <div class="form-actions"><button class="btn btn-primary" type="submit">Simpan tarikh</button></div>
          </form>
        </div>

        <section class="card">
          <div class="card-head">
            <h3>Kalendar harga</h3>
            <div style="display:flex;gap:.4rem;align-items:center">
              <button class="icon-btn" type="button" data-price-nav="-1" aria-label="Bulan sebelumnya">${ic('left')}</button>
              <span class="small" style="min-width:8rem;text-align:center">${esc(U.monthLabel(y, m))}</span>
              <button class="icon-btn" type="button" data-price-nav="1" aria-label="Bulan seterusnya">${ic('right')}</button>
            </div>
          </div>
          <div class="cal-grid">${cells}</div>
          <p class="small muted section-gap">Klik tarikh untuk menetapkan <strong>kadar khas</strong>. Nilai kecil di bawah ialah kadar (RM) yang dikira.</p>
          <h4 style="font-family:var(--font-body);font-size:.92rem;margin-top:1rem">Tarikh khas (${specials.length})</h4>
          ${specials.length ? `<ul class="list">${specials.map(([d, v]) => `<li><div><strong>${U.fmtDate(d)}</strong><div class="meta">${esc(v.label || 'Tarikh Khas')} · ${U.rm(v.rate)}</div></div>
            <div style="display:flex;gap:.3rem"><button class="btn btn-ghost btn-sm" type="button" data-price-day="${d}">Edit</button>
            <button class="btn btn-ghost btn-sm" type="button" data-special-del="${d}" aria-label="Padam kadar khas ${d}">${ic('trash')}</button></div></li>`).join('')}</ul>`
            : '<p class="small muted">Belum ada tarikh khas.</p>'}
        </section>
      </div>`;
  }

  const LBL_RATE = { weekday: 'Hari biasa', weekend: 'Hujung minggu', holiday: 'Cuti umum', school: 'Cuti sekolah' };

  function savePricing(form) {
    const f = new FormData(form);
    const errs = [];
    const senOrNull = (k) => {
      const v = String(f.get(k) || '').trim();
      if (v === '') return null;
      const n = Number(v);
      if (isNaN(n) || n < 0) { errs.push(k + ' tidak sah.'); return null; }
      return U.toSen(n);
    };
    const intOrNull = (k, min) => {
      const v = String(f.get(k) || '').trim();
      if (v === '') return null;
      const n = Number(v);
      if (!Number.isInteger(n) || n < min) { errs.push(k + ' tidak sah.'); return null; }
      return n;
    };
    const s = S.settings();
    const pricing = {
      ...s.pricing,
      weekday: senOrNull('weekday'),
      weekend: senOrNull('weekend'),
      holiday: senOrNull('holiday'),
      school: senOrNull('school'),
      baseGuests: intOrNull('baseGuests', 0),
      extraGuestFee: senOrNull('extraGuestFee'),
      cleaningFee: senOrNull('cleaningFee'),
      securityDeposit: senOrNull('securityDeposit'),
      minNights: intOrNull('minNights', 1) || 1,
      maxNights: intOrNull('maxNights', 1),
      weekendDays: f.getAll('weekend').map(Number).sort()
    };
    if (errs.length) { UI.toast(errs[0], 'warn'); return; }
    S.setSettings({ pricing });
    S.audit('Kadar harga dikemas kini', 'Kadar asas & caj', '');
    UI.toast('Kadar disimpan.', 'ok');
    route();
  }

  function saveHolidays(form) {
    const f = new FormData(form);
    const holidays = String(f.get('holidays') || '').split('\n').map((x) => x.trim()).filter(Boolean);
    const bad = holidays.filter((x) => !U.isIso(x));
    const { out: school, bad: badSchool } = parseSchool(String(f.get('school') || ''));
    if (bad.length || badSchool.length) {
      UI.toast('Format tidak sah: ' + [...bad, ...badSchool].slice(0, 2).join(', '), 'warn');
      return;
    }
    const s = S.settings();
    S.setSettings({ pricing: { ...s.pricing, publicHolidays: [...new Set(holidays)].sort(), schoolRanges: school } });
    S.audit('Tarikh cuti dikemas kini', `${holidays.length} cuti umum · ${school.length} julat cuti sekolah`, '');
    UI.toast('Tarikh cuti disimpan.', 'ok');
    route();
  }

  function openSpecial(iso) {
    const s = S.settings();
    const cur = s.pricing.specialRates[iso];
    const e = P.effective(s);
    const base = P.tierFor(iso, e);
    UI.modal({
      title: 'Kadar khas · ' + U.fmtDate(iso),
      size: 'sm',
      body: `<p class="small muted">Kadar asas untuk tarikh ini: <strong>${esc(base.label)}</strong> · ${U.rm(base.rate || 0)}</p>
        <form id="spForm" novalidate>
          <div class="field"><label for="spRate">Kadar khas (RM)</label><input id="spRate" type="number" min="0" step="0.01" required value="${cur ? U.fromSen(cur.rate) : ''}"></div>
          <div class="field"><label for="spLabel">Label</label><input id="spLabel" maxlength="40" value="${esc(cur ? cur.label : 'Tarikh Khas')}"></div>
          <div class="alert alert-warn small" id="spErr" style="display:none"></div>
        </form>`,
      footer: `${cur ? '<button class="btn btn-danger btn-sm" type="button" id="spDel">Padam kadar khas</button>' : ''}
        <button class="btn btn-ghost" type="button" data-modal-close>Batal</button>
        <button class="btn btn-primary" type="submit" form="spForm">Simpan</button>`,
      onOpen: (el, close) => {
        el.querySelector('#spForm').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const rate = Number(el.querySelector('#spRate').value);
          if (isNaN(rate) || rate < 0 || el.querySelector('#spRate').value === '') {
            el.querySelector('#spErr').style.display = ''; el.querySelector('#spErr').textContent = 'Kadar tidak sah.'; return;
          }
          const specialRates = { ...S.settings().pricing.specialRates, [iso]: { rate: U.toSen(rate), label: el.querySelector('#spLabel').value.trim() || 'Tarikh Khas' } };
          S.setSettings({ pricing: { ...S.settings().pricing, specialRates } });
          S.audit('Kadar khas ditetapkan', iso + ' · ' + U.rm(U.toSen(rate)), '');
          UI.toast('Kadar khas disimpan.', 'ok');
          close(); route();
        });
        const del = el.querySelector('#spDel');
        if (del) del.addEventListener('click', () => {
          const specialRates = { ...S.settings().pricing.specialRates };
          delete specialRates[iso];
          S.setSettings({ pricing: { ...S.settings().pricing, specialRates } });
          S.audit('Kadar khas dipadam', iso, '');
          UI.toast('Kadar khas dipadam.', 'ok');
          close(); route();
        });
      }
    });
  }

  /* ---------------- Pembayaran ---------------- */

  function renderPayments() {
    const all = S.all('payments').sort((a, b) => b.createdAt - a.createdAt);
    const tab = A.pay.tab;
    const list = all.filter((p) => tab === 'all' || (tab === 'pending' && p.status === 'Pending') || (tab === 'paid' && p.status === 'Paid') || (tab === 'failed' && p.status === 'Failed'));
    const counts = { pending: all.filter((p) => p.status === 'Pending').length, all: all.length, paid: all.filter((p) => p.status === 'Paid').length, failed: all.filter((p) => p.status === 'Failed').length };
    const tabs = [['pending', 'Menunggu semakan'], ['paid', 'Diluluskan'], ['failed', 'Ditolak'], ['all', 'Semua']];
    return `
      <div class="page-actions"><p class="muted">Semak bukti DuitNow QR secara manual. Pengesahan automatik gateway akan disediakan pada Phase 4.</p></div>
      <div class="alert alert-info small section-gap">${ic('alert')}<span>Muat naik bukti tidak mengesahkan pembayaran. Hanya semakan manual oleh kakitangan yang mengemas kini status tempahan.</span></div>
      <div class="tabs" role="tablist" style="margin-top:1rem">${tabs.map(([k, l]) => `<button class="tab" role="tab" type="button" aria-selected="${tab === k}" data-pay-tab="${k}">${l} <span class="small muted">(${counts[k]})</span></button>`).join('')}</div>
      ${list.length ? list.map((p) => {
        const b = S.get('bookings', p.bookingId);
        return `<div class="pay-card">
          <div class="pay-card-head">
            <div><strong class="amount">${U.rm(p.amount)}</strong> <span class="small muted">· ${esc(p.bookingId)}</span> ${isDemoRecord(p) ? tagDemo() : ''}</div>
            ${payBadge(p.status === 'Paid' ? 'Paid' : p.status === 'Failed' ? 'Failed' : 'Pending')}
          </div>
          <div class="small muted">${esc(b ? b.customer.name : '—')} · ${esc(p.method)} · tarikh bayaran ${U.fmtDate(p.paidDate)} · dihantar ${U.fmtDateTime(p.createdAt)}</div>
          <div class="small">Bukti: ${esc(p.proof.fileName || 'tiada')} ${p.proof.fileSize ? '(' + Math.round(p.proof.fileSize / 1024) + ' KB)' : ''}</div>
          ${p.note ? `<div class="small">Nota pelanggan: ${esc(p.note)}</div>` : ''}
          ${p.reviewNote ? `<div class="small">Nota semakan: ${esc(p.reviewNote)}</div>` : ''}
          <div class="actions">
            ${b ? `<button class="btn btn-ghost btn-sm" type="button" data-open="${esc(p.bookingId)}">Buka tempahan</button>` : ''}
            ${p.status === 'Pending' ? `<button class="btn btn-success btn-sm" type="button" data-mpay="${esc(p.id)}" data-ok="1">${ic('check')} Lulus</button>
            <button class="btn btn-danger btn-sm" type="button" data-mpay="${esc(p.id)}" data-ok="0">Tolak</button>` : ''}
          </div>
        </div>`;
      }).join('') : empty('wallet', tab === 'pending' ? 'Tiada bukti yang menunggu semakan.' : 'Tiada rekod dalam senarai ini.')}`;
  }

  /* ---------------- Galeri ---------------- */

  function renderGallery() {
    const all = S.all('gallery').sort((a, b) => (a.order || 0) - (b.order || 0));
    const cat = A.gal.cat;
    const list = cat ? all.filter((g) => g.category === cat) : all;
    const counts = {};
    C.galleryCategories.forEach((c) => { counts[c] = all.filter((g) => g.category === c).length; });
    return `
      <div class="page-actions">
        <p class="muted">Gambar disimpan di Cloudinary (Phase 5). Mod DEMO hanya menyimpan metadata dalam pelayar.</p>
        <div class="field" style="margin:0;min-width:200px"><label for="galCat">Kategori</label>
          <select id="galCat" data-gal-cat>${opts([['', 'Semua kategori'], ...C.galleryCategories.map((c) => [c, `${c} (${counts[c]})`])], cat)}</select></div>
      </div>
      <div class="grid-2 section-gap">
        <section class="card">
          <div class="card-head"><h3>Gambar (${list.length})</h3><span class="small muted">Isih mengikut susunan tetamu lihat</span></div>
          ${list.length ? `<div class="gal-grid">${list.map((g, i) => `
            <article class="gal-item">
              <div class="gal-thumb">${g.url ? `<img src="${esc(g.url)}" alt="${esc(g.title)}">` : `<div class="placeholder-box" style="height:100%;border-radius:0;border:0">${esc(g.category)}<br><small>belum dimuat naik</small></div>`}</div>
              <div class="gal-meta">
                <div><strong>${esc(g.title)}</strong><div class="small muted">${esc(g.category)}${g.description ? ' · ' + esc(g.description) : ''}</div></div>
                <div class="status-stack">${g.cover ? badge('Utama', 'ok') : ''}${g.visible === false ? badge('Disembunyi', 'mute') : badge('Papar', 'info')}${g.status === 'pending-upload' ? badge('Menunggu Cloudinary', 'warn') : ''}</div>
                <div class="gal-actions">
                  <button class="btn btn-ghost btn-sm" type="button" data-gal="cover" data-id="${esc(g.id)}">Jadikan utama</button>
                  <button class="btn btn-ghost btn-sm" type="button" data-gal="toggle" data-id="${esc(g.id)}">${g.visible === false ? 'Papar' : 'Sembunyi'}</button>
                  <button class="icon-btn" type="button" data-gal="up" data-id="${esc(g.id)}" ${i === 0 ? 'disabled' : ''} aria-label="Naik">${ic('up')}</button>
                  <button class="icon-btn" type="button" data-gal="down" data-id="${esc(g.id)}" ${i === list.length - 1 ? 'disabled' : ''} aria-label="Turun">${ic('down')}</button>
                  <button class="icon-btn" type="button" data-gal="edit" data-id="${esc(g.id)}" aria-label="Edit">${ic('edit')}</button>
                  <button class="icon-btn" type="button" data-gal="delete" data-id="${esc(g.id)}" aria-label="Padam">${ic('trash')}</button>
                </div>
              </div>
            </article>`).join('')}</div>`
            : empty('image', 'Tiada gambar. Laman tetamu memaparkan placeholder sehingga gambar dimuat naik.')}
        </section>

        <form class="card" id="galForm" novalidate>
          <h3>Muat naik gambar</h3>
          <div class="field"><label for="gTitle">Tajuk</label><input id="gTitle" name="title" maxlength="80" required></div>
          <div class="field"><label for="gCat">Kategori</label><select id="gCat" name="category">${opts(C.galleryCategories, C.galleryCategories[0])}</select></div>
          <div class="field"><label for="gDesc">Penerangan (pilihan)</label><input id="gDesc" name="description" maxlength="140"></div>
          <div class="field"><label for="gFile">Fail gambar (JPG, PNG atau WEBP, maks 5MB)</label><input id="gFile" name="file" type="file" accept="image/jpeg,image/png,image/webp"></div>
          <div class="form-actions"><button class="btn btn-primary" type="submit">Simpan metadata</button></div>
          <p class="small muted">Dalam mod DEMO, fail hanya dicatat namanya. Muat naik sebenar, pemampatan dan thumbnail dibuat melalui Cloudinary (Phase 5).</p>
        </form>
      </div>`;
  }

  function saveGalleryUpload(form) {
    const f = new FormData(form);
    const title = String(f.get('title') || '').trim();
    const file = f.get('file');
    if (!title) return UI.toast('Tajuk gambar diperlukan.', 'warn');
    if (file && file.name) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return UI.toast('Format gambar tidak disokong.', 'warn');
      if (file.size > 5 * 1024 * 1024) return UI.toast('Saiz fail melebihi 5MB.', 'warn');
    }
    const all = S.all('gallery');
    const order = all.length ? Math.max(...all.map((g) => g.order || 0)) + 1 : 1;
    const category = String(f.get('category'));
    const isFirst = !all.some((g) => g.category === category);
    S.put('gallery', {
      id: U.uid('gal'),
      title,
      category,
      description: String(f.get('description') || '').trim(),
      url: '',
      fileName: file && file.name ? file.name : '',
      status: 'pending-upload',
      visible: true,
      cover: isFirst,
      order,
      isDemo: C.mode === 'DEMO'
    });
    S.audit('Gambar ditambah (metadata)', title + ' · ' + category, '');
    UI.toast('Metadata gambar disimpan.', 'ok');
    route();
  }

  function galleryAction(act, id) {
    const g = S.get('gallery', id);
    if (!g) return;
    const all = S.all('gallery');
    if (act === 'cover') {
      all.filter((x) => x.category === g.category).forEach((x) => S.put('gallery', { ...x, cover: x.id === id }));
      UI.toast('Gambar utama ditetapkan untuk ' + g.category + '.', 'ok');
    } else if (act === 'toggle') {
      S.put('gallery', { ...g, visible: g.visible === false });
    } else if (act === 'up' || act === 'down') {
      const sorted = all.sort((a, b) => (a.order || 0) - (b.order || 0));
      const i = sorted.findIndex((x) => x.id === id);
      const j = act === 'up' ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= sorted.length) return;
      const a = sorted[i]; const b = sorted[j];
      S.put('gallery', { ...a, order: b.order || j + 1 });
      S.put('gallery', { ...b, order: a.order || i + 1 });
    } else if (act === 'edit') {
      return UI.modal({
        title: 'Edit gambar',
        size: 'sm',
        body: `<form id="geForm"><div class="field"><label for="geT">Tajuk</label><input id="geT" value="${esc(g.title)}" maxlength="80"></div>
          <div class="field"><label for="geC">Kategori</label><select id="geC">${opts(C.galleryCategories, g.category)}</select></div>
          <div class="field"><label for="geD">Penerangan</label><input id="geD" value="${esc(g.description || '')}" maxlength="140"></div></form>`,
        footer: '<button class="btn btn-ghost" type="button" data-modal-close>Batal</button><button class="btn btn-primary" type="submit" form="geForm">Simpan</button>',
        onOpen: (el, close) => el.querySelector('#geForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const t = el.querySelector('#geT').value.trim();
          if (!t) return UI.toast('Tajuk diperlukan.', 'warn');
          S.put('gallery', { ...g, title: t, category: el.querySelector('#geC').value, description: el.querySelector('#geD').value.trim() });
          close(); route();
        })
      });
    } else if (act === 'delete') {
      return UI.confirm('Padam gambar', `Padam "${g.title}"? Metadata akan dibuang. Fail Cloudinary (Phase 5) juga perlu dibersihkan.`, () => {
        S.del('gallery', id);
        S.audit('Gambar dipadam', g.title, id);
        route();
      });
    }
    route();
  }

  /* ---------------- Virello Connect (WhatsApp) ---------------- */

  function renderWhatsApp() {
    const s = S.settings();
    const ev = s.notifications.events || {};
    const tpl = { ...C.defaultTemplates, ...(s.notifications.templates || {}) };
    return `
      <div class="page-actions"><p class="muted">Konfigurasi automasi WhatsApp melalui Fonnte. Token API disimpan di Cloud Functions, bukan di pelayar.</p>
        <span class="phase-chip">Phase 5</span></div>
      <div class="alert alert-warn small">${ic('alert')}<span>Penghantaran WhatsApp belum disambung. Butang hantar dan log penghantaran akan aktif selepas integrasi Fonnte dibuat melalui Cloud Functions.</span></div>

      <form class="card section-gap" id="connectForm" novalidate>
        <div class="card-head"><h3>Tetapan Fonnte</h3>${badge('Belum disambung', 'mute')}</div>
        <label class="switch"><input type="checkbox" name="fonnteEnabled" ${s.integrations.fonnteEnabled ? 'checked' : ''} disabled><span class="track"></span><span>Aktifkan automasi WhatsApp (selepas disambung)</span></label>
        <p class="small muted">Token Fonnte dimasukkan dalam konfigurasi Cloud Functions. Jangan tampal token di sini.</p>

        <h4 style="font-family:var(--font-body);font-size:.95rem;margin-top:1.2rem">Peristiwa automatik &amp; templat</h4>
        <p class="tpl-vars small">Pembolehubah: <code>{nama}</code> <code>{id}</code> <code>{ci}</code> <code>{co}</code> <code>{jumlah}</code></p>
        <div class="table-wrap"><table class="event-table">
          <thead><tr><th>Peristiwa &amp; templat</th><th>Aktif</th></tr></thead>
          <tbody>${C.notificationEvents.map((e) => `
            <tr><td>
                <strong>${esc(e.label)}</strong>
                <div class="field tpl-field" style="margin:.5rem 0 0"><textarea name="tpl_${e.key}" aria-label="Templat ${esc(e.label)}">${esc(tpl[e.key] || '')}</textarea></div>
              </td>
              <td><label class="switch"><input type="checkbox" name="ev_${e.key}" ${ev[e.key] ? 'checked' : ''}><span class="track"></span><span class="sr-only">Aktifkan ${esc(e.label)}</span></label></td>
            </tr>`).join('')}</tbody>
        </table></div>
        <div class="form-actions"><button class="btn btn-primary" type="submit">Simpan templat &amp; peristiwa</button></div>
      </form>

      <div class="grid-2 section-gap">
        <section class="card placeholder-module">
          <div class="big-ic">${ic('message')}</div>
          <h3>Hantar mesej manual</h3>
          <p class="muted small">Pilih tetamu dan templat, kemudian hantar. Rekod masa dan status akan dicatat.</p>
          <button class="btn btn-ghost" type="button" disabled>Hantar (belum disambung)</button>
        </section>
        <section class="card placeholder-module">
          <div class="big-ic">${ic('list')}</div>
          <h3>Log penghantaran</h3>
          <p class="muted small">Akan merekodkan jenis mesej, rujukan tempahan, masa, status dan cubaan semula.</p>
          <ul>
            <li>Cubaan semula automatik &amp; ralat log</li>
            <li>Pencegahan pendua</li>
            <li>Kegagalan WhatsApp tidak membatalkan tempahan</li>
          </ul>
        </section>
      </div>`;
  }

  function saveWhatsApp(form) {
    const f = new FormData(form);
    const events = {};
    const templates = {};
    C.notificationEvents.forEach((e) => {
      events[e.key] = f.get('ev_' + e.key) === 'on';
      templates[e.key] = String(f.get('tpl_' + e.key) || '').trim();
    });
    S.setSettings({ notifications: { events, templates } });
    S.audit('Templat WhatsApp dikemas kini', 'Peristiwa & templat', '');
    UI.toast('Templat disimpan. Penghantaran belum aktif.', 'ok');
    route();
  }

  /* ---------------- Housekeeping ---------------- */

  function renderHousekeeping() {
    const p = S.settings().property;
    const hk = S.get('housekeeping', p.id || 'main-property') || { status: 'Ready' };
    const t = U.todayIso();
    const nextIn = S.all('bookings').filter((b) => b.bookingStatus === 'Confirmed' && b.stay.checkIn >= t)
      .sort((a, b) => a.stay.checkIn.localeCompare(b.stay.checkIn))[0];
    const kind = { Ready: 'ok', 'Cleaning Required': 'warn', 'Cleaning in Progress': 'info', 'Inspection Required': 'info', 'Maintenance Required': 'bad' };
    return `
      <div class="page-actions"><p class="muted">Selepas check-out, rumah ditanda <strong>Cleaning Required</strong>. Tandakan <strong>Ready</strong> hanya selepas pembersihan dan pemeriksaan selesai.</p></div>
      <div class="hk-grid">
        <section class="hk-card">
          <div class="card-head" style="margin:0"><h3>${esc(p.name)}</h3>${badge(hk.status, kind[hk.status] || 'mute')}</div>
          <div class="field" style="margin:0"><label for="hkStatus">Status semasa</label>
            <select id="hkStatus" data-hk="${esc(p.id || 'main-property')}">${opts(HK_STATUSES, hk.status)}</select></div>
          <p class="small muted">Tempahan seterusnya: ${nextIn ? `${esc(nextIn.id)} · check-in ${U.fmtDate(nextIn.stay.checkIn)}` : 'tiada'}.
            ${nextIn && hk.status !== 'Ready' ? '<strong style="color:var(--c-booked)">Rumah belum sedia untuk tetamu seterusnya.</strong>' : ''}</p>
        </section>
      </div>
      <div class="grid-2 section-gap">
        <section class="card placeholder-module">
          <div class="big-ic">${ic('tool')}</div>
          <h3>Log penyelenggaraan</h3>
          <p class="muted small">Isu, keutamaan, petugas, kos dan tarikh siap.</p>
          <span class="phase-chip">Phase 6</span>
        </section>
        <section class="card">
          <h3>Aliran selepas check-out</h3>
          <ol class="small" style="padding-left:1.1rem;line-height:1.9">
            <li>Rekod check-out (Tempahan → Rekod check-out)</li>
            <li>Status berubah kepada <em>Cleaning Required</em></li>
            <li>Kemas kini: Cleaning in Progress → Inspection Required</li>
            <li>Tanda <em>Ready</em> untuk membenarkan tempahan seterusnya</li>
          </ol>
        </section>
      </div>`;
  }

  /* ---------------- Ulasan ---------------- */

  function renderReviews() {
    const list = S.all('reviews').sort((a, b) => b.createdAt - a.createdAt);
    return `
      <div class="page-actions"><p class="muted">Ulasan hanya boleh dihantar oleh tetamu yang telah selesai menginap melalui pautan token unik (Phase 6). Ulasan palsu tidak dicipta.</p></div>
      ${list.length ? `<div class="table-wrap"><table>
        <thead><tr><th>Tarikh</th><th>Tetamu</th><th>Rating</th><th>Ulasan</th><th>Status</th><th></th></tr></thead>
        <tbody>${list.map((r) => `<tr>
          <td>${U.fmtDate(r.stayDate || '')}</td><td>${esc(r.guestName || '—')}</td><td>${r.rating}/5</td>
          <td class="small">${esc(r.comment)}</td><td>${badge(r.status, r.status === 'approved' ? 'ok' : 'mute')}</td>
          <td style="white-space:nowrap">
            <button class="btn btn-success btn-sm" type="button" data-review-act="approved" data-id="${esc(r.id)}">Lulus</button>
            <button class="btn btn-ghost btn-sm" type="button" data-review-act="hidden" data-id="${esc(r.id)}">Sembunyi</button>
          </td></tr>`).join('')}</tbody></table></div>`
        : `<section class="card">${empty('star', 'Belum ada ulasan. Ulasan akan muncul di sini untuk diluluskan sebelum dipaparkan di laman tetamu.')}</section>`}`;
  }

  /* ---------------- Laporan (Insights) ---------------- */

  function renderReports() {
    const reports = [
      ['Laporan tempahan', 'Mengikut tarikh, status dan sumber'],
      ['Laporan hasil', 'Nilai tempahan vs jumlah diterima'],
      ['Laporan bayaran', 'Pending, diluluskan, ditolak, deposit dan baki'],
      ['Penghunian', 'Malam ditempah ÷ malam boleh dijual'],
      ['Pelanggan', 'Tetamu berulang dan nilai pelanggan'],
      ['Promo', 'Penggunaan kod promo'],
      ['Pembatalan', 'Kadar dan sebab pembatalan'],
      ['Perbelanjaan', 'Pembersihan, utiliti, penyelenggaraan'],
      ['Penyelenggaraan', 'Isu dan kos pembaikan']
    ];
    return `
      <div class="page-actions"><p class="muted">Laporan dikira daripada data sebenar (bukan angka statik). Eksport PDF, CSV dan Excel disediakan pada Phase 6.</p><span class="phase-chip">Phase 6</span></div>
      <div class="grid-3">${reports.map(([t, d]) => `
        <section class="card"><h3 style="font-size:1.05rem">${esc(t)}</h3><p class="small muted">${esc(d)}</p>
          <div class="small" style="display:flex;gap:.4rem;flex-wrap:wrap"><span class="badge badge-mute">Harian</span><span class="badge badge-mute">Mingguan</span><span class="badge badge-mute">Bulanan</span><span class="badge badge-mute">Tahunan</span></div>
        </section>`).join('')}</div>
      <p class="small muted section-gap">Untuk ringkasan semasa, lihat <a href="#/overview">Ringkasan</a>.</p>`;
  }

  /* ---------------- Tetapan ---------------- */

  function renderSettings() {
    const s = S.settings();
    const tabs = [['umum', 'Umum'], ['bayaran', 'Pembayaran'], ['integrasi', 'Integrasi'], ['dasar', 'Dasar'], ['sistem', 'Sistem'], ['keselamatan', 'Keselamatan'], ['demo', 'Data demo']];
    const tab = A.stab;
    let body = '';

    if (tab === 'umum') {
      body = `<form class="card" id="setUmum" novalidate>
        <h3>Maklumat perniagaan</h3>
        <div class="form-grid">
          <div class="field"><label for="sEmail">E-mel perniagaan</label><input id="sEmail" name="email" type="email" value="${esc(s.general.email)}"></div>
          <div class="field"><label for="sPhone">Telefon</label><input id="sPhone" name="phone" type="tel" value="${esc(s.general.phone)}" placeholder="Belum diisi"></div>
          <div class="field"><label for="sWa">Nombor WhatsApp (format 60…)</label><input id="sWa" name="whatsapp" type="tel" value="${esc(s.general.whatsapp)}" placeholder="60123456789"></div>
          <div class="field"><label>Mata wang</label><input value="${esc(C.currency)} (tetap)" disabled></div>
          <div class="field"><label>Zon waktu</label><input value="${esc(C.timezone)} (tetap)" disabled></div>
        </div>
        <div class="form-actions"><button class="btn btn-primary" type="submit">Simpan</button></div>
      </form>`;
    } else if (tab === 'bayaran') {
      const p = s.payment;
      body = `<form class="card" id="setBayar" novalidate>
        <h3>DuitNow QR &amp; akaun</h3>
        <div class="form-grid">
          <div class="field span-2"><label for="pQr">Pautan imej QR DuitNow</label><input id="pQr" name="duitnowQr" type="url" value="${esc(p.duitnowQr)}" placeholder="Akan diganti dengan muat naik Cloudinary (Phase 5)"></div>
          <div class="field"><label for="pDid">DuitNow ID</label><input id="pDid" name="duitnowId" value="${esc(p.duitnowId)}" placeholder="Belum diisi"></div>
          <div class="field"><label for="pAcc">Nama akaun</label><input id="pAcc" name="accountName" value="${esc(p.accountName)}" placeholder="Belum diisi"></div>
          <div class="field"><label for="pBank">Bank</label><input id="pBank" name="bankName" value="${esc(p.bankName)}" placeholder="Belum diisi"></div>
          <div class="field"><label for="pNo">No. akaun</label><input id="pNo" name="accountNo" value="${esc(p.accountNo)}" placeholder="Belum diisi"></div>
          <div class="field span-2"><label for="pIns">Arahan bayaran</label><textarea id="pIns" name="instructions">${esc(p.instructions)}</textarea></div>
        </div>
        <h3 class="section-gap">Deposit</h3>
        <div class="form-grid">
          <div class="field"><label for="pDm">Jenis deposit</label><select id="pDm" name="depositMode">${opts([['', 'Tiada deposit (bayar penuh)'], ['percent', 'Peratusan (%)'], ['fixed', 'Jumlah tetap (RM)']], p.depositMode || '')}</select></div>
          <div class="field"><label for="pDv">Nilai deposit</label><input id="pDv" name="depositValue" type="number" min="0" step="0.01" value="${p.depositMode === 'fixed' ? U.fromSen(p.depositValue) : (p.depositValue ?? '')}" placeholder="Belum diisi"></div>
          <div class="field span-2"><label for="pGw">Penyedia gateway (kelak)</label><select id="pGw" name="gateway">${opts(['Belum dipilih', 'ToyyibPay', 'Billplz', 'senangPay'], p.gateway)}</select>
            <span class="hint">Adapter gateway dibina pada Phase 4 selepas penyedia dipilih.</span></div>
        </div>
        <div class="form-actions"><button class="btn btn-primary" type="submit">Simpan</button></div>
      </form>`;
    } else if (tab === 'integrasi') {
      body = `<div class="grid-3">
        <section class="card"><div class="card-head"><h3>Firebase</h3>${badge('Phase 2', 'mute')}</div><p class="small muted">Projek dicadangkan: <code>homestay-raisya</code>. Belum disambung.</p></section>
        <section class="card"><div class="card-head"><h3>Fonnte</h3>${badge('Phase 5', 'mute')}</div><p class="small muted">Token WhatsApp disimpan di Cloud Functions sahaja.</p></section>
        <form class="card" id="setInt" novalidate>
          <div class="card-head"><h3>Cloudinary</h3>${badge('Phase 5', 'mute')}</div>
          <div class="field"><label for="cCloud">Cloud name</label><input id="cCloud" name="cloudinaryCloudName" value="${esc(s.integrations.cloudinaryCloudName)}" placeholder="Belum diisi" maxlength="60"></div>
          <p class="small muted">Hanya cloud name (awam). API secret tidak disimpan di sini.</p>
          <div class="form-actions"><button class="btn btn-primary btn-sm" type="submit">Simpan</button></div>
        </form>
      </div>
      <p class="small muted section-gap">Gateway pembayaran dikonfigurasi di tab <a href="#" data-stab-link="bayaran">Pembayaran</a>.</p>`;
    } else if (tab === 'dasar') {
      body = `<form class="card" id="setDasar" novalidate>
        <h3>Dasar &amp; terma</h3>
        <p class="small muted">Kandungan belum disahkan. Semak dengan pakar undang-undang dan amalan data sebenar sebelum production (PDPA 2010).</p>
        ${[['cancellation', 'Dasar pembatalan'], ['privacy', 'Dasar privasi'], ['terms', 'Terma & syarat'], ['houseRules', 'Peraturan rumah (laman tetamu)']].map(([k, l]) => `
          <div class="field"><label for="dz_${k}">${l}</label><textarea id="dz_${k}" name="${k}" rows="4" placeholder="Belum disediakan">${esc(s.policies[k] || '')}</textarea></div>`).join('')}
        <div class="form-actions"><button class="btn btn-primary" type="submit">Simpan dasar</button></div>
      </form>`;
    } else if (tab === 'sistem') {
      body = `<form class="card" id="setSistem" novalidate>
        <h3>Penomboran &amp; sistem</h3>
        <div class="form-grid">
          <div class="field"><label for="sBk">Awalan tempahan</label><input id="sBk" name="bookingPrefix" value="${esc(s.system.bookingPrefix)}" maxlength="6" pattern="[A-Z]{2,6}"><span class="hint">Format: ${esc(s.system.bookingPrefix)}-YYYY-0001</span></div>
          <div class="field"><label for="sInv">Awalan invois</label><input id="sInv" name="invoicePrefix" value="${esc(s.system.invoicePrefix)}" maxlength="6"><span class="hint">Format: ${esc(s.system.invoicePrefix)}-YYYY-0001</span></div>
          <div class="field"><label for="sRcp">Awalan resit</label><input id="sRcp" name="receiptPrefix" value="${esc(s.system.receiptPrefix)}" maxlength="6"><span class="hint">Format: ${esc(s.system.receiptPrefix)}-YYYY-0001</span></div>
        </div>
        <p class="small muted">Nombor sebenar dijana di server (Phase 3) untuk mengelakkan pendua.</p>
        <div class="form-actions"><button class="btn btn-primary" type="submit">Simpan</button></div>
      </form>`;
    } else if (tab === 'keselamatan') {
      const perms = ['Tetapan', 'Harga', 'Tempahan', 'Pembayaran', 'Laporan', 'Integrasi', 'Pengguna'];
      body = `<section class="card">
        <h3>Peranan &amp; kebenaran</h3>
        <p class="small muted">Pengurusan akaun sebenar (cipta, tukar peranan, nyahaktif) dibuat melalui Firebase Authentication dan dikuatkuasakan oleh Security Rules (Phase 2). Paparan ini hanya menunjukkan reka bentuk.</p>
        <div class="table-wrap"><table class="perm-table">
          <thead><tr><th>Kebenaran</th><th>Owner/Admin</th><th>Staf (boleh ubah)</th></tr></thead>
          <tbody>${perms.map((p) => `<tr><td>${p}</td><td>✓</td><td><label class="switch" style="justify-content:center"><input type="checkbox" disabled><span class="track"></span><span class="sr-only">${p} untuk staf</span></label></td></tr>`).join('')}</tbody>
        </table></div>
        <div class="form-actions"><button class="btn btn-ghost" type="button" disabled>Tambah staf (Phase 2)</button></div>
      </section>`;
    } else if (tab === 'demo') {
      const demoCount = S.all('bookings').filter(isDemoRecord).length;
      body = `<section class="card">
        <h3>Data demo (LocalStorage)</h3>
        <p class="small muted">Gunakan untuk menguji aliran tempahan dan pembayaran. Rekod demo ditanda <span class="badge badge-demo">DEMO</span> dan tidak wujud dalam production.</p>
        <p class="small">Tempahan demo semasa: <strong>${demoCount}</strong></p>
        <div class="form-actions form-actions-left">
          <button class="btn btn-primary" type="button" data-seed-demo>Muat contoh data demo</button>
          <button class="btn btn-ghost" type="button" data-clear-demo>Padam rekod demo sahaja</button>
          <button class="btn btn-danger" type="button" data-reset-demo>Set semula semua data</button>
        </div>
      </section>`;
    }

    return `
      <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button class="tab" role="tab" type="button" aria-selected="${tab === k}" data-stab="${k}">${l}</button>`).join('')}</div>
      ${body}`;
  }

  function saveSettingsForm(kind, form) {
    const f = new FormData(form);
    const s = S.settings();
    const g = (k) => String(f.get(k) || '').trim();
    if (kind === 'umum') {
      const wa = g('whatsapp').replace(/\D/g, '');
      if (g('email') && !U.emailOk(g('email'))) return UI.toast('E-mel tidak sah.', 'warn');
      if (wa && !/^60\d{8,10}$/.test(wa)) return UI.toast('Nombor WhatsApp mesti bermula 60 (contoh 60123456789).', 'warn');
      S.setSettings({ general: { email: g('email'), phone: g('phone'), whatsapp: wa } });
    } else if (kind === 'bayaran') {
      const dm = g('depositMode');
      const dvRaw = g('depositValue');
      let dv = null;
      if (dm && dvRaw !== '') {
        const n = Number(dvRaw);
        if (isNaN(n) || n < 0) return UI.toast('Nilai deposit tidak sah.', 'warn');
        if (dm === 'percent' && n > 100) return UI.toast('Peratusan deposit tidak boleh melebihi 100.', 'warn');
        dv = dm === 'fixed' ? U.toSen(n) : n;
      }
      if (g('duitnowQr') && !/^https:\/\//.test(g('duitnowQr'))) return UI.toast('Pautan QR mesti bermula dengan https://', 'warn');
      S.setSettings({ payment: {
        duitnowQr: g('duitnowQr'), duitnowId: g('duitnowId'), accountName: g('accountName'), bankName: g('bankName'),
        accountNo: g('accountNo'), instructions: g('instructions'), gateway: g('gateway'),
        depositMode: dm || null, depositValue: dm ? dv : null
      } });
    } else if (kind === 'integrasi') {
      const cloud = g('cloudinaryCloudName');
      if (cloud && !/^[A-Za-z0-9_-]{2,60}$/.test(cloud)) return UI.toast('Cloud name tidak sah.', 'warn');
      S.setSettings({ integrations: { ...s.integrations, cloudinaryCloudName: cloud } });
    } else if (kind === 'dasar') {
      S.setSettings({ policies: { cancellation: g('cancellation'), privacy: g('privacy'), terms: g('terms'), houseRules: g('houseRules') } });
    } else if (kind === 'sistem') {
      const bk = g('bookingPrefix').toUpperCase();
      const inv = g('invoicePrefix').toUpperCase();
      const rcp = g('receiptPrefix').toUpperCase();
      if (![bk, inv, rcp].every((x) => /^[A-Z]{2,6}$/.test(x))) return UI.toast('Awalan mesti huruf A–Z (2–6 aksara).', 'warn');
      S.setSettings({ system: { bookingPrefix: bk, invoicePrefix: inv, receiptPrefix: rcp } });
    }
    S.audit('Tetapan dikemas kini', kind, '');
    UI.toast('Tetapan disimpan.', 'ok');
    route();
  }

  /* ---------------- Audit ---------------- */

  function auditTable() {
    const q = A.audit.q.trim().toLowerCase();
    const logs = S.all('auditLogs').filter((l) => !q || [l.action, l.detail, l.ref, l.actor].join(' ').toLowerCase().includes(q));
    if (!logs.length) return empty('shield', 'Tiada log dijumpai.');
    return `<div class="table-wrap"><table>
        <thead><tr><th>Masa</th><th>Tindakan</th><th>Butiran</th><th>Rujukan</th><th>Pelaku</th></tr></thead>
        <tbody>${logs.slice(0, 300).map((l) => `<tr class="audit-row"><td>${U.fmtDateTime(l.at)}</td><td><strong>${esc(l.action)}</strong></td><td class="small">${esc(l.detail)}</td><td class="small">${esc(l.ref)}</td><td class="small">${esc(l.actor)}</td></tr>`).join('')}</tbody>
      </table></div>
      ${logs.length > 300 ? '<p class="small muted section-gap">Memaparkan 300 rekod terkini.</p>' : ''}`;
  }

  function renderAudit() {
    return `
      <div class="page-actions"><p class="muted">Setiap tindakan kewangan, status dan tetapan dicatat. Log tidak boleh diubah oleh pengguna biasa.</p></div>
      <section class="card">
        <div class="toolbar"><div class="field search"><label for="auQ">Cari log</label>
          <input type="search" id="auQ" data-audit="q" value="${esc(A.audit.q)}" placeholder="Tindakan, rujukan atau pelaku"></div></div>
        <div id="auTable">${auditTable()}</div>
      </section>`;
  }

  /* ---------------- Penghala & penyelenggaraan ---------------- */

  const ROUTES = {
    overview: { title: 'Ringkasan', sub: 'Gambaran operasi semasa', render: renderOverview },
    bookings: { title: 'Tempahan', sub: 'Semua tempahan & status', render: renderBookings, after: refreshBookingTable },
    calendar: { title: 'Kalendar', sub: 'Ketersediaan malam & tarikh disekat', render: renderCalendar },
    guests: { title: 'Tetamu', sub: 'Rekod tetamu & sejarah tempahan', render: renderGuests, after: refreshGuestTable },
    properties: { title: 'Hartanah', sub: 'Maklumat homestay', render: renderProperties },
    pricing: { title: 'Harga', sub: 'Kadar, cuti & tarikh khas', render: renderPricing },
    payments: { title: 'Pembayaran', sub: 'Semakan bukti DuitNow QR', render: renderPayments },
    gallery: { title: 'Galeri', sub: 'Gambar penginapan', render: renderGallery },
    whatsapp: { title: 'Virello Connect', sub: 'Automasi WhatsApp (Fonnte)', render: renderWhatsApp },
    housekeeping: { title: 'Housekeeping', sub: 'Status pembersihan & kesediaan', render: renderHousekeeping },
    reviews: { title: 'Ulasan', sub: 'Ulasan tetamu', render: renderReviews },
    reports: { title: 'Laporan', sub: 'Virello Insights', render: renderReports },
    settings: { title: 'Tetapan', sub: 'Konfigurasi sistem & perniagaan', render: renderSettings },
    audit: { title: 'Audit Log', sub: 'Jejak tindakan', render: renderAudit }
  };

  function currentRoute() {
    const h = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
    return ROUTES[h] ? h : 'overview';
  }

  function buildNav(active) {
    $('#sbNav').innerHTML = NAV.map((g) => `
      <div class="sb-group">${esc(g.group)}</div>
      ${g.items.map(([key, label, icon]) => `
        <a class="sb-link" href="#/${key}" ${key === active ? 'aria-current="page"' : ''}>${ic(icon)}<span>${esc(label)}</span></a>`).join('')}`).join('');
  }

  function isAuthed() { return !!sessionStorage.getItem(C.sessionKey); }

  function route() {
    if (!isAuthed()) return showLogin();
    showApp();
    E.sweep();
    const key = currentRoute();
    const r = ROUTES[key];
    buildNav(key);
    $('#pageTitle').textContent = r.title;
    $('#pageSub').textContent = r.sub || '';
    document.title = r.title + ' · VIRELLO Control';
    const view = $('#view');
    view.innerHTML = r.render();
    if (r.after) r.after();
    view.scrollTop = 0;
  }

  function showLogin() {
    $('#loginView').classList.remove('hidden');
    $('#appView').classList.add('hidden');
  }

  function showApp() {
    $('#loginView').classList.add('hidden');
    $('#appView').classList.remove('hidden');
    const who = sessionStorage.getItem(C.sessionKey) || 'Admin';
    $('#sbUser').textContent = who;
    $('#sbAvatar').textContent = who.charAt(0).toUpperCase();
    $('#sbPropName').textContent = S.settings().property.name || 'Homestay Raisya';
  }

  function openDrawer(open) {
    $('#sidebar').classList.toggle('open', open);
    $('#drawerScrim').classList.toggle('show', open);
    $('#menuBtn').setAttribute('aria-expanded', String(open));
  }

  /* ---------------- Pengendali peristiwa ---------------- */

  function onClick(e) {
    const t = e.target;
    const el = (sel) => t.closest(sel);

    let b;
    if ((b = el('[data-open]'))) { e.preventDefault(); return openBooking(b.dataset.open); }
    if ((b = el('[data-action="new-booking"]'))) return openManualBooking();
    if ((b = el('[data-cal-nav]'))) {
      const v = Number(b.dataset.calNav);
      if (v === 0) { const d = U.parseIso(U.todayIso()); A.cal = { y: d.getUTCFullYear(), m: d.getUTCMonth() }; }
      else { const d = new Date(Date.UTC(A.cal.y, A.cal.m + v, 1)); A.cal = { y: d.getUTCFullYear(), m: d.getUTCMonth() }; }
      return route();
    }
    if ((b = el('[data-day]'))) return onCalDay(b.dataset.day, b.dataset.type, b.dataset.ref);
    if ((b = el('[data-stab]'))) { A.stab = b.dataset.stab; return route(); }
    if ((b = el('[data-stab-link]'))) { e.preventDefault(); A.stab = b.dataset.stabLink; return route(); }
    if ((b = el('[data-pay-tab]'))) { A.pay.tab = b.dataset.payTab; return route(); }
    if ((b = el('[data-mpay]'))) { return openReview(b.dataset.mpay, b.dataset.ok === '1', route); }
    if ((b = el('[data-gal]'))) return galleryAction(b.dataset.gal, b.dataset.id);
    if ((b = el('[data-review-act]'))) {
      const r = S.get('reviews', b.dataset.id);
      if (r) { S.put('reviews', { ...r, status: b.dataset.reviewAct }); S.audit('Ulasan ' + b.dataset.reviewAct, r.id, r.id); }
      return route();
    }
    if ((b = el('[data-price-day]'))) return openSpecial(b.dataset.priceDay);
    if ((b = el('[data-price-nav]'))) {
      const v = Number(b.dataset.priceNav);
      const d = new Date(Date.UTC(A.priceCal.y, A.priceCal.m + v, 1));
      A.priceCal = { y: d.getUTCFullYear(), m: d.getUTCMonth() };
      return route();
    }
    if ((b = el('[data-special-del]'))) {
      const d = b.dataset.specialDel;
      const specialRates = { ...S.settings().pricing.specialRates };
      delete specialRates[d];
      S.setSettings({ pricing: { ...S.settings().pricing, specialRates } });
      S.audit('Kadar khas dipadam', d, '');
      return route();
    }
    if ((b = el('[data-guest-notes]'))) return openGuestNotes(b.dataset.guestNotes);
    if ((b = el('[data-seed-demo]'))) {
      if (S.all('bookings').some(isDemoRecord)) return UI.toast('Data demo sudah wujud. Padam dahulu jika mahu muat semula.', 'warn');
      return UI.confirm('Muat data demo', 'Tambah beberapa tempahan contoh (ditanda DEMO) untuk ujian?', () => {
        try { E.seedDemo(); UI.toast('Data contoh dimuat.', 'ok'); route(); }
        catch (err) { UI.toast('Gagal memuat data contoh: ' + err.message, 'err'); }
      });
    }
    if ((b = el('[data-clear-demo]'))) {
      return UI.confirm('Padam rekod demo', 'Padam semua rekod yang ditanda DEMO sahaja?', () => { S.clearDemoRecords(); UI.toast('Rekod demo dipadam.', 'ok'); route(); });
    }
    if ((b = el('[data-reset-demo]'))) {
      return UI.confirm('Set semula semua data', 'Semua data dalam pelayar ini akan dipadam termasuk tetapan. Teruskan?', () => { S.reset(); UI.toast('Data ditetapkan semula.', 'ok'); route(); });
    }
  }

  function onSubmit(e) {
    const form = e.target;
    const kind = form.id;
    if (form.id === 'loginForm') return;
    e.preventDefault();
    if (kind === 'propForm') return saveProperty(form);
    if (kind === 'ratesForm') return savePricing(form);
    if (kind === 'holidayForm') return saveHolidays(form);
    if (kind === 'galForm') return saveGalleryUpload(form);
    if (kind === 'connectForm') return saveWhatsApp(form);
    if (kind === 'setUmum') return saveSettingsForm('umum', form);
    if (kind === 'setBayar') return saveSettingsForm('bayaran', form);
    if (kind === 'setInt') return saveSettingsForm('integrasi', form);
    if (kind === 'setDasar') return saveSettingsForm('dasar', form);
    if (kind === 'setSistem') return saveSettingsForm('sistem', form);
  }

  function onInput(e) {
    const t = e.target;
    if (t.dataset.bk !== undefined) {
      A.bk[t.dataset.bk] = t.value;
      return refreshBookingTable();
    }
    if (t.dataset.guest !== undefined) {
      A.guest.q = t.value;
      return refreshGuestTable();
    }
    if (t.dataset.audit !== undefined) {
      A.audit.q = t.value;
      const box = $('#auTable');
      if (box) box.innerHTML = auditTable();
      return;
    }
  }

  function onChange(e) {
    const t = e.target;
    if (t.dataset.bk !== undefined) {
      A.bk[t.dataset.bk] = t.value;
      return refreshBookingTable();
    }
    if (t.dataset.ov !== undefined) {
      if (t.dataset.ov === 'period') A.ov.period = t.value;
      if (t.dataset.ov === 'from') A.ov.from = t.value;
      if (t.dataset.ov === 'to') A.ov.to = t.value;
      return route();
    }
    if (t.dataset.galCat !== undefined) { A.gal.cat = t.value; return route(); }
    if (t.dataset.hk !== undefined) {
      try {
        S.put('housekeeping', { id: t.dataset.hk, status: t.value });
        S.audit('Status housekeeping', t.value, t.dataset.hk);
        UI.toast('Status dikemas kini: ' + t.value, 'ok');
      } catch (err) { UI.toast(err.message, 'err'); }
      return route();
    }
  }

  function bind() {
    $('#loginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = $('#loginEmail').value.trim();
      const pass = $('#loginPass').value;
      const msg = $('#loginMsg');
      msg.classList.add('hidden');
      if (!U.emailOk(email)) { $('[data-err="email"]').textContent = 'E-mel tidak sah.'; return; }
      $('[data-err="email"]').textContent = '';
      const ok = email.toLowerCase() === C.demoAdmin.email && pass === C.demoAdmin.password;
      if (!ok) {
        msg.classList.remove('hidden');
        msg.innerHTML = `<div class="alert alert-err">${ic('alert')}<span>E-mel atau kata laluan tidak betul.</span></div>`;
        return;
      }
      sessionStorage.setItem(C.sessionKey, email.toLowerCase());
      S.audit('Log masuk', 'Mod demo', '');
      route();
    });

    $('#logoutBtn').addEventListener('click', () => {
      S.audit('Log keluar', '', '');
      sessionStorage.removeItem(C.sessionKey);
      $('#loginPass').value = '';
      openDrawer(false);
      route();
    });

    $('#menuBtn').addEventListener('click', () => openDrawer(true));
    $('#sbClose').addEventListener('click', () => openDrawer(false));
    $('#drawerScrim').addEventListener('click', () => openDrawer(false));
    $('#sbNav').addEventListener('click', (e) => { if (e.target.closest('a')) openDrawer(false); });

    const view = $('#view');
    view.addEventListener('click', onClick);
    view.addEventListener('submit', onSubmit);
    view.addEventListener('input', onInput);
    view.addEventListener('change', onChange);
    view.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-open]')) {
        e.preventDefault();
        openBooking(e.target.dataset.open);
      }
    });
    // Juga butang Enter/Space untuk baris tempahan di Ringkasan
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') openDrawer(false);
    });

    window.addEventListener('hashchange', () => { openDrawer(false); route(); });
  }

  function init() {
    S.init();
    bind();
    route();
    // Semak tahanan tamat tempoh secara berkala (demo)
    setInterval(() => {
      if (isAuthed() && E.sweep() > 0) route();
    }, 20000);
  }

  document.addEventListener('DOMContentLoaded', init);
  V.admin = { route, openBooking };
})(window.VIRELLO);
