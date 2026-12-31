// Tout ce qui se lit et s'entend : annonces, conseils, avis des passagers, règles.
(function () {
  'use strict';
  const PLATS = { burger: 'burger', pizza: 'pizza', cafe: 'café', soda: 'soda', sushi: 'sushis', banane: 'bananes', soupe: 'soupe', donut: 'donut' };
  const UN = { burger: 'un burger', pizza: 'une pizza', cafe: 'un café', soda: 'un soda', sushi: 'des sushis', banane: 'des bananes', soupe: 'une soupe', donut: 'un donut' };
  const OUTILS = { extincteur: 'extincteur', defib: 'défibrillateur', piolet: 'piolet', marteau: 'marteau', cle: 'clé à molette', bidon: 'bidon d’essence' };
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
    pafou: () => ['Le pilote automatique délire !', 'Coupe-le : le robot sur le manche'], decolle: () => ['Décollage !', ''], decroche: () => ['Trop lent !', 'Baisse le nez et remets des gaz'], terrain: () => ['Le sol ! Tire !', ''],
    tour: () => ['Piste manquée', 'On refait un tour, les passagers râlent'], feu: (S, i) => ['Moteur ' + (i ? 'droit' : 'gauche') + ' en feu !', 'Extincteur sur l’aile, ou FEU ' + (i + 1) + ' au plafond'], moteurHS: (S, i) => ['Moteur ' + (i ? 'droit' : 'gauche') + ' mort', 'Répare-le au marteau, sur l’aile'],
    eteint: () => ['Feu éteint !', ''], coupefeu: () => ['Feu noyé', 'L’extincteur de ce moteur est vide'], moteurOK: () => ['Moteur réparé !', 'Avec un marteau. Oui.'], panne: () => ['Panne de courant !', 'Le disjoncteur est à l’entrée de la soute, à gauche'], elecOK: () => ['Et la lumière fut', ''],
    gel: () => ['Les ailes gèlent !', 'Piolet sur l’aile, ou change d’altitude'], degel: () => ['Aile dégivrée', ''], ascendant: () => ['Courant ascendant !', 'Pousse sur le manche, surveille l’altitude'], oiseaux: () => ['Des oiseaux !', 'La vitre est… décorée'], poche: () => ['Trou d’air !', ''],
    pirates: () => ['Pirates de l’air !', 'Ouvre la rampe de la soute et tire des valises'], piratesPartis: (S, g) => (g ? ['Pirates battus à coups de valises !', ''] : ['Les pirates abandonnent', '']), trou: () => ['Trou dans la coque !', 'Marteau et rustine, vite'], bouche: () => ['Trou bouché', ''],
    wc: () => ['Les toilettes débordent', 'Quelqu’un doit y aller'], wcOK: () => ['WC débouchés', 'On ne dira pas avec quoi'], croco: () => ['Le crocodile s’est échappé !', 'Donne-lui un plat pour le calmer'], crocoOK: () => ['Crocodile rassasié', 'Il retourne dans sa cage'],
    air: () => ['L’air manque !', 'Bouton MASQUES, puis un masque pour chacun'], masques: (S, o) => (o ? ['Masques baissés', 'Pose-les sur les passagers, et sur toi : casier O₂ du cockpit'] : ['Masques rangés', '']), ceint: (S, o) => [o ? 'Ceintures attachées' : 'Ceintures détachées', o ? 'Les plus sages obéissent' : ''],
    train: (S, o) => [o ? 'Train sorti' : 'Train rentré', ''], volets: (S, o) => [o ? 'Volets sortis' : 'Volets rentrés', ''], tropVite: () => ['Trop vite pour le train !', 'Passe sous 340 mph'], glisse: null, eclair: null,
    ballons: () => ['Fête des montgolfières !', 'Les passagers sont au hublot'], vaches: () => ['MEUUUH !', 'Une vache sur la vitre : essuie-glaces !'], effraye: (S, t) => [t === 'vaches' ? 'Les vaches s’écartent' : 'Les oiseaux s’écartent', 'Merci le klaxon'], ovni: () => ['Une soucoupe volante !', 'Elle cherche un passager…'], ovniParti: (S, g) => (g ? ['La soucoupe abandonne !', 'Vos passagers sont trop lourds'] : ['La soucoupe s’en va', '']),
    avion: () => ['Avion proche, en face !', 'Klaxonne, monte ou descends'], ecarte: () => ['Il s’écarte !', 'Il a klaxonné aussi'], frole: () => ['Ça a frotté !', 'Il nous a pris un rétroviseur'], croise: (S, p) => (p ? ['Ouf, juste à côté !', '+20 points'] : ['Avion évité', '+20 points']), lave: () => ['Pierre de volcan dans l’allée !', 'Éteins-la… ou fais griller un burger'], laveOK: () => ['Pierre refroidie', ''], jauge: () => ['Essence basse !', 'Bidon dans la soute, trappe rouge sur l’aile'], panneSeche: () => ['Plus d’essence !', 'On plane… comme une enclume'], plein: () => ['Glou glou glou', 'Le plein est fait'],
    freins: (S, o) => [o ? 'Frein serré' : 'Frein lâché', ''], lum: (S, o) => [o ? 'Lumières allumées' : 'Lumières éteintes', o ? '' : 'Ça les calme, sauf ceux qui ont peur du noir'], phares: (S, o) => [o ? 'Phares allumés' : 'Phares éteints', ''], essuie: (S, o) => [o ? 'Essuie-glaces en marche' : 'Essuie-glaces arrêtés', ''], bou: (S, i, o) => ['Moteur ' + (i + 1) + (o ? ' allumé' : ' coupé'), o ? '' : 'Un feu s’éteint tout seul sur un moteur coupé'],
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
  const BOUTONS = { radio: 'Radio', micro: 'Micro', ceint: 'Ceintures', masques: 'Masques', lum: 'Lumières', phares: 'Phares', essuie: 'Essuie-glaces', klaxon: 'Klaxon' };
  const BOUTIQUE = [['Caisse de repas', '+4 de chaque plat'], ['Plein par drone', '+50 % d’essence'], ['Mousse anti-feu', 'recharge FEU 1 et 2'], ['Doudous pour tous', '+25 de bonheur']];
  const INTERDIT = [['Confettis !', 'C’était pourtant écrit dessus'], ['Discothèque !', 'Tout le monde danse'], ['Tonneau surprise !', 'Redresse vite'], ['Portes ouvertes !', 'Va les refermer…'], ['Pluie de donuts !', '+8 donuts en réserve']];
  const REGLES = `<h3>Le but</h3><p class="l">Pose l’avion sur la piste avec des passagers vivants et contents. Un joueur pilote, les autres courent partout. Seul, tu fais les deux : le pilote automatique garde l’avion droit pendant que tu sers.</p>
<h3>Au manche</h3><p class="l">Tout est dans le cockpit, comme dans un vrai avion : regarde un bouton et <b>clique</b> (au doigt, touche-le). Le clavier ne sert qu’au manche : <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd>.</p>
<p><b>Bandeau du haut</b> : radio, réponses A et B, micro, ceintures, masques, lumières, phares, essuie-glaces, klaxon</p><p><b>Entre les sièges</b> : gaz BAS, MOYEN, HAUT, et le frein</p><p><b>Tableau de bord</b> : leviers du train et des volets</p><p><b>Au plafond</b> : moteurs 1 et 2, mousse anti-feu 1 et 2</p><p><b>Sur le manche</b> : le robot du pilote automatique</p><p><b>À côté du siège</b> : la poignée pour se lever</p><p class="l">Et un gros bouton rouge. Ne pas y toucher.</p>
<h3>Dans l’avion</h3><p><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou flèches : marcher, <kbd>Maj</kbd> : courir</p><p><kbd>E</kbd> ou clic : utiliser, parler (maintenir si un cercle se remplit)</p><p><kbd>X</kbd> porter un passager</p><p><kbd>F</kbd> baffe</p><p><kbd>R</kbd> poser</p><p><kbd>T</kbd> écrire aux autres</p>
<h3>Les passagers</h3><p class="l">Parle-leur : ça les détend, et ils racontent n’importe quoi. La bulle montre le plat voulu : prends-le à la cantine et donne-le. La réserve n’est pas infinie : la boutique, à la sortie du cockpit, vend des caisses de repas contre des points.</p><p class="l">À zéro de bonheur, c’est le coma : réanime vite, trois fois plus vite avec le défibrillateur. Trop tard, il devient fantôme.</p><p class="l">La turbulence les angoisse. Gaz bas, ceintures, un mot gentil ou une bonne baffe.</p><p class="l">Le piano, au fond de l’avion, calme tout le monde. Clique sur la partition posée dessus pour qu’il joue ta musique, depuis un fichier son de ton appareil.</p><p class="l">Au-dessus de 12 000 pieds, l’air manque : baisse les masques, pose-les sur chacun, et prends le tien dans un casier O₂ du cockpit.</p>
<h3>Micheline, à la tour</h3><p class="l">Elle appelle pour prévenir… ou pour bavarder. Décroche avec le bouton RADIO du cockpit, ou au téléphone rouge à l’entrée de la cabine. Réponds avec les boutons A et B.</p>
<h3>Quand ça tourne mal</h3><p class="l"><b>Soucoupe</b> : retiens le passager par les pieds, ou fais virer l’avion très fort. <b>Volcan</b> : éteins les pierres brûlantes… ou grilles-y un burger. <b>Vaches, oiseaux, avion en face</b> : klaxonne. <b>Bouton qui grille</b> : répare-le avec la clé, au fond du cockpit. <b>Essence basse</b> : prends le bidon dans la soute et verse-le sur l’aile.</p>
<h3>Atterrir</h3><p class="l">Passe dans les anneaux : gaz bas, train sorti, volets sortis. Près du sol, lève doucement le nez pour toucher à moins de 260 pieds par minute. Puis tire le frein.</p>`;
  window.Textes = { PLATS, UN, OUTILS, BOUTONS, BOUTIQUE, INTERDIT, MICRO, TUNG, evt, AVIS, TITRES, SOUS, REGLES };
})();
