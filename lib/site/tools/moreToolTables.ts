import {CLUB_WORDS,NOTES} from './teamNames';
import {AGE_LENGTH,PLAN_AGES,PLAN_LENGTHS} from './practicePlan';
import {FORMATS,show,showGoal,type FieldFormat} from './fieldSizes';
import {LEVELS,VARIATIONS,type Variation} from './juggling';
/**
 * The numbers in the five second-batch tool pages' tables (Nov 22 2026), computed from the tools' own data so a table can never
 * disagree with its tool. Read by ./newToolTables.ts filledTables(); the table's label and head stay in the page words.
 */
type Lang='en'|'es';
const n=(es:boolean,v:number)=>es?String(v).replace('.',','):String(v);
const YEARS:Record<string,[string,string]>={U6:['5 and 6','5 y 6 años'],U8:['7 and 8','7 y 8 años'],U10:['9 and 10','9 y 10 años'],U12:['11 and 12','11 y 12 años']};
export const VARIATION_NAME:Record<Lang,Record<Variation,string>>={en:{feet:'Both feet',weak:'Weak foot only',thigh:'Thighs only',head:'Head (age 11 and over)'},es:{feet:'Los dos pies',weak:'Solo el pie malo',thigh:'Solo los muslos',head:'Cabeza (desde 11 años)'}};
export function whoPlays(f:FieldFormat,lang:Lang){const es=lang==='es',a=(s:string)=>es?s.replace(' to ',' a ').replace(' and up',' en adelante').replace(' and ',' y '):s;
 const parts=[f.ages.us&&(es?`EE. UU.: ${a(f.ages.us)}`:`US: ${f.ages.us}`),f.ages.en&&(es?`Inglaterra: ${a(f.ages.en)}`:`England: ${f.ages.en}`)].filter(Boolean);
 return parts.length?parts.join('; '):(es?'Todas las edades':'All ages');}
const WHO_ES:Record<string,string>={'4v4':'Hasta 8 años (U6 a U8)','5v5':'U8 y U9 en Inglaterra','7v7':'9 y 10 años (U9 y U10)','9v9':'11 y 12 años (U11 y U12)','11v11':'Desde 13 años (U13)',futsal:'Todas las edades'};
function metricRows(id:'sizes'|'markings'):string[][]{const c=(v:number)=>String(v).replace('.',',');
 if(id==='sizes')return FORMATS.map(f=>{const g=(x:{w:number;h:number})=>`${c(showGoal(x.w,f.goal.u,'m'))} x ${c(showGoal(x.h,f.goal.u,'m'))} m`,ft=(x:{w:number;h:number})=>f.goal.u==='ft'?` (${c(x.w)} x ${c(x.h)} pies)`:'',rec=f.goalRec??f.goal;
  const L=f.metric?.length??f.length.map(v=>Math.round(show(v,f.unit,'m'))),W=f.metric?.width??f.width.map(v=>Math.round(show(v,f.unit,'m')));
  return [f.id==='futsal'?'Futsal':f.id,WHO_ES[f.id],`${g(rec)}${ft(rec)}${f.goalRec?`; máximo ${g(f.goal)}`:f.id==='4v4'?' como máximo':''}`,`${L[0]}-${L[1]} x ${W[0]}-${W[1]} m`,f.ball==='futsal'?'De futsal (62-64 cm)':`Talla ${f.ball}`];});
 return FORMATS.filter(f=>f.penaltyArea).map(f=>{const d=(v:number)=>c(show(v,f.unit,'m')),laws=f.id==='11v11';/* the Laws' own metric figures: 16.5 and 5.5 m, 11 m, 9.15 m */
  return [f.id==='futsal'?'Futsal':f.id,laws?'16,5 x 40,3 m':`${d(f.penaltyArea!.depth)} x ${d(f.penaltyArea!.width)} m`,f.goalArea?(laws?'5,5 x 18,3 m':`${d(f.goalArea.depth)} x ${d(f.goalArea.width)} m`):'—',
   `${laws?'11':d(f.penaltyMark!)} m${f.secondMark?` (2.º punto ${f.secondMark} m)`:''}`,`${laws?'9,15':d(f.circle!)} m de radio`];});}
export function moreRows(slug:string,id:string,lang:Lang):string[][]|null{
 const es=lang==='es';
 if(slug==='soccer-team-name-generator'&&id==='origins')return [...CLUB_WORDS.filter(c=>c.id!=='fc'&&c.id!=='city').map(c=>[es&&c.es!==c.en?`${c.es} (${c.en})`:c.en,NOTES[lang][c.id]]),[es?'Fire (fuego)':'Fire',NOTES[lang].fire]];
 if(slug==='soccer-practice-plan-generator'&&id==='lengths')return PLAN_AGES.map(a=>{const [lo,hi]=AGE_LENGTH[a],ok=PLAN_LENGTHS.filter(m=>m>=lo&&m<=hi);
  return [a,es?YEARS[a][1]:`ages ${YEARS[a][0]}`,lo===hi?`${lo} min`:(es?`${lo} a ${hi} min`:`${lo} to ${hi} min`),ok.join(es?' o ':' or ')+' min'];});
 /* Dec 27 2026: the Spanish page in metres first (its readers are in Latin America and Spain and search for "arcos"), the source's yards and feet after */
 if(es&&slug==='youth-soccer-field-size-guide'&&(id==='sizes'||id==='markings'))return metricRows(id);
 if(slug==='youth-soccer-field-size-guide'&&id==='sizes')return FORMATS.map(f=>{const u=f.unit,g=f.goal.u==='ft'?'ft':'m';
  const goal=`${n(es,f.goalRec?.w??f.goal.w)} x ${n(es,f.goalRec?.h??f.goal.h)} ${g}${f.goalRec?(es?` (máx. ${n(es,f.goal.w)} x ${n(es,f.goal.h)})`:` (max ${f.goal.w} x ${f.goal.h})`):''}`;
  return [f.id,whoPlays(f,lang),`${f.length[0]}-${f.length[1]} x ${f.width[0]}-${f.width[1]} ${u}`,goal,f.ball==='futsal'?(es?'Balón de futsal (62-64 cm)':'Futsal ball (62-64 cm)'):(es?`Talla ${f.ball}`:`Size ${f.ball}`)];});
 if(slug==='youth-soccer-field-size-guide'&&id==='markings')return FORMATS.filter(f=>f.penaltyArea).map(f=>{const u=f.unit,d=(v?:number)=>v===undefined?'—':`${n(es,show(v,u,u))} ${u}`;
  return [f.id,`${n(es,f.penaltyArea!.depth)} x ${n(es,f.penaltyArea!.width)} ${u}`,f.goalArea?`${f.goalArea.depth} x ${f.goalArea.width} ${u}`:'—',d(f.penaltyMark)+(f.secondMark?(es?` (2.º punto ${f.secondMark} m)`:` (second mark ${f.secondMark} m)`):''),f.circle?(es?`${d(f.circle)} de radio`:`${d(f.circle)} radius`):'—'];});
 if(slug==='soccer-juggling-challenge'&&id==='levels')return VARIATIONS.map(v=>[VARIATION_NAME[lang][v],LEVELS[v].join(', ')]);
 return null;
}
