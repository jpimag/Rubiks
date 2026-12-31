// Tout ce qui se lit et s'entend : annonces, conseils, avis des passagers, règles.
(function () {
  'use strict';
  const PLATS = { burger: 'burger', pizza: 'pizza', cafe: 'café', soda: 'soda', sushi: 'sushis', banane: 'bananes', soupe: 'soupe', donut: 'donut' };
  const UN = { burger: 'un burger', pizza: 'une pizza', cafe: 'un café', soda: 'un soda', sushi: 'des sushis', banane: 'des bananes', soupe: 'une soupe', donut: 'un donut' };
  const OUTILS = { extincteur: 'extincteur', defib: 'défibrillateur', piolet: 'piolet', marteau: 'marteau' };
  const ZONES = {
    orage: (a) => `Orage devant : ça va secouer. Contourne-le (orange sur le radar) ou passe au-dessus de ${a} pieds.`,
    montagne: (a) => `Montagnes devant : reste au-dessus de ${a} pieds.`,
    oiseaux: () => 'Vol d’oiseaux devant : change d’altitude ou écarte-toi.',
    volcan: (a) => `Volcan en éruption : passe au-dessus de ${a} pieds ou un moteur va flamber.`,
    pirates: () => 'Un avion bizarre approche par derrière… Le canon à valises est dans la soute.',
    givre: (a) => `Air glacé devant : les ailes vont geler. Descends sous 7 500 pieds ou monte au-dessus de ${a}.`,
  };
  const TITRE_ZONE = { orage: 'Orage droit devant', montagne: 'Montagnes droit devant', oiseaux: 'Oiseaux droit devant', volcan: 'Volcan droit devant', pirates: 'On nous suit…', givre: 'Air glacé droit devant' };
  const MICRO = [
    'Mesdames et messieurs, le commandant vient de retrouver ses lunettes. Tout va mieux.',
    'Nous volons à une altitude. Merci de votre confiance.',
    'Si vous regardez à gauche, vous verrez l’aile. Si vous ne la voyez plus, prévenez-nous.',
    'La compagnie rappelle que le crocodile est un membre de l’équipage comme les autres.',
    'La température extérieure est de moins quarante. Évitez d’ouvrir la fenêtre.',
    'Le petit bruit que vous entendez est normal. Le gros aussi.',
    'Nous cherchons un passager qui sait piloter. C’est pour un sondage.',
    'Le temps à l’arrivée est inconnu, comme l’arrivée.',
    'Merci de ne pas nourrir le pilote pendant l’atterrissage.',
    'Un passager a perdu une moustache au rang quatre.',
    'Le premier moteur va très bien. On ne parlera pas du deuxième.',
    'Pour votre confort, nous avons retiré les consignes de sécurité.',
    'Votre commandant fête aujourd’hui sa première heure de vol.',
  ];
  const TUNG = ['Tung tung tung sahur !', 'Tung tung tung tung !'];
  const evt = {
    paOn: () => ['Pilote automatique', 'L’avion garde le cap et reste droit'], paOff: () => ['Pilotage manuel', ''], paCoupe: () => ['Pilote automatique coupé !', 'Reprends le manche'],
    pafou: () => ['Le pilote automatique délire !', 'Coupe-le : touche P'], decolle: () => ['Décollage !', ''], decroche: () => ['Trop lent !', 'Baisse le nez et remets des gaz'], terrain: () => ['Le sol ! Tire !', ''],
    tour: () => ['Piste manquée', 'On refait un tour, les passagers râlent'], feu: (S, i) => ['Moteur ' + (i ? 'droit' : 'gauche') + ' en feu !', 'Extincteur sur l’aile, ou bouton FEU ' + (i + 1) + ' (une seule fois)'], moteurHS: (S, i) => ['Moteur ' + (i ? 'droit' : 'gauche') + ' mort', 'Répare-le au marteau, sur l’aile'],
    eteint: () => ['Feu éteint !', ''], coupefeu: () => ['Feu noyé', 'L’extincteur de ce moteur est vide'], moteurOK: () => ['Moteur réparé !', 'Avec un marteau. Oui.'], panne: () => ['Panne de courant !', 'Le disjoncteur est à l’entrée de la soute, à gauche'], elecOK: () => ['Et la lumière fut', ''],
    gel: () => ['Les ailes gèlent !', 'Piolet sur l’aile, ou change d’altitude'], degel: () => ['Aile dégivrée', ''], ascendant: () => ['Courant ascendant !', 'Pousse sur le manche, surveille l’altitude'], oiseaux: () => ['Des oiseaux !', 'La vitre est… décorée'], poche: () => ['Trou d’air !', ''],
    pirates: () => ['Pirates de l’air !', 'Ouvre la rampe de la soute et tire des valises'], piratesPartis: (S, g) => (g ? ['Pirates battus à coups de valises !', ''] : ['Les pirates abandonnent', '']), trou: () => ['Trou dans la coque !', 'Marteau et rustine, vite'], bouche: () => ['Trou bouché', ''],
    wc: () => ['Les toilettes débordent', 'Quelqu’un doit y aller'], wcOK: () => ['WC débouchés', 'On ne dira pas avec quoi'], croco: () => ['Le crocodile s’est échappé !', 'Donne-lui un plat pour le calmer'], crocoOK: () => ['Crocodile rassasié', 'Il retourne dans sa cage'],
    air: () => ['L’air manque !', 'Baisse les masques (O) et mets-les à tout le monde'], masques: (S, o) => (o ? ['Masques baissés', 'Pose-les sur les passagers, et sur toi : casier O₂ du cockpit'] : ['Masques rangés', '']), ceint: (S, o) => [o ? 'Ceintures attachées' : 'Ceintures détachées', o ? 'Les plus sages obéissent' : ''],
    train: (S, o) => [o ? 'Train sorti' : 'Train rentré', ''], volets: (S, o) => [o ? 'Volets sortis' : 'Volets rentrés', ''], tropVite: () => ['Trop vite pour le train !', 'Passe sous 340 mph'], glisse: null, eclair: null,
  };
  const AVIS = {
    haut: ['J’ai eu {plat} avant même d’y penser. Je déménage dans l’avion.', 'Vol parfait. Le crocodile est très poli.', 'Cinq étoiles. J’ai perdu une chaussure mais gagné une famille.', 'Même ma belle-mère a souri. Du jamais vu.'],
    moyen: ['On est arrivés. C’est déjà ça.', '{plat} et une chute libre, dans cet ordre.', 'Je voulais le siège fenêtre, pas le siège sans fenêtre.', 'Le pilote a dit « oups » au micro. Deux fois.', 'Mes valises ont servi de munitions. Je demande une facture.'],
    bas: ['Je rentre à la nage.', 'J’ai demandé {plat}. J’attends toujours.', 'On m’a giflé pour me calmer. Ça a marché. Une étoile.', 'Plus jamais. Enfin, sauf si c’est pas cher.', 'L’avion a volé. Parfois à l’endroit.'],
    mort: ['Bouh. (Avis laissé par un fantôme.)', 'J’ai vu une lumière blanche. C’était le néon des toilettes.', 'Je hante désormais le siège {siege}.'],
    parti: ['Descendu en parachute avant l’arrivée. Bien plus calme.', 'Débarqué au-dessus de la mer. Vue superbe.'],
    tung: { haut: 'Tung tung tung ! (Traduction : la soupe était parfaite.)', moyen: 'Tung tung… (Traduction : bof.)', bas: 'TUNG. TUNG. TUNG. (Traduction : on a son adresse.)' },
    tralalero: { haut: 'Mes trois baskets n’ont pas touché le plafond. Bravo.', moyen: 'Couloir un peu court pour mon jogging.', bas: 'Même la mer secoue moins.' },
    ballerina: { haut: 'Un vol en trois temps, mousse légère. Magnifique !', moyen: 'J’ai renversé un peu de moi-même.', bas: 'On m’a servie froide.' },
    bombardiro: { haut: 'Collègue avion, tu voles presque aussi bien que moi.', moyen: 'J’aurais été plus vite tout seul.', bas: 'J’ai honte pour notre espèce.' },
    chimpanzini: { haut: 'Bananes à volonté. Je reste.', moyen: 'Quelqu’un a glissé sur mon pull. Ça arrive.', bas: 'Même les peaux étaient déçues.' },
    patapim: { haut: 'Brr brr ! Mes branches ont repoussé.', moyen: 'Brr… il faisait frais.', bas: 'BRR BRR BRR. (Il a gelé.)' },
    lirili: { haut: 'J’ai arrêté le temps pour en profiter plus.', moyen: 'J’ai vu ce vol durer deux fois.', bas: 'J’aurais dû arrêter le temps avant de monter.' },
    pigeon: { haut: 'Rapport : excellent. Une miette d’augmentation pour l’équipage.', moyen: 'Rapport : passable. J’ai roucoulé d’ennui.', bas: 'Vous êtes virés. Tous. Même le crocodile.' },
    baguette: { haut: 'Croustillant du début à la fin.', moyen: 'J’en ressors un peu rassis.', bas: 'Je suis en miettes.' },
    alien: { haut: 'Terriens compétents. Invasion annulée.', moyen: 'Invasion maintenue, mais on prendra le train.', bas: 'Ma soucoupe avait au moins une ceinture qui marche.' },
    gnome: { haut: 'De mon siège je ne voyais rien. C’était mieux ainsi.', moyen: 'On m’a pris pour un bagage.', bas: 'J’ai fini dans le porte-bagages. Encore.' },
    mamie: { haut: 'Bien, mes petits. Voilà deux euros.', moyen: 'De mon temps, on secouait moins.', bas: 'J’ai dû gifler tout le rang moi-même.' },
  };
  const TITRES = { piste: ['Atterrissage légendaire', 'Bien posé !', 'On est arrivés !', 'Ça a tapé fort', 'Aïe'], herbe: 'Posé… à côté', eau: 'Amerrissage !', crash: 'Boum.', vide: 'Vol fantôme' };
  const SOUS = { herbe: 'La pelouse de l’aéroport ne s’en remettra pas.', eau: 'Les gilets sont sous les sièges. Normalement.', crash: 'Tout le monde sort en toussant, couvert de suie. La compagnie rembourse en bons de réduction.', vide: 'Il n’y a plus personne à bord, à part quelques fantômes.' };
  const REGLES = `<h3>Le but</h3><p class="l">Pose l’avion sur la piste avec des passagers vivants et contents. Un joueur pilote, les autres courent partout. Seul, tu fais les deux : le pilote automatique garde l’avion droit pendant que tu sers.</p>
<h3>Au manche</h3><p><kbd>↑</kbd> <kbd>↓</kbd> monter, descendre</p><p><kbd>←</kbd> <kbd>→</kbd> tourner</p><p><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> gaz bas, moyen, haut</p><p><kbd>P</kbd> pilote automatique</p><p><kbd>G</kbd> train, <kbd>V</kbd> volets</p><p><kbd>Espace</kbd> freins</p><p><kbd>C</kbd> ceintures, <kbd>O</kbd> masques, <kbd>M</kbd> micro</p><p><kbd>R</kbd> se lever</p>
<h3>Dans l’avion</h3><p><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou flèches : marcher, <kbd>Maj</kbd> : courir</p><p><kbd>E</kbd> ou clic : utiliser (maintenir si un cercle se remplit)</p><p><kbd>X</kbd> porter un passager</p><p><kbd>F</kbd> baffe</p><p><kbd>R</kbd> poser</p><p><kbd>T</kbd> écrire aux autres</p>
<h3>Les passagers</h3><p class="l">La bulle montre le plat voulu : prends-le à la cantine et donne-le. Ce qui n’est pas demandé se paie en grimaces.</p><p class="l">À zéro de bonheur, c’est le coma : réanime vite, trois fois plus vite avec le défibrillateur. Trop tard, il devient fantôme.</p><p class="l">La turbulence les angoisse. Gaz bas, ceintures, un mot gentil ou une bonne baffe.</p><p class="l">Au-dessus de 12 000 pieds, l’air manque : baisse les masques, pose-les sur chacun, et prends le tien dans un casier O₂ du cockpit.</p>
<h3>Atterrir</h3><p class="l">Suis la ligne rose du cadran : gaz bas, train sorti, volets sortis. Près du sol, lève doucement le nez pour toucher à moins de 260 pieds par minute.</p>`;
  window.Textes = { TITRE_ZONE, PLATS, UN, OUTILS, ZONES, MICRO, TUNG, evt, AVIS, TITRES, SOUS, REGLES };
})();
