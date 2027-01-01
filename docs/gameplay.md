# How the game works

This describes the rules. The exact numbers are in [`src/tuning.ts`](../src/tuning.ts) and [`src/data/`](../src/data).

## A run

A run is one act. Defeating the boss of an act opens the next one, or after act 2 [the last train](#the-last-train), and the player then chooses where to go before every run. Every run starts at level 1.

| Act | Name                 | Maps | Camp        | Boss                   |
| --- | -------------------- | ---- | ----------- | ---------------------- |
| 1   | The Drowned Causeway | 4    | After map 3 | The Drowned Bellringer |
| 2   | The Bellmetal Mines  | 4    | After map 2 | The Foreman            |

Act 1 begins with the last flame coming down to the player. A dodge skips it. The first time, a few words follow that say where to bring it. In practice they always do.

This is act 1:

```mermaid
flowchart LR
  map1[Map 1] --> map2[Map 2] --> map3[Map 3] --> camp[Camp] --> map4[Map 4] --> boss[Boss]
```

Before maps 2 to 4 the player chooses one of three routes. Each leads to a different place, and has a **curse** and a **boon** that last for that map only.

Winning brings back all of the gold, and dying or giving up half of it. It has to be spent before the next full run begins: what is left then is lost. That way one long run is worth more than many short ones.

Gold from farther away is worth more at home: 150% from act 2, and 200% from act 3. A golden stamp says so on the act's card and on the result screen. Act 1 and the last train pay 100%. At the camp, a coin buys the same everywhere.

## Classes

Before a run, the player chooses who they are. Classes look different, but play by the same rules: the only difference is the power they begin with. It is always part of an evolution.

| Class       | Begins with      | Part of        | Price | Plays         |
| ----------- | ---------------- | -------------- | ----- | ------------- |
| Lamplighter | Ember bolt       | Comets         | Free  | Every act     |
| Reaper      | Circling scythes | Reaper's wheel | 650   | Every act     |
| Winterling  | Frost pulse      | Glass winter   | 650   | Every act     |
| Ringer      | Falling bells    | Storm bells    | 950   | Every act     |
| Sapper      | Powder kegs      | Chain blast    | 1450  | Act 2 onwards |
| Delver      | Pickaxes         | Lightning rods | 1450  | Act 2 onwards |
| Canary      | Lantern          | Will-o'-wisps  | 1450  | Act 2 onwards |

Those from the mines can only be bought once act 2 is open. Their powers do not exist in act 1, so they do not go there.

A class is bought with gold, once, and stays unlocked for good.

## Keepsakes

Keepsakes are permanent passives that change a rule instead of raising a number. They belong to the player, not to a class, and one comes along on every run.

**A ticket** unlocks one. The first ride to the end of the line, on [the last train](#the-last-train), gives the only ticket there is so far, so the player has to choose one of the twelve for good. Practice earns no ticket, but every keepsake is free to try there: choose them under Cheats on the start screen.

**Gold** improves them twice, for 4,000 and 12,000.

| Keepsake       | What it changes                                                                                          | At rank 1, 2 and 3                                |
| -------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Stowaway       | The ghost of another class follows the player and fights with its own power                              | It gains a rank every 6, 4 or 3 levels            |
| Loaded dice    | Every choice of a power or a stat can be exchanged                                                       | Once, twice or 3 times                            |
| Perfect timing | A dodge through an attack makes every power ready at once                                                | Every 6, 4 or 2 seconds                           |
| Sixth finger   | From act 2 on, the player can carry one more power                                                       | Evolving takes rank 6; rank 5 again; and a second |
| Cracked bell   | Far more damage, but half the health                                                                     | 75%, 90% or 110% more                             |
| Lodestone      | When the last of an elite pack falls, everything on the ground flies to the player, and its XP grows     | 10%, 25% or 40% more XP                           |
| Red whistle    | Every kill makes powers recharge 1% faster, until there is none for 2 seconds                            | Up to 25%, 35% or 45%                             |
| Hourglass      | A hit that leaves the player below 40% health almost stops monsters for 3 seconds                        | Every 40, 30 or 20 seconds                        |
| Ram's horn     | A dodge throws aside, stuns and hurts everyone in its way                                                | 24, 36 or 52 damage, scaled to the point in a run |
| Fat purse      | The gold the player carries adds damage, up to 75%                                                       | 1% for every 80, 60 or 40 gold                    |
| Wanted poster  | Every elite pack has one more modifier, but drops more items, all yellow                                 | 2.5, 3 or 4 times as often                        |
| Wool blanket   | Healing that is not needed becomes a shield, which is lost before health. The camp's pool does not count | Up to 20%, 30% or 40% of the player's health      |

## On a map

- **The path** winds from the start to the exit. The arrow points to the next goal.
- **Gates** close it off in four places. Each is guarded by a pack of elites. Killing them opens the gate and grants a level. On the last map, the fourth gate leads into the boss arena.
- **Shrines** stand in nooks beside the path. Standing on one calls an elite pack that carries double gold and a better chance of rare items.
- **Lingering** has a price: after a while without progress, the drowned rise from the water.

Every place plays differently. These are the ones in the mines:

| Place         | What makes it different                                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------------------- |
| The First Dig | Narrow tunnels between wide caverns                                                                              |
| Shaft Nine    | Thin walkways with sharp turns, and little room to dodge                                                         |
| The Choir     | Wide halls where crystals stop orbs. Ambushes come from behind about as often as from ahead                      |
| The Smelter   | Channels across the path fill with molten metal on a rhythm. They glow before they do, and burn monsters as well |

## Getting stronger

**Levels** come from XP and from opened gates. Even levels offer powers and odd ones offer stats. A badly hurt player may heal instead of taking a power.

**Powers** fire by themselves and go up to rank 8. At rank 5, some can **evolve** if the player also owns their partner. This has to be [unlocked](#what-bosses-unlock) first, and the pause screen shows the recipes:

| Power            | Partner      | Evolution      | What changes                                                |
| ---------------- | ------------ | -------------- | ----------------------------------------------------------- |
| Ember bolt       | Burning wake | Comets         | Bolts leave burning ground wherever they fly                |
| Circling scythes | Censer smoke | Reaper's wheel | The scythes grow huge, and smoke drags monsters in          |
| Frost pulse      | Ember bolt   | Glass winter   | Monsters freeze, and shatter when they die frozen or slowed |
| Falling bells    | Arc chain    | Storm bells    | Every bell that lands sends out lightning                   |

Three powers only appear from act 2 on, and with them three more evolutions:

| Power       | What it does                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------- |
| Powder kegs | Stay behind the player, and blow up when a monster touches them                                   |
| Pickaxes    | Fly out and come back, and hit everyone on the way twice. On the way back they get behind shields |
| Lantern     | A light around the player, in which monsters burn a little and take more damage from everything   |

| Power        | Partner     | Evolution      | What changes                                                        |
| ------------ | ----------- | -------------- | ------------------------------------------------------------------- |
| Burning wake | Powder kegs | Chain blast    | Fire sets off kegs, whose blasts are bigger and leave more fire     |
| Arc chain    | Pickaxes    | Lightning rods | Pickaxes stick in the ground, and lightning jumps between them      |
| Censer smoke | Lantern     | Will-o'-wisps  | Three glowing clouds leave the smoke and hunt monsters on their own |

**The limit:** from act 2 on, a player can carry five powers. After that, only those are offered. Until they own a pair that can evolve, one of the choices always makes one, so that bad luck cannot rule out every evolution. Act 1 has no limit, because it only has seven powers.

**Items** come from elites and from gambling at the camp. There are four slots. Blue items have one bonus and yellow ones have two, and each item has one effect that changes how the player fights.

Five effects are only found from act 2 on:

| Item       | Effect                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------- |
| Ruthless   | Monsters that miss are stuck for twice as long, and take more damage while stuck or stunned |
| Blastproof | Blasts of powder carriers hurt the player less, or not at all, and monsters more            |
| Collapsing | The ground caves in where the player dodges from, which hurts and stuns                     |
| Gilded     | Ordinary monsters sometimes drop gold                                                       |
| Plated     | A plate blocks one hit completely, and comes back after a while                             |

**The pause screen** shows what all of this adds up to, next to the player's items and recipes.

**The camp** has a healing pool that works once, and a store that sells one power per visit, plus unknown items for as long as the gold lasts.

**Permanent upgrades** are bought with gold between runs. They are final: a refund would be a way to save up gold after all. The first two ranks of each cost 200 to 1,200. From the third on they cost 5,000 to 9,500, which is what farther places are for.

## Monsters

Grunts, runners, brutes and acolytes live in every act:

| Monster | What it does                                                             |
| ------- | ------------------------------------------------------------------------ |
| Grunt   | Walks at the player in crowds                                            |
| Runner  | Is fast, and leaps                                                       |
| Brute   | Is slow and tough, and leaps for a heavy slam                            |
| Acolyte | Keeps its distance and throws orbs, which scythes can cut out of the air |

The mines have four more, which ask for more than a good dodge:

| Monster        | What it does                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Digger         | Tunnels towards the player, where nothing can hit it, and bursts out of the ground                                              |
| Shieldbearer   | Blocks every hit from the front. It turns slowly, and its shield breaks after enough hits                                       |
| Lampkeeper     | Stays behind the others, who take about a third of the damage in the darkness of its lamp                                       |
| Powder carrier | Leaps at the player and blows up where it lands, which hurts monsters as well. If it is killed first, there is only a small pop |

Smoke, fire and bells that land right on a shieldbearer get past its shield.

Whatever is about to land is marked on the ground first. The color shows what it is: red for slams, teal for the boss's bells, light blue for frost, purple for a blink, and orange for powder. The leaps of runners are only marked faintly. A leap that misses leaves the monster stuck for a moment.

**Elites** come in blue packs and as single yellow ones. They have up to four modifiers: Burning, Freezing, Blinking and Leeching. There are three kinds of yellow ones:

| Yellow elite | Where               | What it does                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------ | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Brute        | Everywhere          | Leaps several times in a row, or teleports if it has Blinking. After a miss it is stuck                                                                                                                                                                                                                                                                                                                               |
| The Hauler   | Mines and the train | Throws a hook along a marked lane, which follows the player until just before the throw. It pulls them in for a heavy blow. A dodge breaks free                                                                                                                                                                                                                                                                       |
| The Twins    | The train           | Are tied together by a cord. They leap to both sides of the player at once and pull it tight along a marked line, where it burns. Every second time they then sweep it around in a marked circle, and are dizzy afterwards. In between they take turns to leap. They split their modifiers. When one falls, the other gets health back, all of the modifiers, and becomes furious: faster, and swinging the loose end |

If the Hauler misses, he is helpless for a moment. Then he pulls the hook back, and drags every ordinary monster in its way into one pile.

## The Drowned Bellringer

His health has three phases. No hit can skip one, and each new phase grants a level. He has five attacks:

- **Slam:** two or three leaps in a row, each of which sends out a shockwave with one safe gap. The gap is always somewhere the player can stand. From the second phase on, the last slam sends two.
- **Charge:** a run across the arena. If he hits a column, it breaks, and he is stunned and takes more damage.
- **Bells:** bells fall on marked spots, and he starts his next attack while they are still falling.
- **Orbs:** rings of orbs in every direction. The first has one aimed at the player, and the next fills its gaps.
- **Frost:** from the second phase on, he appears beside the player and bursts with frost.

## The Foreman

His fight has three phases as well. He has three attacks:

- **Drill:** two or three times in a row he tunnels after the player, where nothing can hit him, and bursts out of the floor. Every burst leaves a hole. Nobody can walk over one, but a dodge carries the player across. There is always a way around, and with too many holes the oldest is filled.
- **Charge:** a run across the arena. If a hole lies in his way, he falls in. He is stunned and takes more damage, and the hole is gone afterwards.
- **Rocks:** rocks fall on marked spots all over the arena, and he starts his next attack while they are still falling.

**His lamp** has to go out before anything really hurts him: while it burns, he takes 1% of the damage, and his health bar is purple. It casts a purple darkness, and everyone else in it takes about a third, as with a lampkeeper. It goes out for a few seconds if he falls into a hole, or if powder goes off in its light.

**Ironclads** are powder carriers in iron plates. Attacks pass right through them, and only their own blast kills them, so all that matters is where the player stands when one leaps. While the lamp burns there is always one on its way. It comes from behind him, so that its way to the player leads through the light.

**The floor** gets smaller at the start of the second and third phase. The outer ring glows for three seconds and then falls, with every monster on it.

## The last train

A ride through waves of monsters instead of maps: eleven waves, and then both bosses at once. It leaves once the Foreman has been defeated, and stands next to the acts as an interlude when the player chooses where to go. A ride is a run like any other. It begins at level 1 with permanent upgrades, keepsakes and a kept item, and has the powers, items and limit of five of act 2. A win brings back all of the gold and a loss half of it. Elites aboard carry less gold than elsewhere, so that a ride pays about as much as the mines. In practice, it can also begin at either station, or right at the bosses.

- **Waves** end when every monster is gone. Then the player is a magnet for about two seconds: everything on the ground flies to them, nothing can hurt them, and menus wait until it is over. Each wave gives a power to choose and 15% of your health.
- **Monsters** climb up at the edges, where dust shows them coming. Nobody can dig here, so there are no diggers.
- **Bends** slide everything to the outside after a warning. Ordinary monsters fall off, and leave their XP. Elites hold on, but are hurt and stunned. The Hauler hangs from his chain for three seconds, and takes twice the damage until he is back up. The edge hurts you too, so walk against the slide.
- **Low beams** sweep over the train from front to back. Dodge as one reaches you, or step aside if it only reaches over one half. They hit monsters as well.
- **Tunnels** are dark for about nine seconds. Only what glows can be seen: eyes, fire, the player's own powers, and every attack that is about to land. Monsters drop from the ceiling instead of climbing up at the edges.
- **The second train** comes once in waves 7, 8 and 11, with two packs and six groups of monsters, and docks for about half a minute. Planks connect both trains, so everyone can cross.
  - Some of its crew leap over, and where they land is marked. The others guard its cannon.
  - The cannon fires three shells at a time at a player on their own train. They are marked, and hurt monsters too. It cannot hit anyone who has crossed over.
  - Standing beside it for about two seconds blows it up. That hits everything nearby and gives a level, and the train leaves soon after.
  - It announces when it leaves. Then the planks turn red for four seconds. A player who is still aboard is thrown back and hurt. Elites leap back too, and ordinary monsters are carried off.
  - While it is there, there are no bends, beams or tunnels.
- **The fire** comes once, in wave 9. Flames spread over the last wagon for eleven seconds, and its coupling glows for the last three. Then the wagon falls behind for good. A player who is still on it is thrown forward and hurt, elites leap over, and ordinary monsters are carried off without a reward. The rest of the ride has two wagons.
- **Items:** the last pack of every second wave drops one for certain. All others have the usual chance.
- **Stations** after the fourth and the eighth wave are where the player chooses the way for the next stretch. The valley line gives back 40% of their health. The cliff line has 25% more monsters and far more trouble, but gives two powers after every wave.

### The end of the line

After wave 11 the train stops in the mountains, and the player steps off onto a round turntable in the snow. The Bellringer and the Foreman land on two sides of it. They have 2.4 times their usual health, since the player has the build of a whole ride. They call fewer helpers than alone, and walk around longer between attacks.

- **Lure one into the other.** A charge that hits the other boss stuns both for 2.6 seconds, and puts out the Foreman's lamp.
- **The Foreman's holes** stop the Bellringer's charge as well.
- **The floor** stays whole, unlike in the mines.
- **When one falls,** the other fights on alone, and the player gains a level. The ride is won when both have fallen. It does not count as beating act 1 or 2.

The waves are in [`src/data/waves.ts`](../src/data/waves.ts), and the numbers of bends and beams in [`src/world/twists.ts`](../src/world/twists.ts).

## The frozen sea

Act 3 opens once the last train has reached the end of its line. It always begins with the glacier, at level 1. Then come a map, the camp and one more map, each either the Waiting Fleet or the Unlit Road, and at last the frozen lake. The lake leads to the ship of 'One Eye' Gloom, the boss of the act.

### The glacier

It has six chambers and takes about three minutes. Monsters get stronger and more numerous with every chamber.

- **Choosing the way:** every chamber has two or three frozen gates at its far side. Each shows an encounter and the reward for it. The flame melts the one the player stands at, and the others are gone. Behind it the player melts a tunnel to the next chamber, and everything behind them freezes shut. From the second tunnel on, some of the crew are frozen into its walls, wake up as the player runs past, and follow them.
- **The flame thaws** whatever comes within its warm circle:
  - **Monsters** in ice break out after about a second. Nothing can hurt them before that, so everyone gets to fight back.
  - **Cannons** light their fuse as the player runs past, as soon as somebody is in their marked lane. A moment later they fire, and freeze again for nine seconds. Nobody ordinary in the lane survives. Elites lose half of the health they have left and are stunned, and an Icebreaker stops in the middle of its charge. The player is never hit.
- **Rewards** come once a chamber is clear: a yellow item, a power, two levels or gold, and in the last three chambers also healing. The Icebreaker at the end always gives back a quarter of health as well. Monsters leave nothing but XP.
- **The ice** in the middle of a chamber is a little faster and slippery. It holds everyone except for an Icebreaker.

| Encounter       | What waits there                                                                                                                                                                                    |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frozen crew     | Six groups in ice, and later a blue pack                                                                                                                                                            |
| Broadside       | The largest crowd, two cannons, and one or two blue packs                                                                                                                                           |
| Old grudge      | A yellow elite and a blue pack, and later two yellow elites                                                                                                                                         |
| Captain's chest | A chest that takes eleven seconds near the flame to melt. Until then monsters keep coming, and then they stay. Only the first 130 to 230 give XP. A blue pack comes along, and later a yellow elite |
| The Icebreaker  | Always the last one, with a blue pack                                                                                                                                                               |

**The crews of the frozen sea** come with the grunts, runners and brutes that the player knows:

- **Drifts** are small and die from almost anything, but leave a heap of snow. Heaps that lie close together slide into one, and with seven Drifts in it, a **giant** gets up after a warning. The flame melts heaps, and shrinks the giant, which anything else can hurt as well. A giant leaves no snow.
- **Snuffers** keep their distance and drink from the flame, which the player sees as light that runs from them to the Snuffer. The flame then reaches only 62% as far, and powers take up to 40% longer to recharge. Snuffers also raise their snuffer, and a moment later up to four wounded monsters around them are frozen again, elites and giants first. Each monster can only be frozen again once. The flame stops a Snuffer in the middle of it, and when one dies, everyone it froze is free.
- Once hardly anyone else is left, those who keep their distance come out.

**The Icebreaker,** a yellow elite, marks a lane and charges down it twice in a row, or three times in its own chamber. It crushes its own side as well as the player, and breaks the ice on its way. The open water hurts and slows the player and swallows ordinary monsters, until it freezes over after nine seconds. Against a wall the Icebreaker is stunned for longer.

The encounters are in [`src/data/encounters.ts`](../src/data/encounters.ts), and what the flame does in [`src/game/thawing.ts`](../src/game/thawing.ts).

### The Waiting Fleet

A graveyard of ships, and an ordinary map with gates, shrines and routes. The flame thaws things here as well, and Drifts, Snuffers and ice are the same as in the glacier. Unlike there, monsters drop gold and items.

- **Broken ships** stand on the path in two halves, with a narrow way between them. Six in ten still have a crew aboard, who jump down on both sides when the player comes close: seven on each, and sometimes a blue pack.
- **Cannons** are frozen beside every other ship, and one in front of every gate points at its guards. They work as in the glacier. Most of them point ahead, some back at those who follow.
- **Four in ten groups** that wait along the way are locked in ice. The player can wake them for their XP, or pass by.
- **Three elite packs** roam between two gates instead of two.

### The Unlit Road

It is night here, and seven dead lighthouses stand beside the road. The player sees about as far as their flame reaches, and whatever glows or is about to hit them can always be seen. The eyes of monsters who are awake shine in the dark.

- **A lighthouse catches fire** as the player runs past, and burns for good.
- **Its light** is as warm as the flame: snow melts and frozen monsters thaw in it. Snuffers cannot drink from a player who stands in it.
- **Its two beams** turn slowly, and burn every monster they touch. They reach farther than the light.
- **But everyone can see it.** A new light wakes all who sleep nearby, except for the guards of a gate. Four groups of nine come out of the dark, and most of the time an elite pack as well.

### The Last Water

The frozen lake, always the last map. It has no path and no gates: only ice, and Gloom's ship on the horizon, which gets larger as the player comes closer.

- **Something lives under the ice.** It follows the player as a shadow. Where they stay within a small circle for 3.4 seconds, the ice cracks in a ring, and 1.25 seconds later it comes up. It hurts the player and throws them clear, swallows ordinary monsters, and takes 30% of an elite's health.
- **The hunter,** an Icebreaker, comes after 15 seconds and follows the player everywhere. It can be beaten, but is back 38 seconds later, and leaves nothing behind. Water that it opens stays open for longer here.
- **Four islands** with stranded ships lie to both sides. A yellow elite and its guards sleep at each, and always leave a yellow item. Each has a cannon that points at them. A golden mark shows the way to islands that are still guarded.
- **The way aboard is frozen.** The player's flame melts it in eleven seconds, if they stay close. Meanwhile four waves come, one of them with elites, and the shadow does not let them stand still. Then they can board the ship.

On the whole frozen sea, everything hits 30% harder than elsewhere, except for fire.

### 'One Eye' Gloom

The boss of act 3, in three phases. The fight begins on the deck of Gloom's ship, which the player boards from the lake. In the first phase the captain is frozen to the wheel in the middle of it, and can turn, but not walk.

- **The ice** lets nothing through, and only the player's flame melts it, in 4.5 seconds close by. Whoever steps away loses nothing. Then it bursts, and everything hurts Gloom for 6 seconds, until the ice is back.
- **The eye** looks around, and follows whoever it sees. In its cold light the ice grows back, the flame is small and powers recharge slower. Up close the player can run around Gloom faster than it turns, and from far away they cannot. Twice while the ice melts, Gloom feels where the warmth comes from, and looks there after a short warning.
- **The anchor** sweeps a marked part of the deck, and **the cannons** fire across it in two volleys, the second one where there was room during the first. Both go to where the eye last saw the player, and hit the crew as well.
- **Darkness** leaks out with every burst, and the deck gets darker. Attacks always glow.

**In the second phase** Gloom tears loose from the wheel and walks after the player, or to where it last saw them. All of the above goes on, the ice takes a second longer to melt, and more comes with it:

- **Two Snuffers** guard the blind side and turn with it. They make the flame smaller and powers slower. New ones come 6 seconds after the last has fallen.
- **The thrown anchor** lands where the eye last saw the player. Then Gloom hauls it back along a marked lane, which goes on past Gloom to the blind side.
- **The whirl:** the eye narrows, arrows show which way it will turn, and it goes around once. Nobody can hide from it, only dodge through the light. It hurts, slows, and takes back a fifth of the thaw.

**In the third phase** the ship breaks loose, and everyone is thrown onto the open ice. Now the ship is what the player fights, with Gloom on its deck. It sails through the ice, turns slowly after the player, and never stops for long.

- **One side is lit, and the other is dark.** The ice around Gloom only melts while the player runs along the dark side, close to the hull. They are faster than the ship.
- **The cannons** shell the player for as long as the light is on them, often a little ahead of where they run.
- **The light changes sides** halfway through every melt, when Gloom feels the warmth, and every 6 to 11 seconds by surprise. It flickers for almost a second before. Then the player has to get around the ship.
- **The side slam:** a strip along the dark side is marked, and then the whole ship lurches into it.
- **The ram:** a lane ahead of the bow is marked, and then the ship goes full speed ahead. Whoever it hits is thrown aside. After that it is stuck in the ice for two seconds, and the player can catch up.
- **The anchor** is thrown and hauled back from here as well.

When Gloom falls, the darkness gets out: everything goes dark and shakes, and then it races back along the way the player came, and the empty ship drifts on. So far that changes nothing in the other acts.

The fight is in [`src/enemies/gloom.ts`](../src/enemies/gloom.ts) and the files next to it that begin with `gloom-`, and the deck in [`src/world/deck-map.ts`](../src/world/deck-map.ts).

### A secret in the glacier

_This gives away something that players are meant to find._

On one way through the glacier in eight, there is a gate where someone is singing. It can lead to any chamber from the second to the fifth. Behind it the **Vanshee** is frozen in the ice, and the player's flame wakes her. She fights alone, in three phases:

- **Her stream** of dark whispers turns after the player. Nobody can outrun it from far away, but close to her they can. In the last phase it has three arms, and turns like a wheel.
- **Frost rings** run outwards, each with a safe gap.
- **She vanishes** among echoes of herself. They sing at the player, and only she is silent. Holding the flame to her stuns her, and she takes 50% more damage. A wrong echo bursts into whispers.
- **She dashes** along a marked lane, from the second phase on. The whispers she leaves behind hang in the air, and then all fly at the player.

Whoever beats her gets a yellow item, and can play her from then on, in every act. Her gate does not come back after that. Practice unlocks nothing, but she can be fought and played there.

**As a class** she begins with two powers: the frost pulse and Whispers, a stream of tiny shots that only she can have. At rank 5, Whispers becomes the **Keening:** the pulse freezes monsters, and while they are frozen they pour out whispers in all directions.

Her fight is in [`src/enemies/vanshee.ts`](../src/enemies/vanshee.ts), and her power in [`src/game/whispers.ts`](../src/game/whispers.ts).

## What bosses unlock

Defeating the boss of an act for the first time unlocks something for good. Only a full run counts, not a practice fight.

| Act | Unlocks                                  |
| --- | ---------------------------------------- |
| 1   | Evolutions with their recipes, and act 2 |
| 2   | Keeping an item, and the last train      |
| 3   | Nothing yet                              |

**Keeping an item:** after losing or giving up a full run, the player chooses one of the items they wore, and begins the next full run with it. An item that was kept once cannot be kept again. Whatever was kept is used up as soon as that run begins.
