# Jeux de données supplémentaires de la carte

Ces fichiers alimentent l'onglet « Données et statistiques » de la carte (cases « Jeux de données à ajouter » et couche « Parcelles cadastrales »). Ils sont **préparés à la main** par `scripts/donnees-couches/preparer.ts` ; jamais par la CI ni par le site. **Ils ne contiennent aucune donnée personnelle et rien qui vienne des fiches d'ImmoCRM.** Chaque fichier ne se charge que si le jeu est coché (ou la couche choisie).

## Ce que contient ce dossier

| Fichier | Contenu | Taille |
| --- | --- | --- |
| `dvf.json` | Prix médian au m² (appartements, maisons) et nombre de ventes 2023-2025, par IRIS et par commune | 15 Ko |
| `logement.json` | 5 indicateurs de logement par IRIS et par commune | 15 Ko |
| `dpe.json` | Part de passoires thermiques (F, G), part E-F-G et nombre de DPE, par commune | 2 Ko |
| `parcelles/69149.json` | Parcelles cadastrales d'Oullins-Pierre-Bénite : référence, surface, contour | 1 572 Ko (environ 200 Ko compressés par le serveur) |
| `parcelles/index.json` | Les communes dont les parcelles sont préparées | 1 Ko |

## Sources et licences (relues le 21/12/2026 sur les fiches de data.gouv.fr)

- **Ventes passées (DVF)** : DGFiP, « Demandes de valeurs foncières » et sa version géolocalisée (Etalab), Licence Ouverte 2.0, millésimes 2023, 2024 et 2025. **Conditions d'utilisation de la DGFiP** (lues en entier) : la réutilisation ne doit ni permettre de ré-identifier les personnes ni viser une indexation par les moteurs de recherche. **Pour cette raison, aucune vente, adresse ni parcelle n'est publiée** : seulement une médiane par IRIS ou commune, et seulement à partir de 5 ventes du même type ; le prix d'une vente isolée n'apparaît jamais. Ne retenir que les ventes d'un seul appartement ou d'une seule maison, entre 500 et 20 000 €/m².
- **Logement** : Insee, recensement de la population 2023, base infracommunale « Logement en 2023 ». Aucune licence n'est nommée sur la fiche : comme pour les chiffres de population (voir `../donnees-territoire/LISEZ-MOI.md`), **le fichier brut n'est pas copié** ; seuls cinq pourcentages calculés par nous sont publiés, avec mention de la source.
- **DPE** : agrégats par commune, extraits de la base DPE de l'ADEME (Licence Ouverte 2.0), publiés sur data.gouv.fr par un contributeur individuel (« Diagnostics de performance énergétique (DPE) des logements en France, agrégats par commune, département et région 2026 », extraction du 10/06/2026, Licence Ouverte 2.0). Ce n'est pas un fichier officiel de l'ADEME : à remplacer par un calcul direct sur la base de l'ADEME si le chiffre devient décisif. Pas de découpage par IRIS.
- **Parcelles** : DGFiP, Plan cadastral informatisé, republié par Etalab (« Cadastre », fiche : licence « fr-lo », Licence Ouverte). On ne garde que la référence (section et numéro), la contenance et le contour (simplifié à 1 m) ; ce fichier ne contient aucun propriétaire.

## Millésimes et dates

| Jeu | Millésime | Téléchargé le |
| --- | --- | --- |
| DVF | ventes de 2023 à 2025 | 21/12/2026 |
| Logement | recensement 2023 (géographie des IRIS au 01/01/2025) | 21/12/2026 |
| DPE | DPE établis depuis juillet 2021, extraction du 10/06/2026 | 21/12/2026 |
| Parcelles | Plan cadastral en vigueur (mise à jour 2024 pour la plupart) | 21/12/2026 |

## Les indicateurs

- DVF : `prixAppartement`, `prixMaison` (€/m², arrondis à 10 €, `null` sous 5 ventes), `ventes` (nombre de ventes retenues).
- Logement : `vacants` (% des logements), `maisons` (% des résidences principales), `ancien` (% construits avant 1946), `stables` (% des ménages installés depuis 10 ans ou plus), `fioul` (% des résidences chauffées au fioul).
- DPE : `passoires` (% F et G), `efg` (% E, F et G), `nbDpe`.

Format : `{ id, millesime, indicateurs: [...], communes: { code: [valeurs] }, iris: { code: [valeurs] } }`, valeurs dans l'ordre de `indicateurs`, `null` si inconnue.

## Mentions affichées

Elles s'ajoutent à l'attribution de la carte pour chaque jeu coché (voir `JEUX_DONNEES` dans `src/features/carte/jeux-donnees.ts`). Les prix, parts et nombres sont des **estimations d'ImmoCRM** calculées sur ces sources.

## Refaire la préparation

Voir `scripts/donnees-couches/LISEZ-MOI.md`.
