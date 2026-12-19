# NÉBULA RPG — feuille de route de la V1 jouable

La feuille de route vise une boucle jouable complète. L'ordre est volontairement centré sur les dépendances réelles du jeu.

## État actuel (19 décembre 2026)

La branche `develop` contient une alpha intégrée : exploration de Brumeterre, déplacement clavier/tactile/clic, interactions de proximité, combat au tour par tour élémentaire, invocation Flammèche, récompenses, inventaire, équipement, démantèlement et sauvegarde locale versionnée.

Cette alpha n'est pas encore la V1 définie dans `v1-scope.md`. En particulier, la région extérieure, la collection d'invocations, les quêtes, le donjon, la mine et l'export/import restent à réaliser. Le parcours n'a pas encore été validé manuellement sur Safari iPhone.

## Phase 0 — Cadrage et assainissement

- [x] Formaliser les décisions produit et le périmètre V1.
- [x] Mettre en attente les travaux qui reposent sur l'ancien combat automatique ; le parcours intégré utilise désormais le combat au tour par tour.
- [x] Définir les contrats de sauvegarde V1 et les migrations nécessaires (format local versionné v3).
- [x] Ajouter des tests de parcours métier déterministes.

## Phase 1 — Exploration jouable

- [x] Remplacer la scène de combat statique par une carte top-down.
- [x] Créer une carte de ville compacte avec collisions, personnage et caméra.
- [x] Ajouter clavier, clic destination et joystick tactile.
- [x] Ajouter les interactions de proximité avec PNJ et bâtiments, avec bouton tactile dédié.
- [ ] Ajouter une région extérieure accessible depuis la ville.
- [ ] Vérifier Safari iPhone et desktop en conditions réelles.

**Sortie de phase :** le joueur peut explorer la ville et la première région, entrer dans des lieux et déclencher une rencontre.

## Phase 2 — Combat tactique et invocations

- [x] Concevoir un modèle de combat au tour par tour, indépendant de Phaser.
- [x] Définir la boucle élémentaire des tours et les conditions de fin ; coûts, compétences et effets avancés restent à faire.
- [x] Ajouter les actions du personnage : attaque et défense.
- [ ] Ajouter trois invocations avec comportements automatiques déterministes (une invocation est actuellement intégrée).
- [ ] Ajouter plusieurs ennemis, un élite et un boss.
- [x] Ajouter victoire, défaite non punitive et retour à l'exploration pour la rencontre élémentaire actuelle.

**Sortie de phase :** une rencontre complète est jouable de son déclenchement à sa résolution.

## Phase 3 — Progression et collection

- [ ] Ajouter l'acquisition et la collection simple d'invocations.
- [ ] Permettre de sélectionner l'équipe hors combat.
- [x] Ajouter expérience et niveaux ; les déblocages d'emplacements restent à faire.
- [x] Ajouter butin, inventaire et équipement réellement actif.
- [ ] Ajouter ressources de récolte et premières recettes de forge.
- [ ] Ajouter export/import de sauvegarde ; migrations locales v1 à v3 déjà présentes.

**Sortie de phase :** les victoires changent durablement la puissance et les choix du joueur.

## Phase 4 — Quêtes, ville, donjon et mine

- [ ] Ajouter une quête principale et des quêtes secondaires.
- [ ] Ajouter les services de ville : auberge/PNJ, boutique, forge, sanctuaire et mine.
- [ ] Ajouter un donjon multi-salles avec boss et récompenses propres.
- [ ] Ajouter les premiers étages de mine explorables manuellement.
- [ ] Ajouter la première boucle de retour en ville et de déblocage.

**Sortie de phase :** le joueur peut terminer une courte aventure avec un objectif clair, revenir en ville et progresser.

## Phase 5 — Stabilisation V1

- [x] Tests unitaires du domaine et des déplacements ; compléter les tests d'intégration des parcours.
- [x] Tests des migrations locales et des sauvegardes corrompues/incompatibles ; tests d'export/import à ajouter avec la fonctionnalité.
- [ ] Contrôle des performances, mémoire et taille des assets.
- [ ] Vérification responsive et tactile Safari iOS.
- [ ] Vérification clavier/souris desktop.
- [ ] Vérification du parcours complet sur une sauvegarde neuve.
- [x] CI verte sur le dernier commit de `develop` au moment de cette mise à jour.

## Prochaine tranche recommandée

Construire la transition ville → région extérieure comme une tranche verticale : état de zone explicite dans le domaine, entrée/sortie déterministes, carte extérieure jouable, rencontres déclenchées depuis cette carte, sauvegarde/restauration de la zone et tests. Ne pas ajouter de quêtes ou de systèmes de récolte avant que cette boucle spatiale soit fiable.

## Politique de scope

Si une phase dépasse le budget de complexité, réduire le contenu et non la qualité des fondations : une seule région, peu de créatures et peu de compétences sont acceptables ; un combat non interactif, une sauvegarde fragile ou des contrôles mobiles cassés ne le sont pas.
