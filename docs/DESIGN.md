# Level design: what makes a platformer fun

The checklist for every level and world. Written after the first pass of world 1 turned out "too easy, simplistic and boring": the main path only needed running and jumping, nothing moved, nothing was hidden. Read this before designing or reviewing a level.

## 1. One idea per level, in four steps
Every level is built around **one** idea (a mechanic, an enemy, a terrain feature) and plays it through:
1. **Introduce:** the idea alone, where a mistake costs nothing (no pit, no enemy).
2. **Develop:** the same idea a bit harder (wider, faster, higher, more of it).
3. **Twist:** combine it with something else or turn it around (the spring under an enemy, the platform that falls instead of moving).
4. **Test:** a final, harder stretch that asks for everything the level taught, just before the goal.

When the idea is used up, the level ends. A level that is a mix of unrelated obstacles feels flat.

## 2. The level moves
Static terrain only asks "can you reach it?". Moving and reacting terrain asks "**when**?", and timing is where the fun is: moving and falling platforms, lifts, springs, switches that change the level, things that roll at you, water that rises, something big that chases you. Each world adds its own (geysers, tides, avalanches, slippery ice).

## 3. Enemies make the space interesting
- An enemy is interesting because of **where** it stands: on a moving platform, under a spring, guarding a landing.
- Two simple enemies in the right spots beat one tough enemy on flat ground.
- The best enemies become tools: a snowball that knocks out a raptor, a stomp that bounces you to a high ledge. Rex can **carry and throw** idle shells and dizzy critters (run held), so a roar or a Stampfer stun turns the next enemy into a projectile, and a thrown shell bumps blocks and switches from the side. Place a shell or a dizzy-able critter where throwing it opens something.

Enemies **think**, not just patrol: they notice Rex, announce an attack (crouch, red glow, '!') and then commit to it, which gives the player a moment to react and the level designer a rhythm. A raptor that charges, a ptero that swoops and a spitter that lobs ice need different answers than "jump over". A shield beetle asks for the Stampfer, a hedgehog for fire, a slide or a roar.

Shape counts as much as content: hills and slopes make the ground a place (rolling downhill is a reward, a slope slide is a shortcut), a foreground layer puts leaves in front of Rex, and a second route over the top (amber trail, bounce fern, running jump) gives good players something to find. Critters change the rules: a snail shell is a weapon, a hedgehog cannot be stomped, a snapping fern is timed.

## 4. An easy main path, hard and hidden extras
- A child reaches the goal. The **extras** are for mastery and curiosity.
- **3 Glutfunken per level:** one visible but tricky, one that needs skill, one hidden. Saved per level, shown on the map, so a level is worth playing again.
- A **secret exit** (`R`) hides on the high route of one level and opens a bonus plate on the map; the goal bar pays a few bonus amber for a well-timed finish.
- Secrets: hidden blocks, walls you can walk through, a stump to a side area, a route over the top. A secret should be hinted (a coin trail, a crack, a sound), never pure luck.

## 5. Reward playing well
Each level has three **medals**: no hit and no fall, all amber, all Glutfunken. They never block anything; they are what a good player comes back for.
Speed and skill pay: **Volldampf** (a long flat runway fills the sprint meter: faster, about one tile higher) reaches what a normal running jump cannot, a running jump that reaches a shortcut, stomp chains that pay amber, a Glutfunke at the end of a risky route. A good player moves faster and with more style than a beginner on the same level.

## 6. Rhythm and set pieces
- Tension, then rest: a hard stretch is followed by a calm one, often with a checkpoint.
- Every world has "wow" moments: a chase, a collapse (the ground crumbles behind Rex), a climb while water rises.
- Every level should look and sound a bit different from its neighbours.

## 7. Feel
Sound for every action, music per world, small reactions everywhere, a camera that shows what is coming. Never a blind jump.

## Rules that stay
- The main path never needs a move the player has not been taught, and every new thing is introduced safely (step 1 above).
- No game over: hearts refill at the checkpoint. A fall costs a heart, and running out of hearts puts the amber collected since the checkpoint back in its place: losing costs something, but never progress.
- The level bot in `tests/levels.spec.js` must still finish every level. Teach it the new mechanic rather than designing the mechanic away.
