/* Clickjacking guard. This static host cannot send X-Frame-Options or a
   frame-ancestors header, so when another site loads this page inside a
   frame, hide it (so it cannot be used as a disguised overlay) and try to
   break out to the real page. Browsers often block the break-out, which is
   why hiding comes first. */
(function () {
  "use strict";
  var framed;
  try {
    framed = window.top !== window.self;
  } catch (e) {
    framed = true;
  }
  if (!framed) return;
  document.documentElement.style.display = "none";
  try {
    window.top.location.replace(window.self.location.href);
  } catch (e) {}
})();
