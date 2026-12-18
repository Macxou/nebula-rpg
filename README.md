# NÉBULA

NÉBULA est un RPG web conçu pour fonctionner sur desktop et mobile, avec une attention particulière à Safari/iOS, aux performances et au fonctionnement hors ligne.

Le moteur de jeu de base est en cours de reconstruction. La première tranche métier est ajoutée, mais la V1 ne sera déclarée jouable qu'après intégration de l'interface, du butin/équipement et de la persistance.

## État actuel

- Application web basée sur React, TypeScript et Vite.
- Phaser est conservé pour le rendu et les scènes de jeu.
- PWA et publication des assets via Cloudflare Workers.
- Tests automatisés avec Vitest.
- Domaine initial : `BigValue`, progression XP/classes, trois zones, paliers de monde et combat automatique événementiel.
- Simulation déterministe indépendante de la fréquence de rendu.
- La branche `develop` est la branche d'intégration et de production.
- Les anciens systèmes de gameplay ont été retirés lors de la remise à plat. Les anciennes sauvegardes locales ne sont pas chargées.

## Prérequis

- Node.js 22+
- npm 10+

## Démarrage

```bash
npm ci
npm run dev
```

## Vérifications locales

```bash
npm run typecheck
npm test
npm run build
npm exec -- wrangler deploy --dry-run
```

## Documentation projet

- [Contribution et workflow Git](CONTRIBUTING.md)
- [Architecture cible](docs/architecture.md)
- [Décisions d'architecture](docs/decisions/README.md)
- [Sécurité](SECURITY.md)

## Principes

- Le domaine et les règles de jeu ne dépendent ni de React ni de Phaser.
- Les calculs de simulation ne dépendent pas de la fréquence d'affichage.
- Les données de jeu sont séparées de leur présentation.
- Les sauvegardes sont versionnées et migrées explicitement.
- Une fonctionnalité n'est terminée que si son comportement, ses tests et son rendu sont vérifiés.
