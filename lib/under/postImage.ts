/**
 * Where a post comes up through the water, seen from below (owner, Dec 29 2026: in their own view every post of the railway ended in a flat cut under the waves). The ceiling hides whatever stands over the water line, so
 * it has to show the post going on: far off the water's underside is a mirror, over your head a window, and in both a post goes on in one straight line with itself. So each post and each raked pile has its image, an
 * upright strip that the corner shader lays onto the ceiling, from the post towards the lens, just as wide as the post looks from there; the ripples fray it, the water swallows it as it swallows the post.
 * The strips are part of the ceiling's own net (surface.ts): no draw, no program, no picture more, and nothing is asked in any other pixel. Which of them are drawn is written into the index only when it changes.
 */
import {SHADES,TINT} from './water';
/** Something upright that comes through the water line, local metres: where it stands at the water line, half its width, how deep, which way the track runs there; `lean` = a raked pile: so far in, across the track, for each metre up. */
export type Upright={x:number;z:number;half:number;deep:number;yaw:number;lean?:number};
/** Rows of a strip, from the water line up (`plain` = the ones it has far off); across a post's: soft edge, corner, the edge turned to you (twice: each side has its own light), corner, soft edge; a pile's has one piece across. In full up to `near` metres; `room` = so many corners of triangles at most (tests/under-rail.cjs). */
export const IMAGE={rows:6,plain:[0,1,3,5],near:15,room:2600} as const;
const POST=[-3,-2,-1,1,2,3],PILE=[-1,1];
/** The corners of all strips (x = which one across, a pile's = 5 and its lean; y = how far along; z = the way the track runs; a post: x, z, half width, depth), and for each group (a bent) its triangles in full and plain. */
export function images(groups:readonly (readonly Upright[])[],first:number){const N=IMAGE.rows,wide=(u:Upright)=>u.lean===undefined?POST:PILE,n=groups.flat().reduce((a,u)=>a+N*wide(u).length,0),at=new Float32Array(n*3),post=new Float32Array(n*4),full:Uint16Array[]=[],plain:Uint16Array[]=[];let k=0;
 for(const g of groups){const f:number[]=[],p:number[]=[];for(const u of g){const across=wide(u),A=across.length,b=first+k,quads=(l:number[],rows:readonly number[],pieces:readonly (readonly [number,number])[])=>{for(let r=0;r+1<rows.length;r++)for(const [a,e] of pieces){const i=b+rows[r]*A,j=b+rows[r+1]*A;l.push(i+a,j+a,i+e,i+e,j+a,j+e);}};
   for(let r=0;r<N;r++)for(const x of across){at.set([u.lean===undefined?x:x*(5+u.lean),r/(N-1),u.yaw],k*3);post.set([u.x,u.z,u.half,u.deep],k*4);k++;}
   quads(f,[...Array(N).keys()],A===2?[[0,1]]:[[0,1],[1,2],[3,4],[4,5]]);quads(p,IMAGE.plain,A===2?[[0,1]]:[[0,1],[1,4],[4,5]]);}
  full.push(Uint16Array.from(f));plain.push(Uint16Array.from(p));}
 return{at,post,full,plain};}
/** The wood at the water line in the deck's shade (trestle.ts SHADE, a little of BARE), darkened as everything is so close under the top (water.ts softTop); measured against the posts themselves at 2 to 40 m, day, sunset and night. */
const LIT='.0625,.0469,.0225';
/** For the ceiling's corner shader. All strips lie in the water line itself, the lowest the swell ever comes: before the ceiling and before what of the post stands in the swell, and all in one plane, so that one always covers the other in the right order. Writes the image's own two varyings. */
export const IMAGE_CORNER=/* glsl */`attribute vec4 aPost;varying vec4 vPost;varying vec3 vPostC;uniform vec3 uAhead,uUp,uDown,uGlow,uSide,uFog,uOutCol,uKey,uAbove,uBelow,uSunDir;uniform vec2 uOutDir,uSlant;uniform float uSight,uTime;
${TINT}
${SHADES}vec4 postImage(){vec2 P=aPost.xy,t=vec2(sin(position.z),cos(position.z)),n=vec2(t.y,-t.x),d=P-uCam.xz;float e=abs(position.x),side=sign(position.x),D=max(length(d),.25),Y=max(-.01,uCam.y+.04);vec2 g=d/D,right=vec2(-g.y,g.x);
 /* it goes on as far as the mirror shows the whole post down to its foot, and in the window as far as the deck */float up=max(aPost.w,length(vec2(1.333*max(0.,uDeckB.z)+.4,.88*min(D,14.))))*position.y*position.y;
 /* the post is square: which two sides of it you see, and which of them on the left */float su=dot(g,t)<0.?1.:-1.,sv=dot(g,n)<0.?1.:-1.;vec2 a=(su*t-sv*n)*aPost.z;float lat=dot(a,right),k=lat<0.?1.:-1.,W=max(abs(lat),.01);vec2 c=e<1.5?(su*t+sv*n)*aPost.z:-a*k*side,face=side*k<0.?su*t:sv*n;
 /* so far (m) a ripple that leans by one moves it sideways, over its half width; and so wide its soft edge has to be */float amp=(.03+.40*smoothstep(0.,6.,up)*(1.-.75*smoothstep(16.,45.,D)))/max(W,.2),x=e>3.5?0.:e>2.5?side*(1.2+.7*amp):dot(c,right)/W;if(e>2.5&&e<3.5)c+=right*(x-side)*W;
 vec3 v=vec3(P.x+c.x,up-.06*step(position.y,.01),P.y+c.y)-uCam;v.y=max(v.y,.02);vec2 q=uCam.xz+v.xz*((Y-uCam.y)/v.y);float L=length(v),w=v.y/L;
 /* a raked pile leans in towards its deck: in the window you see that */if(e>3.5){float o=clamp(1.333*length(v.xz)/L,.05,.98);vec2 b=P+c-n*((e-5.)*min(uDeckB.z,(D-distance(q,uCam.xz))*sqrt(1.-o*o)/o)*smoothstep(.5,.75,w))-uCam.xz;q=uCam.xz+b*(distance(q,uCam.xz)/max(length(b),.1));}
 float far=length(vec3(q.x,Y,q.y)-uCam),air=smoothstep(.44,.68,w)*smoothstep(0.,2.6,up);
 /* its light: the sum by which the post gets its own there (water.ts lightUp), so that nobody sees where one ends and the other begins; in the window it is the post itself that you see, dark before the sky */float nl=dot(face,uSunDir.xz),b=broad(P);vec3 wood=vec3(${LIT})*(mix(uBelow,uAbove,.3536)*.5+uKey*(field(vec3(P.x,0.,P.y))*(.405+.405*b)*smoothstep(-.40,.95,nl)*(.36+1.22*(.58+.86*b)*smoothstep(-.25,.35,nl))));wood=max(vec3(0.),mix(vec3(dot(wood,vec3(.3,.55,.15))),wood,1.18));wood=mix(wood,uUp*.07+vec3(.014,.011,.008)+wood*.12,air);
 /* the water between swallows it as it swallows the post: all the way to where it seems to stand, in the window only as far as the surface. Far off it thins out as well: it never stands paler than the ceiling round it */vec3 keep=mix(exp(-max(0.,L-2.)*uFog)*(1.-smoothstep(uSight*.66,uSight*.97,L)),vec3(min(1.,1.32*exp(-max(0.,far-2.)*.036))),air);float thin=1.-keep.g;v/=L;/* beyond the surface the mirror's look goes down again, into darker water */vPostC=mix(mix(waterTint(v),waterTint(v*vec3(1.,-1.,1.))*.72,smoothstep(0.,4.,up)),wood,max(keep,.2));
 vPost=vec4(x,(1.-thin*thin*thin)*(1.-.35*min(1.,up/aPost.w))*(1.-smoothstep(.45,1.,up/aPost.w)),D,amp);
 /* the nearer post before the further one, their soft edges behind them all */return vec4(q.x,Y,q.y,e>2.5&&e<3.5?.0005:.006-.00006*min(D,70.));}
`;
/** At the head of the ceiling's pixel, which has its place `at` and the swell's slope there `sl`: the strips' pieces are long and flat, so in their pixels both are worked out again; round the post the ceiling then looks as the net beside it does. */
export const IMAGE_PLACE=/* glsl */`if(vPost.w>0.){vec3 d=at-uCam;d/=max(d.y,.02);for(int i=0;i<3;i++){sl=wave(uCam.xz+d.xz*(at.y-uCam.y));at.y=sl.z*uWave.x;}at.xz=uCam.xz+d.xz*(at.y-uCam.y);sl*=.75+.25*uWave.x;}`;
/** In the ceiling's pixel, after its own colour `col`: `bowed` = how far the ripple there leans across the look, `pane` = how far the window is open. */
export const IMAGE_PIXEL=/* glsl */`if(vPost.w>0.){float sn=clamp(1.333*length(v.xz),.05,.98),x=abs(vPost.x+bowed*vPost.w),M=1.2+.7*vPost.w,r=.10+.16*min(1.,vPost.w);col=mix(col,vPostC,mix(vPost.y,.95,pane)*mix(1.,clamp((uDeckB.z-at.y-.05-(vPost.z-distance(at.xz,uCam.xz))*sqrt(1.-sn*sn)/sn)*2.,0.,1.),min(1.,pane*4.))*(1.-smoothstep(1.-r,1.+r,x))*(1.-smoothstep(M-.22,M,abs(vPost.x))));}`;
