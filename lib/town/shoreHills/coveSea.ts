// The cove's own water (?cove=1; _recovery-nov20/dec30/WATER-COVE-HANDOFF.md). Lazy: the words below go into the sea's programs only with the switch on.
// The mark: every sea pixel reads the shore field anyway, and its fourth number is 0 to 3 all round the island. Inside the cove it is -(MARK + q): q = 0..1 how much cove, 1..2 the same whole and near the beach how
// much shelf (bay.ts shelfAt), out in the bay how much of the pool's deep blue (both are never needed at one place). So the one question `s.a<0.` parts the two waters: outside a pixel pays a comparison and a jump it does not take; inside, q leads every number from today's to the cove's: no seam.
// Colours are the hour's own (seaTone.ts): only depth, light net, froth and movement are the cove's.
import {MORE} from './moreReef.data';
import {COVE_LIMIT,EDGE,EDGE_SOUTH,shelfAt,toRock} from './bay';
import {HEADLAND_STONES} from './headland';
import {BREAKS,COVE_GLSL} from './coveWords';
export const MARK=16;
const cut=(src:string,a:string,b:string)=>{if(!src.includes(a))throw new Error('cove sea: '+a.slice(0,60));return src.replace(a,()=>b);},all=(src:string,a:string,b:string)=>{if(!src.includes(a))throw new Error('cove sea: '+a.slice(0,60));return src.split(a).join(b);};
/** where the block that opens at i ends */
const block=(s:string,i:number)=>{let n=0;for(;;i++){if(s[i]==='{')n++;else if(s[i]==='}'&&!--n)return i+1;}};
/** the mark read: w = how much cove, k = how much shelf */
const READ=(a:string)=>`float w=clamp(-${a}-16.,0.,1.),k=max(-${a}-17.,0.);`,OLD='mix(diffuseColor.rgb,uSf[20],exp(-(max(d,.8)+.35)*uSf[24]))';
const smooth=(t:number)=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
/** metres of water that dim the sand, by the shelf's metres; under a low sun and at night the water keeps more of its own colour (uSf[12].x: 0, .5, .75) */
const CLEAR='.10+.7*uSf[12].x+.95*';
/** What one sees in the water: sand and its light over the shelf, a quick step, the pool. */
const BODY=`${READ('s.a')}float e=d+2.6*(s.b-.5)+1.6*(lc.g-.5),t=smoothstep(14.,26.,e),n=.18889*min(d,14.),v=mix(d,n+(d-n)*t,k);
vec3 c=mix(mix(uSf[21],mix(uSf[2],uSf[1],.82*k),t),uSf[20],exp(-(${CLEAR}max(v,0.))*uSf[24]));
if(w<1.)c=mix(${OLD},c,w);diffuseColor.rgb=c;`;
/** The froth a wave leaves on the sea (seaShoreWave.ts WAVE_LAID, the cove's places). u: at sunset and at night the island keeps its approved old way of running up; on the way into the cove the wash comes to rest, changes and rises again */
const LAID=(old:string)=>`float w=clamp(-s.a-16.,0.,1.),u=max(uSf[25].x,w);if(u>.5){float op=coveOpen(vWaterXZ),pk=wavePeak(vWaterXZ,dot(uSeaS,step(z,vec4(age)))*97.);
life=smoothstep(1.2,-.8,d+1.6*(lc.g-.5)-${BREAKS})*(.92-.9*max(uSf[12].x-.5,0.))*exp(-mix(.30,.42,w)*age)*smoothstep(-.05,.12,age);}else${old}life*=abs(2.*u-1.);`;
/** The ocean's finished text. */
export function ocean(sh:{fragmentShader:string}){
 let s=cut(sh.fragmentShader,'void main() {',COVE_GLSL+'void main() {');
 s=cut(s,`diffuseColor.rgb=${OLD};`,`if(s.a<0.){${BODY}}else diffuseColor.rgb=${OLD};`);
 const day=s.indexOf('if(uSf[25].x>.5){float pk=wavePeak'),way=block(s,s.indexOf('{',day));if(day<0||!s.startsWith('else{',way))throw new Error('cove sea: the ways');
 s=s.slice(0,day)+`if(s.a<0.){${LAID(s.slice(way+4,block(s,way+4)))}}else `+s.slice(day);
 s=cut(s,'cd=clearWinD(vWaterXZ,d);',`cd=clearWinD(vWaterXZ,d);if(s.a<0.){${READ('s.a')}cd=mix(cd,coveMetres(cd,k,d+2.6*(s.b-.5)),w);}`);
 sh.fragmentShader=s;}
/** The strip on the sand: the new way of running up at every hour, the shelf's clear water, the cove's own openness. */
export function strip(sh:{vertexShader:string;fragmentShader:string}){
 let v=cut(sh.vertexShader,'void main() {',COVE_GLSL+'void main() {');
 v=cut(v,'(.55+.6*sh.a)','(.55+.6*(sh.a<0.?mix(.9,coveOpen(vWaterXZ),clamp(-sh.a-16.,0.,1.)):sh.a))');
 v=cut(v,'vRide=vec3(g/max(length(g),.6),(.025','if(sh.a<0.)vSw2.z=9.;/* as the old way has it between two waves: beside its corners nothing breaks */vRide=vec3(g/max(length(g),.6),(.025');
 v=cut(v,'varying vec4 vWa,vWb;','varying vec4 vWa,vWb;varying float vRock;');
 v=cut(v,'float h=abs(2.*uSf[25].x-1.);','vRock=sh.a<0.?(1.-beach)*clamp(-sh.a-16.,0.,1.):0.;/* rock: no beach behind it. A number of its own: in vSw2.z the old way keeps how far out its wave breaks (9), read as rock at sunset and at night it cut a hole in the shore where the cove begins */float h=abs(2.*(sh.a<0.?max(uSf[25].x,clamp(-sh.a-16.,0.,1.)):uSf[25].x)-1.);');v=cut(v,'if(uSf[25].x<.5){seaOld(','if(uSf[25].x<.5&&sh.a>-16.5){seaOld(');sh.vertexShader=v;
 let f=cut(sh.fragmentShader,'void main() {','varying float vRock;\n'+COVE_GLSL+'void main() {');
 f=all(f,'if(uSf[25].x>.5){','if(uSf[25].x>.5||vSh.z<-16.5){');f=all(f,'if(uSf[25].x<.5){','if(uSf[25].x<.5&&vSh.z>=-16.5){');
 f=cut(f,'wet*.62)','wet*.62*(vSh.z<0.?1.-smoothstep(.15,.6,vRock):1.))');/* no wet sand where rock stands in the water */
 f=cut(f,'float a=max((.05+',`if(vSh.z<0.){${READ('vSh.z')}k3=mix(k3,1.-exp(-(${CLEAR}mix(min(wd,1.)*.25,coveMetres(max(d,0.),k,d),smoothstep(.8,2.,d)))*uSf[24]),w);k3=mix(k3,vec3(.92),.8*vRock);}float a=max((.05+`);
 f=cut(f,'vec3 waterC=max(',`if(vSh.z<0.){${READ('vSh.z')}float v=coveMetres(max(d,0.),k,d);clr=mix(clr,mix(uSf[21]*(1.-.2*min(uSf[12].x*2.,1.)),uSf[20],(1.-.8*vRock)*exp(-(${CLEAR}v)*uSf[24])),w);}vec3 waterC=max(`);
 /* round the headland's stones there is no sand to see; the water breathes: a torn collar that swells when a wave comes by and thins; at night all froth is less, a white net under the moon was hard */
 f=cut(f,'foam=smoothstep(1.-life','if(vSh.z<0.)life=max(life,vRock*(.40+.55*F.y)*smoothstep(.40+1.1*F.y+.5*wide,0.,vVis+.7*gl))*(1.-max(uSf[12].x-.5,0.)*clamp(-vSh.z-16.,0.,1.));\nfoam=smoothstep(1.-life');
 sh.fragmentShader=f;}
/** Today's wave sheet beside the cove: its openness is not read off the mark. */
export const crest=(v:string)=>cut(v,'n.a=isle(at(1.)).a;','n.a=isle(at(1.)).a;if(n.a<0.)n.a=.9;');
/* the depth by the place, not by the corner: the sheet's 2 m squares drew their creases along the shelf's edge. Pebbles in drifts, stones between them: two looks at the reef's own small picture (cups) */
const PEBBLES=`${READ('f.a')}float e=d+2.6*(f.b-.5),v=coveMetres(d,1.,e);h=mix(h,coveBed(d,e),k);d=mix(d,v,k);
vec4 a=texture2D(uSkin,q*.27+.13),b=texture2D(uSkin,q.yx*.71+.41);float drift=smoothstep(.46,.66,.55*f.g+.45*a.b+.10*sin(q.x*.31+q.y*.23)),big=smoothstep(.10,.30,a.g)*smoothstep(.40,.62,a.a+.35*drift-.12),small=smoothstep(.12,.34,b.g)*drift;
sand=sandAt(h)*(.84+.16*f.g+.10*f.b);c=net(q)*smoothstep(.02,.30,h)*vD.x;
k*=smoothstep(3.4,2.,h);sand*=mix(vec3(1.),mix(vec3(.62,.60,.58),vec3(.98,.88,.80),b.b)*(.72+.5*b.g),small*.62*k);sand*=mix(vec3(1.),mix(vec3(.46,.47,.50),vec3(.86,.74,.68),a.b)*(.66+.62*a.g),big*.85*k);`;
/** The sea floor one sees through the water: the shelf, its pebbles. */
export function bed(m:{vertexShader:string;fragmentShader:string}){
 const deep=/p\.y-=(\([^;]*\));/.exec(m.vertexShader)![1];
 m.vertexShader=cut(cut(m.vertexShader,'void main(){',COVE_GLSL+'void main(){'),`p.y-=${deep};`,`if(f.a<0.){${READ('f.a')}p.y-=mix(${deep},coveBed(f.r,f.r+2.6*(f.b-.5)),k*w);}else p.y-=${deep};`);
 m.fragmentShader=cut(cut(m.fragmentShader,'void main(){',COVE_GLSL+'void main(){'),'vec3 sand=sandAt(h)*(.81+.16*f.g+.12*f.b);',`vec3 sand=sandAt(h)*(.81+.16*f.g+.12*f.b);if(f.a<0.){${PEBBLES}}`);}
/** Patches for the reef one sees through the water, seven numbers each (../water/reefTropical.ts scatter). */
export const more:readonly number[]=MORE;
/** No corals stand on the shelf: its sand lies over them. */
export const onShelf=(x:number,z:number,d:number)=>d<17&&shelfAt(x,z)>.3;
/** Marks the field (half floats, RGBA, w x h texels of `step` m from x0, z0) after the floor is painted (seaFloorPaint.ts), which writes the same number. A painted reef that reaches in over the limit stays today's sea, whole:
 *  the cove begins at its edge (a straight line through a dark garden showed from the air). From there EDGE metres to all cove, 8 more to all shelf (on the south side it is quicker, bay.ts); before the headland the shelf thins out over 12 m, the ground's own ends on a line there. The pool's blue thins out over 45 m towards the limit. The distance goes back to the true one (`dist`, metres to the sand): the
 *  painter's bays and tongues moved it by a third at 9 m, and the froth on the sea ran ahead of its wave. */
export function mark(data:Uint16Array,w:number,h:number,x0:number,z0:number,step:number,to:(v:number)=>number,from:(v:number)=>number,dist?:(x:number,z:number)=>number){
 const L=COVE_LIMIT,i0=Math.floor((L.minX-x0)/step)-2,j0=Math.floor((L.minZ-z0)/step)-2,W=Math.ceil((L.maxX-L.minX)/step)+5,H=Math.ceil((L.maxZ-L.minZ)/step)+5,far=new Float32Array(W*H).fill(1e3),X=(i:number)=>x0+(i0+i+.5)*step,Z=(j:number)=>z0+(j0+j+.5)*step,at=(k:number)=>((j0+Math.floor(k/W))*w+i0+k%W)*4,
  reef=(k:number)=>from(data[at(k)+3])>2.02&&from(data[at(k)])>0,todo:number[]=[];
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const x=X(i),z=Z(j),south=z>=L.maxZ-step;if(x>L.minX+step&&x<L.maxX-step&&z>L.minZ+step&&!south)continue;const k=j*W+i;if(!south)far[k]=0;if(reef(k)){far[k]=0;todo.push(k);}}
 while(todo.length){const k=todo.pop()!,i=k%W;for(const n of [i>0?k-1:-1,i<W-1?k+1:-1,k-W,k+W])if(n>=0&&n<W*H&&far[n]>0&&reef(n)){far[n]=0;todo.push(n);}}
 const q=step*Math.SQRT2,near=(k:number,o:number[][])=>{const i=k%W;for(const [a,b,c] of o)if(i+a>=0&&i+a<W&&k+b*W>=0&&k+b*W<W*H)far[k]=Math.min(far[k],far[k+a+b*W]+c);};
 for(let k=0;k<W*H;k++)near(k,[[-1,0,step],[0,-1,step],[-1,-1,q],[1,-1,q]]);for(let k=W*H-1;k>=0;k--)near(k,[[1,0,step],[0,1,step],[1,1,q],[-1,1,q]]);
 for(let k=0;k<W*H;k++){const x=X(k%W),z=Z(Math.floor(k/W)),D=Math.min(far[k],(L.maxZ-step-z)*EDGE/EDGE_SOUTH),o=at(k),c=smooth(D/EDGE);if(!(D>0))continue;const d=dist?dist(x,z):from(data[o]),out=smooth((d-20)/10);
  data[o+3]=to(-(MARK+(c<1?c:1+shelfAt(x,z)*smooth((D-EDGE)/8)*smooth((201-z)/12)*(1-out)+smooth((D-EDGE)/45)*out)));if(dist&&d>2)data[o]=to(from(data[o])*(1-c)+d*c);
  // against a rock face the water is deep: read as a beach it showed pale sand under the rock's foot, cut off in squares of a metre
  let r=c>.5?toRock(x,z):99;if(c>.5)for(const [u,v,,q] of HEADLAND_STONES)r=Math.min(r,Math.hypot(x-u,z-v)-q*.7+.6);if(r<3.4){const deep=1.9*smooth((3.4-r)/1.2);if(from(data[o])<deep)data[o]=to(deep);}}}
export {coveWave as wave} from './coveWave';
