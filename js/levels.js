'use strict';
// Level data: hand-made tile maps, one string per row (top to bottom). Rows may differ in length; missing cells are air.
// =====================================================================
// Levels
// =====================================================================
// Legend:  # ground (grass where open to the sky)   S stone block   = one-way wooden bridge (stand on it, jump up through it)
//          A amber block (bump from below: one amber)   E egg block (Glut-Ei)   F chili block (Chili-Schote)   B brittle block (big Rex breaks it)
//          U used block   I ice block with frozen amber (only fire melts it)
//          o amber   h heart   P start   C checkpoint   G goal gate (stands on the ground below it)
//          w wētā (hops)   r snow raptor (patrols, turns at edges)   enemies stand on the ground below their cell
//          v frost ptero (flies back and forth around its cell, no ground needed)
//          b bush   f fern   t tree (decoration, no collision; Fabio's roar shakes amber out of each tree once)   m glowing mushroom
//          i signpost (its hint comes from the level's signs list, left to right)   k feather (Feder: glide)
//          1-9 hollow tree stump top, 2 cells wide ("11"); O = more trunk below. Down on a stump leads to the stump with the same
//          number in another area (def.areas: e.g. a cave). Area maps use the same legend.
// Blocks Rex should bump go 3 rows above the ground he stands on: 2 free rows fit Rex, small and big.
const LEVELS = [
  {
    // The feature course: every move once, each announced by a signpost. The main path needs only running, jumping and the
    // double jump; ducking, the Stampfer, fire, the roar, gliding, dropping through bridges and the cave are side rewards.
    name: 'Übungs-Pfad', theme: 'jungle',
    signs: [
      'Hallo! Drück {move} zum Laufen und {jump} zum Springen. Oben rechts ist das Menü.',
      'Halte {run} gedrückt und spring: so kommst du viel weiter!',
      'Spring von unten an die Blöcke! Und hüpf den Wētās auf den Kopf.',
      'Hohe Wand! Drück {jump} in der Luft nochmal: Doppelsprung!',
      'Halte {down}: Rex duckt sich und kriecht durch den Tunnel.',
      'Spring hoch und drück {down}: Stampfer! Er zerbricht helle Steine.',
      'Hol die Chili aus dem Block und drück {run}: Feuer! Feuer schmilzt Eis.',
      'Drück {roar}: {fabio} brüllt! Bäume lassen Bernstein fallen, Gegner werden schwindlig.',
      'Nimm die Feder! Halte {jump} beim Fallen gedrückt: Rex gleitet.',
      'Auf der Brücke: halte {down} und drück {jump}. Rex fällt durch!',
      'Stell dich auf den Baumstumpf und drück {down}: ab in die Höhle!',
    ],
    map: [
      '',
      '',
      '',
      '',
      '                                              ooo',
      '                                              ###',
      '                                              ###           oo                                                                            oooo',
      '                   oooo                       ####       #########                                                                    ###         ooo',
      '         ooo                  A E A           ####       #########                       F      SSSSS                                 ###     ===           ========',
      '                                    oo        #####      #########                              I   S                              k ####                   S      S     11      22 ooo',
      '   P  i     b  i         f i           w   i  #####  i     o o o    i       f A   C  i          IoooS   r   i   t  b  t  w   r  i    ####                i  SooooooS  i  OO      OO    f   G',
      '###################    #################################################BBB##############################################################             ##########################################',
      '###################    #################################################ooo##############################################################             ##########################################',
      '###################    ##################################################################################################################             ##########################################',
    ],
    areas: [{
      theme: 'cave',
      signs: [
        'Die Glühwurm-Höhle! Duck dich durch den engen Gang.',
        'Halte {down} und drück {jump}: durch die Brücke fallen.',
        'Ein Stampfer auf den hellen Boden!',
        'Auf den Stumpf und {down}: zurück nach oben!',
      ],
      map: [
      '##############################################################',
      '##############################################################',
      '                ######',
      '                ######',
      '                ######',
      '                ######',
      '                ######',
      '                ######',
      '       ooooo    ######                      A A',
      '   11           ######                                   22',
      '   OO  m     i   o o o  im         i            w m  w i OO m',
      '###########################======#####BBB#####################',
      '########################### oooo #####ooo#####################',
      '##############################################################',
      ],
    }],
  },
];
