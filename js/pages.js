/*
 * pages.js — halaman aplikasi. Setiap halaman:
 *   muat(arg)  : daftar [aksi, payload] yang dibutuhkan (dipakai prefetch & render yang sama)
 *   render(ctx): Promise<html>
 *   bind(view, ctx): pasang event pada elemen halaman
 *   segarkan   : true bila boleh digambar ulang saat data latar berubah (bukan halaman formulir)
 */
(function () {
  'use strict';

  var esc = UI.esc, rp = UI.rp;
  var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var MAKS_BERKAS = 10 * 1024 * 1024;

  // State ringan per halaman (bertahan saat berpindah menu)
  var HST = { kat: { kategori: 'Semua', q: '' }, pes: { status: 'Semua', q: '', dari: '', sampai: '' } };
  var DATA = { kat: [], pes: [], detail: null };

  function iso(s) { return String(s || '').slice(0, 7); }
  function bulanLabel(s) { var p = s.split('-'); return BULAN[+p[1] - 1] + ' ' + p[0]; }
  function bulanPendek(s) { return BULAN[+s.split('-')[1] - 1]; }

  // Tulis + muat ulang bagian shell (lencana, menu) dalam satu panggilan
  function tulis(aksi, payload, tambahan) {
    var sesudah = (tambahan || []).concat([['auth.boot', {}]]);
    return T(aksi, payload, { lengkap: true, sesudah: sesudah }).then(function (res) {
      var b = res.sesudah && res.sesudah[sesudah.length - 1];
      if (b && b.ok && window.App) App.terapkanBoot(b.data);
      return res.data;
    });
  }

  function kosong(teks) {
    return '<div class="kosong">' + UI.ikon('katalog') + '<p>' + esc(teks) + '</p></div>';
  }

  function ringkas(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  /* ============================================================
   * KATALOG PUBLIK
   * ============================================================ */
  function kartuProduk(p) {
    var foto = p.foto
      ? '<img src="' + esc(p.foto) + '" alt="" loading="lazy" decoding="async">'
      : '<span class="ph">' + UI.ikon('produk') + '</span>';
    return '<a class="card prod" href="#/katalog/' + esc(p.id) + '" data-pf>' +
      '<div class="foto">' + foto + (p.badge ? '<span class="pill gold">' + esc(p.badge) + '</span>' : '') + '</div>' +
      '<div class="isi"><span class="kat">' + esc(p.kategori) + '</span><h3>' + esc(p.nama) + '</h3>' +
      '<p class="muted">' + esc(ringkas(p.deskripsi, 80)) + '</p>' +
      '<div class="harga-baris"><span>mulai</span><b>' + rp(p.harga) + '</b><small>/ ' + esc(p.satuan) + '</small></div>' +
      '<small class="muted">Minimal pesan ' + p.minQty + ' ' + esc(p.satuan) + '</small></div></a>';
  }

  function gridKatalog() {
    var items = DATA.kat.filter(function (p) {
      if (HST.kat.kategori !== 'Semua' && p.kategori !== HST.kat.kategori) return false;
      if (HST.kat.q && (p.nama + ' ' + p.deskripsi).toLowerCase().indexOf(HST.kat.q.toLowerCase()) === -1) return false;
      return true;
    });
    return items.length ? items.map(kartuProduk).join('') : kosong('Produk yang Anda cari belum tersedia.');
  }

  var PAGES = {};

  PAGES.katalog = {
    judul: 'Katalog', segarkan: true,
    muat: function () { return [['katalog.list', {}]]; },
    render: function () {
      return Q('katalog.list').then(function (d) {
        DATA.kat = d.produk || [];
        var kats = ['Semua'].concat(Array.from(new Set(DATA.kat.map(function (p) { return p.kategori; }))));
        return '<section class="hero"><div><span class="eyebrow">Cetak foto & undangan</span>' +
          '<h1>Pilih produk, pesan dalam hitungan menit.</h1>' +
          '<p class="muted">Harga sudah termasuk pajak. Pesanan Anda tercatat dan bisa dipantau di Riwayat Pesanan.</p></div></section>' +
          '<div class="filter-baris"><div class="chips" role="group" aria-label="Kategori">' +
          kats.map(function (k) {
            return '<button class="chip' + (HST.kat.kategori === k ? ' on' : '') + '" data-kat="' + esc(k) + '">' + esc(k) + '</button>';
          }).join('') + '</div>' +
          '<label class="cari">' + UI.ikon('cari') + '<input id="cari-kat" type="search" placeholder="Cari produk" value="' + esc(HST.kat.q) + '"></label></div>' +
          '<div id="grid" class="grid">' + gridKatalog() + '</div>';
      });
    },
    bind: function (view) {
      view.addEventListener('click', function (e) {
        var b = e.target.closest('[data-kat]');
        if (!b) return;
        HST.kat.kategori = b.getAttribute('data-kat');
        view.querySelectorAll('[data-kat]').forEach(function (x) { x.classList.toggle('on', x === b); });
        view.querySelector('#grid').innerHTML = gridKatalog();
      });
      var cari = view.querySelector('#cari-kat');
      cari.addEventListener('input', function () {
        HST.kat.q = cari.value.trim();
        view.querySelector('#grid').innerHTML = gridKatalog();
      });
    }
  };

  /* ============================================================
   * DETAIL PRODUK + FORMULIR PESAN
   * ============================================================ */
  function detailHtml(p, me) {
    var foto = p.foto ? '<img src="' + esc(p.foto) + '" alt="' + esc(p.nama) + '">' : '<span class="ph">' + UI.ikon('produk') + '</span>';
    var form = me
      ? '<form id="form-pesan" class="card form-pesan" novalidate>' +
        '<h2>Formulir pesanan</h2>' +
        '<div class="grid2">' +
        '<div class="field"><label for="p-qty">Jumlah (' + esc(p.satuan) + ')</label><div class="stepper">' +
        '<button type="button" class="icon-btn" data-step="-1" aria-label="Kurangi">−</button>' +
        '<input id="p-qty" type="number" inputmode="numeric" min="' + p.minQty + '" value="' + p.minQty + '">' +
        '<button type="button" class="icon-btn" data-step="1" aria-label="Tambah">+</button></div>' +
        '<small class="muted">Minimal ' + p.minQty + ' ' + esc(p.satuan) + '</small><small class="err" id="e-qty"></small></div>' +
        '<div class="field"><label for="p-nama">Nama pemesan</label><input id="p-nama" value="' + esc(me.nama || '') + '" maxlength="120" autocomplete="name"><small class="err" id="e-nama"></small></div>' +
        '<div class="field"><label for="p-wa">Nomor WhatsApp</label><input id="p-wa" inputmode="tel" placeholder="0812-3456-7890" maxlength="20" autocomplete="tel"><small class="err" id="e-wa"></small></div>' +
        '<div class="field"><label for="p-berkas">Berkas desain (opsional)</label><input id="p-berkas" type="file" accept="image/jpeg,image/png,application/pdf"><small class="muted">JPG, PNG, atau PDF. Maksimal 10 MB.</small><small class="err" id="e-berkas"></small></div>' +
        '</div>' +
        '<div class="field"><label for="p-catatan">Catatan</label><textarea id="p-catatan" rows="3" maxlength="500" placeholder="Ukuran, warna, atau permintaan khusus"></textarea></div>' +
        '<div class="total-baris"><span>Total</span><b id="p-total">' + rp(p.harga * p.minQty) + '</b></div>' +
        '<button class="btn gold btn-lebar" type="submit">Kirim pesanan</button>' +
        '</form>'
      : '<div class="card form-pesan masuk-cta"><h2>Masuk untuk memesan</h2>' +
        '<p class="muted">Pesanan dikaitkan dengan akun Google Anda, sehingga riwayatnya bisa dilihat kapan saja.</p>' +
        '<a class="btn gold" href="#/masuk?lanjut=' + encodeURIComponent('katalog/' + p.id) + '">Masuk dengan Google</a></div>';
    return '<a class="kembali" href="#/katalog">' + UI.ikon('kembali') + ' Kembali ke katalog</a>' +
      '<div class="detail"><div class="card foto-besar">' + foto + '</div>' +
      '<div class="info"><span class="kat">' + esc(p.kategori) + '</span><h1>' + esc(p.nama) + '</h1>' +
      '<p>' + esc(p.deskripsi) + '</p>' +
      '<div class="harga-baris besar"><span>mulai</span><b>' + rp(p.harga) + '</b><small>/ ' + esc(p.satuan) + '</small></div>' +
      '<small class="muted">Minimal pesan ' + p.minQty + ' ' + esc(p.satuan) + '</small>' +
      '</div></div>' + form;
  }

  PAGES.detail = {
    judul: 'Detail produk', segarkan: false,
    muat: function (arg) { return [['produk.detail', { id: arg }]]; },
    render: function (ctx) {
      return Q('produk.detail', { id: ctx.arg }).then(function (p) {
        DATA.detail = p;
        return detailHtml(p, Sesi.me());
      });
    },
    bind: function (view) {
      var p = DATA.detail, form = view.querySelector('#form-pesan');
      if (!form) return;
      var qty = view.querySelector('#p-qty'), total = view.querySelector('#p-total');
      var hitungTotal = function () {
        var n = Math.floor(Number(qty.value)) || 0;
        total.textContent = rp(n * p.harga);
      };
      qty.addEventListener('input', hitungTotal);
      view.querySelectorAll('[data-step]').forEach(function (b) {
        b.addEventListener('click', function () {
          qty.value = Math.max(p.minQty, (Math.floor(Number(qty.value)) || p.minQty) + Number(b.getAttribute('data-step')));
          hitungTotal();
        });
      });

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var galatTeks = {};
        var n = Math.floor(Number(qty.value));
        if (!(n >= p.minQty)) galatTeks.qty = 'Jumlah minimal ' + p.minQty + ' ' + p.satuan + '.';
        var nama = view.querySelector('#p-nama').value.trim();
        if (!nama) galatTeks.nama = 'Nama wajib diisi.';
        var wa = view.querySelector('#p-wa').value.trim();
        if (!/^(\+?62|0)8[\d\- ]{7,14}$/.test(wa)) galatTeks.wa = 'Contoh: 0812-3456-7890.';
        var berkas = view.querySelector('#p-berkas').files[0];
        if (berkas && berkas.size > MAKS_BERKAS) galatTeks.berkas = 'Berkas melebihi 10 MB.';
        ['qty', 'nama', 'wa', 'berkas'].forEach(function (k) {
          view.querySelector('#e-' + k).textContent = galatTeks[k] || '';
        });
        if (Object.keys(galatTeks).length) return;

        var tombol = form.querySelector('button[type="submit"]');
        tombol.disabled = true; tombol.textContent = 'Mengirim…';
        var siap = berkas ? UI.baca(berkas) : Promise.resolve(null);
        siap.then(function (file) {
          return tulis('pesanan.buat', {
            produkId: p.id, qty: n, nama: nama, kontakWa: wa,
            catatan: view.querySelector('#p-catatan').value.trim(), berkas: file
          }, [['pesanan.riwayat', {}]]);
        }).then(function (hasil) {
          UI.dialog('Pesanan diterima', '<p>Kode pesanan Anda <b>' + esc(hasil.kode) + '</b>.</p>' +
            '<p class="muted">Total ' + rp(hasil.total) + '. Kami akan menghubungi Anda lewat WhatsApp.</p>',
            '<a class="btn gold" href="#/riwayat">Lihat riwayat pesanan</a>');
          form.reset();
          view.querySelector('#p-nama').value = nama;
          qty.value = p.minQty; hitungTotal();
        }).catch(function (er) {
          if (er.isian && er.isian.length) UI.toast(er.message, 'err');
          else UI.toast(er.message || 'Pesanan gagal dikirim.', 'err');
        }).then(function () {
          tombol.disabled = false; tombol.textContent = 'Kirim pesanan';
        });
      });
    }
  };

  /* ============================================================
   * MASUK (Google Identity Services)
   * ============================================================ */
  PAGES.masuk = {
    judul: 'Masuk', segarkan: false, publik: true,
    muat: function () { return [['auth.config', {}]]; },
    render: function () {
      return '<div class="masuk"><div class="card masuk-kartu">' +
        '<span class="logo-besar">D4</span><h1>Masuk</h1>' +
        '<p class="muted">Masuk dengan akun Google untuk memesan dan melihat riwayat pesanan Anda.</p>' +
        '<div id="gsi" class="gsi"></div><p id="gsi-info" class="muted kecil"></p>' +
        '</div></div>';
    },
    bind: function (view, ctx) {
      var info = view.querySelector('#gsi-info');
      Q('auth.config', {}).then(function (cfg) {
        if (!cfg.googleClientId) {
          info.textContent = 'Login Google belum diatur oleh admin. Hubungi pemilik toko.';
          return;
        }
        return muatGsi().then(function () {
          google.accounts.id.initialize({
            client_id: cfg.googleClientId,
            callback: function (resp) { masukDenganToken(resp.credential, info, ctx); },
            ux_mode: 'popup'
          });
          google.accounts.id.renderButton(view.querySelector('#gsi'), { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', width: 280, locale: 'id' });
        });
      }).catch(function (er) { info.textContent = er.message || 'Tidak dapat memuat login.'; });
    }
  };

  var gsiPromise = null;
  function muatGsi() {
    if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
    if (gsiPromise) return gsiPromise;
    gsiPromise = new Promise(function (ok, gagal) {
      var s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = function () { ok(); };
      s.onerror = function () { gsiPromise = null; gagal(new Error('Skrip login Google gagal dimuat.')); };
      document.head.appendChild(s);
    });
    return gsiPromise;
  }

  function masukDenganToken(idToken, info, ctx) {
    info.textContent = 'Memeriksa akun…';
    T('auth.login', { idToken: idToken }, { lengkap: true, sesudah: [['auth.boot', {}]] }).then(function (res) {
      Sesi.simpan(res.data.token, res.data.me);
      Data.hapusSemua();
      var b = res.sesudah && res.sesudah[0];
      if (b && b.ok && window.App) App.terapkanBoot(b.data);
      var lanjut = ctx.q && ctx.q.lanjut ? decodeURIComponent(ctx.q.lanjut) : '';
      location.hash = '#/' + (lanjut || (res.data.me.admin ? 'dashboard' : 'katalog'));
    }).catch(function (er) { info.textContent = er.message; });
  }

  /* ============================================================
   * RIWAYAT PESANAN (pelanggan)
   * ============================================================ */
  PAGES.riwayat = {
    judul: 'Riwayat pesanan', segarkan: true, butuhLogin: true,
    muat: function () { return [['pesanan.riwayat', {}]]; },
    render: function () {
      return Q('pesanan.riwayat', {}).then(function (d) {
        var items = d.items || [];
        return '<div class="judul-hal"><h1>Riwayat pesanan</h1><p class="muted">Pesanan Anda tercatat di sini.</p></div>' +
          (items.length ? '<div class="daftar-kartu">' + items.map(function (x) {
            return '<article class="card pesan-kartu"><div class="baris-atas"><div><b>' + esc(x.kode) + '</b><small class="muted">' + UI.tgl(x.tanggal) + '</small></div>' + UI.badge(x.status) + '</div>' +
              '<p>' + esc(x.produkNama) + ' · ' + UI.angka(x.qty) + ' item</p>' +
              '<div class="baris-atas"><small class="muted">' + (x.catatan ? esc(ringkas(x.catatan, 60)) : '&nbsp;') + '</small><b>' + rp(x.total) + '</b></div></article>';
          }).join('') + '</div>' : kosong('Belum ada pesanan. Mulai dari katalog.'));
      });
    }
  };

  /* ============================================================
   * DASHBOARD (admin)
   * ============================================================ */
  function grafik(seri) {
    var W = 640, H = 200, P = 26;
    var max = Math.max.apply(null, seri.map(function (s) { return s.pendapatan; })) || 1;
    var lebar = (W - P * 2) / seri.length;
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Pendapatan 12 bulan terakhir">' +
      seri.map(function (s, i) {
        var h = (s.pendapatan / max) * (H - P * 2), x = P + i * lebar + lebar * 0.18, w = lebar * 0.64, y = H - P - h;
        return '<rect class="bar" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="4"><title>' +
          esc(bulanLabel(s.bulan)) + ': ' + rp(s.pendapatan) + '</title></rect>' +
          '<text class="ax" x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + bulanPendek(s.bulan) + '</text>';
      }).join('') + '</svg>';
  }

  function kpi(label, nilai, sub) {
    return '<div class="card kpi"><span class="muted">' + esc(label) + '</span><b>' + nilai + '</b><small class="muted">' + esc(sub || '') + '</small></div>';
  }

  PAGES.dashboard = {
    judul: 'Dashboard', segarkan: true, admin: true,
    muat: function () { return [['laporan.ringkasan', {}], ['pesanan.daftar', { limit: 8 }]]; },
    render: function () {
      return Promise.all([Q('laporan.ringkasan', {}), Q('pesanan.daftar', { limit: 8 })]).then(function (h) {
        var r = h[0], p = h[1];
        return '<div class="judul-hal"><h1>Dashboard</h1><p class="muted">Ringkasan toko hari ini.</p></div>' +
          '<div class="kpi-grid">' +
          kpi('Pesanan aktif', UI.angka(r.kpi.pesananAktif), 'Baru, diproses, siap diambil') +
          kpi('Pesanan bulan ini', UI.angka(r.kpi.pesananBulanIni), 'Tidak termasuk dibatalkan') +
          kpi('Pendapatan bulan ini', rp(r.kpi.pendapatanBulanIni), '') +
          kpi('Selesai', UI.angka(r.kpi.selesai), 'Total sepanjang waktu') +
          '</div>' +
          '<div class="card"><div class="baris-atas"><h2>Pendapatan 12 bulan</h2><a href="#/laporan" data-pf>Lihat laporan →</a></div>' + grafik(r.seri) + '</div>' +
          '<div class="card"><div class="baris-atas"><h2>Pesanan terbaru</h2><a href="#/pesanan" data-pf>Lihat semua →</a></div>' +
          tabelRingkas(p.items) + '</div>';
      });
    }
  };

  function tabelRingkas(items) {
    if (!items.length) return kosong('Belum ada pesanan.');
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kode</th><th>Pelanggan</th><th>Produk</th><th class="num">Total</th><th>Status</th></tr></thead><tbody>' +
      items.map(function (x) {
        return '<tr><td><b>' + esc(x.kode) + '</b></td><td>' + esc(x.nama) + '</td><td>' + esc(x.produkNama) + '</td><td class="num">' + rp(x.total) + '</td><td>' + UI.badge(x.status) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ============================================================
   * PESANAN (admin)
   * ============================================================ */
  function paramsPes() {
    return { status: HST.pes.status, q: HST.pes.q, dari: HST.pes.dari, sampai: HST.pes.sampai, limit: 50 };
  }

  function tabelPesanan(d) {
    if (!d.items.length) return kosong('Tidak ada pesanan yang cocok dengan filter.');
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kode</th><th>Tanggal</th><th>Pelanggan</th><th>Produk</th><th class="num">Qty</th><th class="num">Total</th><th>Status</th></tr></thead><tbody>' +
      d.items.map(function (x) {
        return '<tr class="baris-klik" data-id="' + esc(x.id) + '" tabindex="0"><td><b>' + esc(x.kode) + '</b></td><td>' + UI.tgl(x.tanggal) + '</td>' +
          '<td>' + esc(x.nama) + '<small class="muted d-block">' + esc(x.email) + '</small></td><td>' + esc(x.produkNama) + '</td>' +
          '<td class="num">' + x.qty + '</td><td class="num">' + rp(x.total) + '</td><td>' + UI.badge(x.status) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (d.total > d.items.length ? '<p class="muted kecil">Menampilkan ' + d.items.length + ' dari ' + d.total + '. Persempit pencarian untuk melihat lainnya.</p>' : '');
  }

  function chipStatus(d) {
    var daftar = ['Semua'].concat(['Baru', 'Diproses', 'Siap Diambil', 'Selesai', 'Dibatalkan']);
    return '<div class="chips" role="group" aria-label="Status">' + daftar.map(function (s) {
      return '<button class="chip' + (HST.pes.status === s ? ' on' : '') + '" data-st="' + esc(s) + '">' + esc(s) + ' <span class="cnt">' + UI.angka(d.hitung[s] || 0) + '</span></button>';
    }).join('') + '</div>';
  }

  function drawerPesanan(x) {
    var isi = '<dl class="detail-daftar">' +
      '<dt>Pelanggan</dt><dd>' + esc(x.nama) + '</dd>' +
      '<dt>Email</dt><dd>' + esc(x.email) + '</dd>' +
      '<dt>WhatsApp</dt><dd>' + esc(x.kontakWa) + '</dd>' +
      '<dt>Produk</dt><dd>' + esc(x.produkNama) + ' · ' + x.qty + '</dd>' +
      '<dt>Total</dt><dd>' + rp(x.total) + '</dd>' +
      '<dt>Catatan</dt><dd>' + (x.catatan ? esc(x.catatan) : '-') + '</dd>' +
      '<dt>Berkas</dt><dd>' + (x.fileUrl ? '<a href="' + esc(x.fileUrl) + '" target="_blank" rel="noopener">Buka berkas desain</a>' : '-') + '</dd>' +
      '</dl><label class="field"><span>Ubah status</span><select id="d-status">' +
      ['Baru', 'Diproses', 'Siap Diambil', 'Selesai', 'Dibatalkan'].map(function (s) {
        return '<option' + (s === x.status ? ' selected' : '') + '>' + esc(s) + '</option>';
      }).join('') + '</select></label>';
    var dlg = UI.dialog('Pesanan ' + x.kode, isi,
      '<button class="btn ghost" data-tutup>Batal</button><button class="btn primary" id="d-simpan">Simpan status</button>');
    dlg.querySelector('#d-simpan').addEventListener('click', function () {
      var st = dlg.querySelector('#d-status').value;
      var btn = this; btn.disabled = true;
      tulis('pesanan.status', { id: x.id, status: st }, [['pesanan.daftar', paramsPes()]]).then(function () {
        dlg.close();
        UI.toast('Status diperbarui: ' + st, 'ok');
        Router.render(true);
      }).catch(function (er) { UI.toast(er.message, 'err'); btn.disabled = false; });
    });
  }

  function csvPesanan() {
    var baris = [['Kode', 'Tanggal', 'Nama', 'Email', 'WhatsApp', 'Produk', 'Qty', 'Total', 'Status']];
    DATA.pes.forEach(function (x) {
      baris.push([x.kode, x.tanggal, x.nama, x.email, x.kontakWa, x.produkNama, x.qty, x.total, x.status]);
    });
    UI.unduhCsv('pesanan-d4findo.csv', baris);
  }

  PAGES.pesanan = {
    judul: 'Pesanan', segarkan: true, admin: true,
    muat: function () { return [['pesanan.daftar', paramsPes()]]; },
    render: function () {
      return Q('pesanan.daftar', paramsPes()).then(function (d) {
        DATA.pes = d.items;
        return '<div class="judul-hal baris-atas"><div><h1>Pesanan</h1><p class="muted">Kelola pesanan masuk.</p></div>' +
          '<button class="btn ghost" id="unduh-csv">' + UI.ikon('unduh') + ' Unduh CSV</button></div>' +
          '<div class="card filter-kartu">' + chipStatus(d) +
          '<div class="filter-baris2"><label class="cari">' + UI.ikon('cari') +
          '<input id="pes-q" type="search" placeholder="Cari kode, nama, email, produk" value="' + esc(HST.pes.q) + '"></label>' +
          '<label class="field-kecil">Dari<input id="pes-dari" type="date" value="' + esc(HST.pes.dari) + '"></label>' +
          '<label class="field-kecil">Sampai<input id="pes-sampai" type="date" value="' + esc(HST.pes.sampai) + '"></label></div></div>' +
          '<div class="card" id="tabel-pes">' + tabelPesanan(d) + '</div>';
      });
    },
    bind: function (view) {
      var muatUlang = function () {
        Q('pesanan.daftar', paramsPes()).then(function (d) {
          DATA.pes = d.items;
          view.querySelector('#tabel-pes').innerHTML = tabelPesanan(d);
          view.querySelector('.filter-kartu .chips').outerHTML = chipStatus(d);
        }).catch(function (er) { UI.toast(er.message, 'err'); });
      };
      var timer = null;
      view.querySelector('#pes-q').addEventListener('input', function (e) {
        HST.pes.q = e.target.value.trim();
        clearTimeout(timer);
        timer = setTimeout(muatUlang, 300);
      });
      view.querySelector('#pes-dari').addEventListener('change', function (e) { HST.pes.dari = e.target.value; muatUlang(); });
      view.querySelector('#pes-sampai').addEventListener('change', function (e) { HST.pes.sampai = e.target.value; muatUlang(); });
      view.addEventListener('click', function (e) {
        var c = e.target.closest('[data-st]');
        if (c) { HST.pes.status = c.getAttribute('data-st'); muatUlang(); return; }
        var baris = e.target.closest('tr[data-id]');
        if (baris) {
          var x = DATA.pes.filter(function (y) { return y.id === baris.getAttribute('data-id'); })[0];
          if (x) drawerPesanan(x);
          return;
        }
        if (e.target.closest('#unduh-csv')) csvPesanan();
      });
      view.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target.matches && e.target.matches('tr[data-id]')) e.target.click();
      });
    }
  };

  /* ============================================================
   * KELOLA PRODUK (admin)
   * ============================================================ */
  function formProduk(p) {
    p = p || { nama: '', kategori: KATEGORI_UTAMA[0], deskripsi: '', harga: 0, minQty: 1, satuan: 'pcs', badge: '', urutan: 0, tampil: 'Ya' };
    return '<form id="f-produk" class="form-grid" novalidate>' +
      '<label class="field full"><span>Nama produk</span><input name="nama" required maxlength="120" value="' + esc(p.nama) + '"></label>' +
      '<label class="field"><span>Kategori</span><select name="kategori">' + KATEGORI_UTAMA.map(function (k) {
        return '<option' + (k === p.kategori ? ' selected' : '') + '>' + esc(k) + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field"><span>Harga (Rp)</span><input name="harga" type="number" min="0" required value="' + esc(p.harga) + '"></label>' +
      '<label class="field"><span>Minimal pesan</span><input name="minQty" type="number" min="1" required value="' + esc(p.minQty) + '"></label>' +
      '<label class="field"><span>Satuan</span><input name="satuan" maxlength="20" value="' + esc(p.satuan) + '"></label>' +
      '<label class="field"><span>Badge (opsional)</span><input name="badge" maxlength="20" value="' + esc(p.badge) + '"></label>' +
      '<label class="field"><span>Urutan tampil</span><input name="urutan" type="number" min="0" value="' + esc(p.urutan) + '"></label>' +
      '<label class="field full"><span>Deskripsi</span><textarea name="deskripsi" rows="3" maxlength="1000">' + esc(p.deskripsi) + '</textarea></label>' +
      '<label class="field"><span>Tampil di katalog</span><select name="tampil"><option value="Ya"' + (p.tampil !== 'Tidak' ? ' selected' : '') + '>Ya</option><option value="Tidak"' + (p.tampil === 'Tidak' ? ' selected' : '') + '>Tidak</option></select></label>' +
      '<label class="field"><span>Foto ' + (p.foto ? '(ganti)' : '') + '</span><input name="foto" type="file" accept="image/jpeg,image/png"><small class="muted">JPG atau PNG, maks. 10 MB.</small></label>' +
      '</form>';
  }
  var KATEGORI_UTAMA = ['Cetak Foto', 'Undangan'];

  function tabelProduk(items) {
    if (!items.length) return kosong('Belum ada produk.');
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Produk</th><th>Kategori</th><th class="num">Harga</th><th class="num">Min.</th><th>Tampil</th><th></th></tr></thead><tbody>' +
      items.map(function (p) {
        return '<tr><td><div class="prod-mini">' + (p.foto ? '<img src="' + esc(p.foto) + '" alt="">' : '<span class="ph">' + UI.ikon('produk') + '</span>') +
          '<div><b>' + esc(p.nama) + '</b>' + (p.badge ? ' <span class="pill gold">' + esc(p.badge) + '</span>' : '') + '</div></div></td>' +
          '<td>' + esc(p.kategori) + '</td><td class="num">' + rp(p.harga) + '</td><td class="num">' + p.minQty + '</td>' +
          '<td><label class="switch"><input type="checkbox" data-tampil="' + esc(p.id) + '"' + (p.tampil !== 'Tidak' ? ' checked' : '') + '><span></span><span class="sr">Tampil</span></label></td>' +
          '<td><button class="btn ghost sm" data-edit="' + esc(p.id) + '">Ubah</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  PAGES.produk = {
    judul: 'Kelola produk', segarkan: true, admin: true,
    muat: function () { return [['produk.daftar', {}]]; },
    render: function () {
      return Q('produk.daftar', {}).then(function (d) {
        DATA.kelola = d.items;
        return '<div class="judul-hal baris-atas"><div><h1>Kelola produk</h1><p class="muted">Atur katalog yang tampil untuk pelanggan.</p></div>' +
          '<button class="btn gold" id="tambah-produk">' + UI.ikon('tambah') + ' Tambah produk</button></div>' +
          '<div class="card" id="tabel-produk">' + tabelProduk(d.items) + '</div>';
      });
    },
    bind: function (view) {
      view.addEventListener('change', function (e) {
        var c = e.target.closest('[data-tampil]');
        if (!c) return;
        var tampil = c.checked ? 'Ya' : 'Tidak';
        tulis('produk.tampil', { id: c.getAttribute('data-tampil'), tampil: tampil }, [['produk.daftar', {}]])
          .then(function () { UI.toast(tampil === 'Ya' ? 'Produk ditampilkan' : 'Produk disembunyikan', 'ok'); })
          .catch(function (er) { c.checked = !c.checked; UI.toast(er.message, 'err'); });
      });
      view.addEventListener('click', function (e) {
        if (e.target.closest('#tambah-produk')) return bukaFormProduk(null);
        var ed = e.target.closest('[data-edit]');
        if (ed) {
          var p = (DATA.kelola || []).filter(function (x) { return x.id === ed.getAttribute('data-edit'); })[0];
          if (p) bukaFormProduk(p);
        }
      });
    }
  };

  function bukaFormProduk(p) {
    var dlg = UI.dialog(p ? 'Ubah produk' : 'Tambah produk', formProduk(p),
      '<button class="btn ghost" data-tutup>Batal</button><button class="btn primary" id="p-simpan">Simpan</button>');
    dlg.querySelector('#p-simpan').addEventListener('click', function () {
      var f = dlg.querySelector('#f-produk'), btn = this, fd = new FormData(f);
      var nama = String(fd.get('nama') || '').trim();
      if (!nama) return UI.toast('Nama produk wajib diisi.', 'err');
      var harga = Number(fd.get('harga')), minQty = Number(fd.get('minQty'));
      if (!(harga >= 0) || !(minQty >= 1)) return UI.toast('Harga dan minimal pesan tidak valid.', 'err');
      var berkas = fd.get('foto');
      btn.disabled = true; btn.textContent = 'Menyimpan…';
      (berkas && berkas.size ? (berkas.size > MAKS_BERKAS ? Promise.reject(new Error('Foto melebihi 10 MB.')) : UI.baca(berkas)) : Promise.resolve(null))
        .then(function (foto) {
          return tulis('produk.simpan', {
            id: p ? p.id : undefined, nama: nama, kategori: fd.get('kategori'), deskripsi: fd.get('deskripsi'),
            harga: harga, minQty: minQty, satuan: fd.get('satuan'), badge: fd.get('badge'),
            urutan: Number(fd.get('urutan') || 0), tampil: fd.get('tampil'), foto: foto
          }, [['produk.daftar', {}]]);
        }).then(function () {
          dlg.close(); UI.toast('Produk tersimpan', 'ok'); Router.render(true);
        }).catch(function (er) {
          UI.toast(er.message, 'err'); btn.disabled = false; btn.textContent = 'Simpan';
        });
    });
  }

  /* ============================================================
   * LAPORAN (admin)
   * ============================================================ */
  PAGES.laporan = {
    judul: 'Laporan', segarkan: true, admin: true,
    muat: function () { return [['laporan.ringkasan', {}]]; },
    render: function () {
      return Q('laporan.ringkasan', {}).then(function (r) {
        DATA.laporan = r;
        return '<div class="judul-hal baris-atas"><div><h1>Laporan</h1><p class="muted">Pendapatan dan produk terlaris. Pesanan dibatalkan tidak dihitung.</p></div>' +
          '<div class="row-btn"><button class="btn ghost" id="l-csv">' + UI.ikon('unduh') + ' CSV</button><button class="btn ghost" id="l-cetak">' + UI.ikon('cetak') + ' Cetak / PDF</button></div></div>' +
          '<div class="kpi-grid">' +
          kpi('Total pesanan', UI.angka(r.kpi.totalPesanan), '') +
          kpi('Pendapatan total', rp(r.kpi.pendapatanTotal), 'Tidak termasuk dibatalkan') +
          kpi('Pendapatan bulan ini', rp(r.kpi.pendapatanBulanIni), '') +
          kpi('Selesai', UI.angka(r.kpi.selesai), '') + '</div>' +
          '<div class="card"><h2>Pendapatan per bulan</h2>' + grafik(r.seri) + '</div>' +
          '<div class="dua-kolom"><div class="card"><h2>Per kategori</h2>' + tabelKategori(r.kategori) + '</div>' +
          '<div class="card"><h2>Produk terlaris</h2>' + tabelTerlaris(r.terlaris) + '</div></div>';
      });
    },
    bind: function (view) {
      view.addEventListener('click', function (e) {
        if (e.target.closest('#l-cetak')) return window.print();
        if (e.target.closest('#l-csv')) {
          var r = DATA.laporan;
          UI.unduhCsv('laporan-d4findo.csv', [['Bulan', 'Pesanan', 'Pendapatan']].concat(r.seri.map(function (s) {
            return [s.bulan, s.pesanan, s.pendapatan];
          })));
        }
      });
    }
  };
  function tabelKategori(list) {
    if (!list.length) return kosong('Belum ada data.');
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kategori</th><th class="num">Pesanan</th><th class="num">Pendapatan</th></tr></thead><tbody>' +
      list.map(function (k) { return '<tr><td>' + esc(k.kategori) + '</td><td class="num">' + k.pesanan + '</td><td class="num">' + rp(k.pendapatan) + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
  }
  function tabelTerlaris(list) {
    if (!list.length) return kosong('Belum ada data.');
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Produk</th><th class="num">Qty</th><th class="num">Pendapatan</th></tr></thead><tbody>' +
      list.map(function (k) { return '<tr><td>' + esc(k.nama) + '</td><td class="num">' + UI.angka(k.qty) + '</td><td class="num">' + rp(k.pendapatan) + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
  }

  /* ============================================================
   * PENGATURAN (admin)
   * ============================================================ */
  PAGES.pengaturan = {
    judul: 'Pengaturan', segarkan: false, admin: true,
    muat: function () { return [['pengaturan.ambil', {}]]; },
    render: function () {
      return Q('pengaturan.ambil', {}).then(function (d) {
        var n = d.nilai;
        return '<div class="judul-hal"><h1>Pengaturan toko</h1><p class="muted">Informasi ini tampil di katalog dan di pesan otomatis.</p></div>' +
          '<form id="f-pengaturan" class="card form-grid" novalidate>' +
          '<label class="field full"><span>Nama toko</span><input name="nama_toko" maxlength="300" value="' + esc(n.nama_toko) + '"></label>' +
          '<label class="field"><span>Nomor WhatsApp</span><input name="wa" inputmode="tel" value="' + esc(n.wa) + '"></label>' +
          '<label class="field"><span>Email notifikasi admin (opsional)</span><input name="email_notif" type="email" value="' + esc(n.email_notif) + '"></label>' +
          '<label class="field full"><span>Alamat</span><textarea name="alamat" rows="2" maxlength="300">' + esc(n.alamat) + '</textarea></label>' +
          '<label class="field"><span>Jam buka</span><input name="jam_buka" type="time" value="' + esc(n.jam_buka) + '"></label>' +
          '<label class="field"><span>Jam tutup</span><input name="jam_tutup" type="time" value="' + esc(n.jam_tutup) + '"></label>' +
          '<div class="full"><button class="btn primary" type="submit">Simpan pengaturan</button></div>' +
          '</form>';
      });
    },
    bind: function (view) {
      view.querySelector('#f-pengaturan').addEventListener('submit', function (e) {
        e.preventDefault();
        var fd = new FormData(e.target), nilai = {};
        ['nama_toko', 'wa', 'email_notif', 'alamat', 'jam_buka', 'jam_tutup'].forEach(function (k) { nilai[k] = String(fd.get(k) || '').trim(); });
        var btn = e.target.querySelector('button[type="submit"]');
        btn.disabled = true;
        tulis('pengaturan.simpan', { nilai: nilai }, [['pengaturan.ambil', {}]])
          .then(function () { UI.toast('Pengaturan disimpan', 'ok'); })
          .catch(function (er) { UI.toast(er.message, 'err'); })
          .then(function () { btn.disabled = false; });
      });
    }
  };

  window.PAGES = PAGES;
  window.Tulis = tulis;
})();
