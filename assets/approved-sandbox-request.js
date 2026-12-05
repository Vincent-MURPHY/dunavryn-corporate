(() => {
  const request = document.getElementById("sandbox-request");
  const verify = document.getElementById("sandbox-verify");
  const status = document.getElementById("sandbox-status");
  const fr = document.documentElement.lang === "fr";
  const api = "https://ats-customer-registration-l45uyg7y7a-ew.a.run.app";
  let challenge;
  async function submit(path, body) {
    const response = await fetch(api + "/v1/customers/sandbox/" + path, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error("Request rejected");
    return response.json();
  }
  function bind(form, handler) {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const button = form.querySelector("button");
      button.disabled = true;
      status.textContent = "";
      try {
        await handler();
      } catch {
        status.textContent = fr ? "Demande non aboutie. Vérifiez vos informations et réessayez." : "Request unsuccessful. Check your details and try again.";
      } finally {
        button.disabled = false;
      }
    });
  }
  bind(request, async () => {
    const result = await submit("request", {email: document.getElementById("sandbox-email").value});
    challenge = result.challenge;
    verify.hidden = false;
    document.getElementById("sandbox-code").focus();
    status.textContent = fr ? "Si votre demande est approuvée, vous recevrez un code." : "If your request is approved, you will receive a code.";
  });
  bind(verify, async () => {
    const result = await submit("verify", {challenge, code: document.getElementById("sandbox-code").value});
    if (result.status !== "inactive" || typeof result.api_key !== "string") throw new Error("Invalid response");
    document.getElementById("sandbox-key").value = result.api_key;
    document.getElementById("sandbox-result").hidden = false;
    verify.reset();
    verify.hidden = true;
    request.hidden = true;
    challenge = undefined;
    status.textContent = fr ? "Copiez votre clé. Elle est inactive." : "Copy your key. It is inactive.";
  });
})();
