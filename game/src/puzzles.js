// The chain and the endings, as a readable table plus endingOf(state). Chief asked for these two
// names to exist in the source so the banner's "7 PUZZLES · 3 ENDINGS" can be checked against it.
import { PUZZLES, ENDINGS, ENDING_USES, ENDING_HOTSPOTS } from './world.js';

export { PUZZLES, ENDINGS, ENDING_USES, ENDING_HOTSPOTS };

// How many steps of the chain are done.
export function solved(st) {
  return PUZZLES.filter((p) => st.flags['done_' + p.id]).length;
}

// Which of the three endings the current state points at, or null.
export function endingOf(st) {
  return st.ending || null;
}

// All three endings, with the condition that reaches each.
export function endingConditions() {
  return [
    { id: 'A', how: 'put the letter through the door slot at number four, once you know the address', line: 'endA' },
    { id: 'B', how: 'hang coat 31 back on the rail after you have opened dryer two', line: 'endB' },
    { id: 'C', how: 'put the letter in your own coat', line: 'endC' },
  ];
}
