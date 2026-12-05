import {hubOg} from '@/lib/site/moveOg';
/** /learn/soccer-skill-moves/og-es.png: the skill-moves hub's share picture (lib/site/moveOg.tsx). Built once, at build time. */
export const dynamic='force-static';
export function GET(){return hubOg(true);}
