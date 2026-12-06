# World 1: Farn-Dschungel (level plan)

The first world, built as a vertical slice: levels, enemies, boss and art finished together, so it sets the bar for every later world. Story background: [STORY.md](STORY.md), world 1. Everything here is a draft to play-test with Oli and Fabio.

## Map
A world map (`scene = 'map'`, `js/map.js`) replaces the old start straight into the level. Rex walks along a path between stone plates; a plate opens when the one before it is finished. The Übungs-Pfad stays on the map as an optional side plate ("Übung") at the start.

Second pass (after the first pass was "too easy and boring"): every level is built around **one** idea in four steps, introduce, develop, twist, test (see [DESIGN.md](DESIGN.md)), and hides **3 Glutfunken** (one visible but tricky, one that needs skill, one secret).

| Plate | Level | One idea | Introduce → develop → twist → test | Glutfunken |
|---|---|---|---|---|
| Übung | Übungs-Pfad | every move once, with signposts | (unchanged) | none |
| 1-1 | Kauri-Wald | bounce ferns (`j`) | a fern under an amber column → 8-high walls, a fern on a pillar → hidden blocks, Stampfer on a fern, a wētā by a fern, a pit too wide to jump with a fern on a stone at its bottom (drop on it, bounce to the high ledge across) → a chain of three ferns over a long pit. Opa Tua gives the Glut-Ei; the Krallenkönig runs off at the goal | high on a ledge; on top of a fern bounce; in a pocket behind a `W` wall |
| 1-2 | Farn-Hügel | Frostzahn's snowballs (`s`) | a cannon on a hilltop rolls balls down the slope Rex climbs, a raptor waits in the valley for a slide → climbing steps against the balls → the balls bowl over raptors → from a high plateau the giant snowball chases Rex downhill over pits and a hill while a cannon ahead fires at him (`chase`) | above a high step; above hidden blocks; mid-chase |
| 1-3 | Baumkronen | moving and falling platforms (`H`, `V`, `L`) | a plank over a shallow ditch, a lift → planks across canopy gaps, a second lift → dry branches that drop, a plank that ends at branches → on the floor: a pit too wide to jump that only the plank crosses (a spitter lobs ice at the rider), dry branches over a second pit, the trunk tunnel | on a high branch; on hidden blocks over the sign trunk; behind a `W` wall |
| 1-4 | Weka-Wiese | timed switch blocks (`X`, `N`, `n`, `switchTime: 6`) | a red wall (nothing to fall into) → a 12-wide blue bridge with a blue stair to a Glutfunke, then a race through two walls with a raptor penned behind the first → a switch in the floor (Stampfer), then blue islands over a long pit → the last race under a spitter. A snail in front of a row of critters (a bowling alley); wekas steal amber; the stump leads to a shortcut cave | on a blue stair over the first bridge (only while the clock runs); in the cave under brittle blocks; behind a `W` wall |
| 1-F | Farn-Festung | climb the flooding tower, then the boss | corridor, then tower steps while icy water rises (`rise`), checkpoints on the way → arena: Frost-Raptor Zack; in his second phase bridges appear (`e`) | through a `W` hole in the roof; two on the tower climb |

Rules from CLAUDE.md still hold for every level: the main path needs only running, jumping, the double jump and the taught gadgets (bouncing, bumping or stomping a switch); ducking, the roar and the stumps lead to extras. Every new thing gets a signpost (or a helper animal that talks) before it, in a spot where a mistake costs nothing.

## Third pass: shape, new critters and a secret
See [IMPROVEMENTS.md](IMPROVEMENTS.md). 1-1, 1-2, 1-4 got taller maps with hills and slopes (1-2's snowballs roll down them), 1-1 ends in a crumbling-ground sprint (`collapse`), 1-2 hides a secret exit `R` on a high ledge behind hidden blocks that leads to the bonus plate **Glühwurm-Grotte** (`bonus1`, a cave of amber and slides, no Glutfunken). New critters: snail (`l`) in 1-2 and 1-4, hedgehog (`d`) in 1-1 and 1-4, snapping fern (`p`) in 1-1 and 1-4. 1-3 got a snail on the first ground and a hill with a snail and a hedgehog before the goal (`Kronen-Abfahrt`); the fortress corridor got a small hill and a hedgehog (no snapping fern: the bot could not pass it next to the pit) and a stone step that keeps the hedgehog away from the secret shaft. 1-1 hides a secret exit behind two stacked bounce ferns (bonus plate `bonus3`, Hüpf-Höhle), 1-3 behind a lift that carries Rex up to a rock (`bonus4`, Lianen-Grotte); the fortress corridor got a snapping fern at the foot of the hill. 1-4 hides a second secret exit (a bounce fern throws Rex to a high ledge with `R`) that opens the bonus plate `bonus2`, the Weka-Schatzkammer.

## Fourth pass: verbs
Carry and throw, Volldampf and the Farntopf (see [IMPROVEMENTS.md](IMPROVEMENTS.md), third review). 1-1: the Volldampf sign at the crumbling ground and a stone island past the runway block that only a sprint double jump reaches. 1-2: a Farntopf at the start under a high ledge, the snail sign teaches grabbing, and the cannon block hides an amber tunnel behind a bright stone that only a thrown shell breaks. 1-4: the snail sign teaches grabbing the shell.

## Enemies
- **Wētā** (exists): hops, stompable.
- **Snow raptor** (exists): patrols, turns at edges.
- **Frost ptero** (exists): flies back and forth, never over a jump the main path needs.
- **Weka** (new, harmless): a brown flightless bird. It walks about; when it touches Rex it grabs up to 3 amber (no heart lost) and flees, a bit slower than Rex runs, turning at walls and edges. A stomp, a fireball or a roar plus a stomp gets the amber back plus one extra. If Rex has no amber, it just bumps him off.

## Boss: Frost-Raptor Zack
A big snow raptor in a closed arena. Rex can move freely; the gates close behind him when he walks in and open on the far side when Zack is beaten.

Pattern (every attack is announced first: red glow, "!" and a warning sound, as in Dino-Advent):
1. **Phase 1 (3 hits left):** Zack crouches, then charges across the arena and crashes into the wall. He is dizzy for a moment: jump on his head.
2. **Phase 2 (2 left):** wooden bridges appear in the arena; faster charges, and a leap towards Rex (watch his shadow, step aside or up onto a bridge).
3. **Phase 3 (1 left):** after each crash icicles fall from the ceiling, each one marked by a shadow on the floor first.

Fabio's roar and fireballs make Zack dizzy too (a way in for the younger player, never required). Touching him while he is dizzy does no harm. After a hit he walks back to his spot before the next attack. When Rex runs out of hearts he comes back at the checkpoint in front of the arena and Zack keeps the hits he already took. When Zack falls, the Glutstein drops; picking it up opens the far gate to the goal.

## Helpers who talk
Signposts can be animals: `u` is Opa Tua (tuatara) and `q` is Kiwi. They work like signposts (their text comes from the level's `signs` list) but are drawn as the animal.

## Art for this world
- Kauri trunk tiles (`K`): thick grey-brown bark columns that platforms hang between.
- Fortress look (`theme: 'fort'`): mossy grey stone ground, darker sky, stone pillars in the backdrop.
- Boss gate tiles (`D`): wooden portcullis.
- Toolbox art (`js/gadgets.js`): planks and lifts on vines, dry branches, the bounce fern (koru under a leaf pad), switch blocks with a red/blue gem and dashed ghost outlines, Glutfunken (glowing ember stars), Frostzahn's ice cannon, the giant snowball, the icy water.

## Later (not in this step)
the {baby}'s secret exits, the fact card for the Dino-Buch. Done (see `js/story.js`): the intro card, the frost, a first-visit card before every plate (a hint for its idea), the Krallenkönig card after 1-1 and the thaw after the boss.
