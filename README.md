# NÉBULA — RPG Idle

RPG idle science-fantasy pensé pour mobile, avec combat automatique, classes interchangeables et rendu 2D isométrique.

## Fondation actuelle
- Interface mobile et première scène de combat Arcaniste.
- Simulation de cadence d'attaque indépendante du framerate.
- Valeurs de dégâts en notation scientifique sérialisable (mantisse à précision finie, exposant entier sûr).
- Formule de dégâts séparant bonus additifs, multiplicateurs et critique.
- File FIFO sérialisable traitée événement par événement.
- Déclencheurs on-hit, on-critical, on-kill et on-skill-cast.
- Chaque proc s'active au plus une fois par racine ; les marqueurs sont nettoyés à la fin de la chaîne.
- Aucun plafond global de gameplay sur les frappes ou procs.
- Sélection automatique d'une compétence par priorité, conditions, coût en ressource et cooldown.
- Classes Arcaniste, Technomancien et Gardien définies avec leurs spécialisations.
- Progression XP partagée au niveau du héros ; spécialisations et builds conservés séparément.
- Changement de classe gratuit et multiclassage jusqu'à trois emplacements, capacité fournie par la progression (seuils non fixés).

## Workflow Git
Voir [docs/GIT-FLOW.md](docs/GIT-FLOW.md) : `main` pour la production, `develop` pour l'intégration et une branche `feature/*` par évolution.

## Développement
- Installer Node.js 22+
- npm install
- npm run dev

## Vérifications
- npm test
- npm run build

## État
Fondation de combat, compétences automatiques et modèle de classes en place. Intégration de la progression, équipement, loot, sauvegarde IndexedDB, progression hors ligne et déploiement restent à construire.