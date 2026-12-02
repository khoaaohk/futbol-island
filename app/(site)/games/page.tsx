import * as ReactDOM from 'react-dom';
import JsonLd from '@/components/seo/JsonLd';
import {posterSrcSet} from '@/lib/site/learnMedia';
import {ClipFigure,GameFeature,GameTypes,GamesHero,HERO_SIZES,ISLAND_FEATURE_KEY,IslandBand,IslandGallery,QuickPlay,gamesCss} from '@/components/site/games/GameParts';
import {DataTable,Section} from '@/lib/site/GuideParts';
import {FaqBand,GuidesBand,PickBand,SafeBand} from '@/components/site/games/GamesLower';
import {BOARD_LINE,GAME_FACTS,GAME_FOOT,GAME_PAGES,GAMES_HUB,GAMES_NAMES,GAMES_WORD,NEWEST_GAMES,gameCrumbs,gameListLd,gamesHubLd,learnTopic} from '@/lib/site/games';
import {HERO_CLIP,islandClips} from '@/lib/site/gameMedia';
import {VIDEOS_PATH,allWatchVideos} from '@/lib/site/videos';
import {breadcrumbLd,faqLd,pageMeta} from '@/lib/site/seo';
import lib from '@/components/site/library.module.css';
import LibraryMenuSpy from '@/components/site/LibraryMenuSpy';

/** /games (lib/site/games.ts): every arcade game as a reading page for search, with real gameplay loops and stills
 * (lib/site/gameMedia.ts, Nov 16 2026). Static; the only client code is the clips' LoopClip. No game canvas. */
export const dynamic='force-static';
const H=GAMES_HUB;
export const metadata=pageMeta(H.title,H.description,H.path,{whole:true,type:'website',image:{url:H.og,alt:H.ogAlt}});
// Batch 3 (Nov 20 2026): Overview (the hero, #top) is the first entry; the island game now lives in the hero, so it has no entry of its own.
// Nov 22 2026 (play now): the quick-play grid comes straight after the hero, before the long sections.
const MENU:readonly (readonly [string,string])[]=[['#quick','Play a game now'],['#table','All games at a glance'],['#daily','New every day'],...GAME_PAGES.map(g=>[`#game-${g.id}`,g.name] as const),['#types','Games by type'],
 ['#island','Inside the island'],['#pick','Which game to start with'],['#safe','For parents and coaches'],['#faq','Questions'],['#guides','Learn the ideas']];
export default function GamesHub(){
 // The lead clip's poster (GAMES_LEAD_CLIP, in the hero) is the page's LCP: preload it at high priority.
 const top=islandClips().find(c=>c.key===ISLAND_FEATURE_KEY);
 // Nov 23 2026 (seo-ai-speed): the preload names the same srcset + sizes as the <img>, so a phone fetches the 1080 px copy once
 const set=top&&posterSrcSet(top.poster,top.pw);
 if(top&&typeof ReactDOM.preload==='function')ReactDOM.preload(top.poster,{as:'image',fetchPriority:'high',...(set?{imageSrcSet:set,imageSizes:HERO_SIZES}:{})});
 const crumbs=gameCrumbs(),nVideos=allWatchVideos().length;
 // Nov 24 2026 (SEO wave 2): the daily modes and the newest machines, named only while their games are listed (lib/site/games.ts GAME_FACTS)
 const daily=GAME_PAGES.filter(g=>GAME_FACTS[g.id].daily),newest=GAME_PAGES.filter(g=>NEWEST_GAMES.includes(g.id));
 const and=(xs:readonly string[])=>xs.length>1?`${xs.slice(0,-1).join(', ')} and ${xs[xs.length-1]}`:xs.join('');
 return <>
  <JsonLd data={breadcrumbLd(crumbs)}/>
  <JsonLd data={gamesHubLd()}/>
  <JsonLd data={gameListLd()}/>
  <JsonLd data={faqLd(H.faq)}/>
  {/* Nov 18 2026: no VideoObject on this page; every clip's one home is its watch page, /videos/<slug> (lib/site/videos.ts) */}
  {/* Nov 20 2026 (owner: "the games page needs a left nav too"): the Library's group menu (library.module.css .menu, LibraryMenuSpy):
      chips under the intro, from 1280 px a rail locked on the left under the header (the intro comes first by CSS order below
      that). Plain anchor links. */}
  <div className={`${lib.shelf} ${gamesCss.gshelf}`}>
   <nav className={`${lib.menu} ${gamesCss.menu}`} id="games-menu" data-rail="" aria-label="Games on this page">
    <ul><li><a href="#top" data-on="">Overview</a></li>{MENU.map(([href,label])=><li key={href}><a href={href}>{label}</a></li>)}</ul>
   </nav>
   <LibraryMenuSpy menu="games-menu"/>
   <div className={`${lib.shelfMain} ${gamesCss.gmain}`}>
    <GamesHero crumbs={crumbs} h1={H.h1} lead={H.lead} play="Play Futbol Island"/>
    {/* Nov 22 2026 (play now, owner's SEO plan item 6): every game one tap away before the long sections (lib/site/gamePlay.ts) */}
    <Section id="quick" title={`Play a game now: ${GAMES_WORD} to choose from`}>
     <div className={gamesCss.bleed}><QuickPlay games={GAME_PAGES}/></div>
    </Section>
    {/* Nov 24 2026 (SEO wave 2, owner: a games table with the skill, ages and play time, and each game's Learn page) */}
    <Section id="table" title="Free football games for kids at a glance">
     <DataTable label="Every free soccer game: the skill it teaches, ages, play time and where to learn the idea" head={['Game','Football skill it teaches','Ages','Play time','Learn the idea']}
      rows={GAME_PAGES.map(g=>{const t=learnTopic(g),f=GAME_FACTS[g.id];return [<a key="g" href={g.path}>{g.name}</a>,g.skill,f.ages,f.time,<a key="l" href={t.path}>{t.name}</a>];})}/>
    </Section>
    {daily.length>0&&<Section id="daily" title="New every day, and new in the arcade">
     <p>{daily.length} of the games have a daily mode, the same for everyone that day: {and(daily.map(g=>g.name))}. Nobody has to play every day, and the rest of each game is always open.{newest.length>0&&<> The newest machines are {and(newest.map(g=>g.name))}.</>}</p>
     <p>{BOARD_LINE}</p>
    </Section>}
    <IslandBand title="Futbol Island, the main game" note={GAMES_NAMES}
     lines={['A free 3D island where you learn football by playing. Walk or fly around it, fish from the pier, design a kit and join a match on the beach.','Short lessons on real pitches teach the rules, the positions and how a team plays. It runs in the browser, with no download.']}/>
  <Section id="games" title={`The ${GAMES_WORD} soccer arcade games`}>{/* Nov 20 2026 (new layout SEO): "soccer arcade games" is a search */}
   <div className={`${gamesCss.arcadeIntro} ${gamesCss.bleed}`}>
    <div>{H.intro.map(x=><p key={x}>{x}</p>)}</div>
    {HERO_CLIP&&<ClipFigure c={HERO_CLIP}/>}
   </div>
   <ul className={`${gamesCss.features} ${gamesCss.bleed}`}>{GAME_PAGES.map(g=><GameFeature key={g.id} game={g}/>)}</ul>
  </Section>
  {/* Dec 1 2026 (seo-games; owner: /games is a working page, so this is only ADDED, below the existing list): the games grouped by the kind of game people search for (lib/site/games.ts GAME_TYPES); Futbol Island itself is the main game */}
  <Section id="types" title="Free soccer games by type">
   <p>Pick the kind of game you want. Every game opens in the browser, and the main game is Futbol Island itself, a free 3D island to explore (the gold button at the top opens it). Want questions instead? Try the <a href="/learn/soccer-quiz-for-kids">soccer quiz for kids</a>.</p>
   <GameTypes/>
  </Section>
  <Section id="island" title="Inside the island">
   <p>The arcade is one room of Futbol Island, a whole 3D island to explore. Walk or fly around it, fish from the pier, play a match on the beach, design a kit and visit the football museum.</p>
   <div className={gamesCss.bleed}><IslandGallery skip={ISLAND_FEATURE_KEY}/></div>
   <p>Watch all {nVideos} clips, one on each page, on the <a href={VIDEOS_PATH}>Futbol Island videos</a> page.</p>
  </Section>
  {/* Batch 3 (Nov 20 2026; owner: "these should be their own space and not two columns. if we need to add imagery to both. it's
      too tight and wall of text"): four full-width bands, each with a heading, a one-line lede and pictures (GamesLower.tsx). */}
  <PickBand id="pick" title="Which game to start with" line="Nine ways in. Pick the one that sounds like your player." picks={H.pick}/>
  <SafeBand id="safe" title="For parents and coaches" line="What grown-ups usually ask before a child plays." foot={GAME_FOOT}
   points={[['Free, nothing to buy','No pop-up or tracking ads. Coins on the island are earned by playing and learning, never bought with real money.'],
    ['No account or chat','No sign-up either. A high-score board takes a few arcade-style letters only.'],
    ['Nothing to install','The games run in the browser on phones, tablets, Chromebooks and computers.'],
    ['Short sessions','A run lasts a few minutes and ends on its own.']]}/* Nov 20 2026 night: each sentence continues from its bold label instead of repeating it */
   guide={<>More detail is in the <a href="/safe-football-game-for-kids">parents’ guide</a>.</>}/>
  <FaqBand id="faq" title="Questions about the games" line="Short answers for parents, teachers and players." faq={H.faq}/>
  <GuidesBand id="guides" title="Learn the ideas behind the games" line="Each game rests on a real football idea. Here it is in full." links={[
   {path:'/learn/soccer-formations',name:'Soccer formations',line:'The shapes Squad Snake builds, with a diagram of each',pic:'/learn/soccer-formations',alt:'Three pitches side by side with the 4-3-3, 4-4-2 and 3-5-2 formations'},
   {path:'/learn/soccer-positions',name:'Soccer positions',line:'What each position does and the numbers 1 to 11',pic:'/learn/soccer-positions',alt:'A pitch with the eleven positions of a 4-3-3, numbered 1 to 11'},
   {path:'/learn/soccer-rules/offside',name:'The offside rule for kids',line:'The line Pass Puzzles draws on the pitch',pic:'/learn/soccer-rules/offside',alt:'An attacker past the second-last defender when the ball is played: the offside line drawn in gold'},
   {path:'/learn/soccer-drills',name:'Soccer drills for kids',line:'First touch, passing, dribbling and shooting drills',pic:'/learn/soccer-drills',alt:'Two practice grids with cones: a dribbling weave and passing through gates, with arrows'},
   {path:'/learn/soccer-terms',name:'Soccer terms',line:'Give-and-go, through ball, first touch and more',pic:'/learn/soccer-terms',alt:'Four passing moves drawn on a pitch with arrows: give-and-go, overlap, through ball and switch of play'},
   {path:'/learn/lessons',name:'All football lessons',line:'Short animated lessons with a quiz',pic:'/learn/lessons',alt:'Animated football lessons from Futbol Island, shown as story cards'}]}/>
   </div>
  </div>
 </>;
}
