'use client';
import {carryQuery,withMuReturn} from '@/lib/carryQuery';
import {lagOn} from '@/lib/lagSwitches';
import {ARCADE_EXIT_EVENT} from './RotateLock';
import dynamic from 'next/dynamic';
import {retryImport} from '@/lib/retryImport';
import ArcadeGameLoading from './ArcadeGameLoading';
import {NavigationButton} from './DoneButton';
import ArcadeLoading from './ArcadeLoading';
import ArcadeCoinsPanel from './ArcadeCoinsPanel';
import TravelIcon from './TravelIcon';
import {Icon} from './Icon';
import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {installGameGuard} from '@/lib/arcade/gameGuard';
import {enterActivity} from '@/lib/analytics/tracker';
import {countArcadeGame} from '@/lib/analytics/sponsorEvents';
import type {ActivityId} from '@/lib/analytics/islandIds';
import {arcadeCabinets,arcadeUnplaced,arcadeAnalyticsId,type ArcadeCabinetId,type ArcadePlayableId} from '@/lib/arcade/arcadeCatalog';
import {requestModeLaunch,requestTodayLaunch} from '@/lib/arcade/arcadeToday';import {TODAY_CABINETS,type TodayCabinet} from '@/lib/arcade/arcadeTodayCore';
import {gashaponPanel,useGashaponPanel,useToyOverlay} from '@/lib/gashapon/gashaponBrowser';import GashaponToyLayer from './GashaponToyLayer';
import {gashaponMachine} from '@/lib/gashapon/machines';
import ClawMachineHud from './ClawMachineHud';// the playable Claw Club (Nov 21 2026, lib/claw)
const GashaponPanel=dynamic(()=>retryImport(()=>import('./GashaponPanel')),{ssr:false});// gashapon capsule machines (Nov 8 2026)
import type {createArcadeRoomScene,ArcadeRoomAction,ArcadeRoomScene} from '@/lib/arcade/arcadeRoomScene';
import {virtualPageview} from '@/lib/analytics/tracker';
import {setViewerHost} from '@/lib/rooms/viewerHost';
import type {RoomUiProps} from './rooms/roomPlugins';
import type {ArcadeRoomInstance} from '@/lib/rooms/arcadeRoomModule';
import styles from './ArcadeRoom.module.css';
import {setArcadeBusy} from '@/lib/arcade/arcadeRoomHooks';
// Arcade games in-page (Dec 2 2026, switch game_inpage, DEFAULT OFF): a converted cabinet opens its game over the paused in-page room.
import GameLayer,{GameStartCue,gameOpensInpage,gameOpensInpageNow,prefetchInpageGames,useInpageGameStart} from './arcade/GameLayer';
import {cancelGameWarm} from '@/lib/arcade/gameWarm';
// ONE exit from every game into the room (owner, Dec 3 2026): the cabinet glow, in-page and on /arcade alike (lib/arcade/gameExit.ts).
import {GameExitGlow,GamePowerOn} from './arcade/GameGlow';
import {arcadeStandSpot,GAME_EXIT_COVER_MS,GAME_EXIT_HOLD_CAP_MS,GAME_EXIT_REVEAL_MS,type GameExitPhase} from '@/lib/arcade/gameExit';
// Party in rooms (docs/multiplayer-rooms-design.md Phase 3): friends in the Arcade walk about the hub; a friend in a game shows at its
// cabinet in a force field. The layer lives for the PAGE (a game replaces the hub); Leave-only chip under the header.
import {useArcadeRoomParty} from './party/useArcadeRoomParty';import {useHostedArcadeParty} from './party/useHostedArcadeParty';import type {RoomPartyHandle} from './party/useRoomParty';import {RoomPlayerCard,roomTapPlayer} from './party/RoomPlayerTap';
const RoomPartyChip=dynamic(()=>retryImport(()=>import('./party/RoomPartyChip')),{ssr:false});// only rendered with a live party (flag on)
import {paintJoystick} from '@/lib/town/joystickFeedback';
import {stickInput,stickTravel} from '@/lib/town/floatingStick';
import {useJoystickBounds} from '@/lib/town/useJoystickBounds';
const Tennis=dynamic(()=>retryImport(()=>import('./games/TennisGame3D')),{ssr:false,loading:()=> <ArcadeGameLoading game="tennis"/>});
const Pinball=dynamic(()=>retryImport(()=>import('./games/PinballGame3D')),{ssr:false,loading:()=> <ArcadeGameLoading game="pinball"/>});
const Runner=dynamic(()=>retryImport(()=>import('./games/RunnerGame3D')),{ssr:false,loading:()=> <ArcadeGameLoading game="runner"/>});
const PassPuzzle=dynamic(()=>retryImport(()=>import('./games/PassPuzzleGame')),{ssr:false,loading:()=> <ArcadeGameLoading game="puzzle"/>});
// Nov 10 2026: Kit Rush took Island Strikers' cabinet. Strikers (./LiveArcadeMatch, lib/arcade/striker*) stays in the repo but is no longer
// reachable from the arcade; an old /arcade?game=live link opens Kit Rush.
const SquadSnake=dynamic(()=>retryImport(()=>import('./games/SquadSnakeGame')),{ssr:false,loading:()=> <ArcadeGameLoading game="snake"/>});
const LineUp=dynamic(()=>retryImport(()=>import('./games/LineUpGame')),{ssr:false,loading:()=> <ArcadeGameLoading game="lineup"/>});
const RollBall=dynamic(()=>retryImport(()=>import('./games/RollBallGame')),{ssr:false,loading:()=> <ArcadeGameLoading game="rollball"/>});const PopUp=dynamic(()=>retryImport(()=>import('./games/PopUpGame')),{ssr:false,loading:()=> <ArcadeGameLoading game="popup"/>});/* Nov 21 2026: the pop-up target game, unplaced (arcadeCatalog.ts arcadeUnplaced) */const FootGolf=dynamic(()=>retryImport(()=>import('./games/FootGolfGame')),{ssr:false,loading:()=> <ArcadeGameLoading game="footgolf"/>});/* Nov 21 2026: FootGolf Island, no machine in the room yet (arcadeCatalog.ts arcadeUnplaced) */const FlickIt=dynamic(()=>retryImport(()=>import('./games/FlickItGame')),{ssr:false,loading:()=> <ArcadeGameLoading game="flickit"/>});/* Nov 21 2026: Flick It, no machine in the room yet (arcadeCatalog.ts arcadeUnplaced) */const KeepyUppy=dynamic(()=>retryImport(()=>import('./games/KeepyUppyGame')),{ssr:false,loading:()=> <ArcadeGameLoading game="keepyuppy"/>});/* Nov 21 2026: Keepy-Uppy Beat, an east wall machine (arcadeCatalog.ts) */const BallBlaster=dynamic(()=>retryImport(()=>import('./games/BallBlasterGame')),{ssr:false,loading:()=> <ArcadeGameLoading game="ballblaster"/>});
const AirFutbol=dynamic(()=>retryImport(()=>import('./games/AirFutbolGame')),{ssr:false,loading:()=> <ArcadeGameLoading game="airhockey"/>});
const TrophyDrop=dynamic(()=>retryImport(()=>import('./games/TrophyDropGame')),{ssr:false,loading:()=> <ArcadeGameLoading game="trophydrop"/>});
const KitRush=dynamic(()=>retryImport(()=>import('./games/KitRushGame')),{ssr:false,loading:()=> <ArcadeGameLoading game="kitrush"/>});
const gameComponents={tennis:Tennis,pinball:Pinball,runner:Runner};
/* Nov 11 2026 (slow-connection loading, docs/qa/arcade-load-after.md): the same chunks as the dynamic() games above (webpack shares them).
 * A deep link /arcade?game=<id> starts its game's download while this module evaluates, before hydration, instead of after it. */
const gameChunks:Record<ArcadePlayableId,()=>Promise<unknown>>={footgolf:()=>import('./games/FootGolfGame'),flickit:()=>import('./games/FlickItGame'),popup:()=>import('./games/PopUpGame'),keepyuppy:()=>import('./games/KeepyUppyGame'),tennis:()=>import('./games/TennisGame3D'),pinball:()=>import('./games/PinballGame3D'),runner:()=>import('./games/RunnerGame3D'),puzzle:()=>import('./games/PassPuzzleGame'),snake:()=>import('./games/SquadSnakeGame'),airhockey:()=>import('./games/AirFutbolGame'),lineup:()=>import('./games/LineUpGame'),trophydrop:()=>import('./games/TrophyDropGame'),rollball:()=>import('./games/RollBallGame'),ballblaster:()=>import('./games/BallBlasterGame'),kitrush:()=>import('./games/KitRushGame')};
let earlyGame:{id:string;chunk:Promise<unknown>}|null=null;
if(typeof window!=='undefined'){const raw=new URLSearchParams(location.search).get('game'),id=raw==='live'?'kitrush':raw==='holdtheline'?'popup'/* Nov 22 2026: Hold the Line retired; its old links open Pop-Up Shot, which took its machine */:raw;if(id&&Object.prototype.hasOwnProperty.call(gameChunks,id))earlyGame={id,chunk:gameChunks[id as ArcadePlayableId]().catch(()=>{})};}
const gameChunk=(id:ArcadePlayableId)=>earlyGame?.id===id?earlyGame.chunk:gameChunks[id]().catch(()=>{});
/** The party layer (three.js + avatars, ~0.5 MB) mounts once the room has drawn or the game's code is in, on idle: it no longer competes
 * with a deep-linked 2D game or the room for a slow connection. Late attach is supported (arcadeRoomHooks attachArcadeLayer/busy). */
function ArcadePartyLayer({onParty}:{onParty:(p:RoomPartyHandle|null)=>void}){const party=useArcadeRoomParty();useEffect(()=>{onParty(party);},[party,onParty]);useEffect(()=>()=>onParty(null),[onParty]);return null;}
// The Hall of High Scores (docs/arcade-leaderboards.md): lazy, loaded when Scores is tapped; the room sleeps under it.
const ArcadeBoards=dynamic(()=>retryImport(()=>import('./arcade/ArcadeBoards')),{ssr:false});
/** One play per launch + time per game for admin analytics. `game` is the cabinet's analytics id (arcadeCatalog.ts arcadeAnalyticsId: Kit Rush reports on the slot it took over). */
function trackArcadeGame(game:string|null){if(!game)return;countArcadeGame(game);return enterActivity(`arcade_${game}` as ActivityId);}
/** `?look=comic` (and a review `&time=`) stays on the room's own URL rewrites, so a reload after a game keeps the look (as withComicQuery in lib/graphics/comicRoomLook.ts; local so the room shell does not import three). */
/** Rooms R5: the in-page switch (`room_inpage`, lib/rooms/roomSwitch.ts) rides along a trip out of the island page (a game, then the room,
 *  then Exit back to /play), so the island the player comes back to still has it; absent = the URL unchanged (switch off pinned). */
/* Dec 3 2026 (MU-RETURN-DEC3.md): one allow-list (lib/carryQuery.ts) replaces the room's own keepSwitch / keepLook: the game URL rewrites
 *  below kept only room_inpage + look, so a test switch (mu_coop, lag_*, pb_*, beacon ...) was gone by the time Exit built the /play URL. */
const keepLook=(url:string)=>carryQuery(url);
/** Rooms R5 (in-page Arcade room, lib/rooms/arcadeRoomModule.ts): the SAME room UI over the island canvas. The scene is prepared by the
 *  room host on the island's renderer (already drawing at the swap); Exit / walking out -> onLeave (no navigation, no island reload);
 *  a cabinet's Play -> the game's own page (/arcade?game=<id>) as from the /arcade page; the party stays the island's (no second
 *  connection: the PAGE's arcade party layer is not started in-page; rooms party, Dec 2 2026: useHostedArcadeParty joins the island's
 *  connection while active, lib/rooms/arcadeInpageParty.ts). */
export type ArcadeHostedProps=RoomUiProps;
/** RoomLayer pre-mounts this HIDDEN while the room is prepared (`active` false: no visit counted, no listeners, the scene untouched)
 *  and shows it + `active` at the swap (components/rooms/roomPlugins.ts). */
export function ArcadeHosted(p:RoomUiProps){return <ArcadeRoom hosted={p}/>;}
export default function ArcadeRoom({hosted}:{hosted?:ArcadeHostedProps}={}){
 const active=!hosted||hosted.active,activeRef=useRef(active);activeRef.current=active;
 const hostedScene=hosted?(hosted.instance as ArcadeRoomInstance).scene:null;
 const [party,takeParty]=useState<RoomPartyHandle|null>(null),[partyOn,startParty]=useState(false);// the layer: <ArcadePartyLayer> below (not a busy flag: tests/mp-rooms-arcade.cjs)
 const hostedParty=useHostedArcadeParty(hosted?.islandParty??null,!!hosted&&active);useEffect(()=>{if(hosted)takeParty(hostedParty);},[hostedParty]);// rooms party: in-page friends on the island's connection (chip + player card as on /arcade)
 const [socialNear,setSocialNear]=useState<number|null>(null);
 const [revealed,setRevealed]=useState(!!hosted),[entryDone,setEntryDone]=useState(!!hosted),[minimumLoadingDone,setMinimumLoadingDone]=useState(!!hosted);// hosted: no loading screen (the room is already drawn)
 useEffect(()=>{if(!hosted||!active)return;virtualPageview('/arcade');setViewerHost(hosted.renderer);/* the toy viewer draws on the island renderer while this room is the view */return()=>{setViewerHost(null);virtualPageview('/play');};// rooms R5: the page views a page trip counts
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[active]);
 useEffect(()=>{const timer=setTimeout(()=>setMinimumLoadingDone(true),700/* Nov 11 2026 (owner: the arcade took a while to get into): was 3000 */);return()=>clearTimeout(timer);},[]);
 useEffect(()=>{if(!revealed)return;const timer=setTimeout(()=>setEntryDone(true),matchMedia('(prefers-reduced-motion:reduce)').matches?0:1100/* was 2500; ArcadeLoading.module.css .exiting fades at .5s for .55s */);return()=>clearTimeout(timer);},[revealed]);
 const [exiting,setExiting]=useState(false),exitingRef=useRef(false),exitTimer=useRef<ReturnType<typeof setTimeout>>();
 const [queryReady,setQueryReady]=useState(false);
 /* Nov 10 2026 (owner): the Gashapon button sits just above the machine you are standing at, like the cabinet prompts; the scene reports its screen spot. */
 const gashaPrompt=useRef<HTMLButtonElement|null>(null),gashaAt=useRef<{x:number;y:number;visible:boolean}|null>(null),placeGasha=(b:HTMLButtonElement|null)=>{const at=gashaAt.current;if(!b||!at)return;b.style.left=`${at.x}px`;b.style.top=`${at.y}px`;b.style.bottom='auto';b.style.transform='translate(-50%,-100%)';b.style.visibility=at.visible?'visible':'hidden';};
 const [clawOpen,setClawOpen]=useState(false);const [gashaNear,setGashaNear]=useState<string|null>(null),gashaOpen=useGashaponPanel(),toyCover=useToyOverlay();const [game,setGame]=useState<ArcadePlayableId|null>(null),[near,setNear]=useState<ArcadeCabinetId|null>(null),[list,setList]=useState(false),[hall,setHall]=useState(false),[ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 const machinePrompt=useRef<HTMLButtonElement>(null);
 useEffect(()=>trackArcadeGame(game&&arcadeAnalyticsId(game)),[game]);// admin analytics: one play per launch (sponsorEvents.ts) +// admin analytics: time per arcade game (module variable, no render)
 const canvas=useRef<HTMLCanvasElement>(null),room=useRef<ReturnType<typeof createArcadeRoomScene>|null>(null),position=useRef<{x:number;z:number}>(),joy=useRef<HTMLDivElement>(null),pointer=useRef<number|null>(null),tap=useRef<{x:number;y:number}|null>(null);
 const joyRect=useJoystickBounds(joy,ready&&!game);
 const leave=(destination='/play?from=arcade')=>{if(exitingRef.current)return;exitingRef.current=true;room.current?.clearInput();setExiting(true);
  if(hosted&&!activeRef.current)return;/* a pre-mounted (hidden) room never leaves */
  if(hosted&&destination==='/play?from=arcade'){exitTimer.current=setTimeout(()=>hosted.onLeave(),0)/* rooms-door: hand over at once; RoomLayer draws the door light */;return;}/* rooms R5: back to the island in-page */
  if(hosted&&destination.startsWith('/play?from=arcade&store=')){/* rc-on (Dec 2 2026): the Coins panel's Store: back to the island in-page, then the island opens its store (Town 'fi:island-store'), no island reload */const store=new URLSearchParams(destination.split('?')[1]).get('store')??'';exitTimer.current=setTimeout(()=>{hosted.onLeave();setTimeout(()=>{try{window.dispatchEvent(new CustomEvent('fi:island-store',{detail:store}));}catch{/* old browser: the island stays */}},700);},0)/* rooms-door: hand over at once; RoomLayer draws the door light */;return;}
  if(hosted)hosted.onDepart?.();/* rooms-door: a game page follows: the door light covers until it goes (no black fade in-page) */
  destination=carryQuery(destination);if(!hosted)destination=withMuReturn(destination,lagOn('mureturn'));/* lag_mureturn (dark): the arcade PAGE's return to /play takes the COOP path */exitTimer.current=setTimeout(()=>{/* the comic look follows the player out (the helper is in the room scene's chunk, already loaded) */import('@/lib/graphics/comicRoomLook').then(m=>window.location.assign(m.withComicQuery(destination))).catch(()=>window.location.assign(carryQuery(destination)));},matchMedia('(prefers-reduced-motion:reduce)').matches?60:hosted?180:360);};
 useEffect(()=>()=>{if(exitTimer.current)clearTimeout(exitTimer.current);},[]);
 useEffect(()=>active?installGameGuard():undefined,[active]);// no Copy / Search with Google bar, magnifier or pinch zoom while a cabinet is open
 useEffect(()=>{if(hosted){setQueryReady(true);return;}/* rooms R5: the island's URL never opens a game in-page */const q=new URLSearchParams(location.search),raw=q.get('game'),id=raw==='live'?'kitrush':raw==='holdtheline'?'popup'/* Nov 22 2026: Hold the Line retired; its old links open Pop-Up Shot, which took its machine */:raw;/* old Strikers links open Kit Rush */if(arcadeCabinets.some(c=>c.id===id)||arcadeUnplaced.some(c=>c.id===id)){/* Nov 14 2026: ?today=1 (the Welcome back note's suggestion) opens today's challenge, like the Today card */if(q.get('today')==='1'&&(TODAY_CABINETS as readonly string[]).includes(id!))requestTodayLaunch(id as TodayCabinet);const mode=q.get('mode');if(mode)requestModeLaunch(id!,mode);/* Nov 15 2026: an elite tier */setGame(id as ArcadePlayableId);}setQueryReady(true);},[]);
 useEffect(()=>{if(!queryReady||game||!canvas.current||!active)return;/* rooms R5: a pre-mounted room UI waits for the swap */let canceled=false;setReady(false);setFailed(false);setNear(null);setSocialNear(null);setGashaNear(null);const node=canvas.current;
  const promptAt=(x:number,y:number,visible:boolean)=>{const button=machinePrompt.current;if(button){button.style.left=`${x}px`;button.style.top=`${y}px`;button.style.visibility=visible?'visible':'hidden';}},gashaAtSink=(x:number,y:number,visible:boolean)=>{gashaAt.current={x,y,visible};placeGasha(gashaPrompt.current);};
  if(hosted){/* rooms R5: the prepared scene, already the view: this visit's callbacks + the hover on this transparent canvas */const scene=hostedScene;if(!scene){setFailed(true);return;}scene.setCallbacks({onNear:setNear,onPrompt:promptAt,onExit:()=>leaveRef.current(),onSocialNear:setSocialNear,onGashaponNear:setGashaNear,onGashaponPrompt:gashaAtSink});scene.bindInput(node);room.current=scene;(window as unknown as {__arcadeRoom?:unknown}).__arcadeRoom=scene;setReady(true);
   return()=>{scene.bindInput(null);scene.setCallbacks({});room.current=null;delete (window as unknown as {__arcadeRoom?:unknown}).__arcadeRoom;pointer.current=null;joyRect.current=null;};}
  import('@/lib/arcade/arcadeRoomScene').then(({createArcadeRoomScene})=>{if(canceled)return;try{const scene=createArcadeRoomScene(node,setNear,position.current,(x,y,visible)=>{const button=machinePrompt.current;if(button){button.style.left=`${x}px`;button.style.top=`${y}px`;button.style.visibility=visible?'visible':'hidden';}},()=>leave(),setSocialNear,setGashaNear,(x,y,visible)=>{gashaAt.current={x,y,visible};placeGasha(gashaPrompt.current);});room.current=scene;(window as unknown as {__arcadeRoom?:unknown}).__arcadeRoom=scene;setReady(true);}catch{setFailed(true);}}).catch(()=>!canceled&&setFailed(true));return()=>{canceled=true;if(room.current){const s=room.current.state;position.current={x:s.x,z:s.z};room.current.dispose();room.current=null;}delete (window as unknown as {__arcadeRoom?:unknown}).__arcadeRoom;pointer.current=null;joyRect.current=null;};},[game,queryReady,active]);
 const play=(id:ArcadeCabinetId)=>{if(exitingRef.current)return;setList(false);if(hosted){if(gameOpensInpageNow(id)){inpageStart.start(id);return;}/* game_inpage: in this page (fallback: the line below) */leave(`/arcade?game=${id}`);return;}/* rooms R5: the games keep their page */setGame(id);history.replaceState(null,'',keepLook(`/arcade?game=${id}`));};
 const back=()=>{setGame(null);if(!hosted)history.replaceState(null,'',keepLook('/arcade'));};/* in-page game: the island's URL stays */
 /* Dec 3 2026 (owner: every game leaves into the room with the same animation): EVERY game's Back runs through exitGame (the games'
  * onExit, the rotate card's shared exit event, an in-page game's swipe / browser Back): the cabinet glow covers the game, the game
  * closes (back), the glow holds until the room has drawn, then fades off it. A game opened by its own link lands at its cabinet. */
 const [gameExit,setGameExit]=useState<{phase:GameExitPhase;color?:string}|null>(null),exitGameBusy=useRef(false),exitGameTimer=useRef<ReturnType<typeof setTimeout>>();
 const exitGame=()=>{if(!gameOpen.current||exitGameBusy.current)return;const cab=arcadeCabinets.find(c=>c.id===game);
  if(!hosted&&cab&&!position.current)position.current=arcadeStandSpot(cab);/* /arcade?game=<id>: stand at the game's cabinet, as in-page */
  if(matchMedia('(prefers-reduced-motion:reduce)').matches){back();return;}
  exitGameBusy.current=true;setGameExit({phase:'cover',color:cab?.color});clearTimeout(exitGameTimer.current);
  exitGameTimer.current=setTimeout(()=>{exitGameBusy.current=false;back();setGameExit(e=>e&&{...e,phase:'hold'});
   exitGameTimer.current=setTimeout(()=>setGameExit(e=>e&&e.phase==='hold'?{...e,phase:'reveal'}:e),GAME_EXIT_HOLD_CAP_MS);/* the room never drew: reveal anyway */},GAME_EXIT_COVER_MS);};
 const exitGameRef=useRef(exitGame);exitGameRef.current=exitGame;
 const inpageStart=useInpageGameStart(id=>setGame(id),id=>leave(`/arcade?game=${id}`),()=>hosted?.renderer);
 useEffect(()=>{if(!hosted||!active)return;const w=window as Window&{requestIdleCallback?:(cb:()=>void,o?:{timeout:number})=>number};const t=setTimeout(()=>{const go=()=>prefetchInpageGames(hosted.renderer);return w.requestIdleCallback?w.requestIdleCallback(go,{timeout:2000}):go();},1200);return()=>{clearTimeout(t);inpageStart.cancel();cancelGameWarm();};/* game_inpage: warm the converted games' code once the room is up */
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[active]);
 useEffect(()=>{if(gameExit?.phase!=='hold'||game)return;/* the room is the view again: it has drawn two frames, then the glow fades.
  * rc-lag7: polled, not keyed on `ready`: on /arcade a game opened from a built room keeps ready=true (the scene cleanup does not
  * reset it), and setReady(false) + the rebuilt scene's setReady(true) batch into one render, so a ready-keyed effect never re-ran
  * and the glow waited for GAME_EXIT_HOLD_CAP_MS. */let n=0,f=requestAnimationFrame(function tick(){if((room.current?.state.draws??0)>0&&++n>=2){clearTimeout(exitGameTimer.current);setGameExit(e=>e&&{...e,phase:'reveal'});return;}f=requestAnimationFrame(tick);});return()=>cancelAnimationFrame(f);
 },[gameExit?.phase,game]);
 useEffect(()=>{if(gameExit?.phase!=='reveal')return;const t=setTimeout(()=>setGameExit(null),GAME_EXIT_REVEAL_MS+250);/* no animationend (hidden tab) */return()=>clearTimeout(t);},[gameExit?.phase]);
 useEffect(()=>{if(active)return;clearTimeout(exitGameTimer.current);exitGameBusy.current=false;setGameExit(null);},[active]);
 useEffect(()=>()=>clearTimeout(exitGameTimer.current),[]);
 useEffect(()=>{if(hosted&&!active&&game)setGame(null);/* the room left the view (e.g. the browser Back) with a game up: close it without resuming the room */
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[active]);
 useEffect(()=>{if(hosted||!queryReady||game)return;try{document.documentElement.removeAttribute('data-arcade-deeplink');}catch{/* no DOM */}},[hosted,queryReady,game]);// rc-door: no (valid) game / back to the room = today's room look (app/arcade/page.tsx sets the mark)
 const gameOpen=useRef(false);gameOpen.current=!!game;const leaveRef=useRef(leave);leaveRef.current=leave;
 /* Back on either rotate card: an open game closes; in the room itself (portrait card, Nov 14 2026) it leaves to the island. */
 useEffect(()=>{const leave=()=>gameOpen.current?exitGameRef.current():leaveRef.current();window.addEventListener(ARCADE_EXIT_EVENT,leave);return()=>window.removeEventListener(ARCADE_EXIT_EVENT,leave);},[]);
 useEffect(()=>{if(game)return;const key=(e:KeyboardEvent)=>{if((e.code==='Enter'||e.code==='KeyE')&&near&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();play(near);}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[game,near]);
 const stop=(e?:{pointerId:number})=>{if(e&&e.pointerId!==pointer.current)return;const id=pointer.current;pointer.current=null;joyRect.current=null;if(id!==null&&joy.current?.hasPointerCapture(id))joy.current.releasePointerCapture(id);room.current?.setStick(0,0);paintJoystick(joy.current,0,0);};
 const move=(e:PointerEvent<HTMLDivElement>)=>{if(pointer.current!==e.pointerId)return;e.preventDefault();const r=joyRect.current??(joyRect.current=e.currentTarget.getBoundingClientRect()),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,T=stickTravel(r.width),{px:x,py:y}=stickInput(dx,dy,T);room.current?.setStick(x/T,y/T);paintJoystick(joy.current,x,y,T);/* bounds-scaled: same feel at any ring size */};
 useEffect(()=>{const clear=()=>stop();window.addEventListener('blur',clear);document.addEventListener('visibilitychange',clear);return()=>{window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',clear);};},[]);
 const toyCovering=toyCover.toy!==null||toyCover.shelf;// the gashapon Toy Shelf / toy viewer cover the room (round 3A): its scene sleeps
 useEffect(()=>{if(list||hall||toyCovering)stop();room.current?.setCovered(list||hall||toyCovering);},[list,hall,ready,toyCovering]);
 useEffect(()=>setArcadeBusy(game,list,hall),[game,list,hall]);// multiplayer rooms: busy flags for the party layer (no-op until one attaches)
 const actionButton=(kind:ArcadeRoomAction,className:string,label:string,key:string)=><button key={kind} className={className} data-arcade-action={kind} data-social={socialNear!==null} aria-label={label} title={`${label} · ${key}`} onContextMenu={e=>e.preventDefault()} onPointerDown={e=>{if(!ready||e.button!==0)return;e.preventDefault();e.currentTarget.dataset.actionUntil=String(performance.now()+700);e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.dataset.charging='true';room.current?.beginAction(kind);}} onPointerUp={e=>{e.preventDefault();e.currentTarget.dataset.actionUntil=String(performance.now()+700);delete e.currentTarget.dataset.charging;room.current?.endAction(kind);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}} onPointerCancel={e=>{delete e.currentTarget.dataset.charging;room.current?.endAction(kind,true);}} onLostPointerCapture={e=>{delete e.currentTarget.dataset.charging;room.current?.endAction(kind,true);}} onClick={e=>{if(performance.now()<Number(e.currentTarget.dataset.actionUntil??0))return;room.current?.action(kind);}}>{kind==='wave'||kind==='applaud'||kind==='celebrate'?<Icon name={kind==='wave'?'gloves':kind==='applaud'?'handshake':'star'} size={28}/>:<TravelIcon kind={kind==='jump'?'jump':kind==='shoot'?'shoot':kind==='keepups'?'juggle':kind==='rainbow'?'spin':'ballFeint'}/>}</button>;
 const chosen=arcadeCabinets.find(c=>c.id===near);
 useEffect(()=>{if(revealed||!queryReady)return;if(failed||game){setRevealed(true);if(game)setEntryDone(true)/* rc-door: a game deep link never shows ArcadeLoading */;return;}/* Nov 10 2026: a deep-linked game (/arcade?game=) has its own loading card, so the room's 3 s minimum no longer holds this screen over a menu that is already up */if(!minimumLoadingDone)return;if(!ready)return;let frame=0;const reveal=()=>{if((room.current?.state.draws??0)>0)setRevealed(true);else frame=requestAnimationFrame(reveal);};frame=requestAnimationFrame(reveal);return()=>cancelAnimationFrame(frame);},[ready,failed,game,queryReady,revealed,minimumLoadingDone]);
 useEffect(()=>{if(hosted||partyOn||!queryReady)return;/* rooms R5: in-page the island owns the party connection */const go=game?gameChunk(game):revealed?Promise.resolve():null;if(!go)return;let dead=false,idle=0,timer:ReturnType<typeof setTimeout>|undefined;const w=window as Window&{requestIdleCallback?:(cb:()=>void,o?:{timeout:number})=>number;cancelIdleCallback?:(id:number)=>void};const on=()=>{if(dead)return;if(w.requestIdleCallback)idle=w.requestIdleCallback(()=>{if(!dead)startParty(true);},{timeout:2500});else timer=setTimeout(()=>{if(!dead)startParty(true);},1200);};go.then(on,on);return()=>{dead=true;if(idle)w.cancelIdleCallback?.(idle);if(timer)clearTimeout(timer);};},[partyOn,queryReady,game,revealed]);// party layer on idle after the room drew / the game's code arrived
 const ArcadeGame=gameComponents[game==='tennis'||game==='runner'?game:'pinball'];
 return <main aria-label="The Arcade" className={styles.root} data-hosted={hosted?'':undefined} data-entering={!revealed} data-exiting={exiting} data-arcade-room={game?'playing':'room'} data-claw={clawOpen}>
 {partyOn&&<ArcadePartyLayer onParty={takeParty}/>}
 {game&&hosted&&gameOpensInpage(game)?<GameLayer id={game} renderer={hosted.renderer} scene={hostedScene} color={arcadeCabinets.find(c=>c.id===game)?.color} onExit={exitGame}/>:game?<div className={styles.game}>{game==='footgolf'?<FootGolf onExit={exitGame}/>:game==='flickit'?<FlickIt onExit={exitGame}/>:game==='popup'?<PopUp onExit={exitGame}/>:game==='keepyuppy'?<KeepyUppy onExit={exitGame}/>:game==='kitrush'?<KitRush onExit={exitGame}/>:game==='snake'?<SquadSnake onExit={exitGame}/>:game==='airhockey'?<AirFutbol onExit={exitGame}/>:game==='lineup'?<LineUp onExit={exitGame}/>:game==='trophydrop'?<TrophyDrop onExit={exitGame}/>:game==='rollball'?<RollBall onExit={exitGame}/>:game==='ballblaster'?<BallBlaster onExit={exitGame}/>:game==='puzzle'?<PassPuzzle onExit={exitGame}/>:<ArcadeGame kind={game} onExit={exitGame}/>}<GamePowerOn color={arcadeCabinets.find(c=>c.id===game)?.color}/></div>:<>
 {/* Nov 17 2026 (owner: "remove the today slideout in arcade. only have scores and exit btns now"): Scores on the left, Exit on the right. */}<header className={styles.header}><div className={styles.headerActions}><button onClick={()=>{setList(false);setHall(true);}} aria-haspopup="dialog" data-arcade-scores><span className={styles.buttonFace}>Scores</span></button></div><NavigationButton back label="Exit" onNavigate={()=>leave()}/></header>
 {party&&<div className={styles.partySlot}><RoomPartyChip party={party} hidden={list||hall} align="right"/></div>}<RoomPlayerCard party={party} blocked={list||hall}/>
 <canvas ref={canvas} tabIndex={0} className={styles.canvas} aria-label="Walkable arcade room. Use WASD or arrow keys to walk, then Enter to play. You can also choose a machine from Coins." onPointerDown={e=>{tap.current={x:e.clientX,y:e.clientY};}} onPointerUp={e=>{const p=tap.current;tap.current=null;if(p&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<12){(document.activeElement as HTMLElement)?.blur?.();const onCabinet=room.current?.cabinetAt(e.clientX,e.clientY);room.current?.pick(e.clientX,e.clientY);if(!onCabinet)roomTapPlayer(party,e.clientX,e.clientY,e.currentTarget);}}}/>
 {failed&&<div className={styles.error}><h2>The room couldn’t load.</h2><p>You can still choose a game.</p><button onClick={()=>setList(true)}>Choose a game</button></div>}
 {chosen&&<button ref={machinePrompt} className={`store-enter-prompt ${styles.machinePrompt}`} aria-label={`Play ${chosen.name}`} data-arcade-play={chosen.id} onPointerEnter={()=>room.current?.holdPrompt(chosen.id)} onPointerLeave={()=>room.current?.holdPrompt(null)} onClick={()=>play(chosen.id)}>Play</button>}
 {gashaNear&&!gashaOpen&&<button ref={n=>{gashaPrompt.current=n;placeGasha(n);}} className={`store-enter-prompt ${styles.gashaPrompt}`} data-gashapon-go={gashaNear} aria-label={`Open the ${gashaponMachine(gashaNear)?.name??''} capsule machine`} onClick={()=>gashaponPanel.open(gashaNear)}>Gashapon</button>}
 {gashaOpen&&active&&<GashaponPanel/>}
 {hosted&&!game&&<GameStartCue pending={inpageStart.pending} name={arcadeCabinets.find(c=>c.id===inpageStart.pending?.id)?.name??''}/>}
 {!game&&active&&<ClawMachineHud claw={ready?room.current?.claw??null:null} blocked={list||hall||!!gashaOpen||toyCovering} onZoom={setClawOpen}/>}
 {active&&<GashaponToyLayer room={!!hosted}/>/* hosted: only while the room is the view; it claims the shelf + viewer from the island's hidden layer */}
 {hall&&<ArcadeBoards onClose={()=>{setHall(false);requestAnimationFrame(()=>canvas.current?.focus({preventScroll:true}));}}/>}
 {list&&<ArcadeCoinsPanel ready={ready} onClose={()=>setList(false)} onPlay={play} onWalk={id=>{setList(false);room.current?.walkTo(id);requestAnimationFrame(()=>canvas.current?.focus({preventScroll:true}));}} onStore={()=>leave('/play?from=arcade&store=packs')}/>}
 <div className={`travel-actions ${styles.roomActions}`} data-social-near={socialNear!==null}>{actionButton(socialNear===null?'rainbow':'applaud','travel-mode',socialNear===null?'Rainbow flick':'Cheer together','F')}{actionButton(socialNear===null?'scissors':'celebrate','minimap-toggle',socialNear===null?'Scissors':'Celebrate together','C')}<div className="touch-actions">{actionButton(socialNear===null?'shoot':'jump','touch-shoot',socialNear===null?'Shoot':'Jump together','Space')}{actionButton(socialNear===null?'keepups':'wave','touch-juggle',socialNear===null?'Keep-ups':'Say hello','Q')}</div></div>
 <div className="touch-controls"><div className="joystick" data-edge="false" ref={joy} draggable={false} onDragStart={e=>e.preventDefault()} onContextMenu={e=>e.preventDefault()} role="group" aria-label="Move around the arcade" onPointerDown={e=>{if(pointer.current!==null||!ready)return;e.preventDefault();pointer.current=e.pointerId;joyRect.current=null;e.currentTarget.setPointerCapture(e.pointerId);move(e);}} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}><i className="joystick-contact" aria-hidden="true"><i className="joystick-contact-arc"/></i><span aria-hidden="true"/></div></div>
 </>}
 {!entryDone&&<ArcadeLoading exiting={revealed}/>}
 {gameExit&&<GameExitGlow phase={gameExit.phase} color={gameExit.color} onDone={()=>setGameExit(null)}/>}
 <div className={styles.fade} aria-hidden="true"/>
 </main>;
}
