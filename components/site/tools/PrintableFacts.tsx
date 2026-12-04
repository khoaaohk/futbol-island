import {DataTable,Section} from '@/lib/site/GuideParts';
import {formationsIn} from '@/lib/site/formations';
import {NUMBERS,positionPath} from '@/lib/site/positions';
import {formatById,show,showGoal,type FieldFormat,type Unit} from '@/lib/site/tools/fieldSizes';
import type {Printable} from '@/lib/site/tools/printables';

/**
 * Dec 4 2026 (Search Console Nov 29: 7 of the 10 printable sheet pages were "Discovered / Crawled, currently not indexed"; on a
 * local crawl they had about 350 words of their own against about 870 on the tool pages Google does index). Each sheet page gets
 * one block of real content that belongs to that sheet alone, built only from data the site already sources:
 *  - a blank field template: the real field's sizes and markings for that game (lib/site/tools/fieldSizes.ts, U.S. Soccer, The FA,
 *    IFAB Law 1, FIFA Futsal Laws), so the page answers "how big is a 9v9 field?" next to the sheet you draw on;
 *  - a formation cheat sheet: who plays where in each shape, with the customary numbers, and each shape in one sentence
 *    (lib/site/formations.ts, the same rows the formation pages use);
 *  - the positions chart: the numbers 1 to 11 as a table, each linking to its position page (lib/site/positions.ts NUMBERS).
 * Server-rendered, no client JavaScript, existing Section / DataTable parts only.
 */
const FMT=(id:string)=>id==='futsal'?'futsal':id;
const range=(r:readonly [number,number],u:Unit)=>`${r[0]} to ${r[1]} ${u==='yd'?'yards':'meters'}`;
const inM=(r:readonly [number,number],u:Unit)=>u==='m'?'':` (about ${show(r[0],u,'m')} to ${show(r[1],u,'m')} m)`;
const goal=(f:FieldFormat)=>{const g=f.goal,ft=g.u==='ft';return `${ft?`${g.w} x ${g.h} ft`:`${g.w} x ${g.h} m`}${ft?` (about ${showGoal(g.w,'ft','m')} x ${showGoal(g.h,'ft','m')} m)`:''}${f.goalRec?`, ${f.goalRec.w} x ${f.goalRec.h} ft recommended`:''}`;};
const dist=(v:number,u:Unit)=>`${v} ${u==='yd'?'yards':'meters'}${u==='yd'?` (about ${show(v,'yd','m')} m)`:''}`;

/** One closing line per game, so no paragraph repeats across the template pages (tests/seo-tools.cjs). Facts from fieldSizes.ts. */
const CLOSE:Record<string,string>={
 '7v7':'U.S. Soccer gives these as ranges, so leagues often choose one size for all their fields. In England, The FA recommends 55 x 37 meters for 7v7 at U10 and U11. Check your own league’s rules before you mark a field.',
 '9v9':'The FA in England recommends 73 x 46 meters for 9v9 at U12 and U13, which is close to the top of the U.S. range. A smaller field inside the range means more touches for each player, so check what your league allows.',
 '11v11':'These are the limits in the Laws of the Game for non-international matches; leagues and schools often play on smaller fields inside them.',
 futsal:'A court near the small end of the range fits inside many school gyms. International matches need a bigger court: 38 to 42 meters long and 20 to 25 meters wide.',
};
function FieldFacts({f}:{f:FieldFormat}){
 const u=f.unit,ages=[f.ages.us&&`${f.ages.us} in the United States`,f.ages.en&&`${f.ages.en} in England`].filter(Boolean).join(', ');
 const fut=f.id==='futsal';
 const rows:[string,string][]=[
  ['Length (touchline)',range(f.length,u)+inM(f.length,u)],
  ['Width (goal line)',range(f.width,u)+inM(f.width,u)],
  ['Goal',goal(f)],
  ...(f.penaltyArea?[['Penalty area',fut?`${f.penaltyArea.depth} m deep, about ${f.penaltyArea.width} m wide, with rounded corners`:`${dist(f.penaltyArea.depth,u)} deep and ${dist(f.penaltyArea.width,u)} wide`] as [string,string]]:[]),
  ...(f.goalArea?[['Goal area',`${dist(f.goalArea.depth,u)} deep and ${dist(f.goalArea.width,u)} wide`] as [string,string]]:[]),
  ...(f.penaltyMark?[['Penalty mark',`${dist(f.penaltyMark,u)} from the goal line${f.secondMark?`; a second mark at ${f.secondMark} m`:''}`] as [string,string]]:[]),
  ...(f.circle?[['Center circle',`${dist(f.circle,u)} radius`] as [string,string]]:[]),
  ...(f.buildOut?[['Build-out lines','Halfway between each penalty area line and the halfway line'] as [string,string]]:[]),
  ['Ball',fut?'A futsal ball: 62 to 64 cm around and 400 to 440 g':`Size ${f.ball}`],
  ...(ages?[['Age groups',ages] as [string,string]]:[]),
 ];
 return <Section id="sizes" title={fut?'The real futsal court: sizes and markings':`The real ${FMT(f.id)} field: sizes and markings`}>
  <p>{fut
   ?`A futsal court is ${range(f.length,u)} long and ${range(f.width,u)} wide, with goals ${f.goal.w} m wide and ${f.goal.h} m high. The penalty area is drawn ${f.penaltyArea?.depth} m from the goal, and there are two penalty marks: one at ${f.penaltyMark} m and a second one at ${f.secondMark} m. These are the sizes in the FIFA Futsal Laws of the Game; the template above keeps the same markings in proportion.`
   :`${f.id==='11v11'?'An':'A'} ${f.id} field is ${range(f.length,u)} long and ${range(f.width,u)} wide${inM(f.length,u)?`, about ${show(f.length[0],u,'m')} to ${show(f.length[1],u,'m')} meters long`:''}, ${f.id==='11v11'?'with goals 8 yards wide and 8 feet high':`with goals no bigger than ${f.goal.w} x ${f.goal.h} feet`}${ages?`. It is the game for ${ages}`:''}. The template above has the same markings in proportion, so what you draw on paper matches what the players see on the grass.`}</p>
  <DataTable label={`${FMT(f.id)} field sizes`} head={['Part of the field','Size']} rows={rows}/>
  <p>{CLOSE[f.id]??''} The <a href="/tools/youth-soccer-field-size-guide">youth soccer field size guide</a> has every format side by side and a cone plan for marking one out.</p>
 </Section>;
}

const WHO_INTRO:Record<string,string>={
 '7v7':'On this sheet the numbers match the ones the same jobs have in the full game: the right back is 2, the central midfielder 8 and the striker 9. So a player who moves up to 9v9 and 11v11 keeps the same number for the same job.',
 '9v9':'Nine players is enough for three real lines. Count the players in each line below to see where a shape is strong: three at the back is safer, three up front attacks with more players.',
 '11v11':'These are the numbers of the classic 1 to 11 system: 1 is the goalkeeper and 9 is a striker in every shape, and in the shapes with a back four, 2 to 5 are the four defenders.',
 futsal:'Futsal positions have their own names: the fixo at the back, the alas on the sides and the pivot at the front. The letters on the sheet stand for those jobs, and players swap between them a lot during a game.',
};
function WhoPlaysWhere({format}:{format:Exclude<Printable['format'],undefined>}){
 const list=formationsIn(format);
 return <Section id="who" title="Who plays where in each shape">
  <p>{WHO_INTRO[format]} The table gives every shape on the sheet line by line, with the number or letter on each dot, and the shape in one sentence.</p>
  <DataTable label={`Who plays where in each ${FMT(format)} shape`} head={['Formation','Line by line (number on the sheet)','In one sentence']}
   rows={list.map(f=>[<a key={f.slug} href={f.path}>{f.shape}</a>,
    f.lines.filter(l=>!/keeper/i.test(l.name)).map(l=>`${l.name}: ${l.spots.map(s=>`${s.label} ${s.n}`).join(', ')}`).join(' · '),
    f.answer.split(/(?<=\.)\s/)[0]])}/>
 </Section>;
}

function NumbersTable(){
 return <Section id="numbers" title="The numbers 1 to 11, one by one">
  <p>In the usual coaching custom, number 1 is the goalkeeper, 2 to 5 are the defenders and 9 is the striker. It is a habit, not a rule: players can wear any shirt number, and some countries use the numbers differently. This table is the sheet in words, with a link to each position’s page.</p>
  <DataTable label="Soccer positions by number" head={['Number','Position','What the player does']}
   rows={NUMBERS.map(n=>[String(n.n),<a key={n.n} href={positionPath(n.slug)}>{n.name}</a>,n.line])}/>
 </Section>;
}

export default function PrintableFacts({p}:{p:Printable}){
 if(p.kind==='template'&&p.format){const f=formatById(p.format);return f?<FieldFacts f={f}/>:null;}
 if(p.kind==='cheat-sheet'&&p.format)return <WhoPlaysWhere format={p.format}/>;
 if(p.kind==='positions')return <NumbersTable/>;
 return null;
}
