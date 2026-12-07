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

const playground = document.querySelector("[data-playground]");
if (playground) {
  const scenario = playground.querySelector("select");
  const request = playground.querySelector("[data-example-request]");
  const response = playground.querySelector("[data-example-response]");
  const status = playground.querySelector("[role=status]");
  const responseBlock = playground.querySelector("[data-example-result]");
  const reset = () => {
    const changed = scenario.value === "changed";
    const body = changed ? {
      tools: [{...tool, description: "Calculate a synthetic rental quote for a specified time period"}],
      baseline: {quote: "8272b8b493327d0c2dab8ecccec9a8ff7e7650b459fe669a8b4d636f795b7fbe"}
    } : {tools: [tool]};
    request.textContent = "POST " + endpoint + "\n\n" + JSON.stringify(body, null, 2);
    responseBlock.hidden = true;
    status.textContent = "";
  };
  scenario.addEventListener("change", reset);
  playground.querySelector("button").addEventListener("click", () => {
    const changed = scenario.value === "changed";
    response.textContent = JSON.stringify({
      status: changed ? "review_required" : "no_observed_indicators",
      drift: changed ? {added: [], removed: [], modified: ["quote"]} : null,
      findings: [],
      limitations: text("Synthetic metadata assessment example.", "Exemple d’évaluation de métadonnées synthétiques.")
    }, null, 2);
    responseBlock.hidden = false;
    status.textContent = text("Simulated response ready.", "Réponse simulée disponible.");
  });
  reset();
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
