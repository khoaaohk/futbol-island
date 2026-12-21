'use client';
import {usePathname} from 'next/navigation';
import {hasEs,toEn,toEs} from '../../lib/i18n/esPaths';
import {hasPt,ptToEn,toPt} from '../../lib/i18n/ptPaths';
import styles from '@/app/(site)/site.module.css';
/**
 * EN | ES (Spanish round 1, Nov 15 2026): a plain link to the same page in the other language, only where that page exists
 * (lib/i18n/esPaths.ts). Kid-safe: no geo or Accept-Language redirect, nothing stored; the reader chooses. It reads the path
 * (usePathname, prerendered into the HTML); the current language is plain text, the other one a link with hreflang.
 * Dec 21 2026 (pt-BR pilot, lib/i18n/ptPaths.ts): EN | ES | PT where a Brazilian Portuguese page exists.
 */
/** `compact`: only English (from a Spanish or pt page) or Español (from an English page), as one nav link (the es / pt header bar). */
export default function LangSwitch({compact}:{compact?:boolean}={}){
 const path=usePathname()||'/',fromEs=toEn(path),fromPt=fromEs===null?ptToEn(path):null,es=fromEs!==null,pt=fromPt!==null;
 const enPath=es?fromEs:pt?fromPt:path,withEs=hasEs(enPath),withPt=hasPt(enPath);if(!withEs&&!withPt)return null;
 if(compact)return es||pt?<a href={enPath} hrefLang="en" lang="en" data-lang-switch="">English</a>:withEs?<a href={toEs(enPath)} hrefLang="es" lang="es" data-lang-switch="">Español</a>:null;
 const cur=pt?'pt':es?'es':'en';
 const item=(l:'en'|'es'|'pt',label:string,href:string,tag:string)=>cur===l?<b aria-current="true">{label}</b>:<a href={href} hrefLang={tag} lang={tag}>{label}</a>;
 return <span className={styles.lang} data-lang-switch="">
  {item('en','EN',enPath,'en')}
  {withEs&&<><span aria-hidden="true">|</span>{item('es','ES',toEs(enPath),'es')}</>}
  {withPt&&<><span aria-hidden="true">|</span>{item('pt','PT',toPt(enPath),'pt-BR')}</>}
 </span>;
}
