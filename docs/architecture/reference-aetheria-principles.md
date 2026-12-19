# Référence d'architecture — Aetheria RPG

## Objectif

Utiliser [ai-pop/aetheria-rpg](https://github.com/ai-pop/aetheria-rpg) comme source d'inspiration pour les principes d'architecture de NÉBULA RPG, sans changer le genre ni le périmètre fonctionnel du jeu.

Aetheria est présenté comme un RPG textuel piloté par des agents LLM. Son dépôt public précise qu'il s'agit d'un dépôt de distribution et de documentation, sans code source du jeu. NÉBULA ne reprend donc ni son moteur, ni ses agents, ni ses ressources. La référence porte uniquement sur les principes explicitement documentés.

## Principes retenus

1. **Le moteur est l'autorité.** Le résultat d'une action est calculé par les règles du domaine. L'interface et les descriptions affichent le résultat établi ; elles ne décident pas des règles.
2. **L'état du monde est explicite.** Inventaire, équipement, statistiques, effets, quêtes, progression, lieux et entités persistantes sont représentés par des données validées et sauvegardées.
3. **Les règles sont des données lorsque c'est pertinent.** Objets, compétences, espèces, recettes, tables de butin et paramètres d'équilibrage doivent être séparés du rendu. Éviter toutefois un moteur de règles générique prématuré.
4. **Les responsabilités sont séparées.** Le domaine contient les règles pures ; l'application orchestre les cas d'usage ; l'infrastructure gère stockage et adaptateurs ; React présente l'interface ; Phaser rend le monde et transmet les entrées.
5. **Les opérations importantes sont atomiques et testables.** Une transaction de jeu valide ses préconditions, applique les changements ensemble et retourne un résultat explicite. Une erreur ne doit pas laisser un état partiellement modifié.
6. **La reprise ne doit pas dupliquer les effets.** Les sauvegardes et migrations sont versionnées. Les opérations rejouables doivent être déterministes ou protégées contre une double application.
7. **Les erreurs sont visibles et récupérables.** Distinguer erreur de validation, sauvegarde corrompue, version non prise en charge et panne d'interface ; ne jamais écraser silencieusement une sauvegarde illisible.
8. **Pas de dépendance IA pour le gameplay V1.** Les dialogues et descriptions sont écrits ou déterminés localement. Aucun fournisseur LLM, réseau ou service distant n'est requis pour jouer.

## Architecture cible NÉBULA

- **Domain** : modèles et règles TypeScript pures, sans React, Phaser, stockage navigateur ni réseau.
- **Application** : cas d'usage explicites (équiper, déséquiper, démanteler, récolter, combattre, capturer, progresser), validation et orchestration.
- **Infrastructure** : repository de sauvegarde, migrations, sérialisation et adaptateurs de plateforme.
- **UI React** : inventaire, équipement, bestiaire, quêtes, confirmations et panneaux.
- **Rendu Phaser** : carte, sprites, animations, collisions et collecte des commandes d'entrée ; aucune règle métier faisant autorité.

Le domaine reste déterministe lorsque le résultat doit être reproductible. L'état aléatoire nécessaire est fourni au domaine et persisté dans la sauvegarde. Les données de contenu sont versionnées avec le jeu.

## Deux options d'implémentation examinées

### A. Domaine pur + cas d'usage explicites — retenu

- Avantages : dépendances réduites, tests unitaires rapides, débogage clair, facile à faire évoluer.
- Inconvénients : certains cas d'usage peuvent nécessiter des services métier partagés ; discipline nécessaire pour éviter la duplication.
- Risques : orchestration dispersée si les cas d'usage ne sont pas regroupés.
- Complexité : faible à moyenne.
- Évolutivité : adaptée à la V1 et à l'ajout progressif de systèmes.

### B. Moteur générique de règles / événements dès la V1 — non retenu

- Avantages : extensibilité potentielle pour de nombreux effets, réactions et contenus configurables.
- Inconvénients : abstractions, sérialisation et débogage plus complexes ; coût initial élevé.
- Risques : construire un framework avant d'avoir assez de mécaniques réelles pour le justifier.
- Complexité : élevée.
- Évolutivité : intéressante à grande échelle, mais prématurée pour le périmètre actuel.

## Garde-fous

- Ne pas introduire d'agents LLM, de backend ou de dépendance réseau pour reproduire Aetheria.
- Ne pas transformer NÉBULA en RPG textuel : la référence gameplay reste MegaAethric et le jeu demeure un RPG graphique 2D.
- Ne pas créer un système générique si un modèle explicite répond simplement au besoin.
- Ne pas considérer une action comme réussie avant que le domaine et la persistance aient confirmé son résultat.
- Ajouter des tests de domaine pour chaque nouvelle règle et des tests de migration pour chaque évolution du format de sauvegarde.

## Périmètre de cette référence

Cette documentation ne modifie aucun comportement du jeu. Elle formalise les contraintes d'architecture à appliquer aux prochaines fonctionnalités, notamment équipement, démantèlement, combat, invocations et progression.
