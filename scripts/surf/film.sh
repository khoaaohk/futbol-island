#!/bin/bash
# Films, inside the machine's one heavy slot. One: film.sh OUT scenes [w h scale]. Several in one turn: film.sh OUT "VAR=x scenes w h scale" "scenes ..."
N="/Users/khoado/Desktop/Warp Claude Projects/futbol-island/.claude/worktrees/_recovery-nov20"
cd "$(dirname "$0")/../.." || exit 1
"$N/slot.sh" take surf2 $$; trap '"$N/slot.sh" release surf2 $$' EXIT
one(){ local o="$1"; shift; local v=(); while [[ "$1" == *=* ]]; do v+=("$1"); shift; done; mkdir -p "$o${SUB}"; env "${v[@]}" node scripts/surf/film.cjs "$o" "$@"; }
case "$2" in *" "*) o="$1"; shift; for a in "$@"; do one "$o" $a; done;; *) one "$@";; esac
