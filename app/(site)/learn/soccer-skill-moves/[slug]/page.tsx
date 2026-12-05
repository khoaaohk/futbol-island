import {notFound} from 'next/navigation';
import {MovePageView} from '@/components/site/moves/MovePages';
import {MOVE_PAGES,movePageBySlug} from '@/lib/site/skillMovePages';
import {movePublic,moveRobots} from '@/lib/site/skillMovesPublic';
import {moveOgPath} from '@/lib/site/moveOg';
import {pageMeta} from '@/lib/site/seo';
/**
 * One skill move (Nov 26 2026): any entry of lib/site/skillMovePages.ts MOVE_PAGES, rendered by the one template
 * (components/site/moves/MovePages.tsx). The 3D bean opens by default in the viewer; text, steps and stills are complete without
 * script. Spanish twin: /es + this path (components/es/pages/MovesEs.tsx). robots from lib/site/skillMovesPublic.ts.
 */
export const dynamic='force-static';
export const dynamicParams=false;
export const generateStaticParams=()=>MOVE_PAGES.map(p=>({slug:p.slug}));
export function generateMetadata({params}:{params:{slug:string}}){
 const p=movePageBySlug(params.slug);if(!p)return {};
 return {...pageMeta(p.title,p.desc,p.path,{image:{url:movePublic(p.slug)?moveOgPath(p.slug,false):p.poster.src,alt:p.poster.alt}}),robots:moveRobots(p.slug)};
}
export default function Page({params}:{params:{slug:string}}){
 if(!movePageBySlug(params.slug))notFound();
 return <MovePageView slug={params.slug} lang="en"/>;
}
