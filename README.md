# Unité d'intervention : assets graphiques

Jeu tactique vu de haut : on commande une équipe de police. Tous les assets sont en **SVG vectoriel**, style flat.

**Jouer** : double-cliquer sur `JOUER.bat` (il faut [Node.js](https://nodejs.org)). Le menu s'ouvre dans le navigateur ; la campagne et les missions se lancent depuis là. Garder la fenêtre noire ouverte pendant la partie.

- **Aperçu** : ouvrir `apercu.html` dans un navigateur (animations, carte, tous les assets).
- **Régénérer** : `node tools/generate_assets.js` (tout est dessiné par ce script ; modifier les couleurs ou formes ici puis relancer).

## Conventions
- Les personnages font **64×64 px** et **regardent vers la droite** (angle 0). Dans le jeu : `rotation = Math.atan2(dy, dx)`.
- Les tuiles font **64×64 px**.
- `assets/manifest.json` liste tout (noms, rôles, fichiers, animations et ordre des images).

## Contenu (`assets/`)
| Dossier | Contenu |
|---|---|
| `personnages/police/` | 8 policiers + chien K9. Animations : `repos_1-2`, `marche_1-4`, `tir_1-2`, `aterre_1` (chien : `attaque_1-2`) |
| `personnages/ennemis/` | 6 braqueurs. Animations : idem + `reddition_1` (mains sur la tête, arme au sol) |
| `personnages/civils/` | otage, employé, directeur, vigile. Animations : `repos`, `marche`, `panique`, `aterre` |
| `*/planche.svg` | planche (spritesheet) horizontale de chaque personnage, une image = 64 px |
| `armes/` | icônes de profil pour l'interface (armes, grenades, trousse, charge, mégaphone, radio, menottes) |
| `tuiles/sols/` | marbre, moquette, parquet, carrelage, béton, sol de salle forte, trottoir, asphalte |
| `tuiles/murs/` | murs auto-tuilés `mur_0` à `mur_15` (index = N·1 + E·2 + S·4 + O·8) |
| `tuiles/structure/` | portes (fermée/ouverte/service/salle forte), entrée vitrée, fenêtres (normale/brisée), comptoir, portillon. Dessinées horizontales ; tourner de 90° pour un mur vertical |
| `objets/` | mobilier, butin, caméras, véhicules… |
| `effets/` | flash de tir, traceur, impacts, sang, fumée, flashbang, explosion |
| `ui/` | icônes de spécialité, 16 ordres tactiques, marqueurs (sélection, point de passage, cible, objectif, alerte) |
| `cartes/banque/` | `banque_complete.svg` (avec objets), `banque_base.svg` (sols et murs seuls), `banque.json` (grille, légende de collision, objets avec couverture, positions de départ, objectifs) |

## L'équipe
| Spécialité | Couleur | Arme |
|---|---|---|
| Chef d'équipe | or | Carabine + radio |
| Assaut | rouge | Pistolet-mitrailleur + grenades flash |
| Tireur d'élite | vert | Fusil de précision |
| Bouclier | bleu | Bouclier balistique + pistolet |
| Médecin | blanc | Pistolet + sac médical |
| Démineur / Technicien | orange | Fusil à pompe + sac à outils |
| Négociateur | violet | Pistolet (sans casque) |
| Maître-chien (K9) | turquoise | Pistolet + chien |

## Modèles 3D (`assets3d/`)
Low-poly coloré, format **GLB** (glTF binaire), pour un jeu 3D avec caméra vue de haut (Three.js).

- **Voir les modèles** : lancer `JOUER.bat` puis ouvrir http://localhost:8080/apercu3d.html. Les navigateurs refusent de charger des GLB en ouvrant directement le fichier.
- **Régénérer** : `cd tools/modeles3d` puis `npm install` (une seule fois) et `node build.mjs`.
- **Conventions** : Y vers le haut, mètres, personnages ~1,80 m orientés vers **+Z**. 1 tuile de la carte 2D = **1,25 m** → position 3D = (x × 1,25, 0, y × 1,25).
- `assets3d/index.json` liste chaque modèle, son fichier, sa miniature et ses animations.

| Dossier | Contenu |
|---|---|
| `personnages/police` | 8 policiers + chien K9, squelette et animations intégrées |
| `personnages/ennemis` | 6 braqueurs |
| `personnages/civils` | otage, employé, directeur, vigile |
| `armes`, `equipements` | 13 armes (dont le bouclier) et 7 équipements |
| `objets`, `vehicules` | 28 objets de décor, 3 véhicules |
| `cartes/banque.glb` | la banque complète. Les portes sont des nœuds séparés `porte_X_Y` qui pivotent sur Y (`userData` : type, verrouillée) ; les objets sont des nœuds `objet_N_type` (`userData.couverture`) |
| `miniatures/` | une image PNG par modèle |

**Animations des personnages** (clips dans chaque GLB) : `repos`, `marche`, `course`, `viser`, `tir`, `marche_visee`, `enfoncer`, `lancer`, `interagir`, `etourdi`, `aterre` ; en plus pour les ennemis et civils : `reddition`, `menotte` ; pour les civils : `panique`. Le chien : `repos`, `marche`, `course`, `attaque`, `aterre`.
Dans `aterre`, `reddition` et `menotte`, l'arme est réduite à zéro (elle est « lâchée ») : le jeu peut faire apparaître le modèle d'arme au sol à la place.

## Première mission : Opération Coffre-Fort (`mission.html`)
**Lancer** : `JOUER.bat` puis « Mission rapide ».

- **Écran** : à gauche (20 %), les 4 équipiers avec leur visage, leur vie, ce qu'ils font, leurs règles d'engagement et leur équipement. À droite (80 %), la mission en 3D.
- **Briefing** : on choisit 4 équipiers parmi les 8 ; chacun a un talent (flashs, charges, soins, sommations, chien…).
- **Temps réel avec pause** (Espace). Tous les ordres se donnent aussi en pause.
- **Ordres** : clic droit au sol pour se déplacer (Maj : courir). Clic droit sur une porte, un suspect, un civil ou un équipier : menu d'actions.
- **Scènes** : Ctrl + clic droit ajoute un ordre *à la suite* au lieu de remplacer (aller, ouvrir/enfoncer une porte, flash, tirer sur un suspect, menotter…). Les étapes prévues s'affichent numérotées sur la carte. T : « attendre le top » ; V : top, tous ceux qui attendent repartent ensemble. X annule l'ordre et toute la scène.
- **Brouillard de guerre** : seules les zones que l'équipe voit sont éclairées ; les zones explorées restent en pénombre, le reste est noir. Les suspects hors de vue sont invisibles.
- **Suspects mobiles** : au calme ils font les cent pas dans leur pièce (ou patrouillent) ; alertés, les « chasseurs » vont voir là où ils ont vu ou entendu la police puis fouillent, les « gardiens » et ceux qui tiennent les otages restent à leur poste.
- **Fenêtres** : un store baissé bloque la vue et les tirs (dans les deux sens). Clic droit sur une fenêtre : remonter ou baisser le store (de l'intérieur seulement), briser la vitre (bruyant, depuis n'importe quel côté) puis l'enjamber. Alertés, les suspects baissent les stores près d'eux. Les stores fermés au départ sont réglés par mission (`storesFermes` dans `jeu/missions.js`).
- **Postes de tir** : anneaux verts à l'extérieur (`postesTir`). Un équipier posté (immobile dessus) est à couvert (deux fois moins touché), tire mieux et voit plus loin ; le tireur d'élite y gagne +10 de portée. Clic droit sur le poste : « Prendre position » (le tireur d'élite y va en priorité).
- **Portes** : ouvrir discrètement, enfoncer, charge explosive (technicien), grenade flash par la porte, fermer. Les portes verrouillées résistent ; la salle forte s'ouvre avec le code du directeur, le badge du chef ou une charge.
- **Règles d'engagement** : *Libre* (tire sur tout suspect armé), *Riposte* (seulement sur ceux qui ont tiré), *Retenue* (jamais sans cible désignée). Les policiers font des sommations ; un suspect étourdi ou blessé se rend plus facilement. Un suspect qui se rend doit être menotté.
- **Fin** : victoire quand tous les suspects sont arrêtés ou abattus ; échec si toute l'équipe est à terre ou si 3 civils sont tués. Score et 1 à 3 étoiles.
- Touches : 1-4 / Tab (sélection), G (flash), X (annuler), R (règles), C (murs coupés/entiers), F (centrer, Maj+F suivre), ZQSD/WASD ou flèches, A/E (tourner), Page préc./suiv. (incliner), Origine (vue d'origine), molette (zoom), clic molette glissé (déplacer ; avec Alt : tourner), + / − (vitesse du jeu ×0,5 à ×3), M (mini-carte cliquable).

Code du jeu dans `jeu/` : `monde.js` (grille, chemins A*, lignes de vue), `jeu.js` (IA, combat, portes, ordres, score), `hud.js` (interface), `scene3d.js` (rendu Three.js), `unites.js`, `config.js` (armes, équipe, ennemis : équilibrage ici), `missions.js` (textes et réglages de chaque mission).
Tests sans navigateur : `node --import ./tools/test/enregistrer.mjs tools/test/simulation.mjs` (une partie jouée automatiquement).
Les portraits des personnages sont dans `assets3d/portraits/` (générés par `node build.mjs`).

## Deuxième mission : Opération Docks (`mission.html#m=entrepot`)
L'entrepôt 14 du port : un hangar encombré de rayonnages, un couloir, des vestiaires, des bureaux et un laboratoire derrière une porte blindée. 7 trafiquants (dont « le Baron »), 5 civils, plusieurs entrées (porte piétonne, quai de chargement, porte latérale, cour à conteneurs, entrée vitrée des bureaux). Le contremaître connaît le code du laboratoire.

- Chaque mission est décrite dans `jeu/missions.js` (textes, objectifs, sorties, caméra, porte blindée) et sa carte dans `assets/cartes/<id>/<id>.json`.
- La carte de l'entrepôt est générée par `node tools/cartes/entrepot.mjs` ; `node tools/modeles3d/build.mjs` construit ensuite le modèle 3D de toutes les cartes.
- Dans une carte, un suspect ou un civil peut avoir `nom`, `patrouille` (points en tuiles) ou `code: true` (donne le code de la porte blindée).

## Campagne : le commissariat (`campagne.html`)
**Lancer** : `JOUER.bat`, puis « Nouvelle campagne ». La campagne est une **suite de 6 opérations jouées en 3D** (banque, entrepôt, puis les mêmes lieux avec des suspects de plus en plus aguerris).

- **Avant chaque opération** : on choisit 1 à 4 agents disponibles (4 recommandés) et on lance la mission. Niveaux, traits et équipement modifient vie, précision, vitesse et grenades.
- **Après l'opération** : rapport (score, étoiles), prime, expérience. Un agent tombé peut **mourir pour de bon** ; les blessés manquent une ou deux opérations. Une opération ratée est à refaire.
- **Entre deux opérations** (gestion volontairement légère) :
  - recruter (3 candidats renouvelés à chaque opération), entraîner un agent (+60 XP), soigner un blessé, renvoyer ;
  - équipement permanent : gilets lourds, stand de tir, dotation de grenades, antenne médicale ;
  - un **événement à choix** façon Crusader Kings (agent cupide, héros décoré, traumatisme après un décès, préfet mécontent, journaliste, informateur…).
- **Progression** : niveaux 1 à 5 ; un nouveau trait au niveau 3, « Vétéran » au niveau 4.
- **Défaite** : la confiance du préfet tombe à 0 (chaque échec coûte 15 points), ou il ne reste plus assez d'agents.
- 3 difficultés (Recrue, Commissaire, Préfet de fer) : budget de départ, résistance des suspects, risque de mort.
- Sauvegarde automatique dans le navigateur. Une mission quittée par le menu pause peut être reprise ou abandonnée depuis le commissariat.

Code dans `campagne/` : `donnees.js` (traits, opérations, améliorations, événements : c'est là qu'on ajoute du contenu), `moteur.js` (règles, sans affichage), `ui.js` (interface).

Tests : `node tools/test/test_campagne.mjs 300` (300 campagnes jouées par un robot, résultats de mission tirés au hasard) et `node tools/test/test_campagne_ui.mjs` (interface dans jsdom).

## Menu principal et outils (`menu.html`)
**Lancer le jeu** : `JOUER.bat` ouvre le menu principal (scène 3D de nuit en fond).
- Le menu propose : continuer la campagne, nouvelle campagne (nom du commissaire, difficulté Recrue / Commissaire / Préfet de fer), mission rapide, options, commandes et règles, visionneuse 3D.
- **Options** : qualité graphique (haute, moyenne, basse), étiquettes affichées ou masquées.
- **En mission** : Échap ou ☰ ouvre la pause, avec reprendre, recommencer, et retour au commissariat ou au menu.

**Modèles**
- `node tools/modeles3d/build.mjs` génère les modèles, les compresse (`optimiser.mjs` : meshopt, quantification, environ 6 fois plus léger), puis fait les portraits WebGL (`tools/web/portraits_webgl.mjs`, avec Firefox sans fenêtre).
- Les pages chargent les modèles avec `MeshoptDecoder`.

## Missions et cartes
5 missions jouables (`jeu/missions.js`) : Opération Coffre-Fort (banque), Opération Docks (entrepôt), Opération Blouse Blanche (clinique), Opération Tour de verre (bureaux), Opération Villa (villa du Baron). La campagne (`campagne/donnees.js`) les enchaîne en 8 opérations.

**Ajouter ou modifier une carte** :
1. `node tools/cartes/<carte>.mjs` écrit `assets/cartes/<carte>/<carte>.json` (grille, objets, apparitions). Outils communs : `tools/cartes/outils.mjs`.
2. `node tools/cartes/verifier.mjs <carte>` contrôle la carte : apparitions libres, tout accessible, meubles hors des murs, abris par pièce.
3. `node tools/modeles3d/cartes.mjs <carte>` construit le modèle 3D et sa miniature, et met à jour `assets3d/index.json`, sans toucher aux autres modèles. Attention : `build.mjs`, lui, efface et régénère tout `assets3d/`.
4. Ajouter la mission dans `jeu/missions.js` (et dans la liste « Mission rapide » de `menu.html`).

Test de toutes les missions par une équipe automatique : `node --import ./tools/test/enregistrer.mjs tools/test/test_missions.mjs`.
