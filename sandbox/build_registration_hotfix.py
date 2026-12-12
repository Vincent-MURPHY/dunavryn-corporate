"""Apply the shared registration result to the existing Sandbox registration page."""

import argparse
from pathlib import Path


PORTAL = "https://ats-customer-portal-308629595069.europe-west1.run.app/"
SCRIPT = '<script defer src="/assets/customer-register.js?v=sandbox-redesign"></script>'
RESULT = '<script defer src="/assets/customer-registration-result.js?v=r2-customer-status"></script>'


def replace_once(content, before, after):
    if content.count(before) != 1:
        raise ValueError(f"Unexpected Sandbox registration baseline at {before[:40]!r}")
    return content.replace(before, after)


def render(html, script):
    html = replace_once(html, SCRIPT, RESULT + SCRIPT.replace("sandbox-redesign", "r2-customer-status"))
    html = replace_once(
        html, '<p id="status"',
        f'<p id="customer-admin-link-container" hidden><a id="customer-admin-link" href="{PORTAL}" '
        'data-fr="Accéder à l’administration client">Sign in to customer administration</a></p>\n<p id="status"',
    )
    script = replace_once(script, "        products\n", '        products, locale: fr ? "fr" : "en"\n')
    script = replace_once(
        script,
        '      if (result.status !== "pending_approval") throw Error(fr ? "Réponse du serveur invalide." : "Unexpected server response.");',
        "      const outcome = window.dunavrynRegistrationResult(result, fr);",
    )
    script = replace_once(script, '''      document.getElementById("approval-panel").hidden = false;
      step("approval");
      document.getElementById("approval-title").focus();
      message(fr ? "Adresse vérifiée. Votre demande est enregistrée et en attente de validation. Aucun accès API n’a été activé." :
        "Email verified. Your request is recorded and awaiting approval. No API access has been activated.");''', '''      document.getElementById("approval-panel").hidden = !outcome.pending;
      step("approval");
      if (outcome.pending) document.getElementById("approval-title").focus();
      if (outcome.approved) {
        const link = document.getElementById("customer-admin-link");
        const destination = new URL(link.href);
        destination.searchParams.set("lang", fr ? "fr" : "en");
        link.href = destination.href;
        document.getElementById("customer-admin-link-container").hidden = false;
        link.focus();
      }
      message(outcome.message);''')
    return html, script


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for argument in ("html", "script", "output"):
        parser.add_argument(argument, type=Path)
    args = parser.parse_args()
    html, script = render(args.html.read_text(), args.script.read_text())
    paths = {"register/index.html": html, "assets/customer-register.js": script}
    for name, content in paths.items():
        path = args.output / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content)
