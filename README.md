# NÉBULA — RPG Idle

RPG idle science-fantasy conçu en priorité pour mobile, avec combat automatique, héros multiclasses, équipement, invocations et progression hors ligne.

## Fonctionnalités présentes

- Combat automatique déterministe, indépendant du framerate.
- Cadence d'attaque exprimée en attaques par seconde.
- Calculs de dégâts en notation scientifique sérialisable pour conserver une progression très élevée.
- File d'événements de combat et déclencheurs de procs en chaîne, sans plafond artificiel de frappes ou de multiplicateurs.
- Trois classes fondatrices : Arcaniste, Technomancien et Gardien.
- Changement de classe gratuit, progression du héros partagée et builds conservés.
- Spécialisations, arbres passifs, compétences automatiques et synergies hybrides.
- Ressources propres à chaque classe.
- Invocations pour les trois classes, avec quantité, statistiques individuelles, cadence, survie et aggro.
- Bonus d'équipement qui peuvent augmenter le nombre d'invocations et leurs statistiques.
- Zones, ennemis, élites et boss à plusieurs phases.
- Expérience, niveaux, crédits, butin, objets et affixes d'équipement.
- Sauvegarde locale IndexedDB avec migrations de schéma.
- Export/import JSON des sauvegardes, avec validation et prise en charge des anciens schémas.
- Progression hors ligne calculée à la reprise.
- Interface mobile avec écrans Combat, Héros/Équipement, Compétences, Butin et Monde.
- Scène de combat isométrique rendue avec Phaser.
- Application web installable (PWA) et cache de l'application pour le lancement hors ligne.

## Installation sur iPhone

1. Ouvrir l'adresse de production dans Safari.
2. Ouvrir le menu de partage.
3. Choisir « Sur l'écran d'accueil » puis confirmer.
4. Lancer NÉBULA depuis son icône.

La première ouverture doit être effectuée en ligne afin de télécharger l'application et son cache. Les données de jeu restent enregistrées localement dans IndexedDB sur cet appareil. La progression hors ligne est calculée au retour dans l'application ; elle ne nécessite pas que le navigateur reste ouvert.

## Développement

Prérequis : Node.js 22 ou supérieur.

- `npm install`
- `npm run dev`
- `npm test`
- `npm run build`

Le moteur métier est en TypeScript et reste indépendant de React et Phaser autant que possible. React gère l'interface, Phaser le rendu de l'arène, IndexedDB la sauvegarde locale. Le déploiement statique est configuré pour Cloudflare Workers Assets via `wrangler.jsonc`.

## Workflow Git

- `main` : production.
- `develop` : intégration.
- `feature/*` et `fix/*` : une évolution cohérente par branche et Pull Request.

Voir [docs/GIT-FLOW.md](docs/GIT-FLOW.md) et [docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md) pour les critères de publication.

## État de livraison

La boucle de jeu, les systèmes de progression, les trois classes, les invocations, l'équipement, le butin, la sauvegarde locale, la progression hors ligne et le rendu de combat sont présents dans `develop`.

La publication de la première version reste conditionnée à une validation finale de bout en bout sur iPhone/Safari, au contrôle du déploiement Cloudflare de `main), à la vérification des migrations de sauvegarde sur une installation existante et à une passe d'équilibrage. Les valeurs de gameplay restent ajustables.
