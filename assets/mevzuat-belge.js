/* Mevzuat belge sayfası: metin içinde arama (vurgulama, önceki/sonraki) ve maddeye git. */
(function () {
  "use strict";
  var metin = document.getElementById("metin");
  if (!metin) return;
  var kutu = document.getElementById("mz-ic-ara");
  var sonuc = document.getElementById("mz-ic-sonuc");
  var isaretler = [], aktif = -1, zaman = null;

  function kucuk(s) { return s.toLocaleLowerCase("tr-TR"); }

  function temizle() {
    for (var i = 0; i < isaretler.length; i++) {
      var m = isaretler[i], p = m.parentNode;
      if (!p) continue;
      p.replaceChild(document.createTextNode(m.textContent), m);
      p.normalize();
    }
    isaretler = []; aktif = -1;
  }

  function ara(q) {
    temizle();
    q = (q || "").trim();
    if (q.length < 2) { sonuc.textContent = ""; return; }
    var ql = kucuk(q);
    var w = document.createTreeWalker(metin, NodeFilter.SHOW_TEXT, null);
    var dugumler = [], n;
    while ((n = w.nextNode())) dugumler.push(n);
    for (var i = 0; i < dugumler.length; i++) {
      var d = dugumler[i], t = d.nodeValue, tl = kucuk(t);
      if (tl.length !== t.length) tl = t.toLowerCase();
      var idx = tl.indexOf(ql);
      if (idx < 0) continue;
      var frag = document.createDocumentFragment(), son = 0;
      while (idx >= 0) {
        if (idx > son) frag.appendChild(document.createTextNode(t.slice(son, idx)));
        var mk = document.createElement("mark");
        mk.textContent = t.slice(idx, idx + q.length);
        frag.appendChild(mk); isaretler.push(mk);
        son = idx + q.length;
        idx = tl.indexOf(ql, son);
        if (isaretler.length > 3000) break;
      }
      if (son < t.length) frag.appendChild(document.createTextNode(t.slice(son)));
      d.parentNode.replaceChild(frag, d);
      if (isaretler.length > 3000) break;
    }
    if (!isaretler.length) { sonuc.textContent = "Bulunamadı"; return; }
    git(0);
  }

  function git(i) {
    if (!isaretler.length) return;
    if (aktif >= 0 && isaretler[aktif]) isaretler[aktif].className = "";
    aktif = (i + isaretler.length) % isaretler.length;
    var m = isaretler[aktif];
    m.className = "aktif";
    var tc = m.closest("details");
    if (tc) tc.open = true;
    m.scrollIntoView({ block: "center" });
    sonuc.textContent = (aktif + 1) + " / " + isaretler.length;
  }

  if (kutu) {
    kutu.addEventListener("input", function () {
      clearTimeout(zaman);
      zaman = setTimeout(function () { ara(kutu.value); }, 250);
    });
    kutu.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); git(aktif + (e.shiftKey ? -1 : 1)); }
    });
  }
  var o = document.getElementById("mz-onceki"), s = document.getElementById("mz-sonraki");
  if (o) o.addEventListener("click", function () { git(aktif - 1); });
  if (s) s.addEventListener("click", function () { git(aktif + 1); });

  var mno = document.getElementById("mz-madde"), mgit = document.getElementById("mz-git");
  function maddeyeGit() {
    var v = (mno.value || "").trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, "").replace("/", "-");
    if (!v) return;
    var on = "";
    if (/^ek/.test(v)) { on = "ek"; v = v.slice(2); }
    else if (/^geçici|^gecici|^g/.test(v)) { on = "gecici"; v = v.replace(/^geçici|^gecici|^g/, ""); }
    else if (/^mükerrer|^mukerrer|^mük/.test(v)) { on = "mukerrer"; v = v.replace(/^mükerrer|^mukerrer|^mük/, ""); }
    var el = document.getElementById("m" + on + v);
    if (el) { location.hash = "m" + on + v; el.scrollIntoView({ block: "start" }); }
    else { mno.setCustomValidity("Bu madde bulunamadı"); mno.reportValidity(); setTimeout(function () { mno.setCustomValidity(""); }, 1500); }
  }
  if (mgit) mgit.addEventListener("click", maddeyeGit);
  if (mno) mno.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); maddeyeGit(); } });

  // ?q=... ile gelindiyse metinde ara
  var q = new URLSearchParams(location.search).get("q");
  if (q && kutu) { kutu.value = q; ara(q); }
})();
