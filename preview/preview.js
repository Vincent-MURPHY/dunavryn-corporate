let baseline = null;
const status = document.getElementById("status");
const result = document.getElementById("result");
async function assess(compare) {
  result.textContent = "";
  if (compare && !baseline) { status.textContent = "Establish a baseline first."; return; }
  try {
    const tools = JSON.parse(document.getElementById("tools").value);
    const body = JSON.stringify({tools, baseline: compare ? baseline : null});
    if (new TextEncoder().encode(body).length > 32768) throw new Error("Inventory exceeds 32 KB");
    status.textContent = "Requesting live ATS assessment...";
    const response = await fetch("https://api.dunavryn.com/v1/assessments/mcp/tools", {method:"POST", headers:{"Content-Type":"application/json"}, body, signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw new Error("API returned HTTP " + response.status);
    const data = await response.json();
    if (!data.fingerprints || !data.status) throw new Error("Unexpected API response");
    if (!compare) baseline = data.fingerprints;
    status.textContent = "Live assessment received.";
    result.textContent = JSON.stringify(data,null,2);
  } catch (e) { status.textContent = "Assessment unavailable: " + e.message + ". No simulated result is displayed."; }
}
document.getElementById("baseline").addEventListener("click",()=>assess(false));
document.getElementById("compare").addEventListener("click",()=>assess(true));
