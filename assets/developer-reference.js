"use strict";
(() => {
  const switcher = document.querySelector("header [data-reference-language]");
  if (switcher) {
    const alternate = document.querySelector(`link[rel="alternate"][hreflang="${switcher.lang}"]`);
    if (alternate) switcher.setAttribute("href", new URL(alternate.href).pathname);
  }

  const explorer = document.getElementById("swagger-ui");
  if (!explorer) return;

  const showUnavailable = () => { explorer.textContent = explorer.dataset.unavailable; };
  if (!window.SwaggerUIBundle) {
    showUnavailable();
    return;
  }

  fetch(`openapi.json?v=${explorer.dataset.contractVersion}`, { credentials: "omit" })
    .then(response => {
      if (!response.ok) throw new Error("OpenAPI download failed");
      return response.json();
    })
    .then(contract => window.SwaggerUIBundle({
      spec: { ...contract, servers: [{ url: "https://developer-api.dunavryn.com" }] },
      dom_id: "#swagger-ui",
      supportedSubmitMethods: [],
      tryItOutEnabled: false,
      persistAuthorization: false,
      validatorUrl: null,
      deepLinking: true,
      docExpansion: "list"
    }))
    .catch(showUnavailable);
})();
