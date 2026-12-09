// night-trim (Dec 9 2026, bundle headroom): the ids of EXPERT_SCENARIOS (lib/passPuzzle/expert.ts), so the arcade trophy facts
// (lib/arcade/arcadeToday.ts, in the island's first-load JS) count the expert puzzles without loading the scenario data (~8 KB raw).
// tests/bundle-trim.cjs fails when this list and EXPERT_SCENARIOS disagree: add a new expert scenario's id here too.
export const EXPERT_IDS:readonly string[]=['ex-trap-and-hunter','ex-chain-under-press','ex-one-two-clock','ex-switch-then-through','ex-four-pass-move','ex-set-and-switch'];
