import {MOVES_HUB_EN,MovesHubView} from '@/components/site/moves/MovePages';
import {MOVES_HUB_PATH,movesRobots} from '@/lib/site/skillMovesPublic';
import {pageMeta} from '@/lib/site/seo';
/** /learn/soccer-skill-moves: the skill-moves library's index, by job and by level (Nov 26 2026). Spanish twin: /es + this path. */
export const dynamic='force-static';
export const metadata={...pageMeta(MOVES_HUB_EN.title,MOVES_HUB_EN.desc,MOVES_HUB_PATH,{whole:true,type:'website',image:{url:'/moves/cruyff-turn/poster.webp',alt:'A bean player drags the ball behind the standing leg in a Cruyff turn'}}),robots:movesRobots()};
export default function Page(){return <MovesHubView lang="en"/>;}
