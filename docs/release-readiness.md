# B4 — release readiness and evidence

Status reviewed 2026-12-07: **PUBLISHED; ATS RELEASE REMAINS GATED.** The founder authorized publication of the independent English/French corporate pages after website CI passed. PR #31 published the pages; follow-up PR #32 restored the pre-existing customer OTP registration implementation. The final Pages build and post-merge public-site verification passed on `main` commit `53e34c3c4fd918c01d513393d115ba1f91869e1a` (run 47819132899). This does not authorize ATS backend changes, customer approval, approval emails, or API credential activation. The candidate uses the approved SEO baseline (PR #6) and combines the changes from PRs #11–14.

## Integration order

1. Use PR #6 (head `1cd2068260ee2026439c6af75ad91b24518b1b17`) as the integration baseline. Its browser regression and IndexNow workflows passed for that commit ([browser run](https://github.com/Vincent-MURPHY/dunavryn-corporate/actions/runs/47320774435), [IndexNow run](https://github.com/Vincent-MURPHY/dunavryn-corporate/actions/runs/47320774728)). Those results do not validate later changes.
2. The published candidate integrates B1 (PR #12) and B2 (PR #11), with overlapping homepage, navigation and metadata changes reconciled. Retired campaign pages and intake artifacts are removed; regression assertions prevent their reintroduction. The existing customer OTP registration implementation is preserved, and enhanced ATS-dependent registration and customer-workspace changes remain gated on backend acceptance.
3. B3 (PR #13) regression gates and B4 (PR #14) release/evidence documentation are included. The combined-candidate validation results are recorded below; individual PR checks alone are not evidence for the combined candidate.
4. Publish the independent static corporate pages after successful website CI. Keep backend-dependent registration functionality on its separate release gate.

## Candidate validation (2026-12-04)

- `python3 -m unittest discover -s tests -v`: **26 passed** (6 static-site regression, 11 closed-intake, 9 IndexNow unit tests). IndexNow external notification was not run.
- `npx playwright test tests/site-navigation.spec.js --workers=2 --reporter=list`: **161 passed** on the combined candidate, including every bilingual page pair, responsive checks and SEO/image assertions.
- CodeQL: **0 alerts** across Actions, Python and JavaScript.
- The individual browser checks for PRs #11–14 also completed successfully; they were run on the separate PR heads before integration.
- The latest responsive/navigation regression passed on candidate `cb5d141530b67389165aa916e2e234a9a2579660` ([run 47777776614](https://github.com/Vincent-MURPHY/dunavryn-corporate/actions/runs/47777776614)). This is candidate CI evidence, not live sandbox acceptance or a production deployment.
- The retired intake implementation was removed. Website static/browser regression and IndexNow checks passed on updated candidate `586aaae34599712873032dbe66045dfaf0fa220a` ([browser run 47815032593](https://github.com/Vincent-MURPHY/dunavryn-corporate/actions/runs/47815032593), [IndexNow run 47815032478](https://github.com/Vincent-MURPHY/dunavryn-corporate/actions/runs/47815032478)).
- Cloud Run sandbox visual acceptance was not performed. The founder authorized publication of the independent static pages after CI; this does not qualify dependent ATS registration or customer workspace behavior.
- PR #31's responsive/navigation/SEO/browser regression passed on exact head `013ff4795cbc9304ef6e4375318ceab33c124e97` (run 47815649372); IndexNow passed on the same head (run 47815649732).
- The Pages build completed for main commit `c2b498d2232dd33c9ccf728047ffe73ff781d33b`. Post-merge verification run 47816479880 successfully fetched the English/French pages, product pages, sitemap, navigation, and registration assets over HTTPS and matched the deployed files to that commit.
- Follow-up PR #32 restored the pre-existing OTP page and client implementation. Its responsive/navigation browser regression passed on exact head `452e9a43d53f049100f3884877ddf571a28263b` (run 47818765838); IndexNow passed on that head (run 47818765695). Final Pages build and public-site verification passed on main commit `53e34c3c4fd918c01d513393d115ba1f91869e1a` (run 47819132899).

## Release checklist

- [x] Integrate the named baseline and PRs #11–14 into this candidate, without a main merge or production deployment.
- [x] Run the combined candidate's static, browser, intake and IndexNow PR-only tests; CodeQL found no alerts.
- [x] Verify EN/FR page pairs, language switching, canonical/hreflang and sitemap behavior, accessibility, and intake-disabled defaults.
- [x] Record founder release authorization.
- [x] Pass static, responsive/navigation, SEO, and IndexNow CI on the updated candidate.
- [x] Publish independent static corporate pages under the founder's release authorization after successful CI; post-merge Pages and public-site verification passed.
- [x] Keep enhanced ATS-dependent registration and customer workspace functionality gated on backend acceptance; preserve the existing OTP implementation.
- [x] Confirm no ATS Core changes were included in the corporate publication; ATS qualification and customer-workspace gates remain separate.
- [ ] Reconcile every public product statement with the evidence mapping below and `evidence/latest.json`; retain its limitations and attribution.
- [x] Confirm no ATS credentials or customer data were introduced and no ATS production actions were taken.
- [x] Record corporate publication commit `c2b498d2232dd33c9ccf728047ffe73ff781d33b`, OTP restoration head `452e9a43d53f049100f3884877ddf571a28263b`, final main commit `53e34c3c4fd918c01d513393d115ba1f91869e1a`, and their CI/public-site runs 47815649372, 47815649732, 47816479880, 47818765838, 47818765695, and 47819132899.

## Rollback boundary

If CI fails, stop before merge and correct only the release-blocking defect. The static corporate publication uses the existing Pages pipeline and must retain its normal revert path. Do not include ATS backend or customer-workspace changes in this publication; those remain subject to the separate production qualification and rollback controls.

## Verified claim mapping

| Safe, scoped statement | Evidence and limits | Do not claim |
| --- | --- | --- |
| The published API is a restricted v0.1.0 preview for MCP tool-inventory metadata assessment. | [`docs/api.md`](api.md), [`docs/openapi.json`](openapi.json), and [`docs/security.md`](security.md). It does not execute tools or establish runtime behavior, permissions, provenance, or safety. | General availability, unrestricted access, or production service performance. |
| Internal reference testing reported 75% precision and 75% recall on 144 controlled cases involving 18 real MCP tools. | [`evidence/latest.json`](../evidence/latest.json), `mcp-reference-initial`; internal, non-independent, with synthetic mutations and no independent labels or production validation. | Independently verified or measured production accuracy. |
| A tuned candidate recorded 100% precision/recall and 0% observed false-positive rate on those same cases. | [`evidence/latest.json`](../evidence/latest.json), `mcp-reference-tuned-candidate`; reused data, not held-out evaluation. | Generalizable 100% accuracy, zero production false positives, or a security guarantee. |
| A controlled Stripe inventory sample detected 27 of 27 integrity mutations, with zero observed false positives; no financial operation was executed. | [`evidence/latest.json`](../evidence/latest.json), `stripe-mcp-controlled`; controlled sample, not certification or measured production accuracy. | Financial-platform certification or production efficacy. |
| A private v0.3.0 synthetic end-to-end milestone observed authenticated HTTP 200 and revoked-key HTTP 401 responses. | [`evidence/latest.json`](../evidence/latest.json), `technical_milestone`; internal test, not public production availability, SLA, or independently measured efficacy. | ATS production access, availability, SLA, or production security effectiveness. |

`evidence/latest.json` is dated 2026-12-02 and explicitly attributes results to internal engineering, not independent certification. Its v0.1.0 public contract and v0.3.0 private engine milestone are distinct. Do not publish ATS production claims unless new, independently appropriate evidence and owner approval support them.

## B4 — préparation de la version et preuves

État vérifié le 2026-12-07 : **PUBLIÉ; LA LIVRAISON ATS RESTE SOUMISE AUX CONTRÔLES.** Le fondateur a autorisé la publication des pages indépendantes en anglais et en français après la réussite de la CI du site. La PR no 31 a publié les pages; la PR no 32 a rétabli l'implémentation OTP client préexistante. La génération Pages et la vérification publique finales ont réussi sur le commit `main` `53e34c3c4fd918c01d513393d115ba1f91869e1a` (exécution 47819132899). Cette autorisation ne couvre ni les changements du backend ATS, ni l'approbation de clients, ni les e-mails d'approbation, ni l'activation d'identifiants API. Le candidat utilise la base SEO approuvée (PR no 6) et regroupe les changements des PR no 11 à 14.

## Ordre d’intégration

1. Utiliser la PR no 6 (commit `1cd2068260ee2026439c6af75ad91b24518b1b17`) comme base. Les workflows de régression navigateur et IndexNow ont réussi pour ce commit ([régression navigateur](https://github.com/Vincent-MURPHY/dunavryn-corporate/actions/runs/47320774435), [IndexNow](https://github.com/Vincent-MURPHY/dunavryn-corporate/actions/runs/47320774728)). Ces résultats ne valident pas les changements ultérieurs.
2. Le candidat publié intègre B1 (PR no 12) et B2 (PR no 11), après rapprochement des modifications qui se chevauchent dans l’accueil, la navigation et les métadonnées. Les anciennes pages de campagne et leurs artefacts d’inscription ont été supprimés; les tests de régression empêchent leur réintroduction. L’implémentation OTP client préexistante est préservée; les améliorations d’inscription ATS et d’espace client dépendantes du backend restent soumises à l’acceptation du backend.
3. Les contrôles B3 (PR no 13) et la documentation de préparation et de preuves B4 (PR no 14) sont inclus. Les résultats du candidat combiné sont consignés ci-dessous; les contrôles individuels des PR ne valident pas à eux seuls le candidat combiné.
4. Publier les pages statiques indépendantes après la réussite de la CI du site. Garder les fonctions d'inscription dépendantes du backend sur leur contrôle de livraison séparé.

## Validation du candidat (2026-12-04)

- `python3 -m unittest discover -s tests -v` : **26 réussis** (6 tests de régression statique, 11 tests d’intake fermé, 9 tests unitaires IndexNow). Aucune notification externe IndexNow n’a été exécutée.
- `npx playwright test tests/site-navigation.spec.js --workers=2 --reporter=list` : **161 réussis** sur le candidat combiné, incluant les paires EN/FR, les contrôles responsive et les vérifications SEO/images.
- CodeQL : **0 alerte** dans Actions, Python et JavaScript.
- Les contrôles navigateur individuels des PR no 11 à 14 ont également réussi; ils ont été exécutés sur les têtes de PR séparées avant l’intégration.
- La dernière régression responsive/navigation a réussi sur le candidat `cb5d141530b67389165aa916e2e234a9a2579660` ([exécution 47777776614](https://github.com/Vincent-MURPHY/dunavryn-corporate/actions/runs/47777776614)). Il s'agit d'une preuve CI du candidat, et non d'une acceptation du sandbox en direct ou d'un déploiement de production.
- L'implémentation d'inscription retirée a été supprimée. Les contrôles statiques/navigateur et IndexNow ont réussi sur le candidat mis à jour `586aaae34599712873032dbe66045dfaf0fa220a` ([navigateur 47815032593](https://github.com/Vincent-MURPHY/dunavryn-corporate/actions/runs/47815032593), [IndexNow 47815032478](https://github.com/Vincent-MURPHY/dunavryn-corporate/actions/runs/47815032478)).
- L'acceptation visuelle du sandbox Cloud Run n'a pas été effectuée. Le fondateur a autorisé la publication des pages statiques indépendantes après la CI; cela ne qualifie pas l'inscription ATS ni l'espace client dépendant du backend.
- La régression responsive/navigation/SEO/navigateur de la PR no 31 a réussi sur la tête exacte `013ff4795cbc9304ef6e4375318ceab33c124e97` (exécution 47815649372); IndexNow a réussi sur la même tête (exécution 47815649732).
- La génération Pages a réussi pour le commit `main` `c2b498d2232dd33c9ccf728047ffe73ff781d33b`. La vérification après fusion 47816479880 a récupéré avec succès les pages EN/FR, les pages produit, le sitemap, la navigation et les ressources d’inscription via HTTPS, puis a confirmé leur correspondance avec ce commit.
- La PR no 32 a rétabli la page OTP et l'implémentation client préexistantes. Sa régression responsive/navigation a réussi sur la tête exacte `452e9a43d53f049100f3884877ddf571a28263b` (exécution 47818765838); IndexNow a réussi sur la même tête (exécution 47818765695). La génération Pages et la vérification publique finales ont réussi sur le commit `main` `53e34c3c4fd918c01d513393d115ba1f91869e1a` (exécution 47819132899).

## Liste de contrôle de livraison

- [x] Intégrer la base indiquée et les PR no 11 à 14 dans ce candidat, sans fusion dans `main` ni déploiement en production.
- [x] Exécuter les tests statiques, navigateur, intake et IndexNow PR-only du candidat combiné; CodeQL n’a signalé aucune alerte.
- [x] Vérifier les paires de pages EN/FR, le changement de langue, canonical/hreflang, le plan du site, l’accessibilité et la désactivation initiale de l’intake.
- [x] Consigner l'autorisation de livraison du fondateur.
- [x] Réussir les contrôles CI statiques, responsive/navigation, SEO et IndexNow sur le candidat mis à jour.
- [x] Publier les pages statiques indépendantes avec l'autorisation du fondateur après la réussite de la CI; la génération Pages et la vérification publique après fusion ont réussi.
- [x] Garder les améliorations d'inscription ATS et d'espace client soumises à l'acceptation du backend; préserver l'implémentation OTP existante.
- [x] Confirmer l’absence de modifications au cœur ATS dans la publication de l'entreprise; les contrôles de qualification et d'espace client ATS restent distincts.
- [ ] Vérifier chaque affirmation publique par rapport au tableau de preuves ci-dessus et à `evidence/latest.json`; conserver ses limites et son attribution.
- [x] Confirmer qu’aucun identifiant ATS ni donnée client n’a été ajouté et qu’aucune action de production ATS n’a été exécutée.
- [x] Consigner le commit de publication `c2b498d2232dd33c9ccf728047ffe73ff781d33b`, la tête de restauration OTP `452e9a43d53f049100f3884877ddf571a28263b`, le commit `main` final `53e34c3c4fd918c01d513393d115ba1f91869e1a` et les exécutions 47815649372, 47815649732, 47816479880, 47818765838, 47818765695 et 47819132899.

## Limites de retour arrière

Si la CI échoue, arrêter avant la fusion et corriger uniquement le défaut qui bloque la livraison. La publication statique de l'entreprise utilise le pipeline Pages existant et doit conserver sa procédure normale de retour arrière. Ne pas inclure les changements du backend ATS ou de l'espace client dans cette publication; ils restent soumis à leur qualification de production et aux contrôles de retour arrière distincts.

## Correspondance des affirmations vérifiées

| Formulation sûre et limitée | Preuves et limites | Affirmation interdite |
| --- | --- | --- |
| L’API publiée est un aperçu restreint v0.1.0 qui évalue les métadonnées d’inventaires d’outils MCP. | [`docs/api.md`](api.md), [`docs/openapi.json`](openapi.json) et [`docs/security.md`](security.md). Elle n’exécute pas les outils et n’établit ni comportement à l’exécution, ni permissions, provenance ou sécurité. | Disponibilité générale, accès sans restriction ou performance en production. |
| Les essais de référence internes ont indiqué une précision et un rappel de 75 % sur 144 cas contrôlés impliquant 18 outils MCP réels. | [`evidence/latest.json`](../evidence/latest.json), `mcp-reference-initial`; résultats internes et non indépendants, mutations synthétiques, sans étiquettes indépendantes ni validation de production. | Précision vérifiée indépendamment ou mesurée en production. |
| Un candidat ajusté a enregistré une précision et un rappel de 100 % et un taux de faux positifs observés de 0 % sur les mêmes cas. | [`evidence/latest.json`](../evidence/latest.json), `mcp-reference-tuned-candidate`; données réutilisées, sans évaluation hors échantillon. | Précision généralisable de 100 %, absence de faux positifs en production ou garantie de sécurité. |
| Un échantillon contrôlé d’inventaire Stripe a détecté 27 mutations d’intégrité sur 27, avec zéro faux positif observé; aucune opération financière n’a été exécutée. | [`evidence/latest.json`](../evidence/latest.json), `stripe-mcp-controlled`; échantillon contrôlé, sans certification ni mesure d’efficacité en production. | Certification d’une plateforme financière ou efficacité en production. |
| Un jalon synthétique de bout en bout v0.3.0 privé a observé les réponses HTTP 200 authentifiée et HTTP 401 pour une clé révoquée. | [`evidence/latest.json`](../evidence/latest.json), `technical_milestone`; essai interne, sans preuve de disponibilité publique en production, de SLA ou d’efficacité mesurée indépendamment. | Accès, disponibilité, SLA ou efficacité de sécurité ATS en production. |

`evidence/latest.json`, daté du 2026-12-02, attribue explicitement ces résultats à l’ingénierie interne et non à une certification indépendante. Le contrat public v0.1.0 et le jalon du moteur privé v0.3.0 sont distincts. Ne pas publier d’affirmations concernant ATS en production sans preuves nouvelles et appropriées ainsi que l’approbation du propriétaire.
