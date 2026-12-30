// Tout le son est synthétisé : aucun fichier audio.
(function () {
  'use strict';
  let ctx = null, sortie, sec, reverb, bruitB, brunB, ressacB, clapotB, volume = 0.8, doux = false;
  const boucles = {};

  function demarrer() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ctx = new A();
    if (ctx.state === 'suspended') ctx.resume();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6;
    sortie = ctx.createGain(); sortie.gain.value = volume;
    comp.connect(sortie); sortie.connect(ctx.destination);
    sec = ctx.createGain(); sec.connect(comp);
    // réverbération de cale métallique
    const n = ctx.sampleRate * 3.2, ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp += ((Math.random() * 2 - 1) - lp) * (0.5 - k * 0.42); d[i] = lp * Math.pow(1 - k, 2.6); } }
    reverb = ctx.createConvolver(); reverb.buffer = ir;
    const rg = ctx.createGain(); rg.gain.value = 0.55; reverb.connect(rg); rg.connect(comp);
    bruitB = tampon((d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    ressacB = ressac(); clapotB = clapotis();
    brunB = tampon((d) => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
  }
  // Ressac : chaque vague enfle, se brise, puis se retire en crépitant sur les galets.
  function ressac() {
    const sr = ctx.sampleRate, D = 23, n = sr * D, b = ctx.createBuffer(2, n, sr), vagues = [];
    for (let t = 0; t < D; ) { vagues.push({ t, f: 0.45 + Math.random() * 0.55, m: 1.5 + Math.random() * 1.2, r: 2.6 + Math.random() * 1.8, p: Math.random() }); t += 3.4 + Math.random() * 2.4; }
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let l1 = 0, l2 = 0, brun = 0, h = 0, env = 0, coupe = 0.05, galets = 0;
      for (let i = 0; i < n; i++) {
        if (i % 64 === 0) { // enveloppe et couleur du bruit, en boucle sur la durée
          const t = i / sr; env = 0.05; coupe = 0.035; galets = 0;
          for (const v of vagues) { const x = (((t - v.t) % D) + D) % D, q = c ? 0.55 + v.p * 0.45 : 1 - v.p * 0.45; if (x < v.m) { const k = x / v.m; env += v.f * q * k * k * k * 0.8; coupe += k * k * 0.16 * v.f; } else { const k = (x - v.m) / v.r; if (k < 2.4) { const e = Math.exp(-k * 2.3); env += v.f * q * e * 0.8; coupe += (0.16 + 0.34 * Math.exp(-k * 7)) * e * v.f; galets += v.f * q * Math.exp(-k * 1.5) * Math.min(1, k * 4); } } }
        }
        const w = Math.random() * 2 - 1; l1 += (w - l1) * coupe; l2 += (l1 - l2) * Math.min(0.9, coupe * 1.7); brun = (brun + 0.02 * w) / 1.02; h += (w - h) * 0.45;
        const g = galets > 0.02 && Math.random() < 0.006 * galets ? (Math.random() * 2 - 1) * 0.5 : 0;
        d[i] = (l2 * 1.9 + brun * 1.3) * env * 1.5 + (w - h) * galets * 0.045 + g * galets * 0.5;
      }
    }
    return b;
  }
  // Clapotis : le bruit de l'eau, ce sont des bulles qui sonnent (fréquence selon leur taille).
  function clapotis() {
    const sr = ctx.sampleRate, D = 11, n = sr * D, b = ctx.createBuffer(2, n, sr), L = b.getChannelData(0), R = b.getChannelData(1);
    for (let k = 0; k < 330; k++) {
      const gerbe = Math.floor(Math.random() * 15) / 15 * D, t0 = (gerbe + Math.pow(Math.random(), 2) * 0.9) % D, f = 260 * Math.pow(9, Math.random()), am = 9 + f * 0.022, mo = 0.4 + Math.random() * 2.2, v = Math.pow(Math.random(), 1.6) * 0.2, pan = Math.random(), long = Math.min(sr * 0.4, (6 / am) * sr) | 0; let ph = 0;
      for (let i = 0; i < long; i++) { const t = i / sr; ph += (f * (1 + mo * t * 6) * 6.2832) / sr; const x = Math.sin(ph) * Math.exp(-am * t) * v * Math.min(1, i / 40), j = ((t0 * sr) | 0) + i; L[j % n] += x * (1 - pan * 0.7); R[j % n] += x * (0.3 + pan * 0.7); }
    }
    let a = 0, c = 0; for (let i = 0; i < n; i++) { const t = i / n * 6.2832, e = 0.35 + 0.3 * Math.sin(t * 5) + 0.25 * Math.sin(t * 8 + 1); a += (Math.random() * 2 - 1 - a) * 0.022; c += (Math.random() * 2 - 1 - c) * 0.022; L[i] += a * e * 0.6; R[i] += c * e * 0.6; }
    return b;
  }
  // Grincement : frottement par à-coups (adhérence, glissement) dans une tôle qui résonne.
  function grince(o) {
    const sr = ctx.sampleRate, D = o.d, n = (sr * D) | 0, b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); let pr = 0, v = o.v0;
    for (let i = 0; i < n; i++) {
      const k = i / n; if (i % 400 === 0) v = Math.max(9, o.v0 + (o.v1 - o.v0) * k + Math.sin(k * 11 + o.v0) * o.v0 * 0.28 + (Math.random() - 0.5) * o.v0 * 0.35);
      if (--pr <= 0) { pr = (sr / v) * (0.8 + Math.random() * 0.4); const a = 0.5 + Math.random() * 0.5; for (let j = 0; j < 90 && i + j < n; j++) d[i + j] += a * (1 - j / 90) * (j < 4 ? 1 : -0.18); }
      d[i] *= Math.sin(Math.PI * Math.min(1, k * 1.02)) ** 0.6;
    }
    const s = ctx.createBufferSource(), g = chaine(o.pan, o.echo); s.buffer = b; g.gain.value = o.vol;
    for (const [f, q, a] of o.res) { const x = ctx.createBiquadFilter(), y = ctx.createGain(); x.type = 'bandpass'; x.Q.value = q; x.frequency.setValueAtTime(f, ctx.currentTime); x.frequency.linearRampToValueAtTime(f * o.gl, ctx.currentTime + D); y.gain.value = a * Math.sqrt(q); s.connect(x); x.connect(y); y.connect(g); }
    s.start();
  }

  function tampon(f) { const b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); f(b.getChannelData(0)); return b; }

  const chaine = (pan, echo) => {
    const g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (p.pan) p.pan.value = pan || 0;
    g.connect(p); p.connect(sec);
    if (echo) { const e = ctx.createGain(); e.gain.value = echo; p.connect(e); e.connect(reverb); }
    return g;
  };
  const env = (g, t, a, v, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function note(type, f0, f1, dur, v, o) {
    if (!ctx) return; o = o || {};
    const t = ctx.currentTime + (o.dans || 0), s = ctx.createOscillator(), g = ctx.createGain();
    s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    env(g, t, o.att || 0.005, v, dur);
    let n = g; if (o.filtre) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.filtre; g.connect(f); n = f; }
    s.connect(g); n.connect(chaine(o.pan, o.echo)); s.start(t); s.stop(t + dur + 0.2);
    return s;
  }
  function souffle(type, f0, f1, q, dur, v, o) {
    if (!ctx) return; o = o || {};
    const t = ctx.currentTime + (o.dans || 0), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = o.brun ? brunB : bruitB; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    env(g, t, o.att || 0.004, v, dur); s.connect(f); f.connect(g); g.connect(chaine(o.pan, o.echo));
    s.start(t, Math.random() * 2); s.stop(t + dur + 0.2);
  }
  const metal = (f, dur, v, o) => [1, 1.483, 2.117, 2.89, 3.77, 5.13].forEach((k, i) => note('sine', f * k, f * k * 0.996, dur / (1 + i * 0.35), v / (1 + i * 0.7), o));

  // Boucles continues dont on règle le niveau en jeu.
  function boucle(nom, faire) { if (!ctx) return null; if (!boucles[nom]) { const g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; g.gain.value = 0; if (p) { g.connect(p); p.connect(sec); g.pan = p.pan; } else g.connect(sec); faire(g); boucles[nom] = g; } return boucles[nom]; }
  const osc = (type, f, v, vers) => { const s = ctx.createOscillator(), g = ctx.createGain(); s.type = type; s.frequency.value = f; g.gain.value = v; s.connect(g); g.connect(vers); s.start(); return s; };
  const lit = (b, type, f, q, v, vers) => { const s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = v; s.connect(k); k.connect(g); g.connect(vers); s.start(); return k; };
  const lfo = (f, v, cible) => { const s = ctx.createOscillator(), g = ctx.createGain(); s.frequency.value = f; g.gain.value = v; s.connect(g); g.connect(cible); s.start(); };
  const usines = {
    // dehors, derrière la coque : grondement, ressac étouffé par la tôle
    mer: (g) => { const f = lit(ressacB, 'lowpass', 950, 0.5, 0.95, g); lfo(0.05, 260, f.frequency); lit(brunB, 'lowpass', 120, 0.8, 0.8, g); osc('sine', 41, 0.1, g); const o = osc('sine', 61.7, 0.045, g); lfo(0.05, 1.4, o.frequency); },
    // sur la jetée : le même ressac, à l'air libre
    large: (g) => { lit(ressacB, 'highshelf', 3000, 0.7, 1.25, g); const v = lit(bruitB, 'bandpass', 420, 1.1, 0.16, g); lfo(0.11, 190, v.frequency); lfo(0.037, 90, v.frequency); },
    clapot: (g) => { lit(clapotB, 'lowpass', 4200, 0.5, 1.1, g); },
    // caméras noyées : bulles et basses d'un micro sous l'eau
    sousmarin: (g) => { const f = lit(clapotB, 'lowpass', 620, 1.5, 1.7, g); lfo(0.13, 220, f.frequency); lit(brunB, 'lowpass', 190, 1, 1.2, g); const o = osc('sine', 88, 0.05, g); lfo(0.09, 5, o.frequency); },
    // le vent qui siffle dans les conduits
    vent: (g) => { const a = ctx.createGain(); a.gain.value = 0.6; a.connect(g); for (const [f, q, v, l] of [[310, 16, 0.9, 0.061], [467, 22, 0.55, 0.083], [702, 26, 0.28, 0.047]]) { const k = lit(bruitB, 'bandpass', f, q, v, a); lfo(l, f * 0.13, k.frequency); } lfo(0.073, 0.45, a.gain); },
    fuite: (g) => { lit(bruitB, 'highpass', 2300, 0.6, 0.55, g); const k = lit(bruitB, 'bandpass', 760, 1.2, 0.5, g); lfo(11, 160, k.frequency); osc('sawtooth', 2050, 0.012, g); },
    lampe: (g) => { osc('sawtooth', 100, 0.05, g); osc('square', 200, 0.014, g); lit(bruitB, 'bandpass', 3200, 8, 0.03, g); },
    neige: (g) => { lit(bruitB, 'highpass', 1800, 0.4, 0.12, g); osc('square', 60, 0.02, g); osc('sine', 9100, 0.006, g); },
    pompe: (g) => { lit(clapotB, 'bandpass', 520, 0.8, 1.6, g); const a = ctx.createGain(); a.gain.value = 0.5; a.connect(g); lit(brunB, 'bandpass', 190, 1.4, 1.5, a); osc('sawtooth', 47, 0.12, a); lfo(4.6, 0.42, a.gain); },
    // le groupe électrogène : un gros diesel deux-temps au ralenti, et l'alternateur qui ronfle
    groupe: (g) => { const f = ctx.createBiquadFilter(), a = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 760; f.connect(g); a.gain.value = 0.55; a.connect(f); osc('sawtooth', 27, 0.5, a); osc('square', 54.3, 0.16, a); lit(brunB, 'bandpass', 150, 1.2, 1.9, a); lit(bruitB, 'bandpass', 1300, 1.6, 0.12, a); lfo(13.5, 0.4, a.gain); lfo(6.75, 0.14, a.gain); osc('sawtooth', 100, 0.05, f); osc('sine', 300, 0.03, g); },
    // des ventouses qui se collent et se décollent, tout près
    ventouses: (g) => { const a = ctx.createGain(), b = ctx.createGain(); a.gain.value = 0.25; b.gain.value = 0.2; a.connect(g); b.connect(g); lit(clapotB, 'bandpass', 1150, 4, 2.6, a); lit(clapotB, 'bandpass', 420, 3, 2.4, b); lfo(1.7, 0.3, a.gain); lfo(0.61, 0.25, b.gain); lit(brunB, 'lowpass', 160, 1, 0.5, g); },
    projo: (g) => { osc('sawtooth', 120, 0.05, g); osc('sawtooth', 121.3, 0.05, g); lit(bruitB, 'bandpass', 5200, 3, 0.05, g); },
    gratte: (g) => { const a = ctx.createGain(); a.gain.value = 0.2; a.connect(g); lit(bruitB, 'bandpass', 2500, 5, 1.2, a); lfo(9.3, 0.5, a.gain); lfo(2.1, 0.4, a.gain); },
    chant: (g) => { // le chant de Lison : voyelles filtrées qui glissent
      const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), m = ctx.createGain(); f1.type = f2.type = 'bandpass'; f1.frequency.value = 520; f2.frequency.value = 1150; f1.Q.value = 7; f2.Q.value = 9; m.connect(f1); m.connect(f2); f1.connect(g); f2.connect(g);
      const s = osc('sawtooth', 220, 0.6, m), t = ctx.currentTime, p = [220, 233.1, 196, 207.7, 174.6, 220, 261.6, 233.1]; for (let i = 0; i < 480; i++) s.frequency.setTargetAtTime(p[(i * 5 + (i >> 3)) % 8], t + i * 1.35, 0.22); lfo(5.2, 5, s.frequency); lfo(0.4, 170, f1.frequency); },
    gelee: (g) => { [392, 466.2, 554.4, 659.3].forEach((f, i) => { const o = osc('sine', f, 0.1, g); lfo(0.13 + i * 0.07, 6, o.frequency); }); lit(bruitB, 'bandpass', 1400, 14, 0.4, g); },
    coeur: (g) => { const a = ctx.createGain(); a.gain.value = 0; a.connect(g); osc('sine', 48, 1.2, a); const t = ctx.currentTime; for (let i = 0; i < 700; i++) for (const d of [0, 0.24]) { a.gain.setValueAtTime(0, t + i * 0.92 + d); a.gain.linearRampToValueAtTime(0.9, t + i * 0.92 + d + 0.02); a.gain.exponentialRampToValueAtTime(0.001, t + i * 0.92 + d + 0.2); } },
    menu: (g) => { // nappe d'orgue lente, composée pour le jeu
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; f.connect(g); const e = ctx.createGain(); e.gain.value = 0.9; f.connect(e); e.connect(reverb);
      const ac = [[73.4, 110, 174.6, 261.6], [69.3, 103.8, 164.8, 246.9], [58.3, 116.5, 146.8, 220], [65.4, 98, 155.6, 233.1]], v = ac[0].map((x) => osc('triangle', x, 0.13, f)), t = ctx.currentTime;
      for (let i = 0; i < 160; i++) ac[i % 4].forEach((x, j) => v[j].frequency.setTargetAtTime(x, t + i * 6.5, 0.7));
      const s = osc('sine', 587, 0, f), q = [587.3, 523.3, 440, 466.2, 0, 440, 349.2, 392, 0, 0]; const h = ctx.createGain(); h.gain.value = 0; s.disconnect(); s.connect(h); h.connect(g); h.connect(reverb);
      for (let i = 0; i < 620; i++) { const n = q[(i * 3 + (i >> 2)) % 10]; if (!n) continue; s.frequency.setValueAtTime(n, t + i * 1.625); h.gain.setValueAtTime(0.0001, t + i * 1.625); h.gain.linearRampToValueAtTime(0.05, t + i * 1.625 + 0.02); h.gain.exponentialRampToValueAtTime(0.0002, t + i * 1.625 + 1.5); } },
  };
  function niveau(nom, v, vite, pan) { const g = boucle(nom, usines[nom]); if (g) { g.gain.setTargetAtTime(v, ctx.currentTime, vite || 0.15); if (g.pan && pan !== undefined) g.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime, 0.08); } }

  const sons = {
    clic: () => { note('square', 1500, 500, 0.03, 0.05); souffle('highpass', 3000, 2000, 1, 0.03, 0.08); },
    levier: () => { note('square', 240, 90, 0.07, 0.12); souffle('bandpass', 1200, 500, 2, 0.09, 0.3); },
    ecran: () => { note('sawtooth', 90, 2400, 0.09, 0.04); souffle('highpass', 1600, 3000, 0.6, 0.16, 0.16); },
    canal: () => { souffle('bandpass', 2600, 1300, 0.8, 0.11, 0.2); note('square', 700, 660, 0.03, 0.03); },
    refus: () => { note('square', 150, 130, 0.16, 0.08, { filtre: 700 }); },
    porte: (k, pan) => { k = k || 1; souffle('lowpass', 420, 160, 1, 0.55, 0.9 * k, { pan, echo: 0.5 }); metal(96, 1.7, 0.3 * k, { pan, echo: 0.6, dans: 0.42 }); note('sine', 60, 34, 0.35, 0.7 * k, { pan, dans: 0.42 }); },
    pas: (k, pan) => { note('sine', 72, 32, 0.24, 0.75 * k, { pan, echo: 0.7 }); souffle('lowpass', 700, 180, 1, 0.16, 0.5 * k, { pan, echo: 0.7 }); metal(310, 0.35, 0.05 * k, { pan, echo: 0.8, dans: 0.04 }); },
    marche: (k, pan) => { for (let i = 0; i < 3; i++) setTimeout(() => ctx && sons.pas(k * (0.75 + i * 0.12), pan), i * 780); },
    // souffle rauque dans un casque : inspirer, expirer, bulles
    haleine: (k, pan) => { const o = { pan, echo: 0.5 }; souffle('bandpass', 520, 1150, 2.2, 0.75, 0.55 * k, Object.assign({ att: 0.28 }, o)); souffle('bandpass', 760, 260, 1.6, 1.0, 0.7 * k, Object.assign({ att: 0.12, dans: 1.0 }, o)); note('sine', 92, 58, 0.9, 0.16 * k, Object.assign({ dans: 1.0, att: 0.2 }, o)); for (let i = 0; i < 6; i++) { const f = 240 + Math.random() * 420; note('sine', f, f * 1.6, 0.06, 0.06 * k, Object.assign({ dans: 1.1 + Math.random() * 0.8 }, o)); } },
    // quelqu'un descend de son socle : verre, chaîne, semelle
    reveil: (k) => { const o = { pan: -0.5, echo: 1.5 }; for (let i = 0; i < 5; i++) metal(1300 + Math.random() * 900, 0.3, 0.03 * k, Object.assign({ dans: i * 0.09 }, o)); note('sine', 64, 30, 0.4, 0.3 * k, Object.assign({ dans: 0.7 }, o)); metal(240, 0.8, 0.05 * k, Object.assign({ dans: 0.7 }, o)); },
    coup: (k, pan) => { const o = { pan, echo: 0.6 }; metal(112 + Math.random() * 12, 1.2, 0.36 * (k || 1), o); note('sine', 82, 36, 0.24, 0.8 * (k || 1), o); souffle('lowpass', 900, 200, 1, 0.12, 0.4, o); },
    cliquetis: (pan) => { for (let i = 0; i < 9; i++) souffle('bandpass', 2800 + Math.random() * 1500, 1800, 9, 0.03, 0.5, { pan, echo: 0.5, dans: i * 0.07 + Math.random() * 0.03 }); },
    vapeur: (k, pan) => { souffle('highpass', 1200, 3400, 0.5, 0.35, 0.5, { pan, echo: 0.3 }); metal(420, 0.4, 0.05, { pan }); },
    crabe: (k, pan) => { for (let i = 0; i < 5; i++) note('sawtooth', 1500 - i * 130, 700, 0.11, 0.07, { pan, echo: 0.6, dans: 0.3 + i * 0.1 }); sons.cliquetis(pan); },
    goutte: () => { const f = 700 + Math.random() * 900; note('sine', f, f * 1.8, 0.07, 0.09, { pan: Math.random() * 2 - 1, echo: 1.4 }); },
    // semelle de plomb dans l'eau
    plouf: (k, pan) => { souffle('bandpass', 1500, 420, 0.8, 0.2, 0.3 * k, { pan, echo: 0.4 }); for (let i = 0; i < 4; i++) { const f = 320 + Math.random() * 700; note('sine', f, f * 1.7, 0.06, 0.07 * k, { pan, echo: 0.5, dans: 0.05 + Math.random() * 0.22 }); } },
    patte: (k, pan) => { souffle('bandpass', 3200 + Math.random() * 900, 2100, 8, 0.03, 0.4 * k, { pan, echo: 0.5 }); note('triangle', 1900 + Math.random() * 500, 900, 0.03, 0.05 * k, { pan, echo: 0.5 }); },
    // --- ambiance ---
    grincement: (k, pan) => grince({ d: 1.6 + Math.random() * 2.4, v0: 26 + Math.random() * 50, v1: 14 + Math.random() * 90, gl: 0.86 + Math.random() * 0.3, vol: 0.5 * k, pan, echo: 1.1, res: [[340 + Math.random() * 160, 18, 0.5], [880 + Math.random() * 260, 24, 0.5], [1500 + Math.random() * 500, 26, 0.3], [2700, 20, 0.12]] }),
    // ébloui : le métal qui se cabre, un râle qui remonte, et l'air qui s'échappe du casque
    ebloui: (k, pan) => { const o = { pan, echo: 0.7 }; grince({ d: 0.75, v0: 260, v1: 95, gl: 0.8, vol: 0.4 * k, pan, echo: 1, res: [[620, 16, 0.6], [1480, 22, 0.4], [2700, 20, 0.2]] }); souffle('bandpass', 900, 300, 1.8, 0.8, 0.8 * k, Object.assign({ att: 0.03 }, o)); note('sawtooth', 128, 52, 0.7, 0.13 * k, Object.assign({ att: 0.02 }, o)); for (let i = 0; i < 9; i++) { const f = 300 + Math.random() * 600; note('sine', f, f * 1.7, 0.07, 0.07 * k, Object.assign({ dans: 0.15 + i * 0.07 + Math.random() * 0.05 }, o)); } },
    charniere: (k, pan) => grince({ d: 0.9 + Math.random() * 0.9, v0: 90 + Math.random() * 60, v1: 210 + Math.random() * 120, gl: 1.25, vol: 0.32 * k, pan, echo: 1.2, res: [[1250, 22, 0.5], [2150, 30, 0.5], [3300, 24, 0.25]] }),
    bois: (k, pan) => grince({ d: 0.5 + Math.random() * 0.6, v0: 34, v1: 20, gl: 0.92, vol: 0.5 * k, pan, echo: 0.7, res: [[210, 9, 0.6], [470, 11, 0.5], [960, 9, 0.2]] }),
    chaine: (k, pan) => { for (let i = 0; i < 9; i++) metal(1500 + Math.random() * 1700, 0.16, 0.035 * k, { pan, echo: 0.9, dans: i * 0.11 + Math.random() * 0.09 }); },
    tuyau: (k, pan) => { const f = 150 + Math.random() * 90, m = 3 + ((Math.random() * 4) | 0); for (let i = 0; i < m; i++) { const o = { pan, echo: 1.1, dans: i * (0.2 + 0.06 * i) }; metal(f, 0.5, (0.17 * k) / (1 + i * 0.3), o); note('sine', f * 0.7, f * 0.4, 0.14, 0.24 * k, o); } },
    claque: (k, pan) => { metal(74, 2.2, 0.17 * k, { pan, echo: 1.6 }); note('sine', 52, 30, 0.5, 0.42 * k, { pan, echo: 1.2 }); sons.charniere(k * 0.6, pan); },
    baleine: (k, pan) => { const f = 130 + Math.random() * 70; let t = 0; for (let i = 0; i < 3; i++) { const a = f * (1 + Math.random() * 0.8), b = a * (0.62 + Math.random() * 1.1), d = 1.4 + Math.random() * 1.4, o = { pan, echo: 2.2, dans: t, att: 0.5 }; note('sine', a, b, d, 0.12 * k, o); note('triangle', a * 2, b * 2, d, 0.022 * k, o); t += d + 0.5; } },
    murmure: (k, pan) => { let t = 0; for (let i = 0; i < 7; i++) { const F = [[730, 1090], [270, 2290], [570, 840], [440, 1020], [300, 870]][(Math.random() * 5) | 0], d = 0.12 + Math.random() * 0.2; souffle('bandpass', F[0], F[0] * 0.9, 9, d, 0.3 * k, { pan, echo: 1, dans: t, att: 0.05 }); souffle('bandpass', F[1], F[1] * 1.06, 12, d, 0.22 * k, { pan, echo: 1, dans: t, att: 0.05 }); if (Math.random() < 0.6) souffle('highpass', 5200, 6400, 0.7, 0.07, 0.035 * k, { pan, echo: 0.8, dans: t + d }); t += d + 0.05 + Math.random() * 0.14; } },
    manege: (k, pan) => { // ritournelle désaccordée du manège, écrite pour le jeu
      const m = [0, 7, 3, 10, 7, 2, 5, -2, 0, 3, 8, 7]; m.forEach((q, i) => { const f = 523 * Math.pow(2, q / 12) * (1 - i * 0.0045), o = { pan, echo: 1.8, dans: i * (0.27 + i * 0.012) }; note('sine', f, f * 0.995, 0.7, 0.05 * k, o); note('sine', f * 3.01, f * 3, 0.25, 0.014 * k, o); }); },
    vitre: (k, pan) => { for (let i = 0; i < 3; i++) note('sine', 2600 + Math.random() * 1900, 2100, 0.05, 0.06 * k, { pan, echo: 0.9, dans: i * 0.06 + Math.random() * 0.05 }); note('sine', 190, 120, 0.3, 0.08 * k, { pan, echo: 0.9 }); },
    galop: (k, pan) => { for (let i = 0; i < 13; i++) sons_diff(() => sons.patte(k * (0.5 + 0.5 * Math.sin((i / 13) * Math.PI)), pan + (i / 13 - 0.5) * 0.9), i * 62); },
    coque: () => { const f = 60 + Math.random() * 50; note('sawtooth', f, f * (0.7 + Math.random() * 0.8), 2.6, 0.13, { filtre: 420, pan: Math.random() * 1.6 - 0.8, echo: 1.3, att: 0.7 }); note('sine', f * 4.1, f * 3.4, 2.2, 0.035, { echo: 1.3, att: 0.6 }); },
    corne: (v) => { for (const f of [87.3, 110, 130.8]) note('sawtooth', f, f * 0.97, 3.4, (v || 0.5) * 0.24, { filtre: 420, echo: 1.2, att: 0.3 }); },
    fissure: () => { souffle('highpass', 3800, 1500, 1, 0.22, 1, { echo: 0.6 }); for (let i = 0; i < 10; i++) note('sine', 2200 + Math.random() * 4200, 1800, 0.09, 0.11, { dans: Math.random() * 0.4, echo: 0.6 }); note('sine', 70, 34, 0.5, 0.7); },
    panne: () => { note('sawtooth', 210, 18, 2.2, 0.28, { filtre: 900, echo: 0.4 }); metal(70, 2.4, 0.2, { echo: 0.6 }); },
    cloche: () => { for (let i = 0; i < 5; i++) metal(i % 2 ? 392 : 440, 3.2, 0.2, { dans: i * 1.15, echo: 0.9 }); souffle('lowpass', 500, 200, 0.7, 5, 0.6, { att: 1.8, brun: true }); },
    mouettes: () => { for (let i = 0; i < 7; i++) note('sawtooth', 1250 + Math.random() * 300, 750, 0.3, 0.03, { pan: Math.random() * 1.6 - 0.8, echo: 1, dans: 1 + i * 0.7 + Math.random() * 0.3, att: 0.06 }); },
    radio: (n) => { // voix brouillée du talkie
      const t = Math.min(26, n); for (let i = 0; i < t; i++) { const f = 165 + Math.random() * 85; note('sawtooth', f, f * (0.85 + Math.random() * 0.3), 0.075 + Math.random() * 0.06, 0.05, { filtre: 700 + Math.random() * 1700, pan: 0.35, dans: i * 0.115 + (i % 6 === 5 ? 0.05 : 0) }); } souffle('bandpass', 1900, 1900, 1.2, 0.09, 0.2, { pan: 0.35 }); souffle('bandpass', 1900, 1500, 1.2, 0.12, 0.25, { pan: 0.35, dans: t * 0.115 + 0.1 }); },
    // --- La Vive ---
    // l'eau de son tube descend d'un cran : gargouillis de siphon et cliquet
    siphon: (k, pan) => { for (let i = 0; i < 9; i++) { const f = 190 + Math.random() * 260; note('sine', f, f * 0.55, 0.16, 0.2 * k, { pan, echo: 1.3, dans: i * 0.12 + Math.random() * 0.05 }); } metal(520, 0.4, 0.05 * k, { pan, echo: 1.4, dans: 1.2 }); },
    // le tube s'ouvre et se vide d'un coup, puis son cri
    ouverture: (k, pan) => { metal(150, 1.6, 0.34 * k, { pan, echo: 1.5 }); souffle('lowpass', 1800, 300, 0.7, 1.5, 0.75 * k, { pan, echo: 1, att: 0.05 }); note('sine', 80, 30, 0.6, 0.6 * k, { pan }); sons.cri(k, pan, 0.75); },
    // un cri de deux voix qui frottent, l'une monte, l'autre casse
    cri: (k, pan, dans) => { const d = dans || 0, o = { pan, echo: 1.4, dans: d, att: 0.05 }; for (const [a, b, v] of [[610, 1480, 0.12], [655, 1390, 0.1], [1240, 2100, 0.05]]) note('sawtooth', a, b, 0.75, v * k, Object.assign({ filtre: 3600 }, o)); note('sawtooth', 1500, 420, 0.6, 0.1 * k, { pan, echo: 1.4, dans: d + 0.62, filtre: 2600 }); souffle('bandpass', 1900, 3300, 2.5, 1.1, 0.4 * k, o); },
    // pieds nus et mouillés qui courent sur la tôle
    course: (k, pan) => { souffle('bandpass', 1900 + Math.random() * 500, 600, 1.1, 0.09, 0.75 * k, { pan, echo: 0.6 }); note('sine', 118, 46, 0.11, 0.7 * k, { pan, echo: 0.5 }); metal(205 + Math.random() * 30, 0.2, 0.06 * k, { pan, echo: 0.8 }); },
    // elle s'écrase contre l'écoutille
    choc: (k, pan) => { metal(74, 2.6, 0.5 * k, { pan, echo: 1 }); metal(131, 1.8, 0.3 * k, { pan, echo: 0.9 }); note('sine', 66, 22, 0.7, 1 * k, { pan }); souffle('highpass', 1400, 2600, 0.6, 1.3, 0.35 * k, { pan, dans: 0.12 }); sons.cri(0.55 * k, pan, 0.25); },
    // --- générateur ---
    // il tousse, ratatouille, s'arrête ; puis les relais retombent un à un
    calage: (k, pan) => { const o = { pan, echo: 0.8 }; for (let i = 0; i < 7; i++) { const d = i * (0.1 + i * 0.022); note('sine', 78 - i * 5, 34, 0.13, 0.5 * k * (1 - i * 0.09), Object.assign({ dans: d }, o)); souffle('bandpass', 700 - i * 60, 220, 1.2, 0.1, 0.5 * k, Object.assign({ dans: d }, o)); } note('sawtooth', 100, 24, 1.6, 0.16 * k, Object.assign({ dans: 0.5, filtre: 700 }, o)); for (let i = 0; i < 4; i++) { note('square', 260, 90, 0.05, 0.08, { dans: 1.25 + i * 0.17, pan: pan * 0.5, echo: 0.6 }); metal(190 + i * 23, 0.5, 0.04, { dans: 1.26 + i * 0.17, pan: pan * 0.5, echo: 0.9 }); } },
    // un coup de manivelle : le cliquet, la compression, un raté ; plus il est lancé, plus il monte
    toux: ([v, p], pan) => { const o = { pan, echo: 0.5 }; metal(230 + 90 * p + Math.random() * 16, 0.16, 0.17 * v, o); note('sine', 62 + 58 * p, 34 + 20 * p, 0.15, 1.1 * v, o); souffle('bandpass', 340 + 760 * p, 240, 1.1, 0.12, (0.75 + 0.6 * p) * v, o); if (p > 0.45) note('sawtooth', 30 + 34 * p, 27 + 30 * p, 0.2, 0.26 * v * p, { pan, filtre: 800 }); },
    // une frappe sur la touche, et l'ordinateur qui répond un peu plus haut à chaque fois
    tape: ([v, p], pan) => { souffle('highpass', 2600, 1700, 1, 0.024, 0.8 * v, { pan }); note('square', 360, 200, 0.028, 0.14 * v, { pan }); const f = 330 * Math.pow(2, Math.round(p * 14) / 12); note('square', f, f, 0.07, 0.1 * v, { pan, filtre: 3000, dans: 0.012 }); },
    // manivelle, quelques ratés, il prend et monte en régime
    demarrage: (k, pan) => { const o = { pan, echo: 0.6 }; for (let i = 0; i < 9; i++) { const d = i < 3 ? i * 0.24 : 0.6 + (i - 3) * (0.13 - i * 0.008); note('sine', 60 + i * 4, 34, 0.14, 0.55 * k, Object.assign({ dans: d }, o)); souffle('bandpass', 420 + i * 60, 260, 1.1, 0.11, 0.6 * k, Object.assign({ dans: d }, o)); } note('sawtooth', 28, 100, 1.1, 0.2 * k, Object.assign({ dans: 0.7, att: 0.3, filtre: 900 }, o)); note('square', 90, 240, 0.05, 0.1, { dans: 1.2, pan }); },
    // --- orgue de marée ---
    // un tuyau : q = [demi-tons au-dessus de ré, souffle 0..1, volume, premier temps]
    orgue: (q, pan) => {
      if (!ctx) return; const [n, j, v, un, dans] = q, f = 293.66 * Math.pow(2, n / 12) * (1 - (1 - j) * (0.05 + Math.random() * 0.02)), d = 0.42 + (1 - j) * 0.9, o = { pan, echo: 1.6, att: 0.035 + (1 - j) * 0.09, filtre: 1500, dans }, w = 2.3 * v * (0.45 + 0.55 * j);
      note('sine', f, f * (0.996 - (1 - j) * 0.03), d, 0.3 * w, o); note('sine', f * 3, f * 2.98, d * 0.6, 0.05 * w, o); note('triangle', f * 2, f * 1.995, d * 0.7, 0.045 * w, o); souffle('bandpass', f * 2.2, f * 2, 5, d * 0.8, (0.05 + 0.12 * (1 - j)) * v, { pan, echo: 1, att: 0.03, dans });
      if (un) { const b = f / 4 < 60 ? f / 2 : f / 4; note('sine', b, b * 0.995, d * 1.5, 0.26 * w, { pan, echo: 1.3, att: 0.08, dans }); }
    },
    // --- étoiles de mer : des dizaines de ventouses qui se posent, qui cèdent, qui lâchent
    colle: (k, pan) => { for (let i = 0; i < 9; i++) { const f = 260 + Math.random() * 300; note('sine', f, f * 0.6, 0.05, 0.09 * k, { pan, echo: 0.2, dans: i * 0.05 + Math.random() * 0.04 }); } souffle('bandpass', 900, 380, 1.4, 0.4, 0.3 * k, { pan, att: 0.05 }); },
    decolle: (k, pan) => { for (let i = 0; i < 6; i++) { const f = 420 + Math.random() * 520; note('sine', f, f * 2.3, 0.035, 0.2 * k, { pan, echo: 0.15, dans: i * 0.022 + Math.random() * 0.02 }); } souffle('bandpass', 1500, 2600, 1.6, 0.09, 0.5 * k, { pan }); note('sine', 150, 70, 0.1, 0.3 * k, { pan }); },
    lache: (k, pan) => { sons.decolle(k, pan); souffle('bandpass', 1300, 260, 1.1, 0.5, 0.6 * k, { pan, dans: 0.06, att: 0.03 }); for (let i = 0; i < 8; i++) { const f = 300 + Math.random() * 500; note('sine', f, f * 2, 0.04, 0.12 * k, { pan, echo: 0.3, dans: 0.05 + i * 0.03 }); } },
    // le soufflet à main : le cuir chasse l'air, puis se regonfle
    soufflet: (k, pan) => { const o = { pan, echo: 0.3 }; souffle('bandpass', 260, 880, 1.1, 0.26, 1.3 * k, Object.assign({ att: 0.07 }, o)); souffle('bandpass', 980, 400, 1.4, 0.2, 0.7 * k, Object.assign({ dans: 0.28, att: 0.05 }, o)); note('triangle', 150 + Math.random() * 40, 92, 0.12, 0.2 * k, o); metal(205 + Math.random() * 20, 0.2, 0.1 * k, Object.assign({ dans: 0.25 }, o)); },
    // le compresseur pousse l'air vers le bassin
    soufflerie: (k, pan) => { souffle('bandpass', 260, 900, 1.2, 0.8, 0.95 * k, { pan, echo: 0.4, att: 0.2 }); souffle('highpass', 1800, 3600, 0.6, 0.5, 0.12 * k, { pan, att: 0.1 }); for (let i = 0; i < 7; i++) { const f = 210 + Math.random() * 420; note('sine', f, f * 1.7, 0.08, 0.09 * k, { pan, echo: 0.8, dans: 0.15 + Math.random() * 0.6 }); } },
    // l'orgue se tait sur un soupir ; quelque chose de lourd se détache
    eveil: (k, pan) => { const o = { pan, echo: 1.8 }; note('sine', 220, 138, 1.5, 0.2 * k, o); note('sine', 330, 190, 1.4, 0.1 * k, o); note('sine', 58, 31, 2.2, 0.55 * k, Object.assign({ dans: 1.1, att: 0.5 }, o)); for (let i = 0; i < 12; i++) { const f = 300 + Math.random() * 500; note('sine', f, f * 2.1, 0.045, 0.13 * k, Object.assign({ dans: 1.0 + i * 0.09 + Math.random() * 0.05 }, o)); } souffle('lowpass', 380, 120, 1, 1.6, 0.5 * k, Object.assign({ dans: 1.2, att: 0.5, brun: true }, o)); },
    // --- hors de la cabine ---
    glisse: (k, pan) => { souffle('bandpass', 900, 420, 1.2, 0.42, 0.5 * k, { pan, echo: 0.6, att: 0.05 }); souffle('highpass', 3200, 1600, 0.6, 0.18, 0.22 * k, { pan, echo: 0.4 }); metal(118, 0.8, 0.14 * k, { pan, echo: 0.8, dans: 0.36 }); },
    gresille: (k, pan) => { for (let i = 0; i < 9; i++) souffle('highpass', 2600 + Math.random() * 2600, 2000, 1.4, 0.03 + Math.random() * 0.05, 0.5 * k, { pan, echo: 0.3, dans: Math.random() * 0.45 }); note('sawtooth', 100, 96, 0.3, 0.08 * k, { pan, filtre: 1800 }); },
    // vu : deux coups sourds et un râle qui monte
    repere: () => { const v = doux ? 0.5 : 1; note('sine', 70, 34, 0.5, 0.8 * v, { echo: 0.6 }); note('sawtooth', 98, 147, 1.1, 0.13 * v, { filtre: 900, echo: 0.9, att: 0.05 }); note('sawtooth', 104, 139, 1.1, 0.1 * v, { filtre: 1100, echo: 0.9, att: 0.05, dans: 0.06 }); souffle('bandpass', 420, 1500, 2, 0.8, 0.35 * v, { echo: 0.8, att: 0.12 }); },
    essouffle: (k) => { for (let i = 0; i < 3; i++) { souffle('bandpass', 900, 1500, 1.4, 0.32, 0.2 * k, { dans: i * 0.85, att: 0.12 }); souffle('bandpass', 1100, 500, 1.2, 0.38, 0.24 * k, { dans: i * 0.85 + 0.38, att: 0.05 }); } },
    papier: () => { for (let i = 0; i < 3; i++) souffle('highpass', 2400 + i * 600, 4200, 0.7, 0.09, 0.22, { dans: i * 0.07, att: 0.02 }); },
    // --- cabine ---
    volant: (k, pan) => grince({ d: 0.55, v0: 70, v1: 130, gl: 1.15, vol: 0.4 * k, pan, echo: 0.5, res: [[720, 14, 0.5], [1500, 18, 0.4], [2400, 16, 0.2]] }),
    bip: (n, pan) => { for (let i = 0; i < (n || 2); i++) note('square', 1180, 1170, 0.09, 0.05, { pan, echo: 0.3, dans: i * 0.16, filtre: 3200 }); },
    touche: (k, pan) => { souffle('highpass', 2600, 1800, 1, 0.025, 0.35, { pan }); note('square', 380, 210, 0.03, 0.06, { pan }); },
    retabli: (k, pan) => { [660, 880, 1320].forEach((f, i) => note('square', f, f, 0.08, 0.045, { pan, dans: 0.08 + i * 0.09, filtre: 3400 })); },
    cloche1: (k, pan) => { metal(523, 3.4, 0.26, { pan, echo: 0.8 }); metal(526, 3.4, 0.16, { pan, echo: 0.8, dans: 0.34 }); note('sine', 262, 261, 2.6, 0.1, { pan, echo: 0.8 }); },
    soi: (k) => { note('sine', 86, 48, 0.13, 0.2 * k, {}); souffle('lowpass', 620, 200, 1, 0.09, 0.22 * k, {}); }, // ses propres pas
    chute: (k, pan) => { note('sine', 90, 34, 0.35, 0.6 * k, { pan, echo: 0.4 }); souffle('lowpass', 900, 200, 1, 0.4, 0.4 * k, { pan, echo: 0.4 }); },
    releve: (k, pan) => { [220, 277, 330].forEach((f, i) => note('triangle', f, f, 0.5, 0.09, { pan, echo: 0.6, dans: i * 0.1, att: 0.03 })); },

    attaque: (qui) => {
      const v = doux ? 0.26 : 0.85, b = { anselme: 130, odile: 165, firmin: 145, vive: 390, lison: 260, coquette: 420, gelee: 330, octave: 118, mer: 70 }[qui] || 200;
      for (let i = 0; i < 6; i++) { const f = b * (1 + i * 0.52 + Math.random() * 0.12), s = note('sawtooth', f * 2.4, f * (0.55 + Math.random() * 0.4), 1.25, v * 0.17, { echo: 0.25, att: 0.008 }); if (s && ctx) { const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = 27 + i * 9; g.gain.value = f * 0.38; l.connect(g); g.connect(s.frequency); l.start(); l.stop(ctx.currentTime + 1.6); } }
      souffle(qui === 'mer' ? 'lowpass' : 'bandpass', qui === 'mer' ? 900 : 2400, qui === 'mer' ? 200 : 600, 0.8, qui === 'mer' ? 2.8 : 1.2, v); note('sine', 95, 28, 0.9, v);
    },
  };
  function sons_diff(f, ms) { setTimeout(() => ctx && ctx.state === 'running' && f(), ms); }
  // l'horloge du son : elle ne dépend pas de la cadence des images (null sans son)
  const heure = () => (ctx ? ctx.currentTime : null);
  function jouer(nom, a, b) { if (ctx && sons[nom]) sons[nom](a, b); }
  function silence() { if (ctx) for (const k in boucles) boucles[k].gain.setTargetAtTime(0, ctx.currentTime, 0.08); }

  window.Son = {
    demarrer, jouer, heure, niveau, silence,
    existe: (n) => !!sons[n],
    volume(v) { volume = v; if (sortie) sortie.gain.setTargetAtTime(v, ctx.currentTime, 0.05); },
    doux(v) { doux = v; },
    pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); },
    get etat() { return ctx ? ctx.state : 'absent'; },
  };
})();
