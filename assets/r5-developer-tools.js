"use strict";
document.querySelectorAll("[data-r5-copy]").forEach(button => button.addEventListener("click", async () => {
  const panel = button.closest(".r5-command");
  const code = panel.querySelector("code");
  const status = panel.querySelector("[role=status]");
  const fr = document.documentElement.lang === "fr";
  try { await navigator.clipboard.writeText(code.textContent); status.textContent = fr ? "Copié." : "Copied."; }
  catch { const range = document.createRange(); range.selectNodeContents(code); window.getSelection().removeAllRanges(); window.getSelection().addRange(range); status.textContent = fr ? "Copiez le texte sélectionné." : "Copy the selected text."; }
}));
