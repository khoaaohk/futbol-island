# Sand castle game: wave recordings

- **What:** the calm sea of the sand castle game (`lib/sand/sandSound.ts`; owner, Dec 21 2026: "more calm tropical").
- **Where:** `public/audio/sand/waves-1.m4a` (one file, AAC-LC, mono, 24 kHz, 36 kbps, 51 s, 239 KB). Fetched only when the sand
  room opens with sound on, decoded once, dropped on close.
- **Licence:** every recording is **CC0 1.0** (https://creativecommons.org/publicdomain/zero/1.0/), checked on each Freesound page on
  Dec 21 2026. Only the public preview MP3s were used (no login). CC0 needs no credit; we credit the recordists anyway.
- **Processing** (`scripts/sand-wave-audio/prep.py`): cut, wind rumble under 170 Hz and hiss over about 2 kHz rolled off, single splashes
  pressed down, slow fades; the bed is three quiet stretches laid over each other and cross-faded into a 16 s loop.
- **New cut:** save it under a new number (`waves-2.m4a`), change `SEA_FILE` and `SEA_CLIPS`.

| Clip | Source (title, recordist) | Licence | Used |
|---|---|---|---|
| `bed` | "Gentle Waves - Quiet Beach", https://freesound.org/people/amholma/sounds/376795/ and "Gentle Waves - Quiet Beach 2", https://freesound.org/people/amholma/sounds/376796/, both by amholma | CC0 1.0 (both) | 28-46 s and 74-92 s; 5-23 s |
| `s1`, `s2` | "Nice small waves on sand" by bruno.auzet, https://freesound.org/people/bruno.auzet/sounds/654443/ | CC0 1.0 | 15.6-20.8 s; 28.0-33.2 s |
| `s3` | "Gentle Waves - Quiet Beach" by amholma, https://freesound.org/people/amholma/sounds/376795/ | CC0 1.0 | 70.2-76.0 s |
| `s4`, `back` | "Gentle Waves - Quiet Beach 2" by amholma, https://freesound.org/people/amholma/sounds/376796/ | CC0 1.0 | 7.8-13.2 s; 14.9-19.7 s |
| `big` | "small waves on the sand close up.wav" by bruno.auzet, https://freesound.org/people/bruno.auzet/sounds/542120/ (Corsica) | CC0 1.0 | 75.6-82.8 s |
