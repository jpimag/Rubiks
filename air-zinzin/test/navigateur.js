// Ouvre le jeu construit (dist/) dans Chromium. Demande Playwright.
const { chromium } = require('playwright'), path = require('path');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], PAGE = path.join(__dirname, '..', 'dist', 'air-zinzin.html');
const ouvrir = async (o) => { const b = await chromium.launch({ args: ARGS }), c = await b.newContext({ viewport: { width: o.l || 960, height: o.h || 540 }, hasTouch: !!o.tactile, isMobile: !!o.tactile }), p = await c.newPage(), log = []; p.on('console', (m) => !/GPU stall/.test(m.text()) && log.push(m.type() + ' : ' + m.text().slice(0, 600))); p.on('pageerror', (e) => log.push('ERREUR ' + (e.stack || e.message).slice(0, 600))); await p.goto('file://' + PAGE); return { b, c, p, log }; };
module.exports = { ouvrir, ARGS, PAGE };
