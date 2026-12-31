# Air Zinzin

Jeu d'avion coopératif en 3D, seul ou jusqu'à quatre. Un joueur pilote, les autres servent, soignent, réparent et courent partout. Tout tient dans **un seul fichier HTML** : `dist/air-zinzin.html`. Il se joue au clavier et à la souris, ou au doigt sur téléphone.

Les mécaniques s'inspirent de *Dear Passengers* (Flexus) et d'un jeu d'avion Roblox vu en vidéo (boutons du cockpit, téléphone de la tour, bidon d'essence, boutons grillés, phrases des passagers). Le nom, la compagnie, les modèles, les textes et les sons sont propres à ce jeu et fabriqués par le code ; les passagers loufoques reprennent des mèmes connus (Tung Tung Tung Sahur, Tralalero Tralala…).

## Jouer à plusieurs

Un joueur choisit **Créer un salon** et donne le code de quatre lettres ; les autres le tapent dans **Code d'un ami**. L'hôte choisit le vol et lance. On peut entrer en cours de vol. Si l'hôte part, un autre joueur reprend la partie là où elle en est.

- **Ouvert comme artefact Claude** : le jeu passe par le salon de Claude. Chaque ami doit être connecté à Claude et avoir accès à l'artefact (bouton Partager).
- **Fichier ouvert dans un navigateur** : liaison directe entre les joueurs (WebRTC, avec PeerJS pour se trouver). Certains réseaux d'école, de travail ou de téléphone la bloquent.

## Les règles

- **Bonheur** : chaque passager a une jauge, montrée par son visage en haut de l'écran. Elle baisse avec le temps, plus vite dans la turbulence, plus lentement avec la ceinture.
- **Repas** : la bulle montre le plat voulu. On le prend à la cantine (quatre plats au plus sur le plateau) et on le donne. Se tromper de plat fâche.
- **Coma** : à zéro, le passager s'évanouit. Il faut le réanimer avant la fin du compte à rebours (45 s, ou 75 s quand on joue seul) ; le défibrillateur va trois fois plus vite. Trop tard, il devient fantôme pour de bon.
- **Altitude** : au-dessus de 12 000 pieds, l'air manque. On baisse les masques, on les pose sur chaque passager, et l'équipage prend les siens dans les casiers O₂ du cockpit. Sans masque, un joueur s'évanouit.
- **Cockpit** : tout se fait sur les vrais boutons, en les regardant et en cliquant (ou en les touchant). Bandeau : radio, réponses A et B, micro, ceintures, masques, lumières, phares, essuie-glaces, klaxon, et un gros bouton rouge. Entre les sièges : gaz et frein. Tableau de bord : train et volets. Plafond : moteurs et mousse anti-feu. Manche : pilote automatique. À côté du siège : la poignée pour se lever. Le clavier ne sert qu'au manche.
- **Micheline**, à la tour, appelle pour prévenir (orage, volcan, avion en face…) ou pour bavarder. On décroche dans le cockpit ou au téléphone rouge de la cabine. Si personne ne répond, un message résume l'alerte.
- **Passagers** : quand on leur parle, ils disent n'importe quoi, et ça les détend.
- **Piano** : au fond de l'avion, il calme tout le monde. La partition posée dessus (ou le bouton du menu) laisse chacun choisir un fichier son de son appareil : le piano le joue en boucle. Le fichier ne quitte pas l'appareil et reste gardé dans le navigateur.
- **Points, réserve, boutique** : les plats sont comptés. Près du cockpit, la boutique vend repas, essence, mousse et doudous contre des points.
- **Essence** : le réservoir se vide. Le bidon de la soute se verse dans la trappe rouge d'une aile.
- **Pilote automatique** : il garde l'avion droit, rien de plus. Une grosse secousse le coupe.
- **Gaz** : BAS secoue moins et rapporte un bonus, HAUT va vite mais chauffe les moteurs.
- **Atterrissage** : gaz bas, train et volets sortis, passer dans les anneaux, toucher à moins de 260 pieds par minute. La note, les survivants et leur bonheur donnent les étoiles.
- **Ennuis** : soucoupe qui enlève les passagers (on les retient par les pieds, ou on vire très fort), volcan qui jette des pierres dans l'allée (on peut y griller un burger), vaches volantes, avion en face, boutons grillés à réparer avec la clé, orage, trous d'air, oiseaux, montagnes, givre, moteur en feu ou en panne, coque percée, panne de courant, toilettes bouchées, crocodile échappé, pirates (à chasser au canon à valises).

Les commandes sont dans le jeu : bouton menu, ou **Commandes et règles** à l'accueil.

## Les trois vols

| Vol | Distance | Pour |
| --- | --- | --- |
| Vol sieste, Nice – Ajaccio | 150 mi, 6 à 7 minutes | débuter, jouer seul |
| Vol zinzin, Paris – Reykjavik | 225,8 mi, 9 à 10 minutes | deux joueurs et plus |
| Vol catastrophe, Miami – Bermudes | 290 mi, 12 minutes environ | une équipe soudée |

## Les fichiers

| Fichier | Rôle |
| --- | --- |
| `src/relief.js`, `src/plan.js` | le terrain ; le plan de l'avion |
| `src/core.js` | toutes les règles, sans affichage |
| `src/reseau.js` | l'équipe : hôte, invités, les deux façons de se relier |
| `src/atelier.js`, `src/avion3d.js`, `src/cockpit.js`, `src/personnages.js`, `src/monde.js` | les modèles 3D |
| `src/paroles.js` | les phrases des passagers et de Micheline |
| `src/instruments.js`, `src/effets.js`, `src/audio.js`, `src/textes.js` | écrans du cockpit, particules, sons, textes |
| `src/scene.js`, `src/joueur.js`, `src/app.js` | rendu, commandes, interface |

```bash
node build.js                    # fabrique dist/air-zinzin.html
node test/core.test.js           # les règles
node test/core.test.js --bilan   # équipages simulés, pour régler la difficulté
node test/gestes.js cabine       # chaque geste de la cabine, dans Chromium (Playwright)
node test/gestes.js cockpit      # chaque bouton du cockpit
node test/musique.js             # sa propre musique sur le piano
node test/reseau.js claude       # deux joueurs, salon imité
```

Bibliothèques, dans `vendor/` avec leurs licences : three.js r160 et PeerJS (MIT), polices Shrikhand et Rubik (SIL OFL).
