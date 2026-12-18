# NÉBULA

Le dépôt a été réinitialisé pour reconstruire le jeu sur une base propre.

## État actuel

- Le code de gameplay précédent a été retiré.
- Le dépôt conserve son historique Git.
- La branche `develop` reste la branche d'intégration et de production.
- La fondation web reste basée sur React, TypeScript et Vite.
- Phaser reste disponible comme dépendance pour le futur rendu de jeu.
- La configuration PWA et Cloudflare Workers Assets est conservée.
- Aucun accès aux anciennes sauvegardes locales n'est effectué par cette version minimale.

Cette base ne constitue pas encore une boucle de jeu : elle sert de point de départ technique.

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

## Structure

- `src/App.tsx` : composition de l'application.
- `src/main.tsx` : point d'entrée React.
- `src/styles.css` : styles globaux.
- `vite.config.ts` : build Vite et génération du service worker.
- `wrangler.jsonc` : publication des assets statiques sur Cloudflare Workers.

## Workflow Git

- Créer chaque branche de travail depuis `develop`.
- Cibler `develop` pour chaque Pull Request.
- Exécuter tests, build et dry-run Wrangler avant fusion.
- Fusionner en Squash après revue et CI verte.
- Ne pas utiliser `main` comme branche de production sans décision explicite.
