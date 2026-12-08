/*
 * VIRELLO — fungsi utiliti (tiada kebergantungan DOM)
 * Tarikh: semua tarikh ialah rentetan ISO 'YYYY-MM-DD' (zon Asia/Kuala_Lumpur).
 * Wang: semua nilai disimpan sebagai integer sen (RM430.00 = 43000).
 */
(function (V) {
  'use strict';

  const C = V.config;
  const U = {};

  U.pad = (n) => String(n).padStart(2, '0');

  // Escape HTML untuk mengelakkan XSS apabila memaparkan input pengguna
  U.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  U.uid = (prefix) => (prefix ? prefix + '_' : '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // Tarikh semasa mengikut zon waktu Malaysia
  U.todayIso = () => new Intl.DateTimeFormat('en-CA', {
    timeZone: C.timezone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());

  U.isIso = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(U.parseIso(s));
  U.parseIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  U.isoOf = (dt) => dt.toISOString().slice(0, 10);
  U.addDays = (s, n) => { const d = U.parseIso(s); d.setUTCDate(d.getUTCDate() + n); return U.isoOf(d); };
  U.nightsBetween = (a, b) => Math.round((U.parseIso(b) - U.parseIso(a)) / 86400000);
  // Senarai malam: [ci, co) — tarikh check-out TIDAK termasuk
  U.nightList = (a, b) => { const out = []; for (let d = a; d < b; d = U.addDays(d, 1)) out.push(d); return out; };
  U.dow = (s) => U.parseIso(s).getUTCDay();

  U.fmtDate = (s) => U.isIso(s)
    ? new Intl.DateTimeFormat('ms-MY', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(U.parseIso(s))
    : '—';
  U.fmtDateLong = (s) => U.isIso(s)
    ? new Intl.DateTimeFormat('ms-MY', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(U.parseIso(s))
    : '—';
  U.fmtDateTime = (ts) => ts
    ? new Intl.DateTimeFormat('ms-MY', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: C.timezone }).format(new Date(ts))
    : '—';
  U.monthLabel = (y, m) => new Intl.DateTimeFormat('ms-MY', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m, 1)));

  // Wang
  U.rm = (sen) => 'RM ' + (Number(sen || 0) / 100).toLocaleString('ms-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  U.toSen = (ringgit) => Math.round(Number(ringgit) * 100);
  U.fromSen = (sen) => (sen == null || sen === '' ? '' : (Number(sen) / 100).toFixed(2));

  // Pengesahan input
  U.phoneOk = (p) => /^(\+?60|0)1[0-46-9]\d{7,8}$/.test(String(p || '').replace(/[\s-]/g, ''));
  U.normPhone = (p) => String(p || '').replace(/[\s-]/g, '').replace(/^\+?60/, '0');
  U.emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || ''));
  U.isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

  U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  V.utils = U;
})(window.VIRELLO);
