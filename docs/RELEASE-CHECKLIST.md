# NÉBULA — Checklist de livraison

## Contrôles automatisés

- [ ] CI GitHub Actions réussie sur la PR et sur le commit fusionné dans `develop`.
- [ ] Tests : `npm test`.
- [ ] Build TypeScript/Vite et vérification de l'artefact : `npm run build`.
- [ ] Validation Wrangler : `npx wrangler deploy --dry-run`.
- [ ] Audit npm examiné ; toute vulnérabilité doit être évaluée et documentée.
- [ ] PR fusionnées dans `develop` et branches de travail supprimées lorsqu'elles sont éligibles.

## Cloudflare Workers

Le dépôt utilise Workers Assets via `wrangler.jsonc` :
- nom du Worker : `nebula-rpg`
- répertoire statique : `./dist`
- navigation SPA : `single-page-application`

**Branche de production : `develop`.** La configuration Git/CI de Workers Builds est gérée dans Cloudflare et doit rester alignée sur cette branche.

| Paramètre | Valeur attendue |
|---|---|
| Dépôt | `Macxou/nebula-rpg` |
| Branche de production | `develop` |
| Répertoire racine | `/` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Version Node | `22` |

Ne pas configurer un second build dans Wrangler si la commande de build Cloudflare exécute déjà `npm run build`. Distinguer la commande de build CI de la configuration de déploiement Wrangler.

## Smoke tests après déploiement

1. Vérifier dans Cloudflare que le déploiement de `develop` est terminé avec succès.
2. Ouvrir l'URL de production et vérifier que l'application se charge.
3. Vérifier le chargement du service worker et du manifeste PWA.
4. Vérifier les écrans Combat, Héros/Équipement, Compétences, Butin, Monde et Atelier.
5. Vérifier les 12 emplacements, les 7 raretés et l'équipement des deux anneaux.
6. Débloquer un palier supérieur, le sélectionner, puis revenir au palier précédent.
7. Renforcer un objet équipé : vérifier le coût, la déduction des crédits, le recalcul des statistiques et la conservation des affixes.
8. Recharger l'application et vérifier la persistance du niveau de renforcement et du palier du monde.
9. Créer ou modifier une sauvegarde, recharger l'application et vérifier sa persistance.
10. Exporter une sauvegarde JSON puis tester son import sur un contexte de test.
11. Vérifier le lancement hors ligne après une première ouverture en ligne.
12. Sur une installation contenant une ancienne sauvegarde, vérifier la migration sans supprimer les données existantes.

## Critères de livraison

Une évolution est livrée lorsque :
- les contrôles CI sont réussis ;
- la PR est fusionnée dans `develop` ;
- le déploiement Cloudflare de `develop` est réussi ;
- les smoke tests pertinents sont réussis ;
- aucune régression de sauvegarde n'est constatée.

Les contrôles iPhone/Safari complets restent nécessaires pour une publication majeure. Les valeurs d'équilibrage restent ajustables après livraison ; les valeurs provisoires doivent être identifiées comme telles dans les données de contenu.
