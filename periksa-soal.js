// Baca JSON dari project Bank Soal, periksa, lalu ubah ke bentuk database. Dipakai panel admin.
(function (akar) {
  var TIPE = ['pg', 'pgk', 'bs', 'kuant', 'isian'], TINGKAT = ['mudah', 'sedang', 'sulit'];
  var KUANT = ['P > Q', 'P < Q', 'P = Q', 'Tidak dapat ditentukan'], JUMLAH = { PU: 10, PK: 20, PM: 20 };
  // Nama kemampuan harus tetap, supaya kesalahan yang sama di TO berbeda bisa dikenali di Evaluasi Diri siswa.
  var KEMAMPUAN = ['Membaca data', 'Persentase', 'Pola bilangan', 'Perbandingan dan skala', 'Penalaran logis', 'Himpunan', 'Persamaan linear', 'Rata-rata dan median', 'Kecepatan, jarak, dan waktu', 'Laju kerja dan debit', 'Kelipatan dan faktor', 'Sifat bilangan', 'Pangkat, akar, dan logaritma', 'Bentuk aljabar', 'Persamaan dan fungsi kuadrat', 'Pertidaksamaan', 'Barisan dan deret', 'Fungsi', 'Peluang', 'Pencacahan', 'Segitiga dan kesebangunan', 'Trigonometri', 'Luas dan keliling', 'Lingkaran', 'Garis dan koordinat', 'Bangun ruang', 'Kecukupan data', 'Tarif dan biaya', 'Untung dan pendapatan', 'Pertumbuhan dan peluruhan', 'Bunga dan cicilan'];
  var BELUM = { kemampuan: 'Belum ditandai', tujuan: 'Tujuan belum diisi', saran: 'Saran belum diisi.' };
  // "\frac" yang hanya ditulis satu garis miring tetap JSON yang sah, tetapi jadi karakter kendali. Dikembalikan di sini.
  function pulih(s) { return String(s == null ? '' : s).replace(/\f/g, '\\f').replace(/\x08/g, '\\b').replace(/\t(?=[a-z])/g, '\\t').replace(/\r\n/g, '\n').replace(/\r(?=[a-z])/g, '\\r').trim(); }
  function bacaJson(teks) {
    var t = String(teks || '').replace(/^\uFEFF/, ''), m = t.match(/```(?:json)?\s*([\s\S]*?)```/); if (m) t = m[1];
    var a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b < a) throw new Error('bukan_json');
    t = t.slice(a, b + 1);
    try { return JSON.parse(t); } catch (e) { return JSON.parse(t.replace(/\\(?!["\\\/bfnrtu])/g, '\\\\')); }
  }
  function periksaSoal(teks, opsi) {
    opsi = opsi || {}; var galat = [], catatan = [], soal = [], j;
    try { j = bacaJson(teks); } catch (e) { return { galat: [{ nomor: 0, pesan: 'JSON tidak terbaca. Salin ulang seluruhnya, dari { pertama sampai } terakhir.' }], catatan: [], soal: [] }; }
    var sub = String(j.subtes || '').toUpperCase(), sebagian = !!opsi.sebagian;
    if (!JUMLAH[sub]) galat.push({ nomor: 0, pesan: 'Kolom "subtes" harus PU, PK, atau PM.' });
    var bacaan = {}; (Array.isArray(j.bacaan) ? j.bacaan : []).forEach(function (b) { bacaan[b.nomor] = { judul: pulih(b.judul), isi: pulih(b.isi) }; });
    var ada = {}, huruf = [], belum = [];
    (Array.isArray(j.soal) ? j.soal : []).forEach(function (q) {
      var n = Number(q && q.nomor), E = function (p) { galat.push({ nomor: n || 0, pesan: p }); }, C = function (p) { catatan.push({ nomor: n, pesan: p }); };
      if (!Number.isInteger(n) || n < 1 || n > (JUMLAH[sub] || 20)) { E('Nomor soal tidak benar.'); return; }
      if (ada[n]) { E('Nomor ini dipakai dua kali.'); return; } ada[n] = 1;
      var tipe = String(q.tipe || ''), k = { text: pulih(q.teks), topic: pulih(q.topik) }, jawaban = null, p = pulih(q.pembahasan);
      if (TIPE.indexOf(tipe) < 0) { E('Tipe soal tidak dikenal.'); return; }
      if (TINGKAT.indexOf(q.tingkat) < 0) E('Tingkat harus mudah, sedang, atau sulit.');
      if (!k.text) E('Teks soal kosong.'); if (!k.topic) E('Topik kosong.'); if (!p) E('Pembahasan kosong.');
      var mampu = pulih(q.kemampuan), tuju = pulih(q.tujuan), saran = pulih(q.saran);
      mampu = KEMAMPUAN.filter(function (x) { return x.toLowerCase() === mampu.toLowerCase(); })[0] || '';
      if (!sebagian) {
        // Tanpa tujuan, soal tetap boleh masuk supaya bisa dibaca dulu. Subtesnya baru bisa ditandai selesai setelah dilengkapi.
        if (!mampu || !tuju || !saran) belum.push(sub + '-' + n);
        mampu = mampu || BELUM.kemampuan; tuju = tuju || BELUM.tujuan; saran = saran || BELUM.saran;
        if (tuju.length > 120 || saran.length > 250) E('Tujuan paling banyak 120 huruf, saran paling banyak 250 huruf.');
      }
      if (sub === 'PM') { var b = bacaan[q.bacaan]; if (b && b.isi) { k.passage = b.isi; k.passageTitle = b.judul; } else if (!sebagian) E('Bacaannya tidak ada.'); }
      if (tipe === 'bs') {
        var st = Array.isArray(q.pernyataan) ? q.pernyataan : [];
        if (st.length !== 4) E('Pernyataan harus 4.'); if (st.some(function (x) { return !x || !pulih(x.teks) || typeof x.benar !== 'boolean'; })) E('Ada pernyataan yang kosong atau tanpa benar/salah.');
        k.statements = st.map(function (x) { return { text: pulih(x && x.teks) }; }); jawaban = st.map(function (x) { return !!(x && x.benar); });
        if (st.length && (jawaban.every(Boolean) || !jawaban.some(Boolean))) C('Semua pernyataannya sama (benar semua atau salah semua).');
      } else if (tipe === 'isian') {
        jawaban = pulih(q.kunci); if (!/^-?\d+(\.\d+)?$/.test(jawaban)) E('Kunci isian harus angka saja.');
        if (!/angka saja/i.test(k.text)) C('Belum ada kalimat "Jawab dengan angka saja."');
      } else if (tipe === 'kuant') {
        k.options = KUANT.slice(); jawaban = KUANT.indexOf(pulih(q.kunci)); if (jawaban < 0) { jawaban = 'ABCD'.indexOf(pulih(q.kunci)); if (pulih(q.kunci).length !== 1) jawaban = -1; } if (jawaban < 0) E('Kunci P/Q tidak dikenal.');
      } else {
        k.options = (Array.isArray(q.pilihan) ? q.pilihan : []).map(pulih);
        if (k.options.length !== 5) E('Pilihan harus 5.'); if (k.options.some(function (x) { return !x; })) E('Ada pilihan yang kosong.');
        if (new Set(k.options).size !== k.options.length) E('Ada pilihan yang sama.');
        var h = pulih(q.kunci); jawaban = h.length === 1 ? 'ABCDE'.indexOf(h) : -1; if (jawaban < 0) E('Kunci harus huruf A sampai E.'); else if (tipe === 'pg') huruf.push([n, h]);
        if (/(jawaban(nya)?|pilihan|opsi)( yang benar)?( adalah)?:? \(?[A-E]\)?(?![a-z])/i.test(p)) C('Pembahasan menyebut huruf pilihan.');
      }
      var semua = [k.text, p].concat(k.options || [], (k.statements || []).map(function (x) { return x.text; }), k.passage || '');
      if (semua.some(function (x) { return /<script|<image|<iframe|\son\w+\s*=|javascript:/i.test(x); })) E('Ada kode yang tidak diizinkan.');
      if (semua.some(function (x) { return (x.replace(/\\\$/g, '').match(/\$/g) || []).length % 2; })) E('Tanda $ rumus tidak berpasangan.');
      if (opsi.cekRumus) semua.forEach(function (x) { (x.match(/\$[^$]+\$/g) || []).forEach(function (r) { var g = opsi.cekRumus(r.slice(1, -1)); if (g) E('Rumus tidak terbaca: ' + r.slice(0, 40)); }); });
      soal.push({ id: sub + '-' + n, subtes: sub, nomor: n, tipe: tipe, tingkat: q.tingkat, konten: k, jawaban: jawaban, pembahasan: p, kemampuan: mampu, tujuan: tuju, saran: saran });
    });
    soal.sort(function (a, b) { return a.nomor - b.nomor; }); huruf.sort(function (a, b) { return a[0] - b[0]; });
    if (!soal.length && !galat.length) galat.push({ nomor: 0, pesan: 'Tidak ada soal di JSON ini.' });
    if (!sebagian && JUMLAH[sub]) { var kurang = []; for (var i = 1; i <= JUMLAH[sub]; i++) if (!ada[i]) kurang.push(i); if (kurang.length) galat.push({ nomor: 0, pesan: 'Nomor yang belum ada: ' + kurang.join(', ') + '.' }); }
    for (var z = 2; z < huruf.length; z++) if (huruf[z][1] === huruf[z - 1][1] && huruf[z][1] === huruf[z - 2][1]) catatan.push({ nomor: huruf[z][0], pesan: 'Kunci yang sama tiga kali berturut-turut.' });
    return { to: String(j.to || ''), subtes: sub, soal: soal, galat: galat, catatan: catatan, belum: belum };
  }
  // Satu berkas boleh berisi satu subtes, atau gabungan semua subtes. Beberapa berkas juga boleh sekaligus.
  // Hasil: { to, bagian: { PU: hasil periksaSoal, ... }, galat: [{ berkas, subtes, nomor, pesan }], catatan, soal }
  function bacaBerkasSoal(berkas, opsi) {
    var bagian = {}, galat = [], catatan = [], soal = [], belum = [], to = '';
    berkas.forEach(function (b) {
      var G = function (pesan) { galat.push({ berkas: b.nama, subtes: '', nomor: 0, pesan: pesan }); }, j, t = String(b.teks || '');
      try { j = bacaJson(t); } catch (e) {
        // Daftar [ {...}, {...} ] tanpa pembungkus tetap diterima.
        try { j = { subtes: JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1)) }; } catch (e2) { G('Berkas ini bukan JSON yang utuh. Minta AI mengirim ulang berkasnya.'); return; }
      }
      var isi = Array.isArray(j.subtes) ? j.subtes : Array.isArray(j.bagian) ? j.bagian : [j];
      isi.forEach(function (x) {
        if (!x || typeof x !== 'object') { G('Ada bagian subtes yang kosong.'); return; }
        var r = periksaSoal(JSON.stringify(x), opsi), s = r.subtes, asal = r.to || String(j.to || '');
        r.galat.forEach(function (g) { galat.push({ berkas: b.nama, subtes: JUMLAH[s] ? s : '', nomor: g.nomor, pesan: g.pesan }); });
        r.catatan.forEach(function (g) { catatan.push({ subtes: s, nomor: g.nomor, pesan: g.pesan }); });
        if (asal) { if (to && to !== asal) G('Berkas berisi soal untuk ' + to + ' dan ' + asal + ' sekaligus.'); else to = asal; }
        if (!JUMLAH[s]) return;
        if (bagian[s]) { G('Subtes ' + s + ' ada dua kali.'); return; }
        bagian[s] = r; soal = soal.concat(r.soal); belum = belum.concat(r.belum || []);
      });
    });
    return { to: to, bagian: bagian, galat: galat, catatan: catatan, soal: soal, belum: belum };
  }

  // ==================== Pemeriksaan oleh AI ====================
  // Langkah 1: AI mengerjakan soal tanpa melihat kunci. Langkah 2: AI membaca kunci dan pembahasan, lalu memberi pendapat.
  // Jawaban langkah 1 dicocokkan oleh kode, bukan oleh AI. Yang berbeda dengan kunci selalu jadi pendapat.
  var MODEL = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'], HURUF = 'ABCDE';
  function keBank(s) {
    var k = s.konten || {}, o = { nomor: s.nomor, tipe: s.tipe, topik: k.topic, tingkat: s.tingkat, teks: k.text };
    if (s.tipe === 'bs') o.pernyataan = (k.statements || []).map(function (x, i) { return { teks: x.text, benar: !!(s.jawaban || [])[i] }; });
    else if (s.tipe !== 'isian') o.pilihan = k.options || [];
    o.kunci = s.tipe === 'bs' ? undefined : s.tipe === 'isian' ? String(s.jawaban) : HURUF[Number(s.jawaban)];
    o.pembahasan = s.pembahasan || '';
    return o;
  }
  function tanpaKunci(s) { var o = keBank(s); delete o.kunci; delete o.pembahasan; delete o.tingkat; if (o.pernyataan) o.pernyataan = o.pernyataan.map(function (x) { return x.teks; }); return o; }
  function bacaanDari(daftar) {
    var teks = [], ada = {};
    daftar.forEach(function (s) { var k = s.konten || {}; if (!k.passage) return; if (!ada[k.passage]) { ada[k.passage] = { judul: k.passageTitle || '', isi: k.passage, untuk_nomor: [] }; teks.push(ada[k.passage]); } ada[k.passage].untuk_nomor.push(s.nomor); });
    return teks.length ? 'BACAAN:\n' + JSON.stringify(teks) + '\n\n' : '';
  }
  function samaJawaban(s, j) {
    if (j == null) return false;
    if (s.tipe === 'bs') return Array.isArray(j) && j.length === s.jawaban.length && j.every(function (x, i) { return x === s.jawaban[i]; });
    if (s.tipe === 'isian') { var n = Number(String(j).replace(',', '.').replace(/\s/g, '')); return String(j).trim() !== '' && isFinite(n) && Math.abs(n - Number(s.jawaban)) < 1e-9; }
    return HURUF.indexOf(String(j).trim().toUpperCase().charAt(0)) === Number(s.jawaban);
  }
  function teksJawaban(s, j) {
    if (j == null || j === '') return 'tidak ada jawaban';
    if (s.tipe === 'bs') return Array.isArray(j) ? j.map(function (x) { return x ? 'Benar' : 'Salah'; }).join(', ') : String(j);
    if (s.tipe === 'isian') return String(j);
    var i = typeof j === 'number' ? j : HURUF.indexOf(String(j).trim().toUpperCase().charAt(0)), o = ((s.konten || {}).options || [])[i];
    return i < 0 || o == null ? String(j) : HURUF[i] + ' (' + o + ')';
  }
  async function tanyaGemini(key, perintah, tanda) {
    var galat = null;
    for (var i = 0; i < MODEL.length; i++) {
      var res, d = {}, kontrol = new AbortController(), batas = setTimeout(function () { kontrol.abort(); }, 300000);
      try {
        res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + MODEL[i] + ':generateContent', {
          method: 'POST', signal: kontrol.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: perintah }] }], generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 65536, thinkingConfig: { thinkingLevel: 'high' } } })
        });
        d = await res.json().catch(function () { return {}; });
      } catch (e) { clearTimeout(batas); throw { kode: e && e.name === 'AbortError' ? 'lama' : 'jaringan' }; }
      clearTimeout(batas);
      var pesan = String((d.error && d.error.message) || '');
      if (res.ok) {
        var teks = (((d.candidates || [])[0] || {}).content || {}).parts;
        teks = (teks || []).filter(function (x) { return !x.thought; }).map(function (x) { return x.text || ''; }).join('');
        try { var j = bacaJson(teks); if (tanda) tanda(MODEL[i]); return j; } catch (e) { galat = { kode: 'jawaban_rusak' }; continue; }
      }
      if (res.status === 401 || res.status === 403 || /api key/i.test(pesan)) throw { kode: 'key_salah' };
      galat = { kode: res.status === 429 ? 'kuota' : res.status === 404 ? 'model' : 'sibuk', detail: pesan.slice(0, 200) };
    }
    throw galat;
  }
  var ATURAN_SOAL = 'Soal_baru memakai bentuk yang sama persis dengan soal aslinya: nomor, tipe, topik, tingkat, teks, pilihan (5 buah, atau 4 untuk kuant) atau pernyataan (teks dan benar), kunci (huruf, atau angka saja untuk isian), pembahasan. ' +
    'Nomor dan tipe tidak boleh berubah. Rumus ditulis LaTeX di antara tanda $. Di dalam JSON, setiap garis miring LaTeX ditulis dua kali (\\\\frac). Gambar SVG atau tabel yang ada di teks harus disalin utuh, kecuali gambarnya sendiri yang diperbaiki. Gambar baru ditulis di dalam teks sebagai <div class=\'my-3 flex justify-center\'><svg viewBox=\'0 0 300 180\' width=\'300\' height=\'180\' xmlns=\'http://www.w3.org/2000/svg\'>...</svg></div>, hanya bentuk dan teks sederhana, garis #1F3D2B, setiap angkanya sama dengan soal. Pembahasan tidak menyebut huruf pilihan.';
  function perintahKerjakan(daftar) {
    return 'Kamu guru penalaran dan matematika SMA yang teliti. Kerjakan soal latihan UTBK di bawah ini satu per satu. Kunci jawabannya sengaja tidak diberikan.\n' +
      'Hitung sungguh-sungguh dan periksa ulang hasilnya sebelum menjawab. Kalau tidak ada pilihan yang benar, ada lebih dari satu yang benar, atau datanya kurang, tulis di kolom masalah. Jangan memaksakan jawaban.\n' +
      'Arti tipe: pg dan pgk satu pilihan benar (jawab huruf A sampai E), kuant membandingkan P dan Q (jawab huruf A sampai D sesuai urutan pilihan), bs setiap pernyataan benar atau salah (jawab daftar true atau false sesuai urutan), isian jawab angka saja.\n' +
      'Balas hanya JSON: {"jawaban":[{"nomor":1,"jawaban":"C","cara":"langkah singkat, paling banyak 40 kata","masalah":""}]}. Semua nomor harus ada. Isi masalah dengan string kosong kalau tidak ada.\n\n' +
      bacaanDari(daftar) + 'SOAL:\n' + JSON.stringify(daftar.map(tanpaKunci));
  }
  // Soal yang diunggah tanpa tujuan dilengkapi AI dalam langkah yang sama, supaya admin mana pun bisa menuntaskannya sendiri.
  function perintahTujuan(daftar) {
    var n = daftar.filter(akar.tanpaTujuan).map(function (s) { return s.nomor; });
    return n.length ? 'Soal nomor ' + n.join(', ') + ' belum punya tujuan belajar. Tambahkan kolom "tujuan" di JSON yang sama untuk semua nomor itu: "tujuan":[{"nomor":1,"kemampuan":"...","tujuan":"...","saran":"..."}]. ' +
      'kemampuan harus persis salah satu dari: ' + KEMAMPUAN.join('; ') + '. tujuan berisi apa yang dilatih soal itu, diawali kata kerja, paling banyak 10 kata. saran berisi cara memulai mengerjakan soal sejenis, satu atau dua kalimat pendek untuk siswa SMA. Jangan menyebut jawaban, huruf pilihan, atau rumus LaTeX.\n\n' : '';
  }
  function perintahNilai(daftar, kerja) {
    return 'Kamu editor soal UTBK untuk siswa SMA. Periksa setiap soal di bawah ini bersama kunci dan pembahasannya. Kolom pengerjaan berisi jawaban pemeriksa lain yang mengerjakan tanpa melihat kunci. Kolom cocok menyatakan apakah jawabannya sama dengan kunci.\n' +
      'Untuk setiap nomor yang cocok=false, hitung sendiri dari awal, lalu tentukan mana yang benar. Jangan menganggap kunci pasti benar. Nomor itu wajib ada di daftar pendapat.\n' +
      'Untuk nomor lain, tulis pendapat hanya kalau ada masalah nyata: kunci salah, pembahasan salah hitung atau tidak sesuai kunci, lebih dari satu pilihan benar, kalimat bisa dibaca dua arti, data kurang, salah ketik yang mengubah arti, gambar SVG yang angkanya, bentuknya, atau labelnya tidak cocok dengan soal, soal yang menyebut gambar padahal gambarnya tidak ada, atau tingkat kesulitan jelas tidak tepat. Jangan menulis pendapat soal selera atau gaya bahasa. Kalau tidak ada masalah, jangan dimasukkan.\n' +
      'Bahasa Indonesia sehari-hari yang singkat. judul paling banyak 7 kata. alasan paling banyak 45 kata dan menyebut angka atau kata yang bermasalah. usulan satu kalimat berisi tindakan.\n' +
      'Kalau perbaikannya bisa kamu tulis, isi soal_baru dengan soal lengkap yang sudah benar. Ubah sesedikit mungkin. Kalau yang bermasalah bacaannya, atau kunci dan soalnya ternyata sudah benar, isi soal_baru dengan null. ' + ATURAN_SOAL + '\n' +
      'Balas hanya JSON: {"pendapat":[{"nomor":4,"judul":"...","alasan":"...","usulan":"...","soal_baru":null}]}. Kalau semuanya baik, balas {"pendapat":[]}.\n\n' + perintahTujuan(daftar) +
      bacaanDari(daftar) + 'SOAL:\n' + JSON.stringify(daftar.map(function (s) { var o = keBank(s), k = kerja[s.nomor] || {}; o.pengerjaan = { jawaban: k.jawaban == null ? null : k.jawaban, cara: k.cara || '', masalah: k.masalah || '' }; o.cocok = samaJawaban(s, k.jawaban); return o; }));
  }
  // simpan: objek kosong milik pemanggil. Bagian yang sudah selesai disimpan di situ, jadi percobaan ulang tidak mengulang dari awal.
  async function periksaDenganAI(o) {
    var soal = o.soal, simpan = o.simpan || {}, langkah = o.langkah || function () {}, potong = [], hasil = {}, sebut = function (m) { simpan.model = m; };
    simpan.kerja = simpan.kerja || {}; simpan.nilai = simpan.nilai || {}; simpan.tujuan = simpan.tujuan || {};
    for (var i = 0; i < soal.length; i += 10) potong.push(soal.slice(i, i + 10));
    var total = potong.length * 2, ke = 0;
    for (var a = 0; a < potong.length; a++) {
      var d = potong[a], rentang = d.length > 1 ? 'soal ' + d[0].nomor + ' sampai ' + d[d.length - 1].nomor : 'soal ' + d[0].nomor;
      langkah(++ke, total, 'AI mengerjakan ' + rentang + ' tanpa melihat kunci');
      if (!simpan.kerja[a]) {
        var r = await tanyaGemini(o.key, perintahKerjakan(d), sebut), peta = {};
        (Array.isArray(r.jawaban) ? r.jawaban : []).forEach(function (x) { if (x) peta[Number(x.nomor)] = x; });
        if (!d.some(function (s) { return peta[s.nomor]; })) throw { kode: 'jawaban_rusak' };
        simpan.kerja[a] = peta;
      }
      langkah(++ke, total, 'AI mencocokkan ' + rentang + ' dengan kunci');
      if (!simpan.nilai[a]) { var n = await tanyaGemini(o.key, perintahNilai(d, simpan.kerja[a]), sebut); if (!Array.isArray(n.pendapat)) throw { kode: 'jawaban_rusak' }; simpan.nilai[a] = n.pendapat; simpan.tujuan[a] = Array.isArray(n.tujuan) ? n.tujuan : []; }
      if (o.tujuan) d.filter(akar.tanpaTujuan).forEach(function (s) {
        var x = simpan.tujuan[a].filter(function (y) { return y && Number(y.nomor) === s.nomor; })[0]; if (!x) return;
        var m = KEMAMPUAN.filter(function (z) { return z.toLowerCase() === pulih(x.kemampuan).toLowerCase(); })[0], t = pulih(x.tujuan), r = pulih(x.saran);
        if (m && t && r && t.length <= 120 && r.length <= 250 && !/[<>]/.test(t + r)) o.tujuan[s.id] = { kemampuan: m, tujuan: t, saran: r };
      });
      d.forEach(function (s) {
        var x = simpan.nilai[a].filter(function (y) { return y && Number(y.nomor) === s.nomor; })[0], j = (simpan.kerja[a][s.nomor] || {}).jawaban, cocok = samaJawaban(s, j);
        if (!x && cocok) return;
        var beda = cocok ? '' : 'Tanpa melihat kunci, AI menjawab ' + teksJawaban(s, j) + '. Kunci di soal: ' + teksJawaban(s, s.jawaban) + '. ';
        x = x || { judul: 'Jawaban AI berbeda dengan kunci', alasan: String((simpan.kerja[a][s.nomor] || {}).cara || ''), usulan: 'Hitung sekali lagi soal ini sebelum memutuskan.' };
        hasil[s.id] = { judul: pulih(x.judul).slice(0, 120) || 'Perlu dilihat', isi: (beda + pulih(x.alasan)).slice(0, 900), usul: pulih(x.usulan).slice(0, 500), baru: soalBaru(s, x.soal_baru, o.cekRumus), putus: null };
      });
    }
    return hasil;
  }
  // Usulan AI hanya dipakai kalau bentuknya lolos pemeriksa yang sama dengan berkas unggahan, dan memang ada yang berubah.
  function soalBaru(s, q, cekRumus) {
    if (!q || typeof q !== 'object') return null;
    var x = JSON.parse(JSON.stringify(q)); x.nomor = s.nomor; x.tipe = s.tipe; x.topik = x.topik || (s.konten || {}).topic;
    if (['mudah', 'sedang', 'sulit'].indexOf(x.tingkat) < 0) x.tingkat = s.tingkat;
    var r = periksaSoal(JSON.stringify({ subtes: s.subtes, soal: [x] }), { sebagian: true, cekRumus: cekRumus }), b = r.soal[0];
    if (r.galat.length || !b) return null;
    // Gambar yang hilang dari teks berarti AI tidak menyalinnya utuh. Gambar tambahan boleh.
    if (((s.konten.text || '').match(/<svg/g) || []).length > ((b.konten.text || '').match(/<svg/g) || []).length) return null;
    if (s.tipe === 'bs' && b.jawaban.length !== s.jawaban.length) return null;
    var inti = function (z) { return JSON.stringify([z.konten.text, z.konten.topic, z.konten.options || null, (z.konten.statements || []).map(function (y) { return y.text; }), z.tipe === 'isian' ? String(z.jawaban) : z.jawaban, z.pembahasan, z.tingkat]); };
    if (inti(b) === inti(s)) return null;
    return { konten: b.konten, jawaban: b.jawaban, pembahasan: b.pembahasan, tingkat: b.tingkat };
  }
  akar.KEMAMPUAN_SOAL = KEMAMPUAN;
  akar.tanpaTujuan = function (s) { return s.kemampuan === BELUM.kemampuan || s.tujuan === BELUM.tujuan || s.saran === BELUM.saran; };
  akar.periksaSoal = periksaSoal;
  akar.bacaBerkasSoal = bacaBerkasSoal;
  akar.periksaDenganAI = periksaDenganAI;
  akar.teksJawabanSoal = teksJawaban;
})(typeof window !== 'undefined' ? window : module.exports);
