/*
 * app.js — router hash, kerangka (shell), boot, dan prefetch berbasis niat.
 * Rute: #/katalog · #/katalog/:id · #/masuk · #/riwayat · #/dashboard · #/pesanan · #/produk · #/laporan · #/pengaturan
 */
(function () {
  'use strict';

  var ROUTE = {
    'katalog':     { p: 'katalog' },
    'katalog/:id': { p: 'detail' },
    'masuk':       { p: 'masuk' },
    'riwayat':     { p: 'riwayat', login: true },
    'dashboard':   { p: 'dashboard', admin: true },
    'pesanan':     { p: 'pesanan', admin: true },
    'produk':      { p: 'produk', admin: true },
    'laporan':     { p: 'laporan', admin: true },
    'pengaturan':  { p: 'pengaturan', admin: true }
  };
  var MENU_ADMIN = ['dashboard', 'pesanan', 'produk', 'laporan', 'pengaturan'];
  var MENU_PUBLIK = ['katalog', 'riwayat'];

  function parse(hash) {
    var h = String(hash || '').replace(/^#\/?/, ''), q = {}, i = h.indexOf('?');
    if (i > -1) {
      h.slice(i + 1).split('&').forEach(function (kv) {
        var s = kv.split('=');
        if (s[0]) q[decodeURIComponent(s[0])] = decodeURIComponent(s.slice(1).join('=') || '');
      });
      h = h.slice(0, i);
    }
    h = h.replace(/\/+$/, '');
    if (!h) h = 'katalog';
    var bagian = h.split('/'), kunci = h, arg = '';
    if (bagian[0] === 'katalog' && bagian.length > 1) { kunci = 'katalog/:id'; arg = decodeURIComponent(bagian[1]); }
    return { kunci: kunci, arg: arg, q: q, hash: h };
  }

  var NAMA_IKON = { dashboard: 'dashboard', pesanan: 'pesanan', produk: 'produk', laporan: 'laporan', pengaturan: 'pengaturan', katalog: 'katalog', riwayat: 'riwayat' };
  var NAMA_MENU = { dashboard: 'Dashboard', pesanan: 'Pesanan', produk: 'Kelola Produk', laporan: 'Laporan', pengaturan: 'Pengaturan', katalog: 'Katalog', riwayat: 'Riwayat' };

  /* ---------- Shell ---------- */
  var Shell = {
    pasang: function () {
      var me = Sesi.me(), admin = !!(me && me.admin), boot = App.boot;
      var top = document.getElementById('topbar'), side = document.getElementById('side'), bawah = document.getElementById('bottomnav');
      var toko = (boot && boot.toko && boot.toko.nama) || (window.APP_CONFIG && APP_CONFIG.NAMA_TOKO) || 'D4FINDO';
      var brand = '<a class="brand" href="#/katalog"><span class="logo">D4</span><span class="brand-teks">' + UI.esc(toko) + '</span></a>';
      var badge = (boot && boot.badge && boot.badge.pesananBaru) || 0;

      if (admin) {
        top.innerHTML = '<div class="topbar-isi">' + '<span class="brand-mini"><span class="logo">D4</span></span>' +
          '<span class="spacer"></span><span class="nama-user">' + UI.esc(me.nama || me.email) + '</span>' +
          '<button class="btn ghost sm" data-keluar>' + UI.ikon('keluar') + ' Keluar</button></div>';
        side.hidden = false;
        side.innerHTML = brand + '<nav class="side-nav" aria-label="Menu admin">' + MENU_ADMIN.map(function (m) {
          return Shell.link(m, badge);
        }).join('') + '</nav>';
        bawah.hidden = false;
        bawah.innerHTML = MENU_ADMIN.map(function (m) { return Shell.link(m, badge, true); }).join('');
      } else {
        side.hidden = true; side.innerHTML = ''; bawah.hidden = true; bawah.innerHTML = '';
        var links = MENU_PUBLIK.filter(function (m) { return m === 'katalog' || me; }).map(function (m) {
          return '<a class="top-link" href="#/' + m + '" data-menu="' + m + '">' + NAMA_MENU[m] + '</a>';
        }).join('');
        var kanan = me
          ? '<span class="nama-user">' + UI.esc(me.nama || me.email) + '</span><button class="btn ghost sm" data-keluar>' + UI.ikon('keluar') + ' Keluar</button>'
          : '<a class="btn primary sm" href="#/masuk">' + UI.ikon('masuk') + ' Masuk</a>';
        top.innerHTML = '<div class="topbar-isi">' + brand + '<nav class="top-nav" aria-label="Menu">' + links + '</nav><span class="spacer"></span>' + kanan + '</div>';
      }
      Shell.tandai(Router.kunciAktif());
    },
    link: function (m, badge, mobile) {
      var b = (m === 'pesanan' && badge) ? '<span class="cnt-merah">' + badge + '</span>' : '';
      return '<a class="' + (mobile ? 'bn-link' : 'side-link') + '" href="#/' + m + '" data-menu="' + m + '">' +
        UI.ikon(NAMA_IKON[m]) + '<span>' + NAMA_MENU[m] + '</span>' + b + '</a>';
    },
    tandai: function (kunci) {
      var rute = ROUTE[kunci] || {};
      document.querySelectorAll('[data-menu]').forEach(function (a) {
        var aktif = a.getAttribute('data-menu') === rute.p || (rute.p === 'detail' && a.getAttribute('data-menu') === 'katalog');
        if (aktif) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
    }
  };

  /* ---------- Router ---------- */
  var Router = {
    seq: 0, aktif: null, timer: null,
    kunciAktif: function () { return parse(location.hash).kunci; },
    render: function (diam) {
      var r = parse(location.hash), rute = ROUTE[r.kunci], me = Sesi.me();
      if (!rute) { location.hash = '#/katalog'; return; }
      if (rute.login && !me) { location.hash = '#/masuk?lanjut=' + encodeURIComponent(r.hash); return; }
      if (rute.admin && !(me && me.admin)) { location.hash = me ? '#/katalog' : '#/masuk?lanjut=' + encodeURIComponent(r.hash); return; }

      var page = PAGES[rute.p], mine = ++Router.seq;
      Router.aktif = { page: page, kunci: r.kunci, arg: r.arg, q: r.q };
      Shell.tandai(r.kunci);
      document.title = (page.judul ? page.judul + ' · ' : '') + ((window.APP_CONFIG && APP_CONFIG.NAMA_TOKO) || 'D4FINDO');

      var ctx = { arg: r.arg, q: r.q, seq: mine, basi: function () { return mine !== Router.seq; } };
      var tunda = null;
      if (!diam) tunda = setTimeout(function () {
        if (mine === Router.seq) ganti('<div class="pad">' + UI.skeleton(4) + '</div>', false);
      }, 90);

      Promise.resolve().then(function () { return page.render(ctx); }).then(function (html) {
        clearTimeout(tunda);
        if (mine !== Router.seq) return;
        var node = ganti(html, true);
        if (page.bind) page.bind(node, ctx);
        if (!diam) window.scrollTo(0, 0);
      }, function (er) {
        clearTimeout(tunda);
        if (mine !== Router.seq) return;
        if (er && er.kode === 'AUTH_REQUIRED') return;
        ganti('<div class="pad"><div class="kosong"><p>' + UI.esc(er.message || 'Gagal memuat halaman.') +
          '</p><button class="btn primary" data-ulang>Coba lagi</button></div></div>', true);
      });
    },
    /* Data latar berubah: gambar ulang halaman daftar tanpa kedip dan tanpa menghapus isian. */
    segarkanDiam: function () {
      clearTimeout(Router.timer);
      Router.timer = setTimeout(function () {
        var a = Router.aktif;
        if (a && a.page && a.page.segarkan) Router.render(true);
      }, 120);
    }
  };

  // Ganti node #view dengan node baru agar listener halaman lama tidak menumpuk.
  function ganti(html, bersih) {
    var lama = document.getElementById('view');
    var baru = document.createElement('main');
    baru.id = 'view';
    baru.className = 'view';
    baru.tabIndex = -1;
    baru.innerHTML = html;
    if (lama) lama.replaceWith(baru);
    return baru;
  }

  /* ---------- App ---------- */
  var App = {
    boot: null,
    terapkanBoot: function (b) {
      if (!b || !b.me) return;
      App.boot = b;
      Sesi.simpan(Sesi.token(), b.me);
      try { sessionStorage.setItem('d4findo.boot', JSON.stringify({ uid: b.me.email, b: b })); } catch (e) { /* abaikan */ }
      Shell.pasang();
    },
    sesiBerakhir: function (pesan) {
      App.boot = null;
      Shell.pasang();
      UI.toast(pesan || 'Sesi berakhir. Silakan masuk kembali.', 'err');
      location.hash = '#/masuk';
    },
    keluar: function () {
      Sesi.hapus();
      App.boot = null;
      Shell.pasang();
      UI.toast('Anda sudah keluar.', 'ok');
      location.hash = '#/katalog';
      Router.render(false);
    },
    prefetchNiat: (function () {
      var catat = {};
      return function (e) {
        var a = e.target && e.target.closest && e.target.closest('a[href^="#/"]');
        if (!a) return;
        var r = parse(a.getAttribute('href')), rute = ROUTE[r.kunci], me = Sesi.me();
        if (!rute || !PAGES[rute.p] || !PAGES[rute.p].muat) return;
        if ((rute.admin && !(me && me.admin)) || (rute.login && !me)) return;
        var k = r.kunci + '|' + r.arg;
        if (catat[k] && Date.now() - catat[k] < 30000) return;
        catat[k] = Date.now();
        Data.prefetch(PAGES[rute.p].muat(r.arg), true);
      };
    })(),
    start: function () {
      var cfg = window.APP_CONFIG || {};
      if (!cfg.GAS_API_URL || /GANTI|XXXX/.test(cfg.GAS_API_URL)) {
        ganti('<div class="pad"><div class="kosong"><h2>Konfigurasi belum lengkap</h2>' +
          '<p>Isi alamat Aplikasi web (/exec) di <code>js/config.js</code>, lalu muat ulang halaman.</p></div></div>', true);
        return;
      }
      var me = Sesi.me();
      if (me) {
        try {
          var s = JSON.parse(sessionStorage.getItem('d4findo.boot') || 'null');
          if (s && s.uid === me.email) App.boot = s.b;      // tampil seketika dari boot tersimpan
        } catch (e) { /* abaikan */ }
      }
      Shell.pasang();
      window.addEventListener('hashchange', function () { Router.render(false); });
      document.addEventListener('click', function (e) {
        if (e.target.closest('[data-keluar]')) App.keluar();
        if (e.target.closest('[data-ulang]')) Router.render(false);
      });
      ['mouseover', 'focusin', 'touchstart'].forEach(function (ev) {
        document.addEventListener(ev, App.prefetchNiat, { passive: true });
      });

      Router.render(false);
      API.hangatkan();
      if (me) {
        Q('auth.boot', {}).then(function (b) { App.terapkanBoot(b); }).catch(function (er) {
          if (er.kode !== 'AUTH_REQUIRED') UI.toast('Sebagian data belum termuat.', 'err');
        });
      }
      // Prefetch menu peran saat idle (satu kali)
      var peran = me && me.admin ? MENU_ADMIN : MENU_PUBLIK;
      var daftar = [];
      peran.forEach(function (m) {
        var p = PAGES[ROUTE[m].p];
        if (!p || !p.muat) return;
        if (ROUTE[m].login && !me) return;                  // jangan minta data berlogin tanpa sesi
        daftar = daftar.concat(p.muat(''));
      });
      Data.prefetch(daftar, false);
    }
  };

  window.App = App;
  window.Router = Router;
  document.addEventListener('DOMContentLoaded', function () { App.start(); });
})();
