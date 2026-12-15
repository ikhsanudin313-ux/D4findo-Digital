/* ui.js — utilitas tampilan: escape, format, ikon SVG, toast, dialog. */
(function () {
  'use strict';

  var IKON = {
    katalog: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    riwayat: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    dashboard: '<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>',
    pesanan: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    produk: '<path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/>',
    laporan: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    pengaturan: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    cari: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    keluar: '<path d="M15 3h4v18h-4M10 17l5-5-5-5M15 12H3"/>',
    masuk: '<path d="M9 3H5v18h4M14 17l5-5-5-5M19 12H7"/>',
    tambah: '<path d="M12 5v14M5 12h14"/>',
    unduh: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    cetak: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z"/>',
    tutup: '<path d="M6 6l12 12M18 6L6 18"/>',
    cek: '<path d="M5 12l4 4 10-10"/>',
    kunci: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    kembali: '<path d="M15 18l-6-6 6-6"/>'
  };

  var UI = {
    esc: function (s) {
      return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    },
    rp: function (n) {
      return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
    },
    angka: function (n) { return Number(n || 0).toLocaleString('id-ID'); },
    tgl: function (s) {
      if (!s) return '-';
      var d = new Date(String(s).replace(' ', 'T'));
      if (isNaN(d)) return String(s);
      return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) +
        ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    },
    ikon: function (nama) {
      return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IKON[nama] || '') + '</svg>';
    },
    badge: function (status) {
      var kelas = { 'Baru': 'b-baru', 'Diproses': 'b-proses', 'Siap Diambil': 'b-siap', 'Selesai': 'b-selesai', 'Dibatalkan': 'b-batal' };
      return '<span class="badge ' + (kelas[status] || '') + '">' + UI.esc(status) + '</span>';
    },
    skeleton: function (baris) {
      var h = '';
      for (var i = 0; i < (baris || 4); i++) h += '<div class="skel"></div>';
      return '<div class="skel-wrap" aria-busy="true">' + h + '</div>';
    },
    toast: function (pesan, jenis) {
      var t = document.getElementById('toast');
      if (!t) return;
      t.textContent = pesan;
      t.className = 'toast show ' + (jenis || '');
      clearTimeout(UI._tt);
      UI._tt = setTimeout(function () { t.className = 'toast'; }, 2800);
    },
    /* Dialog sederhana: isi HTML, kembalikan elemen. */
    dialog: function (judul, isi, tombol) {
      var d = document.createElement('div');
      d.className = 'dlg';
      d.innerHTML = '<div class="dlg-box" role="dialog" aria-modal="true" aria-label="' + UI.esc(judul) + '">' +
        '<div class="dlg-h"><h3>' + UI.esc(judul) + '</h3><button class="icon-btn" data-tutup aria-label="Tutup">' + UI.ikon('tutup') + '</button></div>' +
        '<div class="dlg-b">' + isi + '</div>' +
        (tombol ? '<div class="dlg-f">' + tombol + '</div>' : '') + '</div>';
      document.body.appendChild(d);
      var tutup = function () { d.remove(); document.removeEventListener('keydown', esc); };
      var esc = function (e) { if (e.key === 'Escape') tutup(); };
      d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-tutup]')) tutup(); });
      document.addEventListener('keydown', esc);
      d.close = tutup;
      return d;
    },
    /* Baca berkas sebagai base64 (untuk unggahan). */
    baca: function (file) {
      return new Promise(function (ok, gagal) {
        var r = new FileReader();
        r.onload = function () { ok({ nama: file.name, mime: file.type, data: r.result }); };
        r.onerror = function () { gagal(new Error('Berkas tidak dapat dibaca.')); };
        r.readAsDataURL(file);
      });
    },
    unduhCsv: function (nama, baris) {
      var csv = baris.map(function (r) {
        return r.map(function (c) { return '"' + String(c === null || c === undefined ? '' : c).replace(/"/g, '""') + '"'; }).join(';');
      }).join('\r\n');
      var blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nama;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    }
  };
  UI._tt = null;
  window.UI = UI;
})();
