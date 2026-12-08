/*
 * VIRELLO — lapisan data DEMO (LocalStorage)
 * ---------------------------------------------------------------
 * API ini sengaja menyerupai repositori Firestore supaya kod UI tidak perlu
 * diubah banyak apabila Phase 2 (Firebase) disambungkan:
 *   list(col), get(col, id), put(col, doc), del(col, id), settings(), setSettings(patch)
 *
 * Had: LocalStorage tidak selamat, tidak selari (multi-tab), dan tidak boleh
 * dipercayai untuk ketersediaan sebenar. Ia hanya untuk prototaip.
 */
(function (V) {
  'use strict';

  const C = V.config;
  const U = V.utils;

  const COLLECTIONS = ['bookings', 'payments', 'blockedDates', 'gallery', 'reviews', 'housekeeping', 'guests', 'auditLogs'];

  let db = null;

  function fresh() {
    const d = { settings: V.defaults(), counters: {} };
    COLLECTIONS.forEach((c) => { d[c] = []; });
    d.housekeeping = [{ id: 'main-property', status: 'Ready', updatedAt: Date.now() }];
    return d;
  }

  // Gabungan dalam (deep merge) supaya tetapan baharu tidak hilang apabila data lama dimuatkan
  function merge(base, extra) {
    if (!U.isObj(extra)) return extra === undefined ? base : extra;
    const out = U.isObj(base) ? { ...base } : {};
    Object.keys(extra).forEach((k) => {
      out[k] = U.isObj(base && base[k]) && U.isObj(extra[k]) ? merge(base[k], extra[k]) : extra[k];
    });
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(C.storageKey);
      if (!raw) return fresh();
      const parsed = JSON.parse(raw);
      const base = fresh();
      const out = { ...base, ...parsed };
      out.settings = merge(V.defaults(), parsed.settings || {});
      COLLECTIONS.forEach((c) => { if (!Array.isArray(out[c])) out[c] = []; });
      if (!U.isObj(out.counters)) out.counters = {};
      return out;
    } catch (err) {
      console.warn('[VIRELLO] Data demo rosak, dimulakan semula.', err);
      return fresh();
    }
  }

  function save() {
    try {
      localStorage.setItem(C.storageKey, JSON.stringify(db));
    } catch (err) {
      console.error(err);
      if (V.ui) V.ui.toast('Gagal menyimpan data demo (storan penuh?).', 'err');
    }
  }

  const S = {
    init() { db = load(); return S; },

    all(col) { return db[col].slice(); },
    get(col, id) { return db[col].find((x) => x.id === id) || null; },

    put(col, doc) {
      if (!doc || !doc.id) throw new Error('Dokumen mesti mempunyai id.');
      const i = db[col].findIndex((x) => x.id === doc.id);
      doc.updatedAt = Date.now();
      if (i >= 0) {
        db[col][i] = doc;
      } else {
        doc.createdAt = doc.createdAt || Date.now();
        db[col].push(doc);
      }
      save();
      return doc;
    },

    del(col, id) {
      db[col] = db[col].filter((x) => x.id !== id);
      save();
    },

    settings() { return db.settings; },

    setSettings(patch) {
      db.settings = merge(db.settings, patch);
      save();
      return db.settings;
    },

    // Nombor berurutan selamat: dikira di storan (kelak Cloud Function / Firestore transaction).
    // Format: PREFIX-YYYY-0001
    nextNumber(kind, prefix) {
      const y = new Date().getFullYear();
      const key = kind + '-' + y;
      db.counters[key] = (db.counters[key] || 0) + 1;
      save();
      return prefix + '-' + y + '-' + String(db.counters[key]).padStart(4, '0');
    },

    audit(action, detail, ref) {
      db.auditLogs.unshift({
        id: U.uid('log'),
        action,
        detail: detail || '',
        ref: ref || '',
        actor: sessionStorage.getItem(C.sessionKey) || 'Sistem',
        at: Date.now()
      });
      db.auditLogs = db.auditLogs.slice(0, 500);
      save();
    },

    reset() {
      db = fresh();
      save();
    },

    // Padam hanya rekod yang ditanda isDemo (dipakai oleh "Padam data demo")
    clearDemoRecords() {
      ['bookings', 'payments', 'guests', 'blockedDates'].forEach((c) => {
        db[c] = db[c].filter((x) => !x.isDemo);
      });
      db.counters = {};
      this.audit('Data contoh DEMO dipadam', 'Rekod ditandakan isDemo sahaja', '');
    }
  };

  V.store = S;
})(window.VIRELLO);
