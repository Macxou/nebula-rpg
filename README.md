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
- Premières données de compétences Arcaniste : projectile, barrière et nova (équilibrage provisoire).

## Développement
- Installer Node.js 22+
- npm install
- npm run dev

## Vérifications
- npm test
- npm run build

## État
Moteur de combat et sélection automatique des compétences en cours d'intégration. Multiclassage, équipement, loot, sauvegarde IndexedDB, progression hors ligne et déploiement restent à construire.