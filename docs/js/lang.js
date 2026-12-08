/* LANGUAGE picker — top-right dropdown on every page.
   Translations live on this site (i18n/<code>.json) and are swapped into
   the page in place, so the site's own layout and CSS stay as they are.
   The choice is remembered across pages. Text without a translation
   (film titles, model names, stock codes, names) stays in English.

   i18n/<code>.json shape:
     { "s": { "<English text>": "<translation>", ... },
       "p": [ ["<regex on English text>", "<replacement, {1} = capture 1>"], ... ] }
   A capture is itself looked up in "s", so "<= ARCHIVE" becomes "<= ARCHIV". */
(function () {
  "use strict";

  var LANGS = [
    { code: "en", label: "ENGLISH" },
    { code: "de", label: "DEUTSCH" },
    { code: "it", label: "ITALIANO" },
    { code: "fr", label: "FRANÇAIS" },
    { code: "es", label: "ESPAÑOL" },
    { code: "pt", label: "PORTUGUÊS" },
    { code: "ru", label: "РУССКИЙ" },
    { code: "ko", label: "한국어" },
    { code: "ja", label: "日本語" },
    { code: "zh", label: "中文 (普通话)" },
    { code: "hi", label: "हिन्दी" }
  ];
  var KEY = "ozy-lang";
  var ATTRS = ["placeholder", "aria-label", "title", "data-label"];
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, CODE: 1, PRE: 1, TEXTAREA: 1 };
  var SKIP_CLASSES = ["seq", "name", "chip-link", "yr", "sz", "pg", "binary", "clock",
    "rule", "src", "nt", "stk-tag", "pdf", "dp", "notranslate"];

  /* Where i18n/ lives, worked out from this script's own address. */
  var me = document.currentScript && document.currentScript.src;
  var BASE = me ? me.replace(/js\/lang\.js(\?.*)?$/, "i18n/") : "i18n/";

  function saved() {
    try {
      return localStorage.getItem(KEY) || "en";
    } catch (e) {
      return "en";
    }
  }
  function save(code) {
    try { localStorage.setItem(KEY, code); } catch (e) {}
  }
  function valid(code) {
    return LANGS.some(function (l) { return l.code === code; });
  }

  var dict = null;      // { s: {}, p: [[RegExp, String]] }
  var originals = null; // node/attr -> English, for switching back without reload
  var applying = false;

  function lookup(text) {
    var key = text.replace(/\s+/g, " ").trim();
    if (!key || !dict) return null;
    if (Object.prototype.hasOwnProperty.call(dict.s, key)) return dict.s[key];
    for (var i = 0; i < dict.p.length; i++) {
      var m = key.match(dict.p[i][0]);
      if (m) {
        return dict.p[i][1].replace(/\{(\d)\}/g, function (_, n) {
          var c = m[+n] || "";
          return Object.prototype.hasOwnProperty.call(dict.s, c) ? dict.s[c] : c;
        });
      }
    }
    return null;
  }

  function skipped(el) {
    for (var p = el; p && p.nodeType === 1; p = p.parentElement) {
      if (SKIP_TAGS[p.tagName] || p.id === "lang-picker" || p.getAttribute("translate") === "no") return true;
      if (p.classList) {
        for (var i = 0; i < SKIP_CLASSES.length; i++) {
          if (p.classList.contains(SKIP_CLASSES[i])) return true;
        }
      }
    }
    return false;
  }

  function doText(node) {
    if (!node.parentElement || skipped(node.parentElement)) return;
    var en = originals.text.get(node);
    if (en === undefined) {
      en = node.nodeValue;
    } else if (node.nodeValue !== originals.done.get(node)) {
      en = node.nodeValue; // page script changed the text since; start over from it
    }
    var tr = lookup(en);
    if (tr === null) return;
    var m = en.match(/^(\s*)[\s\S]*?(\s*)$/);
    var out = m[1] + tr + m[2];
    originals.text.set(node, en);
    originals.done.set(node, out);
    if (node.nodeValue !== out) node.nodeValue = out;
  }

  function doAttrs(el) {
    if (skipped(el)) return;
    ATTRS.forEach(function (a) {
      if (!el.hasAttribute(a)) return;
      var store = originals.attr.get(el) || {};
      var en = store[a] && el.getAttribute(a) === store[a + ":done"] ? store[a] : el.getAttribute(a);
      var tr = lookup(en);
      if (tr === null) return;
      store[a] = en;
      store[a + ":done"] = tr;
      originals.attr.set(el, store);
      if (el.getAttribute(a) !== tr) el.setAttribute(a, tr);
    });
  }

  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    doAttrs(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    var n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) doText(n);
      else doAttrs(n);
    }
  }

  function applyAll() {
    applying = true;
    walk(document.body);
    if (originals.title === undefined) originals.title = document.title;
    var t = lookup(originals.title);
    if (t !== null) document.title = t;
    applying = false;
  }

  var observer = null;
  function watch() {
    if (observer || !window.MutationObserver) return;
    observer = new MutationObserver(function (records) {
      if (applying || !dict) return;
      applying = true;
      records.forEach(function (r) {
        if (r.type === "characterData") doText(r.target);
        else r.addedNodes.forEach(walk);
      });
      applying = false;
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function load(code, done) {
    fetch(BASE + code + ".json", { cache: "force-cache" })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(function (j) {
        dict = {
          s: j.s || {},
          p: (j.p || []).map(function (x) { return [new RegExp(x[0]), x[1]]; })
        };
        done(true);
      })
      .catch(function () { done(false); });
  }

  function setLang(code) {
    if (code === "en") {
      save("en");
      window.location.reload();
      return;
    }
    load(code, function (ok) {
      if (!ok) return;
      save(code);
      document.documentElement.lang = code === "zh" ? "zh-CN" : code;
      originals = originals || { text: new WeakMap(), done: new WeakMap(), attr: new WeakMap() };
      applyAll();
      watch();
    });
  }

  function build(current) {
    if (document.getElementById("lang-picker")) return;
    var wrap = document.createElement("div");
    wrap.id = "lang-picker";
    wrap.className = "lang-picker";
    wrap.setAttribute("translate", "no");

    var label = document.createElement("label");
    label.setAttribute("for", "lang-select");
    label.textContent = "LANG";

    var select = document.createElement("select");
    select.id = "lang-select";
    select.setAttribute("aria-label", "Language");
    LANGS.forEach(function (l) {
      var o = document.createElement("option");
      o.value = l.code;
      o.textContent = l.label;
      if (l.code === current) o.selected = true;
      select.appendChild(o);
    });
    select.addEventListener("change", function () { setLang(select.value); });

    wrap.appendChild(label);
    wrap.appendChild(select);
    document.body.appendChild(wrap);
  }

  function start() {
    var code = saved();
    if (!valid(code)) code = "en";
    build(code);
    if (code !== "en") setLang(code);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
