# Git Flow — NÉBULA

## Branches permanentes
- `main` : version stable destinée à la production. Ne jamais y développer directement.
- `develop` : branche d'intégration des prochaines évolutions.

## Branches temporaires
- `feature/<sujet>` ou `feat/<sujet>` : une évolution fonctionnelle indépendante, créée depuis `develop`, fusionnée dans `develop` par Pull Request.
- `fix/<sujet>` ou `bugfix/<sujet>` : correction non urgente, créée depuis `develop`, fusionnée dans `develop`.
- `release/<version>` : stabilisation d'une version, créée depuis `develop`, fusionnée dans `main` puis réintégrée dans `develop`.
- `hotfix/<sujet>` : correction urgente de production, créée depuis `main`, fusionnée dans `main` et `develop`.

## Règles de travail
1. Une branche par modification cohérente. Ne pas regrouper plusieurs sujets sans dépendance.
2. Nommer les branches en kebab-case : `feature/automatic-skills`, `feature/inventory`, `fix/offline-timer`.
3. Commits courts et explicites, de préférence au format Conventional Commits : `feat(combat): ...`, `fix(save): ...`, `test(combat): ...`, `docs(git): ...`.
4. Ouvrir une Pull Request vers `develop`. La CI doit réussir avant fusion.
5. Utiliser Squash merge pour garder un historique lisible par évolution.
6. Ne pas pousser directement sur `main` ou `develop` hors opération de maintenance exceptionnelle.
7. Les branches `feature/*`, `feat/*`, `fix/*`, `bugfix/*`, `chore/*`, `refactor/*` et `docs/*` sont supprimées automatiquement après fusion dans `develop`.
8. Les branches `release/*` sont supprimées automatiquement après fusion dans `main`. Les branches `hotfix/*` sont conservées jusqu'à la fin de leur double intégration.

La suppression automatique ne concerne que les branches du même dépôt. Avant suppression, le workflow vérifie que la tête de branche correspond exactement au commit de la PR fusionnée et qu’aucune PR n’est encore ouverte depuis cette branche. Si de nouveaux commits ont été ajoutés après la fusion, la branche est conservée. Les branches permanentes `main` et `develop`, les branches de fork et les branches non fusionnées ne sont jamais supprimées.

## Publication
- Une version candidate est préparée sur `release/x.y.z`.
- La version validée est fusionnée dans `main` et identifiée par un tag `vX.Y.Z`.
- Le code de publication est ensuite réintégré dans `develop`.

## État initial
Le dépôt avait déjà reçu plusieurs commits directement sur `main` avant l'adoption de ce flux. Ils sont conservés sans réécriture de l'historique. `develop` démarre depuis cet état. Toutes les nouvelles modifications suivent les règles ci-dessus.
