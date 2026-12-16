"use strict";
(() => {
  const switcher = document.querySelector("header [data-reference-language]");
  if (switcher) {
    const alternate = document.querySelector(`link[rel="alternate"][hreflang="${switcher.lang}"]`);
    if (alternate) switcher.setAttribute("href", new URL(alternate.href).pathname);
  }

  const explorer = document.getElementById("swagger-ui");
  if (!explorer) return;

  const fetchContract = () => fetch(`openapi.json?v=${explorer.dataset.contractVersion}`, { credentials: "omit" })
    .then(response => {
      if (!response.ok) throw new Error("OpenAPI download failed");
      return response.json();
    });
  const renderExplorer = contract => window.SwaggerUIBundle({
    spec: { ...contract, servers: [{ url: "https://developer-api.dunavryn.com" }] },
    dom_id: "#swagger-ui",
    supportedSubmitMethods: [],
    tryItOutEnabled: false,
    persistAuthorization: false,
    validatorUrl: null,
    deepLinking: true,
    docExpansion: "list"
  });

  const control = document.getElementById("swagger-load-control");
  // Previously cached pages already load Swagger in the document head.
  if (!control) {
    const showUnavailable = () => { explorer.textContent = explorer.dataset.unavailable; };
    if (window.SwaggerUIBundle) fetchContract().then(renderExplorer).catch(showUnavailable);
    else showUnavailable();
    return;
  }

  const button = document.getElementById("swagger-load");
  const status = document.getElementById("swagger-status");
  const vendor = "https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14/";

  function loadAsset(file, integrity) {
    if (document.querySelector(`[data-swagger-asset="${file}"]`)) return;

    const stylesheet = file.endsWith(".css");
    const asset = document.createElement(stylesheet ? "link" : "script");
    asset.dataset.swaggerAsset = file;
    asset.integrity = integrity;
    asset.crossOrigin = "anonymous";
    if (stylesheet) {
      asset.rel = "stylesheet";
      asset.href = vendor + file;
    } else {
      asset.src = vendor + file;
    }

    return new Promise((resolve, reject) => {
      asset.addEventListener("load", resolve, { once: true });
      asset.addEventListener("error", () => {
        asset.remove();
        reject(new Error(`Swagger asset unavailable: ${file}`));
      }, { once: true });
      document.head.append(asset);
    });
  }

  async function loadExplorer(focus) {
    if (button.disabled || control.hidden) return;
    button.disabled = true;
    status.textContent = status.dataset.loading;

    const [stylesheet, bundle, contract] = await Promise.allSettled([
      loadAsset("swagger-ui.css", "sha384-wxLW6kwyHktdDGr6Pv1zgm/VGJh99lfUbzSn6HNHBENZlCN7W602k9VkGdxuFvPn"),
      loadAsset("swagger-ui-bundle.js", "sha384-wmyclcVGX/WhUkdkATwhaK1X1JtiNrr2EoYJ+diV3vj4v6OC5yCeSu+yW13SYJep"),
      fetchContract()
    ]);
    try {
      if ([stylesheet, bundle, contract].some(result => result.status === "rejected")) {
        throw new Error("Swagger explorer unavailable");
      }
      renderExplorer(contract.value);
      status.textContent = status.dataset.ready;
      control.hidden = true;
      if (focus && document.activeElement === document.body) explorer.focus();
    } catch {
      status.textContent = explorer.dataset.unavailable;
      button.disabled = false;
      if (focus && document.activeElement === document.body) button.focus();
    }
  }

  button.addEventListener("click", () => loadExplorer(document.activeElement === button));
  control.hidden = false;
  const followDeepLink = () => {
    if (window.location.hash.startsWith("#/")) loadExplorer(false);
  };
  window.addEventListener("hashchange", followDeepLink);
  followDeepLink();
})();
