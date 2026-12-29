# Minuit à Kermor

Jeu d'horreur original en 3D : une veille de nuit dans un océanarium breton que la mer inonde à chaque grande marée. Tout tient dans **un seul fichier HTML**, jouable hors ligne : `dist/minuit-a-kermor.html` (l'ouvrir dans Firefox, ou un autre navigateur récent).

Personnages, décors, textes, musique et sons sont propres à ce jeu. Les modèles 3D, les textures et le son sont calculés par le code : aucune image, aucun fichier audio.

## But

Tenir de la pleine mer à la basse mer (4 minutes). Les six marées et la marée libre sont ouvertes dès le début, dans l'ordre qu'on veut.

| Pensionnaire | Arrive par | Parade |
| --- | --- | --- |
| Anselme, Odile, Firmin et Barnabé, les scaphandriers | l'écoutille bâbord (gauche) | garder l'écoutille fermée jusqu'à ce que tous les pas s'éloignent |
| Lison, la baudroie | tribord (droite) | lampe éteinte et moniteur baissé, longtemps ; la moindre lueur remet sa patience à zéro |
| Coquette, le crabe | le conduit du plafond | maintenir la vapeur jusqu'à ce qu'elle lâche (réserve limitée) |
| Dame Gelée, la méduse | le hublot | ne pas la regarder ; chaque regard la retient |
| La mer | partout | pomper, garder de la batterie |

## Déplacements : des tics et un dé

Chaque pensionnaire a son métronome (3,9 à 5,2 s). À chaque tic, il lance un dé à vingt faces : si le résultat ne dépasse pas son niveau, il passe dans une salle voisine tirée au sort, avec un « flair » qui le rapproche plus ou moins souvent de la cabine. Le plan, les niveaux et les durées sont en tête de `src/core.js`.

Dans la galerie, un tic décide si quelqu'un descend de son socle : jamais le dernier sorti (même d'une partie à l'autre), et deux scaphandriers dehors au maximum. À l'écoutille ouverte, un scaphandrier attend sur le seuil, puis se penche dans la cabine : il reste alors 2,8 s pour fermer.

## Commandes

Souris ou flèches : regarder · Espace : moniteur · F : écoutille · D (maintenu) : projecteur · L : lampe · P : pompe · V (maintenu) : vapeur · Échap : pause. Sur téléphone : glisser et boutons.

## Développement

```
node test/core.test.js           # règles du jeu
node test/core.test.js --bilan   # équilibre des marées (joueurs simulés)
node build.js                    # génère dist/minuit-a-kermor.html
```

- `src/core.js` : règles, sans affichage
- `src/textures.js`, `src/creatures.js`, `src/rooms.js` : textures, créatures, décors
- `src/shaders.js` : houle de Gerstner, océan, ciel à diffusion atmosphérique (Rayleigh et Mie), lumière volumétrique à travers les cartes d'ombre, brume au ras du sol, ombres de contact, murs ruisselants, gouttes sur l'objectif
- `src/acteurs.js` : mise en scène des déplacements (portes, promenades, pas)
- `src/audio.js` : synthèse sonore (ressac, clapotis, grincements, ambiance)
- `src/textes.js` : scénario
- `src/app.js`, `src/page.html`, `src/style.css` : rendu (dont la vision dans le noir), interface, déroulement
- `vendor/` : three.js r160 (licence MIT) et polices Limelight, Barlow Semi Condensed, Kalam (licence SIL OFL)
