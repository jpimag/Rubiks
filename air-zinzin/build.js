// Assemble « Air Zinzin » en un seul fichier HTML, jouable sans rien installer.
// node build.js  ->  dist/air-zinzin.html
const fs = require('fs');
const path = require('path');
const lire = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
const police = (nom, fichier, poids) => `@font-face{font-family:${nom};font-weight:${poids};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, 'vendor', fichier)).toString('base64')}) format("woff2")}`;
const script = (s) => `<script>\n${s.replace(/<\/script/gi, '<\\/script')}\n</script>`;
// La version classique de three.js affiche un avertissement d'obsolescence sans effet ici.
const three = lire('vendor', 'three.min.js').replace(/^console\.warn\('[^\n]*'\),/, 'void 0,');
const SOURCES = ['relief.js', 'plan.js', 'core.js', 'reseau.js', 'audio.js', 'atelier.js', 'cockpit.js', 'avion3d.js', 'personnages.js', 'monde.js', 'instruments.js', 'effets.js', 'paroles.js', 'textes.js', 'scene.js', 'joueur.js', 'app.js'];

const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>Air Zinzin</title>
<meta name="claude:search" content="Jeu d'avion coopératif en 3D, en français, seul ou jusqu'à quatre : un joueur pilote avec les vrais boutons du cockpit, les autres servent les passagers, réparent l'aile et réaniment les évanouis. Micheline, de la tour de contrôle, appelle par radio. Passagers loufoques qui disent des bêtises, soucoupe volante, volcan, vaches volantes, pirates, piano de bord où mettre sa propre musique, atterrissage noté en étoiles. Vue à la première personne, compagnie aérienne rétro crème et corail. Co-op airplane party game, friendslop.">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='16' fill='%23ef5236'/%3E%3Cpath d='M5 13l5 1 4 4 9-1c4 0 5 2 5 3s-2 3-5 3H13C9 23 7 19 5 13z' fill='%23fffaf0'/%3E%3C/svg%3E">
<style>
${police('Shrikhand', 'shrikhand-latin-400-normal.woff2', 400)}
${police('Rubik', 'rubik-latin-500-normal.woff2', 500)}
${police('Rubik', 'rubik-latin-700-normal.woff2', 700)}
${police('Rubik', 'rubik-latin-900-normal.woff2', 900)}
${lire('src', 'style.css')}
</style>
</head>
<body>
${lire('src', 'page.html')}
${script(three)}
${script(lire('vendor', 'peerjs.min.js'))}
${SOURCES.map((f) => script(lire('src', f))).join('\n')}
</body>
</html>
`;
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist', 'air-zinzin.html'), html);
console.log('dist/air-zinzin.html : ' + Math.round(html.length / 1024) + ' Ko');
