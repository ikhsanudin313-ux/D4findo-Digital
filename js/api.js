/*
 * api.js — klien REST ke Google Apps Script.
 * POST text/plain (tanpa preflight CORS). Baca diulang otomatis bila jaringan putus;
 * tulis TIDAK pernah diulang otomatis saat jaringan putus (hindari data dobel).
 */
(function () {
  'use strict';

  var KUNCI_SESI = 'd4findo.sesi';
  var BATAS_MS = 45000;

  function cfg() { return window.APP_CONFIG || {}; }

  function ApiError(kode, pesan, isian) {
    this.kode = kode || 'SERVER';
    this.message = pesan || 'Terjadi kesalahan.';
    this.isian = isian || null;
  }
  ApiError.prototype = Object.create(Error.prototype);
  ApiError.prototype.constructor = ApiError;

  var Sesi = {
    baca: function () {
      try { return JSON.parse(localStorage.getItem(KUNCI_SESI) || 'null'); } catch (e) { return null; }
    },
    simpan: function (token, me) {
      localStorage.setItem(KUNCI_SESI, JSON.stringify({ token: token, me: me }));
    },
    token: function () { var s = Sesi.baca(); return s ? s.token : ''; },
    me: function () { var s = Sesi.baca(); return s ? s.me : null; },
    setToken: function (t) {
      var s = Sesi.baca();
      if (s && t) { s.token = t; localStorage.setItem(KUNCI_SESI, JSON.stringify(s)); }
    },
    hapus: function () {
      localStorage.removeItem(KUNCI_SESI);
      try { sessionStorage.removeItem('d4findo.boot'); } catch (e) { /* abaikan */ }
      if (window.Data) Data.hapusSemua();
    }
  };

  function espera(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  var sibuk = 0;
  function tandaSibuk(delta) {
    sibuk = Math.max(0, sibuk + delta);
    var a = document.getElementById('app');
    if (a) a.classList.toggle('busy', sibuk > 0);
  }

  function kirim(req, bolehUlang, coba) {
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, BATAS_MS);
    return fetch(cfg().GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(req),
      redirect: 'follow',
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      clearTimeout(batas);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(function (t) {
      var j;
      try { j = JSON.parse(t); } catch (e) {
        throw new ApiError('FORMAT', 'Respons server tidak valid. Periksa URL /exec dan pastikan akses "Siapa saja".');
      }
      if (!j.ok && j.error && j.error.code === 'SERVER_BUSY' && coba < 2) {
        return espera(700 * (coba + 1)).then(function () { return kirim(req, bolehUlang, coba + 1); });
      }
      return j;
    }, function (err) {
      clearTimeout(batas);
      if (bolehUlang && coba < 2) {
        return espera(600 * (coba + 1)).then(function () { return kirim(req, bolehUlang, coba + 1); });
      }
      throw new ApiError('JARINGAN', err && err.name === 'AbortError'
        ? 'Server tidak merespons. Coba lagi.'
        : 'Tidak dapat terhubung ke server. Periksa koneksi internet.');
    });
  }

  var API = {
    /* opsi: baca (boolean), sesudah ([[aksi, payload]...]), lengkap (kembalikan seluruh respons) */
    panggil: function (aksi, payload, opsi) {
      opsi = opsi || {};
      var req = { action: aksi, token: Sesi.token(), payload: payload || {} };
      if (opsi.sesudah) req.payload._sesudah = opsi.sesudah;
      var baca = !!opsi.baca;
      if (!baca) tandaSibuk(1);
      return kirim(req, baca, 0).then(function (res) {
        if (!baca) tandaSibuk(-1);
        if (res.tokenBaru) Sesi.setToken(res.tokenBaru);
        if (res.nq > 0) kurasNotif();
        if (!res.ok) {
          var er = res.error || {};
          if (er.code === 'AUTH_REQUIRED' && aksi !== 'auth.login') {
            Sesi.hapus();
            if (window.App) App.sesiBerakhir(er.message);
          }
          throw new ApiError(er.code, er.message, er.fields);
        }
        if (!baca && window.Data) Data.setelahTulis(opsi.sesudah, res.sesudah);
        return opsi.lengkap ? res : res.data;
      }, function (err) {
        if (!baca) tandaSibuk(-1);
        throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
      });
    },
    /* Ping ringan agar mesin GAS sudah bangun saat layar awal tampil. */
    hangatkan: function () {
      try {
        var t = +sessionStorage.getItem('d4findo.hangat') || 0;
        if (Date.now() - t < 240000) return;
        sessionStorage.setItem('d4findo.hangat', String(Date.now()));
        fetch(cfg().GAS_API_URL + '?w=ui', { mode: 'no-cors' }).catch(function () { /* abaikan */ });
      } catch (e) { /* abaikan */ }
    }
  };

  var kurasDijadwal = false;
  function kurasNotif() {
    if (kurasDijadwal) return;
    kurasDijadwal = true;
    setTimeout(function () {
      kurasDijadwal = false;
      API.panggil('notif.kuras', {}, { baca: true }).catch(function () { /* abaikan */ });
    }, 600);
  }

  window.ApiError = ApiError;
  window.Sesi = Sesi;
  window.API = API;
})();
