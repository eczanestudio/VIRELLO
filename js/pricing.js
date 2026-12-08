/*
 * VIRELLO — enjin harga (tiada kebergantungan DOM)
 * Keutamaan kadar (spesifikasi):
 *   1. Tarikh Khas  2. Cuti Umum  3. Cuti Sekolah  4. Hujung Minggu  5. Hari Biasa
 * Setiap malam dikira secara berasingan. Semua nilai dalam sen.
 *
 * Nota: frontend hanya memaparkan anggaran harga. Harga sebenar mesti dikira
 * semula di Cloud Functions (Phase 3) sebelum tempahan dicipta.
 */
(function (V) {
  'use strict';

  const C = V.config;
  const U = V.utils;
  const P = {};

  /**
   * Menyelesaikan nilai berkesan. Dalam mod DEMO, nilai null diganti dengan demoFallback
   * dan dikenal pasti melalui `demo: true`. Dalam PRODUCTION, nilai null kekal null.
   */
  P.effective = (s) => {
    const demo = C.mode === 'DEMO';
    const fb = C.demoFallback;
    const pick = (v, f) => (v === null || v === undefined ? (demo ? f : null) : v);
    const pr = s.pricing;
    const pay = s.payment;
    return {
      demo,
      rates: {
        weekday: pick(pr.weekday, fb.rates.weekday),
        weekend: pick(pr.weekend, fb.rates.weekend),
        holiday: pick(pr.holiday, fb.rates.holiday),
        school: pick(pr.school, fb.rates.school)
      },
      baseGuests: pick(pr.baseGuests, fb.baseGuests),
      extraGuestFee: pick(pr.extraGuestFee, fb.extraGuestFee) || 0,
      cleaningFee: pick(pr.cleaningFee, fb.cleaningFee) || 0,
      securityDeposit: pr.securityDeposit || 0,
      minNights: pr.minNights || 1,
      maxNights: pr.maxNights || null,
      maxGuests: pick(s.property.maxGuests, fb.maxGuests),
      weekendDays: pr.weekendDays || [5, 6],
      specialRates: pr.specialRates || {},
      publicHolidays: pr.publicHolidays || [],
      schoolRanges: pr.schoolRanges || [],
      deposit: {
        mode: pick(pay.depositMode, fb.depositMode),
        value: pick(pay.depositValue, fb.depositValue)
      }
    };
  };

  // Tentukan kadar bagi satu malam
  P.tierFor = (d, e) => {
    const sp = e.specialRates[d];
    if (sp) return { tier: 'special', label: sp.label || 'Tarikh Khas', rate: sp.rate };
    if (e.publicHolidays.includes(d)) return { tier: 'holiday', label: 'Cuti Umum', rate: e.rates.holiday };
    if (e.schoolRanges.some((r) => d >= r.from && d <= r.to)) return { tier: 'school', label: 'Cuti Sekolah', rate: e.rates.school };
    if (e.weekendDays.includes(U.dow(d))) return { tier: 'weekend', label: 'Hujung Minggu', rate: e.rates.weekend };
    return { tier: 'weekday', label: 'Hari Biasa', rate: e.rates.weekday };
  };

  /**
   * Kira sebut harga untuk satu penginapan.
   * stay: { checkIn, checkOut, adults, children }
   * Return: { nights[], subtotal, extraCount, extraGuests, cleaning, securityDeposit, total, missing[], demo }
   */
  P.quote = (stay, settings) => {
    const e = P.effective(settings);
    const dates = U.nightList(stay.checkIn, stay.checkOut);
    const missing = [];

    const nights = dates.map((d) => {
      const t = P.tierFor(d, e);
      if (t.rate === null || t.rate === undefined) missing.push(t.label);
      return { date: d, tier: t.tier, label: t.label, rate: t.rate || 0 };
    });

    const subtotal = nights.reduce((a, n) => a + n.rate, 0);
    const guests = (Number(stay.adults) || 0) + (Number(stay.children) || 0);
    const extraCount = e.baseGuests === null ? 0 : Math.max(0, guests - e.baseGuests);
    const extraGuests = extraCount * e.extraGuestFee * dates.length;
    const cleaning = e.cleaningFee;
    const securityDeposit = e.securityDeposit;
    const total = subtotal + extraGuests + cleaning + securityDeposit;

    return {
      nights,
      nightCount: dates.length,
      subtotal,
      extraCount,
      extraGuests,
      cleaning,
      securityDeposit,
      discount: 0,
      total,
      missing: [...new Set(missing)],
      demo: e.demo
    };
  };

  /**
   * Jumlah yang perlu dibayar bagi pelan bayaran.
   * 'full' => jumlah penuh. 'deposit' => ikut tetapan deposit. Return null jika deposit tidak dikonfigurasi.
   */
  P.requiredFor = (total, plan, settings) => {
    if (plan === 'full') return total;
    if (plan !== 'deposit') return null;
    const e = P.effective(settings);
    if (!e.deposit.mode || e.deposit.value === null) return null;
    if (e.deposit.mode === 'percent') return Math.round(total * (Number(e.deposit.value) / 100));
    if (e.deposit.mode === 'fixed') return Math.min(total, Number(e.deposit.value));
    return null;
  };

  V.pricing = P;
})(window.VIRELLO);
