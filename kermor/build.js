// Assemble « Minuit à Kermor » en un seul fichier HTML, jouable hors ligne.
// node build.js  ->  dist/minuit-a-kermor.html
const fs = require('fs');
const path = require('path');
const lire = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
const police = (nom, fichier, poids) => `@font-face{font-family:${nom};font-weight:${poids};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, 'vendor', fichier)).toString('base64')}) format("woff2")}`;
const script = (s) => `<script>\n${s.replace(/<\/script/gi, '<\\/script')}\n</script>`;

// La version classique de three.js affiche un avertissement d'obsolescence sans effet ici.
const three = lire('vendor', 'three.min.js').replace(/^console\.warn\('[^\n]*'\),/, 'void 0,');

const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Minuit à Kermor</title>
<meta name="claude:search" content="Jeu d'horreur original en 3D, en français : une veille de nuit dans un océanarium breton que la mer inonde. On surveille des caméras, on ferme une écoutille, on gère batterie, pompe et vapeur face à quatre créatures qui se déplacent au hasard. Six marées au choix et un mode libre. Jeu de survie au poste de garde, dans des tons pétrole et corail.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='15' fill='%23d2a65a'/%3E%3Ccircle cx='16' cy='16' r='10' fill='%23041a19'/%3E%3Ccircle cx='16' cy='16' r='4' fill='%23ff6a4a'/%3E%3C/svg%3E">
<style>
${police('Limelight', 'limelight-latin-400-normal.woff2', 400)}
${police('Barlow', 'barlow-semi-condensed-latin-400-normal.woff2', 400)}
${police('Barlow', 'barlow-semi-condensed-latin-600-normal.woff2', 600)}
${police('Kalam', 'kalam-latin-400-normal.woff2', 400)}
${lire('src', 'style.css')}
</style>
</head>
<body>
${lire('src', 'page.html')}
${script(three)}
${['core.js', 'textes.js', 'textures.js', 'shaders.js', 'creatures.js', 'rooms.js', 'acteurs.js', 'audio.js', 'app.js'].map((f) => script(lire('src', f))).join('\n')}
</body>
</html>
`;
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist', 'minuit-a-kermor.html'), html);
console.log('dist/minuit-a-kermor.html : ' + Math.round(html.length / 1024) + ' Ko');
