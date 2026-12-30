/**
 * SHORE-1 (Dec 29 2026): where a shore wave breaks by day. The sheet of the wave (seaCrest.ts) and the froth it leaves on the sea (seaShoreWave.ts WAVE_LAID) read the same words, so the froth lies where the crest went over. Lazy.
 * wavePeak: 0..1 along the coast, high = the wave stands higher and breaks further out; another run of places for each wave: xz, and a number made of its size (PEAK_SEED times it: all the sea's shader knows of a wave).
 */
export const PEAK_GLSL='float wavePeak(vec2 p,float q){return .5+.5*sin(p.x*.21+q+2.1*sin(p.y*.19+q*1.7))*sin(p.y*.16-q+1.3*sin(p.x*.13));}';
export const PEAK_SEED=97;
/** metres offshore at which it breaks there */
export const BREAKS='(1.5+7.*pk)';
