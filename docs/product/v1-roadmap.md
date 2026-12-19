# NÉBULA RPG — feuille de route de la V1 jouable

La feuille de route vise une boucle jouable complète. L'ordre est volontairement centré sur les dépendances réelles du jeu.

## Phase 0 — Cadrage et assainissement

- [x] Formaliser les décisions produit et le périmètre V1.
- [ ] Mettre en attente les travaux qui reposent sur l'ancien combat automatique.
- [ ] Définir les contrats de sauvegarde V1 et les migrations nécessaires.
- [ ] Ajouter des tests de parcours métier déterministes.

## Phase 1 — Exploration jouable

- [ ] Remplacer la scène de combat statique par une carte top-down.
- [ ] Créer une carte de ville compacte avec collisions, personnage et caméra.
- [ ] Ajouter clavier, clic destination et joystick tactile.
- [ ] Ajouter les interactions de proximité avec PNJ et bâtiments.
- [ ] Ajouter une région extérieure accessible depuis la ville.
- [ ] Vérifier Safari iPhone et desktop.

**Sortie de phase :** le joueur peut explorer la ville et la première région, entrer dans des lieux et déclencher une rencontre.

## Phase 2 — Combat tactique et invocations

- [ ] Concevoir un modèle de combat au tour par tour, indépendant de Phaser.
- [ ] Définir ordre des tours, actions, coûts, ciblage, effets et conditions de fin.
- [ ] Ajouter les actions du personnage : attaque, défense et compétences de base.
- [ ] Ajouter trois invocations avec comportements automatiques déterministes.
- [ ] Ajouter plusieurs ennemis, un élite et un boss.
- [ ] Ajouter victoire, défaite non punitive et retour à l'exploration.

**Sortie de phase :** une rencontre complète est jouable de son déclenchement à sa résolution.

## Phase 3 — Progression et collection

- [ ] Ajouter l'acquisition et la collection simple d'invocations.
- [ ] Permettre de sélectionner l'équipe hors combat.
- [ ] Ajouter expérience, niveaux et déblocages d'emplacements.
- [ ] Ajouter butin, inventaire et équipement réellement actif.
- [ ] Ajouter ressources de récolte et premières recettes de forge.
- [ ] Ajouter migrations et export/import de sauvegarde.

**Sortie de phase :** les victoires changent durablement la puissance et les choix du joueur.

## Phase 4 — Quêtes, ville, donjon et mine

- [ ] Ajouter une quête principale et des quêtes secondaires.
- [ ] Ajouter les services de ville : auberge/PNJ, boutique, forge, sanctuaire et mine.
- [ ] Ajouter un donjon multi-salles avec boss et récompenses propres.
- [ ] Ajouter les premiers étages de mine explorables manuellement.
- [ ] Ajouter la première boucle de retour en ville et de déblocage.

**Sortie de phase :** le joueur peut terminer une courte aventure avec un objectif clair, revenir en ville et progresser.

## Phase 5 — Stabilisation V1

- [ ] Tests unitaires et d'intégration des systèmes métier.
- [ ] Tests des migrations et de l'import/export corrompu ou incompatible.
- [ ] Contrôle des performances, mémoire et taille des assets.
- [ ] Vérification responsive et tactile Safari iOS.
- [ ] Vérification clavier/souris desktop.
- [ ] Vérification du parcours complet sur une sauvegarde neuve.
- [ ] CI entièrement verte avant merge.

## Politique de scope

Si une phase dépasse le budget de complexité, réduire le contenu et non la qualité des fondations : une seule région, peu de créatures et peu de compétences sont acceptables ; un combat non interactif, une sauvegarde fragile ou des contrôles mobiles cassés ne le sont pas.
