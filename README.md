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
- Trois zones de départ, ennemis, élites et boss à plusieurs phases.
- Paliers de difficulté sans plafond, débloqués tous les dix niveaux, avec scaling déterministe des PV, dégâts et expérience.
- Expérience, niveaux, crédits, butin, objets et affixes d'équipement.
- Équipement sur 12 emplacements : arme, main secondaire, armures, deux anneaux, amulette, artefact et relique.
- Sept raretés d'équipement, de commun à transcendant, avec affixes et valeurs de recyclage adaptées.
- Atelier V1 : renforcement sans échec, avec coût progressif et conservation des affixes.
- Sauvegarde locale IndexedDB avec migrations de schéma.
- Export/import JSON des sauvegardes, avec validation et prise en charge des anciens schémas.
- Progression hors ligne calculée à la reprise.
- Interface mobile avec écrans Combat, Héros/Équipement, Compétences, Butin, Monde et Atelier.
- Scène de combat isométrique rendue avec Phaser.
- Application web installable (PWA) et cache de l'application pour le lancement hors ligne.

## Installation sur iPhone

1. Ouvrir l'adresse de production dans Safari.
2. Ouvrir le menu de partage.
3. Choisir « Sur l'écran d'accueil » puis confirmer.
4. Lancer NÉBULA depuis son icône.

La première ouverture doit être effectuée en ligne afin de télécharger l'application et son cache. Les données de jeu restent enregistrées localement dans IndexedDB sur cet appareil. La progression hors ligne est calculée au retour dans l'application ; elle ne nécessite pas que le navigateur reste ouvert.

## Développement

Prérequis : Node.js 22 ou supérieur et npm 10.

```bash
npm ci
npm run dev
npm test
npm run build
npx wrangler deploy --dry-run
```

Le moteur métier est en TypeScript et reste indépendant de React et Phaser autant que possible. React gère l'interface, Phaser le rendu de l'arène, IndexedDB la sauvegarde locale. Le déploiement statique est configuré pour Cloudflare Workers Assets via `wrangler.jsonc`.

## Workflow Git

- `develop` : branche d'intégration et branche de production.
- Toutes les branches de travail sont créées depuis `develop`.
- Toutes les Pull Requests ciblent `develop`.
- Les PR sont fusionnées en Squash après validation des tests, du build, du dry-run et de la revue.
- Cloudflare Workers déploie la production depuis `develop`.

Voir [docs/DEVELOPMENT-WORKFLOW.md](docs/DEVELOPMENT-WORKFLOW.md) pour le processus complet, les tests et les critères de livraison. Voir [docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md) pour la vérification de production.

## État de livraison

La boucle de jeu, les systèmes de progression, les trois classes, les invocations, l'équipement, le butin, la sauvegarde locale, la progression hors ligne et le rendu de combat sont présents dans `develop`.

La publication d'une version doit être précédée d'une validation de bout en bout sur iPhone/Safari, d'une vérification du déploiement Cloudflare de `develop`, du contrôle des migrations de sauvegarde sur une installation existante et d'une passe d'équilibrage. Les valeurs de gameplay restent ajustables.
