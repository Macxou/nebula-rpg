# Workflow de développement — NÉBULA RPG

## Décision de référence

- `develop` est la branche d'intégration **et la branche de production**.
- Cloudflare Workers déploie la production depuis `develop`.
- `main` n'est pas utilisée comme branche de production dans le workflow actuel.
- Toute évolution passe par une branche de travail et une Pull Request vers `develop`.

Toute modification de cette stratégie nécessite une décision explicite et une mise à jour coordonnée de la configuration Cloudflare et de cette documentation.

## Cycle de développement

```mermaid
flowchart TD
    A["Branche feature/*, fix/*, refactor/* ou test/*<br/>créée depuis develop"]
    B["Développement local<br/>commits atomiques"]
    C["Tests locaux<br/>unitaires et intégration"]
    D["Pull Request vers develop<br/>description, contexte et critères d'acceptation"]
    E["CI automatique<br/>TypeScript, tests, build et validation Wrangler"]
    F["Code review<br/>au moins 1 approbation indépendante lorsque disponible"]
    G["Merge squash sur develop<br/>suppression de la branche"]
    H["CI post-merge sur develop"]
    I["Déploiement Cloudflare Workers"]
    J["Smoke tests en production"]
    K["Fonctionnalité livrée"]

    A --> B --> C --> D --> E
    E -->|Échec| B
    E -->|Succès| F
    F -->|Corrections demandées| B
    F -->|Approuvée| G
    G --> H
    H -->|Échec| B
    H -->|Succès| I
    I --> J --> K
```

## Branches

| Branche | Usage | Branche de départ | Destination |
|---|---|---|---|
| `develop` | Intégration et production | — | — |
| `feature/<sujet>` | Nouvelle fonctionnalité | `develop` | PR vers `develop` |
| `fix/<sujet>` | Correction | `develop` | PR vers `develop` |
| `refactor/<sujet>` | Refactoring sans changement fonctionnel attendu | `develop` | PR vers `develop` |
| `test/<sujet>` | Ajout ou amélioration des tests | `develop` | PR vers `develop` |
| `docs/<sujet>` | Documentation | `develop` | PR vers `develop` |

Une branche porte un sujet cohérent. Utiliser le kebab-case et des commits atomiques, idéalement au format Conventional Commits (par exemple `feat(loot): ...`, `fix(save): ...`, `test(combat): ...`).

## Travail local

Avant de commencer :

1. Mettre à jour les références locales depuis `develop`.
2. Créer une branche dédiée depuis le dernier `develop`.
3. Installer les dépendances avec `npm ci`.
4. Développer en gardant les changements limités au sujet.
5. Ajouter ou adapter les tests dans le même changement que le comportement.
6. Exécuter les contrôles locaux avant d'ouvrir la PR.

Commandes de référence :

```bash
npm ci
npm test
npm run build
npx wrangler deploy --dry-run
```

Le projet définit actuellement les scripts `test` et `build`. Le script `build` exécute TypeScript, Vite et le contrôle de l'artefact de release. Aucun script `lint` n'est actuellement déclaré dans `package.json` : ne pas considérer le lint comme un contrôle actif tant qu'un outil, une configuration, un script npm et son job CI n'ont pas été ajoutés.

## Tests attendus

| Niveau | Objectif | Exemples |
|---|---|---|
| Unitaires | Vérifier une règle isolément | dégâts, loot, équipement, démantèlement, progression |
| Intégration | Vérifier la collaboration de modules | sauvegarde, migrations, chargement, progression hors ligne |
| UI | Vérifier les interactions visibles | équiper/déséquiper, recycler, filtres, navigation |
| Smoke tests | Vérifier le service réellement déployé | chargement, navigation critique, sauvegarde et reprise |

Les tests doivent être déterministes, isolés des données personnelles et ne pas dépendre d'un service externe non maîtrisé. Toute correction de bug doit inclure un test de non-régression lorsque cela est pertinent.

## Pull Request et CI

Chaque PR vers `develop` doit fournir :

- un titre explicite et une description du problème, de la solution et des impacts ;
- les critères d'acceptation et les éventuelles limites connues ;
- les tests ajoutés/modifiés et les commandes exécutées ;
- les captures ou étapes de vérification pour un changement UI, si utile.

La CI de PR doit au minimum vérifier :

1. installation reproductible avec `npm ci` ;
2. vérification TypeScript et build de production via `npm run build` ;
3. tests via `npm test` ;
4. validation du déploiement via `npx wrangler deploy --dry-run`.

Un échec de ces contrôles bloque la fusion. Le lint deviendra bloquant après sa mise en place effective.

La revue doit examiner la correction fonctionnelle, la lisibilité, les responsabilités, les risques de régression, la sécurité des sauvegardes et la couverture de tests. Viser au moins une approbation indépendante. Si aucun autre reviewer n'est disponible, effectuer une revue documentée du diff ; ne pas fabriquer une approbation.

## Fusion et livraison

1. Fusionner par **Squash** uniquement lorsque la CI est verte et la revue terminée.
2. Cibler exclusivement `develop`.
3. Supprimer la branche de travail après fusion lorsqu'elle est fusionnée et qu'aucune PR ne l'utilise encore.
4. Vérifier la CI déclenchée par le push sur `develop`.
5. Laisser Cloudflare Workers déployer depuis `develop`.
6. Vérifier le statut du déploiement et effectuer des smoke tests sur l'URL de production.
7. Ne déclarer la fonctionnalité livrée qu'après vérification de la version effectivement publiée.

Si la CI post-merge ou le déploiement échoue, diagnostiquer et corriger via une nouvelle branche et une PR vers `develop`. Ne pas contourner les contrôles par un push direct.

## Garde-fous

- Pas de développement direct sur `develop`.
- Pas de merge si les tests, le build ou le dry-run échouent.
- Pas de suppression d'une branche non fusionnée.
- Pas de modification du format de sauvegarde sans tests de compatibilité/migration.
- Pas de déclaration de succès de production sur la seule base d'un build local ou d'une CI verte : le déploiement et le smoke test doivent être vérifiés séparément.
