import GapPageView from '@/components/site/visual/GapPageView';
import {gapByKey} from '@/lib/site/gapPages';
import {pageMeta} from '@/lib/site/seo';
/** /learn/soccer-rules/football-tennis-rules (SEO batch 1, Dec 17 2026): data in lib/site/askPages.ts ('football-tennis'), Spanish words in lib/i18n/es/askPages.ts, rendered by the gap-page view. */
export const dynamic='force-static';
const p=gapByKey('football-tennis')!;
export const metadata=pageMeta(p.title,p.desc,p.path,{whole:true,image:{url:p.image,alt:p.imageAlt}});
export default function Page(){return <GapPageView p={p}/>;}
