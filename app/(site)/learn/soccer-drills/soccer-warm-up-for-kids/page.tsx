import GapPageView from '@/components/site/visual/GapPageView';
import {gapByKey} from '@/lib/site/gapPages';
import {pageMeta} from '@/lib/site/seo';
/** /learn/soccer-drills/soccer-warm-up-for-kids (ai-visibility, Nov 27 2026): a gap page, data in lib/site/gapPages.ts ('warm-up'). */
export const dynamic='force-static';
const p=gapByKey('warm-up')!;
export const metadata=pageMeta(p.title,p.desc,p.path,{whole:true,image:{url:p.image,alt:p.imageAlt}});
export default function Page(){return <GapPageView p={p}/>;}
