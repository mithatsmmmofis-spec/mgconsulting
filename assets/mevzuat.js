/* Mevzuat veritabanı arama sayfası. Veri: /mevzuat/veri/fihrist.json (+ tam metin parçaları metin-N.json). */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var kutu = $("mz-q"), turSec = $("mz-tur"), sirSec = $("mz-sira"), tamKutu = $("mz-tam"),
      cips = $("mz-cips"), liste = $("mz-liste"), ozet = $("mz-ozet"), daha = $("mz-daha");
  var FIH = null, belgeler = [], kat = "", gosterilen = 0, SAYFA = 40, sonuc = [], metinler = null, yukleniyor = false, aramaNo = 0;

  function katla(s) {
    return (s || "").toLocaleLowerCase("tr-TR")
      .replace(/[çc]/g, "c").replace(/[ğg]/g, "g").replace(/[ıi̇i]/g, "i").replace(/[öo]/g, "o")
      .replace(/[şs]/g, "s").replace(/[üu]/g, "u").replace(/[âa]/g, "a").replace(/[îi]/g, "i").replace(/[ûu]/g, "u")
      .replace(/\s+/g, " ");
  }
  function esc(s) { return String(s || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function tarihSayi(s) { var m = /(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(s || ""); return m ? +(m[3] + ("0" + m[2]).slice(-2) + ("0" + m[1]).slice(-2)) : 0; }
  function trTarih(iso) { if (!iso) return ""; var p = iso.split("-"); return +p[2] + "." + +p[1] + "." + p[0]; }

  function yukle() {
    fetch("veri/fihrist.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (j) {
      FIH = j; belgeler = j.belgeler;
      belgeler.forEach(function (b) { b._k = katla(b.a + " " + b.n + " " + b.t); b._rg = tarihSayi(b.rg); });
      var guncel = $("mz-guncel");
      if (guncel && j.guncelleme) guncel.textContent = trTarih(j.guncelleme.slice(0, 10)) + " " + j.guncelleme.slice(11, 16);
      $("mz-sayi").textContent = belgeler.length.toLocaleString("tr-TR");
      kategoriler(); sonDegisenler(); durumdanOku(); calistir();
    }).catch(function () { ozet.textContent = "Veri yüklenemedi. Sayfayı yenileyin."; });
    fetch("veri/rg.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(rgYaz).catch(function () {});
  }

  function kategoriler() {
    var say = {};
    belgeler.forEach(function (b) { say[b.k] = (say[b.k] || 0) + 1; });
    var adlar = Object.keys(say).sort(function (a, b) { return say[b] - say[a]; });
    var h = '<button type="button" data-k="" aria-pressed="true">Tümü</button>';
    adlar.forEach(function (a) { h += '<button type="button" data-k="' + esc(a) + '" aria-pressed="false">' + esc(a) + " (" + say[a] + ")</button>"; });
    cips.innerHTML = h;
    cips.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      kat = b.getAttribute("data-k");
      [].forEach.call(cips.children, function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      calistir();
    });
    var turler = {};
    belgeler.forEach(function (b) { turler[b.t] = 1; });
    Object.keys(turler).sort().forEach(function (t) { var o = document.createElement("option"); o.value = t; o.textContent = t; turSec.appendChild(o); });
  }

  function sonDegisenler() {
    var el = $("mz-son"); if (!el) return;
    var s = belgeler.filter(function (b) { return b.d; }).slice().sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : b._rg - a._rg; }).slice(0, 12);
    el.innerHTML = s.map(function (b) { return '<a href="b/' + b.i + '.html"><time>' + trTarih(b.d) + (b.d === b.e ? " · eklendi" : " · güncellendi") + "</time>" + esc(b.a) + "</a>"; }).join("");
  }

  function rgYaz(j) {
    var el = $("mz-rg"); if (!el || !j || !j.kalemler || !j.kalemler.length) { if ($("mz-rg-kutu")) $("mz-rg-kutu").hidden = !j || !j.kalemler || !j.kalemler.length; return; }
    el.innerHTML = j.kalemler.slice(0, 15).map(function (k) {
      return '<a href="' + esc(k.u) + '" rel="nofollow noopener" target="_blank"><time>' + trTarih(k.t) + (k.s ? " · " + esc(k.s) : "") + "</time>" + esc(k.a) + "</a>";
    }).join("");
  }

  function durumdanOku() {
    var p = new URLSearchParams(location.search);
    if (p.get("q")) kutu.value = p.get("q");
    if (p.get("tam") === "1") tamKutu.checked = true;
  }
  function durumYaz() {
    var p = new URLSearchParams();
    if (kutu.value.trim()) p.set("q", kutu.value.trim());
    if (tamKutu.checked) p.set("tam", "1");
    history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
  }

  function calistir() {
    if (!FIH) return;
    durumYaz();
    var q = katla(kutu.value.trim()), kelimeler = q ? q.split(" ").filter(Boolean) : [];
    var tur = turSec.value;
    var aday = belgeler.filter(function (b) { return (!kat || b.k === kat) && (!tur || b.t === tur); });
    var no = ++aramaNo;
    if (!kelimeler.length) {
      sonuc = aday.map(function (b) { return { b: b, p: 0 }; });
      sirala(); goster(true); return;
    }
    sonuc = [];
    aday.forEach(function (b) {
      var puan = 0, hepsi = true;
      kelimeler.forEach(function (k) { if (b._k.indexOf(k) >= 0) puan += 10; else hepsi = false; });
      if (hepsi) {
        if (b.ck) puan += 15;
        var ka = katla(b.a), yer = ka.indexOf(q);
        if (yer >= 0) puan += 20 + (yer === 0 ? 10 : 0);
        puan += Math.max(0, 12 - ka.length / 12);
        if (b.n === kutu.value.trim()) puan += 50;
        sonuc.push({ b: b, p: puan });
      }
    });
    sirala(); goster(true);
    if (tamKutu.checked) tamMetin(q, kelimeler, aday, no);
  }

  function sirala() {
    var s = sirSec.value;
    sonuc.sort(function (x, y) {
      if (s === "yeni") return y.b._rg - x.b._rg;
      if (s === "degisen") return (y.b.d || "") < (x.b.d || "") ? -1 : (y.b.d || "") > (x.b.d || "") ? 1 : 0;
      return (y.p - x.p) || ((y.b.ck ? 1 : 0) - (x.b.ck ? 1 : 0)) || (y.b._rg - x.b._rg);
    });
  }

  function kart(r) {
    var b = r.b, alt = [];
    if (b.rg) alt.push("RG " + b.rg + (b.rs ? " / " + b.rs : ""));
    if (b.d && b.d !== b.e) alt.push('<span class="yeni">güncellendi ' + trTarih(b.d) + "</span>");
    if (b.kalkti) alt.push("listeden kalktı");
    var q = kutu.value.trim();
    return '<a class="mz-kart" href="b/' + b.i + ".html" + (r.pas && q ? "?q=" + encodeURIComponent(q) : "") + '"><span class="ust">' + esc(b.t) + " · " + esc(b.k) + (b.t === "Kanun" ? " · " + esc(b.n) : "") +
      "</span><h2>" + esc(b.a) + '</h2><p class="alt">' + alt.join(" · ") + "</p>" + (r.pas ? '<p class="pas">' + r.pas + "</p>" : "") + "</a>";
  }

  function goster(bastan) {
    if (bastan) { gosterilen = 0; liste.innerHTML = ""; }
    var parca = sonuc.slice(gosterilen, gosterilen + SAYFA);
    liste.insertAdjacentHTML("beforeend", parca.map(kart).join(""));
    gosterilen += parca.length;
    ozet.textContent = sonuc.length ? sonuc.length.toLocaleString("tr-TR") + " belge" + (yukleniyor ? " · tam metinde aranıyor…" : "") : (yukleniyor ? "Tam metinde aranıyor…" : "Sonuç yok. Kelimeyi kısaltmayı ya da \"Tam metinde de ara\"yı deneyin.");
    daha.hidden = gosterilen >= sonuc.length;
  }

  function parcalariYukle() {
    if (metinler) return Promise.resolve(metinler);
    var n = FIH.parca || 0, isler = [];
    for (var i = 0; i < n; i++) isler.push(fetch("veri/metin-" + i + ".json").then(function (r) { return r.json(); }));
    return Promise.all(isler).then(function (pp) {
      metinler = {};
      pp.forEach(function (p) { p.forEach(function (x) { metinler[x[0]] = x[1]; }); });
      return metinler;
    });
  }

  function tamMetin(q, kelimeler, aday, no) {
    yukleniyor = true; goster(true);
    parcalariYukle().then(function (M) {
      if (no !== aramaNo) return;
      var varolan = {};
      sonuc.forEach(function (r) { varolan[r.b.i] = r; });
      aday.forEach(function (b) {
        var t = M[b.i]; if (!t) return;
        var tl = t.toLocaleLowerCase("tr-TR"), tk = katla(t);
        var hepsi = kelimeler.every(function (k) { return tk.indexOf(k) >= 0; });
        if (!hepsi) return;
        var ilk = tk.indexOf(q) >= 0 ? tk.indexOf(q) : tk.indexOf(kelimeler[0]);
        var bas = Math.max(0, ilk - 90), son = Math.min(t.length, ilk + 160);
        var pas = esc((bas ? "…" : "") + t.slice(bas, son).replace(/\s+/g, " ") + (son < t.length ? "…" : ""));
        var isaret = kutu.value.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        try { pas = pas.replace(new RegExp(isaret, "i"), function (m) { return "<mark>" + m + "</mark>"; }); } catch (e) {}
        var adet = 0, i = tk.indexOf(kelimeler[0]); while (i >= 0 && adet < 200) { adet++; i = tk.indexOf(kelimeler[0], i + 1); }
        if (varolan[b.i]) { varolan[b.i].pas = pas; varolan[b.i].p += 5; }
        else sonuc.push({ b: b, p: Math.min(9, adet / 10) + (b.ck ? 3 : 0), pas: pas });
        void tl;
      });
      yukleniyor = false; sirala(); goster(true);
    }).catch(function () { yukleniyor = false; ozet.textContent = "Tam metin verisi yüklenemedi."; });
  }

  var zaman = null;
  kutu.addEventListener("input", function () { clearTimeout(zaman); zaman = setTimeout(calistir, 220); });
  turSec.addEventListener("change", calistir);
  sirSec.addEventListener("change", function () { sirala(); goster(true); });
  tamKutu.addEventListener("change", calistir);
  daha.addEventListener("click", function () { goster(false); });
  $("mz-form").addEventListener("submit", function (e) { e.preventDefault(); calistir(); });
  yukle();
})();
