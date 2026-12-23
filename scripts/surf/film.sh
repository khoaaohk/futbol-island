#!/bin/bash
# The films, inside the machine's one heavy slot.
N="/Users/khoado/Desktop/Warp Claude Projects/futbol-island/.claude/worktrees/_recovery-nov20"
cd "$(dirname "$0")/../.." || exit 1
"$N/slot.sh" take surfride $$; trap '"$N/slot.sh" release surfride $$' EXIT
node scripts/surf/film.cjs "$@"
