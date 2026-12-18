# NÉBULA RPG

Jeu idle RPG solo : le combat est automatique, la progression est persistante et le monde se développe par zones et paliers.

## État du développement

La reconstruction avance par tranches verticales. La première tranche pose le domaine indépendant de l'interface :

- Valeurs numériques à mantisse/exposant pour éviter les limites des nombres JavaScript.
- Progression de personnage et déblocage progressif des classes.
- Trois zones, ennemis normaux, élites et boss.
- Combat automatique déterministe, traité aux événements d'attaque plutôt qu'à chaque frame.
- Régénération, récompenses d'expérience/crédits et reprise après défaite.
- Paliers de monde sélectionnables, débloqués par niveau.

La persistance, le butin/équipement et l'interface de jeu seront ajoutés par tranches séparées. Cette PR ne prétend pas encore livrer une V1 jouable complète.

## Prérequis

- Node.js 22+
- npm 10+

## Commandes

```bash
npm ci
npm run dev
npm test
npm run build
npx wrangler deploy --dry-run
```

## Architecture

Voir [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Workflow Git

- Créer chaque branche de travail depuis `develop`.
- Cibler `develop` pour chaque Pull Request.
- Exécuter tests, build et dry-run Wrangler avant fusion.
- Fusionner en Squash après revue et CI verte.
- Ne pas utiliser `main` comme branche de production sans décision explicite.
