import {notFound} from 'next/navigation';
import GapPageView from '@/components/site/visual/GapPageView';
import {AGE_PAGES,agePageByKey} from '@/lib/site/agePages';
import {pageMeta} from '@/lib/site/seo';
/** /learn/soccer-age-groups/u8, u10, u12, u14 (Dec 1 2026, "win the specific searches"): one game guide per U.S. Soccer age band,
 *  data in lib/site/agePages.ts, rendered by the gap-page view (answer, key facts, tables, tappable pitch, checklist, quiz). */
export const dynamic='force-static';
export const dynamicParams=false;
export const generateStaticParams=()=>AGE_PAGES.map(p=>({band:p.key}));
export function generateMetadata({params}:{params:{band:string}}){
 const p=agePageByKey(params.band);if(!p)return {};
 return pageMeta(p.title,p.desc,p.path,{whole:true,image:{url:p.image,alt:p.imageAlt}});
}
export default function Page({params}:{params:{band:string}}){
 const p=agePageByKey(params.band);if(!p)notFound();
 return <GapPageView p={p}/>;
}
