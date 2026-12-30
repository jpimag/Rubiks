// Le compte du joueur et le classement en ligne. Avec une adresse de serveur, il faut se connecter
// avant de jouer ; l'appareil garde ensuite un jeton, jamais le code. Si le serveur ne répond pas, on
// peut jouer quand même. Le serveur est dans serveur/worker.js.
(function () {
  'use strict';
  const adresse = ''; // vide : ni connexion ni classement en ligne, le jeu ne contacte rien
  const ERREURS = {
    pris: 'Ce pseudo est déjà pris. Essayez-en un autre.',
    inconnu: 'Ce pseudo et ce code ne vont pas ensemble.',
    pseudo: 'Le pseudo doit avoir de 4 à 20 caractères : lettres, chiffres, espaces, points ou tirets.',
    code: 'Le code secret doit avoir de 4 à 20 caractères.',
    bloque: 'Trop de mauvais codes pour ce pseudo. Réessayez dans dix minutes ou plus.',
    trop: 'Trop d’essais d’un coup. Attendez une minute.',
    reseau: 'Le classement en ligne ne répond pas. Vérifiez la connexion, puis réessayez.',
  };
  async function demander(chemin, corps) {
    const arret = new AbortController(), m = setTimeout(() => arret.abort(), 9000);
    try {
      const r = await fetch(adresse + chemin, { method: corps ? 'POST' : 'GET', body: corps && JSON.stringify(corps), signal: arret.signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' }), d = await r.json();
      if (r.ok && d && typeof d === 'object') return d;
      throw new Error((d && d.erreur) || 'reseau');
    } catch (e) {
      throw new Error(e && (e.message in ERREURS || e.message === 'impossible') ? e.message : 'reseau');
    } finally { clearTimeout(m); }
  }
  const nombre = (x) => (typeof x === 'number' && isFinite(x) ? Math.max(0, Math.round(x)) : 0);
  const place = (q) => (q && typeof q === 'object' ? { rang: nombre(q.rang), points: nombre(q.points), nombre: nombre(q.nombre) || 1 } : null);
  const nom = (p) => String(p || '').slice(0, 20);
  const compte = (d) => { if (typeof d.jeton !== 'string' || !d.jeton) throw new Error('reseau'); return { pseudo: nom(d.pseudo), jeton: d.jeton }; };
  window.EnLigne = {
    adresse, ERREURS,
    dire: (e) => ERREURS[e] || ERREURS.reseau,
    inscrire: (pseudo, code) => demander('/inscrire', { pseudo, code }).then(compte),
    connecter: (pseudo, code) => demander('/connecter', { pseudo, code }).then(compte),
    quitter: (j) => demander('/quitter', { jeton: j.jeton }),
    effacer: (j) => demander('/effacer', { jeton: j.jeton }),
    score: (j, maree, pas, n) => demander('/score', { jeton: j.jeton, maree, pas, nombre: n }).then((d) => ({ total: nombre(d.total), moi: place(d.moi) })),
    lire: (maree, pseudo) => demander('/classement?maree=' + maree + (pseudo ? '&pseudo=' + encodeURIComponent(pseudo) : '')).then((d) => ({ total: nombre(d.total), moi: place(d.moi), haut: (Array.isArray(d.haut) ? d.haut : []).slice(0, 20).map((q) => ({ pseudo: nom(q && q.pseudo), points: nombre(q && q.points), nombre: nombre(q && q.nombre) || 1 })) })),
  };
})();
