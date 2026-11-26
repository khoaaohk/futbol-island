import JsonLd from '@/components/seo/JsonLd';
import MoveViewerLauncher from '@/components/site/moves/MoveViewerLauncher';
import m from '@/components/site/moves/moves.module.css';
import {Bullets,GuideIntro,LinkList,PlayEnd,Section,type Fact} from '@/lib/site/GuideParts';
import {guideCrumbs} from '@/lib/site/guides';
import {LIBRARY_PATH} from '@/lib/site/libraryPath';
import RailNav from '@/components/site/shell/RailNav';
import {pageRail,sec} from '@/lib/site/railNavMore';
import {PLAY_PATH,articleLd,pageMeta} from '@/lib/site/seo';
import {movePageBySlug,moveSteps} from '@/lib/site/skillMovePages';
import {SITE_UPDATED} from '@/lib/site/updated';
/**
 * Skill-moves library prototype (Nov 26 2026): the Cruyff turn. The direct answer, the 3D bean on tap (MoveViewerLauncher: no
 * three.js before the tap), the numbered steps from the move's own data with a still each, when to use it, mistakes, a drill
 * with its set-up drawn inline, the sourced history, related pages and the way into the game. Complete without script.
 * noindex for the prototype, in no sitemap or list (skill-moves/HANDOFF.md has the hub plan).
 */
export const dynamic='force-static';
const page=movePageBySlug('cruyff-turn')!;
export const metadata={...pageMeta(page.title,page.desc,page.path),robots:{index:false,follow:true}};
function DrillDiagram(){
 // 10-yard channel, seen from above: gate A at the bottom, the cone defender in the middle, gate B at the top.
 return <svg viewBox="0 0 300 220" role="img" aria-labelledby="drill-svg-t"><title id="drill-svg-t">Drill set-up: gate A at the bottom, a cone defender in the middle, gate B at the top. The player dribbles up, fakes a pass toward gate B, turns at the cone and dribbles back through gate A.</title>
  <rect x="8" y="8" width="284" height="204" rx="14" fill="#7fae62"/>
  <g fill="#f08a3c">{[[118,188],[182,188],[118,32],[182,32]].map(([x,y])=><path key={`${x}${y}`} d={`M${x-7} ${y+6}L${x} ${y-9}L${x+7} ${y+6}Z`}/>)}<path d="M143 118L150 98L157 118Z" fill="#c4475a"/></g>
  <g fill="#fff3d2" fontFamily="system-ui,sans-serif" fontSize="13" fontWeight="800"><text x="200" y="193">Gate A</text><text x="200" y="37">Gate B</text><text x="166" y="113">Defender</text></g>
  <path d="M150 182 L150 132" stroke="#fff3d2" strokeWidth="3" strokeDasharray="6 6" fill="none"/>
  <path d="M150 132 L150 84" stroke="#fff3d2" strokeWidth="2" strokeDasharray="2 6" fill="none" opacity=".75"/>
  <path d="M141 130 C128 140 126 160 132 182" stroke="#ffd451" strokeWidth="4" fill="none"/>
  <path d="M126 176 L132 188 L139 177" stroke="#ffd451" strokeWidth="4" fill="none" strokeLinejoin="round"/>
  <circle cx="150" cy="190" r="9" fill="#244d40"/><circle cx="150" cy="176" r="5" fill="#fff"/>
  <g fill="#fff3d2" fontFamily="system-ui,sans-serif" fontSize="12"><text x="30" y="80">Fake pass</text><text x="30" y="96">toward B</text><text x="30" y="150">Drag, turn,</text><text x="30" y="166">go back fast</text></g>
 </svg>;
}
export default function CruyffTurnPage(){
 const steps=moveSteps(page);
 const crumbs=guideCrumbs({name:page.name,path:page.path});
 // the side nav every internal page has (owner, Nov 20 and Nov 26 2026): Back, Overview, then this page's sections in page order
 const rail=pageRail('Cruyff turn: on this page',{href:LIBRARY_PATH,name:'Library'},[sec('watch','See it in 3D'),sec('steps','Step by step'),sec('when','When to use it'),sec('mistakes','Mistakes'),sec('drill','Practice drill'),sec('history','History'),sec('related','Keep learning'),sec('try','Try it')]);
 const facts:Fact[]=[{icon:'steps',label:'Steps',value:`${steps.length} steps`,href:'#steps'},{icon:'tag',label:'Made famous by',value:page.facts.who,href:'#history'},{icon:'link',label:'Touch',value:page.facts.foot},{icon:'diagram',label:'Use it when',value:page.facts.best,href:'#when'}];
 return <>
  <JsonLd data={articleLd({headline:page.title,path:page.path,description:page.desc,published:SITE_UPDATED.guides,modified:SITE_UPDATED.guides,about:`${page.name} (soccer skill move)`,teaches:page.answer})}/>
  <GuideIntro top rail={<RailNav rail={rail} current="#top"/>} crumbs={crumbs} h1={page.h1} lead={page.answer} facts={facts} onward={{play:{href:PLAY_PATH,label:'Try it in the game'},library:{href:LIBRARY_PATH,name:'Everything in the Library'}}}/>
  <Section id="watch" title="Watch the Cruyff turn in 3D">
   <MoveViewerLauncher move={page.move} poster={page.poster} alt={page.poster.alt}/>
  </Section>
  <Section id="steps" title="How to do it, step by step">
   <ol className={m.steps}>{steps.map(x=><li key={x.name} className={m.step}>
    <img src={x.img} width={400} height={300} alt={`Step: ${x.name.toLowerCase()}`} loading="lazy" decoding="async"/>
    <div><h3>{x.name}</h3><p>{x.say}</p></div>
   </li>)}</ol>
  </Section>
  <Section id="when" title="When to use it"><p>{page.when.intro}</p><Bullets items={page.when.items}/></Section>
  <Section id="mistakes" title="Common mistakes"><Bullets items={page.mistakes}/></Section>
  <Section id="drill" title={`Practice drill: ${page.drill.name.toLowerCase()}`}>
   <div className={m.drill}><DrillDiagram/><div><p>{page.drill.setup}</p><ol>{page.drill.steps.map(x=><li key={x}>{x}</li>)}</ol><p>{page.drill.coach}</p></div></div>
  </Section>
  <Section id="history" title="Where the Cruyff turn comes from">
   {page.history.map(x=><p key={x.slice(0,20)}>{x}</p>)}
   <p className={m.note}>Sources: {page.sources.map((x,i)=><span key={x.url}>{i>0?' · ':''}<a href={x.url}>{x.name}</a></span>)}</p>
  </Section>
  <Section id="related" title="Keep learning"><LinkList links={page.links}/></Section>
  <Section id="try" title="Try it in the game">
   <div className={m.tryBox}><p>{page.play.line}</p><p>{page.play.where}</p></div>
  </Section>
  <PlayEnd label="Play it on the island" bar="Try the Cruyff turn on the island"/>
 </>;
}
