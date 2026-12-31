# Minuit à Kermor

Jeu d'horreur original en 3D : une veille de nuit dans un océanarium breton que la mer inonde à chaque grande marée. Seul, ou jusqu'à quatre joueurs reliés. Tout tient dans **un seul fichier HTML**, jouable hors ligne : `dist/minuit-a-kermor.html` (l'ouvrir dans Firefox, ou un autre navigateur récent).

Personnages, histoire, textes, musique et sons sont propres à ce jeu. Le son est calculé par le code. Les modèles 3D viennent d'auteurs cités plus bas, puis ont été modifiés.

## But

Tenir de la pleine mer à la basse mer (4 minutes). On visite d'abord la cabine tranquillement ; la veille commence quand on **sonne la cloche**. Les six marées et la marée libre sont ouvertes dès le début.

| Pensionnaire | Arrive par | Parade |
| --- | --- | --- |
| Anselme, Odile et Firmin, les scaphandriers | l'écoutille bâbord | tenir le projecteur bâbord deux secondes, ou garder l'écoutille fermée jusqu'à ce que tous les pas s'éloignent |
| La Vive, dans le tube à l'écart de la galerie | l'écoutille bâbord, en courant | surveiller l'eau de son tube ; au cri, fermer sans attendre (la lumière ne l'arrête pas) |
| Lison, la baudroie | tribord, porte cassée | lampe coupée et personne au moniteur, longtemps |
| Coquette, le crabe | le conduit du plafond | tenir la vanne de vapeur jusqu'à ce qu'elle lâche |
| Dame Gelée, la méduse | le hublot | ne pas la regarder |
| Octave, le poulpe du Grand Bassin (dès la 2e marée) | la bonde du plancher | garder du souffle dans l'orgue de marée |
| La mer | partout | pomper, garder de la batterie |

De temps en temps, l'image des caméras noircit : il faut aller marteler la touche **R** de l'ordinateur, au fond de la cabine.

L'écoutille fermée use beaucoup la batterie, la lampe presque pas.

## Le projecteur bâbord

À droite de l'écoutille. Tant qu'on tient **E**, il éclaire la coursive : les scaphandriers qui s'y trouvent s'arrêtent, se protègent le casque, puis font demi-tour au bout d'une seconde et demie à deux secondes et demie, porte ouverte ou fermée, même s'ils sont deux. Un anneau montre où l'on en est ; on peut regarder la porte sans lâcher. Lâché trop tôt, l'effet retombe. Si l'un d'eux se penche déjà dans la cabine, la lumière le ralentit, mais il faut faire vite. Ils s'y habituent un peu à chaque fois. Dehors, elle met aussi fin à une poursuite dans la coursive. L'écoutille reste la seule parade contre La Vive.

## Points et palmarès

Une veille commence avec 10 000 points. Chaque cinquantième de pour cent de batterie utilisé en retire un, soit 50 points pour 1 %. Tout ce qui sort de la batterie compte, y compris ce qu'emporte un intrus dans une cabine vide ; un accumulateur la recharge, mais ne rend pas les points. Les points restants s'affichent sous la batterie. Si la marée est perdue, ils le sont aussi. En équipe, la batterie est commune et tout le monde touche le même total.

À titre de repère, les joueurs simulés qui gagnent finissent autour de 7 700 points à la première marée et de 4 000 à la sixième, qui demande plus d'une batterie entière.

Le **Palmarès** a un classement par marée, avec les vingt meilleurs scores. La marée libre n'y entre pas, puisque chacun y règle sa difficulté. La colonne « Batterie restante » montre ce qu'indiquait la jauge à la fin et, en petit, tout ce qui a été utilisé, recharges comprises : c'est ce total qui fait les points. Les scores d'avant ce changement n'ont que le total.

## Expérience et grades

L'expérience est un autre compte, qui grandit à chaque veille, tenue ou perdue : le temps passé (600 pour une nuit entière), les scaphandriers éblouis (40), les pensionnaires repoussés (30), le générateur relancé (60), les caméras rétablies (30), les étoiles décollées (15), les accumulateurs rapportés (40), les gardiens relevés (50). Une marée tenue ajoute 500, et 3 par pour cent de batterie restante. Le tout est multiplié par la difficulté : de 1 (première marée) à 2,5 (sixième), et de 0,1 à 3 en marée libre selon les réglages.

| Grade | Expérience |
| --- | --- |
| Mousse | 0 |
| Matelot | 1 500 |
| Gabier | 4 000 |
| Bosco | 8 000 |
| Second | 14 000 |
| Capitaine | 24 000 |
| Gardien de Kermor | 40 000 |

L'expérience et les réglages restent dans le navigateur, sur l'appareil. Dans Firefox, la sauvegarde est liée à l'emplacement du fichier : garder le même nom et le même dossier d'une version à l'autre pour ne rien perdre.

## Connexion et classement en ligne

Il faut se connecter avant d'arriver au menu. Le joueur choisit un pseudo et un code secret, de 4 à 20 caractères chacun ; le pseudo sert aussi de surnom à plusieurs. L'appareil s'en souvient, sans garder le code. Si le classement ne répond pas, un bouton permet de jouer sans connexion ; un score fait pendant une coupure part plus tard.

C'est prévu pour un petit groupe d'amis, sans serveur à installer : les pseudos et les scores tiennent dans un texte JSON rangé chez [textdb.dev](https://textdb.dev), un carnet public et gratuit dont l'adresse est en tête de `src/enligne.js`. **Rien n'y est protégé** : qui connaît l'adresse peut lire et modifier le classement. On y trouve le pseudo, une empreinte du code (jamais le code) et, pour chaque marée, le meilleur score avec sa date, le nombre de joueurs et la batterie restante. Il ne faut donc pas y mettre un vrai mot de passe. Un code oublié ne se récupère pas. On peut supprimer son pseudo et ses scores dans « Palmarès ». L'expérience et les grades restent sur l'appareil.

Si le carnet est effacé, chaque appareil y remet son pseudo et ses scores au lancement suivant. Pour repartir de zéro, changer la fin de l'adresse. Pour s'en passer, la laisser vide : ni connexion ni onglet « En ligne », et le jeu ne contacte rien.

## Vestiaire

Dix gardiens au choix, tous ouverts dès le début : Yann, Soizic, Titouan, Gwenaël, ses jumeaux Malo (ciré jaune) et Ronan (marinière), la Statue de bronze, Goulven le gardien de phare, Fañch le patron pêcheur, Maïwenn la pêcheuse à pied. Le gardien choisi attend au menu et regarde le jour se lever sur la jetée quand la marée est tenue ; à plusieurs, les autres le voient partout. Chacun le sien : si deux joueurs arrivent avec le même, le second en reçoit un autre.

## Le générateur

Il est dans l'angle du hall et s'essouffle tout seul (de une à deux minutes et demie selon le niveau). La lumière tremble une dizaine de secondes avant qu'il ne cale. Une fois calé : plus de lampe, plus de projecteurs, plus de moniteur ni d'ordinateur, et toutes les salles s'éteignent. Il ne reste que la torche. Plus aucune lumière n'attire Lison : elle repart d'elle-même. L'écoutille, la pompe et la vapeur marchent encore, sur la batterie de secours. Il faut aller au hall et marteler **E** sur la manivelle ; on peut aussi refaire le plein avant la panne.

## L'orgue de marée

Un vieil orgue à air comprimé joue une berceuse au fond du Grand Bassin, et Octave dort dessus. L'orgue fuit : il se vide en moins d'une minute. Au moniteur, sur la caméra du bassin, une jauge ronde montre l'air qui reste ; garder le bouton **Remplir** enfoncé le remplit en deux secondes. C'est la seule façon de le faire. Presque vide, il ralentit et chante faux : on l'entend depuis la cabine. S'il se tait, Octave traverse le bassin, passe devant le hublot, puis glisse ses bras par la bonde. Regonfler l'orgue le renvoie dormir : on le voit rentrer à la nage. La commande marche même si l'image est brouillée. Plein, l'orgue se coupe tout seul. Quand le générateur a calé, l'écran est noir, mais on peut encore s'asseoir : il ne reste que la jauge et son bouton, un peu plus lent (trois secondes), qui ne prend rien à la batterie.

## Perdre

Quand la veille s'arrête, un premier écran dit par qui (« Tué par : Odile »), montre la dernière image que l'on a vue, et explique ce que fait ce pensionnaire et comment l'éviter ; le conseil change si l'on a été pris dehors. « Continuer » mène ensuite aux points.

## Les étoiles de mer

Elles rampent sur l'objectif des caméras et bouchent la vue, parfois à plusieurs. Une petite étoile les signale sur le plan. Tant qu'une caméra est bouchée, filmer un pensionnaire ne le ralentit plus. Elles repartent seules au bout d'une demi-minute environ ; au moniteur, marteler **X**, ou cliquer (ou toucher) vite l'étoile, la décolle.

## Marteler

Trois gestes se martèlent : relancer le générateur, rétablir les caméras sur l'ordinateur, décoller une étoile de mer. Un anneau se remplit autour de la touche. Chaque coup donne de l'élan : plus on va vite, plus les coups comptent. Si l'on s'arrête plus d'une demi-seconde, l'anneau redescend. À plusieurs, les coups s'ajoutent. L'option « Maintenir au lieu de marteler » laisse partir les coups tout seuls tant que la touche est tenue.

## Batterie et eau

La batterie affiche son autonomie dans la même horloge que la marée : si « vide : 3 h 20 » est plus court que « basse mer dans 4 h 10 », il faut couper quelque chose. L'eau monte sur un personnage ; le trait rouge marque 60 %, où elle atteint les câbles.

## Batterie vide

Tout s'éteint, générateur compris, et l'écoutille s'ouvre. Chacun regagne sa base (Coquette, le fond de ses conduits, pour laisser l'atelier libre) et, dix secondes plus tard (en courant, il en faut huit du moniteur au casier), revient droit sur la cabine : deux scaphandriers, La Vive, Lison, Coquette et Octave, selon les niveaux de la marée. Il reste la torche et les cachettes ; le casier de l'atelier est le plus proche. S'ils trouvent la cabine déserte, ils cherchent dans les salles. Pendant ce temps la vitre se fissure (12 à 15 secondes, puis toutes les 7 à 10) ; à la cinquième fissure, la mer entre et la veille est perdue. Si la mer se retire avant, elle est gagnée. Les durées sont dans `PANNE`, en tête de `src/core.js`.

## Sortir de la cabine

Toutes les salles se visitent à pied : cabine, coursive bâbord, atelier, hall, tunnel, coursive tribord, et retour ; la galerie donne sur le hall, la grotte sur le tunnel, et du hall un escalier de trente-quatre marches remonte jusqu'à la jetée. Les portes s'ouvrent sur la salle suivante, que l'on voit avant d'entrer. L'eau monte partout à la fois : quand la cabine se remplit, les autres salles aussi, et l'on y marche plus lentement. Un petit flotteur signale les accumulateurs noyés. Rien n'oblige à sortir, mais on y trouve :

- des **accumulateurs**, à rapporter un par un au râtelier de la cabine (+15 % de batterie), qui n'apparaissent qu'une fois la cloche sonnée ;
- le **générateur** (hall), à relancer quand il cale ;
- trois commandes à tenir : remplir le tube de La Vive (galerie), fermer le clapet du conduit de Coquette (atelier, 60 s), relancer le manège qui rappelle Lison (grotte, 40 s) ;
- six pages du journal.

Dehors, on est vu, surtout torche allumée, et entendu, surtout en courant. Un poursuivant passe les portes et suit jusqu'à la cabine. On peut courir tant qu'on a du souffle, éteindre la torche, ou se cacher (atelier, hall, galerie). Pendant ce temps la mer monte, et une cabine vide est saccagée : la batterie et l'eau en souffrent.

## Commandes

Tout se fait sur les objets : volant de l'écoutille, tableau de la lampe, levier de la pompe, vanne de vapeur, projecteurs, moniteur, ordinateur, cloche.

ZQSD (WASD) ou flèches haut et bas : marcher · souris ou flèches gauche et droite : regarder · E ou clic : utiliser l'objet visé, à maintenir pour les projecteurs, la vapeur et relever quelqu'un · Maj : courir · F : torche (hors de la cabine, ou partout quand le générateur a calé) · R : la touche de l'ordinateur · au moniteur, clic sur le plan ou flèches, bouton de l'orgue à garder enfoncé, X pour décoller une étoile de mer, E pour se lever · Échap : pause. Sur téléphone : pouce gauche pour marcher, pouce droit pour regarder, un bouton devant chaque objet, et deux autres pour courir et pour la torche.

## À plusieurs

« Jouer à plusieurs » relie de deux à quatre navigateurs directement entre eux (WebRTC). La partie tourne chez l'hôte ; les invités lui envoient leurs gestes. L'hôte choisit une des six marées ou règle une **marée libre** pour toute l'équipe. On peut entrer en cours de veille. Un gardien pris, dans la cabine ou dehors, reste à terre jusqu'à ce qu'un autre reste près de lui ; la veille est perdue quand plus personne n'est debout.

La cloche ne sonne que si tout le monde est dans la cabine ; sinon, elle dit qui manque.

**Tout est plus dur à plusieurs**, puisqu'on se partage les postes. Seul, rien ne change. À deux : quatre points de niveau en plus, des tics 20 % plus rapides, des réactions à avoir 15 % plus vite, une eau qui monte 25 % plus vite, 22 % de consommation en plus, un générateur et des caméras qui s'usent 20 % plus vite. Chaque joueur de plus durcit ces écarts d'un dixième seulement. Tout est dans `RENFORT`, en tête de `src/core.js`. Avec deux joueurs simulés moyens, la première marée se gagne presque toujours, la troisième trois fois sur quatre, la cinquième quatre fois sur dix et la sixième deux fois sur dix. À trois ou quatre, les règles sont à peine plus dures mais il y a plus de bras : la cinquième se gagne huit fois sur dix, la sixième une fois sur deux. Mais ces joueurs simulés ne sont jamais poursuivis hors de la cabine, donc de vrais joueurs devraient faire un peu moins bien.

- **Code court** : cinq lettres, transmises par le [service public PeerJS](https://peerjs.com), qui sert seulement à se trouver.
- **Codes à copier** : deux longs codes échangés par message, sans ce service.

Des serveurs STUN (Google, Cloudflare) indiquent à chaque navigateur son adresse. Rien n'est contacté tant que le joueur n'a pas ouvert ou rejoint une partie. Il n'y a pas de serveur relais : certains réseaux (entreprise, école, 4G) empêchent la liaison. Tous les joueurs doivent avoir la même version du fichier.

## Déplacements : des tics et un dé

Chaque pensionnaire a son métronome (3,9 à 5,2 s). À chaque tic, il lance un dé à vingt faces : si le résultat ne dépasse pas son niveau, il passe dans une salle voisine tirée au sort, avec un « flair » qui le rapproche plus ou moins souvent de la cabine. Le plan, les niveaux et les durées sont en tête de `src/core.js`.

Dans la galerie, un tic décide si quelqu'un descend de son socle : jamais le dernier sorti, et deux scaphandriers dehors au maximum. Pour La Vive, un tic réussi fait baisser l'eau d'un cran ; au cinquième, elle court d'une traite (5 à 8 s selon le niveau). La filmer la fige presque, si le signal est bon. À plusieurs, les niveaux montent et les tics s'accélèrent (voir « À plusieurs »).

## Développement

```
node test/core.test.js           # règles du jeu
node test/equipe.js              # équilibre à deux, trois et quatre (équipes simulées)
node test/core.test.js --bilan   # équilibre des marées (joueurs simulés qui marchent)
node test/carte.test.js          # plan : portes, murs, objets accessibles, chemins
node test/poursuite.test.js      # ce qui arrive hors de la cabine (--sorties : chances de rapporter un accumulateur)
node test/enligne.test.js        # pseudos et classement en ligne, avec un faux carnet
node build.js                    # génère dist/minuit-a-kermor.html
```

- `src/core.js` : règles, sans affichage
- `src/carte.js` : plan des salles, portes, murs, meubles, cachettes, recherche de chemin
- `src/reseau.js` : liaison entre joueurs ; `src/app.js` : déplacement, gestes, salon, rendu, déroulement
- `src/enligne.js` : pseudos et classement en ligne
- `src/modeles.js` : lecture des modèles et des matières rangés dans `assets/`
- `src/creatures.js`, `src/gardiens.js`, `src/rooms.js`, `src/textures.js` : pensionnaires, joueurs, décors, matières
- `src/pieces.js` : quincaillerie et tuyauterie calculées (boulons, rivets, vis, membrures, conduites coudées, outils) ; `reglage.leger` les allège sur téléphone, en qualité basse et derrière l'eau
- `src/shaders.js` : houle, océan, ciel, brume et lumière diffusée, débordement des lumières, ombres de contact, murs ruisselants et rouillés, métaux patinés, dessous de la surface
- `src/acteurs.js` : mise en scène des déplacements et poursuites ; `src/audio.js` : synthèse sonore ; `src/textes.js` : scénario et crédits
- `outils/` : préparation des modèles (`recuire.py` refait un scan avec moins de triangles et une texture recuite, `modeles.mjs` allège, articule et range selon `recettes.mjs`, `matieres.py` prépare les surfaces, `pecheuse.py` nettoie le modèle de Maïwenn, `tenues.py` découpe les vêtements de Gwenaël que le jeu reteint pour ses jumeaux). Les fichiers d'origine ne sont pas dans le dépôt.
- `vendor/` : three.js r160 (licence MIT) et polices Limelight, Barlow Semi Condensed, Kalam (licence SIL OFL)

## Origine des modèles

Tous ont été modifiés pour le jeu : allégés, retexturés, articulés, assemblés. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr) demande de citer l'auteur ; CC0 ne demande rien.

| Dans le jeu | Modèle | Auteur | Licence |
| --- | --- | --- | --- |
| Anselme, Odile, La Vive (combinaison) | [Diving Helmet - Vintage Scaphander](https://sketchfab.com/3d-models/e3d96a9fbf93407abf5b7ff62f40cbf4) | ARTEL_3D_STUDIO | CC BY 4.0 |
| Firmin | [Day 196: Early diving suit (1878) - 1scanaday](https://sketchfab.com/3d-models/f3e8c4153ef64788a5f13174495e0ac4) | Emm | CC BY 4.0 |
| casque d’Odile, casque de l’atelier | [Helmet of Underwater Suit](https://sketchfab.com/3d-models/94108085857f45beb2be0773a03de43b) | TwilightFox | CC BY 4.0 |
| tête de La Vive | [CC0 トカゲエソ 🐟 Slender Lizardfish, S. elongata](https://sketchfab.com/3d-models/5f7359bf7ba44d45b6d65d4c989d32e7) | ffish.asia / floraZia.com | CC0 |
| Lison | [Anglerfish](https://sketchfab.com/3d-models/5e2f4b2d2e1a4613a008b6caaf40d50c) | Abby_Holzworth1 | CC BY 4.0 |
| Coquette | [Crab mountain](https://sketchfab.com/3d-models/ac8fa79586f84c84a8a55dd86b7a2e2f) | pro100voron | CC BY 4.0 |
| masques | [Porcelain Mask](https://sketchfab.com/3d-models/596d7fbddfdd4cbab5a81878e1bd7741) | sleepwalker77 | CC BY 4.0 |
| Titouan | [Firefighter](https://sketchfab.com/3d-models/9f45580a3e3f4f10a9918fbb89307e84) | teacherap123 | CC BY 4.0 |
| Gwenaël, Malo, Ronan, la Statue | ['The Old Fisherman of Greystone Cove'](https://sketchfab.com/3d-models/35d29e58d21b4380bac081949b898c81) | Simon | CC BY 4.0 |
| Goulven | [Lighthouse Keeper](https://sketchfab.com/3d-models/2e52963f895a427a8845021ae2ca3885) | jeffeastin | CC BY 4.0 |
| Fañch | [Old Man Character Concept \[MESHY\]](https://sketchfab.com/3d-models/bb6b14d763034643815e725236e65d6e) | Ethan Cox | CC BY 4.0 |
| Maïwenn | [Old Fisherwoman](https://sketchfab.com/3d-models/3af21f2e25374e6787ec2f57c7d1855c) | angemturc | CC BY 4.0 |
| Yann | [Worker talk animation](https://sketchfab.com/3d-models/620e27e5126f40d080c5d4bffab9eedb) | Bazsi1986 | CC BY 4.0 |
| Soizic | [Hazmat suit with rig](https://sketchfab.com/3d-models/e8ebf955f90e450f8b1d03074ce6d671) | Evanbl | CC BY 4.0 |
| ordinateur | [Retro CRT Computer (1990s Desktop PC)](https://sketchfab.com/3d-models/ea9faf1298d24497b916c27a4ea38636) | MadeByYeshe | CC BY 4.0 |
| cloche | [Pirate Ship Bell - Free CC0 Game Asset](https://sketchfab.com/3d-models/b538491f112c457e96267cb234972cab) | Stuffin3D.com | CC0 |
| volants et colonne | [Valve Wheel 3D scan](https://sketchfab.com/3d-models/0264beb63c214817be93b57b23b6e6b3) | grafi | CC BY 4.0 |
| vanne | [Pipe Wheel 3D scan](https://sketchfab.com/3d-models/5b8d5bb5ecdd4d8a80f71eabd4d08249) | grafi | CC BY 4.0 |
| pompe | [Pump skid - Free 3D Model](https://sketchfab.com/3d-models/2c0b9410d7fe45389c2f4cfbf7199f09) | Horrd | CC BY 4.0 |
| casier | [Game Locker](https://sketchfab.com/3d-models/3c2bea736afa481aa2e74a568655b831) | amanpatel9725 | CC BY 4.0 |
| radio | [National NC 109 Receiver](https://sketchfab.com/3d-models/c7efb3b9611747ddb4e15d164540d291) | José Baltazar | CC BY 4.0 |
| tableau électrique | [Case Study2-Old Industrial Electric Box (no UV)](https://sketchfab.com/3d-models/9e3dc7d6f78c42d095e16d133d78c4cb) | Nikoleta.Zhecheva | CC BY 4.0 |
| raie du bassin | [CC0 トビエイ 🦈 Japanese Eagle Ray, M. tobijei](https://sketchfab.com/3d-models/9c71e0342a454334b6dce9e33ed1e31b) | ffish.asia / floraZia.com | CC0 |
| requin du bassin | [CC0 アカシュモクザメ 🦈 ♀ Scalloped Hammerhead Shark](https://sketchfab.com/3d-models/b68fdc989ba74bec9495ac907995739e) | ffish.asia / floraZia.com | CC0 |
| bancs de poissons | [CC0 ギンブナ 🐟 Crucian Carp, C. auratus langsdorfii](https://sketchfab.com/3d-models/da1829c8fc1d4ed3b06f311ad23788ae) | ffish.asia / floraZia.com | CC0 |
| coraux | [Stylaster sanguineus](https://sketchfab.com/3d-models/4f1ddd8352944d16bf3b821b3e71b473) | The Smithsonian Institution | CC0 |
| coraux | [Pocillopora Damicornis](https://sketchfab.com/3d-models/925b1db06f1d407f8bbca23d91031049) | The Smithsonian Institution | CC0 |
| coraux | [Diploria labyrinthiformis](https://sketchfab.com/3d-models/cbbf64f211f84a7cb62887fec11f54fe) | The Smithsonian Institution | CC0 |
| crâne de dauphin | [Right Whale Dolphin skull](https://sketchfab.com/3d-models/8606c5abf5cc4022a4a4258da7f33c5f) | University of Dundee Museum Collections | CC0 |
| ancre | [Pirate Ship Anchor (Rusted) – Game-ready CC0](https://sketchfab.com/3d-models/b71c2d04f1be4fdd8df7aff4f6f20a08) | Stuffin3D.com | CC0 |
| générateur | [Abandoned Soviet Generator (Game Ready UE5 Prop)](https://sketchfab.com/3d-models/0f11d8e9b59b431295e42ddf579c38ce) | olegolegperepelica | CC BY 4.0 |
| Octave, tête et manteau (les bras sont calculés) | [CC0 マダコ ♂ Common Octopus, Octopus vulgaris](https://sketchfab.com/3d-models/db7cab212b95485d8257deaf951e3706) | ffish.asia / floraZia.com | CC0 |
| cloche de plongée | [Diving Bell - Photoscan](https://sketchfab.com/3d-models/8df206ea1d3c4ca483f89b269bcccadd) | JWjodoin1 | CC BY 4.0 |

[Poly Haven](https://polyhaven.com) (CC0) : Television_01, metal_stool_02, hanging_industrial_lamp, industrial_wall_lamp, portable_searchlight, rubber_boots, life_jacket, metal_toolbox, modified_thermos, metal_office_desk, barrel_03, wooden_crate_02, lifebuoy, painted_wooden_bench, CashRegister_01, vintage_grandfather_clock_01, ship_pinnace, bronze_whale_statue, bronze_ray_statue, bronze_shark_statue, lambis_shell, vintage_suitcase, metal_trash_can, wheelchair_01, worn_metal_rack, tool_cart, metal_tool_chest, bench_vice_01, old_drill_press, wooden_ladder, hand_truck, old_military_compressor, vintage_wooden_drawer_01, utility_box_01, caged_hanging_light, garden_hose_wall_mounted_01, wine_barrel_01, vintage_flashlight, boulder_01, rock_09, namaqualand_boulder_02, treasure_chest, cannon_01, old_tyre, ocean_buoy, et les surfaces metal_plate_02, metal_plate, rust_coarse_01, rusty_metal_04, damaged_concrete_floor_02, square_tiles_03, floor_tiles_06, rock_face_03, painted_concrete, dark_wood, damp_beach_sand.

Les affiches sont composées pour le jeu à partir de gravures du domaine public, lues sur [Internet Archive](https://archive.org) : Ernst Haeckel, *[Kunstformen der Natur](https://archive.org/details/kunstformenderna00haec)*, 1904 (méduses, poulpe, poissons-coffres, étoile de mer) ; G. B. Goode et T. H. Bean, *[Oceanic Ichthyology](https://archive.org/details/11532723bsb)*, 1896 (baudroie) ; [catalogue A. Siebe](https://archive.org/details/Illustrateddesc00Sieb), vers 1870 (casque et scaphandriers). Papiers froissés : [ambientCG](https://ambientcg.com) (CC0), Paper003 et Paper005. Polices des titres : Rye, Federo, Abril Fatface, Oswald, Limelight (OFL) et Ultra (Apache 2.0). La marche à suivre est dans `outils/affiches/`.
