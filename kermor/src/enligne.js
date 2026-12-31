// Les pseudos et le classement en ligne, pour un petit groupe d'amis, sans serveur à nous : tout tient
// dans un seul texte JSON rangé chez textdb.dev, un carnet public et gratuit. Ce n'est pas protégé : qui
// connaît l'adresse peut tout lire et tout changer. Le code secret n'y est donc jamais, seulement son
// empreinte ; et chaque appareil garde ses scores, qu'il remet dans le carnet s'ils ont disparu.
(function () {
  'use strict';
  const adresse = 'https://textdb.dev/api/data/kermor-e5558d02f45e8944303c98c8483245d6'; // vide : ni connexion ni classement en ligne
  const DEPART = 10000, MAREES = 6, HAUT = 20;
  const MINIMUM = 1075; // tenir quatre minutes coûte au moins 0,09 % de batterie par seconde
  const ERREURS = {
    pris: 'Ce pseudo est déjà pris. Essayez-en un autre.',
    inconnu: 'Ce pseudo et ce code ne vont pas ensemble.',
    pseudo: 'Le pseudo doit avoir de 4 à 20 caractères : lettres, chiffres, espaces, points ou tirets.',
    code: 'Le code secret doit avoir de 4 à 20 caractères.',
    reseau: 'Le classement en ligne ne répond pas. Vérifiez la connexion, puis réessayez.',
  };
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const entier = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  const cleDe = (p) => String(p).normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase(); // « Nono » et « nónò » sont le même
  const pseudoBon = (p) => typeof p === 'string' && p.length >= 4 && p.length <= 20 && /^[\p{L}\p{N} '’._-]+$/u.test(p) && cleDe(p).length >= 2;
  const mieux = (a, b) => !b || a[0] < b[0] || (a[0] === b[0] && a[2] < b[2]); // moins de batterie, puis le premier arrivé

  async function demander(corps) {
    const arret = new AbortController(), m = setTimeout(() => arret.abort(), 9000);
    try {
      // « text/plain » tout court : avec un jeu de caractères en plus, le service répond par une erreur
      const r = await fetch(adresse, { method: corps ? 'POST' : 'GET', headers: corps ? { 'content-type': 'text/plain' } : undefined, body: corps, signal: arret.signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
      if (!r.ok) throw new Error('reseau');
      return await r.text();
    } catch (e) { throw new Error('reseau'); } finally { clearTimeout(m); }
  }
  // Le carnet : { v: 1, j: { cle: { n: pseudo, s: sel, h: empreinte, m: { maree: [batterie, joueurs, date, reste] } } } }.
  // « reste », la batterie à la fin, manque aux scores d'avant.
  // Un pseudo supprimé laisse { x: 1 }, pour que ses autres appareils ne le recréent pas.
  async function lireCarnet() {
    const t = (await demander()).trim(), j = new Map(); if (!t) return j;
    let d; try { d = JSON.parse(t); } catch (e) { throw new Error('reseau'); } // illisible : surtout ne pas écrire par-dessus
    if (!d || d.v !== 1 || !d.j || typeof d.j !== 'object') throw new Error('reseau');
    for (const [cle, q] of Object.entries(d.j)) {
      if (!q || typeof q !== 'object') continue; if (q.x) { j.set(cle, { x: 1 }); continue; }
      if (!pseudoBon(q.n) || cleDe(q.n) !== cle || typeof q.s !== 'string' || typeof q.h !== 'string') continue;
      const m = {}; for (let i = 1; i <= MAREES; i++) { const s = q.m && q.m[i]; if (Array.isArray(s) && entier(s[0], MINIMUM, DEPART) && entier(s[1], 1, 4) && entier(s[2], 0, 1e14)) m[i] = [s[0], s[1], s[2]].concat(entier(s[3], 0, 100) ? s[3] : []); }
      j.set(cle, { n: q.n, s: q.s.slice(0, 64), h: q.h.slice(0, 64), m });
    }
    return j;
  }
  // Deux joueurs peuvent écrire au même instant, et le second effacer le premier : on relit après
  // avoir écrit, et on recommence si notre part n'y est plus.
  async function modifier(changer) {
    for (let essai = 0; essai < 6; essai++) {
      const j = await lireCarnet(); if (!changer(j)) return j;
      await demander(JSON.stringify({ v: 1, j: Object.fromEntries(j) })); await attendre(200 + Math.random() * 500 * (essai + 1));
    }
    throw new Error('reseau');
  }
  const hexa = (h) => [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
  async function hacher(sel, code) {
    const o = (t) => new TextEncoder().encode(t), c = await crypto.subtle.importKey('raw', o(code.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    return hexa(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: o(sel), iterations: 300000 }, c, 256));
  }
  const rangs = (j, maree) => [...j].filter(([, q]) => q.m && q.m[maree]).sort((a, b) => (mieux(a[1].m[maree], b[1].m[maree]) ? -1 : 1));
  function classement(j, maree, pseudo) {
    const l = rangs(j, maree), voir = ([, q]) => { const [u, nombre, , reste] = q.m[maree], v = { pseudo: q.n, points: DEPART - u, nombre }; if (reste !== undefined) v.reste = reste; return v; }, i = pseudo ? l.findIndex(([c]) => c === cleDe(pseudo)) : -1;
    return { total: l.length, haut: l.slice(0, HAUT).map(voir), moi: i < 0 ? null : Object.assign({ rang: i + 1 }, voir(l[i])) };
  }
  const memes = (q, c) => q && !q.x && q.h === c.empreinte;
  window.EnLigne = {
    adresse, ERREURS,
    dire: (e) => ERREURS[e] || ERREURS.reseau,
    repond: () => demander().then(() => true, () => false),
    async inscrire(pseudo, code) {
      pseudo = pseudo.normalize('NFC'); if (!pseudoBon(pseudo)) throw new Error('pseudo');
      const cle = cleDe(pseudo), sel = hexa(crypto.getRandomValues(new Uint8Array(16)).buffer), c = { pseudo, sel, empreinte: await hacher(sel, code) };
      await modifier((j) => { const q = j.get(cle); if (memes(q, c)) return false; if (q && !q.x) throw new Error('pris'); j.set(cle, { n: pseudo, s: sel, h: c.empreinte, m: {} }); return true; });
      return c;
    },
    async connecter(pseudo, code) {
      const q = (await lireCarnet()).get(cleDe(pseudo)); if (!q || q.x || (await hacher(q.s, code)) !== q.h) throw new Error('inconnu');
      return { pseudo: q.n, sel: q.s, empreinte: q.h };
    },
    // scores : { maree: [batterie, joueurs, date, reste] }. N'écrit que s'il y a du neuf ; rend de quoi lire les places.
    async envoyer(c, scores) {
      const cle = cleDe(c.pseudo), j = await modifier((l) => {
        let q = l.get(cle), neuf = false; if (q && !memes(q, c)) throw new Error('inconnu');
        if (!q) { q = { n: c.pseudo, s: c.sel, h: c.empreinte, m: {} }; l.set(cle, q); neuf = true; }
        for (const m of Object.keys(scores)) if (entier(+m, 1, MAREES) && entier(scores[m][0], MINIMUM, DEPART) && mieux(scores[m], q.m[m])) { q.m[m] = scores[m]; neuf = true; }
        return neuf;
      });
      return (maree) => classement(j, maree, c.pseudo);
    },
    effacer: (c) => modifier((j) => { const cle = cleDe(c.pseudo), q = j.get(cle); if (!q || q.x) return false; if (!memes(q, c)) throw new Error('inconnu'); j.set(cle, { x: 1 }); return true; }),
    lire: async (maree, pseudo) => classement(await lireCarnet(), maree, pseudo),
  };
})();
