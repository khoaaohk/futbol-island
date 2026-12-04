import GapPageView from '@/components/site/visual/GapPageView';
import {explainByKey} from '@/lib/site/explainPages';
import {pageMeta} from '@/lib/site/seo';
/** /learn/soccer-positions/types-of-midfielders (SEO new pages, Dec 4 2026): an explain page, data in lib/site/explainPages.ts ('types-of-midfielders'), rendered by the gap-page view. */
export const dynamic='force-static';
const p=explainByKey('types-of-midfielders')!;
export const metadata=pageMeta(p.title,p.desc,p.path,{whole:true,image:{url:p.image,alt:p.imageAlt}});
export default function Page(){return <GapPageView p={p}/>;}
