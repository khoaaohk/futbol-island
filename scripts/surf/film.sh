#!/bin/bash
# Films, inside the machine's one heavy slot. Several: film.sh OUT "scenes w h scale" "scenes ..." ; one: film.sh OUT scenes [w h scale]
N="/Users/khoado/Desktop/Warp Claude Projects/futbol-island/.claude/worktrees/_recovery-nov20"
cd "$(dirname "$0")/../.." || exit 1
"$N/slot.sh" take surf2 $$; trap '"$N/slot.sh" release surf2 $$' EXIT
case "$2" in *" "*) o="$1"; shift; for a in "$@"; do node scripts/surf/film.cjs "$o" $a; done;; *) node scripts/surf/film.cjs "$@";; esac
