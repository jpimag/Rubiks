// Jeu à plusieurs. Chacun publie une petite fiche (sa position, ses gestes) ; l'hôte fait vivre le vol
// et ajoute à sa fiche la photo du vol. Si l'hôte s'en va, un autre reprend la dernière photo.
//
// Deux façons de relier les fiches, avec les mêmes fonctions :
//   - le salon de Claude, quand le jeu est ouvert comme artefact ;
//   - une liaison directe entre navigateurs (WebRTC, bibliothèque PeerJS), quand on ouvre le fichier ailleurs.
(function () {
  'use strict';
  const { Vol, MAX_JOUEURS, VERSION, VOLS, PHASE, borner } = window.Regles;
  const PREFIXE = 'air-zinzin-' + VERSION + '-', LETTRES = 'BCDFGHJKLMNPQRSTVWXZ', LONG = 4;
  const hasard = (n, l) => { const a = new Uint32Array(n); crypto.getRandomValues(a); return [...a].map((x) => l[x % l.length]).join(''); };
  const K = hasard(8, 'abcdefghijklmnopqrstuvwxyz0123456789');
  const est = (o) => o && typeof o === 'object';

  // --- salon de Claude ------------------------------------------------------------------
  async function salonClaude(room, code) {
    const s = await room.join('az-' + code.toLowerCase());
    return {
      presence: (o) => s.presence(o).catch((e) => console.warn('salon', e && e.code)),
      pairs: () => s.peers().map((p) => ({ id: p.peer, moi: p.sameTab, p: p.presence })),
      connecte: () => s.connected(), quitter: () => s.leave().catch(() => {}), tic() {},
    };
  }

  // --- liaison directe ---------------------------------------------------------------------
  // Un joueur porte l'identifiant du salon et relaie les fiches. S'il part, un autre reprend l'identifiant.
  // Messages : { i, d } champs changés de la fiche du joueur i ; { i, p } fiche entière ; { i, x: 1 } parti ; { z: 1 } le relais s'en va.
  function salonDirect(code) {
    const id = PREFIXE + code.toLowerCase(), moi = K, reglage = window.AIR_ZINZIN_PAIR || { config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] } };
    let mien = {}, diff = {}, sale = false, entiere = true, fini = false, peer = null, relais = false, lien = null, ok = false, essai = 0, vu = 0, envoi = 0, tTic = 0;
    const autres = new Map(), liens = new Map();
    const envoyer = (c, m) => { try { if (c && c.open) c.send(m); } catch (e) { /* liaison en train de tomber */ } };
    const tous = (m, sauf) => { for (const c of liens.keys()) if (c !== sauf) envoyer(c, m); };
    const fermer = () => { ok = relais = false; lien = null; liens.clear(); const p = peer; peer = null; if (p) try { p.destroy(); } catch (e) { /* déjà */ } };
    const recommencer = (n) => { if (fini || n !== essai) return; fermer(); autres.clear(); entiere = true; const k = ++essai; setTimeout(() => { if (!fini && k === essai) rejoindre(); }, 300 + Math.random() * 900); };
    const appliquer = (p, d) => { const m = { ...p }; for (const k in d) { if (d[k] === null) delete m[k]; else m[k] = d[k]; } return m; };
    const recu = (m, c) => {
      if (!est(m) || typeof m.i !== 'string' || m.i === moi || m.i.length > 20) return;
      if (m.x) { if (!relais) autres.delete(m.i); return; }
      const d = m.p || m.d; if (!est(d) || (!autres.has(m.i) && (autres.size >= 8 || !m.p))) return;
      if (relais) { const l = liens.get(c); if (!l || (l.i && l.i !== m.i)) return; l.i = m.i; l.t = Date.now(); }
      autres.set(m.i, m.p ? d : appliquer(autres.get(m.i), d)); if (relais) tous(m, c);
    };
    const perdre = (c) => { const l = liens.get(c); if (!l) return; liens.delete(c); if (l.i && ![...liens.values()].some((x) => x.i === l.i)) { autres.delete(l.i); tous({ i: l.i, x: 1 }); } };
    function rejoindre() {
      const n = ++essai, p = (peer = new window.Peer(reglage)); let fait = false; setTimeout(() => !ok && recommencer(n), 12000);
      p.on('open', () => {
        if (n !== essai) return; const c = p.connect(id, { reliable: true, serialization: 'json' });
        c.on('open', () => { if (n !== essai) return; fait = ok = true; lien = c; vu = Date.now(); sale = entiere = true; });
        c.on('data', (m) => { if (n !== essai) return; vu = Date.now(); if (m && m.z) recommencer(n); else recu(m, c); });
        c.on('close', () => recommencer(n)); c.on('error', () => recommencer(n));
      });
      p.on('error', (e) => { if (n !== essai) return; if (e.type === 'peer-unavailable' && !fait) { fermer(); tenir(); } else if (!ok) recommencer(n); });
    }
    function tenir() {
      const n = ++essai, p = (peer = new window.Peer(id, reglage)); setTimeout(() => !ok && recommencer(n), 12000);
      p.on('open', () => { if (n === essai) ok = relais = true; });
      p.on('disconnected', () => { if (n === essai && !fini) setTimeout(() => { try { if (n === essai && !p.destroyed && p.disconnected) p.reconnect(); } catch (e) { /* on réessaiera */ } }, 1500); });
      p.on('connection', (c) => {
        if (n !== essai || liens.size >= 7) { c.close(); return; }
        c.on('open', () => { liens.set(c, { i: '', t: Date.now() }); envoyer(c, { i: moi, p: mien }); for (const [i, q] of autres) envoyer(c, { i, p: q }); });
        c.on('data', (m) => n === essai && recu(m, c)); c.on('close', () => perdre(c)); c.on('error', () => perdre(c));
      });
      p.on('error', () => { if (n === essai && !ok) recommencer(n); });
    }
    const S = {
      presence(o) { mien = appliquer(mien, JSON.parse(JSON.stringify(o))); Object.assign(diff, o); sale = true; return Promise.resolve(); },
      pairs: () => [{ id: moi, moi: true, p: mien }, ...[...autres].map(([i, p]) => ({ id: i, moi: false, p }))],
      connecte: () => ok,
      quitter() { fini = true; essai++; if (relais) tous({ z: 1 }); const l = lien; setTimeout(() => { try { if (l) l.close(); } catch (e) { /* déjà */ } fermer(); }, 60); removeEventListener('pagehide', S.quitter); return Promise.resolve(); },
      tic() {
        const t = Date.now(), dort = tTic && t - tTic > 9000; tTic = t; if (dort && !fini) { recommencer(essai); return; }
        if (ok && (sale ? t - envoi > 45 : t - envoi > 1000)) { const m = entiere ? { i: moi, p: mien } : { i: moi, d: diff }; if (relais) tous(m); else envoyer(lien, m); diff = {}; sale = entiere = false; envoi = t; }
        if (ok && !relais && t - vu > 6000) recommencer(essai);
        if (relais) for (const [c, l] of [...liens]) if (t - l.t > 12000) { perdre(c); try { c.close(); } catch (e) { /* déjà */ } }
      },
    };
    addEventListener('pagehide', S.quitter); rejoindre(); return S;
  }

  // --- l'équipe ------------------------------------------------------------------------------------
  let room = null, chercheRoom = null;
  const dansClaude = () => !!(window.claude && window.claude.use);
  // Renvoie 'claude', 'direct' ou '' (à plusieurs impossible ici).
  async function moyen() {
    if (dansClaude()) { chercheRoom = chercheRoom || window.claude.use('room').catch(() => null); room = await chercheRoom; if (room) return 'claude'; }
    return typeof RTCPeerConnection === 'function' && window.Peer && !dansClaude() ? 'direct' : '';
  }
  const E = {
    K, mode: 'accueil', hote: false, code: '', vol: null, niv: 0, nom: 'Capitaine', skin: [0, 0], net: null, gens: [], rejoue: 0,
    surChange() {}, surEvt() {}, surTchat() {}, surErreur() {}, position: () => null, manche: () => null,
  };
  let epoque = 0, seq = 0, attente = [], recus = {}, vuEv = 0, perdu = 0, entree = 0, msgs = [], lus = {}, brut = null, du = 0, dPub = 0, dPos = 0, essaiE = 0, pauseSolo = false, tVol = -1, tBat = 0;
  const dire = (o) => E.net && E.net.presence(o);
  const fiches = () => (E.net ? E.net.pairs().filter((q) => est(q.p) && q.p.g === E.code && typeof q.p.k === 'string') : []);
  const propre = (t, n) => String(t == null ? '' : t).replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  const skinOK = (s) => (Array.isArray(s) ? [borner(s[0] | 0, 0, 30), borner(s[1] | 0, 0, 30)] : [0, 0]);
  function lireGens() {
    const m = new Map();
    for (const q of fiches()) { const p = q.p, k = propre(p.k, 12); if (!m.has(k)) m.set(k, { k, moi: k === K, nom: propre(p.n, 14) || 'Capitaine', skin: skinOK(p.sk), pos: Array.isArray(p.p) && p.p.length >= 6 && p.p.every(Number.isFinite) ? p.p : null, c: Array.isArray(p.c) ? p.c : null, a: Array.isArray(p.a) ? p.a : [], m: Array.isArray(p.m) ? p.m : [], j: +p.j || 0 }); }
    return [...m.values()].sort((a, b) => a.j - b.j || (a.k < b.k ? -1 : 1)).slice(0, MAX_JOUEURS + 2);
  }
  const chef = () => fiches().filter((q) => Number.isInteger(q.p.e)).sort((a, b) => b.p.e - a.p.e || (a.p.k < b.p.k ? -1 : 1))[0];
  const nouveau = (graine) => { const g = lireGens(), n = Math.max(1, Math.min(MAX_JOUEURS, g.length || 1)), v = new Vol({ graine, niv: E.niv, nj: n }); (g.length ? g.slice(0, MAX_JOUEURS) : [{ k: K, nom: E.nom, skin: E.skin }]).forEach((q) => v.joueur(q.k, q.nom, q.skin)); recus = {}; for (const q of g) recus[q.k] = Math.max(0, ...q.a.map((a) => +a[0] || 0)); vuEv = 0; return v; };

  async function entrer(code) {
    const n = ++essaiE, m = await moyen(); if (n !== essaiE) return false;
    if (!m) throw new Error('impossible');
    E.code = code; E.net = m === 'claude' ? await salonClaude(room, code) : salonDirect(code); if (n !== essaiE) return false;
    entree = Date.now(); perdu = 0; brut = null; msgs = []; lus = {}; attente = []; seq = 0;
    dire({ g: code, k: K, n: E.nom, sk: E.skin, j: entree, p: null, c: null, a: [], m: [], s: null, e: null, h: null }); return true;
  }
  E.moyen = moyen;
  E.solo = (niv) => { E.sortir(true); E.niv = niv; E.hote = true; E.vol = nouveau((Math.random() * 1e9) | 0); E.mode = 'jeu'; du = performance.now(); E.surChange(); };
  E.creer = async (niv) => { E.sortir(true); E.mode = 'attente'; E.niv = niv; E.surChange(); try { if (!(await entrer(hasard(LONG, LETTRES)))) return; } catch (e) { E.sortir(); E.surErreur(e.message === 'impossible' ? 'Le jeu à plusieurs n’est pas disponible ici. Ouvre la page en étant connecté à Claude, ou ouvre le fichier du jeu dans Chrome ou Firefox.' : 'Impossible d’ouvrir un salon pour le moment. Réessaie.'); return; } E.hote = true; epoque = 1; E.mode = 'salon'; publier(); E.surChange(); };
  E.rejoindre = async (code) => {
    code = String(code).toUpperCase().replace(/[^A-Z]/g, ''); if (code.length !== LONG) { E.surErreur('Le code fait ' + LONG + ' lettres.'); return; }
    E.sortir(true); E.mode = 'attente'; E.surChange(); try { await entrer(code); } catch (e) { E.sortir(); E.surErreur(e.message === 'impossible' ? 'Le jeu à plusieurs n’est pas disponible ici. Ouvre la page en étant connecté à Claude, ou ouvre le fichier du jeu dans Chrome ou Firefox.' : 'Ce salon ne répond pas. Réessaie.'); }
  };
  E.sortir = (muet) => { essaiE++; if (E.net) { dire({ g: null, k: null, s: null, e: null, h: null, a: null, p: null }); E.net.tic(); E.net.quitter(); } Object.assign(E, { net: null, hote: false, code: '', vol: null, mode: 'accueil', gens: [] }); if (!muet) E.surChange(); };
  E.regler = (niv) => { if (E.hote) { E.niv = borner(niv | 0, 0, VOLS.length - 1); publier(); E.surChange(); } };
  E.habiller = (nom, skin) => { E.nom = propre(nom, 14) || 'Capitaine'; E.skin = skin; if (E.net) dire({ n: E.nom, sk: E.skin }); if (E.vol && E.hote) E.vol.joueur(K, E.nom, E.skin); };
  E.lancer = () => { if (!E.hote) return; E.gens = lireGens(); E.vol = nouveau((Math.random() * 1e9) | 0); E.mode = 'jeu'; du = performance.now(); publier(); E.surChange(); };
  E.auSalon = () => { if (!E.hote) return; if (!E.net) { E.sortir(); return; } E.vol = null; E.mode = 'salon'; publier(); E.surChange(); };
  E.pause = (p) => { pauseSolo = p; };
  E.parler = (t) => { t = propre(t, 90); if (!t) return; msgs = [...msgs.slice(-2), [Date.now(), t]]; dire({ m: msgs }); E.surTchat(E.nom, t, true); };
  E.agir = (t, x, y) => { if (!E.vol) return; if (E.hote) { E.vol.agir(K, t, x, y); evenements(); } else { attente = [...attente.slice(-11), [++seq, t, x === undefined ? 0 : x, y === undefined ? 0 : y]]; dire({ a: attente }); } };

  function publier() { if (!E.hote || !E.net) return; dire({ e: epoque, h: [E.niv, E.vol ? 1 : 0], s: E.vol ? [E.vol.photo(), recus] : null }); }
  function evenements() { const v = E.vol; if (!v) return; const l = v.ev; for (const e of l) if (e[0] > vuEv) { vuEv = e[0]; E.surEvt(e.slice(1)); } }
  function tchat() { for (const g of E.gens) { if (g.moi) continue; const l = g.m.filter((m) => Array.isArray(m) && Number.isFinite(m[0])); if (lus[g.k] !== undefined) for (const [i, t] of l) if (i > lus[g.k]) E.surTchat(g.nom, propre(t, 90), false); lus[g.k] = Math.max(lus[g.k] || 0, ...l.map((m) => m[0])); } }

  function suivre(q) { // un invité lit la fiche de l'hôte
    const p = q.p; if (p.e !== epoque) { epoque = p.e; }
    if (Array.isArray(p.h)) { const n = borner(p.h[0] | 0, 0, VOLS.length - 1); if (n !== E.niv) { E.niv = n; E.surChange(); } }
    if (!Array.isArray(p.s)) { if (E.mode !== 'salon') { E.vol = null; E.mode = 'salon'; attente = []; dire({ a: attente }); E.surChange(); } return; }
    const f = p.s[0]; if (!Array.isArray(f)) return; let neuf = false;
    if (f[0] !== VERSION) { E.sortir(); E.surErreur('L’hôte n’a pas la même version du jeu. Rechargez tous la page.'); return; }
    if (!E.vol || E.vol.graine !== f[1] || E.vol.niv !== f[2]) { E.vol = Vol.depuisPhoto(f); if (!E.vol) return; vuEv = f[20]; neuf = true; } else { try { E.vol.recevoir(f); } catch (e) { return; } }
    if (neuf || f[4] !== tVol) { tVol = f[4]; E.quand = performance.now(); } const ack = est(p.s[1]) ? p.s[1][K] | 0 : 0;
    if (attente.length && attente[0][0] <= ack) { attente = attente.filter((a) => a[0] > ack); dire({ a: attente }); }
    if (neuf || E.mode !== 'jeu') { E.mode = 'jeu'; E.surChange(); } evenements();
  }
  function arbitrer() { // l'hôte applique les gestes reçus et surveille qui est là
    const v = E.vol, la = {};
    for (const g of E.gens) {
      la[g.k] = 1; if (g.moi) { v.joueur(K, E.nom, E.skin); continue; }
      if (!v.jou[g.k]) { if (Object.keys(v.jou).length >= MAX_JOUEURS) continue; recus[g.k] = recus[g.k] || 0; v.evt('arrive', g.nom); }
      v.joueur(g.k, g.nom, g.skin);
      for (const a of g.a) if (Array.isArray(a) && a[0] > (recus[g.k] || 0) && typeof a[1] === 'string') { recus[g.k] = a[0]; v.agir(g.k, a[1], a[2], a[3]); }
    }
    if (E.net && E.net.connecte()) for (const k in v.jou) if (!la[k]) { absents[k] = (absents[k] || 0) + 1; if (absents[k] > 90) { v.evt('depart', v.jou[k].n); v.partir(k); delete absents[k]; } } else absents[k] = 0;
  }
  const absents = {};
  function commandes() { // les deux pilotes ajoutent leurs efforts, comme sur un vrai double manche
    const v = E.vol, c = { x: 0, y: 0, freins: 0, pilote: 0 }, pos = {};
    const aj = (k, m, p) => { const j = v.jou[k]; if (!j) return; if (p) pos[k] = [p[0], p[2]]; if (j.st === 1 || j.st === 2) { c.pilote = 1; if (m) { c.x += borner(+m[0] || 0, -1, 1); c.y += borner(+m[1] || 0, -1, 1); if (m[2]) c.freins = 1; } } };
    aj(K, E.manche(), E.position()); for (const g of E.gens) if (!g.moi) aj(g.k, g.c, g.pos);
    c.x = borner(c.x, -1, 1); c.y = borner(c.y, -1, 1); return [c, pos];
  }
  const premier = (l) => l.length > 0 && l.reduce((a, b) => (a.k < b.k ? a : b)).k === K;
  const fige = (t) => (E.vol && !E.hote && E.mode === 'jeu' && E.vol.phase < PHASE.FINI && E.quand ? t - E.quand : 0); E.silence = () => fige(performance.now());
  function reprendre(t) { E.hote = true; epoque++; recus = {}; for (const g of E.gens) recus[g.k] = Math.max(0, ...g.a.map((a) => +a[0] || 0)); du = t; publier(); E.surChange(); if (E.vol) E.vol.evt('hote', E.nom); }
  E.battre = () => {
    const t = performance.now(); if (t - tBat > 1500) { E.quand = t; perdu = 0; } tBat = t; // page réveillée : on laisse le temps aux nouvelles d'arriver
    if (E.net) {
      E.net.tic(); E.gens = lireGens(); tchat();
      const q = chef();
      if (E.hote) { if (q && !q.moi && q.p.k !== K && (q.p.e > epoque || (q.p.e === epoque && q.p.k < K && q.p.s))) { E.hote = false; dire({ e: null, s: null, h: null }); E.surChange(); } }
      else if (q) { perdu = 0; if (q.p !== brut) { brut = q.p; suivre(q); } if (fige(t) > 9000 && premier(E.gens.filter((g) => g.k !== q.p.k))) reprendre(t); } // l'hôte est figé (téléphone verrouillé…)
      else if (E.net.connecte()) {
        perdu = perdu || Date.now(); const w = Date.now() - perdu;
        if (E.mode === 'attente') { if (w > 7000) { E.sortir(); E.surErreur('Personne dans ce salon. Vérifie le code, et que ton ami a toujours le jeu ouvert.'); return; } }
        else if (w > 3500 && premier(E.gens)) reprendre(t);
      } else if (fige(t) > 16000) reprendre(t);
      else if (E.mode === 'attente' && Date.now() - entree > 25000) { E.sortir(); E.surErreur('La liaison ne se fait pas. Certains réseaux (école, travail, 4G) la bloquent : essayez depuis une autre connexion.'); return; }
      if (t - dPos > 75 && E.vol) { dPos = t; const p = E.position(), m = E.manche(); if (p) dire({ p: p.map((x) => Math.round(x * 100) / 100), c: m }); }
    }
    if (E.hote && E.vol) {
      if (!E.net && pauseSolo) { du = t; return; }
      if (t - du > 2500) du = t - 2500;
      let n = 0; while (t - du >= 50 && n < 60) { du += 50; n++; if (E.net) arbitrer(); const [c, pos] = commandes(); E.vol.pas(0.05, c, pos); }
      if (n) evenements();
      if (E.net && t - dPub > 100) { dPub = t; publier(); }
    }
  };
  window.Equipe = E;
})();
