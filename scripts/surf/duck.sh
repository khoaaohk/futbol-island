#!/bin/bash
# duck.sh OUTDIR 'JOBS json' ...   builds N/surf/lab/duck (unless NOBUILD=1), then films inside the machine's one heavy slot.
N="/Users/khoado/Desktop/Warp Claude Projects/futbol-island/.claude/worktrees/_recovery-nov20"; cd "$(dirname "$0")/../.." || exit 1
[ -n "$NOBUILD" ] || node scripts/surf/static.cjs "$N/surf/lab/duck" || exit 1
"$N/slot.sh" take duck $$; trap '"$N/slot.sh" release duck $$' EXIT
o="$1"; shift; for j in "$@"; do node scripts/surf/duck.cjs "$N/surf/lab/duck" "$o" "$j"; done
