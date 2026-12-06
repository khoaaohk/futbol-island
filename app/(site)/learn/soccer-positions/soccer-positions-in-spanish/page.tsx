import GapPageView from '@/components/site/visual/GapPageView';
import {gapByKey} from '@/lib/site/gapPages';
import {pageMeta} from '@/lib/site/seo';
/** /learn/soccer-positions/soccer-positions-in-spanish (SEO question pages, Dec 5 2026): data in lib/site/askPages.ts ('positions-spanish'), Spanish words in lib/i18n/es/askPages.ts, rendered by the gap-page view. */
export const dynamic='force-static';
const p=gapByKey('positions-spanish')!;
export const metadata=pageMeta(p.title,p.desc,p.path,{whole:true,image:{url:p.image,alt:p.imageAlt}});
export default function Page(){return <GapPageView p={p}/>;}
