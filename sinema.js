/* Sitenin tamamında süren parçacık geçişleri.
   Açılışta: dağınık → yerinde sayan net grafiği → yükselen grafik → dönen halka (karanlık sahne).
   Sonra her bölümde, kaydırdıkça parçacıklar yeni bir şekle dönüşür:
   halka → dalgalar → sütun grafik → 3 adımlı yol → kalp → "EA" → "?" → yıldızlar.
   Kütüphane yok, tek <canvas>. Kaydırma geri alınırsa şekiller de geri döner. */
(function () {
  var tuval = document.querySelector(".parcacik");
  var karanlik = document.querySelector(".karanlik");
  var giris = document.getElementById("sinema");
  if (!tuval || !giris) return;
  var ctx = tuval.getContext("2d");
  var yazilar = giris.querySelectorAll(".sahne-yazi");
  var adimlar = giris.querySelectorAll(".sinema-adim i");
  var ipucu = giris.querySelector(".sinema-ipucu");
  var azHareket = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Bölüm sırası ve her bölümün şekli (gizli bölümler atlanır)
  var BOLUMLER = [
    [".kh", "halka2"], ["#konular", "dalga"], ["#formlar", "sutun"], ["#surec", "yol"],
    ["#veli", "kalp"], ["#hakkimda", "EA"], ["#sss", "soru"], ["#veliler", "yildiz"]
  ];

  var W = 0, H = 0, dpr = 1, N = 0, parca = [], dar = false;
  var fareX = 0.5, fareY = 0.5, fx = 0.5, fy = 0.5;
  var metinNokta = {};

  var DUZ = [0.44, 0.49, 0.41, 0.47, 0.43, 0.5, 0.42, 0.48, 0.44, 0.41, 0.48, 0.45];
  var YUKSELEN = [0.44, 0.46, 0.45, 0.5, 0.53, 0.6, 0.63, 0.7, 0.75, 0.82, 0.88, 0.96];
  var SUTUN = [0.42, 0.66, 0.5, 0.84, 0.6, 1];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; }
  function sinirla(v, a, b) { return v < a ? a : v > b ? b : v; }
  function yumusak(t) { return t * t * (3 - 2 * t); }
  function veri(dizi, u) { var x = u * (dizi.length - 1), i = Math.floor(x), f = x - i; if (i >= dizi.length - 1) return dizi[dizi.length - 1]; return dizi[i] + (dizi[i + 1] - dizi[i]) * yumusak(f); }

  // Parıltılı (karanlık zemin) ve yumuşak (açık zemin) nokta çizimleri
  function sprite(r, g, b, sert) {
    var c = document.createElement("canvas"), s = 32; c.width = c.height = s;
    var x = c.getContext("2d"), gr = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    var renk = function (a) { return "rgba(" + r + "," + g + "," + b + "," + a + ")"; };
    if (sert) { gr.addColorStop(0, renk(1)); gr.addColorStop(0.4, renk(1)); gr.addColorStop(0.55, renk(0.35)); gr.addColorStop(1, renk(0)); }
    else { gr.addColorStop(0, renk(1)); gr.addColorStop(0.22, renk(1)); gr.addColorStop(0.45, renk(0.25)); gr.addColorStop(1, renk(0)); }
    x.fillStyle = gr; x.fillRect(0, 0, s, s); return c;
  }
  var PARILTI = [sprite(255, 255, 255), sprite(169, 194, 255), sprite(93, 140, 240)];
  var KOYU = [];
  function renkOku(ad, yedek) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(ad).trim() || yedek;
    var m = v.match(/^#([0-9a-f]{6})$/i);
    if (!m) return [27, 47, 94];
    var n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function koyuHazirla() {
    var a = renkOku("--ana", "#1b2f5e"), v = renkOku("--vurgu", "#3d6fd9"), k = renkOku("--koyu", "#0b1736");
    KOYU = [sprite(a[0], a[1], a[2], true), sprite(v[0], v[1], v[2], true), sprite(k[0], k[1], k[2], true)];
  }

  // Bir metni (EA, ?) nokta bulutuna çevirir; koordinatlar -0.5..0.5
  function metindenNokta(metin) {
    var c = document.createElement("canvas"), w = 360, h = 260; c.width = w; c.height = h;
    var x = c.getContext("2d");
    x.fillStyle = "#000"; x.textAlign = "center"; x.textBaseline = "middle";
    x.font = '800 220px "Manrope Variable", Arial, sans-serif';
    x.fillText(metin, w / 2, h / 2 + 10);
    var d = x.getImageData(0, 0, w, h).data, p = [];
    for (var yy = 0; yy < h; yy += 3) for (var xx = 0; xx < w; xx += 3) if (d[(yy * w + xx) * 4 + 3] > 128) p.push([(xx - w / 2) / h, (yy - h / 2) / h]);
    for (var i = p.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
    return p.length ? p : [[0, 0]];
  }
  function metinleriHazirla() { metinNokta.EA = metindenNokta("EA"); metinNokta.soru = metindenNokta("?"); }

  function kur() {
    W = window.innerWidth; H = window.innerHeight; dar = W < 700;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    tuval.width = Math.round(W * dpr); tuval.height = Math.round(H * dpr);
    tuval.style.width = W + "px"; tuval.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var hedefN = dar ? 650 : 1300;
    if (parca.length !== hedefN) {
      parca = [];
      for (var i = 0; i < hedefN; i++) {
        var tur = Math.random();
        parca.push({
          tur: tur < 0.72 ? 0 : tur < 0.84 ? 1 : 2,
          u: Math.random(), v: Math.random(), g1: gauss(), g2: gauss(), ph: rnd(0, 6.283), hz: rnd(0.15, 0.5),
          gecik: Math.random(), boy: rnd(0.7, 2.3), renk: Math.random() < 0.3 ? 0 : Math.random() < 0.6 ? 1 : 2,
          nokta: Math.floor(Math.random() * 12), cizgi: Math.floor(Math.random() * 4), sira: i,
          x: Math.random() * W, y: Math.random() * H
        });
      }
    }
    N = parca.length;
  }

  function grafikAlani() {
    var sol = W * (dar ? 0.07 : 0.14), sag = W * (dar ? 0.93 : 0.86);
    var ust = H * (dar ? 0.62 : 0.58), alt = H * (dar ? 0.84 : 0.88);
    return { sol: sol, gen: sag - sol, ust: ust, yuk: alt - ust };
  }

  // Halka (giriş sonu ve açılış bölümü)
  function halka(p, t, cx, cy, R, egim, c) {
    var aci = p.u * 6.283 + t * 0.18, kalin = R * 0.06;
    var rr = R + p.g1 * kalin * (p.tur === 1 ? 2.4 : 1);
    var x3 = Math.cos(aci) * rr, y3 = Math.sin(aci) * rr, z3 = p.g2 * kalin;
    var y2 = y3 * Math.cos(egim) - z3 * Math.sin(egim);
    var z2 = y3 * Math.sin(egim) + z3 * Math.cos(egim);
    var o = 900 / (900 + z2);
    c.x = cx + x3 * o; c.y = cy + y2 * o; c.olcek = o;
    c.a = sinirla(0.25 + 0.75 * (1 - (z2 + R) / (2 * R)), 0.12, 1) * (p.tur === 2 ? 0.5 : 1);
  }

  // Bir şekil için parçacığın hedefi: x, y, a (parlaklık), olcek
  function hedef(sekil, p, t, c) {
    c.olcek = 1;
    var sagMerkez = dar ? W / 2 : W * 0.74;
    switch (sekil) {
      case "dagin":
        c.x = p.u * W + Math.sin(t * p.hz + p.ph) * 40;
        c.y = p.v * H + Math.cos(t * p.hz * 0.8 + p.ph) * 40;
        c.a = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * p.hz * 3 + p.ph));
        return;
      case "duz": case "yuksel":
        var a = grafikAlani(), dizi = sekil === "duz" ? DUZ : YUKSELEN;
        if (p.tur === 0) { c.x = a.sol + p.u * a.gen; c.y = a.ust + a.yuk * (1 - veri(dizi, p.u)) + p.g1 * 3; c.a = 0.85; }
        else if (p.tur === 1) {
          var son = sekil === "yuksel" && p.nokta === 11, r = son ? 14 : 5;
          c.x = a.sol + p.nokta / 11 * a.gen + p.g1 * r; c.y = a.ust + a.yuk * (1 - dizi[p.nokta]) + p.g2 * r; c.a = son ? 1 : 0.95;
        } else { c.x = a.sol + p.u * a.gen; c.y = a.ust + a.yuk * (1 - (p.cizgi + 1) / 4) + p.g1 * 0.6; c.a = (Math.floor(p.u * 60) % 2) ? 0.05 : 0.22; }
        return;
      case "halka":
        halka(p, t, W / 2, H * 0.5, dar ? W * 0.47 : Math.min(W * 0.36, H * 0.58), dar ? 0.5 : 1.0, c);
        if (dar) c.a *= 0.55;
        return;
      case "halka2": // açılış bölümünde fotoğrafın arkasında daha küçük halka
        halka(p, t, sagMerkez, H * (dar ? 0.7 : 0.55), Math.min(W, H) * (dar ? 0.38 : 0.3), 1.1, c);
        c.a *= 0.55;
        return;
      case "dalga":
        var sat = p.sira % 3, faz = sat * 1.3;
        c.x = p.u * W;
        c.y = H * (0.3 + sat * 0.2) + Math.sin(p.u * 9 + t * 0.9 + faz) * H * 0.06 + p.g1 * 4;
        c.a = 0.55; return;
      case "sutun":
        var k = p.sira % SUTUN.length, gen = W * (dar ? 0.8 : 0.86), x0 = W / 2 - gen / 2;
        var bw = gen / SUTUN.length, alt = H * 0.82, yuk = H * 0.5 * SUTUN[k];
        c.x = x0 + k * bw + bw * 0.15 + p.u * bw * 0.7; c.y = alt - p.v * yuk;
        c.a = 0.45 + 0.35 * p.v; return;
      case "yol":
        var u = p.u, yx = W * (dar ? 0.1 : 0.12) + u * W * (dar ? 0.8 : 0.76);
        var yy = H * 0.62 - Math.sin(u * Math.PI) * H * 0.18 + Math.sin(u * 12 + t) * 4;
        if (p.tur === 1) { var d = p.nokta % 3, ux = 0.1 + d * 0.4; yx = W * (dar ? 0.1 : 0.12) + ux * W * (dar ? 0.8 : 0.76); yy = H * 0.62 - Math.sin(ux * Math.PI) * H * 0.18; var rr = 22 + p.v * 10, aci = p.u * 6.283 + t * 0.6; yx += Math.cos(aci) * rr; yy += Math.sin(aci) * rr; c.a = 0.9; }
        else c.a = 0.55;
        c.x = yx + p.g1 * 3; c.y = yy + p.g2 * 3; return;
      case "kalp":
        var ta = p.u * 6.283, ic = p.tur === 0 ? 1 : Math.sqrt(p.v);
        var hx = 16 * Math.pow(Math.sin(ta), 3), hy = -(13 * Math.cos(ta) - 5 * Math.cos(2 * ta) - 2 * Math.cos(3 * ta) - Math.cos(4 * ta));
        var s = Math.min(W, H) * (dar ? 0.018 : 0.02) * (1 + 0.04 * Math.sin(t * 2.4));
        c.x = W / 2 + hx * s * ic + p.g1 * 2; c.y = H * 0.52 + hy * s * ic + p.g2 * 2;
        c.a = p.tur === 0 ? 0.85 : 0.4; return;
      case "EA": case "soru":
        var nk = metinNokta[sekil], q = nk[p.sira % nk.length], boy = Math.min(W, H) * (dar ? 0.7 : (sekil === "EA" ? 0.9 : 0.55));
        var mx = dar ? W / 2 : (sekil === "EA" ? W * 0.3 : W * 0.83);
        c.x = mx + q[0] * boy + p.g1 * 1.5 + Math.sin(t + p.ph) * 1.5; c.y = H * 0.52 + q[1] * boy + p.g2 * 1.5;
        c.a = 0.75; return;
      default: // yildiz
        c.x = p.u * W + Math.sin(t * p.hz * 0.5 + p.ph) * 12; c.y = p.v * H + Math.cos(t * p.hz * 0.5 + p.ph) * 12;
        c.a = 0.18 + 0.3 * (0.5 + 0.5 * Math.sin(t * p.hz * 2 + p.ph));
    }
  }

  // Duraklar: [kaydırma konumu, şekil, giriş mi]
  var GIRIS_SEKIL = ["dagin", "duz", "yuksel", "halka"];
  function duraklar() {
    var sy = window.scrollY, d = [];
    var r = giris.getBoundingClientRect(), bas = sy + r.top, yol = Math.max(1, r.height - H);
    for (var k = 0; k < 4; k++) d.push([bas + yol * k / 3, GIRIS_SEKIL[k], true]);
    var girisSonu = bas + yol;
    BOLUMLER.forEach(function (b) {
      var el = document.querySelector(b[0]);
      if (!el || el.hidden || !el.offsetParent) return;
      var e = el.getBoundingClientRect();
      var y = sy + e.top + Math.min(e.height, H) / 2 - H / 2;
      var onceki = d[d.length - 1][0];
      d.push([Math.max(y, onceki + H * 0.35), b[1], false]);
    });
    return { liste: d, girisSonu: girisSonu, yol: yol, bas: bas };
  }

  var A = {}, B = {};
  function ciz(t, anlik) {
    var sy = window.scrollY, D = duraklar(), L = D.liste;
    // hangi iki durak arasındayız?
    var k = 0;
    while (k < L.length - 2 && sy >= L[k + 1][0]) k++;
    var f = sinirla((sy - L[k][0]) / (L[k + 1][0] - L[k][0]), 0, 1);
    var bekle = L[k + 1][2] ? 0.22 : 0.15; // her şekilde kısa bir duraklama
    f = sinirla((f - bekle) / (1 - 2 * bekle), 0, 1);
    var s1 = L[k][1], s2 = L[k + 1][1];

    // karanlık zemin: girişte tam, sonrasında kaybolur
    var kar = 1 - sinirla((sy - D.girisSonu) / (H * 0.7), 0, 1);
    karanlik.style.opacity = kar.toFixed(3);
    document.body.classList.toggle("sinemada", kar > 0.5);

    ctx.clearRect(0, 0, W, H);
    if (!azHareket) { fx += (fareX - fx) * 0.05; fy += (fareY - fy) * 0.05; }
    var px = (fx - 0.5) * 24, py = (fy - 0.5) * 16;
    var parlak = kar, koyu = 1 - kar;

    for (var i = 0; i < N; i++) {
      var p = parca[i];
      hedef(s1, p, t, A); hedef(s2, p, t, B);
      var m = yumusak(sinirla((f - p.gecik * 0.35) / 0.65, 0, 1));
      var tx = A.x + (B.x - A.x) * m + px * (0.4 + p.boy * 0.3);
      var ty = A.y + (B.y - A.y) * m + py * (0.4 + p.boy * 0.3);
      var al = A.a + (B.a - A.a) * m, ol = A.olcek + (B.olcek - A.olcek) * m;
      if (anlik) { p.x = tx; p.y = ty; } else { p.x += (tx - p.x) * 0.14; p.y += (ty - p.y) * 0.14; }
      if (parlak > 0.02) {
        var b = p.boy * 6 * ol;
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = al * parlak;
        ctx.drawImage(PARILTI[p.renk], p.x - b / 2, p.y - b / 2, b, b);
      }
      if (koyu > 0.02) {
        var b2 = p.boy * 4 * ol;
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = al * koyu * (dar ? 0.4 : 0.6);
        ctx.drawImage(KOYU[p.renk], p.x - b2 / 2, p.y - b2 / 2, b2, b2);
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    cizOgrenci(sinirla((sy - D.bas) / D.yol, 0, 1) * 3, t, kar);
    girisYazilari(sy, D);
  }

  /* Çöp adam öğrenci: çökkün oturuyor → grafiğe bakıyor → yükselen çizgide yürüyor → kollar havada.
     Eklem konumları ayak tabanına göre, boy = 1 birim (y yukarı doğru eksi). */
  var POZ = [
    { // 0: yerde çökkün oturuyor, sırtı kambur, başı dizlerinde, kolları bacaklarına sarılı
      bas: [0.2, -0.38], boyun: [0.09, -0.45], sirt: [-0.03, -0.27], kalca: [-0.07, -0.06],
      sDirsek: [0.17, -0.22], sEl: [0.29, -0.2], gDirsek: [0.14, -0.2], gEl: [0.27, -0.17],
      sDiz: [0.22, -0.32], sAyak: [0.32, 0], gDiz: [0.19, -0.3], gAyak: [0.29, 0] },
    { // 1: oturuyor, sırtı dik, başı kalkık, eli çenesinde (düşünüyor)
      bas: [0.05, -0.66], boyun: [0, -0.54], sirt: [-0.05, -0.3], kalca: [-0.06, -0.06],
      sDirsek: [0.17, -0.34], sEl: [0.11, -0.58], gDirsek: [0.1, -0.24], gEl: [0.23, -0.23],
      sDiz: [0.19, -0.31], sAyak: [0.31, 0], gDiz: [0.16, -0.28], gAyak: [0.28, 0] },
    { // 2: ayakta, öne doğru yürüyor
      bas: [0.07, -0.88], boyun: [0.04, -0.76], sirt: [0.02, -0.59], kalca: [0, -0.42],
      sDirsek: [0.12, -0.6], sEl: [0.2, -0.48], gDirsek: [-0.08, -0.6], gEl: [-0.12, -0.46],
      sDiz: [0.1, -0.22], sAyak: [0.16, 0], gDiz: [-0.05, -0.2], gAyak: [-0.14, 0] },
    { // 3: dimdik, kollar havada
      bas: [0, -0.9], boyun: [0, -0.76], sirt: [0, -0.59], kalca: [0, -0.42],
      sDirsek: [0.15, -0.9], sEl: [0.24, -1.05], gDirsek: [-0.15, -0.9], gEl: [-0.24, -1.05],
      sDiz: [0.04, -0.21], sAyak: [0.09, 0], gDiz: [-0.04, -0.21], gAyak: [-0.09, 0] }
  ];
  var EKLEM = ["bas", "boyun", "sirt", "kalca", "sDirsek", "sEl", "gDirsek", "gEl", "sDiz", "sAyak", "gDiz", "gAyak"];
  function ogrenciYeri(k) { // her sahnede ayakların bastığı nokta
    var a = grafikAlani();
    if (k === 0) return [a.sol + a.gen * 0.06, H * (dar ? 0.84 : 0.88)];
    if (k === 1) return [a.sol + a.gen * 0.06, a.ust + a.yuk * (1 - veri(DUZ, 0.06))];
    if (k === 2) return [a.sol + a.gen * 0.6, a.ust + a.yuk * (1 - veri(YUKSELEN, 0.6))];
    return [W / 2, H * (dar ? 0.93 : 0.95)];
  }
  function cizOgrenci(s, t, gorunurluk) {
    if (gorunurluk < 0.02) return;
    var k = Math.min(Math.floor(s), 2), f = yumusak(sinirla((sinirla(s - k, 0, 1) - 0.2) / 0.6, 0, 1));
    var P = POZ[k], Q = POZ[k + 1], y1 = ogrenciYeri(k), y2 = ogrenciYeri(k + 1);
    var ox = y1[0] + (y2[0] - y1[0]) * f, oy = y1[1] + (y2[1] - y1[1]) * f;
    var boy = Math.min(H * (dar ? 0.12 : 0.15), 120);
    // yürürken hafif adım salınımı (yalnızca 2. sahne civarında)
    var yuru = azHareket ? 0 : Math.max(0, 1 - Math.abs(s - 2) * 1.6) * Math.sin(t * 6);
    var J = {};
    EKLEM.forEach(function (e) {
      var x = P[e][0] + (Q[e][0] - P[e][0]) * f, y = P[e][1] + (Q[e][1] - P[e][1]) * f;
      if (e === "sAyak" || e === "sDiz") x += yuru * (e === "sAyak" ? 0.08 : 0.04);
      if (e === "gAyak" || e === "gDiz") x -= yuru * (e === "gAyak" ? 0.08 : 0.04);
      if (e === "sEl") x -= yuru * 0.05; if (e === "gEl") x += yuru * 0.05;
      if (e === "bas" || e === "boyun") y += Math.abs(yuru) * 0.015;
      J[e] = [ox + x * boy, oy + y * boy];
    });
    ctx.save();
    ctx.globalAlpha = gorunurluk;
    ctx.strokeStyle = "#ffffff"; ctx.fillStyle = "#ffffff";
    ctx.lineWidth = Math.max(2.5, boy * 0.035); ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.shadowColor = "rgba(127,166,255,.9)"; ctx.shadowBlur = 14;
    function cizgi(a, b, c) { ctx.beginPath(); ctx.moveTo(J[a][0], J[a][1]); ctx.lineTo(J[b][0], J[b][1]); if (c) ctx.lineTo(J[c][0], J[c][1]); ctx.stroke(); }
    // sırt: kalçadan boyuna yumuşak bir eğri (çökkünken kambur)
    ctx.beginPath(); ctx.moveTo(J.kalca[0], J.kalca[1]);
    ctx.quadraticCurveTo(2 * J.sirt[0] - (J.kalca[0] + J.boyun[0]) / 2, 2 * J.sirt[1] - (J.kalca[1] + J.boyun[1]) / 2, J.boyun[0], J.boyun[1]); ctx.stroke();
    cizgi("boyun", "sDirsek", "sEl"); cizgi("boyun", "gDirsek", "gEl");
    cizgi("kalca", "sDiz", "sAyak"); cizgi("kalca", "gDiz", "gAyak");
    ctx.beginPath(); ctx.arc(J.bas[0], J.bas[1], boy * 0.1, 0, 6.283); ctx.stroke();
    // ayağının altında kısa, soluk bir zemin çizgisi (grafik yokken havada durmasın)
    ctx.globalAlpha = gorunurluk * 0.35;
    ctx.shadowBlur = 0; ctx.lineWidth = Math.max(1.5, boy * 0.02);
    ctx.beginPath(); ctx.moveTo(ox - boy * 0.3, oy + 2); ctx.lineTo(ox + boy * 0.45, oy + 2); ctx.stroke();
    ctx.restore();
  }

  function girisYazilari(sy, D) {
    var ilerleme = sinirla((sy - D.bas) / D.yol, 0, 1), s = ilerleme * 3;
    yazilar.forEach(function (el, i) {
      var fark = s - i;
      // sahnenin ortasında geniş bir aralıkta yazı tamamen net ve opak kalır
      var uzak = i === 3 ? Math.max(0, -fark) : (i === 0 ? Math.max(0, fark) : Math.abs(fark));
      var g = sinirla(1 - (uzak - 0.2) * 3.2, 0, 1);
      el.style.opacity = g.toFixed(3);
      el.style.filter = g > 0.995 ? "none" : "blur(" + ((1 - g) * 5).toFixed(1) + "px)";
      var kay = (fark > 0 ? -1 : 1) * (1 - g) * 30;
      el.style.transform = el.classList.contains("son") ? "translateY(calc(-50% + " + kay.toFixed(1) + "px))" : "translateY(" + kay.toFixed(1) + "px)";
      el.classList.toggle("gorunur", g > 0.6);
      el.setAttribute("aria-hidden", g > 0.6 ? "false" : "true");
    });
    var aktif = Math.round(s);
    adimlar.forEach(function (d, i) { d.classList.toggle("aktif", i === aktif); });
    if (ipucu) ipucu.style.opacity = ilerleme > 0.03 ? 0 : 1;
    giris.style.setProperty("--zemin-op", (0.25 + 0.5 * sinirla(1 - Math.abs(s - 1.5) / 1.5, 0, 1)).toFixed(2));
  }

  koyuHazirla(); metinleriHazirla(); kur();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(metinleriHazirla);
  if (window.matchMedia) {
    var koyuTema = matchMedia("(prefers-color-scheme: dark)");
    if (koyuTema.addEventListener) koyuTema.addEventListener("change", koyuHazirla);
  }
  var sonGenislik = W;
  window.addEventListener("resize", function () {
    // telefonda adres çubuğu açılıp kapanınca (yalnızca yükseklik değişir) yeniden kurma
    if (window.innerWidth !== sonGenislik || Math.abs(window.innerHeight - H) > 120) { sonGenislik = window.innerWidth; kur(); }
  });
  if (!azHareket) window.addEventListener("pointermove", function (e) { fareX = e.clientX / W; fareY = e.clientY / H; }, { passive: true });

  var bas = performance.now();
  ciz(0, true);
  function dongu(simdi) {
    // hareketi azaltan kullanıcılarda şekiller yine kaydırmayla değişir, ama kendi kendine kıpırdamaz
    ciz(azHareket ? 0 : (simdi - bas) / 1000, azHareket);
    requestAnimationFrame(dongu);
  }
  requestAnimationFrame(dongu);
})();
