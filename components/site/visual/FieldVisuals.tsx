import v from './visual.module.css';
/**
 * Two teaching drawings for the Dec 4 2026 explain pages (lib/site/explainPages.ts), in the same flat style and the same CSS as
 * the positions pitch and the referee's cards in ./Visuals (no new design language):
 *  - FieldMarkings: a full-size field drawn to scale from IFAB Law 1 (105 x 68 m, attacking up), every line numbered. Each number
 *    links to its row below (#mk-<id>), lit by CSS :target, exactly like the tappable positions pitch. No client JavaScript.
 *  - RefSignals: one small figure per referee or assistant-referee signal, beside its name, its meaning and what happens next
 *    (the referee's-cards layout). Arm angles are degrees from straight down (90 = out to the side, 180 = straight up).
 * Every drawing has a <title>/<desc>, and the same facts are in the text next to it.
 */
const INK='#14221d',PAPER='#ffffff',GOLD='#e9c16b',GRASS='#1d6b55',YEL='#f2c230',RED='#d6402b';

/* ---------- the field markings, to scale ---------- */
/** One numbered marking: where its number sits on the drawing, in metres (x across 0-68, y up the field 0-105). */
export type Marking={id:string;n:number;name:string;size:string;job:string;x:number;y:number;href?:string};
const FW=68,FL=105,K=3,OX=18,OY=22,VW=FW*K+2*OX,VH=FL*K+2*OY;
const X=(m:number)=>OX+m*K,Y=(m:number)=>OY+(FL-m)*K;
function Ends(){
 const line={fill:'none',stroke:PAPER,strokeWidth:1.6,strokeOpacity:.92} as const,c=FW/2;
 const end=(top:boolean)=>{const y=(m:number)=>Y(top?FL-m:m),r=9.15*K,dx=Math.sqrt(9.15**2-5.5**2)*K;
  return <g key={top?'t':'b'}>
   <path {...line} d={`M${X(c-20.16)} ${y(0)}V${y(16.5)}H${X(c+20.16)}V${y(0)}`}/>
   <path {...line} d={`M${X(c-9.16)} ${y(0)}V${y(5.5)}H${X(c+9.16)}V${y(0)}`}/>
   <circle cx={X(c)} cy={y(11)} r={1.6} fill={PAPER}/>
   <path {...line} d={`M${X(c)-dx} ${y(16.5)}A${r} ${r} 0 0 ${top?0:1} ${X(c)+dx} ${y(16.5)}`}/>
   <rect x={X(c-3.66)} y={top?y(0)-2*K:y(0)} width={7.32*K} height={2*K} fill="none" stroke={PAPER} strokeWidth={2.4}/>
  </g>;};
 /* a corner arc (1 m) and its flag, which points away from the field (sy: -1 bottom corners, 1 top corners) */
 const corner=(x:number,y:number,sx:number,sy:number)=>{const d=sy>0?-1:1,fy=Y(y)+d*11;return <g key={`${x}${y}`}>
  <path {...line} d={`M${X(x)} ${Y(y)+sy*K}A${K} ${K} 0 0 ${sx*sy<0?1:0} ${X(x)+sx*K} ${Y(y)}`}/>
  <line x1={X(x)} y1={Y(y)} x2={X(x)} y2={fy} stroke={INK} strokeWidth={1.4}/><path d={`M${X(x)} ${fy}l${sx*7} ${-d*2.5}l${-sx*7} ${-d*2.5}z`} fill={GOLD}/></g>;};
 return <>
  <rect {...line} x={X(0)} y={Y(FL)} width={FW*K} height={FL*K}/>
  <line {...line} x1={X(0)} x2={X(FW)} y1={Y(FL/2)} y2={Y(FL/2)}/>
  <circle {...line} cx={X(c)} cy={Y(FL/2)} r={9.15*K}/><circle cx={X(c)} cy={Y(FL/2)} r={1.6} fill={PAPER}/>
  {end(false)}{end(true)}
  {corner(0,0,1,-1)}{corner(FW,0,-1,-1)}{corner(0,FL,1,1)}{corner(FW,FL,-1,1)}
 </>;
}
export function FieldMarkings({items,title,desc,more}:{items:readonly Marking[];title:string;desc:string;more?:string}){
 return <div className={v.posWrap} data-visual="field-markings">
  <svg className={v.posSvg} viewBox={`0 0 ${VW} ${VH}`} role="group" aria-labelledby="fm-t fm-d">
   <title id="fm-t">{title}</title><desc id="fm-d">{desc}</desc>
   <rect x={0} y={0} width={VW} height={VH} rx={14} fill={GRASS}/>
   <Ends/>
   {items.map(m=><a key={m.id} href={`#mk-${m.id}`} className={v.dot} aria-label={`${m.n}: ${m.name}`}>
    <circle cx={X(m.x)} cy={Y(m.y)} r={10} fill={GOLD} stroke={INK} strokeWidth={1.5}/>
    <text x={X(m.x)} y={Y(m.y)} dy=".35em" textAnchor="middle" fontSize={11} fontWeight={800} fill={INK} fontFamily="system-ui,-apple-system,sans-serif">{m.n}</text>
   </a>)}
  </svg>
  <div>
   {more&&<p className={v.cap}>{more}</p>}
   <ul className={v.posList}>{items.map(m=><li key={m.id} id={`mk-${m.id}`} className={v.posItem}>
    <span className={v.abbr}>{m.n}</span>
    <div><b>{m.href?<a href={m.href}>{m.name}</a>:m.name}</b><p>{m.job}</p><small>{m.size}</small></div></li>)}</ul>
  </div>
 </div>;
}

/* ---------- referee signals ---------- */
/** A pose: each arm's angle (degrees from straight down; 90 = out to the side, 180 = straight up), and what the hands hold. */
export type Pose={l:number;r:number;hold?:'flag-r'|'flag-both'|'yellow'|'red';forward?:boolean;screen?:boolean};
export type Signal={id:string;name:string;who:string;means:string;next:string;pose:Pose};
const SHX=36,SHY=30,ARM=24;
/* each arm starts at its own shoulder, 10 units out from the spine, so a raised arm passes beside the head, not through it */
const SH=10,hand=(side:-1|1,a:number):[number,number]=>[SHX+side*(SH+ARM*Math.sin(a*Math.PI/180)),SHY+ARM*Math.cos(a*Math.PI/180)];
function Figure({pose}:{pose:Pose}){
 const s={stroke:INK,strokeWidth:5,strokeLinecap:'round' as const,fill:'none'};
 /* forward (advantage): seen from the side, both arms straight out in front, to the right of the drawing */
 const [lx,ly]=pose.forward?[SHX+ARM,SHY-2]:hand(-1,pose.l),[rx,ry]=pose.forward?[SHX+ARM-1,SHY+5]:hand(1,pose.r);
 return <>
  <line x1={8} x2={64} y1={90} y2={90} stroke={GRASS} strokeWidth={3} strokeLinecap="round"/>
  <circle cx={SHX} cy={16} r={7.5} fill={INK}/>
  <line {...s} x1={SHX} y1={26} x2={SHX} y2={56}/>
  <line {...s} x1={SHX} y1={56} x2={SHX-8} y2={86}/><line {...s} x1={SHX} y1={56} x2={SHX+8} y2={86}/>
  {!pose.forward&&<line {...s} x1={SHX-SH} x2={SHX+SH} y1={SHY-2} y2={SHY-2}/>}
  <line {...s} x1={pose.forward?SHX:SHX-SH} y1={SHY-2} x2={lx} y2={ly}/><line {...s} x1={pose.forward?SHX:SHX+SH} y1={SHY-2} x2={rx} y2={ry}/>
  {pose.forward&&<path d={`M${SHX+ARM+6} ${SHY+1.5}h9m-4 -4l4 4l-4 4`} stroke={GOLD} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round"/>}
  {pose.hold==='flag-r'&&<rect x={rx-1} y={ry-11} width={11} height={8} fill={GOLD} stroke={INK} strokeWidth={1.2}/>}
  {pose.hold==='flag-both'&&<rect x={lx} y={ly-9} width={rx-lx} height={7} fill={GOLD} stroke={INK} strokeWidth={1.2}/>}
  {(pose.hold==='yellow'||pose.hold==='red')&&<rect x={rx-4} y={ry-14} width={9} height={12} rx={1.5} fill={pose.hold==='yellow'?YEL:RED} stroke={INK} strokeWidth={1.2}/>}
  {pose.screen&&<rect x={SHX-15} y={4} width={30} height={22} rx={2} fill="none" stroke={GOLD} strokeWidth={2.2} strokeDasharray="4 3"/>}
 </>;
}
export function RefSignals({items,caption}:{items:readonly Signal[];caption?:string}){
 return <figure className={v.fig} data-visual="referee-signals">
  <div className={v.cards}>{items.map(s=><div key={s.id} id={`sig-${s.id}`} className={v.cardRow}>
   <svg viewBox="0 -14 72 110" role="img" aria-label={`${s.name}: ${s.who}`}><title>{s.name}</title><desc>{`${s.who}. ${s.means}`}</desc><Figure pose={s.pose}/></svg>
   <div><b>{s.name}</b><p>{s.who}. {s.means}</p><p>{s.next}</p></div></div>)}</div>
  {caption&&<figcaption className={v.cap}>{caption}</figcaption>}
 </figure>;
}
