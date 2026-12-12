"use strict";
(() => {
  const fr = new URLSearchParams(location.search).get("lang") === "fr";
  const config = window.__DUNAVRYN_RUNTIME__;
  const legacyProductionHost = "ats-customer-registration-l45uyg7y7a-ew.a.run.app";
  const staticProduction = config?.environment === "public-production-pages"
    && ["https://dunavryn.com", "https://www.dunavryn.com"].includes(location.origin)
    && config.registrationOrigin === "https://" + legacyProductionHost;
  const registrationOrigin = staticProduction ? config.registrationOrigin : "";
  if (fr) {
    document.documentElement.lang = "fr";
    document.title = "Inscription | DUNAVRYN";
    document.querySelectorAll("[data-fr]").forEach(node => { node.textContent = node.dataset.fr; });
  }
  const register = document.getElementById("register-form");
  const verify = document.getElementById("verify-form");
  const status = document.getElementById("status");
  const approvalGuidance = document.getElementById("approval-guidance");
  const adminLink = document.getElementById("customer-admin-link");
  const portalLink = document.getElementById("customer-portal-sign-in");
  const showRegistration = document.getElementById("show-registration");
  const regButton = document.getElementById("register-submit");
  const verifyButton = document.getElementById("verify-submit");
  const resendButton = document.getElementById("resend-code");
  let details;
  let challenge = null;
  let expireAt = 0;
  if (portalLink) {
    const destination = new URL(portalLink.href);
    destination.searchParams.set("lang", fr ? "fr" : "en");
    portalLink.href = destination.href;
  }
  showRegistration?.addEventListener("click", () => {
    register.hidden = false;
    showRegistration.hidden = true;
    document.getElementById("first").focus();
  });
  const message = (text, error = false) => {
    status.textContent = text;
    status.className = "status " + (error ? "error" : "success");
  };
  const submit = async (path, body) => {
    const response = await fetch(registrationOrigin + path, {
      method: "POST",
      mode: staticProduction ? "cors" : "same-origin",
      credentials: staticProduction ? "omit" : "same-origin",
      cache: "no-store",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000)
    });
    let result;
    try { result = await response.json(); } catch { result = {}; }
    if (!response.ok) {
      if (response.status === 429) throw Error(fr ? "Trop de tentatives. Réessayez plus tard." : "Too many attempts. Please try again later.");
      if (response.status === 503) throw Error(fr ? "Inscription momentanément indisponible." : "Registration is currently unavailable.");
      if (response.status === 400) throw Error(fr ? "Code invalide ou expiré." : "Invalid or expired code.");
      throw Error(fr ? "Demande non aboutie. Vérifiez les champs ou réessayez." : "Request not completed. Check the fields and retry.");
    }
    return result;
  };
  const sendCode = async () => {
    regButton.disabled = true;
    if (resendButton) resendButton.disabled = true;
    message(fr ? "Envoi du code en cours…" : "Sending verification code…");
    try {
      const result = await submit("/v1/customers/register", details);
      if (!/^[a-f0-9]{64}$/.test(result.challenge || "")) {
        throw Error(fr ? "Réponse du serveur invalide." : "Unexpected server response.");
      }
      challenge = result.challenge;
      expireAt = Date.now() + 600000;
      register.hidden = true;
      verify.hidden = false;
      const otp = document.getElementById("otp");
      otp.value = "";
      otp.focus();
      message(fr ? "Code envoyé. Vérifiez votre messagerie." : "Code sent. Check your email.");
    } catch (error) {
      message(error.message || (fr ? "Connexion impossible." : "Could not connect."), true);
    } finally {
      regButton.disabled = false;
      if (resendButton) resendButton.disabled = false;
    }
  };
  register.addEventListener("submit", async event => {
    event.preventDefault();
    const products = [...register.querySelectorAll('input[name="products"]:checked')].map(node => node.value);
    if (!products.length) {
      message(fr ? "Sélectionnez au moins une fonctionnalité." : "Select at least one capability.", true);
      return;
    }
    details = {
      first_name: document.getElementById("first").value.trim(),
      last_name: document.getElementById("last").value.trim(),
      organisation_name: document.getElementById("company").value.trim(),
      email: document.getElementById("email").value.trim(),
      products,
      locale: fr ? "fr" : "en"
    };
    await sendCode();
  });
  resendButton?.addEventListener("click", async () => {
    if (details) await sendCode();
  });
  verify.addEventListener("submit", async event => {
    event.preventDefault();
    if (!challenge || Date.now() >= expireAt) {
      message(fr ? "Code expiré. Demandez un nouveau code." : "Code expired. Request a new code.", true);
      return;
    }
    verifyButton.disabled = true;
    try {
      const result = await submit("/v1/customers/verify-email", {
        challenge, code: document.getElementById("otp").value.trim()
      });
      challenge = null;
      verify.hidden = true;
      const outcome = window.dunavrynRegistrationResult(result, fr);
      message(outcome.message);
      if (outcome.approved) {
        approvalGuidance.hidden = true;
        const destination = new URL(adminLink.href);
        destination.searchParams.set("lang", fr ? "fr" : "en");
        adminLink.href = destination.href;
      }
    } catch (error) {
      message(error.message || (fr ? "Vérification impossible." : "Verification failed."), true);
    } finally { verifyButton.disabled = false; }
  });
})();
