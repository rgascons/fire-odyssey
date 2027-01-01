# Balance

How we find out whether the game is too hard, too easy or dull, what we aim for, and what we measured last. The reasons behind the design are in [Decisions](decisions.md).

## Where the numbers are

| What                                                             | Where                                                                                                                       |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| The player, levels, the horde, how strength grows, elites, store | [`src/tuning.ts`](../src/tuning.ts)                                                                                         |
| Monsters and their attacks                                       | [`src/data/monsters.ts`](../src/data/monsters.ts)                                                                           |
| The two bosses                                                   | [`src/data/boss.ts`](../src/data/boss.ts)                                                                                   |
| Length of an act, and how strong its monsters are at the start   | [`src/data/acts.ts`](../src/data/acts.ts)                                                                                   |
| Waves of the train                                               | [`src/data/waves.ts`](../src/data/waves.ts)                                                                                 |
| Keepsakes and their prices                                       | [`src/data/keepsakes.ts`](../src/data/keepsakes.ts)                                                                         |
| Prices of upgrades and classes                                   | [`src/data/upgrades.ts`](../src/data/upgrades.ts), [`src/data/classes.ts`](../src/data/classes.ts)                          |
| Powers and item effects                                          | [`src/data/powers.ts`](../src/data/powers.ts), [`src/data/items.ts`](../src/data/items.ts), and [`src/game/`](../src/game/) |

## How to measure

`npm run measure` lists the measurements. Each lets bots play for about a minute, on all processor threads but two:

| After changing                      | Run                                | Look at                                                    |
| ----------------------------------- | ---------------------------------- | ---------------------------------------------------------- |
| Monsters, elites, maps or levels    | `npm run measure -- maps 90`       | Where bots lose, what hurts them, and the pace             |
| A class                             | `npm run measure -- classes`       | A class that is far below the others                       |
| A boss, or anything the player does | `npm run measure -- bosses`        | Wins without upgrades, and how long the lamp is out        |
| A power or an evolution             | `npm run measure -- powers`        | Damage per second. An evolution should beat its two powers |
| An item effect                      | `npm run measure -- effects`       | Damage, health lost and gold, compared with "none"         |
| A keepsake                          | `npm run measure -- keepsakes 300` | Rides won, compared with "none". It needs five minutes     |
| What level-ups or the store offer   | `npm run measure -- evolutions`    | How many runs evolve something                             |

Measure **before and after** a change, and compare the two. For a question of your own, give `npm run simulate` a setup. All options are in [`tools/bot/options.ts`](../tools/bot/options.ts):

```sh
npm run simulate -- 40 '{"before": {"act": 2}, "sturdier": {"act": 2, "upgrades": {"health": 5}}}'
npm run simulate -- 40 '{"train": {"ridesTrain": true, "damageForgiven": 0.5, "dodgeChance": 0.7}}'
```

`npm run measure -- played` shows the runs a person played with `npm start`. Those logs are the best evidence there is. The app and websites do not keep any.

### How sure a result is

A win rate from a few runs is mostly luck. This is how far it can be off, 19 times out of 20:

| Runs | Off by up to |
| ---- | ------------ |
| 10   | 31 points    |
| 25   | 20 points    |
| 50   | 14 points    |
| 100  | 10 points    |

Whole runs are slow, so `classes`, `maps` and `evolutions` need more time for small differences: `npm run measure -- classes 420`. It has fooled us before: after ten runs each, the Sapper won every time and the Canary 7 in 10. With 25 runs, both were ordinary.

## How to read the bots

Bots are good for finding what changed, and bad at saying how hard the game feels.

- **They cannot dodge orbs,** and people rarely get hit once they know the fight. The `bosses` measurement therefore turns off nearly all damage from the first boss's orbs (`avoidsOrbs`).
- **Other things hurt them.** Most of what a person loses goes to freezing bursts (about a quarter), burning ground, blink strikes, and in act 2 to diggers (28%). Bots mostly lose it to grunts and burning ground, and diggers cost them only 5%. So bots say little about how dangerous those attacks are.
- **They react at once, but plan nothing.** They do not save a dodge, bait a boss on purpose, or go for an evolution unless `favorites` tells them to.
- **They need help to finish a run.** In whole runs they get half of all damage back and dodge 7 attacks in 10. That is `PLAYS_LIKE_A_PERSON` in [`tools/bot/players.ts`](../tools/bot/players.ts), chosen so that they get about as far as a person who knows the game. In boss fights they get no help.
- **They are faster at bosses.** A person took about two minutes for a Foreman whom bots beat in one.
- **They cannot tell you what is fun.** Only playing can.

The same file has the upgrades of made-up players: none, some, many and all. Use those, so that results stay comparable.

## What we aim for

| What                              | Aim                                                           |
| --------------------------------- | ------------------------------------------------------------- |
| Kills per second on the first map | 3 or more                                                     |
| Quiet time: hardly any kills      | Under 15% of a map                                            |
| Time with a yellow elite awake    | Under 35%                                                     |
| Longest wait for a reward         | Under 30 seconds                                              |
| Length of a map, and of a run     | About 4 minutes, and 15 to 20                                 |
| Levels in a run of act 1          | About 35, which is one every 30 seconds                       |
| A boss, without upgrades          | A coin flip, in 60 to 90 seconds                              |
| A boss, with many upgrades        | Often won. Upgrades may make him easy                         |
| A boss, with the busted build     | Won, but the Foreman's lamp still has to go out               |
| A class                           | Fun, and not hopeless. Pricier ones may be stronger           |
| A price                           | One good run in the farthest place can pay for any single one |

## Last results

Measured on 2026-12-25 with version 19, right after the last train was added. Replace them when they change.

### Maps

`npm run measure -- maps 90`, with some upgrades. Act 1 was won in 85% of 27 runs, act 2 in 48% of 29.

| Map          | Lost there | Seconds | Kills per second | Quiet | Yellow awake | Longest wait |
| ------------ | ---------- | ------- | ---------------- | ----- | ------------ | ------------ |
| Act 1, map 1 | 0%         | 187     | 3.8              | 9%    | 25%          | 28 s         |
| Act 1, map 2 | 4%         | 178     | 4.9              | 10%   | 35%          | 28 s         |
| Act 1, map 3 | 8%         | 172     | 5.5              | 10%   | 31%          | 27 s         |
| Act 1, map 4 | 4%         | 211     | 5.0              | 8%    | 20%          | 35 s         |
| Act 2, map 1 | 0%         | 254     | 2.9              | 15%   | 28%          | 35 s         |
| Act 2, map 2 | 28%        | 225     | 3.3              | 16%   | 32%          | 41 s         |
| Act 2, map 3 | 10%        | 226     | 4.2              | 15%   | 31%          | 35 s         |
| Act 2, map 4 | 26%        | 246     | 3.9              | 13%   | 18%          | 54 s         |

With a faster hook for the Hauler, act 2 was won in 60% of 20 runs on 2026-12-26. That is no clear difference.

Act 1 meets its aims. **Act 2 is slower than we want:** fewer kills, more quiet time and longer waits. The smelter is the quietest place (19%). In the mines, bots lose most often in the smelter (24%) and the crystal cavern (18%), and least in the flooded shaft (5%), but with about 25 maps each that is not certain.

### Classes

`npm run measure -- classes 420`: act 2 with many upgrades, 24 to 27 runs each.

| Class       | Won  | Evolved something |
| ----------- | ---- | ----------------- |
| Lamplighter | 100% | 68%               |
| Winterling  | 85%  | 44%               |
| Delver      | 84%  | 56%               |
| Canary      | 83%  | 38%               |
| Reaper      | 81%  | 54%               |
| Ringer      | 81%  | 67%               |
| Sapper      | 73%  | 58%               |

Only the Lamplighter may really stand out. The others are too close to tell apart.

### Bosses

`npm run measure -- bosses 100`, about 65 fights each with the Bellringer and 100 with the Foreman.

| Player        | Bellringer    | Foreman       | The Foreman's lamp was out |
| ------------- | ------------- | ------------- | -------------------------- |
| No upgrades   | 49%, in 100 s | 35%, in 90 s  | 39% of the fight           |
| Some upgrades | 100%, in 84 s | 86%, in 73 s  | 39%                        |
| Many upgrades | 98%, in 71 s  | 98%, in 64 s  | 38%                        |
| All upgrades  | 100%, in 48 s | 100%, in 52 s | 38%                        |
| Busted build  | 100%, in 12 s | 95%, in 16 s  | 9%                         |

Both are close to a coin flip without upgrades, as intended.

### Powers

`npm run measure -- powers 60`: damage per second in 45 seconds on a map of act 2, about 35 tests each. On its own at rank 5, a power does this:

| Bells | Kegs | Pickaxes | Scythes | Smoke | Lantern | Bolt | Burning wake | Frost | Chain |
| ----- | ---- | -------- | ------- | ----- | ------- | ---- | ------------ | ----- | ----- |
| 146   | 142  | 142      | 125     | 125   | 121     | 111  | 109          | 91    | 90    |

And this is what evolving adds, with the partner at rank 1:

| Evolution      | Before | After | Adds |
| -------------- | ------ | ----- | ---- |
| Lightning rods | 115    | 156   | 36%  |
| Glass winter   | 100    | 132   | 32%  |
| Will-o'-wisps  | 138    | 178   | 29%  |
| Chain blast    | 115    | 141   | 23%  |
| Reaper's wheel | 137    | 167   | 22%  |
| Comets         | 138    | 149   | 8%   |
| Storm bells    | 149    | 159   | 7%   |

Frost and chain are weak alone, and gain the most by evolving. With Glass winter, the shards do 41% of all damage.

The Vanshee's Whispers do 96 to 98 on their own at rank 5. With frost at rank 1 that is 119, and as the Keening 161, which is 35% more.

### Evolutions

`npm run measure -- evolutions 80`, 13 to 16 runs each. Those who try to evolve something succeed in 88% of runs in act 1 and 92% in act 2. By luck it happens in 40% and 60%.

### The train

All twelve waves on 2026-12-26: 54 or 55 rides each with many upgrades and without help. The Ringer won 35%, the Delver 37%. With the usual help (half of all damage back) bots won 97% of 33. A whole ride takes about 11 minutes. About half of the rides without help reach the bosses.

| Wave | Health lost without help | Items worn after it |
| ---- | ------------------------ | ------------------- |
| 4    | 178 to 202               | 2.2                 |
| 5    | 93 to 128                | 2.6                 |
| 6    | 87 to 95                 | 3.0                 |
| 7    | 139 to 186               | 3.3                 |
| 8    | 130 to 166               | 3.5                 |
| 9    | 59                       | 3.5                 |
| 10   | 74 to 82                 | 3.6                 |
| 11   | 124 to 139               | 3.8                 |
| 12   | 265 to 334               | none to find        |

Waves 9 to 11 are gentle for bots: only 2 of the 58 rides that got there ended in one of them. By then builds are strong, and bots never stay on the burning wagon.

**Both bosses,** started from practice with a sample build and many upgrades: bots win 69% of 93 fights without help in about 85 seconds, and 82% of 84 if they also dodge orbs, as people do. They lure one boss into the other or into a hole five or six times a fight. The Foreman nearly always falls first. Measured with somewhat tougher bosses, 3% won without any upgrades.

Bots cross over at once and blow up the cannon in 97% to 99% of its visits, so its shells hardly touch them. The run log has an event `secondTrain` for each visit, which tells whether a person did the same.

Wave 5 is meant to be a breather after the fourth. **Bots see in the dark,** so waves with tunnels (5, 6, 8 and 11) are harder for people than this says.

A person with many upgrades won the first two rides on record, when there were four waves, and lost about as much health in each wave as bots without help. Before every other wave gave an item, they wore 1 to 3 after the fourth.

**What it pays,** on 2026-12-31 with many upgrades and the usual help: a won ride brings back about 6,000 gold in 11 minutes. A won run through the mines brings back about 5,000 in 15, after 1,600 spent at the camp. Before `rideGoldShare`, a ride brought 9,000. See [What each place pays](#what-each-place-pays) for how that compares now.

### Keepsakes

Whole rides on 2026-12-26 with many upgrades, no help, and one keepsake at rank 1: 35 to 50 rides each, so give or take 8 points. Without a keepsake bots won 40% of 159.

| Keepsake       | Rides won | Keepsake     | Rides won |
| -------------- | --------- | ------------ | --------- |
| Red whistle    | 57%       | Hourglass    | 44%       |
| Stowaway       | 57%       | Loaded dice  | 44%       |
| Fat purse      | 57%       | Wool blanket | 44%       |
| Wanted poster  | 54%       | Lodestone    | 43%       |
| Ram's horn     | 53%       | Cracked bell | 40%       |
| Perfect timing | 51%       | Sixth finger | 37%       |

- **Bots do not understand three of them.** They never roll the Loaded dice, do not plan six powers for the Sixth finger, and dodge too badly for the Cracked bell. People should get more out of those.
- **Three at their highest rank were too strong together:** Stowaway, Red whistle and Fat purse won 36 of 36 rides. That was one reason to let players have only one.
- The Fat purse is stronger on the train than elsewhere, because there is no store to spend the gold in. This was measured before elites aboard carried less gold, so it is weaker now.

### The glacier

On 2026-12-31, from level 1, with many upgrades and 7 in 10 attacks dodged: about 35 runs each, so give or take 8 points.

| Bot                                    | Crossed it | Before it had crews of its own |
| -------------------------------------- | ---------- | ------------------------------ |
| Ringer, no help                        | 20%        | 28%                            |
| Reaper, no help                        | 50%        | 41%                            |
| Vanshee, no help                       | 47%        | 53%                            |
| Delver with the usual help (half back) | 89%        | 93%                            |

It takes two and a half to three and a half minutes, and ends at level 11 or 12. Hardly anyone is lost before the third chamber. Grunts do most of the damage. Bots meet about one giant in every chamber.

About ten Snuffers come in a run. Half of them live longer than ten seconds, 63% freeze someone again, and the flame is dim for a third of all fights.

An honest fight for a chest brings 125 monsters in the first chamber and about 250 in the last ones, and takes 22 seconds. That is where the limit for their XP comes from.

**The Vanshee,** met in the fourth chamber with a build of level 9, about 75 fights each. They last about a minute, and she is lost to in her second and third phase, nearly always to her stream.

| Bot                                    | Beat her |
| -------------------------------------- | -------- |
| Ringer, no help                        | 39%      |
| Vanshee, no help                       | 73%      |
| Ringer with the usual help (half back) | 87%      |

Bots know after a moment which echo is silent, and find her about once in 15 seconds. That is probably harder for people.

### The Waiting Fleet

On 2026-12-31, starting after the glacier with what bots have by then (level 13, 9 ranks of powers, 70% health), many upgrades and the usual help: 27 or 28 runs each, so give or take 9 points.

| Bot    | Lost on map 2 | Lost on map 3 | Got to the end |
| ------ | ------------- | ------------- | -------------- |
| Ringer | 32%           | 42%           | 39%            |
| Delver | 37%           | 41%           | 37%            |
| Reaper | 61%           | 36%           | 25%            |

A map takes about three minutes, with 3.3 to 5 kills a second and 9% to 18% of quiet time. Cannons do 7% to 10% of the damage, about twice as much as before they hurt elites. Burning elites do the most harm to bots.

With stronger cannons and harder hits, bots with the usual help cross the glacier in 63% of 60 runs, as before (62% of 37).

### The Unlit Road

On 2027-01-01, as the first map after the glacier, with many upgrades and the usual help: 20 or 21 runs each, so give or take 10 points.

| Bot    | Lost on it |
| ------ | ---------- |
| Ringer | 29%        |
| Delver | 30%        |
| Reaper | 35%        |

It takes about four minutes, one more than the Waiting Fleet, with 4 to 4.4 kills a second and 15% of quiet time. The beams do a fifth of all damage. **Bots see in the dark,** so this road is harder for people than this says.

### The Last Water

On 2027-01-01, with what bots have when they get there (level 30, 18 ranks of powers, 4 items, 90% health), many upgrades and the usual help: 17 or 18 runs each, so give or take 12 points. Since then the shadow bites a quarter less hard.

| Bot                           | Crossed it | Seconds | Time until the ship |
| ----------------------------- | ---------- | ------- | ------------------- |
| Visits the islands on its way | 50%        | 166     | 180                 |
| Goes straight for the ship    | 53%        | 136     | 160                 |

The seconds count runs that were lost as well. About one in six bots that get to the ship falls during the last stand. The shadow comes up four to six times and catches a bot about once. Cold water and the shadow do the most harm. About 93 monsters are awake at the worst moment.

### Act 3 from start to finish

On 2027-01-01, from the glacier to Gloom, with the usual help and six classes: 427 runs, all before the healing at the end of the glacier. None got stuck. Each share is of the bots who got that far.

| Player        | Runs | Won | Lost in the glacier | On map 2 | On map 3 | On the lake | To Gloom |
| ------------- | ---- | --- | ------------------- | -------- | -------- | ----------- | -------- |
| Some upgrades | 105  | 2%  | 68%                 | 71%      | 2 of 10  | 4 of 8      | 2 of 4   |
| Many upgrades | 216  | 32% | 21%                 | 32%      | 20%      | 14%         | 13%      |
| All upgrades  | 106  | 99% | 0%                  | 1%       | 0%       | 0%          | 0%       |

A win takes a bit over 13 minutes.

Before that, 304 runs were played with hotter fire, a softer Gloom and empty tunnels. What changed since:

- **Fire ends 16% of the lost runs,** and not 29%.
- **The glacier has 17% of quiet time,** and not 23%.
- **Gloom stops 13% of the bots with many upgrades,** and not 4%. That is 10 of 79 against 2 of 57, so it may partly be luck.
- **The glacier itself is harder:** 21% lost in it with many upgrades, and not 14%. That is the crew in the tunnels.
- **Map 2 is still the wall,** with 32% lost and not 35%, which is no clear difference. It comes right after the glacier and before the camp.
- **Healing at the end of the glacier hardly helps.** With a quarter of health back after the Icebreaker, 29% of 136 bots with many upgrades were lost on map 2, and 29% of 160 won the act. That is no clear difference.
- **What decides map 2 is firepower.** In 127 more tries 27% were lost there. Of the third that did the most damage in its first minute it was 9%, and of the third that did the least 40%. For health at the start, those are 19% and 33%. Most are ended by elites, or by the fire that elites leave.
- **As a whole the act is as hard as before.** Upgrades still decide nearly everything: from many to all, it goes from hard to safe.

Gloom got that much harder by hitting about 30% harder. The table for Gloom alone, below, is from before.

### 'One Eye' Gloom

All three phases on 2027-01-01: a build of level 35 with 21 ranks of powers, and the usual help, which bots against the other bosses do not get. 17 to 19 fights each, by bots who hide from the eye.

| Player        | The whole fight | Only the ship | The ice bursts |
| ------------- | --------------- | ------------- | -------------- |
| No upgrades   | 47%, in 163 s   | 22%, in 92 s  | 9.6 times      |
| Some upgrades | 94%, in 142 s   | 100%, in 85 s | 8.5 times      |
| Many upgrades | 100%, in 165 s  | 100%, in 66 s | 10.2 times     |
| All upgrades  | 100%, in 102 s  | 100%, in 39 s | 6.9 times      |

With so few fights, each of these is give or take 12 points. It is about a coin flip without upgrades, as intended, and lasts much longer than the other bosses. Gloom had half as much health at first, and bots won 53% of 40 fights in 104 seconds. The maintainer played it and asked for twice as much.

The side slam does the most damage, before the anchor, the whirling eye and the cannons. The crew does hardly any. Bots leave the light in time, so the shells hit them less than they will hit people. They also know how fast the eye turns and where a lane is, so all of this may be harder for people.

Bots who do not care about the eye won 22% of the first two phases without upgrades, and never beat the ship.

### Yellow elites

One at a time on the train, about 300 fights or more each, with 7 in 10 attacks dodged. All of them last about 17 seconds.

| Yellow elite | Damage it does | Without any dodge |
| ------------ | -------------- | ----------------- |
| Brute        | 66             | not measured      |
| The Hauler   | 24             | 25                |
| The Twins    | 66             | 105               |

**The Hauler looks harmless here, but do not trust that:** bots step out of his lane perfectly. People did as well at first, seven times out of seven, so his hook now flies faster. How that feels is still to be found out by playing.

## What we learned

- **More health makes a fight longer, not harder.** Raise what a monster does before what it can take.
- **Change a boss in his first phase first.** Players feel it there, and many never see the third.
- **Strong builds skip whatever they can.** A mechanic that matters needs to hold against the busted build, so try that one too.
- **Monsters that explode need care.** If they go off when they are killed, they clear the map for the player.
- **A limit on powers makes evolutions rarer,** unless the choices help. In act 2 one choice always completes a pair until the player has one.

## What each place pays

Measured on 2027-01-01 with many upgrades but no Greed, the usual help, and 7 to 11 runs each, so these are rough. Act 3 was measured again with its boss, in 160 runs. "At home" is after the bonus of the place, `goldWorth` in `src/data/acts.ts`.

| Place      | Bonus | Won  | A win at home, without spending at the camp | A win at home, as bots spend | Minutes |
| ---------- | ----- | ---- | ------------------------------------------- | ---------------------------- | ------- |
| Act 1      | 100%  | 100% | 5,000                                       | 2,600                        | 12      |
| Act 2      | 150%  | 57%  | 8,200                                       | 5,800                        | 15      |
| Last train | 100%  | 91%  | 6,600                                       | 6,600                        | 11      |
| Act 3      | 200%  | 34%  | 15,200                                      | 12,000                       | 16      |

Before the bonus, any run through act 3, won or lost, brought home about 190 gold a minute, and one through act 1 about 200. Now it is about 510 against 220.

**What it buys.** A third rank costs 5,000 to 6,250, the last ones up to 9,500, and the last rank of a keepsake 12,000. All upgrades together went from 51,000 to 140,700.

**Greed softens this.** Each rank adds 25%, so by calculation two cheap ranks lift a win in act 1 to about 7,400, which does pay for one third rank. The same Greed lifts act 2 to about 12,000, enough for two. With all of Greed, act 1 reaches about 9,900, which never pays for the last rank of a keepsake.

## Gold for testing

To try upgrades or classes, put a file `saves/save/owed.json` with `{ "id": "anything-new", "gold": 1000 }`, and reload the page. Every payment needs a new `id`, because the last one is remembered. Do not edit `bank.json` while the game is open: the page overwrites it.
