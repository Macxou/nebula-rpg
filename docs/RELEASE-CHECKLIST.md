# NÉBULA — Checklist de livraison

## Contrôles automatisés

- [ ] CI GitHub Actions : tests et build réussis sur le commit candidat.
- [ ] Audit npm : aucune vulnérabilité connue dans l'arbre de dépendances.
- [ ] PR fusionnées dans `develop`, sans branches de travail non fusionnées supprimées.
- [ ] Build Vite produit `dist/index.html`, les bundles, le manifeste PWA, les icônes et `dist/sw.js`.

## Cloudflare Workers Builds

Le dépôt utilise Workers Assets via `wrangler.jsonc` :
- nom du Worker : `nebula-rpg`
- répertoire statique : `./dist`
- navigation SPA : `single-page-application`

Les paramètres Git/CI de Workers Builds sont stockés dans Cloudflare, pas dans `wrangler.jsonc`. Dans le tableau de bord Cloudflare, vérifier pour le Worker `nebula-rpg` :

| Paramètre | Valeur attendue |
|---|---|
| Dépôt | `Macxou/nebula-rpg` |
| Branche de production | `main` |
| Répertoire racine | `/` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Preview command | `npx wrangler preview` |
| Version Node | `22` |

Ne pas configurer un second build dans Wrangler si le Build command du tableau de bord exécute déjà `npm run build`. Workers Builds distingue la commande de build CI de la configuration de déploiement Wrangler.

## Validation réelle sur iPhone

À effectuer après un déploiement de production réussi :

1. Ouvrir l'URL de production dans Safari et ajouter NÉBULA à l'écran d'accueil.
2. Relancer l'application depuis l'icône et vérifier le mode standalone.
3. Vérifier le chargement du combat, des écrans Héros, Compétences, Butin, Monde et Sauvegarde.
4. Vérifier qu'une sauvegarde locale est créée, puis exporter un fichier JSON.
5. Tester l'import du fichier exporté et confirmer que la progression est restaurée.
6. Fermer complètement l'application, activer le mode avion et vérifier le lancement hors ligne.
7. Réactiver le réseau et vérifier que la mise à jour du service worker n'efface pas la progression.
8. Sur une installation contenant une ancienne sauvegarde, vérifier la migration avant toute suppression des données Safari.

## Critères de publication

La fusion vers `main) est autorisée seulement lorsque :
- les contrôles GitHub sont réussis ;
- Workers Builds a produit un déploiement de production réussi ;
- le smoke test HTTP de l'application et du service worker est réussi ;
- les contrôles iPhone ci-dessus ont été effectués ;
- aucune sauvegarde utilisateur n'est perdue pendant les migrations.

Les valeurs d'équilibrage restent ajustables après la première publication. Les valeurs provisoires doivent être identifiées comme telles dans les données de contenu.
