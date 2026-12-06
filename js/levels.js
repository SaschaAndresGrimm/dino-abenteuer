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
//          K giant kauri trunk (solid)   D boss gate (the one before Z shuts when the fight starts, the one after opens when the boss is beaten)
//          Z the boss's spot   y weka (steals amber, harmless)   u Opa Tua, q Kiwi (helpers: they talk like a signpost, texts from signs)
//          g Glutfunke (3 per level)   j bounce fern   s snow cannon (fires left)   H plank moving right from here, V lift moving up from
//          here (a run of H/V/L = one platform)   x invisible stop for planks and lifts   L dry branch (drops when stood on)
//          X switch block   N red block (solid until switched)   n blue block (solid after switching)   Y hidden block (amber)
//          W wall you can walk through (looks like ground)   e bridge piece that appears in the boss's second phase
//          / \ slope tiles, one tile each (/ climbs to the right, \ to the left; they need ground (#) under them)   z bush in front of Rex (walk behind it)
//          T fire bowl (touch it: Rex breathes fire, as often as needed)   J Farntopf (a bounce fern in a pot: run held = Rex carries it, let go = he sets it down)
//          a shield beetle (a plain stomp goes Klong; the Stampfer, a slide, fire, a shell or a stun beat it)   c frost spitter (stands still, lobs ice balls)
//          l giant snail (a stomp = shell, kick the shell)   d hedgehog (spiky, no stomp)   p snapping fern (grows out of the ground in a cycle)   R secret exit (a second goal)
// Level options: chase: { from, to } (tiles) a giant snowball chases Rex; rise: { from, top } icy water rises up to row top. collapse: { from, to } (tiles) the ground crumbles in a wave behind Rex.
// Blocks Rex should bump go 3 rows above the ground he stands on: 2 free rows fit Rex, small and big.
// id: the save key and the map plate (MAP_NODES in map.js). skills: which moves are on (default all).
const W1_SKILLS = { double: true, duck: true, pound: true, glide: false }; // world 1: no Feder yet (Kea Kiki gives it in world 6)
const LEVELS = [
  {
    // The feature course: every move once, each announced by a signpost. The main path needs only running, jumping and the
    // double jump; ducking, the Stampfer, fire, the roar, gliding, dropping through bridges and the cave are side rewards.
    id: 'uebung', name: 'Übungs-Pfad', theme: 'jungle',
    signs: [
      'Hallo! Drück {move} zum Laufen und {jump} zum Springen. Menü: oben rechts.',
      'Halte {run} gedrückt und spring: so kommst du viel weiter!',
      'Spring von unten an die Blöcke! Und hüpf den Wētās auf den Kopf.',
      'Hohe Wand! Drück {jump} in der Luft nochmal: Doppelsprung!',
      'Halte {down}: Rex duckt sich und kriecht durch den Tunnel.',
      'Spring hoch und drück {down}: Stampfer! Er zerbricht helle Steine.',
      'Hol die Chili aus dem Block und drück {run}: Feuer! Feuer schmilzt Eis.',
      'Drück {roar}: {fabio} brüllt! Das schüttelt Bäume und macht Gegner schwindlig.',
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
  // 1-1: bounce ferns (j). Introduce (a fern under an amber column), develop (8-high walls, a fern on a pillar), twist (hidden blocks,
  // Stampfer on a fern, a wētā guarding a fern, a fern on a stone over a pit), test (a fern chain over a long pit). Opa Tua gives the Glut-Ei;
  // at the goal the Krallenkönig runs off with a Glutstein.
  {
    id: 'w1-1', name: 'Kauri-Wald', theme: 'jungle', outro: 'king', collapse: { from: 167, to: 180 }, skills: W1_SKILLS,
    signs: [
      'Kia ora, ihr zwei! Ich bin Kiwi. Lauf mit {move} und spring mit {jump}!',
      'Ich bin Opa Tua. Ich kenne noch die echten Dinos! Spring von unten an den Ei-Block.',
      'Ein Hüpf-Farn! Spring drauf. Halte {jump} gedrückt, dann fliegst du noch höher.',
      'Zwei Hüpf-Farne, einer über dem anderen? Spring drauf und halte {jump} gedrückt.',
      'Mach über dem Farn einen Stampfer mit {down}: Super-Sprung!',
      'Eine hohe Wand! Spring auf den hellen Boden, drück {down} in der Luft: Stampfer! Dann kriech weiter.',
      'Ein Hügel! Halte {down} beim Runterlaufen: Rex rutscht und haut Gegner um. Igel stechen!',
      'Ein Schnappfarn! Er beisst nur, wenn er oben ist. Spring drüber, wenn er sich duckt.',
      'Achtung, hier bricht der Boden ein! Halte {run} lange gedrückt: Volldampf! Dann springst du noch weiter.',
    ],
    map: [
      '',
      '                                                                                                                                   g',
      '                                                                                                                                  ####',
      '                                                                                                                                      ###',
      '                                               ooo                                                    oRoo                            ###                                                           ooo        ooo   ooo                 ooo',
      '                                      g           a  w   t                                            SSSS                            ###                                                       f                    SSS         ooo             ooo',
      '                                o            #################                                       o                                ###                                                   #############',
      '                                o            #################      ooo          YYY                o                                 ###                                                   #############',
      '                                o            #################                                   o v                     oo           ###        oo oo                                      #############   j',
      '                                o            #################                                     j                       w          ###                                                   #############   SS',
      '                                o            #################                                  o SSS                   #####         ###          d         ooo                            #############                             j',
      '            A A         E       o            #################       j                                         ooo      #####         ###      /#######\\                                    #############                     j       ##      j',
      '                                             ###########    WW       ##                                                 #####         ###     /#########\\                                   #############                     ##      ##      ##                SS',
      '  P  q  f        w   u      i   j     j    j ###########og  WWooo    ##      C    j    w    i  j          r             #####i j i    ###  i /###########\\ i  p  C iz   oooooooooooo    w j #############              C      ##      ##      ##         b  G   SS',
      '##################################################################   ##   ####################################   j      ###########BBB### ###############################################################           ########  ##      ##      ##       ###############',
      '##################################################################   ##   ####################################   SS     ###########       ###############################################################           ########  ##      ##      ##       ###############',
      '##################################################################   ##   ####################################   SS     #################################################################################           ########  ##      ##      ##       ###############',
    ],
  },
  // 1-2: Frostzahn's snowballs (s). Introduce (a cannon on a hilltop rolls balls down the slope Rex climbs; a raptor waits in the
  // valley for a slide), develop (climb steps against the balls), twist (balls bowl over the raptors), test (from a high plateau the
  // giant snowball chases Rex downhill over pits and a hill, while a cannon ahead fires balls at him: chase).
  {
    id: 'w1-2', name: 'Farn-Hügel', theme: 'jungle', chase: { from: 176, to: 228 }, skills: W1_SKILLS,
    signs: [
      'Frostzahns Schneekanone! Spring über die Schneebälle oder hüpf drauf.',
      'Ein Farntopf! Halte {run} und lauf hin: Rex trägt ihn. Stell ihn dort ab, wo du hoch hinauf willst!',
      'Ein Hang! Halte {down} beim Runterlaufen: Rex rutscht. Das haut die Raptoren um!',
      'Eine Riesenschnecke! Spring drauf, dann halte {run} und lauf zum Panzer: Rex packt ihn. Lass los: Wurf!',
      'Eine Feuerschale! Geh hin: Rex speit Feuer. Drück {run}, das Eistor schmilzt!',
      'Die Schneebälle werfen sogar Raptoren um! Warte auf den richtigen Moment.',
      'Hohe Wand! Drück {jump} in der Luft nochmal: Doppelsprung!',
    ],
    map: [
      '                                                                                                 g',
      '     ooo                    R                                                                                                             g',
      '     SSS                   SSS                                                               oo',
      '                                                                                                     s                ##',
      '        o             ooo                                                                   ###########               ##',
      '                       YY                                                                   ###########               ##                                      ooo',
      '         o                                     oooo                                     ###############               ##                                                               ooo                g',
      '                     i   l  o                                                           ###################           ##                                        w     a     C                                                            f      G',
      '         o          /######\\ o        ooo            s                              #######################           ##                 YYY       s       ###########################\\                                         ooo  #####################',
      '                   /########\\ o              /########\\                  s          #######################           ##                       ######      ############################\\       ooo                 ooo         s     #####################',
      '                  /##########\\              /##########\\            #######     ###############################       II          S            ######      #############################\\               /####\\             #####   #######################',
      '  P  q   f i J i /############\\    f     w /############\\   r    a   Boooo#   a ############################### i T   II  C   i   S   r    c   ######   i  ##############################\\           w /######\\            #####   #######################',
      '#####################################  ########################################################################################################################################################   #################   ##########   #######################',
      '#####################################  ########################################################################################################################################################   #################   ##########   #######################',
      '#####################################  ########################################################################################################################################################   #################   ##########   #######################',
    ],
  },
  // 1-3: moving and falling platforms. Introduce (a plank over a shallow ditch, a lift), develop (planks across canopy gaps,
  // a second lift), twist (dry branches that drop, a plank that ends at branches), test (on the forest floor: a pit too wide to
  // jump that only the plank crosses, a spitter lobbing ice at the rider, then dry branches over a second pit; the trunk tunnel).
  {
    id: 'w1-3', name: 'Baumkronen', theme: 'jungle', skills: W1_SKILLS,
    signs: [
      'Die Lianen-Bretter fahren hin und her. Warte, bis eins da ist, und steig auf!',
      'Trockene Äste brechen ab, wenn du drauf stehst. Lauf schnell weiter!',
      'Ein Lift! Wohin fährt er wohl? Fahr mit und spring oben auf den Felsen!',
      'Ein hohler Baumstamm! Halte {down}: Rex duckt sich und kriecht durch den Tunnel.',
    ],
    map: [
      '                                                                     g',
      '                                                                                                                  oo',
      '                                                                    YYY',
      '                                                    xxoo                                                          LL KK=====',
      '                        g                             KK=====    ooo    oo  o                         ooo      LL    KK',
      '                                                      KK             i                           C          LL       KK                                         oRoo',
      '                              ooo            ooo      KK     KKHH    KKLLL LLL  LL KKHH    LLLL  KKHH     KK         KK                                         SSSS                                    KKKKK',
      '                        xx                        C   KK     KK      KK            KK            KK       KK         KK     KK                                                                          KKKKK',
      '                          KKHH    KK====KKHHH     KKVVKK     KK      KK            KK            KK       KK         KK     KK                                 o                                        KKKKK',
      '                          KK      KK    KK        KK  KK     KK      KK            KK            KK       KK         KK     KK                                                                  oo      KKKKK',
      '                          KK      KK    KK        KK  KK     KK      KK            KK            KK       KK         KK     KK  KK                            o                             oo          KKKKK',
      '                          KK      KK    KK        KK  KK     KK      KK            KK            KK       KK         KK     KK  KK                                          ooooo      o                KKKKK',
      '                          KK      KK    KK        KK  KK     KK      KK            KK            KK       KK         KK     KK  KK=====    #######                                              LL   oooKKKKK',
      '              ooo         KK      KK    KK        KK  KK     KK      KK            KK            KK       KK         KK     KK  KK         ##   WW                                          LL          KKKKK',
      '  P  q  l            a    KK      KK    KK        KK  KK     KK      KK            KK            KK       KK         KK     KK  KK         ## g WWooow   i  VV  r                        c            i  ooo      G',
      '############HH    ######VVKK      KK    KK        KK  KK     KK      KK            KK            KK       KK         KK     KK  KK     ##################################HH         ######         #########################',
      '##########################KK      KK    KK        KK  KK     KK      KK            KK            KK       KK         KK     KK  KK     ##################################           ######         #########################',
      '##########################KK      KK    KK        KK  KK     KK      KK            KK            KK       KK         KK     KK  KK     ##################################           ######         #########################',
    ],
  },
  // 1-4: timed switch blocks (X turns the blue n blocks solid and the red N blocks to ghosts for switchTime s, then flips back).
  // Introduce (a red wall, nothing to fall into), develop (a long blue bridge with a blue stair to a Glutfunke, then a race through
  // two walls with a raptor penned behind the first), twist (a switch in the floor: Stampfer, then hop over blue islands), test
  // (the last race under a spitter). A snail in front of a row of critters is a bowling alley; the stump is a shortcut through a
  // cave. Wekas steal amber throughout.
  {
    id: 'w1-4', name: 'Weka-Wiese', theme: 'jungle', skills: W1_SKILLS, switchTime: 6,
    signs: [
      'Stoss den Schalter von unten an: Rot und Blau tauschen. Aber nur kurz! Hör, wie er tickt? Lauf!',
      'Pack den Panzer mit {run} und lass los: Er rollt und haut alle um! Jeder Treffer bringt mehr Bernstein.',
      'Ein Hüpf-Farn! Glitzert da oben etwas? Spring drauf und halte {jump} gedrückt.',
      'Der Schalter liegt im Boden! Spring hoch und drück {down}: Stampfer! Dann schnell über die Inseln.',
      'Ein hohler Baumstumpf! Stell dich drauf und drück {down}.',
    ],
    map: [
      '',
      '                     N                                                              N                     N                                                                                                           N               N',
      '                     N                      g                                       N                     N                                                                                                           N               N',
      '                     N                                                              N                     N                                                                                                           N               N',
      '                     N                     nn                                       N                     N                                  oRoo                                                                     N               N',
      '                     N                                                              N                     N                                  SSSS      v                                              ooo             N               N',
      '                     N                  nn                       ooo                N                     N                                o                                                                          N               N',
      '                 X   N       X                                                  X   N                     N                               o                    ooo                                       r        X   N               N      c',
      '                     N            ooonn                           w                 N           oooo      N                                                            o    o                       /#######\\         N       ooo     N     #######',
      '                     N ooooo                                   /#####\\              N                     N ooo                                                                                    /#########\\        N               N     ###   Wooo',
      '  P  q   f  y        N                          b   C    y    /#######\\             N    r                N    i  l    w  a  d z    i  j         f   w     i                       C   y   i 11   /###########\\       N  w            N 22  ### g W   G',
      '################################nnnnnnnnnnnn#################################################nnnnnnnnnn########################################################X###nnn   nn   nn############################################nnnnnnnn########################',
      '################################            #################################################          ############################################################             ############################################        ########################',
      '################################            #################################################          ############################################################             ############################################        ########################',
    ],
    areas: [{
      theme: 'cave',
      signs: [
        'Psst, eine Höhle! Duck dich mit {down}. Und unter dem hellen Boden glüht etwas.',
      ],
      map: [
        '############################################################',
        '############################################################',
        '                      ######',
        '                      ######',
        '                      ######',
        '                      ######',
        '                      ######',
        '            ooooo     ######    A A A    h',
        '                      ######',
        '   11  m i        w   oooooo  m       w         m   22 m',
        '############################################BB##############',
        '############################################go##############',
        '############################################################',
      ],
    }],
  },
  // 1-F: climb the flooding tower (rise), then Frost-Raptor Zack. In his second phase bridges appear in the arena (e).
  {
    id: 'w1-f', name: 'Farn-Festung', theme: 'fort', boss: 'zack', rise: { from: 25, top: 13 }, skills: W1_SKILLS,
    signs: [
      'Frostzahn hat den Turm geflutet! Wenn das Eiswasser steigt: klettere schnell nach oben.',
    ],
    map: [
      '########################                                       ###############################',
      '########################                                       ###############################',
      '########################                                  g    ###############################',
      '########################                                       D                  D',
      '########################                                       D                  D',
      '########################                                       D                  D',
      '########################                                       D  eee        eee  D',
      '########################                                       D                  D',
      '########################                                    C  D             Z    D   f  G',
      '########################                                ######################################',
      '########################                           oo   ######################################',
      '########################                                ######################################',
      '########################                          ####         ###############################',
      '########################                     oo                ###############################',
      '########################                                       ###############################',
      '########################                    ####               ###############################',
      '########################     g         oo                      ###############################',
      '########################               Cw                      ###############################',
      '########################              ####                     ###############################',
      '##############     #####         oo                            ###############################',
      '##############  g  #####                                       ###############################',
      '##############     #####        ####                           ###############################',
      '################W#######   oo                                  ###############################',
      '################W#######                                       ###############################',
      '                o         ####                                 ###############################',
      '          r     o                                              ###############################',
      '  P  q  /###\\p  o S  d  SS                                     ###############################',
      '########################                                       ###############################',
      '##############################################################################################',
      '##############################################################################################',
    ],
  },
  // bonus1: the Glühwurm-Grotte, the secret level behind the secret exit (R) of 1-2. Amber, hills to slide down, a snail to kick; no Glutfunken.
  {
    id: 'bonus1', name: 'Glühwurm-Grotte', theme: 'cave', skills: W1_SKILLS,
    signs: [
      'Geheimhöhle! Hier liegt Bernstein ohne Ende. Rutsch die Hänge hinunter mit {down}!',
    ],
    map: [
      '####################################################################################',
      '####################################################################################',
      '',
      '',
      '            ooooo',
      '                  o                       AAA                      h',
      '              l    o                                             oo oo',
      '           /######\\ o                               ooo',
      '          /########\\ o                   o   o                  /######\\',
      '         /##########\\                  /#######\\               /########\\   oooo',
      '  P mi  /###########m\\  ooorooow  m C /#########\\ m  p    d m /##########\\ m    G',
      '####################################################################################',
      '####################################################################################',
      '####################################################################################',
    ],
  },
  // bonus2: the Weka-Schatzkammer, the secret level behind the secret exit (R) of 1-4. Switch floors over pits, a hill with a snail; no Glutfunken.
  {
    id: 'bonus2', name: 'Weka-Schatzkammer', theme: 'cave', skills: W1_SKILLS,
    signs: [
      'Weka-Schatzkammer! Stoss die Schalter von unten an: Rot und Blau tauschen den Boden.',
    ],
    map: [
      '##################################################################################################',
      '##################################################################################################',
      '',
      '',
      '',
      '                                                         ooooo',
      '',
      '              X                     X                      l               X            AAAA',
      '                       o                   o           /#######\\                  o',
      '                     ooooo               ooooo        /#########\\               ooooo',
      '  P  i                        m y               m C  /###########\\m                           h G',
      '####################nnnnnnn#############NNNNNNN################################nnnnnnn############',
      '####################       #############       ################################       ############',
      '####################       #############       ################################       ############',
    ],
  },
  // bonus3: the Hüpf-Höhle, behind the secret exit of 1-1 (two ferns on top of each other). Ferns over pits, a snail; no Glutfunken.
  {
    id: 'bonus3', name: 'Hüpf-Höhle', theme: 'cave', skills: W1_SKILLS,
    signs: [
      'Die Hüpf-Höhle! Spring auf die Farne und halte {jump} gedrückt: Du fliegst über jede Lücke.',
    ],
    map: [
      '##########################################################################################',
      '##########################################################################################',
      '',
      '',
      '                                                      oo',
      '                                                oo      o',
      '                    o                          o  o',
      '                   o o                                                oo',
      '                                                   j                  SS',
      '                                                   ##                 SS',
      '                j                            j     ##                 SS    AAAA',
      '                ##                           ##    ##                 SS',
      '                ##                           ##    ##                 SS',
      '  P  i          ##          m l     C        ##    ##         m   j   SS  m        h   G',
      '##############  ##      ##################   ##    ##     ################################',
      '##############  ##      ##################   ##    ##     ################################',
      '##############  ##      ##################   ##    ##     ################################',
    ],
  },
  // bonus4: the Lianen-Grotte, behind the secret exit of 1-3 (a lift to a rock). Planks and dry branches over pits; no Glutfunken.
  {
    id: 'bonus4', name: 'Lianen-Grotte', theme: 'cave', skills: W1_SKILLS,
    signs: [
      'Die Lianen-Grotte! Die Bretter fahren hin und her. Warte auf ein Brett und steig auf!',
    ],
    map: [
      '######################################################################################',
      '######################################################################################',
      '',
      '',
      '',
      '',
      '',
      '                                       ooo                            AAAA',
      '               oooo                   o   o               o  o  o',
      '',
      '  P  i                      m                     C m               m         h    G',
      '##############HH    ################HH        ########## LL LL LL ####################',
      '##############      ################          ##########          ####################',
      '##############      ################          ##########          ####################',
    ],
  },
];
