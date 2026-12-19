# Architecture du code — état de la branche

Ce document décrit l'architecture réellement présente dans cette branche de refactorisation. Il ne décrit pas une architecture cible idéale.

## Vue d'ensemble

```mermaid
flowchart TB
  Player[Joueur]
  subgraph Presentation[Présentation]
    App[React · App.tsx]
    Viewport[GameViewport]
  end
  subgraph Rendering[Rendu]
    Scene[Phaser · ExplorationScene]
    Terrain[Terrain et déplacement]
    Assets[Assets locaux]
  end
  subgraph Application[Application]
    Session[useGameSession]
    Facade[game.ts · agrégat et façade]
    Interactions[exploration/interactions.ts]
    Combat[combat.ts]
    Equipment[equipment.ts]
    World[world.ts]
    Stats[stats.ts]
  end
  subgraph Domain[Domaine]
    Character[character]
    WorldRules[world]
    CombatRules[combat]
    Loot[equipment / loot]
    Gear[equipment]
    Summons[summons]
    Values[shared / bigValue]
  end
  subgraph Infrastructure[Infrastructure]
    Repository[LocalStorageGameSaveRepository]
    Storage[(localStorage)]
  end

  Player --> App
  App <--> Viewport
  Viewport <--> Scene
  Scene --> Terrain
  Scene --> Assets
  App --> Session
  App --> Facade
  App --> Interactions
  Interactions --> Combat
  Session --> Facade
  Facade --> Combat
  Facade --> Equipment
  Facade --> World
  Combat --> Stats
  Equipment --> Stats
  World --> Stats
  Combat --> Character
  Combat --> WorldRules
  Combat --> CombatRules
  Combat --> Loot
  Combat --> Summons
  Equipment --> Gear
  Stats --> Character
  Stats --> Gear
  Stats --> WorldRules
  Session --> Repository
  Repository --> Storage
```

## Responsabilités observées

| Élément | Responsabilité actuelle |
| --- | --- |
| `App.tsx` | État d'écran React, messages, sélection de cible et orchestration des interactions UI. |
| `GameViewport.tsx` | Cycle de vie Phaser et traduction des événements Phaser en callbacks React. |
| `ExplorationScene.ts` | Carte, rendu, déplacement clavier/tactile/clic, détection des lieux proches et émission des événements d'interaction. |
| `useGameSession.ts` | Chargement de la sauvegarde, état courant, mutations, sauvegarde immédiate et sauvegarde périodique. |
| `game.ts` | Définition de `GameState`, création initiale et façade de compatibilité des cas d'utilisation. |
| `exploration/interactions.ts` | Transforme une interaction spatiale en résultat applicatif (démarrer une rencontre ou afficher un message). |
| `combat.ts` | Démarrage, projection et résolution des combats, attribution des récompenses. |
| `equipment.ts` | Équipement, retrait et démantèlement d'objets. |
| `world.ts` | Sélection de zone/niveau de monde et réanimation. |
| `stats.ts` | Calcul des statistiques de combat dérivées de l'équipement. |
| `domain/**` | Règles métier et calculs indépendants de React et Phaser. |
| `LocalStorageGameSaveRepository` | Sérialisation, validation, migration et persistance locale versionnée. |

## Flux d'interaction dans l'exploration

```mermaid
sequenceDiagram
  actor Player as Joueur
  participant Scene as ExplorationScene
  participant Viewport as GameViewport
  participant App as App.tsx
  participant UseCase as application/exploration/interactions.ts
  participant Combat as application/game/combat.ts

  Player->>Scene: E / clic / bouton INTERAGIR
  Scene->>Scene: Vérifie le lieu à proximité
  Scene->>Viewport: nebula-poi-interact(id, title, detail)
  Viewport->>App: onInteract(interaction)
  alt id = marches-gate
    App->>UseCase: resolveExplorationInteraction(game, interaction)
    UseCase->>Combat: startTurnBasedEncounter(game)
    Combat-->>UseCase: état de combat
    UseCase-->>App: résultat encounter
    App->>App: Affiche l'écran de combat
  else autres lieux
    UseCase-->>App: résultat message
    App->>App: Met à jour le message descriptif
  end
```

**Limitation fonctionnelle connue :** actuellement, seul `marches-gate` démarre une mécanique de jeu (le combat). Les autres lieux, dont l'auberge, la forge, le sanctuaire, la mine et l'émissaire, affichent uniquement leur texte descriptif. Le bouton tactile n'est donc pas une action métier générique : il déclenche le même événement que la touche E. C'est une limite de gameplay, pas une absence de remontée d'événement.

## Flux du combat

```mermaid
sequenceDiagram
  participant App as App.tsx
  participant Combat as application/game/combat.ts
  participant Rules as domain/combat/turnBasedCombat
  participant Session as useGameSession
  participant Save as LocalStorageGameSaveRepository

  App->>Combat: startTurnBasedEncounter(game)
  Combat->>Rules: createTurnBasedCombat(...)
  Rules-->>App: battle
  App->>Combat: resolveGameTurn(game, battle, action)
  Combat->>Rules: resolvePlayerTurn(...)
  Rules-->>Combat: résultat et événements
  Combat->>Combat: synchronise l'état persistant
  opt victoire
    Combat->>Combat: attribue XP, crédits et butin
  end
  Combat-->>App: game + battle + events + outcome
  App->>Session: updateGame(nextGame)
  Session->>Save: save(nextGame)
```

## Flux de sauvegarde

```mermaid
sequenceDiagram
  participant UI as React / App
  participant Session as useGameSession
  participant Ref as gameRef
  participant Repo as LocalStorageGameSaveRepository
  participant Storage as localStorage

  UI->>Session: updateGame(updater)
  Session->>Ref: met à jour l'état courant
  Session->>UI: met à jour React
  Session->>Repo: save immédiat
  Repo->>Storage: écrit le JSON versionné
  Note over Session,Storage: Un timer périodique et pagehide sauvegardent également l'état courant.
```

## Limites et prochaines étapes

1. Les interactions des lieux autres que la Porte des Marches sont informatives uniquement. Chaque lieu devra être relié à un cas d'utilisation concret avant d'être présenté comme fonctionnel.
2. `App.tsx` conserve encore l'orchestration de l'écran et plusieurs détails de présentation. Une extraction de contrôleurs/hooks UI sera évaluée après stabilisation des interactions.
3. `useGameSession` utilise une référence mutable pour exposer l'état le plus récent aux sauvegardes et éviter les closures obsolètes. Ce mécanisme doit rester couvert par les tests de persistance.
4. Le dépôt local est la seule persistance actuellement implémentée ; aucune synchronisation cloud ou multi-appareil n'est fournie.

## Direction de refactorisation

Le découpage de `game.ts` en modules de cas d'utilisation est volontairement incrémental. `game.ts` reste une façade stable pour ne pas imposer une migration immédiate à ses consommateurs. Les modules spécialisés peuvent ensuite être testés et faire évoluer leurs responsabilités séparément.
