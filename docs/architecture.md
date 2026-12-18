# Architecture cible

## Objectifs

- Garder les règles de jeu testables sans navigateur.
- Séparer la simulation, l'interface et le rendu.
- Permettre l'évolution du jeu sans couplage global.
- Garantir une simulation déterministe pour le combat et la progression hors ligne.
- Préserver les données du joueur par des sauvegardes versionnées et des migrations testées.
- Maintenir une expérience fluide sur Safari/iOS et les appareils moins puissants.

## Couches et responsabilités

### Présentation — React

Responsable des écrans, menus, formulaires, navigation, accessibilité et adaptation mobile/desktop.

React ne porte pas les règles métier et ne pilote pas directement les calculs de simulation.

### Rendu — Phaser

Responsable des scènes, sprites, animations, caméra, effets et interactions spatiales.

Phaser ne devient pas la source de vérité de l'état du jeu. Le rendu observe un état préparé par les couches applicatives.

### Application

Contient les cas d'utilisation qui orchestrent les actions du joueur et les systèmes du jeu : démarrer un combat, réclamer une récompense, équiper un objet, démanteler un équipement ou calculer une progression hors ligne.

Cette couche coordonne le domaine et les ports d'infrastructure sans dépendre des API concrètes du navigateur.

### Domaine

Contient les règles métier, les entités, les valeurs, les politiques et les moteurs de simulation.

Le domaine ne dépend pas de React, Phaser, du DOM, de Cloudflare ou d'IndexedDB. Les calculs importants doivent être déterministes et testables avec des entrées contrôlées.

### Infrastructure

Fournit les implémentations concrètes : stockage local, IndexedDB, horloge, génération aléatoire contrôlée, import/export et migrations de sauvegarde.

Les dépendances externes sont accessibles derrière des interfaces définies côté application ou domaine selon leur responsabilité.

## Flux de dépendances

Les dépendances pointent vers les règles métier, jamais l'inverse :

- Présentation appelle les cas d'utilisation.
- Phaser reçoit les données nécessaires au rendu et remonte des intentions d'interaction.
- Application orchestre les opérations du domaine.
- Infrastructure implémente les ports attendus par l'application.

Éviter les abstractions prématurées : créer une interface lorsqu'une frontière réelle, un besoin de test ou plusieurs implémentations le justifient.

## Simulation

- Les calculs de combat et de progression ne dépendent pas du nombre d'images par seconde.
- L'aléatoire est piloté par une source contrôlable afin de rendre les tests reproductibles.
- Les durées et règles de simulation sont explicites.
- La progression hors ligne réutilise les règles de simulation du jeu actif ; elle ne doit pas constituer un second moteur divergent.
- Les optimisations doivent préserver les résultats métier et être couvertes par des tests de non-régression.

## Persistance

- Les sauvegardes ont un numéro de version explicite.
- Toute évolution incompatible passe par une migration déterministe et testée.
- Une migration ne doit pas écraser silencieusement une sauvegarde invalide.
- Les opérations de sauvegarde et de migration sont indépendantes de l'interface.

## Organisation du code

La structure exacte des dossiers sera décidée au moment de la première tranche verticale. Éviter de créer dès maintenant des dizaines de dossiers vides ou des abstractions sans usage.

Les modules doivent être organisés par capacité métier ou responsabilité, avec des frontières explicites et des API publiques limitées.

## Qualité du rendu

Toute fonctionnalité visuelle doit être vérifiée :
- sur un viewport mobile étroit et un viewport desktop ;
- sur Safari/iOS lorsque les API ou interactions sont concernées ;
- avec des états chargement, vide, erreur et succès pertinents ;
- avec des animations qui ne bloquent pas les interactions ;
- avec une solution adaptée lorsque la préférence de réduction des animations est activée.

Les assets finaux doivent respecter une direction artistique documentée. Les placeholders ne sont pas acceptables dans une fonctionnalité déclarée terminée.

## Performance

Mesurer avant d'optimiser. Surveiller en particulier le poids des assets, le nombre d'objets animés, les allocations répétées et le coût des mises à jour React/Phaser.

Toute optimisation doit préserver la lisibilité et la testabilité.


## Première tranche implémentée

Les modules suivants constituent le premier noyau métier :

- `src/domain/shared/bigValue.ts` : valeurs non négatives à mantisse/exposant, sérialisables en JSON.
- `src/domain/random/seededRandom.ts` : RNG xorshift32 déterministe, état persistant.
- `src/domain/character/character.ts` : courbe XP, niveaux, statistiques de base et déblocage de classes.
- `src/domain/world/world.ts` : trois zones, catalogue d'ennemis, paliers et scaling.
- `src/domain/combat/combat.ts` : résolution des attaques et régénération aux instants d'événements.
- `src/application/game/game.ts` : orchestration des combats, récompenses, changements de zone/palier et reprise.

Cette tranche ne comprend pas encore l'interface de combat, les objets, le butin, la sauvegarde ni la simulation hors ligne. Ces éléments restent des étapes obligatoires avant de qualifier la V1 de jouable.
