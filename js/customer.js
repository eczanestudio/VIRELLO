/*
 * VIRELLO — Customer Website (Homestay Raisya) · logik frontend
 * ---------------------------------------------------------------
 * Tiada log masuk pelanggan (guest checkout). Semua semakan di sini hanya
 * untuk pengalaman pengguna; pengesahan sebenar berlaku di backend (Phase 2–3).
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

  const WEEK = ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'];
  const POLICY_TITLES = {
    privacy: 'Dasar Privasi',
    terms: 'Terma & Syarat',
    cancellation: 'Dasar Pembatalan',
    houseRules: 'Peraturan Rumah'
  };

  const st = {
    sel: { ci: null, co: null },
    adults: 2,
    children: 0,
    viewY: 0,
    viewM: 0,
    quoted: false,
    activeId: null,
    timer: null,
    gallery: { cat: 'Semua', list: [], idx: 0 }
  };

  /* ---------------- Tetapan & teks ---------------- */

  function applySettings() {
    const s = S.settings();
    const p = s.property;
    const e = P.effective(s);

    $$('[data-bind="propName"]').forEach((el) => { el.textContent = p.name || 'Homestay Raisya'; });
    $$('[data-bind="description"]').forEach((el) => {
      el.innerHTML = p.description
        ? esc(p.description).split(/\n{2,}/).map((para) => `<p>${para.replace(/\n/g, '<br>')}</p>`).join('')
        : '<p class="placeholder-text">Penerangan penginapan belum diisi oleh pemilik.</p>';
    });

    const val = (v) => (v === null || v === undefined || v === '' ? '<span class="muted">Belum diisi</span>' : esc(v));
    const capacity = p.maxGuests
      ? `${p.maxGuests} tetamu`
      : (e.demo ? `${e.maxGuests} tetamu <small>contoh demo</small>` : val(null));
    const facts = [
      ['Jenis', esc(p.type)],
      ['Kapasiti', capacity],
      ['Bilik tidur', val(p.bedrooms)],
      ['Bilik air', val(p.bathrooms)],
      ['Check-in', esc(p.checkIn)],
      ['Check-out', esc(p.checkOut)]
    ];
    $('#propFacts').innerHTML = facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');

    // Kemudahan
    const fac = (p.facilities || []).filter(Boolean);
    $('#facilityGrid').innerHTML = fac.length
      ? fac.map((f) => `<li>${UI.icon('check')}<span>${esc(f)}</span></li>`).join('')
      : [1, 2, 3].map((n) => `<li class="placeholder-li">${UI.icon('sparkle')}<span>Kemudahan ${n} <span class="tag-placeholder">Placeholder</span><br><small class="muted">Akan diisi oleh pemilik</small></span></li>`).join('');

    // Lokasi & hubungan
    const loc = p.address
      ? `<div class="loc-line">${UI.icon('map')}<span>${esc(p.address)}</span></div>`
      : `<div class="loc-line">${UI.icon('map')}<span class="placeholder-text">Alamat penuh belum diisi oleh pemilik.</span></div>`;
    const maps = p.mapsUrl
      ? `<a class="btn btn-primary" href="${esc(p.mapsUrl)}" target="_blank" rel="noopener">Buka di Google Maps</a>`
      : `<button class="btn btn-ghost" type="button" disabled>Pautan Google Maps belum ditetapkan</button>`;
    $('#locationBox').innerHTML = loc + `<div class="form-actions form-actions-left">${maps}</div>`;
    $('#mapBox').innerHTML = `<div class="placeholder-box">Peta akan dipaparkan apabila koordinat dan pautan Google Maps diisi.</div>`;

    const phone = s.general.phone;
    const wa = (s.general.whatsapp || '').replace(/\D/g, '');
    $('#contactBox').innerHTML = `
      ${wa
        ? `<a class="btn btn-wa" href="https://wa.me/${wa}?text=${encodeURIComponent('Salam, saya ingin bertanya tentang ' + (p.name || 'penginapan anda') + '.')}" target="_blank" rel="noopener">${UI.icon('message')} WhatsApp</a>`
        : `<button class="btn btn-wa" type="button" disabled>${UI.icon('message')} WhatsApp belum ditetapkan</button>`}
      ${phone ? `<a class="btn btn-ghost btn-hero-ghost" href="tel:${esc(phone.replace(/\s/g, ''))}">${UI.icon('phone')} Panggil</a>` : ''}`;
    $('#contactInfo').innerHTML = `
      <dt>Alamat</dt><dd>${p.address ? esc(p.address) : '<span class="muted">Belum diisi</span>'}</dd>
      <dt>Telefon</dt><dd>${phone ? esc(phone) : '<span class="muted">Belum diisi</span>'}</dd>
      <dt>E-mel</dt><dd>${s.general.email ? `<a href="mailto:${esc(s.general.email)}">${esc(s.general.email)}</a>` : '<span class="muted">Belum diisi</span>'}</dd>
      <dt>Check-in / out</dt><dd>${esc(p.checkIn)} / ${esc(p.checkOut)}</dd>`;

    // Hero lead (teks tetap, boleh diganti)
    $('[data-bind="heroLead"]').textContent = 'Ruang persendirian untuk keluarga dan rombongan. Tempah terus tanpa perlu daftar akaun.';

    renderFaq(s, e);
    renderReviews();
  }

  function renderFaq(s, e) {
    const p = s.property;
    const depositTxt = e.deposit.mode
      ? (e.deposit.mode === 'percent' ? `Ya, deposit ${e.deposit.value}% daripada jumlah tempahan. Baki dibayar mengikut tetapan pemilik.` : 'Ya, deposit tetap mengikut tetapan pemilik.')
      : 'Belum ditetapkan oleh pemilik. Pembayaran penuh diperlukan buat masa ini.';
    const items = [
      ['Bagaimana cara membuat tempahan?', 'Pilih tarikh check-in dan check-out pada kalendar, semak harga, isi maklumat tetamu, kemudian tahan tarikh selama 10 minit untuk membuat pembayaran.'],
      ['Adakah saya perlu daftar akaun?', 'Tidak. Anda boleh membuat tempahan sebagai tetamu (guest checkout).'],
      ['Bila waktu check-in dan check-out?', `Check-in pada ${p.checkIn} dan check-out pada ${p.checkOut}.`],
      ['Berapa ramai tetamu dibenarkan?', p.maxGuests ? `Kapasiti maksimum ialah ${p.maxGuests} tetamu. Kanak-kanak turut dikira.` : 'Kapasiti belum ditetapkan oleh pemilik.'],
      ['Bagaimana cara bayaran?', 'Melalui DuitNow QR. Muat naik bukti pembayaran. Tempahan disahkan selepas bukti disemak oleh pihak pengurusan.'],
      ['Adakah deposit diperlukan?', depositTxt],
      ['Apakah dasar pembatalan?', s.policies.cancellation || 'Belum ditetapkan oleh pemilik. Sila rujuk dasar pembatalan di bawah.']
    ];
    $('#faqList').innerHTML = items.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');
  }

  function renderReviews() {
    const list = S.all('reviews').filter((r) => r.status === 'approved');
    $('#reviewsList').innerHTML = list.length
      ? list.map((r) => `
          <article class="review">
            <div class="stars" aria-label="${r.rating} daripada 5 bintang">${[1, 2, 3, 4, 5].map((i) => `<span class="ic-wrap${i <= r.rating ? '' : ' off'}">${UI.icon('star')}</span>`).join('')}</div>
            <blockquote>${esc(r.comment)}</blockquote>
            <cite>${esc(r.guestName || 'Tetamu')} · ${U.fmtDate(r.stayDate || '')}</cite>
          </article>`).join('')
      : `<div class="card empty" style="grid-column:1/-1">
           ${UI.icon('star')}
           <p><strong>Belum ada ulasan yang diluluskan.</strong></p>
           <p class="small">Ulasan hanya diterima daripada tetamu yang telah selesai menginap. Kami tidak memaparkan ulasan palsu.</p>
         </div>`;
  }

  /* ---------------- Galeri ---------------- */

  function galleryItems() {
    const real = S.all('gallery')
      .filter((g) => g.visible !== false)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    if (real.length) return real;
    // Galeri kosong: guna gambar contoh sementara (dilabel), atau placeholder jika tiada
    const samples = (C.sampleImages && C.sampleImages.gallery) || [];
    return C.galleryCategories.map((c, i) => {
      const s = samples.find((x) => x.category === c);
      return {
        id: 'ph-' + i,
        title: s ? s.title + ' (gambar contoh)' : 'Gambar ' + c,
        category: c,
        url: s ? s.url : '',
        placeholder: true,
        cover: i === 0
      };
    });
  }

  function renderGallery() {
    const cats = ['Semua'].concat(C.galleryCategories);
    $('#galleryFilters').innerHTML = cats.map((c) =>
      `<button type="button" class="chip" aria-pressed="${c === st.gallery.cat}" data-cat="${esc(c)}">${esc(c)}</button>`
    ).join('');

    const all = galleryItems();
    const list = st.gallery.cat === 'Semua' ? all : all.filter((g) => g.category === st.gallery.cat);
    st.gallery.list = list;

    $('#galleryGrid').innerHTML = list.length
      ? list.map((g, i) => `
          <button type="button" class="gallery-item${g.cover ? ' is-cover' : ''}" data-idx="${i}" aria-label="Buka ${esc(g.title)}">
            ${g.url
              ? `<img src="${esc(g.url)}" alt="${esc(g.title)}" loading="lazy">`
              : `<div class="placeholder-box">${esc(g.title)}<br>belum dimuat naik</div>`}
            <figcaption>${esc(g.title)} · ${esc(g.category)}</figcaption>
          </button>`).join('')
      : `<div class="card empty" style="grid-column:1/-1">Tiada gambar dalam kategori ini.</div>`;
  }

  function openLightbox(idx) {
    st.gallery.idx = idx;
    const lb = $('#lightbox');
    lb.classList.remove('hidden');
    document.body.classList.add('no-scroll');
    paintLightbox();
    $('#lbClose').focus();
  }

  function closeLightbox() {
    $('#lightbox').classList.add('hidden');
    document.body.classList.remove('no-scroll');
  }

  function paintLightbox() {
    const list = st.gallery.list;
    if (!list.length) return closeLightbox();
    st.gallery.idx = (st.gallery.idx + list.length) % list.length;
    const g = list[st.gallery.idx];
    $('#lbMedia').innerHTML = g.url
      ? `<img src="${esc(g.url)}" alt="${esc(g.title)}">`
      : `<div class="placeholder-box">${esc(g.title)} — gambar belum dimuat naik</div>`;
    $('#lbCaption').textContent = `${g.title} · ${g.category} (${st.gallery.idx + 1}/${list.length})`;
  }

  /* ---------------- Kalendar ---------------- */

  function isWide() { return window.matchMedia('(min-width: 900px)').matches; }

  function renderCalendar() {
    const today = U.todayIso();
    const count = isWide() ? 2 : 1;
    const months = [];
    for (let i = 0; i < count; i++) {
      const dt = new Date(Date.UTC(st.viewY, st.viewM + i, 1));
      months.push({ y: dt.getUTCFullYear(), m: dt.getUTCMonth() });
    }
    const first = U.isoOf(new Date(Date.UTC(months[0].y, months[0].m, 1)));
    const endLast = U.isoOf(new Date(Date.UTC(months[months.length - 1].y, months[months.length - 1].m + 1, 1)));
    const occ = E.occupancy(first, endLast);
    const { ci, co } = st.sel;

    $('#calTitle').textContent = months.map((x) => U.monthLabel(x.y, x.m)).join(' · ');

    $('#calMonths').innerHTML = months.map(({ y, m }) => {
      const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      const offset = new Date(Date.UTC(y, m, 1)).getUTCDay();
      let cells = WEEK.map((w) => `<div class="cal-dow" aria-hidden="true">${w}</div>`).join('');
      for (let i = 0; i < offset; i++) cells += '<span></span>';
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${y}-${U.pad(m + 1)}-${U.pad(d)}`;
        const o = occ.get(iso);
        const past = iso < today;
        let status = 'Tersedia';
        let cls = '';
        if (past) { status = 'Tarikh lalu'; cls = 'is-past'; }
        else if (o && o.type === 'booked') { status = 'Ditempah'; cls = 'is-booked'; }
        else if (o && o.type === 'hold') { status = 'Tahanan'; cls = 'is-hold'; }
        else if (o && o.type === 'blocked') { status = 'Disekat'; cls = 'is-blocked'; }

        if (ci && co && iso >= ci && iso < co) cls += ' is-range';
        if (iso === ci || iso === co) cls += ' is-edge';
        if (iso === today) cls += ' is-today';

        cells += `<button type="button" class="cal-day ${cls}" data-date="${iso}"
                    aria-label="${U.fmtDate(iso)}, ${status}${iso === ci ? ', check-in' : ''}${iso === co ? ', check-out' : ''}"
                    ${past ? 'disabled' : ''}>${d}</button>`;
      }
      return `<div class="cal-month"><h4>${U.monthLabel(y, m)}</h4><div class="cal-grid">${cells}</div></div>`;
    }).join('');

    $('#calPrev').disabled = st.viewY === new Date().getUTCFullYear() && st.viewM <= new Date().getUTCMonth();
  }

  function onDayClick(iso) {
    const today = U.todayIso();
    if (iso < today) return;
    const { ci, co } = st.sel;

    if (!ci || co || iso <= ci) {
      // Pilih check-in baharu: malam pertama mesti tersedia
      const o = E.occupancy(iso, U.addDays(iso, 1)).get(iso);
      if (o) { UI.toast('Tarikh ini tidak tersedia. Sila pilih tarikh lain.', 'warn'); return; }
      st.sel = { ci: iso, co: null };
    } else {
      // Pilih check-out: semua malam antara ci dan iso mesti tersedia
      const chk = E.check(ci, iso);
      if (!chk.ok) { UI.toast('Julat ini mengandungi malam yang tidak tersedia.', 'warn'); return; }
      st.sel = { ci, co: iso };
    }
    syncInputs();
    renderCalendar();
    clearQuote();
  }

  /* ---------------- Borang tempahan ---------------- */

  function syncInputs() {
    const inCi = $('#bkCheckIn');
    const inCo = $('#bkCheckOut');
    inCi.value = st.sel.ci || '';
    inCo.value = st.sel.co || '';
    inCi.min = U.todayIso();
    inCo.min = st.sel.ci ? U.addDays(st.sel.ci, 1) : U.todayIso();
  }

  function clearErrors() {
    $$('.field .err, .block-err').forEach((el) => { el.textContent = ''; });
    $$('.field.has-error').forEach((el) => el.classList.remove('has-error'));
    const box = $('#formMsg');
    box.innerHTML = '';
    box.classList.add('hidden');
  }

  function setFieldError(name, msg) {
    const el = document.querySelector(`[data-err="${name}"]`);
    if (el) el.textContent = msg;
    const fld = el && el.closest('.field, .check');
    if (fld && fld.classList.contains('field')) fld.classList.add('has-error');
  }

  function showFormMsg(msgs) {
    const box = $('#formMsg');
    box.innerHTML = `<div class="alert alert-err">${UI.icon('alert')}<div>${msgs.map((m) => `<div>${esc(m)}</div>`).join('')}</div></div>`;
    box.classList.remove('hidden');
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function clearQuote() {
    st.quoted = false;
    $('#quoteBox').classList.add('hidden');
    $('#guestFields').disabled = true;
    $('#btnHold').disabled = true;
  }

  function readStay() {
    return {
      checkIn: $('#bkCheckIn').value,
      checkOut: $('#bkCheckOut').value,
      adults: Number($('#bkAdults').value),
      children: Number($('#bkChildren').value || 0)
    };
  }

  function onQuote() {
    clearErrors();
    const stay = readStay();
    const s = S.settings();
    const msgs = [];

    if (!U.isIso(stay.checkIn)) setFieldError('checkIn', 'Sila pilih tarikh check-in.');
    if (!U.isIso(stay.checkOut)) setFieldError('checkOut', 'Sila pilih tarikh check-out.');
    if (!Number.isInteger(stay.adults) || stay.adults < 1) setFieldError('adults', 'Sekurang-kurangnya seorang dewasa.');
    if (!Number.isInteger(stay.children) || stay.children < 0) setFieldError('children', 'Bilangan tidak sah.');
    if (U.isIso(stay.checkIn) && U.isIso(stay.checkOut)) {
      const errs = E.validateStay(stay, s);
      errs.forEach((m) => {
        if (/check-out/i.test(m)) setFieldError('checkOut', m);
        else if (/check-in/i.test(m)) setFieldError('checkIn', m);
        else if (/dewasa|kanak|tetamu|Kapasiti/i.test(m)) setFieldError('adults', m);
        else msgs.push(m);
      });
      if (!errs.length) {
        const avail = E.check(stay.checkIn, stay.checkOut);
        if (!avail.ok) msgs.push('Tarikh dipilih tidak tersedia: ' + avail.conflicts.map(U.fmtDate).join(', ') + '.');
      }
    }
    if (msgs.length || document.querySelector('.field.has-error')) {
      showFormMsg(msgs.length ? msgs : ['Sila semak ruangan yang ditandakan.']);
      return;
    }

    const q = P.quote(stay, s);
    if (q.missing.length) {
      showFormMsg(['Kadar belum lengkap untuk: ' + [...new Set(q.missing)].join(', ') + '. Sila hubungi pemilik.']);
      return;
    }
    renderQuote(q);
    st.quoted = true;
    $('#guestFields').disabled = false;
    $('#btnHold').disabled = false;
    st.adults = stay.adults;
    st.children = stay.children;
  }

  function renderQuote(q) {
    $('#quoteBox').classList.remove('hidden');
    $('#quoteDemo').classList.toggle('hidden', !q.demo);
    $('#quoteNights').innerHTML = q.nights.map((n) => `
      <tr><td>${U.fmtDate(n.date)}</td><td><span class="badge ${n.tier === 'weekend' || n.tier === 'holiday' || n.tier === 'special' ? 'badge-warn' : 'badge-mute'}">${esc(n.label)}</span></td><td class="num">${U.rm(n.rate)}</td></tr>`).join('');

    const rows = [
      ['Jumlah malam', `${q.nightCount} malam`],
      ['Subjumlah penginapan', U.rm(q.subtotal)]
    ];
    if (q.extraGuests > 0) rows.push([`Tetamu tambahan (${q.extraCount})`, U.rm(q.extraGuests)]);
    if (q.cleaning > 0) rows.push(['Yuran pembersihan', U.rm(q.cleaning)]);
    if (q.securityDeposit > 0) rows.push(['Deposit keselamatan (dipulangkan)', U.rm(q.securityDeposit)]);
    if (q.discount > 0) rows.push(['Diskaun', '− ' + U.rm(q.discount)]);
    $('#quoteTotals').innerHTML = rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')
      + `<div class="grand"><dt>Jumlah</dt><dd>${U.rm(q.total)}</dd></div>`;
  }

  function readGuest() {
    return {
      name: $('#bkName').value.trim(),
      phone: $('#bkPhone').value.trim(),
      email: $('#bkEmail').value.trim(),
      terms: $('#bkTerms').checked,
      whatsapp: $('#bkWa').checked
    };
  }

  function onHold(e) {
    e.preventDefault();
    if (!st.quoted) return onQuote();
    clearErrors();
    const guest = readGuest();
    const errs = E.validateGuest(guest);
    const map = { name: 'name', phone: 'phone', email: 'email', terms: 'terms' };
    Object.keys(errs).forEach((k) => setFieldError(map[k], errs[k]));
    if (Object.keys(errs).length) {
      showFormMsg(['Sila lengkapkan maklumat tetamu.']);
      return;
    }

    const stay = readStay();
    try {
      const b = E.createBooking({
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        adults: stay.adults,
        children: stay.children,
        requests: $('#bkRequests').value,
        guest
      }, { status: 'Holding', source: 'Website' });
      sessionStorage.setItem(C.pendingKey, b.id);
      openPayment(b.id);
      renderCalendar();
      UI.toast('Tarikh anda ditahan selama 10 minit.', 'ok');
    } catch (err) {
      showFormMsg([err.message]);
      renderCalendar();
    }
  }

  /* ---------------- Pembayaran & tahanan ---------------- */

  function openPayment(id) {
    const b = S.get('bookings', id);
    if (!b) return;
    st.activeId = id;
    const s = S.settings();
    const box = $('#paymentBox');
    box.classList.remove('hidden');

    $('#payRef').innerHTML = `Rujukan tempahan: <strong>${esc(b.id)}</strong> · ${U.fmtDate(b.stay.checkIn)} → ${U.fmtDate(b.stay.checkOut)} · Jumlah ${U.rm(b.pricing.total)}`;
    $('#planFullAmt').textContent = U.rm(b.pricing.total);

    const depo = P.requiredFor(b.pricing.total, 'deposit', s);
    const depWrap = $('#planDepositWrap');
    const depInput = depWrap.querySelector('input');
    if (depo === null) {
      depWrap.classList.add('is-disabled');
      depInput.disabled = true;
      $('#planDepositAmt').textContent = 'Belum dikonfigurasi oleh pemilik';
    } else {
      depWrap.classList.remove('is-disabled');
      depInput.disabled = false;
      $('#planDepositAmt').textContent = U.rm(depo) + ' sekarang · baki kemudian';
    }
    const plan = b.paymentPlan || 'full';
    box.querySelector(`input[name="plan"][value="${plan}"]`).checked = true;
    if (plan === 'deposit' && depo === null) box.querySelector('input[name="plan"][value="full"]').checked = true;

    const pay = s.payment;
    $('#duitnowQr').innerHTML = pay.duitnowQr
      ? `<img src="${esc(pay.duitnowQr)}" alt="Kod QR DuitNow pemilik">`
      : `<div class="placeholder-box">QR DuitNow belum dimuat naik oleh pemilik</div>`;
    const bank = [
      ['Nama akaun', pay.accountName], ['Bank', pay.bankName], ['No. akaun', pay.accountNo], ['DuitNow ID', pay.duitnowId]
    ];
    $('#bankInfo').innerHTML = bank.map(([k, v]) => `<dt>${k}</dt><dd>${v ? esc(v) : '<span class="muted">Belum diisi</span>'}</dd>`).join('');
    $('#payInstr').textContent = pay.instructions || 'Sila buat bayaran menggunakan DuitNow QR, kemudian muat naik bukti di bawah.';

    $('#pfDate').value = U.todayIso();
    $('#pfDate').max = U.todayIso();
    setPayAmount(b);

    // Keadaan semasa
    $('#proofDone').classList.add('hidden');
    $('#expiredBox').classList.add('hidden');
    $('#proofForm').classList.remove('hidden');
    if (b.bookingStatus === 'Awaiting Payment') {
      $('#proofForm').classList.add('hidden');
      $('#proofDone').classList.remove('hidden');
      $('#countdown').classList.add('hidden');
    } else {
      $('#countdown').classList.remove('hidden');
      startTimer();
    }
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function setPayAmount(b) {
    const amt = b.requiredAmount || b.pricing.total;
    $('#pfAmount').value = (amt / 100).toFixed(2);
    $('#pfAmount').max = (b.pricing.total / 100).toFixed(2);
  }

  function startTimer() {
    stopTimer();
    tick();
    st.timer = setInterval(tick, 1000);
  }

  function stopTimer() {
    if (st.timer) clearInterval(st.timer);
    st.timer = null;
  }

  function tick() {
    const b = S.get('bookings', st.activeId);
    if (!b) return stopTimer();
    const cd = $('#countdown');
    if (b.bookingStatus !== 'Holding') {
      stopTimer();
      if (b.bookingStatus === 'Expired') showExpired();
      return;
    }
    const left = Math.max(0, Math.ceil((b.holdExpiresAt - Date.now()) / 1000));
    const mm = U.pad(Math.floor(left / 60));
    const ss = U.pad(left % 60);
    $('#cdText').textContent = `${mm}:${ss}`;
    cd.classList.toggle('is-low', left <= 60);
    if (left <= 0) {
      E.sweep();
      stopTimer();
      showExpired();
      renderCalendar();
    }
  }

  function showExpired() {
    $('#cdText').textContent = '00:00';
    $('#expiredBox').classList.remove('hidden');
    $('#proofForm').classList.add('hidden');
    UI.toast('Tempoh tahanan telah tamat.', 'warn');
  }

  const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
  const MAX_BYTES = 5 * 1024 * 1024;

  function onProof(e) {
    e.preventDefault();
    clearErrors();
    const amount = parseFloat($('#pfAmount').value);
    const paidDate = $('#pfDate').value;
    const file = $('#pfFile').files[0];
    let bad = false;

    if (!(amount > 0)) { setFieldError('proofAmount', 'Jumlah mesti lebih daripada RM0.'); bad = true; }
    if (!U.isIso(paidDate) || paidDate > U.todayIso()) { setFieldError('proofDate', 'Tarikh bayaran tidak sah.'); bad = true; }
    if (!file) { setFieldError('proofFile', 'Sila muat naik bukti pembayaran.'); bad = true; }
    else if (!ALLOWED_TYPES.includes(file.type)) { setFieldError('proofFile', 'Format fail mesti JPG, PNG atau PDF.'); bad = true; }
    else if (file.size > MAX_BYTES) { setFieldError('proofFile', 'Saiz fail melebihi 5MB.'); bad = true; }
    if (bad) { showFormMsg(['Sila semak maklumat bukti pembayaran.']); return; }

    try {
      E.submitProof(st.activeId, {
        amount: U.toSen(amount),
        paidDate,
        fileName: file.name,
        fileSize: file.size,
        note: $('#pfNote').value.trim()
      });
    } catch (err) {
      showFormMsg([err.message]);
      if (/tamat/i.test(err.message)) showExpired();
      return;
    }
    stopTimer();
    $('#countdown').classList.add('hidden');
    $('#proofForm').classList.add('hidden');
    $('#proofDone').classList.remove('hidden');
    $('#payRef').innerHTML += ' · <span class="badge badge-warn">Menunggu semakan</span>';
    renderCalendar();
    UI.toast('Bukti pembayaran diterima. Menunggu semakan manual.', 'ok');
  }

  function restorePending() {
    const id = sessionStorage.getItem(C.pendingKey);
    if (!id) return;
    const b = S.get('bookings', id);
    if (b && (b.bookingStatus === 'Holding' || b.bookingStatus === 'Awaiting Payment')) {
      openPayment(id);
    } else {
      sessionStorage.removeItem(C.pendingKey);
    }
  }

  /* ---------------- Carian ringkas (hero) ---------------- */

  function onHeroSearch(e) {
    e.preventDefault();
    const f = e.currentTarget;
    const ci = f.checkIn.value;
    const co = f.checkOut.value;
    const guests = Number(f.guests.value) || 1;
    if (!U.isIso(ci) || !U.isIso(co) || co <= ci) {
      UI.toast('Sila pilih tarikh check-in dan check-out yang sah.', 'warn');
      return;
    }
    if (E.check(ci, co).ok === false) {
      UI.toast('Julat tarikh ini mempunyai malam yang tidak tersedia.', 'warn');
    }
    st.sel = { ci, co };
    st.adults = guests;
    $('#bkAdults').value = guests;
    const d = new Date(ci + 'T00:00:00Z');
    st.viewY = d.getUTCFullYear();
    st.viewM = d.getUTCMonth();
    syncInputs();
    renderCalendar();
    clearQuote();
    $('#tempah').scrollIntoView({ behavior: 'smooth' });
  }

  /* ---------------- Dasar (modal) ---------------- */

  function openPolicy(key) {
    const s = S.settings();
    const text = key === 'houseRules'
      ? (s.property.houseRules || s.policies.houseRules)
      : s.policies[key];
    UI.modal({
      title: POLICY_TITLES[key] || 'Maklumat',
      size: 'md',
      body: text
        ? `<div class="prose">${esc(text).replace(/\n/g, '<br>')}</div>`
        : `<div class="placeholder-box" style="padding:1.5rem">Kandungan belum disediakan oleh pemilik. Teks ini akan disemak sebelum mod production.</div>`,
      footer: '<button class="btn btn-primary" type="button" data-modal-close>Tutup</button>'
    });
  }

  /* ---------------- Permulaan ---------------- */

  function bindEvents() {
    // Header
    const header = $('#siteHeader');
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const toggle = $('#navToggle');
    const nav = $('#mainNav');
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
    });
    nav.addEventListener('click', (e) => {
      if (e.target.tagName === 'A') { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); }
    });

    // Dasar
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-policy]');
      if (a) { e.preventDefault(); openPolicy(a.dataset.policy); }
    });

    // Hero
    $('#heroSearch').addEventListener('submit', onHeroSearch);

    // Kalendar
    $('#calMonths').addEventListener('click', (e) => {
      const b = e.target.closest('[data-date]');
      if (b && !b.disabled) onDayClick(b.dataset.date);
    });
    $('#calPrev').addEventListener('click', () => { st.viewM -= isWide() ? 2 : 1; normaliseView(); renderCalendar(); });
    $('#calNext').addEventListener('click', () => { st.viewM += isWide() ? 2 : 1; normaliseView(); renderCalendar(); });
    window.addEventListener('resize', U.debounce(renderCalendar, 150));

    // Borang tarikh
    $('#bkCheckIn').addEventListener('change', (e) => {
      const v = e.target.value;
      if (!U.isIso(v)) { st.sel = { ci: null, co: null }; }
      else {
        st.sel = { ci: v, co: st.sel.co && st.sel.co > v ? st.sel.co : null };
        const d = new Date(v + 'T00:00:00Z');
        st.viewY = d.getUTCFullYear(); st.viewM = d.getUTCMonth();
      }
      syncInputs(); renderCalendar(); clearQuote();
    });
    $('#bkCheckOut').addEventListener('change', (e) => {
      const v = e.target.value;
      if (U.isIso(v) && st.sel.ci && v > st.sel.ci) st.sel.co = v;
      else st.sel.co = null;
      syncInputs(); renderCalendar(); clearQuote();
    });
    $('#btnClearDates').addEventListener('click', () => {
      st.sel = { ci: null, co: null }; syncInputs(); renderCalendar(); clearQuote(); clearErrors();
    });
    $('#btnQuote').addEventListener('click', onQuote);
    $('#bookingForm').addEventListener('submit', onHold);
    $('#bookingForm').addEventListener('input', (e) => {
      if (e.target.closest('.field')) e.target.closest('.field').classList.remove('has-error');
    });

    // Pembayaran
    $('#paymentBox').addEventListener('change', (e) => {
      if (e.target.name === 'plan' && st.activeId) {
        try {
          const b = E.choosePlan(st.activeId, e.target.value);
          setPayAmount(b);
        } catch (err) {
          UI.toast(err.message, 'warn');
        }
      }
    });
    $('#pfFile').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (f) UI.toast('Fail disimpan sebagai metadata demo sahaja. Muat naik sebenar disediakan pada Phase 4–5.', 'info');
    });
    $('#proofForm').addEventListener('submit', onProof);

    // Galeri
    $('#galleryFilters').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      st.gallery.cat = b.dataset.cat;
      renderGallery();
    });
    $('#galleryGrid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-idx]');
      if (b) openLightbox(Number(b.dataset.idx));
    });
    $('#lbClose').addEventListener('click', closeLightbox);
    $('#lbPrev').addEventListener('click', () => { st.gallery.idx--; paintLightbox(); });
    $('#lbNext').addEventListener('click', () => { st.gallery.idx++; paintLightbox(); });
    $('#lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') closeLightbox(); });
    document.addEventListener('keydown', (e) => {
      if ($('#lightbox').classList.contains('hidden')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') { st.gallery.idx--; paintLightbox(); }
      if (e.key === 'ArrowRight') { st.gallery.idx++; paintLightbox(); }
    });
  }

  function normaliseView() {
    const d = new Date(Date.UTC(st.viewY, st.viewM, 1));
    st.viewY = d.getUTCFullYear();
    st.viewM = d.getUTCMonth();
    const now = new Date();
    if (st.viewY < now.getUTCFullYear() || (st.viewY === now.getUTCFullYear() && st.viewM < now.getUTCMonth())) {
      st.viewY = now.getUTCFullYear();
      st.viewM = now.getUTCMonth();
    }
  }

  // Gambar hero contoh + fallback jika mana-mana gambar gagal dimuat
  function applyImages() {
    const media = $('.hero-media');
    const heroUrl = C.sampleImages && C.sampleImages.hero;
    if (media && heroUrl) {
      const probe = new Image();
      probe.onload = () => {
        media.style.backgroundImage = `url("${heroUrl}")`;
        media.style.backgroundSize = 'cover';
        media.style.backgroundPosition = 'center';
        media.classList.add('has-image');
        media.setAttribute('aria-label', 'Gambar contoh ruang tamu (sementara)');
      };
      probe.src = heroUrl;
    }
    document.addEventListener('error', (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || img.dataset.failed) return;
      img.dataset.failed = '1';
      const box = document.createElement('div');
      box.className = 'placeholder-box';
      box.style.cssText = 'position:absolute;inset:0;border-radius:0';
      box.textContent = (img.alt || 'Gambar') + ' — tidak dapat dimuat';
      img.replaceWith(box);
    }, true);
  }

  function init() {
    S.init();
    applyImages();
    E.sweep();
    const now = new Date();
    st.viewY = now.getUTCFullYear();
    st.viewM = now.getUTCMonth();
    $('#year').textContent = now.getUTCFullYear();

    applySettings();
    renderGallery();
    syncInputs();
    renderCalendar();
    bindEvents();
    restorePending();

    // Semak tahanan tamat tempoh setiap 15 saat (sweep demo; production: Cloud Scheduler)
    setInterval(() => {
      if (E.sweep() > 0) renderCalendar();
    }, 15000);
  }

  document.addEventListener('DOMContentLoaded', init);
  V.customer = { init, renderCalendar };
})(window.VIRELLO);
