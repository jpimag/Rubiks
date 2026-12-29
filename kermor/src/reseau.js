// Jeu à plusieurs : liaison directe entre navigateurs (WebRTC).
// L'hôte fait tourner la partie, les autres lui envoient leurs gestes.
//
// Deux façons de se trouver :
//   - un code court : un service public de rendez-vous (PeerJS) transmet les deux
//     cartes de visite, puis n'intervient plus ;
//   - deux longs codes à copier-coller : aucun service de rendez-vous.
// Rien n'est contacté tant que le joueur n'a pas ouvert ou rejoint une partie.
(function () {
  'use strict';
  const RDV = 'wss://0.peerjs.com/peerjs', PREFIXE = 'minuit-kermor-2-', LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ', LONG = 5;
  // Ces serveurs disent seulement à chaque navigateur son adresse vue d'internet.
  const GLACE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
  const possible = () => typeof RTCPeerConnection === 'function';
  const hasard = (n, l) => { const a = new Uint32Array(n); crypto.getRandomValues(a); return [...a].map((x) => l[x % l.length]).join(''); };
  const arrondi = (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v); // des messages courts
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

  // --- une liaison ------------------------------------------------------------
  // Deux canaux : « sur » (tout arrive, dans l'ordre) et « vif » (le plus récent suffit).
  function liaison(initiateur) {
    const pc = new RTCPeerConnection({ iceServers: GLACE }), c = {}, L = { pc, ouvert: false, ferme: false, surMessage() {}, surOuvert() {}, surFerme() {} };
    let vu = Date.now(), pouls = 0;
    const finir = () => { if (L.ferme) return; L.ferme = true; clearInterval(pouls); try { pc.close(); } catch (e) { /* déjà fermée */ } L.surFerme(L.ouvert); };
    const brancher = (d) => {
      c[d.label] = d;
      d.onopen = () => { if (!L.ouvert && c.sur && c.vif && c.sur.readyState === 'open' && c.vif.readyState === 'open') { L.ouvert = true; vu = Date.now(); pouls = setInterval(() => { L.envoyer({ t: 'pouls' }); if (Date.now() - vu > 12000) finir(); }, 2000); L.surOuvert(); } };
      d.onclose = finir;
      d.onmessage = (ev) => { vu = Date.now(); if (typeof ev.data !== 'string' || ev.data.length > 60000) return; let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m && typeof m === 'object' && m.t !== 'pouls') L.surMessage(m); };
    };
    if (initiateur) { brancher(pc.createDataChannel('sur')); brancher(pc.createDataChannel('vif', { ordered: false, maxRetransmits: 0 })); }
    else pc.ondatachannel = (ev) => { if (ev.channel.label === 'sur' || ev.channel.label === 'vif') { brancher(ev.channel); if (ev.channel.readyState === 'open') ev.channel.onopen(); } };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') finir(); };
    L.envoyer = (m, vite) => { const d = c[vite ? 'vif' : 'sur']; if (!d || d.readyState !== 'open' || (vite && d.bufferedAmount > 40000)) return false; try { d.send(JSON.stringify(m, arrondi)); return true; } catch (e) { return false; } };
    L.fermer = finir;
    // La carte de visite n'est transmise qu'une fois complète : un seul aller-retour.
    L.carte = async (desc) => {
      await pc.setLocalDescription(desc);
      if (pc.iceGatheringState !== 'complete') await Promise.race([new Promise((ok) => { pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && ok()); }), attendre(3500)]);
      return { type: pc.localDescription.type, sdp: pc.localDescription.sdp };
    };
    L.offrir = async () => L.carte(await pc.createOffer());
    L.repondre = async (offre) => { await pc.setRemoteDescription(offre); return L.carte(await pc.createAnswer()); };
    L.accepter = (reponse) => pc.setRemoteDescription(reponse);
    return L;
  }
  const carteValide = (d, type) => d && d.type === type && typeof d.sdp === 'string' && d.sdp.length < 20000;

  // --- le service de rendez-vous -------------------------------------------------
  // Il ne transmet que des messages à la forme exacte de la bibliothèque PeerJS.
  const lettre = (sdp, id, offre) => Object.assign({ sdp, type: 'data', connectionId: id }, offre ? { label: id, reliable: false, serialization: 'binary' } : {});
  const lire = (m, type) => (m.type === type.toUpperCase() && m.payload && carteValide(m.payload.sdp, type.toLowerCase()) ? { type: m.payload.sdp.type, sdp: m.payload.sdp.sdp } : null);
  function rendezVous(id, surMessage) {
    return new Promise((ok, non) => {
      let ws, pret = false, coeur = 0; const jeton = hasard(12, LETTRES);
      const rate = (m) => { clearInterval(coeur); if (!pret) { pret = true; non(new Error(m)); } };
      try { ws = new WebSocket(`${API.rdv}?key=peerjs&id=${encodeURIComponent(id)}&token=${jeton}&version=1.5.4`); } catch (e) { rate('injoignable'); return; }
      const R = { envoyer: (type, dst, payload) => { if (ws.readyState === 1) ws.send(JSON.stringify({ type, dst, payload })); }, fermer: () => { clearInterval(coeur); R.surPerte = () => {}; try { ws.close(); } catch (e) { /* déjà */ } }, surPerte() {} };
      setTimeout(() => { if (!pret) { rate('injoignable'); try { ws.close(); } catch (e) { /* déjà */ } } }, 9000);
      ws.onerror = () => rate('injoignable'); ws.onclose = () => { rate('injoignable'); R.surPerte(); };
      ws.onmessage = (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.type === 'OPEN') { pret = true; coeur = setInterval(() => ws.readyState === 1 && ws.send('{"type":"HEARTBEAT"}'), 5000); ok(R); }
        else if (m.type === 'ID-TAKEN') { rate('pris'); ws.close(); } else if (m.type === 'ERROR') rate('refus');
        else surMessage(m);
      };
    });
  }

  // --- codes à copier ------------------------------------------------------------
  const vers64 = (o) => { let s = ''; for (const b of o) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const de64 = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const passer = async (o, flux) => new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(flux)).arrayBuffer());
  async function plier(d) {
    const o = new TextEncoder().encode((d.type === 'offer' ? 'o' : 'a') + d.sdp);
    if (window.CompressionStream) { try { return 'K1' + vers64(await passer(o, new CompressionStream('deflate-raw'))); } catch (e) { /* navigateur ancien */ } }
    return 'K0' + vers64(o);
  }
  async function deplier(t) {
    t = String(t).replace(/\s+/g, ''); if (!/^K[01][\w-]{40,12000}$/.test(t)) throw new Error('code');
    try {
      let o = de64(t.slice(2)); if (t[1] === '1') o = await passer(o, new DecompressionStream('deflate-raw'));
      if (o.length > 20000) throw new Error('code');
      const s = new TextDecoder().decode(o); return { type: s[0] === 'o' ? 'offer' : 'answer', sdp: s.slice(1) };
    } catch (e) { throw new Error('code'); }
  }

  // --- hôte ------------------------------------------------------------------------
  // cb : { arrive(liaison), code(texte|null) }
  function heberger(cb) {
    const H = { code: null, liens: new Set(), clos: false }; let rdv = null, essais = 0;
    const accueillir = (L) => { L.surOuvert = () => { H.liens.add(L); cb.arrive(L); }; return L; };
    // Un code court ; s'il est pris, on en tire un autre. S'il se perd, on le reprend.
    H.ouvrir = async () => {
      if (!possible()) throw new Error('webrtc');
      for (;;) {
        const code = H.code || hasard(LONG, LETTRES);
        try {
          rdv = await rendezVous(PREFIXE + code, async (m) => {
            const offre = lire(m, 'offer'); if (!offre || typeof m.src !== 'string') return;
            const L = accueillir(liaison(false));
            try { rdv.envoyer('ANSWER', m.src, lettre(await L.repondre(offre), String(m.payload.connectionId).slice(0, 60))); } catch (e) { L.fermer(); return; }
            setTimeout(() => { if (!L.ouvert) L.fermer(); }, 20000);
          });
          if (H.clos) { rdv.fermer(); return null; }
          H.code = code; essais = 0; cb.code(code);
          rdv.surPerte = () => { rdv = null; if (!H.clos) { cb.code(null); setTimeout(() => !H.clos && H.ouvrir().catch(() => {}), 3000); } };
          return code;
        } catch (e) { if (e.message !== 'pris' || ++essais > 6) throw e; if (!H.code) continue; await attendre(2500); }
      }
    };
    H.offreManuelle = async () => {
      if (!possible()) throw new Error('webrtc');
      const L = accueillir(liaison(true)), texte = await plier(await L.offrir());
      return { texte, accepter: async (t) => { const d = await deplier(t); if (d.type !== 'answer') throw new Error('sens'); await L.accepter(d); }, abandonner: () => { if (!L.ouvert) L.fermer(); } };
    };
    H.fermer = () => { H.clos = true; if (rdv) rdv.fermer(); for (const L of [...H.liens]) L.fermer(); };
    return H;
  }

  // --- invité ------------------------------------------------------------------------
  // Renvoie la liaison ouverte avec l'hôte.
  async function rejoindre(code) {
    if (!possible()) throw new Error('webrtc');
    code = String(code).toUpperCase().replace(/[^A-Z]/g, ''); if (code.length !== LONG) throw new Error('code');
    let rep, non; const reponse = new Promise((a, b) => { rep = a; non = b; }); reponse.catch(() => {});
    const L = liaison(true), rdv = await rendezVous(PREFIXE + 'i-' + hasard(14, LETTRES), (m) => { const a = lire(m, 'answer'); if (a) rep(a); else if (m.type === 'EXPIRE' || m.type === 'LEAVE') non(new Error('absent')); }).catch((e) => { L.fermer(); throw e; });
    try {
      const ouvert = new Promise((ok, ko) => { L.surOuvert = ok; L.surFerme = () => ko(new Error('bloque')); }); ouvert.catch(() => {});
      rdv.envoyer('OFFER', PREFIXE + code, lettre(await L.offrir(), 'dc_' + hasard(11, LETTRES).toLowerCase(), true));
      await L.accepter(await Promise.race([reponse, attendre(12000).then(() => { throw new Error('absent'); })]));
      await Promise.race([ouvert, attendre(16000).then(() => { throw new Error('bloque'); })]);
      return L;
    } catch (e) { L.surFerme = () => {}; L.fermer(); throw e; } finally { rdv.fermer(); }
  }
  async function repondreManuel(texte) {
    if (!possible()) throw new Error('webrtc');
    const d = await deplier(texte); if (d.type !== 'offer') throw new Error('sens');
    const L = liaison(false), ouvert = new Promise((ok, ko) => { L.surOuvert = () => ok(L); L.surFerme = () => ko(new Error('bloque')); }); ouvert.catch(() => {});
    return { texte: await plier(await L.repondre(d)), ouvert, abandonner: () => L.fermer() };
  }

  const ERREURS = {
    injoignable: 'Le service de rendez-vous ne répond pas. Vérifiez la connexion, ou utilisez les codes à copier ci-dessous.',
    absent: 'Personne ne répond à ce code. Vérifiez-le, et que l’hôte a toujours sa page ouverte.',
    bloque: 'Vos deux connexions n’arrivent pas à se joindre. Certains réseaux (école, travail, 4G) le bloquent : essayez depuis une autre connexion ou le même wifi.',
    code: 'Ce code n’est pas complet. Recopiez-le en entier.',
    sens: 'Ce n’est pas le bon code : l’hôte donne le premier, l’invité répond avec le second.',
    webrtc: 'Ce navigateur ne permet pas la liaison directe. Ouvrez le jeu dans Firefox ou Chrome à jour.',
    plein: 'La cabine est déjà pleine : quatre gardiens au plus.',
    version: 'L’hôte n’a pas la même version du jeu. Prenez tous le même fichier.',
  };
  const API = { rdv: RDV, LONG, possible, heberger, rejoindre, repondreManuel, erreur: (e) => ERREURS[e && e.message] || 'La liaison a échoué. Réessayez.' };
  window.Reseau = API;
})();
