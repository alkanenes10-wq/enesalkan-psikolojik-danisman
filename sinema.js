/* Sinematik açılış: kaydırdıkça parçacıklar dağınıklıktan → yerinde sayan net grafiğine →
   yükselen grafiğe → dönen bir halkaya dönüşür. Kütüphane yok, tek <canvas>. */
(function () {
  var bolum = document.getElementById("sinema");
  if (!bolum) return;
  var tuval = bolum.querySelector("canvas");
  var ctx = tuval.getContext("2d");
  var yazilar = bolum.querySelectorAll(".sahne-yazi");
  var adimlar = bolum.querySelectorAll(".sinema-adim i");
  var ipucu = bolum.querySelector(".sinema-ipucu");
  var azHareket = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  var W = 0, H = 0, dpr = 1, N = 0, parca = [], ilerleme = 0, fareX = 0.5, fareY = 0.5, fx = 0.5, fy = 0.5;
  var SAHNE_SAYISI = 4;

  // Netler: önce yerinde sayıyor, sonra yükseliyor (grafikte 0 = alt, 1 = üst)
  var DUZ = [0.44, 0.49, 0.41, 0.47, 0.43, 0.5, 0.42, 0.48, 0.44, 0.41, 0.48, 0.45];
  var YUKSELEN = [0.44, 0.46, 0.45, 0.5, 0.53, 0.6, 0.63, 0.7, 0.75, 0.82, 0.88, 0.96];

  // Parıltılı nokta çizimleri (önceden hazırlanır, her karede kopyalanır)
  function sprite(renk) {
    var c = document.createElement("canvas"), s = 32; c.width = c.height = s;
    var g = c.getContext("2d"), r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, renk); r.addColorStop(0.22, renk); r.addColorStop(0.45, renk.replace("1)", "0.25)")); r.addColorStop(1, renk.replace("1)", "0)"));
    g.fillStyle = r; g.fillRect(0, 0, s, s); return c;
  }
  var SPRITE = [sprite("rgba(255,255,255,1)"), sprite("rgba(169,194,255,1)"), sprite("rgba(93,140,240,1)")];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; }
  function sinirla(v, a, b) { return v < a ? a : v > b ? b : v; }
  function yumusak(t) { return t * t * (3 - 2 * t); }
  function veri(dizi, u) { var x = u * (dizi.length - 1), i = Math.floor(x), f = x - i; if (i >= dizi.length - 1) return dizi[dizi.length - 1]; return dizi[i] + (dizi[i + 1] - dizi[i]) * yumusak(f); }

  function kur() {
    var r = tuval.getBoundingClientRect();
    W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    tuval.width = Math.round(W * dpr); tuval.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var hedefN = W < 700 ? 650 : 1300;
    if (parca.length !== hedefN) {
      parca = [];
      for (var i = 0; i < hedefN; i++) {
        var tur = Math.random(); // 0-0.72 çizgi, 0.72-0.84 veri noktası, 0.84-1 ızgara
        parca.push({
          tur: tur < 0.72 ? 0 : tur < 0.84 ? 1 : 2,
          u: Math.random(), v: Math.random(), g1: gauss(), g2: gauss(), ph: rnd(0, 6.283), hz: rnd(0.15, 0.5),
          gecik: Math.random(), boy: rnd(0.7, 2.3), renk: Math.random() < 0.3 ? 0 : Math.random() < 0.6 ? 1 : 2,
          nokta: Math.floor(Math.random() * 12), cizgi: Math.floor(Math.random() * 4),
          x: Math.random() * W, y: Math.random() * H
        });
      }
    }
    N = parca.length;
  }

  // Grafik alanı
  function alan() {
    var dar = W < 700;
    var sol = W * (dar ? 0.07 : 0.14), sag = W * (dar ? 0.93 : 0.86);
    var ust = H * (dar ? 0.62 : 0.54), alt = H * (dar ? 0.84 : 0.88);
    return { sol: sol, gen: sag - sol, ust: ust, yuk: alt - ust };
  }

  // Her sahne için bir parçacığın hedef konumu ve parlaklığı
  function hedef(sahne, p, t, a, cikti) {
    if (sahne === 0) { // dağınık
      cikti.x = p.u * W + Math.sin(t * p.hz + p.ph) * 40;
      cikti.y = p.v * H + Math.cos(t * p.hz * 0.8 + p.ph) * 40;
      cikti.a = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * p.hz * 3 + p.ph));
      return;
    }
    if (sahne === 1 || sahne === 2) { // grafik
      var dizi = sahne === 1 ? DUZ : YUKSELEN;
      if (p.tur === 0) {
        cikti.x = a.sol + p.u * a.gen;
        cikti.y = a.ust + a.yuk * (1 - veri(dizi, p.u)) + p.g1 * 3;
        cikti.a = 0.85;
      } else if (p.tur === 1) {
        var uu = p.nokta / 11, son = sahne === 2 && p.nokta === 11, r = son ? 14 : 5;
        cikti.x = a.sol + uu * a.gen + p.g1 * r;
        cikti.y = a.ust + a.yuk * (1 - dizi[p.nokta]) + p.g2 * r;
        cikti.a = son ? 1 : 0.95;
      } else {
        cikti.x = a.sol + p.u * a.gen;
        cikti.y = a.ust + a.yuk * (1 - (p.cizgi + 1) / 4) + p.g1 * 0.6;
        cikti.a = (Math.floor(p.u * 60) % 2) ? 0.05 : 0.22; // kesik çizgi
      }
      return;
    }
    // sahne 3: eğik, dönen halka
    var dar = W < 700;
    var R = dar ? W * 0.47 : Math.min(W * 0.36, H * 0.58);
    var aci = p.u * 6.283 + t * 0.18;
    var kalin = R * 0.06;
    var rr = R + p.g1 * kalin * (p.tur === 1 ? 2.4 : 1);
    var x3 = Math.cos(aci) * rr, y3 = Math.sin(aci) * rr, z3 = p.g2 * kalin;
    var egim = dar ? 0.5 : 1.0; // halkanın eğimi
    var y2 = y3 * Math.cos(egim) - z3 * Math.sin(egim);
    var z2 = y3 * Math.sin(egim) + z3 * Math.cos(egim);
    var olcek = 900 / (900 + z2);
    cikti.x = W / 2 + x3 * olcek;
    cikti.y = H * 0.5 + y2 * olcek;
    cikti.a = sinirla(0.25 + 0.75 * (1 - (z2 + R) / (2 * R)), 0.12, 1) * (p.tur === 2 ? 0.5 : 1) * (dar ? 0.55 : 1);
    cikti.olcek = olcek;
  }

  var A = {}, B = {};
  function ciz(t, anlik) {
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    var s = ilerleme * (SAHNE_SAYISI - 1);
    var k = Math.min(Math.floor(s), SAHNE_SAYISI - 2);
    var f = sinirla(s - k, 0, 1);
    f = sinirla((f - 0.22) / 0.56, 0, 1); // her sahnede kısa bir duraklama
    var a = alan();
    fx += (fareX - fx) * 0.05; fy += (fareY - fy) * 0.05;
    var px = (fx - 0.5) * 24, py = (fy - 0.5) * 16;

    for (var i = 0; i < N; i++) {
      var p = parca[i];
      A.olcek = B.olcek = 1;
      hedef(k, p, t, a, A); hedef(k + 1, p, t, a, B);
      var m = yumusak(sinirla((f - p.gecik * 0.35) / 0.65, 0, 1));
      var tx = A.x + (B.x - A.x) * m + px * (0.4 + p.boy * 0.3);
      var ty = A.y + (B.y - A.y) * m + py * (0.4 + p.boy * 0.3);
      var al = A.a + (B.a - A.a) * m;
      var ol = A.olcek + (B.olcek - A.olcek) * m;
      if (anlik) { p.x = tx; p.y = ty; } else { p.x += (tx - p.x) * 0.14; p.y += (ty - p.y) * 0.14; }
      var b = p.boy * 6 * ol;
      ctx.globalAlpha = al;
      ctx.drawImage(SPRITE[p.renk], p.x - b / 2, p.y - b / 2, b, b);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    yazilariGuncelle(s);
  }

  function yazilariGuncelle(s) {
    yazilar.forEach(function (el, i) {
      var fark = s - i;
      var g = i === SAHNE_SAYISI - 1 ? sinirla(1 - (-fark) * 2.4, 0, 1) : sinirla(1 - Math.abs(fark) * 2.4, 0, 1);
      if (i === 0 && s < 0.05) g = 1;
      el.style.opacity = g.toFixed(3);
      el.style.filter = "blur(" + ((1 - g) * 8).toFixed(1) + "px)";
      var kay = (fark > 0 ? -1 : 1) * (1 - g) * 30;
      el.style.transform = el.classList.contains("son") ? "translateY(calc(-50% + " + kay.toFixed(1) + "px))" : "translateY(" + kay.toFixed(1) + "px)";
      el.classList.toggle("gorunur", g > 0.6);
      el.setAttribute("aria-hidden", g > 0.6 ? "false" : "true");
    });
    var aktif = Math.round(s);
    adimlar.forEach(function (d, i) { d.classList.toggle("aktif", i === aktif); });
    if (ipucu) ipucu.style.opacity = ilerleme > 0.03 ? 0 : 1;
    // ızgara zemini grafiğin olduğu sahnelerde belirgin
    bolum.style.setProperty("--zemin-op", (0.25 + 0.5 * sinirla(1 - Math.abs(s - 1.5) / 1.5, 0, 1)).toFixed(2));
    bolum.style.setProperty("--gecis-op", sinirla((ilerleme - 0.9) / 0.1, 0, 1).toFixed(2));
  }

  function ilerlemeOlc() {
    var r = bolum.getBoundingClientRect();
    var yol = r.height - window.innerHeight;
    ilerleme = yol > 0 ? sinirla(-r.top / yol, 0, 1) : 1;
    document.body.classList.toggle("sinemada", r.bottom > 70);
    return r.bottom > 0 && r.top < window.innerHeight;
  }

  kur();

  if (azHareket) {
    ilerleme = 1;
    ciz(0, true);
    window.addEventListener("resize", function () { kur(); ciz(0, true); });
    window.addEventListener("scroll", ilerlemeOlc, { passive: true });
    ilerlemeOlc(); ilerleme = 1; ciz(0, true);
    return;
  }

  var gorunur = true, bas = performance.now();
  function dongu(simdi) {
    gorunur = ilerlemeOlc();
    if (gorunur) ciz((simdi - bas) / 1000, false);
    requestAnimationFrame(dongu);
  }
  window.addEventListener("resize", kur);
  window.addEventListener("pointermove", function (e) { fareX = e.clientX / window.innerWidth; fareY = e.clientY / window.innerHeight; }, { passive: true });
  ilerlemeOlc();
  ciz(0, true);
  requestAnimationFrame(dongu);
})();
