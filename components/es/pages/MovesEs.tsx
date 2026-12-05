import type {EsRoute} from '../routes';
import {esMeta} from '@/lib/i18n/es/seo';
import {MOVES_HUB_ES,MOVE_PAGES_ES} from '@/lib/i18n/es/skillMoves';
import {MovePageView,MovesHubView} from '@/components/site/moves/MovePages';
import {MOVES_HUB_PATH,movePageBySlug} from '@/lib/site/skillMovePages';
import {hubRobots,movePublic,moveRobots} from '@/lib/site/skillMovesPublic';
import {hubOgPath,moveOgPath} from '@/lib/site/moveOg';
/** The Spanish skill-moves pages (Nov 26 2026): /es/learn/soccer-skill-moves and each move (English slugs, lib/i18n/esPaths.ts). */
export function movesEsRoute(enPath:string):EsRoute|null{
 if(enPath===MOVES_HUB_PATH)return {meta:()=>({...esMeta(MOVES_HUB_ES.title,MOVES_HUB_ES.desc,enPath,{url:hubOgPath(true),alt:'Movimientos de fútbol: un jugador frijol pasa el pie por encima del balón en una bicicleta'}),robots:hubRobots()}),render:()=><MovesHubView lang="es"/>};
 if(!enPath.startsWith(MOVES_HUB_PATH+'/'))return null;
 const slug=enPath.slice(MOVES_HUB_PATH.length+1),p=movePageBySlug(slug),e=MOVE_PAGES_ES[slug];if(!p||!e)return null;
 return {meta:()=>({...esMeta(e.title,e.desc,enPath,{url:movePublic(slug)?moveOgPath(slug,true):p.poster.src,alt:e.posterAlt}),robots:moveRobots(slug)}),render:()=><MovePageView slug={slug} lang="es"/>};
}
