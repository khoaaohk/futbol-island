import dynamic from 'next/dynamic';
import {retryImport} from '@/lib/retryImport';
import {Section} from '@/lib/site/GuideParts';
import {formationBySlug} from '@/lib/site/formations';
import {SHAPES} from '@/lib/site/tools/shapes';
import {lineupLinkFor} from '@/lib/site/tools/registry';
import {esLines} from '@/lib/i18n/es/registry';
import {toEs} from '@/lib/i18n/esPaths';
import {isProtected} from '@/lib/site/protectedPages';
import t from './tools.module.css';
/**
 * The lineup builder inside a formation guide (SEO set 3, Dec 1 2026, branch seo-tools; searches such as "alineacion 2 3 1 futbol 7",
 * "football formation creator 7 a side"). It sits right after the answer and opens on the page's own formation. Lazy: the builder is
 * its own client chunk (next/dynamic), but it is still server-rendered, so the field and the controls are in the HTML and there is no
 * layout shift when the script arrives. Pressing Print inside it prints only the lineup sheet (LineupBuilder `embedded`, the rule below).
 * Protected formation pages (lib/site/protectedPages.ts) never get it: the component renders nothing for them.
 */
const LineupBuilder=dynamic(()=>retryImport(()=>import('./LineupBuilder')));/* qa-robust: every lazy part retries its download */
const shapesEs=SHAPES.map(s=>({...s,lines:esLines(s.lines)}));
/* Print from the embedded builder: hide everything except the branch that holds the builder, then the builder's own print-only sheet */
const PRINT='@media print{html[data-print-only=lineup] body *:not(:has([data-embed-lineup])):not([data-embed-lineup]):not([data-embed-lineup] *){display:none!important}html[data-print-only=lineup] [data-embed-lineup]>:not([data-tool]){display:none!important}}';
export default function FormationLineup({slug,path,lang='en'}:{slug:string;path:string;lang?:'en'|'es'}){
 const f=formationBySlug(slug),es=lang==='es';
 if(!f||isProtected(es?toEs(path):path)||isProtected(path))return null;
 const full=lineupLinkFor(slug),href=es?toEs(full.split('#')[0])+full.slice(full.indexOf('#')):full;
 const fmt=f.format==='futsal'?'futsal':es?`fútbol ${f.format.split('v')[0]}`:f.format;
 return <Section id="build" title={es?`Arma tu alineación en ${f.shape}`:`Build your ${f.shape} lineup`}>
  <style dangerouslySetInnerHTML={{__html:PRINT}}/>
  <div className={t.embed} data-embed-lineup="">
   <p>{es?`El creador de alineaciones ya está en ${f.shape} de ${fmt}. Escribe un nombre en cada posición, toca dos jugadores para cambiarlos, y luego imprime la hoja o comparte un enlace. Los nombres se quedan en tu dispositivo.`
    :`The lineup builder is already set to the ${fmt} ${f.shape}. Type a name on each position, tap two players to swap them, then print the sheet or share a link. Names stay on your device.`}</p>
   <LineupBuilder shapes={es?shapesEs:SHAPES} initial={slug} lockFormat={f.format} lang={es?'es':undefined} embedded/>
   <p><a href={href}>{es?'Abrir el creador a pantalla completa':'Open the builder full-screen'}</a>{es?', con todas las formaciones y la hoja para imprimir.':', with every formation and the print sheet.'}</p>
  </div>
 </Section>;
}
