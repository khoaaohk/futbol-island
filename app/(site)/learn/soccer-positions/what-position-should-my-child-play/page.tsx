import GapPageView from '@/components/site/visual/GapPageView';
import {gapByKey} from '@/lib/site/gapPages';
import {pageMeta} from '@/lib/site/seo';
/** /learn/soccer-positions/what-position-should-my-child-play (ai-visibility, Nov 27 2026): a gap page, data in lib/site/gapPages.ts ('which-position'). */
export const dynamic='force-static';
const p=gapByKey('which-position')!;
export const metadata=pageMeta(p.title,p.desc,p.path,{whole:true,image:{url:p.image,alt:p.imageAlt}});
export default function Page(){return <GapPageView p={p}/>;}
