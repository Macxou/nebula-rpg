# Architecture technique

## Couches

### Domaine — `src/domain`

Règles métier pures et déterministes :
- progression du personnage ;
- combat et calculs de dégâts ;
- monde, zones, ennemis et paliers ;
- valeurs numériques de grande amplitude ;
- générateur pseudo-aléatoire sérialisable.

Le domaine ne dépend ni de React, ni de Phaser, ni d'IndexedDB, ni du navigateur.

### Application — `src/application`

Orchestration des cas d'usage :
- création d'une partie ;
- avancement de la simulation ;
- sélection d'une zone ou d'un palier ;
- récompenses et reprise après défaite.

L'application appelle le domaine et produit un nouvel état. Elle ne manipule pas le DOM.

### Infrastructure — `src/infrastructure` (à construire)

Adaptateurs concrets :
- sauvegarde IndexedDB et migrations ;
- graine initiale issue de l'environnement ;
- import/export de sauvegarde ;
- intégration du rendu Phaser.

### Interface — React / Phaser

React présente l'état et transmet les commandes. Phaser dessine l'arène et les effets.
Le rendu ne décide jamais du résultat d'un combat et ne fait pas avancer la simulation.

## Invariants

1. **Déterminisme** : état initial + durée simulée + état RNG donnent le même résultat.
2. **Simulation indépendante du rendu** : ralentir, masquer ou accélérer l'affichage ne change pas les règles.
3. **Événementiel** : la simulation saute directement aux prochaines attaques ; elle ne parcourt pas chaque frame.
4. **Progression large** : XP, PV, dégâts et récompenses utilisent `BigValue`, pas des nombres flottants non bornés.
5. **Compatibilité** : les nouvelles données persistées seront optionnelles ou migrées explicitement.
6. **Tests** : les règles du domaine sont testées sans navigateur ni Phaser.

## Arborescence cible

```text
src/
  domain/
    shared/
    character/
    combat/
    world/
    equipment/
    loot/
  application/
    game/
    persistence/
    equipment/
  infrastructure/
    persistence/
    random/
    rendering/
  App.tsx
  main.tsx
```

Les répertoires sont créés au rythme des fonctionnalités ; aucune couche vide n'est ajoutée à l'avance.
