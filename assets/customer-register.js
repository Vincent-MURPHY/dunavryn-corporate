"use strict";
(() => {
  const fr = new URLSearchParams(location.search).get("lang") === "fr";
  if (fr) {
    document.documentElement.lang = "fr";
    document.title = "Inscription | DUNAVRYN";
    const switcher = document.querySelector("header .lang-switch");
    switcher.href = "/register/";
    switcher.lang = "en";
    switcher.hreflang = "en";
    switcher.setAttribute("aria-label", "English");
    switcher.textContent = "EN";
    document.querySelectorAll("[data-fr]").forEach(node => { node.textContent = node.dataset.fr; });
  }
  const register = document.getElementById("register-form");
  const verify = document.getElementById("verify-form");
  const status = document.getElementById("status");
  const regButton = document.getElementById("register-submit");
  const verifyButton = document.getElementById("verify-submit");
  let challenge = null;
  let expireAt = 0;
  let sandboxReady = false;
  const step = name => {
    document.querySelectorAll(".reg-progress li").forEach(item => item.removeAttribute("aria-current"));
    document.getElementById("step-" + name).setAttribute("aria-current", "step");
  };
  const message = (text, error = false) => {
    status.textContent = text;
    status.className = "status " + (error ? "error" : "success");
  };
  const unavailable = fr ? "Inscription Sandbox momentanément indisponible." : "Sandbox registration is currently unavailable.";
  const options = {mode: "same-origin", credentials: "omit", cache: "no-store", redirect: "error"};
  const submit = async (path, body) => {
    if (!sandboxReady) throw Error(unavailable);
    const response = await fetch(path, {
      ...options,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000)
    });
    let result;
    try { result = await response.json(); } catch { result = {}; }
    if (!response.ok) {
      if (response.status === 429) throw Error(fr ? "Trop de tentatives. Réessayez plus tard." : "Too many attempts. Please try again later.");
      if (response.status === 503) throw Error(unavailable);
      if (response.status === 400 && path.endsWith("/verify-email")) throw Error(fr ? "Code invalide ou expiré." : "Invalid or expired code.");
      throw Error(fr ? "Demande non aboutie. Vérifiez les champs ou réessayez." : "Request not completed. Check the fields and retry.");
    }
    return result;
  };
  register.addEventListener("submit", async event => {
    event.preventDefault();
    const products = [...register.querySelectorAll('input[name="products"]:checked')].map(node => node.value);
    if (regButton.disabled) return;
    if (!products.length) {
      message(fr ? "Sélectionnez au moins une fonctionnalité." : "Select at least one capability.", true);
      return;
    }
    regButton.disabled = true;
    message(fr ? "Envoi du code en cours…" : "Sending verification code…");
    try {
      const email = document.getElementById("email").value.trim();
      const result = await submit("/v1/customers/register", {
        first_name: document.getElementById("first").value.trim(),
        last_name: document.getElementById("last").value.trim(),
        organisation_name: document.getElementById("company").value.trim(),
        email,
        products
      });
      if (!/^[a-f0-9]{64}$/.test(result.challenge || "")) throw Error(fr ? "Réponse du serveur invalide." : "Unexpected server response.");
      challenge = result.challenge;
      expireAt = Date.now() + 600000;
      register.hidden = true;
      document.getElementById("otp-recipient").textContent = fr ? "Code envoyé à " + email : "Code sent to " + email;
      verify.reset();
      verify.hidden = false;
      step("verify");
      document.getElementById("otp").focus();
      message(fr ? "Code envoyé. Vérifiez votre messagerie." : "Code sent. Check your email.");
    } catch (error) {
      message(error.message || (fr ? "Connexion impossible." : "Could not connect."), true);
    } finally { regButton.disabled = false; }
  });
  verify.addEventListener("submit", async event => {
    event.preventDefault();
    if (!challenge || Date.now() >= expireAt) {
      message(fr ? "Code expiré. Revenez aux coordonnées." : "Code expired. Return to your organisation details.", true);
      return;
    }
    if (verifyButton.disabled) return;
    verifyButton.disabled = true;
    try {
      const result = await submit("/v1/customers/verify-email", {
        challenge, code: document.getElementById("otp").value.trim()
      });
      if (result.status !== "pending_approval") throw Error(fr ? "Réponse du serveur invalide." : "Unexpected server response.");
      challenge = null;
      verify.reset();
      register.reset();
      document.getElementById("otp-recipient").textContent = "";
      verify.hidden = true;
      document.getElementById("approval-panel").hidden = false;
      step("approval");
      document.getElementById("approval-title").focus();
      message(fr ? "Adresse vérifiée. Votre demande est enregistrée et en attente de validation. Aucun accès API n’a été activé." :
        "Email verified. Your request is recorded and awaiting approval. No API access has been activated.");
    } catch (error) {
      message(error.message || (fr ? "Vérification impossible." : "Verification failed."), true);
    } finally { verifyButton.disabled = false; }
  });
  document.getElementById("start-over").addEventListener("click", () => {
    if (verifyButton.disabled) return;
    challenge = null;
    expireAt = 0;
    verify.reset();
    verify.hidden = true;
    register.hidden = false;
    step("details");
    status.textContent = "";
    document.getElementById("email").focus();
  });
  (async () => {
    try {
      const health = await fetch("/health", {...options, signal: AbortSignal.timeout(8000)});
      if (!health.ok || !health.headers.get("content-type")?.includes("application/json")) throw Error(unavailable);
      const marker = await health.json();
      if (marker.status !== "ok" || marker.environment !== "sandbox") throw Error(unavailable);
      sandboxReady = true;
      register.hidden = false;
    } catch {
      message(unavailable, true);
    }
  })();
})();
