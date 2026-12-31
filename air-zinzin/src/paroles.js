// Les bêtises : ce que disent les passagers quand on leur parle, et les appels de Micheline, à la tour de contrôle.
(function () {
  'use strict';
  // Tout le monde peut les dire.
  const TOUS = [
    'Mission échouée. On les aura la prochaine fois.', 'Mes sources disent que des extraterrestres sont parmi nous. Fais gaffe à toi…', 'Si seulement j’avais un documentaire de huit heures sur les agrafeuses…', 'Pas question de payer le wifi. Pas un centime !', 'Tu peux reculer un peu ? Je sens ton haleine.', 'Je me demande si le pilote a son permis.', 'J’aimerais parler au pilote. C’est au sujet de ma vie.', 'J’essaie juste de rentrer voir mon poisson rouge.', 'C’est quoi le délire avec la nourriture d’avion ?', 'Ça secoue, ou c’est moi qui danse ?',
    'J’ai enlevé mes chaussures. Puis celles du voisin.', 'Mon chat est assis à ma place, à la maison. Et moi, je suis assis à la sienne.', 'Est-ce que l’avion sait qu’il vole ?', 'J’ai compté les nuages. Il en manque un.', 'Chut. L’accoudoir dort.', 'Je collectionne les ceintures de sécurité. Celle-ci est la sixième.', 'J’ai un dentiste à 14 heures. En 1998.', 'Si on tombe, je garde le siège ?', 'Le hublot me regarde.', 'Tu savais que les pigeons sont des avions timides ?',
    'J’ai mis mon genou en mode avion.', 'Je ne suis pas un passager. Je suis un bagage qui a réussi.', 'Ma valise s’appelle Patrick. Dis-lui bonjour.', 'Je crois que mon voisin est un manteau.', 'On peut ouvrir la fenêtre ? Juste pour goûter.', 'J’ai peur en avion, alors je pense que je suis en train.', 'Quand j’appuie ici, la lumière s’allume. Je suis donc électricien.', 'Vous n’auriez pas vu mon coude gauche ?', 'Je garde une chips dans ma poche depuis Noël. Pour les urgences.', 'Mon horoscope disait : évitez les horoscopes.',
    'Il fait quelle heure dehors ?', 'Je connais une blague sur le vol. Elle a été volée.', 'Est-ce que le ciel est compris dans le billet ?', 'J’ai demandé une place près de la mer. On est au-dessus. Bien joué.', 'Le moteur chante faux, mais il y met du cœur.', 'Je suis venu sans pantalon de rechange. C’était une erreur.', 'Dans mon village, on m’appelle « la personne qui est partie en avion ».', 'Les toilettes m’ont tutoyé.', 'J’ai marié mes deux oreillers. Ils divorcent.', 'Je ne dors jamais en avion. Je ferme les yeux et je ronfle, par politesse.',
    'Ton uniforme est mignon. Il existe en humain ?', 'J’ai fait un nœud avec ma langue. Regarde. Non, ne regarde pas.', 'La moquette raconte une histoire. C’est une histoire de moquette.', 'Je suis champion du monde de rester assis. Admire.', 'Tu crois que les vaches prennent l’avion pour rire ?', 'J’ai caché un fromage. Je ne dirai pas où. Vous le saurez.', 'Mon oreille droite est arrivée hier.', 'Je parie dix euros que l’aile gauche est plus drôle que la droite.', 'Attends, c’est un avion ? Je voulais une pizza.', 'J’ai appris le violon. Pas à en jouer. Juste le mot.',
    'Le monsieur de devant respire trop fort. Je vais respirer aussi, pour voir.', 'Mon parapluie a le mal de l’air.', 'Si je gonfle les joues, on vole plus haut. Tu vois ? De rien.', 'Je voudrais échanger mon siège contre un poney.', 'Quand on atterrit, on dit merci à qui ? À la piste ?', 'J’ai lu les consignes de sécurité. Je ne veux pas spoiler, mais ça finit bien.', 'Est-ce que tu m’entends penser ? Bon. Tant mieux.', 'J’ai une théorie sur les cacahuètes. Assieds-toi. Non ? Dommage.', 'Je suis allergique aux atterrissages.', 'Un jour, je serai une turbulence.',
  ];
  // Chacun les siennes.
  const SIENNES = {
    tung: ['Tung tung tung… Sahur ?', 'Tung. (Il a l’air de parler de politique.)', 'Tung tung tung tung ! (Il te demande si tu as bien dormi.)', 'Tung… tung… (C’était un secret. Trop tard.)', 'TUNG ! (Pardon, il a éternué.)'],
    tralalero: ['Tralalero tralala ! Trois pieds, zéro chaussette.', 'J’ai couru de Naples à ici. Puis j’ai pris l’avion, pour souffler.', 'La mer me manque. Tu peux pleurer sur moi ?', 'Mes baskets sont plus chères que cet avion. Je dis ça comme ça.', 'J’ai un aileron. Techniquement, je suis copilote.'],
    ballerina: ['Mi-mi-mi, un petit pas chassé dans l’allée ?', 'Ne me remue pas, je fais de la mousse.', 'Mon mari est un café serré. On ne se voit que le matin.', 'J’ai dansé pour un sucre. Il a fondu.', 'Je ne suis pas stressée, je suis corsée.'],
    bombardiro: ['Entre avions, on se comprend. Le vôtre a mal à l’aile.', 'Je pourrais voler tout seul, mais j’aime qu’on me serve.', 'J’ai demandé un siège. On m’a donné une piste.', 'Crocodilo un jour, crocodilo toujours. Et vous ?', 'J’ai avalé un hélicoptère. Depuis, je gargouille en rond.'],
    chimpanzini: ['Bananini ! C’est tout. C’était mon discours.', 'Ma peau de banane est faite sur mesure.', 'Je suis à moitié fruit. Ne me mets pas au frigo.', 'J’ai glissé une idée dans l’allée. Et une peau.', 'Un singe, une banane, un avion : le film se fait tout seul.'],
    patapim: ['Brr brr… j’ai un nid dans le genou.', 'Patapim ! Une feuille est tombée. C’était ma préférée.', 'Je suis un arbre. Ici, j’ai pris racine dans la moquette.', 'Brr ! On peut mettre l’automne moins fort ?', 'Un pivert m’a appelé. J’ai pas décroché.'],
    lirili: ['Lirilì, on s’est déjà parlé demain.', 'Larilà ! J’ai mis cette conversation en pause trois fois.', 'Mon cactus te trouve sympa. C’est rare, il pique.', 'Il est exactement tout à l’heure.', 'J’ai une sandale pour chaque heure. Il m’en manque vingt-trois.'],
    pigeon: ['Rrrou. Tu es en retard de quatre miettes.', 'En ma qualité de directeur, je réclame le hublot.', 'J’ai convoqué l’aile droite à neuf heures. Elle n’est pas venue.', 'Très bonne réunion. On ne se connaît pas.', 'Je vole bien mieux, mais j’ai un abonnement.'],
    baguette: ['Ne me trempe pas dans le café. Merci.', 'Je suis sorti du four ce matin. Quel choc.', 'Mon cousin est un croissant. Il se prend pour la lune.', 'On m’a déjà mordu dans le métro.', 'Pas trop cuit, le pilote ?'],
    alien: ['Je suis un humain tout à fait normal, bip.', 'Sur Zorg, on applaudit avec les genoux.', 'La soucoupe, dehors ? Connais pas. C’est ma sœur.', 'J’ai pris 900 photos du porte-gobelet.', 'Combien de pieds faut-il pour payer ? J’en ai deux.'],
    gnome: ['Je suis pas petit, je suis loin.', 'Qui a volé ma brouette ? Personne ne sort de l’avion.', 'J’ai surveillé un jardin trente ans. Il n’a jamais bougé.', 'De là, je vois surtout des chaussettes.', 'Mon chapeau voyage en première classe.'],
    mamie: ['Tu as mangé, mon petit ? Tu es tout plat.', 'De mon temps, on volait debout, et on disait merci.', 'J’ai tricoté l’aile gauche. Ça tient, hein ?', 'Approche, que je te crache sur un mouchoir.', 'Si ça secoue encore, je monte lui parler, au pilote.'],
  };
  // Ceux que la soucoupe a rendus.
  const REVENUS = ['Bip. Je me sens parfaitement… bip.', 'Ils avaient un buffet. Vous, non. Je compare, c’est tout.', 'J’ai vu leur planète. Il y a un rond-point.', 'Ils m’ont mesuré le coude. Quarante-deux fois.', 'Zorg zorg. Pardon, c’est resté coincé.', 'Ils m’ont rendu parce que je parlais trop. MOI !', 'Les antennes captent la radio. J’entends Micheline mâcher.', 'Ils m’ont mis cinq étoiles. Des vraies.'];
  // Après un bon plat, après une baffe.
  const MERCI = ['Ça, c’est du service !', 'Je pleure un peu, mais c’est la joie.', 'Mmh. Goût moquette. J’adore.', 'Enfin ! J’allais manger mon ticket.', 'Mes compliments au crocodile.', 'Je le garde pour ma valise.'];
  const AIE = ['Aïe ! Merci, j’y vois plus clair.', 'Encore ? Non ? Dommage.', 'Ma joue a son avocat.', 'J’ai senti le passé.', 'Ça compte comme un massage ?'];
  const RETENU = ['Mon pantalon ! Lâche pas !', 'Ils ont dit que j’avais un bon goût !', 'J’avais presque la wifi, là-haut !'];

  // --- Micheline, tour de contrôle ---------------------------------------------------------------------------------
  // [ce qu'elle raconte, réponse A, réponse B, sa réaction à A, sa réaction à B]
  const PAPOTES = [
    ['Allô, ici Micheline, à la tour. Rien à signaler. Je voulais juste entendre quelqu’un. On se sent seule, là-haut, avec la plante verte.', 'Comment va la plante ?', 'On a du travail, là.', 'Elle a une feuille de plus que moi. Je suis jalouse.', 'Oh, du travail… Moi aussi : j’ai un mot croisé en cours.'],
    ['Dites, c’est quoi, un animal en quatre lettres qui vole mal ?', 'Vous, Micheline.', 'Notre avion.', 'M-I-C-H… Ça rentre pas. Mais je vous ai à l’œil.', 'A-V-I-O… Oh, il manque une case. Comme à votre pilote.'],
    ['J’ai mangé une raclette ce midi. Je vous vois en double sur le radar. Vous êtes combien, là-haut ?', 'Un seul avion.', 'Deux, oui.', 'Ah. Alors l’autre, c’est le fromage.', 'Je le savais ! Restez groupés.'],
    ['Question sérieuse. Si je repeins la tour en rose, vous la trouvez quand même ?', 'Rose, c’est bien.', 'Laissez-la comme ça.', 'Parfait, j’ai déjà commencé. Attention, la piste est encore fraîche.', 'Trop tard. J’en ai jusque dans les oreilles.'],
    ['Mon neveu Kévin veut devenir pilote. Vous lui conseillez quoi ?', 'De bien travailler.', 'De fuir.', 'Il a six ans, il pilote déjà son caddie. Très sec dans les virages.', 'C’est ce que je lui ai dit. Il a pris la fourgonnette.'],
    ['Je tricote une écharpe pour l’avion. Il fait combien de cou ?', 'Environ quinze mètres.', 'Un avion n’a pas de cou.', 'Quinze mètres ! Il me faut encore deux moutons.', 'Pas de cou ? Le pauvre. Je lui fais des chaussettes.'],
    ['Allô, la boulangerie ? Je voudrais deux croissants.', 'Ici, c’est l’avion !', 'Beurre ou nature ?', 'L’avion ? Bon, alors deux croissants par avion.', 'Au beurre ! Et posez-les bien au milieu de la piste.'],
    ['Entre nous, le bouton rouge « Ne pas toucher »… vous y avez touché ?', 'Jamais, promis.', 'Dix-sept fois.', 'Moi, je n’ai pas tenu une heure. J’ai eu des confettis jusqu’à Pâques.', 'Dix-sept ! Vous êtes prêts pour la tour de contrôle.'],
    ['Je m’ennuie. On joue à « ni oui ni non » ? Vous avez commencé ?', 'Oui !', 'Peut-être.', 'Perdu ! Ah, que je ris. Je note ça dans le journal officiel.', 'Oh, vous êtes fort. Bon. J’abandonne, j’ai du café qui chauffe.'],
    ['Il y a un canard sur la piste. Il ne veut pas donner son nom.', 'Appelez-le Robert.', 'Klaxonnez-lui dessus.', 'Robert ! Il a répondu « coin ». C’est donc lui.', 'Il m’a klaxonnée en retour. Il a de la conversation.'],
    ['Vous préférez les nuages ronds ou les nuages pointus ? C’est pour le formulaire.', 'Ronds.', 'Pointus.', 'Ronds, c’est noté. On n’a que ça, tant mieux.', 'Pointus. Alors là, il faut le formulaire B, en trois exemplaires.'],
    ['Mon chef m’a dit d’arrêter d’appeler les avions pour ne rien dire. Voilà. C’était pour vous dire ça.', 'Merci de l’info.', 'Rappelez quand vous voulez.', 'De rien. Je rappelle dans deux minutes pour confirmer.', 'Oh, c’est gentil. Je mets votre photo sur le frigo. J’ai pas de photo. J’ai mis le frigo.'],
    ['J’ai perdu mes jumelles. Vous ne les voyez pas, de là-haut ?', 'Sur votre nez, peut-être ?', 'Non, désolé.', 'Sur mon n… Eh bien ça ! Bonjour, vous êtes énorme.', 'Tant pis. Je contrôle à l’oreille.'],
    ['On m’a livré une piste de rechange. Je la range où ?', 'Dans le jardin.', 'Renvoyez-la.', 'Le chien est ravi. Il a atterri quatre fois.', 'Ils la reprennent pas si elle est dépliée.'],
    ['Je vous préviens : je mets de la musique d’ascenseur dans tout l’aéroport. Ça vous dérange ?', 'Montez le son !', 'Baissez, pitié.', 'Voilà ! Les valises dansent déjà.', 'Baisser ? Un ascenseur, ça monte aussi, vous savez.'],
    ['Est-ce que vous avez un passager qui s’appelle Jean ? Sa mère a appelé. Il a oublié son pull.', 'On lui dira.', 'Pas de Jean ici.', 'Merci. Il gratte, mais c’est de l’amour.', 'Pas de Jean ? Alors le pull est pour vous. Il est en route.'],
    ['Si un poisson rouge prend l’avion, il lui faut un billet ou un bocal ?', 'Un billet.', 'Un bocal.', 'Côté hublot, alors. Il aime tourner en rond.', 'Vous avez raison. Et une ceinture autour du bocal.'],
    ['J’ai fait un gâteau en forme de piste. Personne n’ose atterrir dessus.', 'On arrive, gardez-en !', 'Au chocolat ?', 'Je vous garde le seuil. C’est le meilleur, il y a du nougat.', 'Goudron-noisette. C’est une création.'],
    ['Je regarde une série. L’avion se perd et la dame de la tour ne sert à rien. C’est très bien joué.', 'On dirait la vraie vie.', 'Ça finit comment ?', 'Hé ! La plante verte vous a entendu.', 'Je sais pas, ils ont coupé pour la météo. C’est moi, la météo.'],
    ['Quelle est votre couleur préférée ? Attention, ça compte pour l’atterrissage.', 'Bleu.', 'Orange.', 'Bleu, comme la mer. Essayez de pas la toucher.', 'Orange, comme mon chignon. Vous avez bon goût.'],
    ['Allô ? Je teste la radio. Un, deux, un, deux… après j’ai oublié.', 'Trois ?', 'Raccrochez, Micheline.', 'TROIS ! Merci. Vous avez fait des études, vous.', 'Non, vous d’abord. Non, vous. Hihi.'],
    ['Est-ce que je vous ai déjà raconté la fois où j’ai contrôlé un cerf-volant ?', 'Racontez !', 'Oui, onze fois.', 'Il a atterri dans un arbre. Fin. J’en ai encore des frissons.', 'La douzième est la meilleure : cette fois, il y a un arbre.'],
  ];
  // Les vrais avertissements, à sa façon. (a : altitude en pieds)
  const ALERTES = {
    depart: () => 'Ici Micheline, tour de contrôle ! La piste est à vous. Gaz sur HAUT, attendez que ça file, et tirez le manche. Bon vol, mes petits lapins !',
    piste: () => 'Je vous vois ! Enfin, je vois un point. Passez dans les anneaux, gaz sur BAS, train et volets sortis, et posez-vous tout doux. J’ai mis mon beau chignon.',
    orage: (a) => `Attention, gros orage devant vous ! Ça va secouer comme ma machine à laver. Contournez les taches orange du radar, ou montez au-dessus de ${a} pieds.`,
    montagne: (a) => `Alors là, devant, il y a des montagnes. Elles ne bougeront pas, j’ai demandé. Restez au-dessus de ${a} pieds.`,
    oiseaux: () => 'Un troupeau d’oiseaux droit devant ! Klaxonnez, ça les vexe et ils s’en vont. Sinon, préparez les essuie-glaces.',
    vaches: () => 'Euh… j’ai des vaches sur le radar. À votre altitude. Je n’ai pas bu. Klaxonnez, elles s’écarteront.',
    volcan: (a) => `Le volcan s’est levé de mauvaise humeur ! Passez au-dessus de ${a} pieds, sinon il va vous jeter des cailloux brûlants dans l’allée.`,
    givre: (a) => `Air glacé devant ! Vos ailes vont geler comme mes pieds. Descendez sous 7 500 pieds, ou montez au-dessus de ${a}.`,
    pirates: () => 'Un avion tout noir vous suit. Il ne répond pas, il fait « arrr ». Le canon à valises est dans la soute, derrière la rampe !',
    ballons: () => 'Regardez dehors, c’est la fête des montgolfières ! C’est joli, hein ? Voilà, c’était mon appel. Bisous.',
    ovni: () => 'Dites, il y a une soucoupe au-dessus de vous. Une vraie, pas celle de mon café. Retenez vos passagers par les pieds, ou virez très fort !',
    avion: () => 'Attention, avion proche, juste en face, même altitude ! Montez, descendez, ou klaxonnez-lui dessus. Moi, je ferme les yeux.',
  };
  const COURT = {
    depart: 'Piste libre, décollage autorisé', piste: 'Suis les anneaux jusqu’à la piste', orage: 'Orage droit devant', montagne: 'Montagnes droit devant', oiseaux: 'Oiseaux droit devant : klaxonne !', vaches: 'Vaches droit devant : klaxonne !', volcan: 'Volcan droit devant', givre: 'Air glacé droit devant', pirates: 'On nous suit…', ballons: 'Fête des montgolfières', ovni: 'Soucoupe au-dessus de nous', avion: 'Avion proche, en face !',
  };
  const RATE = ['Micheline a raccroché. Elle boude.', 'Appel manqué : c’était pour parler de fromage.', 'Appel manqué. Elle a laissé un message de 40 minutes.', 'Appel manqué : elle a parlé toute seule, ça va.'];
  const INTERROMPT = 'Oh ! Attendez, j’ai un truc qui clignote…', SILENCE = ['Allô ? Bon. Je vais parler à la plante.', 'Vous êtes timide. C’est mignon.', 'Pas de réponse. Je note : « rien ».'];

  // Une phrase pour l'événement « parole » : n vient du vol, il est le même pour tous les joueurs.
  const choisir = (l, n) => l[((n % l.length) + l.length) % l.length];
  const phrase = (id, n) => (n >= 2000 ? choisir(REVENUS, n - 2000) : n >= 1000 ? choisir(SIENNES[id] || TOUS, n - 1000) : TOUS[(n * 23) % TOUS.length]);
  const API = { TOUS, SIENNES, REVENUS, MERCI, AIE, RETENU, PAPOTES, ALERTES, COURT, RATE, INTERROMPT, SILENCE, choisir, phrase, papote: (i) => choisir(PAPOTES, i) };
  window.Paroles = API;
})();
