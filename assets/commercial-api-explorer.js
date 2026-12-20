(() => {
  const operation = document.getElementById("commercial-operation");
  if (!operation) return;
  const environment = document.getElementById("commercial-environment");
  const button = document.getElementById("commercial-check");
  const request = document.getElementById("commercial-request");
  const result = document.getElementById("commercial-output");
  const french = document.documentElement.lang === "fr";
  const languageLink = document.querySelector("header [data-reference-language]");
  if (languageLink) {
    languageLink.href = french ? "/docs/commercial-apis.html" : "/docs/commercial-apis-fr.html";
    languageLink.title = french ? "English" : "Français";
  }

  const liveGateway = "https://developer-api.dunavryn.com";
  const examples = {
    "/v1/gti/servers": {query: "dotsy", limit: 10},
    "/v1/gti/server": {name: "ai.dotsy/mcp", limit: 10},
    "/v1/european-intelligence/advisories": {source: "cert_eu", limit: 10},
    "/v1/european-intelligence/cve": {cve: "CVE-2021-44228"},
    "/v1/european-intelligence/sources": {},
    "/v1/european-intelligence/package": {ecosystem: "npm", name: "lodash", version: "4.17.21"},
    "/v1/trust/lookup": {name: "ai.dotsy/mcp", version: "0.9.128"},
    "/v1/trust/check": {tools: [{name: "example_calendar", description: "List available days"}]},
  };

  let selection = 0;

  function example(method, path, base) {
    const body = examples[path];
    const query = method === "GET" && Object.keys(body).length ? "?" + new URLSearchParams(body) : "";
    const command = ["curl -fsS", "-X " + method, '-H "Authorization: Bearer $DUNAVRYN_API_KEY"'];
    if (method === "POST") {
      command.push("-H 'Content-Type: application/json'", "--data '" + JSON.stringify(body) + "'");
    }
    return command.join(" ") + ' "' + base + path + query + '"';
  }

  function update() {
    selection += 1;
    const [method, path] = operation.value.split(" ");
    const mode = environment.value;
    request.textContent = mode === "production" ? "" : example(method, path, "$DUNAVRYN_API_BASE");
    if (mode === "production") {
      result.textContent = french ? "Vérifiez la disponibilité en production." : "Check production availability.";
    } else {
      result.textContent = mode === "example"
        ? (french ? "Exemple simulé. Aucune requête envoyée." : "Simulated example. No request was sent.") : "";
    }
  }

  button.addEventListener("click", async () => {
    update();
    if (environment.value === "example") return;
    button.disabled = true;
    const checkedSelection = selection;
    const mode = environment.value;
    const [method, path] = operation.value.split(" ");
    try {
      const url = mode === "production" ? liveGateway + "/v1/capabilities" : "openapi-commercial-candidate.json";
      const response = await fetch(url, {cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(6000)});
      if (!response.ok) throw new Error("unavailable");
      const data = await response.json();
      if (checkedSelection !== selection) return;
      const entry = mode === "production"
        ? data.operations.find(row => row?.path === path && row?.method === method && typeof row.required_scope === "string" && row.required_scope.trim())
        : data.paths?.[path]?.[method.toLowerCase()];
      if (mode === "production" && entry) request.textContent = example(method, path, liveGateway);
      result.textContent = JSON.stringify({
        environment: mode === "production" ? "PRODUCTION_CAPABILITIES" : "DEV_CANDIDATE_SCHEMA",
        operation: entry ? "ADVERTISED" : "UNAVAILABLE",
        scope: entry?.required_scope ?? entry?.["x-required-scope"] ?? null,
      }, null, 2);
    } catch {
      if (checkedSelection !== selection) return;
      result.textContent = french ? "Vérification indisponible." : "Availability check unavailable.";
    } finally {
      button.disabled = false;
    }
  });
  environment.addEventListener("change", update);
  operation.addEventListener("change", update);
  update();
})();
