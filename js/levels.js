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
//          b bush   f fern   t tree (decoration, no collision; Fabio's roar shakes amber out of each tree once)
// Blocks Rex should bump go 3 rows above the ground he stands on: 2 free rows fit Rex, small and big.
const LEVELS = [
  {
    name: 'Dschungel-Pfad', theme: 0,
    map: [
      '',
      '',
      '',
      '',
      '                                                          oooo                                                   oooo                                                       ooo',
      '                                  ooo                     ====                                         v         ====                   v',
      '                                                                                                                       oofooI                                              ####',
      '                                  ###               oooo              o                                               #######                              oo             #####',
      '        ABEBA oo         oo      ####               ====        ===                 oo  o            AFABB  ====      #######         oooooooo  AE                       ######',
      '       ooooo                    #####       SS                        S     oooo               oo  h        o         #######           ====               SS           #######  ooo',
      ' b P  I  f    SS  t   w        ######   r   SS           w          fSSS           ####             C   b   S      r  #######  t   w               r  b  SSSS f  w I   ########      G',
      '#########################  ##############################################   ####   ####   ####   #####################################        ################################################',
      '#########################  ##############################################   ####   ####   ####   #####################################        ################################################',
      '#########################  ##############################################   ####   ####   ####   #####################################        ################################################',
    ],
  },
];
