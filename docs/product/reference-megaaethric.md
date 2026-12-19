# Référence fonctionnelle — MegaAethric

## Objectif

Utiliser [TheMegafuji/MegaAethric](https://github.com/TheMegafuji/MegaAethric) comme référence d'ergonomie et de couverture fonctionnelle pour NÉBULA RPG, sans reprendre son code, ses ressources, ses données ou son identité visuelle.

Cette référence doit être interprétée correctement : le dépôt MegaAethric se présente comme un client personnalisé de Hero of Aethric qui ajoute des modifications et des automatismes. Ce n'est pas le code source du jeu original. Le dépôt expose principalement un bundle JavaScript compilé ; les comportements internes ne sont donc pas suffisamment documentés pour être réimplémentés à partir de ce seul dépôt.

## Matrice fonctionnelle

| Domaine observé dans MegaAethric | Capacité décrite par le dépôt | Adaptation NÉBULA | V1 |
|---|---|---|---|
| Déplacement | Auto-walk depuis une destination cliquée | Déplacement libre au clavier, clic destination et joystick tactile ; navigation assistée facultative uniquement si elle ne remplace pas le contrôle | Oui |
| Carte et navigation | Téléportation vers villes/tours et coordonnées | Carte du monde, lieux identifiés, points d'intérêt et accès progressifs ; aucune téléportation de triche | Partiel |
| Interactions | Interaction sans limite | Interactions contextuelles avec PNJ, bâtiments, ressources et portes ; règles explicites de portée et d'état | Oui |
| Rencontres | Affichage des monstres présents dans la zone, liste ciblable | Rencontres visibles et sélectionnables dans le monde ; niveau, famille et danger lisibles avant engagement si cohérent avec le design | Oui |
| Combat | Sélecteur d'attaque, automatisation du combat et rematch | Combat au tour par tour ; le joueur choisit l'action du personnage, les invocations agissent automatiquement selon leurs compétences et leur IA | Oui |
| Soins | Auto-heal selon un seuil configurable | Objets/compétences de soin choisis par le joueur ; aucun déclenchement caché en combat. Hors combat, une option de soin automatique pourra être évaluée séparément | Plus tard |
| Récolte | Auto-gather de coffres, bois, pierre et autres collectables | Ressources visibles, interactions de récolte, outils/conditions et récompenses déterministes | Oui |
| Codex | Sélection et blacklist de monstres pour le ciblage | Bestiaire de découverte, fiches d'espèces, état rencontré/étudié/obtenu ; filtres de collection, sans blacklist de combat automatique en V1 | Oui |
| Filtres | Filtres sur PNJ, collectables, boss, souvenirs et monstres | Filtres de carte et d'inventaire, recherche et tri persistants si utiles ; filtres accessibles sur mobile | Oui |
| Groupe | Préférence de combats avec amis | Pas de multijoueur en V1 ; système d'équipe locale d'invocations avec emplacements débloqués | Non |
| Boutique | Achat automatique d'objets jugés intéressants | Boutique avec prix, quantité, comparaison et confirmation explicite ; pas d'achat automatique en V1 | Plus tard |
| Confort visuel | Suppression animations, zoom étendu | Réglages d'accessibilité : vitesse/activation des animations, zoom lisible et interface responsive, sans supprimer les retours de combat essentiels | Partiel |
| Triche / modification du client | Téléportation instantanée, suppression collisions, speedhack, interactions illimitées | Exclu : NÉBULA implémente ses propres règles de progression, collisions et déplacements | Non |

## Principes de conception retenus

1. **Le monde est la navigation principale.** Les listes et filtres complètent la carte, ils ne remplacent pas l'exploration.
2. **Toute action importante est explicite.** Pas de dépense, destruction, achat ou engagement de combat silencieux.
3. **Les automatismes concernent les compagnons, pas les décisions centrales du joueur.** Les invocations exécutent leur rôle automatiquement ; le joueur garde le contrôle de son personnage.
4. **Les filtres sont des outils d'information.** Ils ne modifient pas les règles de spawn, de loot ou de ciblage.
5. **Le confort ne doit pas devenir de la triche.** Les options de déplacement, zoom et animation doivent respecter les règles du monde.
6. **Le jeu reste offline et local en V1.** Pas de service distant nécessaire au gameplay.

## Architecture cible

- Domaine TypeScript pur pour inventaire, équipement, démantèlement, récolte, combat, bestiaire et progression.
- Couche application pour orchestrer les cas d'usage et les transactions.
- React pour les écrans, filtres, confirmations et panneaux.
- Phaser uniquement pour le rendu du monde, les collisions et les entrées de déplacement.
- Persistance versionnée avec migrations explicites.
- RNG déterministe sauvegardé pour les récompenses et événements qui doivent être reproductibles.
- Les données de contenu (objets, recettes, espèces, compétences, tables de loot) sont séparées du code de rendu.

## Ordre de réalisation recommandé

### P0 — rendre la boucle actuelle cohérente
- Stabiliser l'exploration et ses interactions.
- Intégrer le butin dans la sauvegarde et l'interface.
- Ajouter équipement actif et calcul centralisé des statistiques effectives.
- Ajouter le démantèlement avec prévisualisation du résultat et confirmation.
- Vérifier les migrations de sauvegarde et l'absence de perte d'objets.

### P1 — relier monde et progression
- Récolte de ressources et inventaire de matériaux.
- PNJ et interactions contextuelles.
- Bestiaire avec états de découverte.
- Filtres de carte et de collection.
- Quêtes déclenchées par interactions, découvertes et combats.

### P2 — boucle RPG cible
- Rencontres déclenchées depuis l'exploration.
- Combat tour par tour avec action du joueur et actions automatiques des invocations.
- Acquisition, équipe et progression des invocations.
- Donjon multi-salles et boss.
- Économie locale et boutique avec confirmations.

### P3 — finition
- Réglages de confort et accessibilité.
- Animations et effets de combat.
- Équilibrage, télémétrie locale de debug et tests de parcours.
- Validation réelle Safari iPhone et PC.

## Critères d'acceptation transverses

- Toute action destructive affiche exactement ce qui sera perdu et ce qui sera obtenu avant confirmation.
- Les filtres et tris ne changent jamais les données de jeu.
- Les résultats aléatoires utilisent le générateur déterministe du domaine.
- Les règles métier sont testées sans Phaser ni React.
- Les interfaces n'exposent aucune action inactive ou purement décorative.
- Les contrôles tactiles fonctionnent sans dépendre d'un clavier physique.
- La sauvegarde reste lisible après chaque migration prise en charge.
- La CI vérifie typecheck, tests et build avant toute fusion.

## Limites de la référence

Le README de MegaAethric décrit des fonctionnalités de client modifié et d'automatisation, mais ne spécifie pas les règles internes du jeu original (formules de combat, probabilités de loot, économie, données d'objets ou progression). Ces éléments doivent être conçus et équilibrés pour NÉBULA, pas devinés à partir du dépôt.
