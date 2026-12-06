# Prototype B: Read board

**Branch:** `prototype/parallel-b-read-board` (parallel to `prototype/parallel-a-spotlight`, both from `dcbe9d9`)

## Aspect explored
How the **live bluff reads compare across opponents** during a hand: the whole table at once.

- One row per opponent who has bet this hand, with a bar for every scored bet (oldest to newest, height and colour by read), their latest read, and their average.
- Rows are sorted so the highest latest read, the player to watch, is on top.
- It follows the user's "percent or words" setting through `readText`.

## Not explored here
A single large focal read with reasons (that is prototype A). No server or scoring change: it only reads fields the actions already carry.

## Questions to answer by trying it
- Does seeing the trend (rising or falling reads) change how you act on a read?
- Is sorting by latest read right, or should seats keep a fixed order?
- Does a row per opponent get too busy at a full table?
