# Contribuer à NÉBULA

## Branche de référence

`develop` est la branche d'intégration **et de production**. Il n'existe pas de branche `main` de production dans le workflow décidé.

- Ne pas pousser directement sur `develop`.
- Créer chaque branche de travail depuis le dernier `develop`.
- Une branche traite un objectif cohérent.
- Les Pull Requests ciblent exclusivement `develop`.
- Préférer des commits atomiques avec des messages explicites.
- Fusionner en Squash après validation.
- Supprimer la branche de travail après fusion lorsqu'elle n'est plus utile.

## Nommage des branches

- `feature/<sujet>` : fonctionnalité.
- `fix/<sujet>` : correction.
- `refactor/<sujet>` : restructuration sans changement fonctionnel attendu.
- `test/<sujet>` : ajout ou amélioration de tests.
- `chore/<sujet>` : outillage, documentation et maintenance.

Utiliser des noms courts, descriptifs, en minuscules et séparés par des tirets.

## Avant d'ouvrir une Pull Request

Exécuter depuis la racine :

```bash
npm ci
npm run typecheck
npm test
npm run build
npm exec -- wrangler deploy --dry-run
```

Ne pas ignorer un échec. Si une vérification ne peut pas être exécutée, l'indiquer explicitement dans la PR avec sa raison.

## Pull Request

Une PR doit :
- répondre à un seul objectif cohérent ;
- expliquer le problème et la solution ;
- décrire les changements visibles par le joueur ;
- préciser les tests exécutés ;
- signaler les risques, migrations et impacts sur les sauvegardes ;
- inclure des captures ou une courte vidéo lorsqu'elle modifie le rendu ;
- rester de taille raisonnable pour permettre une revue réelle.

## Revue et fusion

- Attendre tous les contrôles CI obligatoires au vert.
- Effectuer une revue indépendante lorsqu'un autre contributeur est disponible.
- Pour un dépôt maintenu par une seule personne, effectuer une auto-revue explicite avant fusion plutôt que simuler une approbation indépendante.
- Fusionner en Squash.
- Vérifier le résultat après fusion sur `develop`.

## Déploiement

La CI valide le build et la configuration Wrangler en mode dry-run. Cela ne constitue **pas** un déploiement Cloudflare.

Le déploiement réel, les tests de fumée et la stratégie de retour arrière doivent être configurés et vérifiés séparément avant de considérer une livraison comme publiée.
