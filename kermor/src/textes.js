// Tous les textes du scénario.
window.Textes = {
  marees: [
    ['La ronde', 'Premier soir. Tenez jusqu’à la basse mer.'],
    ['Le manège', 'Quelqu’un a rallumé une ampoule au fond de la grotte.'],
    ['Les visages', 'Il manque des masques sur l’étagère de l’atelier.'],
    ['La dame du bassin', 'L’eau du Grand Bassin est claire, ce soir. Trop claire.'],
    ['Tous au rendez-vous', 'Coefficient 118. Personne ne viendra vous relever.'],
    ['La grande marée', 'Elle ne revient que tous les dix-huit ans.'],
  ],
  radio: [
    [
      [3, 'Allô, la cabine ? Ici Maëlle, l’équipe de jour. Bienvenue à Kermor.'],
      [10, 'La mer entre par le sous-sol à chaque grande marée. Votre travail : garder la cabine au sec jusqu’à la basse mer.'],
      [20, 'Quand l’eau monte à vos genoux, lancez la pompe. Elle consomme, et elle fait du bruit. Coupez-la dès que c’est sec.'],
      [31, 'Il y a quatre vieux scaphandres dans la galerie : Anselme, Odile, Firmin, Barnabé. Ils sont vides. Enfin… ils font leur ronde quand même. Chacun son tour, et parfois à deux.'],
      [42, 'Suivez-les au moniteur. Celui qui arrive à bâbord attend un peu avant d’entrer. Fermez l’écoutille, gardez-la fermée, et n’ouvrez que si les pas s’éloignent.'],
      [54, 'Dans le doute, tournez-vous à gauche et allumez le projecteur. Et surveillez la batterie. Sans courant, la vitre ne tient pas.'],
    ],
    [
      [3, 'Vous êtes encore là ! Tant mieux. Ce soir, vous allez peut-être entendre chanter, à tribord.'],
      [12, 'C’est Lison, la baudroie du vieux manège. L’écoutille tribord est tordue : elle ne ferme plus.'],
      [22, 'Lison suit la lumière. Quand son ampoule brille à droite, éteignez votre lampe et baissez le moniteur.'],
      [33, 'Restez dans le noir jusqu’à ce qu’elle se taise. C’est long, et la moindre lueur la fait tout recommencer.'],
    ],
    [
      [3, 'J’ai compté les masques de la boutique. Il en manque quinze. Coquette est de sortie.'],
      [12, 'C’est un crabe décorateur. Elle passe par les conduits, au plafond. Aucune caméra là-haut, seulement le sonar.'],
      [23, 'Si ça gratte au-dessus de vous, purgez la vapeur et tenez bon jusqu’à ce qu’elle lâche. Ne videz pas la réserve pour rien.'],
      [34, 'Ne la laissez pas prendre le vôtre.'],
    ],
    [
      [3, 'Ce soir, évitez le hublot. Dame Gelée remonte.'],
      [10, 'Si elle se colle à la vitre, ne la regardez pas. Tournez la tête, ou levez le moniteur. Quelques secondes suffisent pour qu’elle vous garde. Et tant que vous la regardez, elle reste.'],
      [23, 'Et si Lison chante en même temps… tournez la tête, dans le noir. Je sais. Je suis désolée.'],
    ],
    [
      [3, 'C’est la dernière. Après celle-ci, vous pourrez sortir. C’est ce qu’on dit, en tout cas.'],
      [14, 'Je peux vous demander quelque chose ? Depuis la galerie du public, on vous voit très bien, vous savez.'],
      [26, 'Les enfants adorent quand vous allumez la lampe.'],
    ],
    [[4, '…il y a quelqu’un, dans la cabine ? Ici Maëlle. Je suis la nouvelle.']],
  ],
  pages: [
    ['18 mars. Anselme a frappé trois fois, puis il est reparti.', 'Ce n’est pas un voleur. Il vérifie que les écoutilles sont fermées, comme en 87. Une écoutille ouverte, pour lui, c’est un noyé de plus.'],
    ['19 mars. Lison chantait la musique du manège.', 'On a coupé le courant de la grotte il y a des années. Je ne sais pas ce qui alimente son ampoule.'],
    ['20 mars. Coquette a laissé un masque sur mon pupitre.', 'Je l’ai essayé. Il était à ma taille. Il y avait mon nom à l’intérieur.'],
    ['21 mars. J’ai regardé Dame Gelée une seconde de trop.', 'Il y a quelqu’un qui dort dedans. Elle a l’air bien. Et derrière elle, au fond du bassin, j’ai vu des lumières. Des gens. Ils prenaient des photos.'],
  ],
  finale: ['Bassin n° 5', 'Le Gardien — espèce unique, depuis 1987. Actif à marée haute. Merci de ne pas taper sur la vitre.'],
  finGrande: ['Dernière page. La mer s’est retirée si loin que l’on voyait le chemin jusqu’à la côte.', 'J’ai ouvert l’écoutille. Anselme m’attendait. Il m’a tendu le volant de la vanne, et il a retiré son casque.', 'Cette fois, c’est moi qui ai fermé derrière nous.'],
  morts: {
    anselme: ['Anselme est entré', 'Il a trouvé l’écoutille ouverte. Il l’a refermée derrière lui.', 'Des pas lourds à gauche ? Fermez l’écoutille. S’il se penche dans la cabine, il reste trois secondes pour la lui claquer au nez.'],
    odile: ['Odile est entrée', 'Elle cherchait une fuite à colmater. Elle vous a trouvé.', 'Des pas lourds à gauche ? Fermez l’écoutille. S’il se penche dans la cabine, il reste trois secondes pour la lui claquer au nez.'],
    firmin: ['Firmin est entré', 'Il a ouvert son hublot pour mieux vous voir. Ce n’était pas lui, dedans.', 'Des pas lourds à gauche ? Fermez l’écoutille. S’il se penche dans la cabine, il reste trois secondes pour la lui claquer au nez.'],
    barnabe: ['Barnabé est entré', 'Il prend la relève. Il la prend chaque nuit depuis 1987.', 'Des pas lourds à gauche ? Fermez l’écoutille. S’il se penche dans la cabine, il reste trois secondes pour la lui claquer au nez.'],
    lison: ['Lison a trouvé la lumière', 'Son ampoule s’est éteinte. La vôtre aussi.', 'Dès qu’elle chante à droite : lampe éteinte, moniteur baissé, et patience.'],
    coquette: ['Coquette a choisi un visage', 'Il lui en manquait un. Il lui va très bien.', 'Ça gratte au plafond ? Maintenez la vapeur jusqu’à ce qu’elle lâche la grille.'],
    gelee: ['Dame Gelée vous garde', 'C’était si beau que vous avez oublié de respirer.', 'Quand elle est au hublot, regardez sur les côtés ou levez le moniteur.'],
    mer: ['La mer est entrée', 'À Kermor, elle finit toujours par reprendre sa place.', 'Pompez avant 60 % d’eau et gardez de la batterie : sans courant, la vitre cède.'],
  },
  carnet: [
    [1, 'La cabine', 'La pompe vide l’eau, le projecteur éclaire la coursive que vous regardez. Chaque appareil use la batterie. Au-dessus de 60 % d’eau, tout consomme davantage.', 'Tout couper dès que possible.'],
    [1, 'Les scaphandriers', 'Anselme, Odile, Firmin et Barnabé, les quatre scaphandres de la galerie. Jamais deux fois de suite le même, parfois deux à la fois. Ils errent au hasard, puis viennent à bâbord. À la porte, ils attendent un moment, puis se penchent : c’est votre dernier délai. Le bruit de la pompe les attire, une caméra braquée les ralentit.', 'Fermer l’écoutille jusqu’à ce que tous les pas s’éloignent.'],
    [2, 'Lison', 'Baudroie du manège. Vient de la grotte, se perd parfois dans le hall, puis s’arrête à tribord. Elle suit toute lumière, moniteur compris, et chaque lueur remet sa patience à zéro.', 'Lampe et moniteur éteints.'],
    [3, 'Coquette', 'Crabe décorateur, collectionne les visages. Part de l’atelier, puis rampe au hasard des conduits ; seul le sonar l’y voit. Elle s’accroche à la grille.', 'Maintenir la vapeur jusqu’à ce qu’elle lâche.'],
    [4, 'Dame Gelée', 'Méduse du Grand Bassin. Monte et redescend, se colle au hublot, hypnotise. Chaque regard la retient.', 'Ne pas la regarder.'],
  ],
};
