import {MOVES_HUB_EN,MovesHubView} from '@/components/site/moves/MovePages';
import {MOVES_HUB_PATH,hubRobots} from '@/lib/site/skillMovesPublic';
import {pageMeta} from '@/lib/site/seo';
import {hubOgPath} from '@/lib/site/moveOg';
/** /learn/soccer-skill-moves: the skill-moves library's index, by job and by level (Nov 26 2026). Spanish twin: /es + this path. */
export const dynamic='force-static';
export const metadata={...pageMeta(MOVES_HUB_EN.title,MOVES_HUB_EN.desc,MOVES_HUB_PATH,{whole:true,type:'website',image:{url:hubOgPath(false),alt:'Soccer skill moves: a bean player swings one foot over the ball in a step-over'}}),robots:hubRobots()};
export default function Page(){return <MovesHubView lang="en"/>;}
