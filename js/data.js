/*
 * data.js — lapisan data: stale-while-revalidate, gabung baca per tik (batch),
 * deduplikasi permintaan yang sama, dan pengisian cache dari hasil _sesudah.
 */
(function () {
  'use strict';

  var SEGAR_MS = (window.APP_CONFIG && APP_CONFIG.BATAS_SEGAR_MS) || 30000;

  function hitung(d) {
    var s = JSON.stringify(d) || '', h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return h;
  }

  var Data = {
    c: {},            // cache: kunci → { d, t, h, tulis }
    inflight: {},     // permintaan yang sedang berjalan
    epoch: 0,         // naik setiap tulis; hasil latar dari epoch lama dibuang
    antre: null,      // antrean baca dalam satu tik
    dipakai: {},      // kunci yang sedang ditampilkan halaman

    kunci: function (aksi, p) { return aksi + '|' + JSON.stringify(p || {}); },

    /* Baca. Data basi ditampilkan dulu, lalu diperbarui di latar. */
    ambil: function (aksi, p, o) {
      o = o || {};
      var k = this.kunci(aksi, p), e = this.c[k];
      this.dipakai[k] = 1;
      if (e && !o.segar && !e.tulis) {
        if (Date.now() - e.t > SEGAR_MS) this.latar(aksi, p, k);
        return Promise.resolve(e.d);
      }
      return this.jaringan(aksi, p, k, false);
    },

    latar: function (aksi, p, k) {
      if (this.inflight[k]) return;
      this.jaringan(aksi, p, k, true).catch(function () { /* abaikan galat latar */ });
    },

    jaringan: function (aksi, p, k, latar) {
      var self = this, ep = this.epoch;
      if (this.inflight[k]) return this.inflight[k];
      var pr = this.antrekan(aksi, p).then(function (d) {
        delete self.inflight[k];
        if (latar && ep !== self.epoch) return d;          // sudah ada tulis: hasil ini basi
        var lama = self.c[k], h = hitung(d);
        self.c[k] = { d: d, t: Date.now(), h: h, tulis: false };
        if (latar && lama && lama.h !== h && self.dipakai[k] && window.Router) Router.segarkanDiam();
        return d;
      }, function (er) {
        delete self.inflight[k];
        throw er;
      });
      this.inflight[k] = pr;
      return pr;
    },

    /* Semua baca dalam satu tik dikirim sebagai satu 'batch' (maks. 10). */
    antrekan: function (aksi, p) {
      var self = this;
      return new Promise(function (ok, gagal) {
        if (!self.antre) {
          self.antre = [];
          setTimeout(function () { self.kirimAntre(); }, 0);
        }
        self.antre.push({ a: aksi, p: p, ok: ok, gagal: gagal });
      });
    },

    kirimAntre: function () {
      var q = this.antre;
      this.antre = null;
      while (q && q.length) {
        var paket = q.splice(0, 10);
        if (paket.length === 1) {
          var j = paket[0];
          API.panggil(j.a, j.p, { baca: true }).then(j.ok, j.gagal);
          continue;
        }
        (function (paket) {
          API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { baca: true })
            .then(function (hasil) {
              paket.forEach(function (j, i) {
                var r = hasil[i] || {};
                if (r.ok) j.ok(r.data);
                else { var er = r.error || {}; j.gagal(new window.ApiError(er.code, er.message, er.fields)); }
              });
            }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
        })(paket);
      }
    },

    /* Setelah tulis: semua cache wajib diambil ulang, kecuali yang sudah dikirim lewat _sesudah. */
    setelahTulis: function (minta, hasil) {
      var self = this;
      this.epoch++;
      Object.keys(this.c).forEach(function (k) { self.c[k].tulis = true; });
      (hasil || []).forEach(function (r, i) {
        var q = minta && minta[i];
        if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hitung(r.data), tulis: false };
      });
    },

    hapusSemua: function () {
      this.c = {};
      this.inflight = {};
      this.epoch++;
    },

    /* Ambil lebih dulu saat idle, atau segera bila user menunjukkan niat (kursor/jari di tautan). */
    prefetch: function (daftar, segera) {
      var self = this;
      var jalan = function () {
        (daftar || []).forEach(function (x) {
          var k = self.kunci(x[0], x[1]);
          if (!self.c[k] && !self.inflight[k]) self.jaringan(x[0], x[1] || {}, k, true).catch(function () { });
        });
      };
      if (segera) jalan();
      else if (window.requestIdleCallback) requestIdleCallback(jalan, { timeout: 2500 });
      else setTimeout(jalan, 900);
    }
  };

  window.Data = Data;
  window.Q = function (aksi, p, o) { return Data.ambil(aksi, p, o); };
  window.T = function (aksi, p, o) { return API.panggil(aksi, p, o); };
})();
