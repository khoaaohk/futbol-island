import GapPageView from '@/components/site/visual/GapPageView';
import {gapByKey} from '@/lib/site/gapPages';
import {pageMeta} from '@/lib/site/seo';
/** /learn/soccer-rules/can-you-score-directly (SEO question pages, Dec 5 2026): data in lib/site/askPages.ts ('score-directly'), Spanish words in lib/i18n/es/askPages.ts, rendered by the gap-page view. */
export const dynamic='force-static';
const p=gapByKey('score-directly')!;
export const metadata=pageMeta(p.title,p.desc,p.path,{whole:true,image:{url:p.image,alt:p.imageAlt}});
export default function Page(){return <GapPageView p={p}/>;}
