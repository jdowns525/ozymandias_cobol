/* Anonymous visit counts and click counts, using GoatCounter
   (no cookies, no personal data). To turn it on, put the GoatCounter
   site code between the quotes on the next line. Empty means off. */
(function (global) {
  "use strict";

  var CODE = "ozymandias";

  global.OZYTrack = function () {};
  if (!CODE) return;

  var base = "https://" + CODE + ".goatcounter.com";

  /* The home page is counted as "/" however it was reached. */
  global.goatcounter = {
    no_onload: true,
    path: function (p) {
      return p.replace(/\/index\.html$/, "/");
    }
  };

  /* A browser's home-page visit is reported once per 24 hours; every
     other page is reported each time, as usual. */
  var DAY = 24 * 60 * 60 * 1000;
  function sendView() {
    var gc = global.goatcounter;
    if (!gc || typeof gc.count !== "function") return;
    var home = /^\/(index\.html)?$/.test(location.pathname);
    if (home) {
      try {
        var last = Number(localStorage.getItem("ozy_home_seen")) || 0;
        if (Date.now() - last < DAY) return;
        localStorage.setItem("ozy_home_seen", String(Date.now()));
      } catch (e) {}
    }
    gc.count();
  }

  var tag = document.createElement("script");
  tag.async = true;
  tag.onload = sendView;
  tag.src = "https://gc.zgo.at/count.js";
  tag.setAttribute("data-goatcounter", base + "/count");
  document.head.appendChild(tag);

  function slug(text) {
    return String(text)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50);
  }

  function track(name, title) {
    var gc = global.goatcounter;
    if (gc && typeof gc.count === "function") {
      gc.count({ path: name, title: title || name, event: true });
    }
  }
  global.OZYTrack = track;

  /* Count every link click as "click/<page>/<link text>". */
  document.addEventListener(
    "click",
    function (event) {
      var link = event.target.closest && event.target.closest("a[href]");
      if (!link) return;
      var href = link.getAttribute("href") || "";
      if (!href || href.charAt(0) === "#" || /^(javascript|mailto|tel):/i.test(href)) return;
      /* Menu rows count as "menu/<name>", the same as typing the option. */
      var named = link.querySelector(".name");
      if (named) {
        var title = named.textContent.trim();
        track("menu/" + slug(title), title);
        return;
      }
      var label = (link.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60) || href;
      var page = location.pathname.split("/").pop().replace(/\.html$/, "") || "home";
      track("click/" + page + "/" + slug(label), label);
    },
    true
  );

  /* Site-wide total since counting began, shown above the copyright line
     on every page. The home page already carries the markup. */
  var box = document.getElementById("visitors");
  if (!box) {
    var paras = document.getElementsByTagName("p");
    for (var i = 0; i < paras.length; i++) {
      if (/Josseph Downs 2026/.test(paras[i].textContent)) {
        box = document.createElement("p");
        box.className = "credit";
        box.id = "visitors";
        box.innerHTML = '<span class="lbl">VISITORS</span> <b>0</b>';
        paras[i].parentNode.insertBefore(box, paras[i]);
        break;
      }
    }
  }
  if (box) {
    var lbl = box.querySelector(".lbl");
    var num = box.querySelector("b");
    box.hidden = false;
    num.textContent = "...";
    fetch(base + "/counter/TOTAL.json", { cache: "no-store" })
      .then(function (r) {
        if (!r.ok) throw new Error("counter HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        var unique = data && data.count_unique;
        var shown = unique || (data && data.count);
        if (!shown) throw new Error("counter had no count");
        lbl.textContent = unique ? "VISITORS" : "PAGE VIEWS";
        num.textContent = shown;
      })
      .catch(function (err) {
        num.textContent = "--";
        if (global.console) console.warn("visitor counter:", err && err.message);
      });
  }
})(window);
