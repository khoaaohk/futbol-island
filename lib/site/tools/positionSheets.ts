import {formationsIn,type Formation} from '../formations';
import {POSITIONS} from '../positions';
import {place,PLAYERS_PER_TEAM} from '../pitch';
import {CREDIT,dotItems,fieldItems,INK,LETTER,LICENCE,wrapText,type Item,type Sheet} from './sheet';
import {DEFAULT_FORMATION} from './lineup';
import type {LsFile} from './lineupSheets';
/**
 * Field diagrams WITH POSITIONS, one page per small-sided game (SEO set 4, Dec 1 2026, branch seo-tools): "printable soccer field
 * diagram with positions", "7v7 soccer field diagram with build out line". The 11v11 version already exists as
 * /tools/soccer-field-diagrams/soccer-positions-and-numbers (printables.ts), so this adds 7v7, 9v9 and futsal. Each page has a
 * labelled sheet for every formation of its game (the dots carry the number and short name; a key beside the field gives the full
 * position name) and a write-in sheet (numbered dots, empty key lines) for players to fill in. Pages are served by the existing
 * printable route app/(site)/tools/soccer-field-diagrams/[sheet] (its own branch), NOT listed in PRINTABLES, so the protected
 * field diagrams hub keeps its layout. Facts: lib/site/sizes.ts chart rows (U.S. Soccer), lib/site/pitch.ts, FIFA Futsal Laws.
 */
export type PosFormat='7v7'|'9v9'|'futsal';
export type PositionSheetPage={format:PosFormat;slug:string;path:string;crumb:string;title:string;h1:string;description:string;lead:string;blurb:string;use:string[];files:LsFile[]};
const HUB='/tools/soccer-field-diagrams';
const fieldWord=(f:PosFormat)=>f==='futsal'?'futsal court':`${f} soccer field`;
const shapeWord=(s:string)=>s==='1-2-1'?'1-2-1 diamond':s;
const posName=(slug?:string)=>POSITIONS.find(p=>p.slug===slug)?.name??'';
/** Left / right from the short name (LB, RM, LW...), so the key says "Left back" rather than "Fullback". */
function fullName(label:string,pos?:string){const n=posName(pos);if(!n)return label;
 const side=/^L(?!CB|CM)/.test(label)&&label!=='LCB'?'Left ':/^R(?!CB|CM)/.test(label)&&label!=='RCB'?'Right ':'';
 const s=(side+n).toLowerCase();return s[0].toUpperCase()+s.slice(1);}
export function positionsDiagram(f:Formation,writeIn=false):Sheet{
 const fmt=f.format as PosFormat,{w,h}=LETTER.portrait,T=INK,spots=place(f.lines),cap=fieldWord(fmt);
 const items:Item[]=[{t:'text',x:40,y:66,text:`${cap[0].toUpperCase()+cap.slice(1)} with positions`,size:32,fill:T.ink,weight:700},
  {t:'text',x:40,y:96,text:writeIn?`Write the position next to each number. The shape is the ${shapeWord(f.shape)}.`:`The ${shapeWord(f.shape)}: ${PLAYERS_PER_TEAM[fmt]} players, with the number and short name on each dot.`,size:15,fill:T.soft}];
 const field=fieldItems(fmt,{x:40,y:126,w:470,h:h-196},{theme:T,sw:2.2});items.push(...field.items);
 spots.forEach((s,n)=>{const [x,y]=field.at(s.x,s.y);items.push(...dotItems(x,y,{n:s.n,label:writeIn?undefined:s.label,keeper:n===0,r:19,theme:T,size:13}));});
 let y=156;const x=540;items.push({t:'text',x,y,text:writeIn?'Number, position':'Number, short name, position',size:15,fill:T.soft,weight:700});
 for(const s of [...spots].sort((a,b)=>Number(a.n)-Number(b.n))){y+=writeIn?54:46;
  items.push({t:'circle',cx:x+16,cy:y-6,r:16,fill:s.n==='1'?T.keeper:T.dot,stroke:T.ink,sw:2},{t:'text',x:x+16,y,text:s.n,size:16,fill:T.ink,weight:700,anchor:'middle'});
  if(writeIn)items.push({t:'line',x1:x+44,y1:y+4,x2:w-40,y2:y+4,stroke:T.soft,sw:1});
  else items.push({t:'text',x:x+44,y,text:s.label,size:17,fill:T.ink,weight:700},{t:'text',x:x+100,y,text:fullName(s.label,s.pos),size:16,fill:T.ink});}
 y+=56;const note=fmt==='futsal'?'Futsal players rotate all the time, so a position is where a player starts. The names fixo, ala and pivot are used all over the world.'
  :'The numbers are a common coaching custom, not a rule: players can wear any shirt number.';
 for(const ln of wrapText(note,36)){items.push({t:'text',x,y,text:ln,size:14,fill:T.soft});y+=19;}
 items.push({t:'text',x:40,y:h-30,text:LICENCE,size:11,fill:T.soft},{t:'text',x:w-40,y:h-30,text:CREDIT,size:13,fill:T.ink,weight:700,anchor:'end'});
 const list=spots.map(s=>`${s.n} ${s.label}`).join(', ');
 return {w,h,bg:T.page,title:writeIn?`${cap[0].toUpperCase()+cap.slice(1)} positions worksheet (${shapeWord(f.shape)})`:`${cap[0].toUpperCase()+cap.slice(1)} diagram with positions: ${shapeWord(f.shape)}`,
  desc:writeIn?`A ${cap} seen from above with ${spots.length} numbered player dots in a ${shapeWord(f.shape)} and empty lines beside each number, for players to write in the position.`
   :`A ${cap} seen from above with a ${shapeWord(f.shape)} formation. Each dot carries its number and short name: ${list}. A key beside the field gives the full position name.`,items};
}
const files=(fmt:PosFormat):LsFile[]=>{const def=DEFAULT_FORMATION[fmt],list=[...formationsIn(fmt)].sort((a,b)=>(a.slug===def?-1:b.slug===def?1:0)),base=fmt==='futsal'?'futsal-court':`${fmt}-soccer-field`;
 return [...list.map(f=>({name:`${base}-positions-${f.shape}`,label:`${shapeWord(f.shape)} with positions`,note:f.best,sheet:()=>positionsDiagram(f)})),
  {name:`${base}-positions-worksheet`,label:'Write-in worksheet',note:`Numbered dots in the ${shapeWord(list[0].shape)}; players write the positions`,sheet:()=>positionsDiagram(list[0],true)}];};
const P=(slug:string)=>`${HUB}/${slug}`;
export const POSITION_SHEET_PAGES:readonly PositionSheetPage[]=[
 {format:'7v7',slug:'7v7-soccer-field-diagram-with-positions',path:P('7v7-soccer-field-diagram-with-positions'),crumb:'7v7 field with positions',
  title:'7v7 Soccer Field Diagram With Positions: Free Printable',h1:'7v7 soccer field diagram with positions',
  description:'Printable 7v7 soccer field diagram with positions: goalkeeper, defenders, midfielders and forward named, with build-out lines. Four formations.',
  lead:'A 7v7 soccer field diagram with every position named: the goalkeeper, two defenders, three midfielders and a forward of a 2-3-1, drawn on a 7v7 field with both build-out lines. There is a sheet for each 7v7 formation and a write-in worksheet.',
  blurb:'The 2-3-1 and three more shapes, every position named',
  use:['Nine- and ten-year-olds learn positions faster from a picture than from a list. Give each player this sheet at the first practice, point to their dot, and ask them to find the teammate they will pass to most. The key beside the field turns the short names on the dots (LB, CM, ST) into the full position names.',
   'The two dashed lines are the build-out lines of the U.S. Soccer 7v7 standards: when the goalkeeper has the ball, the other team must drop behind the line until the ball is played. Showing where defenders stand at a goal kick is easier on paper than on the grass. The worksheet version has numbered dots and empty lines, so players can write the positions themselves.']},
 {format:'9v9',slug:'9v9-soccer-field-diagram-with-positions',path:P('9v9-soccer-field-diagram-with-positions'),crumb:'9v9 field with positions',
  title:'9v9 Soccer Field Diagram With Positions: Free Printable',h1:'9v9 soccer field diagram with positions',
  description:'Printable 9v9 soccer field diagram with positions: the goalkeeper and eight field players named in a 3-2-3, plus four more shapes and a worksheet.',
  lead:'A 9v9 soccer field diagram with every position named: the goalkeeper and the eight field players of a 3-2-3, drawn on a 9v9 field. There is a sheet for each of the five 9v9 formations and a write-in worksheet for players.',
  blurb:'The 3-2-3 and four more shapes, every position named',
  use:['9v9 is where U11 and U12 players first play as a back line, a midfield and an attack, so positions start to have names they will keep in the full game: center back, fullback, winger, striker. The sheet draws each one in place and the key spells the name out, which helps players who are new to a line.',
   'Coaches use the formation versions to choose a shape for the season, and the worksheet as a quick quiz before a game: "write where you play, and who covers you when you go forward". Offside is called in 9v9, from the halfway line forward, so the field drawing also helps when you explain where an attacker may stand.']},
 {format:'futsal',slug:'futsal-court-diagram-with-positions',path:P('futsal-court-diagram-with-positions'),crumb:'Futsal court with positions',
  title:'Futsal Court Diagram With Positions: Fixo, Ala, Pivot',h1:'Futsal court diagram with positions',
  description:'Printable futsal court diagram with positions: goalkeeper, fixo, two alas and pivot named in a 1-2-1 diamond, plus the 2-2, 3-1 and a worksheet.',
  lead:'A futsal court diagram with the five positions named: the goalkeeper, the fixo at the back, two alas on the sides and the pivot up front, in the 1-2-1 diamond. There is a sheet for each futsal formation and a write-in worksheet.',
  blurb:'Goalkeeper, fixo, alas and pivot on the court',
  use:['Futsal positions have their own names: the fixo is the last court player, the alas play on the two sides and the pivot is the target up front. Outdoor players meet these words for the first time in a winter futsal season, and a sheet with the names on the court is the quickest way to learn them.',
   'Futsal players rotate all the time, so each position is a starting place more than a fixed job. Use the diamond sheet to teach the roles, the 2-2 sheet for simple rotations, and the worksheet to check that everyone can name the four court positions. The court is drawn with its rounded penalty areas and both penalty marks (FIFA Futsal Laws, Law 1).']},
].map(p=>({...p,format:p.format as PosFormat,files:files(p.format as PosFormat)}));
export const positionSheetBySlug=(slug:string)=>POSITION_SHEET_PAGES.find(p=>p.slug===slug);
export const positionSheetPathFor=(fmt:string)=>POSITION_SHEET_PAGES.find(p=>p.format===fmt)?.path;
