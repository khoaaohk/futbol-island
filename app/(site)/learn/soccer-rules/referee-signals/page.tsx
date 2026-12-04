import GapPageView from '@/components/site/visual/GapPageView';
import {explainByKey} from '@/lib/site/explainPages';
import {pageMeta} from '@/lib/site/seo';
/** /learn/soccer-rules/referee-signals (SEO new pages, Dec 4 2026): an explain page, data in lib/site/explainPages.ts ('referee-signals'), rendered by the gap-page view. */
export const dynamic='force-static';
const p=explainByKey('referee-signals')!;
export const metadata=pageMeta(p.title,p.desc,p.path,{whole:true,image:{url:p.image,alt:p.imageAlt}});
export default function Page(){return <GapPageView p={p}/>;}
