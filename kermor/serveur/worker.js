// Le serveur du classement en ligne de « Minuit à Kermor » : un Worker Cloudflare et une base D1.
//   POST /inscrire  { pseudo, code }                crée le pseudo, rend un jeton pour cet appareil
//   POST /connecter { pseudo, code }                rend un jeton pour un autre appareil
//   POST /score     { jeton, maree, pas, nombre }    garde le meilleur score de la marée
//   POST /quitter   { jeton }                       oublie cet appareil
//   POST /effacer   { jeton }                       supprime le pseudo et ses scores
//   GET  /classement?maree=3&pseudo=Nono                 les vingt premiers, et la place de ce pseudo
// Le jeu tourne chez le joueur : le serveur ne peut pas prouver un score, seulement refuser l'impossible.
const DEPART = 10000, MAREES = 6, HAUT = 20;
// Tenir quatre minutes coûte au moins 0,09 % de batterie par seconde, soit 1080 points.
const MINIMUM = 1075;

const ENTETES = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' };
const repondre = (statut, o) => new Response(o === undefined ? null : JSON.stringify(o), { status: statut, headers: ENTETES });
const refus = (statut, erreur) => repondre(statut, { erreur });

// Le joueur choisit son code, parfois court : cinq erreurs à la suite ferment la porte dix minutes,
// puis vingt, quarante… jusqu'à un jour.
const ESSAIS = 5, PAUSE = 600000, JOUR = 86400000, APPAREILS = 10;

const cleDe = (p) => p.normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
function lirePseudo(p) {
  if (typeof p !== 'string') return null;
  p = p.normalize('NFC').trim();
  return p.length >= 4 && p.length <= 20 && /^[\p{L}\p{N} '’._-]+$/u.test(p) && cleDe(p).length >= 2 ? p : null;
}
const lireCode = (c) => { c = typeof c === 'string' ? c.normalize('NFC').trim() : ''; return c.length >= 4 && c.length <= 20 ? c : null; };
const entier = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const hexa = (h) => [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
const octets = (t) => new TextEncoder().encode(t);
async function hacher(sel, code) {
  const c = await crypto.subtle.importKey('raw', octets(code), 'PBKDF2', false, ['deriveBits']);
  return hexa(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: octets(sel), iterations: 20000 }, c, 256));
}
const marque = async (jeton) => hexa(await crypto.subtle.digest('SHA-256', octets(jeton)));

async function ouvrir(base, joueur) {
  const jeton = hexa(crypto.getRandomValues(new Uint8Array(24)).buffer);
  await base.batch([
    base.prepare('INSERT INTO sessions (empreinte, joueur, quand) VALUES (?, ?, ?)').bind(await marque(jeton), joueur, Date.now()),
    base.prepare('DELETE FROM sessions WHERE joueur = ?1 AND empreinte NOT IN (SELECT empreinte FROM sessions WHERE joueur = ?1 ORDER BY quand DESC, rowid DESC LIMIT ?2)').bind(joueur, APPAREILS),
  ]);
  return jeton;
}
async function reconnaitre(base, jeton) {
  if (typeof jeton !== 'string' || jeton.length !== 48) return null;
  return base.prepare('SELECT j.id, j.pseudo FROM sessions s JOIN joueurs j ON j.id = s.joueur WHERE s.empreinte = ?').bind(await marque(jeton)).first();
}
// À points égaux, le premier arrivé reste devant.
async function place(base, joueur, maree) {
  const s = await base.prepare('SELECT points, nombre, quand FROM scores WHERE joueur = ? AND maree = ?').bind(joueur, maree).first();
  if (!s) return null;
  const n = await base.prepare('SELECT COUNT(*) AS n FROM scores WHERE maree = ?1 AND (points > ?2 OR (points = ?2 AND quand < ?3))').bind(maree, s.points, s.quand).first('n');
  return { rang: n + 1, points: s.points, nombre: s.nombre };
}
const combien = (base, maree) => base.prepare('SELECT COUNT(*) AS n FROM scores WHERE maree = ?').bind(maree).first('n');

async function lire(url, base) {
  const maree = +url.searchParams.get('maree'), pseudo = lirePseudo(url.searchParams.get('pseudo') || '');
  if (!entier(maree, 1, MAREES)) return refus(400, 'demande');
  const { results } = await base.prepare('SELECT j.pseudo, s.points, s.nombre FROM scores s JOIN joueurs j ON j.id = s.joueur WHERE s.maree = ? ORDER BY s.points DESC, s.quand LIMIT ?').bind(maree, HAUT).all();
  const j = pseudo && (await base.prepare('SELECT id FROM joueurs WHERE cle = ?').bind(cleDe(pseudo)).first());
  return repondre(200, { maree, total: await combien(base, maree), haut: results, moi: j ? await place(base, j.id, maree) : null });
}

async function inscrire(base, pseudo, code) {
  const sel = crypto.randomUUID();
  const r = await base.prepare('INSERT INTO joueurs (pseudo, cle, sel, empreinte, cree) VALUES (?, ?, ?, ?, ?) ON CONFLICT (cle) DO NOTHING RETURNING id').bind(pseudo, cleDe(pseudo), sel, await hacher(sel, code), Date.now()).first();
  return r ? repondre(201, { pseudo, jeton: await ouvrir(base, r.id) }) : refus(409, 'pris');
}
async function connecter(base, pseudo, code) {
  const j = await base.prepare('SELECT id, pseudo, sel, empreinte FROM joueurs WHERE cle = ?').bind(cleDe(pseudo)).first();
  if (!j) return refus(403, 'inconnu');
  // l'essai est compté avant d'être vérifié : en lancer cent d'un coup n'en donne pas plus de cinq
  const t = Date.now(), e = await base.prepare('UPDATE joueurs SET rates = rates + 1, bloque = CASE WHEN (rates + 1) % ?3 = 0 THEN ?1 + MIN(?5, ?4 * (1 << MIN(8, (rates + 1) / ?3 - 1))) ELSE 0 END WHERE id = ?2 AND bloque <= ?1 RETURNING rates').bind(t, j.id, ESSAIS, PAUSE, JOUR).first();
  if (!e) return refus(429, 'bloque');
  if ((await hacher(j.sel, code)) !== j.empreinte) return e.rates % ESSAIS ? refus(403, 'inconnu') : refus(429, 'bloque');
  await base.prepare('UPDATE joueurs SET rates = 0, bloque = 0 WHERE id = ?').bind(j.id).run();
  return repondre(200, { pseudo: j.pseudo, jeton: await ouvrir(base, j.id) });
}

async function ecrire(chemin, d, base) {
  if (chemin === '/inscrire' || chemin === '/connecter') {
    const pseudo = lirePseudo(d.pseudo), code = lireCode(d.code);
    if (!pseudo) return refus(400, 'pseudo');
    if (!code) return refus(400, 'code');
    return chemin === '/inscrire' ? inscrire(base, pseudo, code) : connecter(base, pseudo, code);
  }
  const j = await reconnaitre(base, d.jeton);
  if (!j) return refus(403, 'inconnu');
  if (chemin === '/quitter') {
    await base.prepare('DELETE FROM sessions WHERE empreinte = ?').bind(await marque(d.jeton)).run();
    return repondre(200, { pseudo: j.pseudo });
  }
  if (chemin === '/effacer') {
    await base.batch(['DELETE FROM scores WHERE joueur = ?', 'DELETE FROM sessions WHERE joueur = ?', 'DELETE FROM joueurs WHERE id = ?'].map((q) => base.prepare(q).bind(j.id)));
    return repondre(200, { pseudo: j.pseudo });
  }
  const nombre = d.nombre === undefined ? 1 : d.nombre;
  if (!entier(d.maree, 1, MAREES) || !entier(d.pas, MINIMUM, DEPART) || !entier(nombre, 1, 4)) return refus(422, 'impossible');
  await base.prepare('INSERT INTO scores (joueur, maree, points, nombre, quand) VALUES (?, ?, ?, ?, ?) ON CONFLICT (joueur, maree) DO UPDATE SET points = excluded.points, nombre = excluded.nombre, quand = excluded.quand WHERE excluded.points > scores.points').bind(j.id, d.maree, DEPART - d.pas, nombre, Date.now()).run();
  return repondre(200, { maree: d.maree, total: await combien(base, d.maree), moi: await place(base, j.id, d.maree) });
}

export default {
  async fetch(requete, env) {
    const url = new URL(requete.url);
    try {
      if (requete.method === 'OPTIONS') return repondre(204);
      if (requete.method === 'GET' && url.pathname === '/classement') return await lire(url, env.BASE);
      if (requete.method !== 'POST' || !['/inscrire', '/connecter', '/score', '/quitter', '/effacer'].includes(url.pathname)) return refus(404, 'adresse');
      if (env.FREIN && !(await env.FREIN.limit({ key: requete.headers.get('cf-connecting-ip') || 'inconnu' })).success) return refus(429, 'trop');
      const t = await requete.text();
      let d = null;
      if (t.length <= 500) try { d = JSON.parse(t); } catch (e) { /* refusé plus bas */ }
      if (!d || typeof d !== 'object' || Array.isArray(d)) return refus(400, 'demande');
      return await ecrire(url.pathname, d, env.BASE);
    } catch (e) {
      console.error(e && e.message);
      return refus(500, 'panne');
    }
  },
};
