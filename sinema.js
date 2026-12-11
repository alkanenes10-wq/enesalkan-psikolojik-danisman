/* Sitenin tamamında süren parçacık akışı ve çöp adam öğrenci.
   Açılış (karanlık): dağınık → yerinde sayan net grafiği → yükselen grafik → dönen halka.
   Sonra her bölümün arasındaki geçiş sahnelerinde (.gecis-bant) parçacıklar bir görsele dönüşür
   (kum saati, form, ayak izleri, ev, merdiven ve bayrak, soru işareti, mesaj balonu) ve öğrenci yanında bir şey yapar.
   Kütüphane yok, tek <canvas>. Yukarı kaydırınca her şey geri döner. */
(function () {
  var tuval = document.querySelector(".parcacik");
  var karanlik = document.querySelector(".karanlik");
  var giris = document.getElementById("sinema");
  if (!tuval || !giris) return;
  var ctx = tuval.getContext("2d");
  var yazilar = giris.querySelectorAll(".sahne-yazi");
  var adimlar = giris.querySelectorAll(".sinema-adim i");
  var ipucu = giris.querySelector(".sinema-ipucu");
  var bantlar = document.querySelectorAll(".gecis-bant");
  var azHareket = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  var W = 0, H = 0, dpr = 1, N = 0, parca = [], dar = false;
  // zayıf cihaz: az çekirdek veya az bellek
  var zayif = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
  var fareX = 0.5, fareY = 0.5, fx = 0.5, fy = 0.5;
  var ikonNokta = {};

  var DUZ = [0.44, 0.49, 0.41, 0.47, 0.43, 0.5, 0.42, 0.48, 0.44, 0.41, 0.48, 0.45];
  var YUKSELEN = [0.44, 0.46, 0.45, 0.5, 0.53, 0.6, 0.63, 0.7, 0.75, 0.82, 0.88, 0.96];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; }
  function sinirla(v, a, b) { return v < a ? a : v > b ? b : v; }
  function yumusak(t) { return t * t * (3 - 2 * t); }
  function veri(dizi, u) { var x = u * (dizi.length - 1), i = Math.floor(x), f = x - i; if (i >= dizi.length - 1) return dizi[dizi.length - 1]; return dizi[i] + (dizi[i + 1] - dizi[i]) * yumusak(f); }

  // ---------- Nokta çizimleri ----------
  function sprite(r, g, b, sert) {
    var c = document.createElement("canvas"), s = 32; c.width = c.height = s;
    var x = c.getContext("2d"), gr = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    var renk = function (a) { return "rgba(" + r + "," + g + "," + b + "," + a + ")"; };
    if (sert) { gr.addColorStop(0, renk(1)); gr.addColorStop(0.45, renk(1)); gr.addColorStop(0.6, renk(0.35)); gr.addColorStop(1, renk(0)); }
    else { gr.addColorStop(0, renk(1)); gr.addColorStop(0.22, renk(1)); gr.addColorStop(0.45, renk(0.25)); gr.addColorStop(1, renk(0)); }
    x.fillStyle = gr; x.fillRect(0, 0, s, s); return c;
  }
  var PARILTI = [sprite(255, 255, 255), sprite(169, 194, 255), sprite(93, 140, 240)];
  var KOYU = [], ANA = "#1b2f5e", VURGU = "#3d6fd9";
  var BANT = { acik1: [223, 233, 251], acik2: [200, 218, 248], koyu1: [11, 23, 54], koyu2: [27, 47, 94] };
  function renkOku(ad, yedek) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(ad).trim() || yedek;
    return /^#([0-9a-f]{6})$/i.test(v) ? v : yedek;
  }
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function koyuHazirla() {
    ANA = renkOku("--ana", "#1b2f5e"); VURGU = renkOku("--vurgu", "#3d6fd9");
    var a = rgb(ANA), v = rgb(VURGU), k = rgb(renkOku("--koyu", "#0b1736"));
    KOYU = [sprite(a[0], a[1], a[2], true), sprite(v[0], v[1], v[2], true), sprite(k[0], k[1], k[2], true)];
    BANT.acik1 = rgb(renkOku("--bant-acik-1", "#dfe9fb")); BANT.acik2 = rgb(renkOku("--bant-acik-2", "#c8daf8"));
    BANT.koyu1 = rgb(renkOku("--bant-koyu-1", "#0b1736")); BANT.koyu2 = rgb(renkOku("--bant-koyu-2", "#1b2f5e"));
  }

  // ---------- Geçiş görselleri: 300x300 tuvale çizilir, noktalara çevrilir ----------
  function kalp(x, cx, cy, s) {
    x.beginPath();
    for (var i = 0; i <= 60; i++) {
      var t = i / 60 * 6.283;
      var hx = 16 * Math.pow(Math.sin(t), 3), hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      if (i) x.lineTo(cx + hx * s, cy + hy * s); else x.moveTo(cx + hx * s, cy + hy * s);
    }
    x.fill();
  }
  function ayakIzi(x, cx, cy, aci) {
    x.save(); x.translate(cx, cy); x.rotate(aci);
    x.beginPath(); x.ellipse(0, 6, 13, 24, 0, 0, 6.283); x.fill();
    [[-10, -24, 5], [-2, -28, 5.5], [6, -27, 5], [13, -22, 4.5]].forEach(function (p) { x.beginPath(); x.arc(p[0], p[1], p[2], 0, 6.283); x.fill(); });
    x.restore();
  }
  var IKONLAR = {
    kumsaati: function (x) {
      x.lineWidth = 14;
      x.strokeRect(60, 28, 180, 14); x.strokeRect(60, 258, 180, 14);
      x.beginPath(); x.moveTo(85, 45); x.lineTo(215, 45); x.lineTo(155, 150); x.lineTo(215, 255); x.lineTo(85, 255); x.lineTo(145, 150); x.closePath(); x.stroke();
      x.beginPath(); x.moveTo(110, 82); x.lineTo(190, 82); x.lineTo(150, 140); x.closePath(); x.fill();
      x.beginPath(); x.moveTo(100, 252); x.lineTo(200, 252); x.lineTo(150, 205); x.closePath(); x.fill();
    },
    form: function (x) {
      x.lineWidth = 14;
      x.beginPath(); x.roundRect(60, 45, 180, 230, 22); x.stroke();
      x.fillRect(110, 28, 80, 36);
      for (var i = 0; i < 3; i++) {
        var y = 110 + i * 55;
        x.lineWidth = 12; x.beginPath(); x.moveTo(86, y); x.lineTo(101, y + 15); x.lineTo(126, y - 12); x.stroke();
        x.lineWidth = 10; x.beginPath(); x.moveTo(146, y + 2); x.lineTo(212, y + 2); x.stroke();
      }
    },
    adim: function (x) {
      [[70, 262, 0.35], [128, 236, 0.5], [118, 172, 0.45], [182, 150, 0.6], [168, 88, 0.55], [232, 64, 0.7]].forEach(function (p) { ayakIzi(x, p[0], p[1], p[2]); });
    },
    ev: function (x) {
      x.lineWidth = 15; x.lineJoin = "round";
      x.beginPath(); x.moveTo(30, 145); x.lineTo(150, 40); x.lineTo(270, 145); x.stroke();
      x.beginPath(); x.moveTo(65, 125); x.lineTo(65, 270); x.lineTo(235, 270); x.lineTo(235, 125); x.stroke();
      kalp(x, 150, 200, 3.6);
    },
    merdiven: function (x) { // basamak basamak çıkılan merdiven, tepesinde bayrak
      x.lineWidth = 14; x.lineJoin = "round";
      x.beginPath(); x.moveTo(25, 272); x.lineTo(25, 228); x.lineTo(85, 228); x.lineTo(85, 182); x.lineTo(145, 182);
      x.lineTo(145, 136); x.lineTo(205, 136); x.lineTo(205, 90); x.lineTo(270, 90); x.lineTo(270, 272); x.closePath(); x.stroke();
      x.lineWidth = 10; x.beginPath(); x.moveTo(245, 90); x.lineTo(245, 14); x.stroke();
      x.beginPath(); x.moveTo(245, 14); x.lineTo(292, 30); x.lineTo(245, 46); x.closePath(); x.fill();
    },
    soru: function (x) {
      x.textAlign = "center"; x.textBaseline = "middle";
      x.font = '800 290px "Manrope Variable", Arial, sans-serif';
      x.fillText("?", 150, 165);
    },
    mesaj: function (x) {
      x.lineWidth = 15; x.lineJoin = "round";
      x.beginPath(); x.roundRect(28, 50, 244, 160, 44); x.stroke();
      x.beginPath(); x.moveTo(82, 208); x.lineTo(66, 266); x.lineTo(132, 208); x.stroke();
      [95, 150, 205].forEach(function (cx) { x.beginPath(); x.arc(cx, 130, 15, 0, 6.283); x.fill(); });
    }
  };
  function ikonuNoktala(ad) {
    var c = document.createElement("canvas"), s = 300; c.width = c.height = s;
    var x = c.getContext("2d");
    x.fillStyle = x.strokeStyle = "#000"; x.lineCap = "round";
    if (!x.roundRect) x.roundRect = function (a, b, w, h) { this.rect(a, b, w, h); };
    IKONLAR[ad](x);
    var d = x.getImageData(0, 0, s, s).data, p = [];
    for (var yy = 0; yy < s; yy += 3) for (var xx = 0; xx < s; xx += 3) if (d[(yy * s + xx) * 4 + 3] > 128) p.push([(xx - s / 2) / s, (yy - s / 2) / s]);
    for (var i = p.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
    return p.length ? p : [[0, 0]];
  }
  function ikonlariHazirla() { for (var ad in IKONLAR) ikonNokta[ad] = ikonuNoktala(ad); }

  // ---------- Yazılar da animasyonun parçası: harfler dağınık yerlerden uçup yerine oturur, giderken yine dağılır ----------
  function harflereBol(el) {
    if (!el || el._harfler) return el && el._harfler;
    var metin = el.textContent; el.setAttribute("aria-label", metin);
    var gradyan = el.classList.contains("sy-buyuk");
    el.textContent = "";
    var harfler = [], sira = 0, toplam = metin.replace(/\s/g, "").length;
    metin.split(/(\s+)/).forEach(function (parca) {
      if (!parca) return;
      if (/^\s+$/.test(parca)) { el.appendChild(document.createTextNode(" ")); return; }
      var k = document.createElement("span"); k.className = "sn-kelime"; k.setAttribute("aria-hidden", "true");
      // telefonda harf yerine kelime kelime (çok daha az öğe = daha akıcı)
      var birimler = dar ? [parca] : parca.split("");
      birimler.forEach(function (bir) {
        var h = document.createElement("span"); h.className = "sn-harf" + (gradyan ? " sn-harf-gradyan" : ""); h.textContent = bir;
        k.appendChild(h);
        harfler.push({ el: h, sira: sira / Math.max(1, toplam - 1), dx: gauss(), dy: gauss(), don: gauss() * (dar ? 0.5 : 1), r: Math.random() });
        sira += bir.length;
      });
      el.appendChild(k);
    });
    el._harfler = harfler; el._son = -1;
    return harfler;
  }
  // g: 0 = harfler dağınık ve görünmez, 1 = yazı yerinde. yon: dağılma yönü (girişte aşağıdan, çıkışta yukarı)
  function harfOynat(el, g, yon) {
    var hs = harflereBol(el); if (!hs) return;
    g = Math.round(g * 200) / 200;
    if (el._son === g) return; el._son = g;
    var uz = dar ? 70 : 140;
    hs.forEach(function (h) {
      // soldan sağa sırayla, biraz da rastgele: her harf kendi zamanında yerine oturur
      var gi = sinirla(g * 1.7 - (h.sira * 0.55 + h.r * 0.15), 0, 1);
      gi = yumusak(gi);
      if (gi >= 1) { h.el.style.transform = ""; h.el.style.opacity = ""; return; }
      var b = 1 - gi;
      h.el.style.transform = "translate3d(" + (h.dx * uz * b).toFixed(1) + "px," + ((h.dy * 0.6 + (yon || 1) * 0.8) * uz * b).toFixed(1) + "px,0) rotate(" + (h.don * 70 * b).toFixed(1) + "deg) scale(" + (1 - 0.55 * b).toFixed(3) + ")";
      h.el.style.opacity = gi.toFixed(3);
    });
  }

  // ---------- Kurulum ----------
  function kur() {
    W = window.innerWidth; H = window.innerHeight; dar = W < 700;
    // telefonda tuval düşük çözünürlükte: yumuşak noktalarda göz farkı görmez, işlemci çok daha az iş yapar
    dpr = Math.min(window.devicePixelRatio || 1, dar ? 1.5 : 2);
    tuval.width = Math.round(W * dpr); tuval.height = Math.round(H * dpr);
    tuval.style.width = W + "px"; tuval.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var hedefN = dar ? (zayif ? 300 : 420) : 1300;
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
  // geçiş sahnelerinde görselin merkezi ve boyu
  function ikonYeri() {
    var boy = Math.min(W, H) * (dar ? 0.52 : 0.42);
    return { cx: dar ? W * 0.6 : W / 2 + boy * 0.18, cy: H * 0.44, boy: boy };
  }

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
        halka(p, t, dar ? W / 2 : W * 0.74, H * (dar ? 0.7 : 0.55), Math.min(W, H) * (dar ? 0.38 : 0.3), 1.1, c);
        c.a *= 0.55;
        return;
      case "akis": // bölümler arasında: ekranı yatay geçen, dalgalanan soluk bir nehir
        var hiz = azHareket ? 0 : t * (18 + p.hz * 50);
        var xx = ((p.u * (W + 200) + hiz) % (W + 200)) - 100;
        c.x = xx;
        c.y = H * (0.5 + 0.08 * Math.sin(p.ph)) + Math.sin(xx / W * 6.283 * 1.2 + (azHareket ? 0 : t * 0.5)) * H * 0.16 + p.g1 * H * 0.06;
        c.a = 0.38;
        return;
      default: // geçiş görselleri
        var nk = ikonNokta[sekil];
        if (!nk) { c.x = p.u * W; c.y = p.v * H; c.a = 0.2; return; }
        var q = nk[p.sira % nk.length], y = ikonYeri();
        c.x = y.cx + q[0] * y.boy + p.g1 * 1.2 + (azHareket ? 0 : Math.sin(t * 1.3 + p.ph) * 1.4);
        c.y = y.cy + q[1] * y.boy + p.g2 * 1.2 + (azHareket ? 0 : Math.cos(t * 1.1 + p.ph) * 1.4);
        c.a = 0.95;
    }
  }

  // ---------- Çöp adam öğrenci ----------
  // Eklem konumları ayak tabanına göre, boy = 1 birim, y yukarı doğru eksi, yüzü sağa dönük.
  var POZ = {
    cokkun: { bas: [0.2, -0.38], boyun: [0.09, -0.45], sirt: [-0.03, -0.27], kalca: [-0.07, -0.06],
      sDirsek: [0.17, -0.22], sEl: [0.29, -0.2], gDirsek: [0.14, -0.2], gEl: [0.27, -0.17],
      sDiz: [0.22, -0.32], sAyak: [0.32, 0], gDiz: [0.19, -0.3], gAyak: [0.29, 0] },
    oturDusun: { bas: [0.05, -0.66], boyun: [0, -0.54], sirt: [-0.05, -0.3], kalca: [-0.06, -0.06],
      sDirsek: [0.17, -0.34], sEl: [0.11, -0.58], gDirsek: [0.1, -0.24], gEl: [0.23, -0.23],
      sDiz: [0.19, -0.31], sAyak: [0.31, 0], gDiz: [0.16, -0.28], gAyak: [0.28, 0] },
    yuru: { bas: [0.07, -0.88], boyun: [0.04, -0.76], sirt: [0.02, -0.59], kalca: [0, -0.42],
      sDirsek: [0.12, -0.6], sEl: [0.2, -0.48], gDirsek: [-0.08, -0.6], gEl: [-0.12, -0.46],
      sDiz: [0.1, -0.22], sAyak: [0.16, 0], gDiz: [-0.05, -0.2], gAyak: [-0.14, 0] },
    zafer: { bas: [0, -0.9], boyun: [0, -0.76], sirt: [0, -0.59], kalca: [0, -0.42],
      sDirsek: [0.15, -0.9], sEl: [0.24, -1.05], gDirsek: [-0.15, -0.9], gEl: [-0.24, -1.05],
      sDiz: [0.04, -0.21], sAyak: [0.09, 0], gDiz: [-0.04, -0.21], gAyak: [-0.09, 0] },
    dusun: { bas: [0.03, -0.9], boyun: [0, -0.76], sirt: [0, -0.59], kalca: [0, -0.42],
      sDirsek: [0.15, -0.6], sEl: [0.08, -0.82], gDirsek: [-0.05, -0.56], gEl: [0.12, -0.58],
      sDiz: [0.03, -0.21], sAyak: [0.07, 0], gDiz: [-0.03, -0.21], gAyak: [-0.07, 0] },
    yaz: { bas: [0.06, -0.87], boyun: [0.02, -0.76], sirt: [0.01, -0.59], kalca: [0, -0.42],
      sDirsek: [0.1, -0.55], sEl: [0.22, -0.62], gDirsek: [0.08, -0.5], gEl: [0.2, -0.52],
      sDiz: [0.03, -0.21], sAyak: [0.07, 0], gDiz: [-0.03, -0.21], gAyak: [-0.07, 0] },
    selam: { bas: [0.01, -0.9], boyun: [0, -0.76], sirt: [0, -0.59], kalca: [0, -0.42],
      sDirsek: [0.07, -0.58], sEl: [0.1, -0.42], gDirsek: [0.16, -0.84], gEl: [0.2, -1.04],
      sDiz: [0.03, -0.21], sAyak: [0.07, 0], gDiz: [-0.03, -0.21], gAyak: [-0.07, 0] }
  };
  var EKLEM = ["bas", "boyun", "sirt", "kalca", "sDirsek", "sEl", "gDirsek", "gEl", "sDiz", "sAyak", "gDiz", "gAyak"];
  var GIRIS_POZ = ["cokkun", "oturDusun", "yuru", "zafer"];
  function girisYeri(k) {
    var a = grafikAlani();
    if (k === 0) return [a.sol + a.gen * 0.06, H * (dar ? 0.84 : 0.88)];
    if (k === 1) return [a.sol + a.gen * 0.06, a.ust + a.yuk * (1 - veri(DUZ, 0.06))];
    if (k === 2) return [a.sol + a.gen * 0.6, a.ust + a.yuk * (1 - veri(YUKSELEN, 0.6))];
    return [W / 2, H * (dar ? 0.93 : 0.95)];
  }
  function bantYeri() { var y = ikonYeri(); return [y.cx - y.boy * (dar ? 0.82 : 0.78), y.cy + y.boy * 0.5]; }

  var bloklar = [].slice.call(document.querySelectorAll(".ana main > .blok > .kap, #veliler > .bant"));
  // ---------- Duraklar (sayfa düzeni değişmedikçe bir kez hesaplanır) ----------
  var onbellek = null;
  function duraklar() { if (!onbellek) onbellek = durakHesapla(); return onbellek; }
  function durakHesapla() {
    var sy = window.scrollY, d = [];
    var r = giris.getBoundingClientRect(), bas = sy + r.top, yol = Math.max(1, r.height - H);
    for (var k = 0; k < 4; k++) d.push({ y: bas + yol * k / 3, sekil: ["dagin", "duz", "yuksel", "halka"][k], giris: true, poz: GIRIS_POZ[k], yer: k });
    var kh = document.querySelector(".kh");
    if (kh) { var e = kh.getBoundingClientRect(); d.push({ y: Math.max(sy + e.top + Math.min(e.height, H) / 2 - H / 2, d[3].y + H * 0.35), sekil: "halka2" }); }
    var bantKutu = [];
    bantlar.forEach(function (b) {
      if (!b.offsetParent) return;
      var e = b.getBoundingClientRect(), ust = sy + e.top, sabit = Math.max(1, e.height - H);
      bantKutu.push({ ust: ust, boy: e.height, koyu: b.dataset.ton === "koyu" });
      var A = Math.max(ust, d[d.length - 1].y + H * 0.3);
      // sahne ekrana sabitlendiği anda oluşmaya başlar; sabit kalma süresinin %55'inde tamamlanır, kalanında durur
      d.push({ y: A, sekil: "akis" });
      var tam = Math.max(ust + sabit * 0.55, A + 1);
      // sahne serbest kalana kadar görsel yerinde durur, sonra yazıyla birlikte yarım ekranda dağılır
      var bitis = Math.max(ust + sabit, tam + 1);
      d.push({ y: tam, sekil: b.dataset.sekil, poz: b.dataset.poz, bant: b, A: A, C: bitis, Cs: bitis + H * 0.5 });
      d.push({ y: bitis, sekil: b.dataset.sekil, poz: b.dataset.poz });
      d.push({ y: bitis + H * 0.5, sekil: "akis" });
    });
    var blokUst = bloklar.map(function (el) { return sy + el.parentElement.getBoundingClientRect().top; });
    return { liste: d, girisSonu: bas + yol, yol: yol, bas: bas, bantKutu: bantKutu, blokUst: blokUst };
  }
  function onbellegiSil() { onbellek = null; }
  if (window.ResizeObserver) new ResizeObserver(onbellegiSil).observe(document.body);
  window.addEventListener("load", onbellegiSil);

  // Geçiş sahnelerinin zemini: üst ve alt kenarı yumuşakça eriyen mavi (açık) ya da lacivert (koyu) bir alan
  var koyuAralik = [];
  function rgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
  function bantZeminleri(sy, D) {
    koyuAralik.length = 0;
    D.bantKutu.forEach(function (b) {
      var ust = b.ust - sy, alt = ust + b.boy;
      if (alt < 0 || ust > H) return;
      var F = Math.min(H * 0.35, b.boy * 0.25), o = F / b.boy;
      var c1 = b.koyu ? BANT.koyu1 : BANT.acik1, c2 = b.koyu ? BANT.koyu2 : BANT.acik2;
      var g = ctx.createLinearGradient(0, ust, 0, alt);
      g.addColorStop(0, rgba(c1, 0)); g.addColorStop(o, rgba(c1, 1));
      g.addColorStop(0.5, rgba(c2, 1));
      g.addColorStop(1 - o, rgba(c1, 1)); g.addColorStop(1, rgba(c1, 0));
      ctx.fillStyle = g;
      var y0 = Math.max(ust, 0), y1 = Math.min(alt, H);
      ctx.fillRect(0, y0, W, y1 - y0);
      if (b.koyu) koyuAralik.push([ust + F * 0.5, alt - F * 0.5]);
    });
  }
  function koyuMu(y) { for (var i = 0; i < koyuAralik.length; i++) if (y >= koyuAralik[i][0] && y <= koyuAralik[i][1]) return true; return false; }

  // ---------- Çizim ----------
  var A = {}, B = {};
  var sonKar = -1, sonGirisS = -1, sonBant = [], sonUstKoyu = null;
  function ciz(t, anlik) {
    var sy = window.scrollY, D = duraklar(), L = D.liste;
    var k = 0;
    while (k < L.length - 2 && sy >= L[k + 1].y) k++;
    var ham = sinirla((sy - L[k].y) / (L[k + 1].y - L[k].y), 0, 1);
    var bekle = L[k + 1].giris ? 0.22 : 0; // açılışta sahne arası duraklama, geçiş sahnelerinde yok
    var f = sinirla((ham - bekle) / (1 - 2 * bekle), 0, 1);
    var s1 = L[k].sekil, s2 = L[k + 1].sekil;

    // karanlık zemin: girişte tam, sonrasında kaybolur
    var kar = 1 - sinirla((sy - D.girisSonu) / (H * 0.7), 0, 1);
    if (Math.abs(kar - sonKar) > 0.002) {
      karanlik.style.opacity = kar.toFixed(3);
      karanlik.style.visibility = kar < 0.002 ? "hidden" : "visible";
      sonKar = kar;
    }

    ctx.clearRect(0, 0, W, H);
    bantZeminleri(sy, D);
    var ustKoyu = kar > 0.5 || koyuMu(36);
    if (ustKoyu !== sonUstKoyu) { document.body.classList.toggle("sinemada", ustKoyu); sonUstKoyu = ustKoyu; }
    if (!azHareket && !dar) { fx += (fareX - fx) * 0.05; fy += (fareY - fy) * 0.05; }
    var px = (fx - 0.5) * 24, py = (fy - 0.5) * 16;
    var parlak = kar;
    var koyuAlfa = dar ? 0.75 : 0.8, koyuBoy = dar ? 6.5 : 4.4;

    for (var i = 0; i < N; i++) {
      var p = parca[i];
      hedef(s1, p, t, A); hedef(s2, p, t, B);
      var m = yumusak(sinirla((f - p.gecik * 0.35) / 0.65, 0, 1));
      var tx = A.x + (B.x - A.x) * m + px * (0.4 + p.boy * 0.3);
      var ty = A.y + (B.y - A.y) * m + py * (0.4 + p.boy * 0.3);
      var al = A.a + (B.a - A.a) * m, ol = A.olcek + (B.olcek - A.olcek) * m;
      if (anlik) { p.x = tx; p.y = ty; } else { p.x += (tx - p.x) * 0.16; p.y += (ty - p.y) * 0.16; }
      var pp = koyuAralik.length && koyuMu(p.y) ? 1 : parlak;
      if (pp > 0.02) {
        var b = p.boy * 6 * ol;
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = al * pp;
        ctx.drawImage(PARILTI[p.renk], p.x - b / 2, p.y - b / 2, b, b);
      }
      if (1 - pp > 0.02) {
        var b2 = p.boy * koyuBoy * ol;
        ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = al * (1 - pp) * koyuAlfa;
        ctx.drawImage(KOYU[p.renk], p.x - b2 / 2, p.y - b2 / 2, b2, b2);
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";

    cizOgrenci(L[k], L[k + 1], f, t, kar);

    var gs = sinirla((sy - D.bas) / D.yol, 0, 1);
    if (gs !== sonGirisS) { girisYazilari(gs * 3); sonGirisS = gs; }
    bantYazilari(sy, L);
    bloklariOynat();
  }

  function ogrenciNoktasi(d) { return d.giris ? girisYeri(d.yer) : bantYeri(); }
  function cizOgrenci(d1, d2, f, t, kar) {
    var v1 = !!d1.poz, v2 = !!d2.poz;
    if (!v1 && !v2) return;
    var gor, P, Q, y1, y2, g = yumusak(f);
    if (v1 && v2) {
      P = POZ[d1.poz]; Q = POZ[d2.poz]; y1 = ogrenciNoktasi(d1); y2 = ogrenciNoktasi(d2);
      // açılışta sürekli görünür; bölümler arasında yolun ortasında kaybolup yeni sahnede belirir
      gor = (d1.giris && d2.giris) || d1.poz === d2.poz ? 1 : Math.abs(1 - 2 * f);
      if (!(d1.giris && d2.giris) && d1.poz !== d2.poz) { g = f < 0.5 ? 0 : 1; }
    } else {
      var d = v1 ? d1 : d2; P = Q = POZ[d.poz]; y1 = y2 = ogrenciNoktasi(d);
      gor = yumusak(v1 ? 1 - f : f);
    }
    if (gor < 0.02) return;
    var ox = y1[0] + (y2[0] - y1[0]) * g, oy = y1[1] + (y2[1] - y1[1]) * g;
    var boy = Math.min(H * (dar ? 0.13 : 0.15), 120);
    var hareket = azHareket ? 0 : 1;
    // yürürken adım salınımı, selam verirken el sallama
    var agirlik = function (ad) { return (d1.poz === ad ? 1 - g : 0) + (d2.poz === ad ? g : 0); };
    var yuru = hareket * agirlik("yuru") * Math.sin(t * 6);
    var salla = hareket * agirlik("selam") * Math.sin(t * 7);
    var nefes = hareket * Math.sin(t * 2) * 0.008;
    var J = {};
    EKLEM.forEach(function (e) {
      var x = P[e][0] + (Q[e][0] - P[e][0]) * g, y = P[e][1] + (Q[e][1] - P[e][1]) * g;
      if (e === "sAyak" || e === "sDiz") x += yuru * (e === "sAyak" ? 0.08 : 0.04);
      if (e === "gAyak" || e === "gDiz") x -= yuru * (e === "gAyak" ? 0.08 : 0.04);
      if (e === "sEl") x -= yuru * 0.05;
      if (e === "gEl") x += yuru * 0.05 + salla * 0.09;
      if (e === "gDirsek") x += salla * 0.03;
      if (e === "bas" || e === "boyun") y += Math.abs(yuru) * 0.015 + nefes;
      J[e] = [ox + x * boy, oy + y * boy];
    });
    var kalin = Math.max(4.5, boy * 0.06);
    function iskelet() {
      ctx.beginPath(); ctx.moveTo(J.kalca[0], J.kalca[1]);
      ctx.quadraticCurveTo(2 * J.sirt[0] - (J.kalca[0] + J.boyun[0]) / 2, 2 * J.sirt[1] - (J.kalca[1] + J.boyun[1]) / 2, J.boyun[0], J.boyun[1]);
      [["boyun", "sDirsek", "sEl"], ["boyun", "gDirsek", "gEl"], ["kalca", "sDiz", "sAyak"], ["kalca", "gDiz", "gAyak"]].forEach(function (z) {
        ctx.moveTo(J[z[0]][0], J[z[0]][1]); ctx.lineTo(J[z[1]][0], J[z[1]][1]); ctx.lineTo(J[z[2]][0], J[z[2]][1]);
      });
      ctx.moveTo(J.bas[0] + boy * 0.11, J.bas[1]); ctx.arc(J.bas[0], J.bas[1], boy * 0.11, 0, 6.283);
      ctx.stroke();
    }
    ctx.save();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    var karanlikta = kar > 0.5 || koyuMu(oy - boy * 0.5);
    // dış parıltı: geniş, saydam mavi çizgi
    ctx.globalAlpha = gor * (karanlikta ? 0.28 : 0.16); ctx.strokeStyle = karanlikta ? "#7fa6ff" : VURGU; ctx.lineWidth = kalin * 3; iskelet();
    // asıl çizgi: karanlıkta beyaz, açık zeminde lacivert
    ctx.globalAlpha = gor; ctx.strokeStyle = karanlikta ? "#ffffff" : ANA; ctx.lineWidth = kalin; iskelet();
    // ayağının altında kısa, soluk bir zemin çizgisi
    ctx.globalAlpha = gor * 0.35; ctx.lineWidth = Math.max(2, kalin * 0.45);
    ctx.beginPath(); ctx.moveTo(ox - boy * 0.3, oy + kalin * 0.6); ctx.lineTo(ox + boy * 0.45, oy + kalin * 0.6); ctx.stroke();
    ctx.restore();
  }

  function girisYazilari(s) {
    yazilar.forEach(function (el, i) {
      var fark = s - i;
      // sahnenin ortasında geniş bir aralıkta yazı tamamen yerinde kalır
      var uzak = i === 3 ? Math.max(0, -fark) : (i === 0 ? Math.max(0, fark) : Math.abs(fark));
      var g = sinirla(1 - (uzak - 0.15) * 2.6, 0, 1);
      el.style.opacity = g > 0.001 ? "1" : "0";
      el.style.filter = "none";
      el.style.transform = el.classList.contains("son") ? "translateY(-50%)" : "none";
      harfOynat(el.querySelector(".sy-buyuk"), g, fark > 0 ? -1 : 1);
      var yan = sinirla(g * 1.4 - 0.4, 0, 1);
      [].forEach.call(el.querySelectorAll(".sy-etiket, .sy-alt, .dugmeler"), function (x) {
        x.style.opacity = yan.toFixed(3); x.style.transform = "translateY(" + ((1 - yan) * 16).toFixed(1) + "px)";
      });
      el.classList.toggle("gorunur", g > 0.6);
      el.setAttribute("aria-hidden", g > 0.6 ? "false" : "true");
    });
    var aktif = Math.round(s);
    adimlar.forEach(function (d, i) { d.classList.toggle("aktif", i === aktif); });
    if (ipucu) ipucu.style.opacity = s > 0.09 ? 0 : 1;
    giris.style.setProperty("--zemin-op", (0.25 + 0.5 * sinirla(1 - Math.abs(s - 1.5) / 1.5, 0, 1)).toFixed(2));
  }

  // geçiş sahnelerinin yazısı: görselle AYNI ilerlemeyle belirir (sahne sabitken tam görünür, sonra sahneyle birlikte kayar)
  function bantYazilari(sy, L) {
    L.forEach(function (d) {
      if (!d.bant) return;
      var gel = yumusak(sinirla((sy - d.A) / (d.y - d.A), 0, 1));
      var git = yumusak(sinirla((sy - d.C) / (d.Cs - d.C), 0, 1));
      harfOynat(d.bant.querySelector("p"), gel * (1 - git), git > 0 ? -1 : 1);
    });
  }

  // Bölüm içerikleri de kaydırmaya bağlı: ekrana girerken hafif eğik ve küçük başlar, yerine oturur
  var sonBlok = [];
  function bloklariOynat() {
    if (azHareket) return;
    var D = duraklar(), sy = window.scrollY;
    bloklar.forEach(function (el, i) {
      var g = sinirla((H - (D.blokUst[i] - sy)) / (H * 0.55), 0, 1);
      g = Math.round(yumusak(g) * 200) / 200;
      if (sonBlok[i] === g) return;
      sonBlok[i] = g;
      el.style.transform = g >= 1 ? "" : (dar
        ? "translate3d(0," + ((1 - g) * 50).toFixed(1) + "px,0) scale(" + (0.95 + 0.05 * g).toFixed(3) + ")"
        : "perspective(1400px) translate3d(0," + ((1 - g) * 70).toFixed(1) + "px,0) rotateX(" + ((1 - g) * 9).toFixed(2) + "deg) scale(" + (0.93 + 0.07 * g).toFixed(3) + ")");
      el.style.opacity = g >= 1 ? "" : (0.25 + 0.75 * g).toFixed(3);
      harfOynat(el.querySelector("h2"), sinirla(g * 1.25, 0, 1), 1);
    });
  }

  // ---------- Başlat ----------
  koyuHazirla(); ikonlariHazirla(); kur();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(ikonlariHazirla);
  if (window.matchMedia) {
    var koyuTema = matchMedia("(prefers-color-scheme: dark)");
    if (koyuTema.addEventListener) koyuTema.addEventListener("change", koyuHazirla);
  }
  var sonGenislik = W;
  window.addEventListener("resize", function () {
    onbellegiSil();
    // telefonda adres çubuğu açılıp kapanınca (yalnızca yükseklik biraz değişir) yeniden kurma
    if (window.innerWidth !== sonGenislik || Math.abs(window.innerHeight - H) > 120) { sonGenislik = window.innerWidth; kur(); }
  });
  if (!azHareket) window.addEventListener("pointermove", function (e) { fareX = e.clientX / W; fareY = e.clientY / H; }, { passive: true });

  var bas = performance.now();
  ciz(0, true);
  function dongu(simdi) {
    if (!document.hidden) ciz(azHareket ? 0 : (simdi - bas) / 1000, azHareket);
    requestAnimationFrame(dongu);
  }
  requestAnimationFrame(dongu);
})();
