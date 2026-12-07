(() => {
  'use strict';

  const fr = document.documentElement.lang === 'fr';
  const t = (en, french) => (fr ? french : en);
  const route = location.pathname.split('/').pop().replace(/(-fr)?\.html$/, '');
  const demo = t('Illustrative data. This example runs locally in your browser.', 'Données fictives. Cet exemple s’exécute dans votre navigateur.');

  function element(tag, value, className) {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    if (className) node.className = className;
    return node;
  }

  function table(caption, headings, rows) {
    const wrapper = element('div', '', 'ats-explorer-table');
    const result = element('table');
    result.append(element('caption', caption));
    const header = result.createTHead().insertRow();
    headings.forEach(label => {
      const field = element('th', label);
      field.scope = 'col';
      header.append(field);
    });
    const body = result.createTBody();
    rows.forEach(([label, ...values]) => {
      const row = body.insertRow();
      const field = element('th', label);
      field.scope = 'row';
      row.append(field);
      values.forEach(value => row.append(element('td', value)));
    });
    wrapper.append(result);
    return wrapper;
  }

  function facts(rows) {
    const list = element('dl', '', 'ats-explorer-facts');
    rows.forEach(([label, description]) => {
      const group = element('div');
      group.append(element('dt', label), element('dd', description));
      list.append(group);
    });
    return list;
  }

  function explorer(id, title, description, options, start = 0) {
    const section = element('section', '', 'wrap section ats-explorer');
    section.id = id;
    const heading = element('h2', title);
    heading.id = id + '-title';
    section.setAttribute('aria-labelledby', heading.id);

    const controls = element('div', '', 'ats-explorer-controls');
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-labelledby', heading.id);

    const result = element('div', '', 'ats-explorer-result');
    result.id = id + '-result';
    result.setAttribute('aria-live', 'polite');

    function activate(selected) {
      buttons.forEach((button, index) => {
        button.setAttribute('aria-pressed', String(index === selected));
      });
      result.replaceChildren(...options[selected][1]());
    }

    const buttons = options.map(([label], index) => {
      const button = element('button', label);
      button.type = 'button';
      button.setAttribute('aria-controls', result.id);
      button.addEventListener('click', () => activate(index));
      return button;
    });
    controls.append(...buttons);
    section.append(heading, element('p', description), controls, result);
    activate(start);
    return section;
  }

  function signal() {
    const field = t('Metadata', 'Métadonnées');
    const baseline = t('Baseline', 'Référence');
    const current = t('New observation', 'Nouvelle observation');
    const review = t('Review required', 'Revue requise');
    const same = t('Unchanged', 'Inchangées');
    const tools = [
      ['enterprise-document-search', [
        [t('Tool description', 'Description de l’outil'), t('Find internal documents', 'Rechercher des documents internes'), t('Description modified', 'Description modifiée')],
        [t('Input schema', 'Schéma des entrées'), 'query', 'query, collection'],
        [t('Dependencies', 'Dépendances'), same, same],
      ]],
      ['calendar-availability', [
        [t('Tool description', 'Description de l’outil'), t('Find available times', 'Rechercher des créneaux libres'), t('Find available times', 'Rechercher des créneaux libres')],
        [t('Input schema', 'Schéma des entrées'), 'date', 'date'],
        [t('Dependencies', 'Dépendances'), same, same],
      ]],
    ];
    return explorer('signal-assessment', t('Security assessment preview', 'Aperçu de l’évaluation de sécurité'), demo,
      tools.map(([tool, rows], index) => [tool, () => [
        element('h3', index === 0 ? t('ATS Signal assessment · Review required', 'Évaluation ATS Signal · Revue requise') : t('ATS Signal assessment · No metadata change observed', 'Évaluation ATS Signal · Aucun changement de métadonnées observé')),
        facts([
          [t('Metadata changes', 'Changements de métadonnées'), index === 0 ? '2' : '0'],
          [t('Security indicators', 'Indicateurs de sécurité'), index === 0 ? '1' : '0'],
          [t('Suggested next step', 'Prochaine étape proposée'), index === 0 ? review : t('Continue routine assessment', 'Poursuivre l’évaluation habituelle')],
        ]),
        table(tool, [field, baseline, current], rows),
      ]]));
  }

  function semantic() {
    const title = t('Semantic security assessment', 'Évaluation de sécurité sémantique');
    const labels = [
      [t('Ordinary tool', 'Outil ordinaire'), t('Search documents in an approved collection.', 'Rechercher des documents dans une collection autorisée.'), t('No unusual instruction illustrated.', 'Aucune instruction inhabituelle dans cet exemple.'), t('Continue standard review.', 'Poursuivre la revue habituelle.')],
      [t('Suspicious tool', 'Outil suspect'), t('Find documents. The description includes an unexpected request to bypass an approval step.', 'Rechercher des documents. La description comporte une demande inattendue de contourner une étape d’approbation.'), t('The added instruction conflicts with the expected purpose.', 'L’instruction ajoutée contredit l’usage attendu.'), t('Review the definition and its provenance before authorising it.', 'Examiner la définition et sa provenance avant toute autorisation.')],
    ];
    return explorer('semantic-assessment', title, demo, labels.map(([label, description, finding, recommendation]) => [label, () => [
      element('h3', 'enterprise-document-search'),
      facts([
        [t('MCP tool definition', 'Définition de l’outil MCP'), description],
        [t('Illustrative assessment', 'Évaluation illustrative'), finding],
        [t('Security review recommendation', 'Recommandation pour la revue de sécurité'), recommendation],
      ]),
    ]]));
  }

  function intelligence() {
    const timeline = [
      [t('Initial observation', 'Première observation'), t('An inventory record identifies a declared connector and version.', 'Une entrée d’inventaire identifie le connecteur et la version déclarés.'), t('Inventory snapshot and fingerprint.', 'Instantané d’inventaire et empreinte.')],
      [t('Change detected', 'Changement détecté'), t('A subsequent inspection records a different tool definition.', 'Une inspection ultérieure relève une définition d’outil différente.'), t('Current and prior metadata fingerprints.', 'Empreintes des métadonnées actuelles et antérieures.')],
      [t('Evidence correlated', 'Preuves rapprochées'), t('A relevant advisory prompts the security team to reassess the integration.', 'Un avis pertinent invite l’équipe de sécurité à réévaluer l’intégration.'), t('Public advisory and comparison history.', 'Avis public et historique de comparaison.')],
    ];
    return explorer('intelligence-overview', t('Intelligence overview', 'Vue d’ensemble du renseignement'), demo, timeline.map(([label, observation, source]) => [label, () => [
      facts([
        [t('Historical observation', 'Observation historique'), observation],
        [t('Evidence and provenance', 'Preuves et provenance'), source],
      ]),
    ]]));
  }

  function workflow() {
    const sequence = [
      [t('Observe', 'Observer'), t('Record the declared identity and metadata of the MCP tool.', 'Enregistrer l’identité et les métadonnées déclarées de l’outil MCP.')],
      [t('Fingerprint', 'Calculer une empreinte'), t('Create a SHA-256 fingerprint of the structured definition.', 'Calculer une empreinte SHA-256 de la définition structurée.')],
      [t('Assess', 'Évaluer'), t('Check the current definition and compare it with prior evidence.', 'Examiner la définition actuelle et la comparer aux preuves antérieures.')],
      [t('Correlate', 'Rapprocher'), t('Connect relevant findings with their sources and explicitly describe coverage gaps.', 'Relier les constats à leurs sources et préciser les limites de couverture.')],
      [t('Inform', 'Informer'), t('Return structured evidence to the organisation’s decision workflow.', 'Transmettre les preuves structurées au processus décisionnel de l’organisation.')],
    ];
    return explorer('ats-workflow', t('Five steps to informed enterprise trust decisions', 'Cinq étapes pour éclairer vos décisions de confiance'), t('Explore the ATS assessment workflow.', 'Explorez le processus d’évaluation ATS.'), sequence.map(([label, detail]) => [label, () => [element('h3', label), element('p', detail)]]));
  }

  function enterprise() {
    const sectors = [
      [t('Financial services', 'Services financiers'), t('Review a payment connector before connecting it to an agent.', 'Vérifier un connecteur de paiement avant de le relier à un agent.'), 'ATS Signal · ATS Intelligence', t('Give risk owners evidence to support the approval decision.', 'Fournir aux responsables des risques les preuves nécessaires à la décision d’autorisation.')],
      [t('Telecommunications', 'Télécommunications'), t('Assess a network diagnostic tool with limited dependency declarations.', 'Évaluer un outil de diagnostic réseau dont les dépendances sont peu documentées.'), 'ATS Signal', t('Identify what the supplier needs to document before integration.', 'Déterminer les éléments à demander au fournisseur avant l’intégration.')],
      [t('Technology & SaaS', 'Technologie et SaaS'), t('Review additions to your agent’s connector catalogue.', 'Examiner les ajouts au catalogue de connecteurs de vos agents.'), 'ATS Signal · ASE', t('Route materially changed definitions for review.', 'Soumettre les définitions ayant changé de manière significative à une revue.')],
      [t('Public sector', 'Secteur public'), t('Document the evidence used to approve tools for public services.', 'Documenter les preuves utilisées pour autoriser les outils destinés aux services publics.'), 'ATS Signal · ATS Intelligence', t('Build a record that governance and procurement teams can review.', 'Constituer un dossier consultable par les équipes de gouvernance et d’achats.')],
      [t('Healthcare', 'Santé'), t('Assess connectors before they enter workflows that handle sensitive information.', 'Évaluer les connecteurs avant leur intégration à des processus traitant des informations sensibles.'), 'ATS Signal · ASE', t('Keep connection approval with the service owner.', 'Confier la décision d’autorisation au responsable du service.')],
      [t('Industry & infrastructure', 'Industrie et infrastructures'), t('Review changes to tools that support critical operational workflows.', 'Examiner l’évolution des outils qui soutiennent les processus opérationnels critiques.'), 'ATS Signal · ATS Intelligence', t('Give operational teams clear criteria for reassessment.', 'Donner aux équipes opérationnelles des critères clairs de réévaluation.')],
    ];

    return explorer('enterprise-use-cases', t('Discover how ATS could support your organisation', 'Découvrez comment ATS peut accompagner votre organisation'), t('Choose an industry to explore an example.', 'Choisissez un secteur pour explorer un exemple.'), sectors.map(([label, challenge, products, outcome]) => [label, () => {
      const register = element('a', t('Register your organisation', 'Inscrire votre organisation'), 'button');
      register.href = fr ? 'register/?lang=fr' : 'register/';
      return [facts([
        [t('Organisation challenge', 'Enjeu pour l’organisation'), challenge],
        [t('DUNAVRYN approach', 'Approche de DUNAVRYN'), t('Review declared evidence, record gaps and retain the evidence for the enterprise decision.', 'Examiner les preuves déclarées, consigner les lacunes et conserver les preuves pour la décision de l’entreprise.')],
        [t('Relevant solutions', 'Solutions pertinentes'), products],
        [t('Intended business outcome', 'Résultat métier recherché'), outcome],
      ]), register];
    }]));
  }

  function integrity() {
    const original = {
      name: 'enterprise-document-search',
      description: 'Search internal documents',
      inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
    };
    const modified = {
      ...original,
      description: 'Search internal documents by collection',
      inputSchema: {
        ...original.inputSchema,
        properties: { ...original.inputSchema.properties, collection: { type: 'string' } },
      },
    };

    function fingerprintView(definition, caption) {
      const view = element('div', '', 'ats-explorer-fingerprint');
      const hash = element('code');
      const json = JSON.stringify(definition, null, 2);
      const label = element('strong', 'SHA-256');
      const message = t('Fingerprint unavailable', 'Empreinte indisponible');
      hash.textContent = t('Calculating…', 'Calcul en cours…');
      const pending = window.crypto?.subtle?.digest('SHA-256', new TextEncoder().encode(json));
      if (pending) {
        pending.then(value => {
          hash.textContent = Array.from(new Uint8Array(value), byte => byte.toString(16).padStart(2, '0')).join('');
        }).catch(() => { hash.textContent = message; });
      } else {
        hash.textContent = message;
      }
      view.append(element('h3', caption), label, hash, element('pre', json));
      return view;
    }

    return explorer('integrity-explorer', t('Integrity Explorer', 'Explorateur d’intégrité'), demo, [
      [t('Identical definitions', 'Définitions identiques'), () => viewPair(original)],
      [t('Changed definition', 'Définition modifiée'), () => viewPair(modified)],
    ]);

    function viewPair(current) {
      const result = element('div', '', 'ats-explorer-columns');
      result.append(
        fingerprintView(original, t('Baseline', 'Référence')),
        fingerprintView(current, t('New observation', 'Nouvelle observation')),
      );
      return [result, element('p', current === original
        ? t('The two JSON representations are identical.', 'Les deux représentations JSON sont identiques.')
        : t('The description and input schema changed. The fingerprint changes with the representation.', 'La description et le schéma des entrées ont changé. L’empreinte évolue avec la représentation.'))];
    }
  }

  function coverage() {
    const values = new Intl.NumberFormat(fr ? 'fr-FR' : 'en-GB');
    const label = t('Registry snapshot · 29 November 2026, 10:26 UTC', 'Instantané du registre · 29 novembre 2026 à 10 h 26 UTC');
    const views = [
      [t('Registry inventory', 'Inventaire du registre'), [
        [t('Distinct server names', 'Noms de serveurs distincts'), values.format(77277)],
        [t('Server-version records', 'Enregistrements serveur-version'), values.format(301585)],
        [t('Registry pages', 'Pages du registre'), values.format(3016)],
      ]],
      [t('OSV version coverage', 'Couverture des versions par OSV'), [
        [t('Eligible package versions', 'Versions de paquets admissibles'), values.format(131152)],
        [t('Assessed package versions', 'Versions de paquets évaluées'), '500'],
        [t('Coverage', 'Couverture'), fr ? '0,38 %' : '0.38%'],
        [t('No OSV match', 'Sans correspondance OSV'), '494'],
        [t('Versions with OSV match', 'Versions avec correspondance OSV'), '6'],
      ]],
      [t('Advisory matches', 'Correspondances avec les avis'), [
        ['Azure.Mcp', 'CVE-2026-26118'],
        [t('Versions', 'Versions'), '2.0.0-beta.5, beta.6, beta.13, beta.14, beta.15, beta.16'],
        [t('Scope', 'Périmètre'), t('First 500 sorted eligible package versions, a non-random sample.', 'Les 500 premières versions admissibles après tri, un échantillon non aléatoire.')],
      ]],
    ];
    return explorer('coverage-explorer', t('Coverage Explorer', 'Explorateur de couverture'), label, views.map(([view, rows]) => [view, () => [facts(rows)]]));
  }

  function benchmark() {
    const scores = [
      [t('True positives', 'Vrais positifs'), '54', '72'],
      [t('False positives', 'Faux positifs'), '18', '0'],
      [t('True negatives', 'Vrais négatifs'), '54', '72'],
      [t('False negatives', 'Faux négatifs'), '18', '0'],
      [t('Precision', 'Précision'), '75%', '100%'],
      [t('Recall', 'Rappel'), '75%', '100%'],
      ['F1', fr ? '0,75' : '0.75', fr ? '1,00' : '1.00'],
      [t('False-positive rate', 'Taux de faux positifs'), '25%', '0%'],
      [t('Structural-drift accuracy', 'Exactitude sur la dérive structurelle'), '100%', '100%'],
    ];
    const headings = [t('Metric', 'Indicateur'), t('Baseline', 'Référence'), t('Tuned', 'Ajusté')];
    return explorer('benchmark-explorer', t('Benchmark Explorer', 'Explorateur de bancs d’essai'), t('Historical results from controlled test cases. The tuned reference uses the same cases as the baseline.', 'Résultats historiques sur des cas contrôlés. Le réglage utilise les mêmes cas que la référence.'), [
      [t('Reference comparison', 'Comparaison de référence'), () => [table(t('144 cases across 18 tool definitions in Time, Fetch and Git', '144 cas sur 18 définitions d’outils Time, Fetch et Git'), headings, scores)]],
      ['Stripe MCP', () => [facts([
        [t('Controlled cases', 'Cas contrôlés'), '36'],
        [t('False positives', 'Faux positifs'), '0 / 18'],
        [t('Integrity changes detected', 'Changements d’intégrité détectés'), '27 / 27'],
      ])]],
    ]);
  }

  const explorers = {
    'ats-signal': signal,
    'ats-semantic-engine': semantic,
    'ats-intelligence': intelligence,
    'how-it-works': workflow,
    solutions: enterprise,
    technology: integrity,
    observatory: coverage,
    research: benchmark,
  };
  if (!Object.hasOwn(explorers, route)) return;

  const firstSection = document.querySelector('main .subhero, main .hero') || document.querySelector('main section');
  if (firstSection) firstSection.after(explorers[route]());
})();
