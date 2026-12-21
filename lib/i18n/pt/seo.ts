import type {Metadata} from 'next';
import {SITE_NAME} from '@/lib/site/seo';
import {languageAlternates} from '../esPaths';
import {toPt} from '../ptPaths';
/**
 * Metadata of a pt-BR page (pt-BR pilot, Dec 21 2026): its own canonical (/pt/…), hreflang en / es / pt-BR / x-default (the same
 * set the English and Spanish pages get, lib/i18n/esPaths.ts languageAlternates), Open Graph pt_BR. Titles <= 60 and descriptions
 * 70-155 characters (tests/pt-pages.cjs), used as they are.
 */
export function ptMeta(title:string,description:string,enPath:string,image?:{url:string;alt:string}):Metadata{
 const url=toPt(enPath),images=[image?{url:image.url,width:1200,height:630,alt:image.alt}:{url:'/opengraph-image.png',width:1200,height:630,alt:SITE_NAME}];
 return {title:{absolute:title},description,alternates:{canonical:url,languages:languageAlternates(enPath)},
  openGraph:{title,description,url,siteName:SITE_NAME,type:'article',locale:'pt_BR',alternateLocale:['en_US','es_US'],images},
  twitter:{card:'summary_large_image',title,description,images:[images[0].url]}};
}
