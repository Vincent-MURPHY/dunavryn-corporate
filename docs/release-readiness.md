# B4 — release readiness and evidence

Status reviewed 2026-12-04: **HOLD — not approved for integration or release.** This is a release-planning record, not an authorization to merge or deploy. The target integration branch is `sprint/seo-founding-five-20261204` (PR #6); do not merge to `main` or deploy production. The open B1–B4 draft PRs currently list `main` as their base; the owner must retarget them to the requested integration branch before review or integration.

## Integration order

1. Use PR #6 (`sprint/seo-founding-five-20261204`, head `1cd2068260ee2026439c6af75ad91b24518b1b17`) as the integration baseline. Its browser regression and IndexNow workflows passed for that commit ([browser run](https://github.com/Vincent-MURPHY/dunavryn-corporate/actions/runs/47320774435), [IndexNow run](https://github.com/Vincent-MURPHY/dunavryn-corporate/actions/runs/47320774728)). Those results do not validate later changes.
2. After owner approval, integrate B1 (PR #12) and B2 (PR #11) onto the baseline, reviewing overlapping page changes together. Keep B2 intake disabled until its safeguards and owner approval are confirmed.
3. Run B3 (PR #13) regression gates against the combined candidate, including bilingual navigation, metadata, sitemap, assets, accessibility and disabled-by-default intake. Resolve failures before proceeding.
4. Update this record's status and claim mapping only after checking the resulting evidence. Merge or release only after the owner approves and all required checks pass. B1–B3 are open drafts as of this review, so integration is blocked.

## Release checklist

- [ ] Confirm the candidate is based on the named integration branch and obtain explicit owner approval; keep this PR in draft until then.
- [ ] Review B1–B3 together; confirm each change is in scope and no ATS core is modified.
- [ ] Pass the existing browser regression and other required CI/security gates on the final candidate. A gate requiring owner approval is pending, not passed.
- [ ] Verify EN/FR page pairs, language switching, canonical/hreflang and sitemap behavior, accessibility, and intake-disabled defaults.
- [ ] Reconcile every public product statement with the evidence mapping below and `evidence/latest.json`; retain its limitations and attribution.
- [ ] Confirm no credentials, customer data, or unauthorized production actions were introduced.
- [ ] Record the final commit SHA, workflow run links, gate outcomes, approver, and decision before any separately authorized release.

## Rollback boundary

No production deployment is authorized by this work. If an approved integration candidate fails a gate, stop before merge and revert only the offending candidate commit on the integration branch; preserve history, record the reason, and rerun affected checks. Do not roll back unrelated changes, merge to `main`, or dispatch a production/deployment workflow as part of B4. Any future production rollback requires separate owner authorization and the deployment operator's verified procedure.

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

État vérifié le 2026-12-04 : **PAUSE — intégration et publication non approuvées.** Ce document planifie la livraison; il n'autorise ni fusion ni déploiement. La branche d'intégration cible est `sprint/seo-founding-five-20261204` (PR no 6); ne pas fusionner dans `main` ni déployer en production. Les brouillons de PR B1 à B4 indiquent actuellement `main` comme branche de base; le propriétaire doit les cibler sur la branche d’intégration demandée avant leur examen ou intégration.

## Ordre d’intégration

1. Utiliser la PR no 6 (`sprint/seo-founding-five-20261204`, commit `1cd2068260ee2026439c6af75ad91b24518b1b17`) comme base. Les workflows de régression navigateur et IndexNow ont réussi pour ce commit ([régression navigateur](https://github.com/Vincent-MURPHY/dunavryn-corporate/actions/runs/47320774435), [IndexNow](https://github.com/Vincent-MURPHY/dunavryn-corporate/actions/runs/47320774728)). Ces résultats ne valident pas les changements ultérieurs.
2. Après approbation du propriétaire, intégrer B1 (PR no 12) et B2 (PR no 11) à cette base; examiner ensemble les modifications de pages qui se chevauchent. Garder le formulaire B2 désactivé jusqu’à confirmation des protections et de l’approbation du propriétaire.
3. Exécuter les contrôles de régression B3 (PR no 13) sur le candidat combiné : navigation bilingue, métadonnées, plan du site, ressources, accessibilité et formulaire désactivé par défaut. Corriger tout échec avant de poursuivre.
4. Mettre à jour l’état de ce document et la correspondance des affirmations seulement après vérification des preuves finales. Ne fusionner ni publier qu’après approbation du propriétaire et réussite de tous les contrôles requis. Au moment de cette vérification, B1–B3 sont des brouillons ouverts : l’intégration est bloquée.

## Liste de contrôle de livraison

- [ ] Confirmer que le candidat est basé sur la branche d’intégration indiquée et obtenir l’approbation explicite du propriétaire; conserver cette PR en brouillon jusque-là.
- [ ] Examiner B1–B3 ensemble; confirmer que chaque changement respecte le périmètre et qu’aucun cœur ATS n’est modifié.
- [ ] Réussir la régression navigateur et les autres contrôles CI/de sécurité requis sur le candidat final. Un contrôle en attente d’approbation n’est pas réussi.
- [ ] Vérifier les paires de pages EN/FR, le changement de langue, canonical/hreflang, le plan du site, l’accessibilité et la désactivation initiale du formulaire.
- [ ] Vérifier chaque affirmation publique par rapport au tableau de preuves ci-dessus et à `evidence/latest.json`; conserver ses limites et son attribution.
- [ ] Confirmer qu’aucun identifiant, aucune donnée client ni action de production non autorisée n’a été ajouté.
- [ ] Consigner le SHA final, les liens des workflows, les résultats des contrôles, l’approbateur et la décision avant toute publication autorisée séparément.

## Limites de retour arrière

Aucun déploiement en production n’est autorisé par ce travail. Si un candidat d’intégration approuvé échoue à un contrôle, arrêter avant la fusion et annuler uniquement le commit candidat fautif sur la branche d’intégration; préserver l’historique, consigner le motif et relancer les contrôles touchés. Ne pas annuler des changements sans rapport, fusionner dans `main` ni déclencher un workflow de production/déploiement dans le cadre de B4. Tout retour arrière ultérieur en production exige une autorisation distincte du propriétaire et la procédure vérifiée de l’opérateur.

## Correspondance des affirmations vérifiées

| Formulation sûre et limitée | Preuves et limites | Affirmation interdite |
| --- | --- | --- |
| L’API publiée est un aperçu restreint v0.1.0 qui évalue les métadonnées d’inventaires d’outils MCP. | [`docs/api.md`](api.md), [`docs/openapi.json`](openapi.json) et [`docs/security.md`](security.md). Elle n’exécute pas les outils et n’établit ni comportement à l’exécution, ni permissions, provenance ou sécurité. | Disponibilité générale, accès sans restriction ou performance en production. |
| Les essais de référence internes ont indiqué une précision et un rappel de 75 % sur 144 cas contrôlés impliquant 18 outils MCP réels. | [`evidence/latest.json`](../evidence/latest.json), `mcp-reference-initial`; résultats internes et non indépendants, mutations synthétiques, sans étiquettes indépendantes ni validation de production. | Précision vérifiée indépendamment ou mesurée en production. |
| Un candidat ajusté a enregistré une précision et un rappel de 100 % et un taux de faux positifs observés de 0 % sur les mêmes cas. | [`evidence/latest.json`](../evidence/latest.json), `mcp-reference-tuned-candidate`; données réutilisées, sans évaluation hors échantillon. | Précision généralisable de 100 %, absence de faux positifs en production ou garantie de sécurité. |
| Un échantillon contrôlé d’inventaire Stripe a détecté 27 mutations d’intégrité sur 27, avec zéro faux positif observé; aucune opération financière n’a été exécutée. | [`evidence/latest.json`](../evidence/latest.json), `stripe-mcp-controlled`; échantillon contrôlé, sans certification ni mesure d’efficacité en production. | Certification d’une plateforme financière ou efficacité en production. |
| Un jalon synthétique de bout en bout v0.3.0 privé a observé les réponses HTTP 200 authentifiée et HTTP 401 pour une clé révoquée. | [`evidence/latest.json`](../evidence/latest.json), `technical_milestone`; essai interne, sans preuve de disponibilité publique en production, de SLA ou d’efficacité mesurée indépendamment. | Accès, disponibilité, SLA ou efficacité de sécurité ATS en production. |

`evidence/latest.json`, daté du 2026-12-02, attribue explicitement ces résultats à l’ingénierie interne et non à une certification indépendante. Le contrat public v0.1.0 et le jalon du moteur privé v0.3.0 sont distincts. Ne pas publier d’affirmations concernant ATS en production sans preuves nouvelles et appropriées ainsi que l’approbation du propriétaire.
