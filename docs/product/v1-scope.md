# NÉBULA RPG — périmètre de la V1 jouable

## Objectif produit

Livrer une première version réellement jouable d'un RPG web 2D en vue de dessus, inspiré des boucles d'exploration et de progression de Hero of Aethric, avec un univers, des cartes, des créatures et des ressources originaux.

La V1 privilégie une boucle de jeu cohérente et terminable plutôt qu'une accumulation de systèmes partiellement fonctionnels.

## Principes non négociables

- Web uniquement, jouable sur Safari iPhone et PC.
- Jeu local, hors ligne après chargement des ressources ; aucune dépendance à un compte ou à une synchronisation cloud.
- Sauvegarde locale automatique et export/import manuel.
- Vue de dessus 2D fantasy pixel art ; assets originaux.
- Déplacement libre : joystick tactile, clavier et clic destination sur PC.
- Phaser est responsable du rendu et des entrées spatiales ; il ne possède pas la vérité métier.
- React présente les écrans et les commandes métier.
- Domaine indépendant de React, Phaser et du navigateur.
- Combat au tour par tour : le joueur choisit les actions du personnage ; les invocations actives exécutent automatiquement leurs actions.
- Plusieurs invocations peuvent être actives ; les emplacements supplémentaires sont débloqués par progression.
- Aucune perte définitive de personnage, invocation ou équipement à la défaite.

## Boucle de jeu V1

1. Explorer la ville natale et parler aux PNJ.
2. Accepter une quête et choisir une région accessible.
3. Explorer la première région en déplacement libre.
4. Déclencher des rencontres et combattre au tour par tour.
5. Obtenir expérience, ressources et butin.
6. Recruter et sélectionner des invocations.
7. Améliorer le personnage et son équipement.
8. Débloquer puis terminer un premier donjon.
9. Revenir en ville, utiliser les services et poursuivre la progression.

## Contenu minimal livrable

| Système | Contenu V1 |
|---|---|
| Monde | Ville natale + première région extérieure |
| Déplacement | Joystick mobile, clavier, clic destination PC, collisions et interactions |
| Personnage | Une classe jouable, statistiques, niveaux et compétences de base |
| Combat | Tour par tour, attaque, défense, compétences et états simples |
| Invocations | Trois espèces originales, collection simple, plusieurs emplacements actifs selon déblocage, actions automatiques en combat |
| Ennemis | Plusieurs ennemis ordinaires, un élite et un boss |
| Quêtes | Une quête principale et quelques quêtes secondaires |
| Butin | Récompenses par ennemi, matériaux et équipements avec raretés |
| Équipement | Équipement actif, statistiques, comparaison simple |
| Donjon | Un donjon avec plusieurs salles/rencontres et un boss |
| Mine | Entrée dans la ville, premiers étages explorables manuellement ; expéditions automatiques reportées si nécessaire |
| Ville | Place centrale, auberge/PNJ, boutique, forge et mine accessibles |
| Sauvegarde | Sauvegarde automatique versionnée, export et import validés |

## Hors périmètre V1

Ces fonctionnalités ne doivent pas retarder la boucle jouable :

- Monde continu de grande taille et nombreuses régions.
- Toutes les classes et arbres de maîtrise complets.
- Élevage, fusion, mutations avancées et talents complexes des invocations.
- Équipement spécifique complet des invocations et synergies avancées.
- Enchantement, reforge et artisanat complet.
- Événements saisonniers, quotidiens et système économique complet.
- Tous les étages de la mine et expéditions automatiques complexes.
- Dimensions, raids et contenu de fin de jeu.
- Synchronisation cloud, multijoueur et services backend.

Les modèles de données et frontières doivent rester extensibles, mais aucun système ne doit être pré-implémenté sans besoin V1 concret.

## Critères d'acceptation de la V1

- Un nouveau joueur peut démarrer une partie et comprendre les contrôles sans documentation externe.
- Le personnage se déplace sur une carte avec obstacles et interactions.
- La carte et l'interface restent utilisables sur Safari iPhone et sur PC.
- Une rencontre démarre depuis l'exploration ; le joueur choisit une action à chaque tour.
- Les invocations actives agissent automatiquement selon des règles déterministes.
- La victoire donne des récompenses ; la défaite n'efface aucun progrès permanent.
- La quête principale mène au premier donjon et son boss.
- Le joueur peut obtenir une invocation et modifier son équipe hors combat.
- L'équipement acquis peut être équipé et modifie effectivement les statistiques.
- La sauvegarde survit au rechargement ; export puis import restaure une partie valide.
- Les tests du domaine, le typecheck, le build et la CI sont verts.
- Aucun écran de la V1 ne présente comme fonctionnelle une action encore désactivée.

## Règle de livraison

Une fonctionnalité est terminée seulement si son parcours utilisateur est jouable, son état persiste si nécessaire, ses erreurs sont gérées, ses tests sont présents et son rendu a été vérifié sur mobile et desktop.

Livrer par tranches verticales courtes, chacune intégrant domaine, application, interface, rendu, sauvegarde si nécessaire et tests. Ne pas fusionner une PR dont la CI n'est pas entièrement verte.
