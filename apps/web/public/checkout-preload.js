// Pré-carregamento do checkout transparente: só age na rota /comprar.
// Começa SDK do Mercado Pago + config pública em paralelo com o bundle do
// site, para o formulário de cartão já estar montado quando o cliente clicar.
(function () {
  if (location.pathname !== "/comprar") return;
  var hosts = [
    "https://sdk.mercadopago.com",
    "https://api.mercadopago.com",
    "https://http2.mlstatic.com",
    "https://secure-fields.mercadopago.com",
    "https://ederson-agencia-api.onrender.com"
  ];
  hosts.forEach(function (href) {
    var pre = document.createElement("link");
    pre.rel = "preconnect";
    pre.href = href;
    pre.crossOrigin = "anonymous";
    document.head.appendChild(pre);
    var dns = document.createElement("link");
    dns.rel = "dns-prefetch";
    dns.href = href;
    document.head.appendChild(dns);
  });
  var sdk = document.createElement("script");
  sdk.src = "https://sdk.mercadopago.com/js/v2";
  sdk.async = true;
  document.head.appendChild(sdk);
  window.__checkoutConfigPromise = fetch(
    "https://ederson-agencia-api.onrender.com/public/product/checkout/config",
    { headers: { accept: "application/json" } }
  )
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (cfg) {
      if (cfg && cfg.publicKey) {
        try { sessionStorage.setItem("co_public_key", cfg.publicKey); } catch (e) {}
      }
      return cfg;
    })
    .catch(function () { return null; });
})();
