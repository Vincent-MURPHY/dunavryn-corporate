(() => {
  "use strict";

  const root = document.querySelector("[data-ywh-launcher]");
  if (!root) return;

  const fr = document.documentElement.lang === "fr";
  const t = (en, french) => fr ? french : en;

  const scenarios = [
    {
      title:t("Something Fishy, Finn!","Il y a anguille sous roche, Finn !"),
      tab:t("New release","Nouvelle version"),
      deployment:t("On-prem · v1.4.0","Sur site · v1.4.0"),
      event:"v1.5.0",
      detect:t(
        "DUNAVRYN detects a new external MCP release. The bank's pinned version remains unchanged.",
        "DUNAVRYN détecte une nouvelle version externe du MCP. La version déployée par la banque reste inchangée."
      ),
      investigate:t(
        "Historical fingerprints, modified dependencies, new tool capabilities and potential CVE exposure are correlated before an upgrade.",
        "Les empreintes historiques, les dépendances modifiées, les nouvelles capacités et les expositions potentielles aux CVE sont corrélées avant toute mise à niveau."
      ),
      report:t(
        "Deployed: 1.4.0\nNew release: 1.5.0\nFingerprint: changed\nModified dependencies: 2\nPotential CVE exposure: 1\nReview before upgrade.",
        "Version déployée : 1.4.0\nNouvelle version : 1.5.0\nEmpreinte : modifiée\nDépendances modifiées : 2\nExposition CVE potentielle : 1\nAnalyse avant mise à niveau."
      )
    },
    {
      title:t("The Silent Change","Le changement silencieux"),
      tab:t("Silent change","Changement silencieux"),
      deployment:t("Remote · v1.4.0","Distant · v1.4.0"),
      event:"Δ hash",
      detect:t(
        "A fresh authorised observation reveals changed tool metadata at a remote MCP endpoint despite an unchanged version number.",
        "Une nouvelle observation autorisée révèle des modifications des outils d'un serveur MCP distant malgré un numéro de version inchangé."
      ),
      investigate:t(
        "DUNAVRYN compares fingerprints, identifies semantic differences and correlates the potentially affected agents.",
        "DUNAVRYN compare les empreintes, identifie les différences sémantiques et corrèle les agents potentiellement concernés."
      ),
      report:t(
        "Version: 1.4.0\nFingerprint: changed\nDeclared tools: modified\nInvestigate remote integrity.",
        "Version : 1.4.0\nEmpreinte : modifiée\nOutils déclarés : modifiés\nVérifier l'intégrité du serveur distant."
      )
    },
    {
      title:t("Trouble in Paradise","Menace au paradis"),
      tab:t("Emerging threat","Menace émergente"),
      deployment:t("On-prem · v1.4.0","Sur site · v1.4.0"),
      event:"CVE",
      detect:t(
        "New vulnerability intelligence potentially affects a dependency of the bank's existing MCP deployment.",
        "Un nouvel avis de vulnérabilité concerne potentiellement une dépendance du MCP déjà déployé."
      ),
      investigate:t(
        "DUNAVRYN correlates the advisory with registered dependency evidence and identifies both agents as potentially affected.",
        "DUNAVRYN rapproche cet avis des dépendances recensées et identifie les deux agents comme potentiellement concernés."
      ),
      report:t(
        "Version: 1.4.0\nFingerprint: unchanged\nNew vulnerability advisory: identified\nValidate exposure and remediation.",
        "Version : 1.4.0\nEmpreinte : inchangée\nNouvel avis de vulnérabilité : identifié\nVérifier l'exposition et les mesures correctives."
      )
    }
  ];

  const dialog = document.createElement("dialog");
  dialog.className = "ywh-dialog";
  dialog.setAttribute("aria-labelledby","ywh-dialog-title");

  dialog.innerHTML = `
    <div class="ywh-toolbar">
      <span class="ywh-kicker">DUNAVRYN · ${t("THE YWH CHRONICLES","LES CHRONIQUES DE YWH")}</span>
      <div>
        <button type="button" data-full>${t("Full screen","Plein écran")}</button>
        <button type="button" data-close>${t("Close","Fermer")} ×</button>
      </div>
    </div>
    <h2 id="ywh-dialog-title">${t("Intelligence beyond the perimeter.","Le renseignement au-delà du périmètre.")}</h2>
    <div class="ywh-tabs">
      ${scenarios.map((s,i)=>`<button type="button" data-episode="${i}" aria-pressed="${i===0}">0${i+1} · ${s.tab}</button>`).join("")}
    </div>

    <svg class="ywh-scene" viewBox="0 0 760 340"
         xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
         role="img" aria-label="${t("Bank and independent intelligence observatory","Banque et observatoire indépendant")}">
      <defs>
        <radialGradient id="ywh-halo">
          <stop stop-color="#9365f5" stop-opacity=".5"/>
          <stop offset="1" stop-color="#9365f5" stop-opacity="0"/>
        </radialGradient>
      </defs>

      <rect x="8" y="10" width="435" height="320" rx="12"
            fill="#18243d" stroke="#eac38b" stroke-dasharray="4 7"/>
      <text x="22" y="30" fill="#eac38b" font-size="11">
        ${t("BANK-CONTROLLED ENVIRONMENT","ENVIRONNEMENT SOUS CONTRÔLE BANCAIRE")}
      </text>

      <path d="M35 88 L160 46 285 88Z" fill="#f3d7ab"/>
      <rect x="47" y="88" width="226" height="70" fill="#c6a181"/>
      <rect x="54" y="94" width="212" height="25" rx="3" fill="#252641"/>
      <text x="160" y="105" text-anchor="middle" fill="#eac38b" font-size="9">
        ${t("THE GREAT NATIONAL BANK","LA GRANDE BANQUE NATIONALE")}
      </text>
      <text x="160" y="115" text-anchor="middle" fill="#eac38b" font-size="8">
        ${t("OF THE PLANET YWH","DE LA PLANÈTE YWH")}
      </text>
      <g fill="#f3d7ab">
        <rect x="60" y="124" width="14" height="34"/>
        <rect x="92" y="124" width="14" height="34"/>
        <rect x="214" y="124" width="14" height="34"/>
        <rect x="246" y="124" width="14" height="34"/>
      </g>
      <path d="M143 158 V140 Q160 119 177 140 V158Z" fill="#252641"/>

      <path d="M92 205 Q190 170 345 205 M210 205 Q270 175 345 205"
            stroke="#bca9f9" fill="none" stroke-width="2" class="ywh-flow"/>

      ${[
        {x:92,name:"Finn",color:"#b5c6e8",role:t("Payments","Paiement")},
        {x:210,name:"Aoife",color:"#b99ae9",role:t("Compliance","Conformité")}
      ].map(r=>`
        <g transform="translate(${r.x} 207)">
          <g class="ywh-bob">
            <rect x="-24" y="-24" width="48" height="30" rx="12" fill="${r.color}"/>
            <rect x="-18" y="-18" width="36" height="18" rx="7" fill="#101832"/>
            <circle cx="-8" cy="-9" r="3" fill="#eac38b"/>
            <circle cx="8" cy="-9" r="3" fill="#eac38b"/>
            <rect x="-13" y="9" width="26" height="20" rx="8" fill="${r.color}"/>
          </g>
          <text y="44" text-anchor="middle" fill="#eac38b" font-size="13">${r.name}</text>
          <text y="56" text-anchor="middle" fill="#c1cce2" font-size="10">${r.role}</text>
        </g>`).join("")}

      <g transform="translate(365 205)">
        <rect x="-23" y="-25" width="46" height="48" rx="5" fill="#697ca9"/>
        <g fill="#101832">
          <rect x="-17" y="-19" width="34" height="10" rx="2"/>
          <rect x="-17" y="-5" width="34" height="10" rx="2"/>
          <rect x="-17" y="9" width="34" height="10" rx="2"/>
        </g>
        <text y="39" text-anchor="middle" fill="#edf0ff" font-size="11">MCP</text>
        <text data-deployed y="52" text-anchor="middle" fill="#a6cfff" font-size="10"/>
      </g>

      <rect x="20" y="273" width="411" height="45" rx="6" fill="#080f24" stroke="#79689c"/>
      <text x="225" y="285" text-anchor="middle" fill="#eac38b" font-size="9">
        ${t("BANK SECURITY BACK OFFICE","CENTRE DE SÉCURITÉ DE LA BANQUE")}
      </text>
      <circle cx="48" cy="299" r="10" fill="#d5a77f"/>
      <path d="M34 290 H62 M39 290 V280 H57 V290" stroke="#a99bc7" stroke-width="4"/>
      <text x="67" y="304" fill="#edf0ff" font-size="11">Paddy · ${t("CISO","RSSI")}</text>
      <rect x="183" y="291" width="86" height="20" rx="3" fill="#25345a"/>
      <text data-soc x="226" y="304" text-anchor="middle" fill="#a6cfff" font-size="9"/>
      <circle cx="294" cy="299" r="10" fill="#d5a77f"/>
      <path d="M284 297 Q282 280 294 284 Q306 280 304 297" fill="#654a55"/>
      <text x="310" y="304" fill="#edf0ff" font-size="11">Mary · ${t("Analyst","Analyste")}</text>

      <circle cx="615" cy="91" r="95" fill="url(#ywh-halo)"/>
      <circle cx="615" cy="91" r="60" stroke="#9365f5" stroke-dasharray="3 7" fill="none"/>
      <image href="assets/dunavryn-mark.svg" xlink:href="assets/dunavryn-mark.svg" x="580" y="56" width="70" height="70"/>
      <text x="615" y="155" text-anchor="middle" fill="#edf0ff" font-size="16" font-weight="bold">DUNAVRYN</text>
      <text x="615" y="172" text-anchor="middle" fill="#c5aaff" font-size="10">
        ${t("GLOBAL INTELLIGENCE","VEILLE MONDIALE")}
      </text>
      <text x="615" y="190" text-anchor="middle" fill="#c1cce2" font-size="9">
        ${t("Registries · Repositories · Threat feeds","Registres · Dépôts · Menaces")}
      </text>

      <path d="M500 220 H728" stroke="#9365f5" stroke-width="2"/>
      ${["1.2.0","1.3.0","1.4.0"].map((v,i)=>`
        <circle cx="${510+i*70}" cy="220" r="5" fill="#a6cfff"/>
        <text x="${510+i*70}" y="238" text-anchor="middle" fill="#c1cce2" font-size="10">${v}</text>
      `).join("")}
      <g data-event opacity="0">
        <circle cx="720" cy="220" r="7" fill="#ff596d" class="ywh-pulse"/>
        <text data-event-label x="720" y="238" text-anchor="middle" fill="#ff9eab" font-size="10"/>
        <path d="M720 179 L734 204 H706Z" fill="#ff596d" class="ywh-pulse"/>
        <text x="720" y="199" text-anchor="middle" fill="#fff" font-size="15">!</text>
      </g>

      <g data-analysis opacity=".35">
        <circle cx="615" cy="278" r="25" fill="url(#ywh-halo)" stroke="#9365f5"/>
        <path d="M603 282 Q597 262 615 262 Q633 262 627 282
                 M608 287 Q602 269 615 269 Q628 269 622 287"
              stroke="#a6cfff" fill="none" stroke-width="2"/>
        <text x="615" y="320" text-anchor="middle" fill="#c5aaff" font-size="11">
          ATSI · ${t("Correlation engine","Moteur de corrélation")}
        </text>
      </g>

      <path d="M269 301 H466 V258 H565" stroke="#159eea" fill="none" stroke-width="2"/>
      <text x="466" y="247" text-anchor="middle" fill="#a6cfff" font-size="10">API</text>
      <path data-alert opacity="0" d="M565 258 H466 V301 H269"
            stroke="#ff596d" stroke-width="3" fill="none" class="ywh-flow"/>
      <path data-report opacity="0" d="M590 278 H466 V301 H269"
            stroke="#c5aaff" stroke-width="3" fill="none" class="ywh-flow"/>

      <g data-speech opacity="0">
        <rect x="22" y="245" width="135" height="24" rx="10" fill="#eac38b"/>
        <text x="89" y="260" text-anchor="middle" fill="#101832" font-size="11">
          ${t("Good call, Mary!","Bien vu, Mary !")}
        </text>
      </g>
    </svg>

    <progress class="ywh-progress" max="5" value="0"></progress>
    <div class="ywh-story" aria-live="polite">
      <h3 data-heading></h3>
      <p data-description></p>
    </div>
    <div class="ywh-controls">
      <button type="button" class="ywh-primary" data-replay>${t("Replay","Rejouer")}</button>
      <button type="button" data-pause>${t("Pause","Pause")}</button>
      <button type="button" data-next>${t("Next","Suivant")} ›</button>
    </div>
    <details>
      <summary>${t("Investigation evidence","Éléments de preuve")}</summary>
      <pre data-evidence></pre>
    </details>
    <p>${t("Your infrastructure. Your decisions. Our intelligence.","Votre infrastructure. Vos décisions. Notre intelligence.")}</p>
    <p class="ywh-disclaimer">${t(
      "Fictional environment · Synthetic evidence · Illustrative API integration · No live API calls",
      "Environnement fictif · Données synthétiques · Intégration API illustrative · Aucun appel API réel"
    )}</p>
  `;

  document.body.append(dialog);

  const nativeModal = typeof dialog.showModal === "function";
  const launcher = root.querySelector("button");
  const background = Array.from(document.body.children)
    .filter(el => el !== dialog && !["SCRIPT","STYLE","LINK"].includes(el.tagName));
  const previousInert = new Map();
  let previousOverflow = "";

  function openModal() {
    if (nativeModal) {
      dialog.showModal();
    } else {
      previousOverflow = document.body.style.overflow;
      background.forEach(el => {
        previousInert.set(el, el.hasAttribute("inert"));
        el.setAttribute("inert", "");
      });
      document.body.style.overflow = "hidden";
      dialog.classList.add("ywh-fallback-open");
      dialog.setAttribute("open", "");
      dialog.setAttribute("role", "dialog");
      dialog.setAttribute("aria-modal", "true");
    }
    dialog.querySelector("[data-close]").focus();
  }

  function closeModal() {
    if (nativeModal) {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
      dialog.classList.remove("ywh-fallback-open");
      background.forEach(el => {
        if (!previousInert.get(el)) el.removeAttribute("inert");
      });
      previousInert.clear();
      document.body.style.overflow = previousOverflow;
      dialog.dispatchEvent(new Event("close"));
    }
  }

  dialog.addEventListener("keydown", event => {
    if (event.key === "Escape" && !nativeModal) {
      event.preventDefault();
      closeModal();
    }
    if (event.key === "Tab" && !nativeModal) {
      const items = Array.from(dialog.querySelectorAll(
        "button:not([disabled]):not([hidden]), summary, [tabindex='0']"
      )).filter(el => el.getClientRects().length);
      if (!items.length) return;
      const first = items[0], last = items[items.length-1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  const q = s => dialog.querySelector(s);
  let mode = 0, step = 0, timer = null;

  function stop() {
    clearInterval(timer);
    timer = null;
  }

  function show(selector, visible) {
    q(selector).setAttribute("opacity",visible ? "1" : "0");
  }

  function render() {
    const s = scenarios[mode];
    const headings = [
      s.title,
      t("Connect once. Stay informed.","Une intégration. Une veille continue."),
      t("Change detected.","Changement détecté."),
      t("Correlate the evidence.","Corréler les preuves."),
      t("Deliver actionable intelligence.","Fournir un renseignement opérationnel."),
      t("Good call, Mary!","Bien vu, Mary !")
    ];
    const descriptions = [
      t("Independent intelligence connected to the bank's registered MCP inventory.","Une veille indépendante reliée à l'inventaire MCP de la banque."),
      t("DUNAVRYN reconciles authorised inventory metadata with historical versions, tools and fingerprints.","DUNAVRYN rapproche les métadonnées autorisées des versions, outils et empreintes historiques."),
      s.detect,
      s.investigate,
      t("ATSI consolidates the findings and delivers a traceable investigation dossier to Mary's security team.","ATSI consolide les résultats et transmet un dossier d'investigation traçable à l'équipe de sécurité de Mary."),
      t("The bank reviews the evidence and determines the response. Both agents remain operational in this scenario.","La banque examine les preuves et décide des suites à donner. Les deux agents restent opérationnels dans ce scénario.")
    ];

    q("[data-heading]").textContent = headings[step];
    q("[data-description]").textContent = descriptions[step];
    q("[data-deployed]").textContent = s.deployment;
    q("[data-event-label]").textContent = s.event;
    q("progress").value = step;

    show("[data-event]",step>=2);
    show("[data-alert]",step===2);
    show("[data-report]",step===4);
    show("[data-speech]",step===5);
    q("[data-analysis]").setAttribute("opacity",step>=3?"1":".35");

    q("[data-soc]").textContent = step<2
      ? t("MONITORING","VEILLE")
      : step<4 ? t("ALERT","ALERTE")
      : step===4 ? t("REPORT","RAPPORT")
      : t("REVIEW","ANALYSE");

    q("[data-evidence]").textContent = step<4
      ? t("Awaiting investigation.","En attente d'investigation.")
      : s.report + "\n" + t(
          "Known exploitation: not established\nRuntime security: unknown\nDecision authority: bank",
          "Exploitation connue : non établie\nSécurité à l'exécution : inconnue\nAutorité décisionnelle : banque"
        );

    q("[data-pause]").textContent = timer
      ? "Pause" : t("Resume","Reprendre");
    q("[data-next]").disabled = step>=5;
    q("[data-pause]").disabled = step>=5;

    dialog.querySelectorAll("[data-episode]").forEach(b =>
      b.setAttribute("aria-pressed",String(Number(b.dataset.episode)===mode))
    );
  }

  function advance() {
    if(step<5) step++;
    if(step>=5) stop();
    render();
  }

  function resume() {
    if(step>=5) return;
    stop();
    timer=setInterval(advance,5000);
    render();
  }

  function play() {
    stop();
    step=0;
    q("details").open=false;
    resume();
  }

  root.querySelector("button").addEventListener("click",()=>{
    openModal();
    play();
  });

  q("[data-close]").addEventListener("click",closeModal);

  dialog.addEventListener("close",()=>{
    stop();
    dialog.classList.remove("ywh-viewport-full");
    if(document.fullscreenElement===dialog) {
      document.exitFullscreen().catch(()=>{});
    }
    root.querySelector("button").focus();
  });

  q("[data-full]").addEventListener("click",async()=>{
    if(dialog.classList.contains("ywh-viewport-full")) {
      dialog.classList.remove("ywh-viewport-full");
      return;
    }
    try {
      if(document.fullscreenElement) {
        await document.exitFullscreen();
      } else if(dialog.requestFullscreen && document.fullscreenEnabled) {
        await dialog.requestFullscreen();
      } else {
        dialog.classList.add("ywh-viewport-full");
      }
    } catch {
      dialog.classList.add("ywh-viewport-full");
    }
  });

  q("[data-replay]").addEventListener("click",play);
  q("[data-next]").addEventListener("click",()=>{
    stop();
    advance();
  });
  q("[data-pause]").addEventListener("click",()=>{
    if(timer){stop();render();}
    else resume();
  });

  dialog.querySelectorAll("[data-episode]").forEach(b=>{
    b.addEventListener("click",()=>{
      mode=Number(b.dataset.episode);
      play();
    });
  });

  render();
})();
