# Git Flow — NÉBULA

## Branche permanente

- `develop` : branche unique d'intégration et de production. Cloudflare Workers déploie la production depuis cette branche.
- `main` n'est pas utilisée comme branche de production dans le workflow actuel.

## Branches temporaires

- `feature/<sujet>` : nouvelle fonctionnalité, créée depuis `develop`, fusionnée dans `develop` par Pull Request.
- `fix/<sujet>` : correction, créée depuis `develop`, fusionnée dans `develop`.
- `refactor/<sujet>` : refactoring, créé depuis `develop`, fusionné dans `develop`.
- `test/<sujet>` : ajout ou amélioration des tests, créé depuis `develop`.
- `docs/<sujet>` : documentation, créée depuis `develop`.

## Règles

1. Une branche par modification cohérente, créée depuis le dernier `develop`.
2. Nommer les branches en kebab-case.
3. Utiliser des commits atomiques et explicites, de préférence au format Conventional Commits.
4. Ouvrir une Pull Request vers `develop`, avec description, critères d'acceptation et tests.
5. La CI doit réussir : `npm ci`, `npm test`, `npm run build` et `npx wrangler deploy --dry-run`.
6. Effectuer une revue du diff et viser au moins une approbation indépendante lorsque disponible.
7. Fusionner en Squash seulement après validation.
8. Supprimer la branche de travail après fusion, si aucune autre PR ne l'utilise.
9. Vérifier la CI post-merge, le déploiement Cloudflare et les smoke tests de production.

Le script `lint` n'est pas encore défini dans `package.json`. Il ne devient un contrôle bloquant qu'après ajout et configuration explicites.

Le processus détaillé et le diagramme Mermaid sont décrits dans [DEVELOPMENT-WORKFLOW.md](DEVELOPMENT-WORKFLOW.md).
