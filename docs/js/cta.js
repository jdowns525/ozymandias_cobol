/* CTA LOOP — live, zoomable map of CTA L trains.
   Opens on the Loop; zoom out to see the whole system.
   Live mode: positions come from the proxy in js/cta-config.js (a
   Cloudflare Worker that keeps the CTA API key secret; see /cta-proxy).
   Demo mode: with no proxy, or when it fails, simulated trains run every
   line so the page still shows how it works. Network data: js/cta-network.js */
(function () {
  "use strict";

  var NET = window.CTA_NET;
  var svg = document.getElementById("cta-svg");
  if (!svg || !NET) return;

  /* ---- Lines ------------------------------------------------------------ */
  var LINES = {
    red:  { name: "Red",    color: "#ee2c4a" },
    blue: { name: "Blue",   color: "#2ab0e8" },
    brn:  { name: "Brown",  color: "#a8703f" },
    g:    { name: "Green",  color: "#00b84a" },
    org:  { name: "Orange", color: "#ff6a2b" },
    pink: { name: "Pink",   color: "#ee8ab4" },
    p:    { name: "Purple", color: "#9468dc" },
    y:    { name: "Yellow", color: "#f2dc00" }
  };
  var ORDER = ["red", "blue", "brn", "g", "org", "pink", "p", "y"];
  var ROUTE_ALIAS = { red: "red", blue: "blue", brn: "brn", brown: "brn", g: "g", green: "g", org: "org", orange: "org", pink: "pink", p: "p", purple: "p", pexp: "p", y: "y", yellow: "y" };
  function lineKey(k) { return k === "g2" ? "g" : k; }

  var ST = NET.stations;
  function ll(id) { return ST[id] ? ST[id].ll : NET.nodes[id]; }
  var LOOP_IDS = ["clarklake", "statelake", "washwabash", "adamswabash", "hwlib", "lasallevb", "quincy", "washwells"];
  var LOOP_SIDE = { clarklake: "nw", statelake: "ne", washwabash: "e", adamswabash: "e", hwlib: "se", lasallevb: "sw", quincy: "w", washwells: "w",
    "blue-washington": "w", "blue-monroe": "w", "blue-jackson": "w", "roosevelt-st": "w" };

  /* ---- Projection (units are about 10 m) ---------------------------------- */
  var LON0 = -87.95, LAT0 = 42.09, KX = 8290, KY = 11130;
  function P(p) { return [(p[1] - LON0) * KX, (LAT0 - p[0]) * KY]; }
  var M_LAT = 111320, M_LON = 111320 * Math.cos(41.88 * Math.PI / 180);
  function meters(a, b) {
    var dy = (a[0] - b[0]) * M_LAT, dx = (a[1] - b[1]) * M_LON;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /* ---- Words that change with the language picker ----------------------- */
  var WORDS = {
    en: { live: "LIVE", demo: "DEMO · SIMULATED TRAINS", connecting: "CONNECTING", error: "FEED UNAVAILABLE · SHOWING DEMO", updated: "updated {n}s ago", trains: "{n} trains running", at: "AT PLATFORM", arriving: "ARRIVING", min: "{n} min", none: "No trains due", to: "to", delayed: "DELAYED", loop: "THE LOOP", selected: "SELECTED STATION", pick: "Tap any station on the map to see its trains." },
    de: { live: "LIVE", demo: "DEMO · SIMULIERTE ZÜGE", connecting: "VERBINDE", error: "FEED NICHT ERREICHBAR · DEMO", updated: "vor {n} s aktualisiert", trains: "{n} Züge unterwegs", at: "AM BAHNSTEIG", arriving: "FÄHRT EIN", min: "{n} Min.", none: "Keine Züge erwartet", to: "nach", delayed: "VERSPÄTET", loop: "DER LOOP", selected: "GEWÄHLTE STATION", pick: "Tippe auf eine Station, um ihre Züge zu sehen." },
    fr: { live: "EN DIRECT", demo: "DÉMO · TRAINS SIMULÉS", connecting: "CONNEXION", error: "FLUX INDISPONIBLE · DÉMO", updated: "mis à jour il y a {n} s", trains: "{n} trains en circulation", at: "À QUAI", arriving: "ARRIVE", min: "{n} min", none: "Aucun train prévu", to: "vers", delayed: "EN RETARD", loop: "LE LOOP", selected: "STATION CHOISIE", pick: "Touchez une station sur la carte pour voir ses trains." },
    es: { live: "EN VIVO", demo: "DEMO · TRENES SIMULADOS", connecting: "CONECTANDO", error: "FUENTE NO DISPONIBLE · DEMO", updated: "actualizado hace {n} s", trains: "{n} trenes en servicio", at: "EN ANDÉN", arriving: "LLEGANDO", min: "{n} min", none: "Sin trenes previstos", to: "a", delayed: "RETRASADO", loop: "EL LOOP", selected: "ESTACIÓN ELEGIDA", pick: "Toca una estación del mapa para ver sus trenes." },
    it: { live: "IN DIRETTA", demo: "DEMO · TRENI SIMULATI", connecting: "CONNESSIONE", error: "FEED NON DISPONIBILE · DEMO", updated: "aggiornato {n} s fa", trains: "{n} treni in servizio", at: "IN BANCHINA", arriving: "IN ARRIVO", min: "{n} min", none: "Nessun treno previsto", to: "per", delayed: "IN RITARDO", loop: "IL LOOP", selected: "STAZIONE SCELTA", pick: "Tocca una stazione sulla mappa per vederne i treni." },
    pt: { live: "AO VIVO", demo: "DEMO · TRENS SIMULADOS", connecting: "CONECTANDO", error: "FEED INDISPONÍVEL · DEMO", updated: "atualizado há {n} s", trains: "{n} trens circulando", at: "NA PLATAFORMA", arriving: "CHEGANDO", min: "{n} min", none: "Nenhum trem previsto", to: "para", delayed: "ATRASADO", loop: "O LOOP", selected: "ESTAÇÃO ESCOLHIDA", pick: "Toque numa estação do mapa para ver os trens." },
    ja: { live: "ライブ", demo: "デモ · シミュレーション", connecting: "接続中", error: "データ取得不可 · デモ表示", updated: "{n} 秒前に更新", trains: "運行中の列車 {n} 本", at: "停車中", arriving: "まもなく到着", min: "{n} 分", none: "到着予定なし", to: "行き", delayed: "遅延", loop: "ループ", selected: "選択中の駅", pick: "地図上の駅をタップすると列車が表示されます。" },
    ko: { live: "실시간", demo: "데모 · 가상 열차", connecting: "연결 중", error: "데이터 없음 · 데모 표시", updated: "{n}초 전 업데이트", trains: "운행 중인 열차 {n}대", at: "정차 중", arriving: "곧 도착", min: "{n}분", none: "도착 예정 없음", to: "행", delayed: "지연", loop: "루프", selected: "선택한 역", pick: "지도에서 역을 누르면 열차가 표시됩니다." },
    zh: { live: "实时", demo: "演示 · 模拟列车", connecting: "连接中", error: "数据不可用 · 演示", updated: "{n} 秒前更新", trains: "{n} 列车运行中", at: "停靠中", arriving: "即将到站", min: "{n} 分钟", none: "暂无列车", to: "开往", delayed: "延误", loop: "环线", selected: "已选车站", pick: "点击地图上的车站查看列车。" }
  };
  function lang() { return (document.documentElement.lang || "en").slice(0, 2); }
  function w(key, n) {
    var t = (WORDS[lang()] || WORDS.en)[key] || WORDS.en[key];
    return n === undefined ? t : t.replace("{n}", n);
  }
  function destLabel(dest) {
    return lang() === "ja" || lang() === "ko" ? dest + " " + w("to") : w("to") + " " + dest;
  }

  /* ---- SVG helpers -------------------------------------------------------- */
  var NS = "http://www.w3.org/2000/svg";
  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  /* ---- View: pan and zoom -------------------------------------------------- */
  var view = { cx: 0, cy: 0, s: 1 };           // s = screen px per unit
  var ALL_BOX, LOOP_BOX;
  (function () {
    var xs = [], ys = [];
    Object.keys(ST).forEach(function (k) { var p = P(ST[k].ll); xs.push(p[0]); ys.push(p[1]); });
    ALL_BOX = [Math.min.apply(0, xs), Math.min.apply(0, ys), Math.max.apply(0, xs), Math.max.apply(0, ys)];
    var a = P([41.8902, -87.6418]), b = P([41.8728, -87.6188]);
    LOOP_BOX = [a[0], a[1], b[0], b[1]];
  })();
  function size() { var r = svg.getBoundingClientRect(); return [r.width || 600, r.height || 600]; }
  function minScale() {
    var z = size();
    return Math.min(z[0] / (ALL_BOX[2] - ALL_BOX[0]), z[1] / (ALL_BOX[3] - ALL_BOX[1])) * 0.8;
  }
  var MAX_SCALE = 6;
  function fit(box, pad) {
    var z = size();
    view.s = Math.min(z[0] / (box[2] - box[0]), z[1] / (box[3] - box[1])) * (pad || 0.92);
    view.cx = (box[0] + box[2]) / 2;
    view.cy = (box[1] + box[3]) / 2;
    applyView();
  }
  var redrawQueued = false;
  function applyView() {
    view.s = Math.max(minScale(), Math.min(MAX_SCALE, view.s));
    var z = size();
    var w2 = z[0] / view.s, h2 = z[1] / view.s;
    svg.setAttribute("viewBox", (view.cx - w2 / 2) + " " + (view.cy - h2 / 2) + " " + w2 + " " + h2);
    if (!redrawQueued) {
      redrawQueued = true;
      requestAnimationFrame(function () { redrawQueued = false; drawScaled(); });
    }
  }
  function toUnits(clientX, clientY) {
    var r = svg.getBoundingClientRect(), z = size();
    return [view.cx + (clientX - r.left - z[0] / 2) / view.s, view.cy + (clientY - r.top - z[1] / 2) / view.s];
  }
  function zoomAt(factor, clientX, clientY) {
    var before = toUnits(clientX, clientY);
    view.s *= factor;
    view.s = Math.max(minScale(), Math.min(MAX_SCALE, view.s));
    var r = svg.getBoundingClientRect(), z = size();
    view.cx = before[0] - (clientX - r.left - z[0] / 2) / view.s;
    view.cy = before[1] - (clientY - r.top - z[1] / 2) / view.s;
    applyView();
  }
  svg.addEventListener("wheel", function (e) {
    e.preventDefault();
    zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
  }, { passive: false });
  var pointers = {}, pinch = null, dragMoved = false;
  svg.addEventListener("pointerdown", function (e) {
    pointers[e.pointerId] = [e.clientX, e.clientY];
    dragMoved = false;
    var ids = Object.keys(pointers);
    if (ids.length === 2) {
      var a = pointers[ids[0]], b = pointers[ids[1]];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: view.s };
    }
  });
  svg.addEventListener("pointermove", function (e) {
    var prev = pointers[e.pointerId];
    if (!prev) return;
    var ids = Object.keys(pointers);
    pointers[e.pointerId] = [e.clientX, e.clientY];
    if (ids.length === 2 && pinch) {
      var a = pointers[ids[0]], b = pointers[ids[1]];
      var d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      zoomAt((pinch.s * d / pinch.d) / view.s, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      dragMoved = true;
      return;
    }
    var dx = e.clientX - prev[0], dy = e.clientY - prev[1];
    if (!dragMoved && Math.abs(dx) + Math.abs(dy) < 3) { pointers[e.pointerId] = prev; return; }
    if (!dragMoved) { dragMoved = true; try { svg.setPointerCapture(e.pointerId); } catch (err) {} }
    view.cx -= dx / view.s;
    view.cy -= dy / view.s;
    applyView();
  });
  function endPointer(e) { delete pointers[e.pointerId]; if (Object.keys(pointers).length < 2) pinch = null; }
  svg.addEventListener("pointerup", endPointer);
  svg.addEventListener("pointercancel", endPointer);
  function bindBtn(id, fn) { var b = document.getElementById(id); if (b) b.addEventListener("click", fn); }
  function center() { var r = svg.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  bindBtn("cta-zin", function () { var c = center(); zoomAt(1.6, c[0], c[1]); });
  bindBtn("cta-zout", function () { var c = center(); zoomAt(1 / 1.6, c[0], c[1]); });
  bindBtn("cta-vloop", function () { fit(LOOP_BOX); });
  bindBtn("cta-vall", function () { fit(ALL_BOX); });
  window.addEventListener("resize", applyView);

  /* ---- Static network ------------------------------------------------------- */
  // segments shared by several lines are drawn side by side
  var SEGS = {};
  Object.keys(NET.lines).forEach(function (k) {
    var seq = NET.lines[k], ln = lineKey(k);
    for (var i = 1; i < seq.length; i++) {
      var a = seq[i - 1], b = seq[i];
      var key = a < b ? a + "|" + b : b + "|" + a;
      var sg = SEGS[key] || (SEGS[key] = { a: a < b ? a : b, b: a < b ? b : a, lines: [] });
      if (sg.lines.indexOf(ln) < 0) sg.lines.push(ln);
    }
  });
  Object.keys(SEGS).forEach(function (k) { SEGS[k].lines.sort(function (x, y) { return ORDER.indexOf(x) - ORDER.indexOf(y); }); });

  var gTracks = el("g", { "class": "cta-tracks" }, svg);
  var gStations = el("g", { "class": "cta-stations" }, svg);
  var gLabels = el("g", { "class": "cta-labels" }, svg);
  var gTrains = el("g", { "class": "cta-trains" }, svg);

  var segEls = [], SEG_INFO = {};
  Object.keys(SEGS).forEach(function (k) {
    var sg = SEGS[k], a = P(ll(sg.a)), b = P(ll(sg.b));
    var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    var bed = el("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], "class": "cta-bed" }, gTracks);
    var strokes = sg.lines.map(function (ln) {
      return el("line", { stroke: LINES[ln].color, "class": "cta-track" }, gTracks);
    });
    segEls.push({ a: a, b: b, nx: -dy / len, ny: dx / len, bed: bed, strokes: strokes, n: sg.lines.length });
    SEG_INFO[k] = { from: sg.a, nx: -dy / len, ny: dx / len, lines: sg.lines };
  });

  // line ends get labels even when zoomed out
  var TERMINALS = {};
  ["brn-kimball", "p-linden", "y-dempster", "howard", "red-95thdanryan", "blue-ohare", "blue-forestpark",
   "g-harlem", "g-ashland63rd", "g-cottagegroveeast63rd", "pk-54thcermak", "o-midway"].forEach(function (t) { TERMINALS[t] = true; });

  var stEls = {};
  Object.keys(ST).forEach(function (id) {
    var s = ST[id], p = P(s.ll);
    var isLoop = LOOP_IDS.indexOf(id) > -1;
    var c = el("circle", { cx: p[0], cy: p[1], "class": "cta-stop" + (isLoop ? " is-loop" : "") + (s.l.length > 1 ? " is-xfer" : "") }, gStations);
    c.addEventListener("click", function () { if (!dragMoved) select(id); });
    var t = el("text", { "class": "cta-lab" + (TERMINALS[id] ? " is-term" : "") + (isLoop ? " is-loop" : "") }, gLabels);
    t.textContent = s.n;
    t.addEventListener("click", function () { if (!dragMoved) select(id); });
    var tt = el("title", {}, c); tt.textContent = s.n;
    stEls[id] = { p: p, c: c, t: t, side: LOOP_SIDE[id] || "e" };
  });
  var loopTag = el("text", { "class": "cta-looptag", "text-anchor": "middle" }, gLabels);
  loopTag.textContent = "LOOP";

  var lastScale = 1;
  function drawScaled() {
    var s = view.s, GAP = 4.5 / s;
    segEls.forEach(function (sg) {
      sg.bed.setAttribute("stroke-width", (sg.n * 4.5 + 5) / s);
      sg.strokes.forEach(function (ln, i) {
        var o = (i - (sg.n - 1) / 2) * GAP;
        ln.setAttribute("x1", sg.a[0] + sg.nx * o); ln.setAttribute("y1", sg.a[1] + sg.ny * o);
        ln.setAttribute("x2", sg.b[0] + sg.nx * o); ln.setAttribute("y2", sg.b[1] + sg.ny * o);
        ln.setAttribute("stroke-width", 3.2 / s);
      });
    });
    // how much text fits depends on screen pixels per km
    var pxPerKm = s * 100;
    svg.setAttribute("data-zoom", pxPerKm > 150 ? "near" : pxPerKm > 45 ? "mid" : "far");
    Object.keys(stEls).forEach(function (id) {
      var e = stEls[id], isLoop = e.c.classList.contains("is-loop");
      e.c.setAttribute("r", (isLoop ? 6.5 : e.c.classList.contains("is-xfer") ? 5 : 3.6) / s);
      e.c.setAttribute("stroke-width", 2 / s);
      var small = size()[0] < 520 ? 0.7 : 1;
      var off = 11 * small / s, fs = (isLoop ? 14 : 12) * small / s;
      var x = e.p[0], y = e.p[1], anchor = "start";
      if (e.side === "e") { x += off; y += fs * 0.35; }
      if (e.side === "w") { x -= off; y += fs * 0.35; anchor = "end"; }
      if (e.side === "n") { y -= off; anchor = "middle"; }
      if (e.side === "s") { y += off + fs * 0.8; anchor = "middle"; }
      if (e.side === "nw") { x += 4 / s; y -= off; anchor = "end"; }
      if (e.side === "ne") { x -= 4 / s; y -= off; }
      if (e.side === "sw") { x += 4 / s; y += off + fs * 0.8; anchor = "end"; }
      if (e.side === "se") { x -= 4 / s; y += off + fs * 0.8; }
      e.t.setAttribute("x", x); e.t.setAttribute("y", y);
      e.t.setAttribute("font-size", fs); e.t.setAttribute("text-anchor", anchor);
    });
    var lp = P([41.8813, -87.62988]);
    loopTag.setAttribute("x", lp[0]); loopTag.setAttribute("y", lp[1] + 5 / s);
    loopTag.setAttribute("font-size", 13 / s);
    lastScale = s;
  }


  /* ---- Keep trains on their line ---------------------------------------------
     CTA reports real GPS positions on curved track; the map draws straight lines
     between stations. Each train is snapped to the nearest point on its own
     line, and moves along that line between updates. */
  var LPATH = {};
  Object.keys(NET.lines).forEach(function (k) {
    var seq = NET.lines[k], pts = seq.map(function (id) { return P(ll(id)); }), cum = [0];
    for (var i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    LPATH[k] = { rt: lineKey(k), seq: seq, pts: pts, cum: cum, len: cum[cum.length - 1] };
  });
  function snap(rt, lat, lon) {
    var q = P([lat, lon]), best = null;
    Object.keys(LPATH).forEach(function (k) {
      var L = LPATH[k];
      if (L.rt !== rt) return;
      for (var i = 1; i < L.pts.length; i++) {
        var a = L.pts[i - 1], b = L.pts[i], dx = b[0] - a[0], dy = b[1] - a[1];
        var l2 = dx * dx + dy * dy || 1;
        var t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2));
        var x = a[0] + dx * t, y = a[1] + dy * t, d = (x - q[0]) * (x - q[0]) + (y - q[1]) * (y - q[1]);
        if (!best || d < best.d) best = { d: d, k: k, s: L.cum[i - 1] + Math.sqrt(l2) * t };
      }
    });
    return best;  // null if the line is unknown
  }
  // point on line k at distance s, nudged onto this line's own colored stroke
  function pointAt(k, s, scale) {
    var L = LPATH[k], i = 1;
    s = Math.max(0, Math.min(L.len, s));
    while (i < L.cum.length - 1 && L.cum[i] < s) i++;
    var a = L.pts[i - 1], b = L.pts[i], segLen = (L.cum[i] - L.cum[i - 1]) || 1;
    var t = (s - L.cum[i - 1]) / segLen;
    var x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
    var ida = L.seq[i - 1], idb = L.seq[i], key = ida < idb ? ida + "|" + idb : idb + "|" + ida;
    var info = SEG_INFO[key];
    if (info && info.lines.length > 1) {
      var o = (info.lines.indexOf(L.rt) - (info.lines.length - 1) / 2) * 4.5 / scale;
      x += info.nx * o; y += info.ny * o;
    }
    var hd = (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180 / Math.PI + 360) % 360;
    return { x: x, y: y, heading: hd };
  }

  /* ---- Trains layer ------------------------------------------------------- */
  var trainEls = {};
  function drawTrains(list) {
    var seen = {}, s = lastScale;
    var k = Math.max(0.42, Math.min(1, s * 100 / 180));   // smaller dots when zoomed out
    list.forEach(function (t) {
      if (!LINES[t.rt]) return;
      var key = t.rt + "-" + t.rn;
      seen[key] = true;
      var g = trainEls[key];
      if (!g) {
        g = el("g", { "class": "cta-train" }, gTrains);
        el("circle", { r: 17, "class": "cta-halo", fill: LINES[t.rt].color }, g);
        el("path", { d: "M0,-17 L5,-9.5 L-5,-9.5 Z", "class": "cta-arrow", fill: LINES[t.rt].color }, g);
        el("circle", { r: 8, "class": "cta-car", fill: LINES[t.rt].color }, g);
        el("title", {}, g);
        trainEls[key] = g;
      }
      var sn = t.pos || snap(t.rt, t.lat, t.lon);
      var x, y, heading = t.heading || 0;
      if (sn) {
        var pt = pointAt(sn.k, sn.s, s);
        x = pt.x; y = pt.y;
        // point the arrow along the track, in the direction the train is heading
        var diff = Math.abs(((pt.heading - heading) + 540) % 360 - 180);
        heading = diff <= 90 ? pt.heading : (pt.heading + 180) % 360;
      } else {
        var p = P([t.lat, t.lon]); x = p[0]; y = p[1];
      }
      g.setAttribute("transform", "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ") scale(" + (k / s).toFixed(5) + ")");
      g.querySelector(".cta-arrow").setAttribute("transform", "rotate(" + heading + ")");
      g.classList.toggle("is-stopped", !!t.stopped);
      g.querySelector("title").textContent = LINES[t.rt].name + " " + t.rn + " · " + destLabel(t.dest) + (t.next ? " · next: " + t.next : "");
    });
    Object.keys(trainEls).forEach(function (k) {
      if (!seen[k]) { trainEls[k].remove(); delete trainEls[k]; }
    });
  }

  /* ---- Station matching ---------------------------------------------------- */
  function norm(n) {
    return String(n || "").toLowerCase().replace(/\(.*?\)/g, "").replace(/ and /g, "/").replace(/[^a-z0-9\/]/g, "");
  }
  var BY_LINE = {};
  Object.keys(ST).forEach(function (id) {
    ST[id].l.forEach(function (ln) { (BY_LINE[ln] = BY_LINE[ln] || []).push(id); });
  });
  function stationFor(rt, name, pos) {
    var n = norm(name);
    if (!n) return null;
    var list = BY_LINE[rt] || [];
    var exact = list.filter(function (id) { return norm(ST[id].n) === n; });
    var cands = exact.length ? exact : list.filter(function (id) {
      var m = norm(ST[id].n);
      return n.indexOf(m) === 0 || m.indexOf(n) === 0;
    });
    if (!cands.length) return null;
    if (cands.length === 1 || !pos) return cands[0];
    return cands.sort(function (a, b) { return meters(pos, ST[a].ll) - meters(pos, ST[b].ll); })[0];
  }

  /* ---- Station board -------------------------------------------------------- */
  var board = document.getElementById("cta-board");
  var selected = null;
  function card(id, extraClass) {
    var s = ST[id];
    var cardEl = document.createElement("div");
    cardEl.className = "cta-stn" + (extraClass ? " " + extraClass : "");
    cardEl.setAttribute("data-st", id);
    var head = document.createElement("div");
    head.className = "cta-stn-h";
    var nm = document.createElement("button");
    nm.type = "button";
    nm.className = "cta-stn-n notranslate";
    nm.setAttribute("translate", "no");
    nm.textContent = s.n;
    nm.addEventListener("click", function () { focusStation(id); });
    var dots = document.createElement("span");
    dots.className = "cta-stn-lines";
    s.l.forEach(function (ln) {
      var d = document.createElement("i");
      d.style.background = LINES[ln].color;
      d.title = LINES[ln].name;
      dots.appendChild(d);
    });
    head.appendChild(nm);
    head.appendChild(dots);
    var rows = document.createElement("div");
    rows.className = "cta-stn-rows";
    cardEl.appendChild(head);
    cardEl.appendChild(rows);
    return cardEl;
  }
  function buildBoard() {
    board.innerHTML = "";
    var selH = document.createElement("div");
    selH.className = "cta-board-h";
    selH.id = "cta-sel-h";
    board.appendChild(selH);
    var selBody = document.createElement("div");
    selBody.id = "cta-sel-body";
    board.appendChild(selBody);
    var lh = document.createElement("div");
    lh.className = "cta-board-h";
    lh.id = "cta-loop-h";
    board.appendChild(lh);
    LOOP_IDS.forEach(function (id) { board.appendChild(card(id)); });
    renderSelected();
  }
  function renderSelected() {
    document.getElementById("cta-sel-h").textContent = w("selected");
    document.getElementById("cta-loop-h").textContent = w("loop");
    var body = document.getElementById("cta-sel-body");
    body.innerHTML = "";
    if (!selected) {
      var p = document.createElement("p");
      p.className = "cta-pick";
      p.textContent = w("pick");
      body.appendChild(p);
    } else {
      body.appendChild(card(selected, "is-selected"));
    }
  }
  function select(id) {
    selected = id;
    Object.keys(stEls).forEach(function (k) { stEls[k].c.classList.toggle("is-sel", k === id); });
    renderSelected();
    tick();
  }
  function focusStation(id) {
    var p = P(ST[id].ll);
    view.cx = p[0]; view.cy = p[1];
    if (view.s * 100 < 160) view.s = 2.2;
    applyView();
    select(id);
  }
  function fillRows(cardEl, items) {
    var rows = cardEl.querySelector(".cta-stn-rows");
    cardEl.classList.toggle("is-busy", items.some(function (t) { return t.stopped; }));
    rows.innerHTML = "";
    if (!items.length) {
      var none = document.createElement("div");
      none.className = "cta-row cta-row--none";
      none.textContent = w("none");
      rows.appendChild(none);
      return;
    }
    items.forEach(function (t) {
      var r = document.createElement("div");
      r.className = "cta-row" + (t.stopped ? " is-here" : "");
      var dot = document.createElement("i");
      dot.style.background = LINES[t.rt].color;
      var dest = document.createElement("span");
      dest.className = "cta-row-d notranslate";
      dest.setAttribute("translate", "no");
      dest.textContent = LINES[t.rt].name.toUpperCase() + " " + t.rn + " · " + destLabel(t.dest);
      var when = document.createElement("span");
      when.className = "cta-row-w";
      when.textContent = t.stopped ? w("at") : t.eta < 75 ? w("arriving") : w("min", Math.round(t.eta / 60));
      if (t.delayed) when.textContent += " · " + w("delayed");
      r.appendChild(dot); r.appendChild(dest); r.appendChild(when);
      rows.appendChild(r);
    });
  }
  function renderBoard(list) {
    var by = {};
    list.forEach(function (t) {
      if (!t.nextId || t.eta === undefined || t.eta > 15 * 60) return;
      (by[t.nextId] = by[t.nextId] || []).push(t);
    });
    var busy = {};
    Object.keys(by).forEach(function (id) {
      by[id].sort(function (a, b) { return a.eta - b.eta; });
      if (by[id].some(function (t) { return t.stopped; })) busy[id] = true;
    });
    Object.keys(stEls).forEach(function (id) { stEls[id].c.classList.toggle("is-busy", !!busy[id]); });
    board.querySelectorAll(".cta-stn").forEach(function (c) {
      fillRows(c, (by[c.getAttribute("data-st")] || []).slice(0, 5));
    });
  }

  function renderLegend() {
    var lg = document.getElementById("cta-legend");
    ORDER.forEach(function (k) {
      var li = document.createElement("li");
      var d = document.createElement("i");
      d.style.background = LINES[k].color;
      var t = document.createElement("span");
      t.className = "notranslate";
      t.setAttribute("translate", "no");
      t.textContent = LINES[k].name.toUpperCase();
      li.appendChild(d); li.appendChild(t);
      lg.appendChild(li);
    });
  }

  /* ---- Feed status line ----------------------------------------------------- */
  var modeEl = document.getElementById("cta-mode");
  var updEl = document.getElementById("cta-updated");
  var feedEl = document.getElementById("cta-feed");
  var mode = "connecting", lastFetch = 0, count = 0;
  function renderStatus() {
    feedEl.setAttribute("data-mode", mode);
    modeEl.textContent = w(mode);
    var bits = [];
    if (mode === "live" && lastFetch) bits.push(w("updated", Math.max(0, Math.round((Date.now() - lastFetch) / 1000))));
    if (mode !== "connecting") bits.push(w("trains", count));
    updEl.textContent = bits.length ? "· " + bits.join(" · ") : "";
  }

  /* ---- Live mode --------------------------------------------------------------- */
  var live = [], tweens = {};
  function parseCTA(j) {
    var c = j && j.ctatt;
    if (!c) throw new Error("bad response");
    if (c.errCd && c.errCd !== "0") throw new Error(c.errNm || "CTA error " + c.errCd);
    var out = [];
    [].concat(c.route || []).forEach(function (r) {
      var rt = ROUTE_ALIAS[String(r["@name"] || r.name || "").toLowerCase()];
      if (!rt) return;
      [].concat(r.train || []).forEach(function (t) {
        var lat = parseFloat(t.lat), lon = parseFloat(t.lon);
        if (!isFinite(lat) || !isFinite(lon) || !lat) return;
        var eta;
        if (t.arrT && t.prdt) eta = (Date.parse(t.arrT) - Date.parse(t.prdt)) / 1000;
        var id = stationFor(rt, t.nextStaNm, [lat, lon]);
        var near = id && meters([lat, lon], ST[id].ll) < 120;
        out.push({
          rt: rt, rn: t.rn, dest: t.destNm, next: t.nextStaNm, nextId: id, lat: lat, lon: lon,
          heading: parseFloat(t.heading) || 0, eta: eta,
          stopped: t.isApp === "1" && (near || (eta !== undefined && eta <= 30)),
          delayed: t.isDly === "1"
        });
      });
    });
    return out;
  }
  function ease(now, t0) {
    var k = Math.min(1, (now - t0) / 2500);
    return k * k * (3 - 2 * k);
  }
  // where a train is drawn right now: sliding along its line from the last
  // reported spot to the new one (or jumping, if it changed line or went far)
  function currentPos(tw, now) {
    if (!tw.to) return null;
    if (!tw.from || tw.from.k !== tw.to.k || Math.abs(tw.to.s - tw.from.s) > 300) return tw.to;
    return { k: tw.to.k, s: tw.from.s + (tw.to.s - tw.from.s) * ease(now, tw.t0) };
  }
  function fetchLive() {
    return fetch(window.CTA_PROXY_URL, { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (j) {
        var list = parseCTA(j), now = performance.now();
        list.forEach(function (t) {
          var key = t.rt + "-" + t.rn, prev = tweens[key];
          var to = snap(t.rt, t.lat, t.lon);
          tweens[key] = { from: prev ? currentPos(prev, now) : to, to: to, t0: now };
        });
        live = list;
        lastFetch = Date.now();
        mode = "live";
        demoOn = false;
        tick();
      });
  }
  function liveNow() {
    var age = (Date.now() - lastFetch) / 1000;
    return live.map(function (t) {
      var c = Object.assign({}, t);
      if (c.eta !== undefined) c.eta = Math.max(0, c.eta - age);
      return c;
    });
  }

  /* ---- Demo mode (simulation over every line) --------------------------------- */
  var SPEED = 16, DWELL = 18;
  function buildPath(k) {
    var seq = NET.lines[k];
    // Loop lines: out to the Loop, once around, then back the way they came
    var seen = {}, entry = -1, i;
    for (i = 0; i < seq.length; i++) {
      if (seen[seq[i]] !== undefined) { entry = seen[seq[i]]; break; }
      seen[seq[i]] = i;
    }
    var back = entry > -1 ? seq.slice(0, entry).reverse() : seq.slice(0, -1).reverse();
    var full = seq.concat(back);
    var pts = full.map(ll), cum = [0], stops = [];
    for (i = 1; i < pts.length; i++) cum.push(cum[i - 1] + meters(pts[i - 1], pts[i]));
    full.forEach(function (id, j) { if (ST[id] && j > 0) stops.push({ s: cum[j], id: id }); });
    var stations = seq.filter(function (x) { return ST[x]; });
    return {
      pts: pts, cum: cum, len: cum[cum.length - 1], stops: stops, turn: cum[seq.length - 1],
      outDest: entry > -1 ? "Loop" : ST[stations[stations.length - 1]].n, backDest: ST[stations[0]].n
    };
  }
  var PATHS = {}, DEMO = [];
  Object.keys(NET.lines).forEach(function (k) {
    var path = PATHS[k] = buildPath(k);
    var n = k === "y" || k === "g2" ? 2 : Math.max(2, Math.round(path.len / 4200));
    for (var i = 0; i < n; i++) {
      DEMO.push({ k: k, rt: lineKey(k), phase: i / n, rn: String((ORDER.indexOf(lineKey(k)) + 1) * 100 + i + (k === "g2" ? 50 : 1)) });
    }
  });
  function demoState(path, phase, tSec) {
    var T = path.len / SPEED + path.stops.length * DWELL;
    var t = ((tSec / T + phase) % 1) * T;
    var s = 0, clock = 0, stopped = null, next = null, eta;
    for (var i = 0; i <= path.stops.length; i++) {
      var target = i < path.stops.length ? path.stops[i].s : path.len;
      var run = (target - s) / SPEED;
      if (t < clock + run) {
        s += (t - clock) * SPEED;
        next = i < path.stops.length ? path.stops[i] : null;
        eta = next ? (next.s - s) / SPEED : undefined;
        break;
      }
      clock += run; s = target;
      if (i === path.stops.length) break;
      if (t < clock + DWELL) { stopped = path.stops[i]; next = stopped; eta = 0; break; }
      clock += DWELL;
    }
    var seg = 1;
    while (seg < path.cum.length - 1 && path.cum[seg] < s) seg++;
    var a = path.pts[seg - 1], b = path.pts[seg];
    var segLen = path.cum[seg] - path.cum[seg - 1] || 1;
    var k = Math.max(0, Math.min(1, (s - path.cum[seg - 1]) / segLen));
    var heading = (Math.atan2((b[1] - a[1]) * M_LON, (b[0] - a[0]) * M_LAT) * 180 / Math.PI + 360) % 360;
    return {
      lat: a[0] + (b[0] - a[0]) * k, lon: a[1] + (b[1] - a[1]) * k, heading: heading,
      stopped: !!stopped, nextId: next ? next.id : null, next: next ? ST[next.id].n : null, eta: eta,
      dest: s < path.turn ? path.outDest : path.backDest
    };
  }
  var demoOn = false, demoStart = performance.now() - 600000;
  function demoList() {
    var t = (performance.now() - demoStart) / 1000;
    return DEMO.map(function (d) {
      return Object.assign({ rt: d.rt, rn: d.rn }, demoState(PATHS[d.k], d.phase, t));
    });
  }

  /* ---- Main loop ------------------------------------------------------------- */
  function frame() {
    if (demoOn) {
      var list = demoList();
      count = list.length;
      drawTrains(list);
    } else if (mode === "live") {
      var now = performance.now();
      count = live.length;
      drawTrains(live.map(function (t) {
        var tw = tweens[t.rt + "-" + t.rn];
        return Object.assign({}, t, { pos: tw ? currentPos(tw, now) : null });
      }));
    }
    requestAnimationFrame(frame);
  }
  function tick() {
    if (demoOn) renderBoard(demoList());
    else if (mode === "live") renderBoard(liveNow());
    renderStatus();
    var sh = document.getElementById("cta-sel-h");
    if (sh) {
      sh.textContent = w("selected");
      document.getElementById("cta-loop-h").textContent = w("loop");
      var pk = document.querySelector(".cta-pick");
      if (pk) pk.textContent = w("pick");
    }
  }

  renderLegend();
  buildBoard();
  fit(LOOP_BOX);
  if (window.OZY && OZY.startClock) OZY.startClock(document.getElementById("clock"));
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") window.location.href = "index.html";
    if (e.target && /input|select|textarea/i.test(e.target.tagName)) return;
    if (e.key === "+" || e.key === "=") document.getElementById("cta-zin").click();
    if (e.key === "-") document.getElementById("cta-zout").click();
  });

  if (window.CTA_PROXY_URL) {
    renderStatus();
    var poll = function () {
      fetchLive().catch(function () {
        if (mode !== "live" || Date.now() - lastFetch > 120000) { mode = "error"; demoOn = true; }
      });
    };
    poll();
    setInterval(poll, 20000);
  } else {
    mode = "demo";
    demoOn = true;
  }
  requestAnimationFrame(frame);
  tick();
  setInterval(tick, 1000);
})();
