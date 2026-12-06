# Improvement plan: from prototype levels to a Super-Mario-World-like experience

Written after a review of world 1 (December 2026). The art style, the physics and the tooling are good; what holds the game back is
that every level is **one flat horizontal strip** with a **small cast** of enemies and **few memorable moments**. Three improvements,
in build order. Status is kept at the bottom of this file.

## 1. Shape and depth: levels that are places, not strips

Problem: ground is a flat 3-row slab with pits cut into it; height only comes from pillars and floating blocks; nothing is in front of
Rex; every level is about 14 rows tall, so there is no room for a high route.

| Piece | What | Where |
|---|---|---|
| **Slopes** `/` `\` | 45° one-tile slopes (up to the right / up to the left). Rex and walkers run up and down smoothly (`slopeSurf`, step tolerance in `moveBody`); snowballs roll down them; **ducking on a slope slides Rex downhill** (Rutschen: speed and a swoosh, a shortcut for good players). Drawn as grass-capped dirt wedges that join the ground. | `js/world.js`, `js/play.js`, `js/draw.js` |
| **Foreground layer** | A cached layer of leaves and fern fronds in front of Rex (parallax faster than the ground), per look, plus walk-behind foreground bushes `z` that fade out while Rex stands in them (a secret can hide there). | `js/looks.js`, `js/draw.js` |
| **Layered routes** | Taller maps (5 extra rows on top) with a **high route** over the hills: amber trail, a Glutfunke, reached by a running jump, a fern bounce or the slope slide. The low route stays the easy main path. | `js/levels.js` |
| **Hills** | The flat stretches of 1-1, 1-2, 1-3 and 1-4 get rolling hills, valleys and cliffs. 1-2 (Farn-Hügel) becomes real hills with slopes the snowballs roll down. | `js/levels.js` |

Rules: slopes are always walkable without a jump; a slope never ends in a wall of height 1 that a standing jump cannot clear; a slope
tile needs ground under it (`#` fill); the high route is never required.

## 2. A bigger cast with different rules

Problem: four enemies, all "walk back and forth, stomp or avoid"; the only thing that changes behaviour is the roar.

| Enemy | Char | Rule |
|---|---|---|
| **Riesenschnecke** (giant snail, `ENEMY.snail`) | `l` | Walks slowly. A stomp pulls it into its shell. An idle **shell can be kicked** (touch it from the side): it slides fast, turns at walls, **knocks over every enemy it hits** (a chain pays more amber each time) and never hurts Rex (kid-friendly); a stomp stops it. A tool, like Mario's shell. |
| **Stachel-Igel** (hedgehog, `ENEMY.hog`) | `d` | Walks, **cannot be stomped** (the stomp hurts and bounces Rex). Fireballs, a kicked shell, the Stampfer landing next to it (stun, then it is stompable) and the roar (stun) beat it. Makes the player use the toolbox instead of the jump button. |
| **Schnappfarn** (snapping plant, `ENEMY.plant`) | `p` | Grows out of the ground cell: hidden, rises, snaps, hides. Not stompable; fireballs and shells kill it. Never rises while Rex stands next to it. Timed, so you jump over it when it is down. |

Each new enemy: entry in `ENEMY` and `ENEMY_CHARS`, movement in `updateEnemies`, drawing in `drawEnemies`, a rule in the level bot,
the character in the map check, and a signpost or helper before its first appearance (introduce safely).

Power-ups: the existing three (Glut-Ei, Chili, Feder) stay; the kickable shell and the slope slide are the new movement tools.
A cape-like power-up was considered and dropped for now (the run button already means fire; a second use of it would make accidental
attacks when starting to run).

## 3. Memorable levels: set pieces, secrets and a reward loop

| Piece | What |
|---|---|
| **Crumbling ground** (`def.collapse = { from, to }`) | A new set piece next to the snowball chase and the rising water: when Rex passes `from`, the ground starts to crack and falls away tile by tile behind him in a wave that is a bit slower than Rex runs; shake, dust, rumble, a warning toast. Respawn resets it. Used for the final sprint of 1-1. |
| **Goal bar** | A bar slides up and down on the goal gate (Mario's goal tape). Crossing it high pays up to 5 bonus amber and a "Volltreffer!" pop. Never part of the amber total (it is a bonus). |
| **Secret exit** (`R` tile) | A second goal hidden on the high route of one level. Finishing through it marks `save.secret[id]` and opens a **bonus plate** on the map that branches off the main path (a short bonus level with its own look, music and card). The map shows a key-hole until then. |
| **Juice** | Stomp chains show a counter that grows, amber pickups sparkle in a trail, landing dust and a slow-mo flash on the last hit are already there for the boss: add small screen freezes for a shell strike and a goal-bar hit. |
| **Pacing** | Checkpoint before every set piece, rest after it (see DESIGN.md section 6). |

## Build order
1. Docs (this file).
2. Slopes in the world, player, enemies, drawing, tests, level bot.
3. Foreground layer and `z`.
4. New enemies (snail and shell, hedgehog, snapping plant) with tests and a bot rule.
5. Level rework: hills, a high route and the new enemies in 1-1 to 1-4; keep the bot passing.
6. Crumbling ground, goal bar, secret exit and bonus plate, juice.
7. Update CLAUDE.md, DESIGN.md and WORLD1.md, run the whole suite.

## Status
Done (all tests green, `npm test`): slopes with sliding, the foreground layer and `z` bushes, snail/shell, hedgehog and snapping fern with bot rules, taller maps with hills for 1-1, 1-2 and 1-4, crumbling ground (end of 1-1), the goal bar, the secret exit in 1-2 and the bonus plate `bonus1` with its map branch, `save.secret`.

Second round: 1-3 and the fortress got hills and critters, juice (amber flies to the counter, chain pill, shell shake), a second secret exit in 1-4 with the bonus plate `bonus2`. Found and fixed on the way: the camera was pinned to (0,0) until a tile sprite had been drawn, so a level with no tile at its top left showed only sky when started first.

Third round: secret exits in 1-1 (two stacked ferns) and 1-3 (a lift) with the bonus plates `bonus3` (Hüpf-Höhle) and `bonus4` (Lianen-Grotte); a snapping fern in the fortress corridor. My earlier claim that the bot could not pass a fern "next to a pit" was wrong: the corridor end is only a drop to the flooded floor. The real cause was the bot's tower entry (see CLAUDE.md, Testing pitfalls), so the bot was left as it is and the fern was moved off the corridor lip.

Not done / deferred:
- The cape power-up (dropped on purpose, see above).
- The fortress has one small hill, a hedgehog and a fern only; 1-3 stays a canopy level with one hill at the end.
- The fortress has no secret exit (its boss fight is the finale).
- Everything here is untested by a child yet: tune the numbers in `MOVES`, `SHELL`, `COLLAPSE`, `GOALBAR` after play-testing with Oli and Fabio.

## Second review (December 2026): enemies, density, stakes

The first round added shapes and critters; playing it still felt "rough, too simple, boring enemies". Findings and what was done:

1. **Enemies only patrolled.** Raptor, wētā and ptero now sense Rex and attack after a telegraph (charge, hop-chase, swoop), plus two new kinds: the **shield beetle** (needs the Stampfer) and the **frost spitter** (lobs ice, dodged with a jump or a step). Raptors and wētās are bigger on screen. See CLAUDE.md "Enemies that think".
2. **Too little to do between the set pieces.** Not the length (a level is 30-60 s of running) but the density: ~20 new encounters in 1-1 to 1-4 (mixed kinds, a flyer over flat stretches, the last stretch of 1-3 as a gauntlet). The bot test did not play 1-2 at all (it took the secret exit at tile 28); the bot now ignores `R`.
3. **Moves were decorative, nothing was at stake.** 1-3 ends in a hollow trunk that must be crawled through (duck), the beetle rewards the Stampfer, and every level has three **medals** (no hit, all amber, all Glutfunken) on the results card and the map. Falling still costs nothing and there is still no game over.

Third round (move gates): the Stampfer plug in 1-1 (brittle floor in front of a tall wall, crawl corridor, shaft) and the ice door with a fire bowl `T` in 1-2. The bowl is the answer to the softlock problem (a used Chili block cannot be used twice): fire is always one touch away. The bot learned both (`plugBot`, `fireBot`).

Not done: shorter levels (nothing was cut; secret exits and set pieces depend on the columns), mid-boss fights per level, any child play-testing of the new numbers (`ENEMY.*` tele/charge/dive times, `SPIT`).

## Third review (December 2026): verbs

The levels had shape, cast and set pieces; what still separated the game from the classics was the **verb set**. Rex could only touch
the world with his feet (stomp, slide, Stampfer) and fire. Two verbs were added, both on the run button, so they need no new button:

1. **Packen und Werfen (carry and throw).** Run held + side touch on an idle shell or a dizzy critter grabs it; letting go throws it,
   down + letting go sets it down. Carried and thrown things knock over enemies (two tumble, amber), and a thrown thing bumps the block
   it hits (amber, switch, brittle). This turns the roar and the Stampfer stun from "make it harmless" into "make it a weapon", and
   makes the snail shell a real tool. Taught by the snail signs in 1-2 and 1-4 and by a one-time tip after the first roar that
   dizzies a grabbable critter.
2. **Volldampf (sprint meter).** Running flat out on flat ground for about a second fills a five-arrow meter; full = faster and a
   jump about one tile higher (6 instead of 5). A skill-expression layer for every level: good players flow faster and reach
   higher. Taught at the crumbling-ground sprint of 1-1. The main path never needs it (the bot plays without it).

Then the spots built around them, each pinned by a test in `tests/carry.spec.js`:
3. **Farntopf** (`J`): a bounce fern in a clay pot that Rex carries (run held) and sets down where he wants to go up: the fern idea
   of the world, turned into a tool. 1-2 starts with one under a high stone ledge with amber (an amber trail points up at it).
4. **Crack in the cannon block** (1-2): its face is a bright stone at ground height with an amber crawl tunnel behind it. Only a kicked
   or thrown shell breaks it, so throwing the snail's shell from the hill clears the plain of enemies and opens the crack in one go.
5. **Volldampf island** (1-1): a stone island with amber past the 13-tile runway block after the crumbling-ground sprint, reached
   only by a Volldampf double jump; the amber arc over the gap is the trail to it.

Next: play-test the numbers (`SPRINT`, `CARRY`, `POT`) with Oli; more spots of this kind in 1-3, 1-4 and the bonus caves (a shell
thrown at a switch across a pit, a pot carried onto a moving plank).

## Fourth review (December 2026): the art, read by a player

A pass over every level, the caves, the fortress, the boss arena and the map, asking of each picture "what does a 10-year-old think
this is?". The style holds up (clean ink outlines, a look per level, good amber glow, telegraphed enemies). The trouble was where the
art **told the player something false**:

1. **Fake hazards on the walk line (fixed).** Ice crystals along the fortress floor, stalagmites and crystal clusters in every cave,
   dinosaur ribs and fallen logs in the jungle all stood exactly where Rex walks, drawn as spikes or obstacles. The game teaches
   "spikes hurt" (the hedgehog, Zack's icicles) and has no spike tiles, so a careful child jumps over decoration. They now stand on a
   back plane behind the grass lip, smaller and hazed (`BACK_PROPS`, `drawBackProps`); decor icicles are gone from the boss arena where
   real ones fall.
2. **Pits looked like shallow dips (fixed).** A gap showed the parallax layers below it: the fern bed and hills read as a green floor
   one step down. Every gap open to the bottom now fades into the dark (`drawPits`), so "deadly" and "a step down" look different.
   In the canopy level this also finally sells the height.
3. **The boss gate looked like a ladder (fixed).** Two wooden posts with bright grey bands every half tile: once shut it was a
   six-tile ladder next to the player, in the one room the player cannot leave. It is an iron portcullis now (heavy bars, dark straps behind).

4. **Fortress platforms melted into the wall (fixed).** Grey stone in front of a grey stone wall, the same hue and brightness. The
   fortress ground is now warm masonry (`FORT_GROUND`) with a snow cap on the walking surface, and every solid tile casts a soft
   shadow onto the wall (`drawTileShadow`), so the play layer stands in front of the castle instead of being painted on it.

Seen and left for later (smaller, or style rather than gameplay):
- The ground cross-section is the same three flat dirt bands everywhere; cliffs have no overhangs, roots or edge variation.
- The checkpoint is a plain flag (it does turn green when reached; redrawn in the fifth review); the signposts are a generic "?"
  board; two of them stand a tile apart in 1-4.
- The level-name banner lingers over the play area for a few seconds and draws over amber.
- Decor icicles under frozen jungle ledges still look like the boss's falling icicles (harmless, but the same shape).

## Fifth review (December 2026): the art, read by a game designer

A second pass over every level, cave, the fortress and the map, this time asking "does the picture help the player make the next
decision?" (where do I land, is this safe, is this a save point, will this hold me?). The style is consistent and charming; the
weak spots were three pieces of art that carry gameplay information and did not deliver it:

1. **Rex had no shadow in the air (fixed).** Every ground enemy casts a contact shadow, the hero did not, so landings on movers,
   dry branches, the Stampfer plug, switch blocks and enemies had to be guessed from Rex's feet alone. In the air a shadow now lies on
   the first floor below him (ground, bridge, slope, moving plank), smaller and lighter the higher he is (`drawLandShadow`,
   `landingY`, `LANDSHADOW`); over a pit there is none, which is a warning of its own. During a Stampfer it turns into a pulsing
   target ring, so the pound is aimed instead of hoped for.
2. **The checkpoint looked like decoration (fixed).** A pale flag in the same off-white as the clouds, the snow and the fortress wall,
   and "reached" was only a colour swap. It is now a landmark: a flag on a stone cairn, a rust flag at half-mast with a dino track
   while it waits, and on reaching it the flag runs up the pole with an overshoot, turns green with a golden track, the knob glows
   and flashes (`CPFLAG`, `c.at`). "Saved" now reads from across the screen.
3. **The dry branch looked like a solid bench (fixed).** A smooth pale board on two struts, in the same wood family as the movers and
   bridges: nothing said "this falls". It is now a dead, grey-brown log with snapped pale ends, peeling bark, a twig with dry leaves
   and a crack in the middle (`drawBranch`, `BRANCH`); stood on, it sags at the crack while bark crumbles off underneath, then snaps
   into two halves that tumble apart with splinters. The player learns to keep moving from the art alone.

Then the rest of the list (fixed):
- **Fossils looked like pickups.** The "amber with a bug" fossil was the orange of the collectible amber, at reachable height in the
  cliffs. All fossils are now imprints in a pale and a dark tone of the dirt itself (no ink outline, no shine) and the amber is a dull
  brown inlay (`paintFossil`).
- **Ground bands stair-stepped.** Each tile now fades into the band below it, and under a slope (and in the slope tile) the bands run
  parallel to the slope (`bandFill`, `slopeAbove`), so hills read as one mass instead of a patchwork of 48 px blocks.
- **The chase snowball read as a disc.** It has its own drawing now (`drawGiantSnowball`): fixed sphere shading with a core shadow,
  a lumpy silhouette, packed clumps and rolled-up stones that turn with it, branches, snow spraying up at the ground and speed arcs.
- **The sign hint covered the lesson.** The hint is a wooden speech bubble above the sign or helper that talks (`signBubble`,
  `SIGNBUBBLE`), below the HUD, with its tail on the sign: the ground in front of Rex (the brittle plug in 1-1) stays visible, and the
  touch buttons at the bottom are no longer crowded. The three signs at the 1-1 Stampfer wall stay: each stands right before its move.
- **The snow raptor vanished against the frost.** It is a mid-tone ice blue with dark slate stripes and bright blue feathers now.
- **Decor icicles looked like Zack's.** They are short, round-tipped drips in threes (a melting drop now and then), and none hang
  over a floor 1-2 rows below, so no tunnel or low passage has "spikes" over Rex's head.

## Sixth review (December 2026): gameplay too easy, predictable, boring

Measured before changing anything: the level bot (run right, jump at walls, gaps and anything in front) finished 1-1 to 1-4 in
30-40 s each with 0-2 hits of 3 hearts and no falls, even with the roar switched off. In 1-2 only 9 of 244 columns were pits.
The levels had all the toolbox pieces, but the main path did not ask for them: long flat stretches with the enemies in single file
(1-4 cols 55-145, 1-2 cols 33-67, 1-1 cols 80-130, 1-3's whole forest floor), a canopy crossed by jumping trunk to trunk (the planks
were optional), a chase over flat ground, and nothing at stake (a fall cost nothing, out of hearts cost nothing).

What changed:
1. **Stakes.** A fall costs a heart; running out of hearts puts the loose amber collected since the checkpoint back in its place.
   Still no game over, and the medals are unchanged.
2. **Timed switches (1-4).** The switch turns blue for 6 s and flips back by itself, with ticks, blinking blocks and a clock. Switch
   puzzles became races ("when?" instead of "where?"). 1-4 is rebuilt around them: a safe intro wall, a long bridge with a blue stair to
   a Glutfunke, a race with a raptor penned behind the wall it opens, a bowling alley for the snail shell, the floor switch with blue
   islands, and a last race under a spitter.
3. **Sections that ask for the level's idea.** 1-2: a snowball hill (balls roll down the slope Rex climbs, a raptor in the valley for
   a slide) and a real downhill chase (plateau, slope, pits, a hill, a cannon firing from ahead). 1-3: the forest floor is a gauntlet:
   a pit only the plank crosses, a spitter lobbing at the rider, dry branches over a second pit. 1-1: a pit too wide to jump with a
   fern at its bottom.
4. **Livelier enemies.** Raptors walk and charge faster and rest less, wētās hop more often and see further, pteros swoop again sooner,
   spitters fire more often, hedgehogs and beetles walk faster, cannons fire more often. Telegraphs stay readable (0.5 s and more).
   Found on the way: a wētā could hop off a ledge when the edge was within one hop (`hopSafe` now checks the landing spot), and the
   fortress tower entry needed a jump at an exact spot (a stone step now).

After: the bot takes 0-3 hits per level (from the things placed to hit it: snowballs on the hill and in the chase, the spitter, the
ptero), and without the roar it gets knocked out in 1-2 and 1-4. Not done: the 1-3 canopy can still be crossed trunk to trunk; tune
`switchTime`, `ENEMY` and the new gaps after play-testing with Oli and Fabio.
