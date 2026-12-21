import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
import {esPageRef} from '@/components/es/esRequest';
import {ptRoute} from '@/components/pt/routes';
/**
 * Every pt-BR page (pt-BR pilot, Dec 21 2026; docs/i18n/PT-PILOT.md): /pt + the English path, one dispatcher (components/pt/routes.tsx),
 * built like the Spanish section (app/es/[[...path]]/page.tsx): nothing is prerendered at build (generateStaticParams returns []),
 * each page renders on its first request and is then cached until the next deploy, so the pages add no build work.
 */
export const dynamicParams=true;
export const revalidate=false;
export const generateStaticParams=()=>[] as {path?:string[]}[];
const pathOf=(p?:string[])=>'/'+(p??[]).join('/');
export function generateMetadata({params}:{params:{path?:string[]}}):Metadata{
 const r=ptRoute(pathOf(params.path));return r?r.meta():{};
}
export default function PtPage({params}:{params:{path?:string[]}}){
 const en=pathOf(params.path),r=ptRoute(en);if(!r)notFound();
 esPageRef().en=en;// "Última atualização" in PtGuideEnd (the English twin's date, lib/site/lastmod.ts)
 return r.render();
}
