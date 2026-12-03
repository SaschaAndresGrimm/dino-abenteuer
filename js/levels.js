'use strict';
// Level data: hand-made tile maps, one string per row (top to bottom). Rows may differ in length; missing cells are air.
// =====================================================================
// Levels
// =====================================================================
// Legend:  # ground (grass where open to the sky)   S stone block   = one-way wooden bridge (stand on it, jump up through it)
//          o amber   P start   C checkpoint   G goal gate (stands on the ground below it)
//          b bush   f fern   t tree (decoration only, no collision)
const LEVELS = [
  {
    name: 'Dschungel-Pfad', theme: 0,
    map: [
      '',
      '',
      '',
      '',
      '                                                          oooo                                                   oooo                                                       ooo',
      '                                  ooo                     ====                                                   ====',
      '                                                                                                                       oofoo                                               ####',
      '                                  ###               oooo              o                                               #######                              oo             #####',
      '              oo         oo      ####               ====        ===                 oo  o                   ====      #######         oooooooo                           ######',
      '       ooooo                    #####       SS                        S     oooo               oo           o         #######           ====               SS           #######  ooo',
      ' b P     f    SS    t          ######   b   SS                      fSSS           ####             C   b   S         #######  t                      b  SSSS f        ########      G',
      '#########################  ##############################################   ####   ####   ####   #####################################        ################################################',
      '#########################  ##############################################   ####   ####   ####   #####################################        ################################################',
      '#########################  ##############################################   ####   ####   ####   #####################################        ################################################',
    ],
  },
];
