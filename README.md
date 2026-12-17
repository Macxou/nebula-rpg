# NÉBULA — RPG Idle

RPG idle science-fantasy pensé pour mobile, avec combat automatique, classes interchangeables et rendu 2D isométrique.

## Stack
- React + TypeScript + Vite
- Phaser pour la scène isométrique
- Vitest pour les tests du domaine
- PWA / Cloudflare Pages prévus pour la distribution

## Fondation actuelle
- Interface mobile et première scène de combat Arcaniste.
- Simulation de cadence d'attaque indépendante du framerate.
- Valeurs de dégâts en notation scientifique sérialisable ; précision de mantisse limitée à environ 15 chiffres significatifs.
- Formule de dégâts séparant bonus additifs, multiplicateurs et critique.
- File FIFO sérialisable, traitée événement par événement.
- Déclencheurs on-hit, on-critical, on-kill et on-skill-cast.
- Chaque effet de proc ne peut s'activer qu'une fois par racine, afin d'éviter les cycles auto-référentiels.
- Aucun plafond global de gameplay sur les frappes, procs ou multiplicateurs.

## Développement
- Installer Node.js 22+
- npm install
- npm run dev

## Vérifications
- npm test
- npm run build

## État
Le moteur d'événements et les calculs de dégâts sont en cours d'intégration. Progression, multiclassage, équipement, loot, sauvegarde IndexedDB et progression hors ligne restent à construire.