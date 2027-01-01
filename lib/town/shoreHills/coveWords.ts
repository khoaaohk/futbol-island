// The cove's places as the shaders know them (coveSea.ts, coveWave.ts). The shelf itself they read off the mark: coveSea.ts writes bay.ts shelfAt into it.
/** d = metres to the sand, k = how much shelf, e = d with its uneven edge. coveMetres: the metres the depth reads (bay.ts shelfDistance). coveBed: how deep the seen floor lies: 8.5 cm a metre, then down to the bay's floor. */
const SHELF='float coveMetres(float d,float k,float e){float a=.18889*min(d,14.);return d>0.?mix(d,a+(d-a)*smoothstep(14.,26.,e),k):d;}\nfloat coveBed(float d,float e){return mix(.05+.085*max(d,0.),4.2,smoothstep(12.,26.,e));}\n';
/** How open to the waves a place in the cove is: the long beach in the west takes them whole, the inner end behind the headland and its rocks get a ripple. */
const OPEN='float coveOpen(vec2 p){return clamp(min(.2+(6.-p.x+.3*(p.y-140.))*.022,1.-.08*(p.y-186.)),.2,1.);}\n';
export const COVE_GLSL=SHELF+OPEN;
/** Metres offshore at which a wave breaks (pk = its peaks along the coast, op = coveOpen, w = how much cove): at the end of the shelf, closer in behind the headland; at the cove's edge where the island's waves do (seaShoreWave.ts BREAKS). */
export const BREAKS='mix(1.5+7.*pk,1.6+(6.2+5.4*pk)*op,w)';
