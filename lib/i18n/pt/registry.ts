import {RULES_HUB,ruleBySlug,type Rule} from '@/lib/site/rules';
import {TERMS_HUB,termBySlug,type TermPage} from '@/lib/site/terms';
import {POSITIONS_HUB,positionBySlug,type Position} from '@/lib/site/positions';
import type {Scene} from '@/lib/site/scenes';
import type {Line} from '@/lib/site/pitch';
import {RULES_PT} from './rules';
import {TERMS_PT} from './terms';
import {POSITIONS_HUB_PT,POSITIONS_PT} from './positions';
import type {CoachNotesEs,RuleEs,SceneEs} from '../es/types';
import {PT_POSITION_SLUGS,PT_RULE_SLUGS,PT_TERM_SLUGS,toPt} from '../ptPaths';
/**
 * pt-BR records merged over the English ones (pt-BR pilot, Dec 21 2026; the Spanish recipe, lib/i18n/es/registry.ts). English gives
 * the structure (diagram coordinates, links, dates); the pt record gives every word. A missing record or a non-1:1 array throws, and
 * tests/pt-pages.cjs fails first, so a half-translated page never ships.
 */
const need=<T,>(rec:Readonly<Record<string,T>>,slug:string,what:string):T=>{const x=rec[slug];if(!x)throw new Error(`pt-BR ${what} "${slug}" is missing (lib/i18n/pt)`);return x;};
const mergeScene=(s:Scene,e:SceneEs):Scene=>({...s,title:e.title,caption:e.caption,...(s.lineWord?{lineWord:e.lineWord??s.lineWord}:{})});
export type PtRule=Rule&{ptPath:string;notes:CoachNotesEs};
export type PtTerm=TermPage&{ptPath:string;notes:CoachNotesEs};
export type PtPosition=Position&{ptPath:string;notes:CoachNotesEs};
function ptExtra(slug:string,en:Rule['extra'],pt:RuleEs['extra']):Rule['extra']{
 if(!en)return undefined;if(!pt)throw new Error(`pt-BR ${slug}: no extra section`);
 if((pt.steps?.length??0)!==(en.steps?.length??0)||(pt.rows?.length??0)!==(en.rows?.length??0))throw new Error(`pt-BR ${slug}: extra is not 1:1`);
 return {id:en.id,title:pt.title,intro:pt.intro,steps:pt.steps?[...pt.steps]:undefined,head:pt.head?[...pt.head]:undefined,rows:pt.rows?.map(r=>[...r]),note:pt.note};
}
export function ptRule(slug:string):PtRule|null{
 const r=ruleBySlug(slug);if(!r||!(PT_RULE_SLUGS as readonly string[]).includes(slug))return null;const e=need(RULES_PT,slug,'rule');
 if(e.scenes.length!==r.scenes.length)throw new Error(`pt-BR rule ${slug}: ${e.scenes.length} scenes, English has ${r.scenes.length}`);
 return {...r,name:e.name,title:e.title,h1:e.h1,desc:e.desc,answer:e.answer,law:e.law,scenes:r.scenes.map((s,i)=>mergeScene(s,e.scenes[i])),
  refs:[...e.refs],mixups:e.mixups.map(m=>({...m})),formats:e.formats.map(f=>[f[0],f[1]] as [string,string]),faq:e.faq.map(f=>({...f})),ptPath:toPt(r.path),notes:e.notes,extra:ptExtra(slug,r.extra,e.extra)};
}
export function ptTerm(slug:string):PtTerm|null{
 const t=termBySlug(slug);if(!t||!(PT_TERM_SLUGS as readonly string[]).includes(slug))return null;const e=need(TERMS_PT,slug,'term');
 if((t.howFact&&!e.howFact)||(t.quizHow&&!e.quizHow))throw new Error(`pt-BR term ${slug}: howFact/quizHow missing`);
 return {...t,howFact:e.howFact,quizHow:e.quizHow,name:e.name,also:e.also,title:e.title,h1:e.h1,desc:e.desc,short:e.short,answer:e.answer,scene:mergeScene(t.scene,e.scene),howTitle:e.howTitle,
  how:[...e.how],mistakes:[...e.mistakes],formats:e.formats,faq:e.faq.map(f=>({...f})),ptPath:toPt(t.path),notes:e.notes,extra:ptExtra(slug,t.extra,e.extra)};
}
export function ptPosition(slug:string):PtPosition|null{
 const p=positionBySlug(slug);if(!p||!(PT_POSITION_SLUGS as readonly string[]).includes(slug))return null;const e=need(POSITIONS_PT,slug,'position');
 return {...p,numbers:p.numbers.replace(/ and /g,' e ').replace(/ or /g,' ou '),name:e.name,short:e.short,numberLine:e.numberLine,title:e.title,h1:e.h1,desc:e.desc,answer:e.answer,job:e.job,suits:e.suits,where:e.where,
  withBall:[...e.withBall],withoutBall:[...e.withoutBall],habits:e.habits.map(h=>({...h})),small:e.small,faq:e.faq.map(f=>({...f})),glance:{...e.glance},ptPath:toPt(p.path),notes:e.notes};
}
export const PT_RULES=():PtRule[]=>PT_RULE_SLUGS.map(s=>ptRule(s)!);
export const PT_TERMS=():PtTerm[]=>PT_TERM_SLUGS.map(s=>ptTerm(s)!);
export const PT_POSITIONS=():PtPosition[]=>PT_POSITION_SLUGS.map(s=>ptPosition(s)!);
/** The hubs: only the positions hub has a pt page in the pilot; rules and terms point to their English hubs (Portuguese crumb names). */
export const PT_HUBS={
 positions:{...POSITIONS_HUB_PT,path:toPt(POSITIONS_HUB.path),enPath:POSITIONS_HUB.path},
 rules:{crumb:'Regras do futebol',path:RULES_HUB.path},
 terms:{crumb:'Termos do futebol',path:TERMS_HUB.path},
};
/** Reading order per family ("Leia depois"): the pilot's pages in the English order. */
export const ptOrder=(family:'rules'|'terms'|'positions')=>family==='rules'?PT_RULES().map(r=>({path:r.ptPath,name:r.h1}))
 :family==='terms'?PT_TERMS().map(t=>({path:t.ptPath,name:t.name})):[{path:PT_HUBS.positions.path,name:PT_HUBS.positions.h1},...PT_POSITIONS().map(p=>({path:p.ptPath,name:p.name}))];
/** Diagram labels on position pitches: Brazilian team-sheet letters and line names (pt-glossary.ts). */
const SPOT:Readonly<Record<string,string>>={GK:'GOL',RB:'LD',LB:'LE',CB:'ZAG',LCB:'ZAG',RCB:'ZAG',ST:'CA',LS:'CA',RS:'CA',RM:'MD',LM:'ME',CM:'MC',LCM:'MC',RCM:'MC',
 DM:'VOL',LDM:'VOL',RDM:'VOL',CDM:'VOL',AM:'MEI',LAM:'MEI',RAM:'MEI',CAM:'MEI',RW:'PD',LW:'PE',RWB:'AD',LWB:'AE',ALA:'ALA',FIXO:'FIXO',PIVOT:'PIVÔ',BACK:'ATRÁS',FRONT:'FRENTE'};
const LINE:Readonly<Record<string,string>>={'Goalkeeper':'Goleiro','Defenders':'Defensores','Midfielders':'Meio-campistas','Striker':'Centroavante','Forwards':'Atacantes',
 'Strikers':'Atacantes','Attacking midfielders':'Meias ofensivos','Forward':'Atacante','Midfielder':'Meio-campista','Holding midfielder':'Volante',
 'Holding midfielders':'Volantes','Center backs':'Zagueiros','Back three':'Linha de três','Pivot':'Pivô','Fixo':'Fixo','Alas':'Alas',
 'Rear pair':'Dupla de trás','Front pair':'Dupla da frente','':''};
export const ptLines=(lines:readonly Line[]):Line[]=>lines.map(l=>({name:LINE[l.name]??l.name,spots:l.spots.map(s=>{const lab=SPOT[s.label]??s.label;return {...s,label:lab,n:s.n===s.label?lab:s.n};})}));
const list=(xs:string[])=>xs.length>1?`${xs.slice(0,-1).join(', ')} e ${xs[xs.length-1]}`:xs[0]??'';
/** pt-BR lib/site/pitch.ts describe() for the base shape (position pages). */
export function describePt(o:{format:string;what:string;lines:readonly Line[];highlight?:string}):string{
 const field=o.format==='futsal'?'uma quadra de futsal':`um campo de futebol ${o.format}`;
 const rows=o.lines.map(l=>`${l.name}: ${list(l.spots.map(s=>s.n===s.label?s.label:`${s.label} (${s.n})`))}`).join('. ');
 const n=o.lines.reduce((a,l)=>a+l.spots.length,0);
 return `Diagrama de ${o.what} em ${field}, visto de cima, com ${n} jogadores que atacam para cima. ${rows}.${o.highlight?` A posição de ${o.highlight} está marcada em dourado.`:''}`;
}
