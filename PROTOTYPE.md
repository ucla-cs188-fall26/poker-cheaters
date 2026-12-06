# Prototype A: Spotlight

**Branch:** `prototype/parallel-a-spotlight` (parallel to `prototype/parallel-b-read-board`, both from `dcbe9d9`)

## Aspect explored
How the **live bluff read is shown while the hand is being played**: one thing in focus.

- A large panel shows the read on the **newest scored bet** only: player name, big number, meter, and the reasons always visible (no click to open).
- Colour follows the same low / mid / high bands as the existing badge.
- It follows the user's "percent or words" setting through `readText`.

## Not explored here
Comparing several opponents at once (that is prototype B). No server or scoring change: it only reads fields the actions already carry.

## Questions to answer by trying it
- Is one big number enough at the table, or do you lose track of the other players?
- Are always-open reasons useful or noise on a small screen?
- Should the spotlight stay on the last bettor after a fold or call?
