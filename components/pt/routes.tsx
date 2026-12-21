import type {Metadata} from 'next';
import {diagramUrl,formationImage,positionImage} from '@/lib/site/guides';
import {PT_HUBS,ptPosition,ptRule,ptTerm} from '@/lib/i18n/pt/registry';
import {ptMeta} from '@/lib/i18n/pt/seo';
import {hasPt} from '@/lib/i18n/ptPaths';
import {PositionPtPage,PositionsHubPtPage,RulePtPage,TermPtPage} from './pages/GuidesPt';
import {ChartPtPage} from './pages/ChartsPt';
import {CHARTS_PT} from '@/lib/i18n/pt/charts';
import {CHARTS} from '@/lib/site/sizes';
/**
 * The pt-BR route table (pt-BR pilot, Dec 21 2026): English path -> metadata + page. Only paths in lib/i18n/ptPaths.ts PT_PAGES
 * resolve, so the language switch, hreflang, the sitemap and this table always agree (tests/pt-pages.cjs renders each one).
 */
export type PtRoute={meta:()=>Metadata;render:()=>JSX.Element};
const R='/learn/soccer-rules/',T='/learn/soccer-terms/',P='/learn/soccer-positions/';
export function ptRoute(enPath:string):PtRoute|null{
 if(!hasPt(enPath))return null;
 const H=PT_HUBS.positions;
 if(enPath===H.enPath)return {meta:()=>ptMeta(H.title,H.description,enPath,{url:formationImage('11v11-4-3-3'),alt:'Diagrama das onze posições num 4-3-3'}),render:()=><PositionsHubPtPage/>};
 {const c=CHARTS.find(x=>x.path===enPath);if(c){const e=CHARTS_PT[c.slug];if(!e)return null;
  return {meta:()=>ptMeta(e.title,e.description,enPath,{url:diagramUrl(c.picture),alt:e.pictureTitle}),render:()=><ChartPtPage slug={c.slug}/>};}}
 if(enPath.startsWith(R)){const r=ptRule(enPath.slice(R.length));if(!r)return null;
  return {meta:()=>ptMeta(r.title,r.desc,enPath,{url:diagramUrl(r.picture),alt:`Diagrama: ${r.name.toLowerCase()} no futebol`}),render:()=><RulePtPage r={r}/>};}
 if(enPath.startsWith(T)){const t=ptTerm(enPath.slice(T.length));if(!t)return null;
  return {meta:()=>ptMeta(t.title,t.desc,enPath,{url:diagramUrl(t.picture),alt:`Diagrama: ${t.name.toLowerCase()} no futebol`}),render:()=><TermPtPage t={t}/>};}
 if(enPath.startsWith(P)){const p=ptPosition(enPath.slice(P.length));if(!p)return null;
  return {meta:()=>ptMeta(p.title,p.desc,enPath,{url:positionImage(p.slug),alt:`Diagrama de onde joga: ${p.name.toLowerCase()}`}),render:()=><PositionPtPage p={p}/>};}
 return null;
}
