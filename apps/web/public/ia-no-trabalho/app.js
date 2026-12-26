// IA no Trabalho — checkout Kiwify + Pixel da Meta com consentimento (LGPD)
(function () {
  var CHECKOUT = "https://pay.kiwify.com.br/llip5jC";
  var PIXEL = "361049619769241";
  var CONSENT_KEY = "ia-no-trabalho-lgpd";

  document.querySelectorAll("[data-buy]").forEach(function (a) {
    a.href = CHECKOUT + window.location.search;
    a.addEventListener("click", function () {
      if (window.fbq) window.fbq("track", "InitiateCheckout");
    });
  });

  function loadPixel() {
    if (window.fbq) return;
    var n = (window.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    });
    if (!window._fbq) window._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = "2.0";
    n.queue = [];
    var t = document.createElement("script");
    t.async = true;
    t.src = "https://connect.facebook.net/en_US/fbevents.js";
    var s = document.getElementsByTagName("script")[0];
    s.parentNode.insertBefore(t, s);
    window.fbq("init", PIXEL);
    window.fbq("track", "PageView");
  }

  var box = document.getElementById("lgpd");
  var consent = null;
  try {
    consent = window.localStorage.getItem(CONSENT_KEY);
  } catch (e) {}
  if (consent === "1") {
    loadPixel();
  } else if (consent !== "0" && box) {
    box.hidden = false;
  }
  if (box) {
    box.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        try {
          window.localStorage.setItem(CONSENT_KEY, b.dataset.ok);
        } catch (e) {}
        box.hidden = true;
        if (b.dataset.ok === "1") loadPixel();
      });
    });
  }
})();
