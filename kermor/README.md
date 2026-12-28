# Minuit à Kermor

Jeu d'horreur original en 3D : une veille de nuit dans un océanarium breton que la mer inonde à chaque grande marée. Tout tient dans **un seul fichier HTML**, jouable hors ligne : `dist/minuit-a-kermor.html` (l'ouvrir dans Firefox, ou un autre navigateur récent).

Personnages, décors, textes, musique et sons sont propres à ce jeu. Les modèles 3D, les textures et le son sont calculés par le code : aucune image, aucun fichier audio.

## But

Tenir de la pleine mer à la basse mer (environ 5 minutes), pendant 5 marées, puis la grande marée et la marée libre.

| Pensionnaire | Arrive par | Parade |
| --- | --- | --- |
| Anselme, le scaphandre | l'écoutille bâbord (gauche) | fermer l'écoutille jusqu'aux trois coups |
| Lison, la baudroie | tribord (droite) | lampe éteinte, moniteur baissé |
| Coquette, le crabe | le conduit du plafond | purger la vapeur |
| Dame Gelée, la méduse | le hublot | ne pas la regarder |
| La mer | partout | pomper, garder de la batterie |

## Commandes

Souris ou flèches : regarder · Espace : moniteur · F : écoutille · D (maintenu) : projecteur · L : lampe · P : pompe · V : vapeur · Échap : pause. Sur téléphone : glisser et boutons.

## Développement

```
node test/core.test.js           # règles du jeu
node test/core.test.js --bilan   # équilibre des marées (joueurs simulés)
node build.js                    # génère dist/minuit-a-kermor.html
```

- `src/core.js` : règles, sans affichage
- `src/textures.js`, `src/creatures.js`, `src/rooms.js` : textures, créatures, décors
- `src/audio.js` : synthèse sonore
- `src/textes.js` : scénario
- `src/app.js`, `src/page.html`, `src/style.css` : rendu, interface, déroulement
- `vendor/` : three.js r160 (licence MIT) et polices Limelight, Barlow Semi Condensed, Kalam (licence SIL OFL)
