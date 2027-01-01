# The story

What the world of Fire Odyssey is about. Read this before naming a place, a monster or a power, or writing any line that players see. Why something was chosen is in [Decisions](decisions.md).

## The idea

Every fire has gone out but one. The last flame came down from the sky to the player, who carries it through a world of horror to the Lamplighter's Tomb, deep within Mount Galleon. There it ends the horror.

- **The player carries the last flame.** They are not the flame, and nobody else has one.
- **Monsters want it.** That is why they come, and why it is a bad idea to stand still.
- **No other light is fire.** The lamps in the mines turned dark: what the Foreman and the lampkeepers carry casts a purple darkness, and hides whoever stands in it from harm. The metal of the smelter glows, but warms nobody.
- **When a carrier falls, the flame leaves them,** and comes down to the next one. That is why act 1 always begins with it, and why the player chooses who carries it this time.

## The way

| Act       | Place                                            | State                              |
| --------- | ------------------------------------------------ | ---------------------------------- |
| 1         | The Drowned Causeway, where the flame comes down | Built                              |
| 2         | The Bellmetal Mines under it                     | Built                              |
| Between   | The last train, up into the snow                 | Built                              |
| 3         | The frozen sea, at the foot of the mountain      | Can be tried out from start to end |
| 4         | Mount Galleon                                    | An idea                            |
| 5, finale | The Lamplighter's Tomb                           | An idea                            |

**The frozen sea:** _"Every ship that went looking for fire stopped here."_ The sea once reached up to the mountain, and froze. The train ends in the snow at its edge. The player melts a way through the glacier at its edge, past stranded ships, and goes on over the frozen lake to the ship of 'One Eye' Gloom. The act ends at the foot of Mount Galleon, which has its name from the ship that lies wrecked on it, and looks bigger behind every map. The crews froze with their ships.

**'One Eye' Gloom** is captain of a ship that is stuck in the ice, and frozen to its wheel. Gloom does not hate the player, but wants the flame to sail home. In the end the flame melts what held the ship, and with it what held the darkness back: it runs back along the way the player came.

**The Vanshee** is a secret (see [gameplay](gameplay.md#a-secret-in-the-glacier)). She sang to the ships, until the sea froze to listen. Her name is meant to be spelled like that: she vanishes.

## How it is told

- **The opening:** at the beginning of act 1 the flame comes down to the player. The first time, a few words say where to bring it. On later runs it only comes down, a little faster.
- **Everything else is told in passing,** by names, places and single lines. Nothing interrupts a fight, and nobody has to read to play.
- **Hints stay clear.** A line that teaches something, such as how to put out the Foreman's lamp, says it plainly.

The words of the opening are in [`src/ui/story.ts`](../src/ui/story.ts).

## How to write

- **Short, dry and a little dark.** "They dug for bells down here, until their lamps turned dark." No jokes that wink at the player, and no old-fashioned words.
- **Say something that only this world has.** "Saint Ember's" is a place, "the sunken church" could be in any game.
- **Say what it does first,** wherever the player has to decide something. Descriptions of routes, powers and items stay exact.
- **Not everything needs a story.** Might, Haste and Reach are called what they are, because players read them in the middle of a run.

## Still open

- Who the Lamplighter was, and why his tomb ends the horror. The first class is a Lamplighter too, which may mean something.
- What put out all the other fires, and what the monsters want from this one.
- Where Gloom's home is, and what happened to the other eye.

## Names that players never see

The game was called Causeway. Its repository, the id of the Android app, the key it is signed with, and the names that saves are stored under still are. They [can never change](saves.md), because players would lose their progress.
