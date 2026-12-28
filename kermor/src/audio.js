// Tout le son est synthétisé : aucun fichier audio.
(function () {
  'use strict';
  let ctx = null, sortie, sec, reverb, bruitB, brunB, volume = 0.8, doux = false;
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
    brunB = tampon((d) => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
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
  function boucle(nom, faire) { if (!ctx) return null; if (!boucles[nom]) { const g = ctx.createGain(); g.gain.value = 0; g.connect(sec); faire(g); boucles[nom] = g; } return boucles[nom]; }
  const osc = (type, f, v, vers) => { const s = ctx.createOscillator(), g = ctx.createGain(); s.type = type; s.frequency.value = f; g.gain.value = v; s.connect(g); g.connect(vers); s.start(); return s; };
  const lit = (b, type, f, q, v, vers) => { const s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = v; s.connect(k); k.connect(g); g.connect(vers); s.start(); return k; };
  const lfo = (f, v, cible) => { const s = ctx.createOscillator(), g = ctx.createGain(); s.frequency.value = f; g.gain.value = v; s.connect(g); g.connect(cible); s.start(); };
  const usines = {
    mer: (g) => { const k = lit(brunB, 'lowpass', 260, 0.6, 0.9, g); lfo(0.07, 130, k.frequency); osc('sine', 41, 0.16, g); const o = osc('sine', 61.7, 0.07, g); lfo(0.05, 1.4, o.frequency); },
    lampe: (g) => { osc('sawtooth', 100, 0.05, g); osc('square', 200, 0.014, g); lit(bruitB, 'bandpass', 3200, 8, 0.03, g); },
    neige: (g) => { lit(bruitB, 'highpass', 1800, 0.4, 0.12, g); osc('square', 60, 0.02, g); osc('sine', 9100, 0.006, g); },
    pompe: (g) => { const a = ctx.createGain(); a.gain.value = 0.5; a.connect(g); lit(brunB, 'bandpass', 190, 1.4, 1.5, a); osc('sawtooth', 47, 0.12, a); lfo(4.6, 0.42, a.gain); },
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
  function niveau(nom, v, vite) { const g = boucle(nom, usines[nom]); if (g) g.gain.setTargetAtTime(v, ctx.currentTime, vite || 0.15); }

  const sons = {
    clic: () => { note('square', 1500, 500, 0.03, 0.05); souffle('highpass', 3000, 2000, 1, 0.03, 0.08); },
    levier: () => { note('square', 240, 90, 0.07, 0.12); souffle('bandpass', 1200, 500, 2, 0.09, 0.3); },
    ecran: () => { note('sawtooth', 90, 2400, 0.09, 0.04); souffle('highpass', 1600, 3000, 0.6, 0.16, 0.16); },
    canal: () => { souffle('bandpass', 2600, 1300, 0.8, 0.11, 0.2); note('square', 700, 660, 0.03, 0.03); },
    refus: () => { note('square', 150, 130, 0.16, 0.08, { filtre: 700 }); },
    porte: () => { souffle('lowpass', 420, 160, 1, 0.55, 0.9, { pan: -0.7, echo: 0.5 }); metal(96, 1.7, 0.3, { pan: -0.7, echo: 0.6, dans: 0.42 }); note('sine', 60, 34, 0.35, 0.7, { pan: -0.6, dans: 0.42 }); },
    pas: (k, pan) => { note('sine', 72, 32, 0.24, 0.75 * k, { pan, echo: 0.7 }); souffle('lowpass', 700, 180, 1, 0.16, 0.5 * k, { pan, echo: 0.7 }); metal(310, 0.35, 0.05 * k, { pan, echo: 0.8, dans: 0.04 }); },
    marche: (k, pan) => { for (let i = 0; i < 3; i++) setTimeout(() => ctx && sons.pas(k * (0.75 + i * 0.12), pan), i * 780); },
    coup: () => { for (let i = 0; i < 3; i++) { const o = { pan: -0.7, echo: 0.6, dans: i * 0.48 }; metal(118, 1.1, 0.34, o); note('sine', 80, 38, 0.2, 0.7, o); } },
    cliquetis: (pan) => { for (let i = 0; i < 9; i++) souffle('bandpass', 2800 + Math.random() * 1500, 1800, 9, 0.03, 0.5, { pan, echo: 0.5, dans: i * 0.07 + Math.random() * 0.03 }); },
    vapeur: () => { souffle('highpass', 1200, 3400, 0.5, 1.5, 0.6, { pan: 0.25, echo: 0.3, att: 0.03 }); souffle('bandpass', 700, 380, 1, 1.1, 0.5, { pan: 0.25 }); note('sawtooth', 1900, 2300, 0.9, 0.025, { pan: 0.25 }); },
    crabe: () => { for (let i = 0; i < 5; i++) note('sawtooth', 1500 - i * 130, 700, 0.11, 0.07, { pan: 0.25, echo: 0.6, dans: 0.3 + i * 0.1 }); sons.cliquetis(0.3); },
    goutte: () => { const f = 700 + Math.random() * 900; note('sine', f, f * 1.8, 0.07, 0.09, { pan: Math.random() * 2 - 1, echo: 1.4 }); },
    coque: () => { const f = 60 + Math.random() * 50; note('sawtooth', f, f * (0.7 + Math.random() * 0.8), 2.6, 0.13, { filtre: 420, pan: Math.random() * 1.6 - 0.8, echo: 1.3, att: 0.7 }); note('sine', f * 4.1, f * 3.4, 2.2, 0.035, { echo: 1.3, att: 0.6 }); },
    corne: (v) => { for (const f of [87.3, 110, 130.8]) note('sawtooth', f, f * 0.97, 3.4, (v || 0.5) * 0.24, { filtre: 420, echo: 1.2, att: 0.3 }); },
    fissure: () => { souffle('highpass', 3800, 1500, 1, 0.22, 1, { echo: 0.6 }); for (let i = 0; i < 10; i++) note('sine', 2200 + Math.random() * 4200, 1800, 0.09, 0.11, { dans: Math.random() * 0.4, echo: 0.6 }); note('sine', 70, 34, 0.5, 0.7); },
    panne: () => { note('sawtooth', 210, 18, 2.2, 0.28, { filtre: 900, echo: 0.4 }); metal(70, 2.4, 0.2, { echo: 0.6 }); },
    cloche: () => { for (let i = 0; i < 5; i++) metal(i % 2 ? 392 : 440, 3.2, 0.2, { dans: i * 1.15, echo: 0.9 }); souffle('lowpass', 500, 200, 0.7, 5, 0.6, { att: 1.8, brun: true }); },
    mouettes: () => { for (let i = 0; i < 7; i++) note('sawtooth', 1250 + Math.random() * 300, 750, 0.3, 0.03, { pan: Math.random() * 1.6 - 0.8, echo: 1, dans: 1 + i * 0.7 + Math.random() * 0.3, att: 0.06 }); },
    radio: (n) => { // voix brouillée du talkie
      const t = Math.min(26, n); for (let i = 0; i < t; i++) { const f = 165 + Math.random() * 85; note('sawtooth', f, f * (0.85 + Math.random() * 0.3), 0.075 + Math.random() * 0.06, 0.05, { filtre: 700 + Math.random() * 1700, pan: 0.35, dans: i * 0.115 + (i % 6 === 5 ? 0.05 : 0) }); } souffle('bandpass', 1900, 1900, 1.2, 0.09, 0.2, { pan: 0.35 }); souffle('bandpass', 1900, 1500, 1.2, 0.12, 0.25, { pan: 0.35, dans: t * 0.115 + 0.1 }); },
    attaque: (qui) => {
      const v = doux ? 0.26 : 0.85, b = { anselme: 130, lison: 260, coquette: 420, gelee: 330, mer: 70 }[qui] || 200;
      for (let i = 0; i < 6; i++) { const f = b * (1 + i * 0.52 + Math.random() * 0.12), s = note('sawtooth', f * 2.4, f * (0.55 + Math.random() * 0.4), 1.25, v * 0.17, { echo: 0.25, att: 0.008 }); if (s && ctx) { const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = 27 + i * 9; g.gain.value = f * 0.38; l.connect(g); g.connect(s.frequency); l.start(); l.stop(ctx.currentTime + 1.6); } }
      souffle(qui === 'mer' ? 'lowpass' : 'bandpass', qui === 'mer' ? 900 : 2400, qui === 'mer' ? 200 : 600, 0.8, qui === 'mer' ? 2.8 : 1.2, v); note('sine', 95, 28, 0.9, v);
    },
  };
  function jouer(nom, a, b) { if (ctx && sons[nom]) sons[nom](a, b); }
  function silence() { if (ctx) for (const k in boucles) boucles[k].gain.setTargetAtTime(0, ctx.currentTime, 0.08); }

  window.Son = {
    demarrer, jouer, niveau, silence,
    volume(v) { volume = v; if (sortie) sortie.gain.setTargetAtTime(v, ctx.currentTime, 0.05); },
    doux(v) { doux = v; },
    pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); },
    get etat() { return ctx ? ctx.state : 'absent'; },
  };
})();
