# Déploiement Cloudflare Workers

NÉBULA est une SPA React/Vite publiée sur **Cloudflare Workers Static Assets**. Le navigateur exécute React et Phaser ; le Worker distribue les fichiers du build Vite depuis le réseau Cloudflare. Aucun serveur Node.js permanent n'est nécessaire.

## Configuration versionnée

Le fichier `wrangler.jsonc` est la source de vérité du runtime :

- Worker : `nebula-rpg` (le nom doit correspondre au nom du Worker dans Cloudflare).
- Assets : `./dist`.
- Routes SPA : `single-page-application`, pour servir `index.html` sur les routes client inconnues.
- Compatibilité : date définie dans `wrangler.jsonc`.

La CI exécute déjà `npm run build` et `wrangler deploy --dry-run` après les tests.

## Configuration Workers Builds

Dans Cloudflare Dashboard > Workers & Pages > `nebula-rpg` > Settings > Build :

| Paramètre | Valeur |
| --- | --- |
| Repository | `Macxou/nebula-rpg` |
| Root directory | `/` |
| Production branch | `main` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Preview builds | Activés |
| Preview command | `npx wrangler preview` |

Utiliser Node.js 22 pour l'environnement de build.

Les commits sur `main` déclenchent un déploiement de production. Les branches non-production, dont `develop` et les branches de Pull Request, déclenchent des previews lorsque les Preview Builds sont activés. Elles ne publient pas la production.

Workers Builds conserve ses paramètres de connexion Git, de branches, de commandes et de variables dans le Dashboard ; ils ne sont pas définis par `wrangler.jsonc`.

## Vérifications et déploiement local

```bash
npm ci
npm test
npm run build
npx wrangler deploy --dry-run
npx wrangler deploy
```

La commande de déploiement réel nécessite une authentification Wrangler sur le compte Cloudflare cible. En CI Cloudflare, Workers Builds fournit cette authentification.

## Bascule depuis Cloudflare Pages

Ne supprimer ni le projet Pages ni son domaine avant d'avoir vérifié le Worker via son URL `workers.dev`. Après validation, rattacher le domaine de production au Worker dans Cloudflare, puis vérifier les routes SPA, les ressources PWA et l'installation iOS. Le rattachement du domaine et la configuration Workers Builds sont des opérations de compte Cloudflare à effectuer dans le Dashboard.
