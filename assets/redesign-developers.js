"use strict";

const french = document.documentElement.lang === "fr";
const text = (en, fr) => french ? fr : en;

const endpoint = "/v1/assessments/mcp/tools";
const tool = {name: "quote", description: "Calculate a synthetic rental quote"};
const payload = JSON.stringify({tools: [tool]});
const examples = {
  curl: [
    'curl --fail-with-body "$ATS_BASE_URL' + endpoint + '" \\',
    '  -H "Authorization: Bearer $ATS_API_KEY" \\',
    "  -H 'Content-Type: application/json' \\",
    "  --data '" + payload + "'"
  ].join("\n"),
  python: [
    "import os",
    "import requests",
    "",
    'response = requests.post(os.environ["ATS_BASE_URL"] + "' + endpoint + '",',
    '    headers={"Authorization": "Bearer " + os.environ["ATS_API_KEY"]},',
    "    json=" + payload + ", timeout=15)",
    "response.raise_for_status()",
    "print(response.json())"
  ].join("\n"),
  javascript: [
    "const { ATS_BASE_URL, ATS_API_KEY } = process.env;",
    'const response = await fetch(ATS_BASE_URL + "' + endpoint + '", {',
    '  method: "POST",',
    '  headers: { Authorization: "Bearer " + ATS_API_KEY, "Content-Type": "application/json" },',
    "  body: JSON.stringify(" + payload + "),",
    "  signal: AbortSignal.timeout(15000)",
    "});",
    "if (!response.ok) throw new Error(String(response.status));",
    "console.log(await response.json());"
  ].join("\n")
};

const sample = document.querySelector("[data-code-example]");
if (sample) {
  const language = sample.querySelector("select");
  const code = sample.querySelector("code");
  const status = sample.querySelector("[role=status]");
  const show = () => {
    code.textContent = examples[language.value];
    status.textContent = "";
  };
  language.addEventListener("change", show);
  sample.querySelector("button").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      status.textContent = text("Copied.", "Copié.");
    } catch {
      status.textContent = text("Select and copy the code from the example.", "Sélectionnez et copiez le code de l’exemple.");
    }
  });
  show();
}

const changedTool = { ...tool, description: "Calculate a synthetic rental quote for a specified time period" };
const initialFingerprint = "8272b8b493327d0c2dab8ecccec9a8ff7e7650b459fe669a8b4d636f795b7fbe";
const changedFingerprint = "b59810aabb7fef389952014b00794f3976c91de0ce99b2b412662ed08bfa1465";

function assessmentExample(path, changed) {
  return {
    method: "POST",
    path,
    body: changed ? { tools: [changedTool], baseline: { quote: initialFingerprint } } : { tools: [tool] },
    response: {
      fingerprints: { quote: changed ? changedFingerprint : initialFingerprint },
      drift: changed ? { added: [], removed: [], modified: ["quote"] } : null,
      findings: [],
      status: changed ? "review_required" : "no_observed_indicators",
      limitations: "Illustrative metadata-only response."
    }
  };
}

function packageExample(alternate) {
  const identity = { ecosystem: "npm", name: "@example/quote", version: alternate ? "1.2.4" : "1.2.3" };
  return {
    method: "POST",
    path: "/v1/assessments/package",
    body: identity,
    response: { identity, state: alternate ? "ERROR" : "UNKNOWN", coverage: "INCOMPLETE", findings: [], evidence: null }
  };
}

function cveExample(alternate) {
  const cve = alternate ? "CVE-2025-6514" : "CVE-2025-66414";
  const sources = Object.fromEntries(["nvd", "kev", "epss"].map(source => [source, {
    state: "ERROR", coverage: "INCOMPLETE", records: [], findings: [], evidence: null,
    source_status: { source, availability: "UNAVAILABLE", checked_at: "2026-01-01T00:00:00Z", cached: false }
  }]));
  return { method: "GET", path: `/v1/intelligence/cve/${cve}`, response: { cve, sources, coverage: "INCOMPLETE" } };
}

function renderExample(panel, selected, request, response, result) {
  const status = panel.querySelector("[role=status]");
  function reset() {
    const example = selected();
    request.textContent = `${example.method} ${example.path}`
      + (example.body ? `\n\n${JSON.stringify(example.body, null, 2)}` : "");
    if (result) result.hidden = true;
    response.textContent = "";
    status.textContent = "";
  }
  panel.querySelectorAll("select").forEach(control => control.addEventListener("change", reset));
  panel.querySelector("button").addEventListener("click", () => {
    response.textContent = JSON.stringify(selected().response, null, 2);
    if (result) result.hidden = false;
    status.textContent = text("Illustrative response. No API call was made.", "Réponse illustrative. Aucun appel API n’a été effectué.");
  });
  reset();
}

const playground = document.querySelector("[data-playground]");
if (playground) {
  const scenario = playground.querySelector("#sandbox-scenario");
  renderExample(playground, () => assessmentExample(endpoint, scenario.value === "changed"),
    playground.querySelector("[data-example-request]"), playground.querySelector("[data-example-response]"),
    playground.querySelector("[data-example-result]"));
}

const engines = document.querySelector("[data-three-engine]");
if (engines) {
  const engine = engines.querySelector("#engine-choice");
  const scenario = engines.querySelector("#engine-case");
  const examplesByOperation = {
    signal: changed => assessmentExample(endpoint, changed),
    semantic: changed => assessmentExample("/v1/semantic/analyze", changed),
    package: packageExample,
    intelligence: cveExample
  };
  renderExample(engines, () => examplesByOperation[engine.value](scenario.value === "risk"),
    engines.querySelector("[data-engine-input]"), engines.querySelector("[data-engine-output]"));
}

const engagement = document.querySelector("[data-engagement]");
if (engagement) {
  const selection = engagement.querySelector("select");
  const options = [...engagement.querySelectorAll("[data-engagement-option]")];
  const show = () => {
    options.forEach(option => { option.hidden = option.dataset.engagementOption !== selection.value; });
    const target = options.find(option => !option.hidden);
    engagement.querySelector("[role=status]").textContent = target.querySelector("h3").textContent;
  };
  selection.addEventListener("change", show);
  show();
}
