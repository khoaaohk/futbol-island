import {moveOg,ogMoveSlugs} from '@/lib/site/moveOg';
/** /learn/soccer-skill-moves/<move>/og-es.png: a public move's share picture (lib/site/moveOg.tsx). Built once, at build time. */
export const dynamic='force-static';
export const dynamicParams=false;
export const generateStaticParams=ogMoveSlugs;
export function GET(_req:Request,{params}:{params:{slug:string}}){return moveOg(params.slug,true);}
