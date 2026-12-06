/* LANGUAGE picker — top-right dropdown on every page.
   Picking a language reopens the current page machine-translated through
   Google Translate's page proxy (*.translate.goog). No outside script is
   loaded here, so the site's Content-Security-Policy stays as it is.
   Picking ENGLISH goes back to the original page on ozymandias.fyi. */
(function () {
  "use strict";

  var ORIGIN = "https://www.ozymandias.fyi";
  var PROXY = "https://www-ozymandias-fyi.translate.goog";

  var LANGS = [
    { code: "en", label: "ENGLISH" },
    { code: "de", label: "DEUTSCH" },
    { code: "it", label: "ITALIANO" },
    { code: "fr", label: "FRANÇAIS" },
    { code: "es", label: "ESPAÑOL" },
    { code: "pt", label: "PORTUGUÊS" },
    { code: "ko", label: "한국어" },
    { code: "ja", label: "日本語" },
    { code: "zh-CN", label: "中文 (普通话)" }
  ];

  var params = new URLSearchParams(window.location.search);
  var current = /\.translate\.goog$/i.test(window.location.hostname)
    ? params.get("_x_tr_tl") || "en"
    : "en";

  /* The page's own path and query, minus Google's _x_tr_* parameters. */
  function pagePath() {
    var keep = new URLSearchParams();
    params.forEach(function (v, k) {
      if (k.indexOf("_x_tr_") !== 0) keep.append(k, v);
    });
    var q = keep.toString();
    return window.location.pathname + (q ? "?" + q : "") + window.location.hash;
  }

  function go(code) {
    if (code === current) return;
    if (code === "en") {
      window.location.href = ORIGIN + pagePath();
      return;
    }
    var path = pagePath();
    var hashAt = path.indexOf("#");
    var hash = hashAt > -1 ? path.slice(hashAt) : "";
    if (hashAt > -1) path = path.slice(0, hashAt);
    var sep = path.indexOf("?") > -1 ? "&" : "?";
    window.location.href =
      PROXY + path + sep +
      "_x_tr_sl=en&_x_tr_tl=" + encodeURIComponent(code) +
      "&_x_tr_hl=" + encodeURIComponent(code) + hash;
  }

  function build() {
    if (document.getElementById("lang-picker")) return;
    var wrap = document.createElement("div");
    wrap.id = "lang-picker";
    wrap.className = "lang-picker notranslate";
    wrap.setAttribute("translate", "no");

    var label = document.createElement("label");
    label.setAttribute("for", "lang-select");
    label.textContent = "LANG";

    var select = document.createElement("select");
    select.id = "lang-select";
    select.setAttribute("aria-label", "Read this page in another language");
    LANGS.forEach(function (l) {
      var o = document.createElement("option");
      o.value = l.code;
      o.textContent = l.label;
      if (l.code === current) o.selected = true;
      select.appendChild(o);
    });
    select.addEventListener("change", function () {
      go(select.value);
    });

    wrap.appendChild(label);
    wrap.appendChild(select);
    document.body.appendChild(wrap);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", build);
  } else {
    build();
  }
})();
