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
    path: function (p) {
      return p.replace(/\/index\.html$/, "/");
    }
  };

  var tag = document.createElement("script");
  tag.async = true;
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

  /* Home-page counter: the site-wide total since counting began. */
  var box = document.getElementById("visitors");
  if (box) {
    fetch(base + "/counter/TOTAL.json")
      .then(function (r) { return r.json(); })
      .then(function (data) {
        /* Unique visitors when GoatCounter reports them, else page views. */
        var unique = data && data.count_unique;
        var shown = unique || (data && data.count);
        if (!shown) return;
        box.querySelector(".lbl").textContent = unique ? "VISITORS" : "PAGE VIEWS";
        box.querySelector("b").textContent = shown;
        box.hidden = false;
      })
      .catch(function () {});
  }
})(window);
