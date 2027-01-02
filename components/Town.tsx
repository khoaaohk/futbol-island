'use client';
import {cove} from '@/lib/town/shoreHills/gate';import {shoreOn} from '@/lib/town/shoreHills/shoreGate';
import {withComicQuery} from '@/lib/graphics/comicRoomLook';
import {createDailyPlay,dailyPlayCounts} from '@/lib/town/dailyPlay';
import {countProbeAllowed,debugMoveHooksAllowed} from '@/lib/dev/debugHooks';
import {grantDailyPlayCoins} from '@/lib/arcade/arcadeWallet';
import { readIslandReturnPosition, saveIslandReturnPosition } from '@/lib/arcade/islandReturnPosition';
import {ARCADE_DOOR_HINT} from '@/lib/town/arcadeDoorHint';
import {KONBINI_DOORS,KONBINI_BUILDINGS,KONBINI_DOOR_HINTS,konbiniDoorNear,saveKonbiniDeparture,konbiniUrl,type KonbiniDoor} from '@/lib/konbini/konbiniDoors';
import {SHOP_DOOR_HINT} from '@/lib/town/shopDoorHint';
import KonbiniDoorSlide from './KonbiniDoorSlide';
import {saveMuseumDeparture,MUSEUM_URL,museumExitPoint,MUSEUM_DOOR_HINT} from '@/lib/museum/museumDoors';
import {saveShopDeparture,SHOP_URL,SHOP_DOOR,KIT_SHOP,KIT_SHOP_BOUNDS,shopDoorNear,shopExitPoint} from '@/lib/shop/shopDoors';
import ShopDoorSlide from './shop/ShopDoorSlide';
import {createGroundBallRoll} from '../lib/graphics/groundBallRoll';
import {beanLowSet} from '../lib/graphics/beanLow';
import {FORMAT_PATH_LAUNCH,validPathLaunch,type FormatPathLaunch} from '@/lib/paths/formatPaths';
import {createTruckReactions} from '@/lib/graphics/truckReactions';
import {truckHitsCharacter,rideHitsCharacter} from '@/lib/town/truckCollisions';
import {isFilmPlaying,isVideoPlaying,subscribeVideoPlayback} from '@/lib/videoPlayback';
import {useJoystickBounds} from '@/lib/town/useJoystickBounds';
import {rideSurfacePose,rideSlopePose,rideClearance} from '@/lib/town/rideSurfacePose';
import {createDrawnGround} from '@/lib/town/drawnGround';import {summitDrawnHeight} from '@/lib/town/summitDrawnHill';
import {createPitchVisibility} from '@/lib/town/pitchVisibility';
import {createObstacleGrid} from '@/lib/town/obstacleGrid';
import {createShadowVisibility} from '@/lib/graphics/shadowVisibility';
import {createViewGate} from '@/lib/graphics/viewGate';
import {HIGH_FIVES,createHighFiveBag,highFivePlan,highFiveSkill,highFiveSeconds,hitCrossed,sparkPoint} from '@/lib/town/highFive';import {applyHighFive} from '@/lib/graphics/highFivePose';import {createEmoteCamera,type EmoteCamWorld} from '@/lib/town/emoteCamera';import type {EmoteCamState} from '@/lib/town/emoteCameraMath';
import {createPartyRuntime,meRingOff,partyLocal,partyConnection,partyLook,setHiddenFriends,setMutedFriends,hiddenFriends,mutedFriends} from '@/lib/multiplayer/townBridge';import {createEmoteAskClient} from '@/lib/multiplayer/emoteAsk';import {createDuetOut,duetAt,duetSeconds} from '@/lib/town/emoteDuet';import {AskReply,EMOTE_ASK,riderTrain,riderSeat,riderStand,riderRoof,type Emote as WireEmote} from '@/multiplayer/protocol';import EmoteAskCard from '@/components/party/EmoteAskCard';import {townFlags,townActivity} from '@/lib/multiplayer/presence';import {multiplayerEnabled} from '@/lib/multiplayer/config';import PartyHost from '@/components/party/PartyHost';import EmoteControl from '@/components/EmoteControl';import {emoteBus,emoteCalled,emoteSeconds,EMOTE,pickEmoteNpc,npcBusy,EMOTE_SECONDS,NPC_COOLDOWN_SECONDS,type EmoteCandidate} from '@/lib/town/emoteReact';import {createEmoteBubbles} from '@/lib/graphics/emoteBubbles';import {applyLocalBump,restoreLocalBump} from '@/lib/graphics/friendBump';import {applyLocalTumble,restoreLocalTumble,createKnockWords} from '@/lib/graphics/ballTumble';import {byteToDir,createTumble,knockWord,startTumble,stepTumble,ballTouches,type Tumble} from '@/lib/town/ballKnock';import {applyApplause,applyCelebrationArms,applyRideEmote} from '@/lib/graphics/celebrations';
import {paintJoystick} from '@/lib/town/joystickFeedback';
import {installHudPress} from '@/lib/town/hudPress';
import {installGameGuard} from '@/lib/arcade/gameGuard';
import {requestIslandOrientation,pinPortraitOnly} from '@/lib/orientationMode';
import {HUD_ROW_MAX,PHONE_STICK_QUERY,STICK_HUD_SELECTOR,STICK_RIGHT_SELECTOR,clampAnchor,floatStick,inRect,stickInput,stickTravel,stickZone} from '@/lib/town/floatingStick';
import type {Solid} from '@/lib/town/emoteCamClear';import {RT,RT_CH,brakeSeconds,brakeSpeed,isRideEmote,rideScriptFor,rideScriptStop,sampleRideTrick,trickRootOffset,type RideCue,type RideScript} from '@/lib/town/rideEmotes';import {applyRideTrickBody} from '@/lib/graphics/rideEmotePose';import {EMOTE_BOUNDS} from '@/lib/town/emoteBounds';import {AIR_PARTNER,JUGGLE_GAP,JUGGLE_SECONDS,JUGGLE_SOLO_SECONDS,PASS_GAP,PASS_REACH,actorMotion,createPassBallOut,juggleBallAt,juggleSoloAt,passBallAt,pickBallRoutine} from '@/lib/town/emotePass';import {applyEmoteArms,emoteBody} from '@/lib/graphics/emotePose';import {seatPickable} from '@/lib/town/npcStandUp';import {FIELD_COOLDOWN,createRefusalBag,fieldWins,juggleCounterStart,keepUpLine,npcEmoteClass,npcScriptFor,npcSetFor,pickFieldPlayer,setNpcWins,type FieldCandidate,type NpcScript,type NpcSetKind} from '@/lib/town/npcEmoteSets';import {NPC_EMOTE_RANGE as EMOTE_RANGE} from '@/lib/town/emoteReact';import {FLY_RANGE,modeIsFlying,modeIsSwimming,FLY_CAMERA_PAIR_RANGE,ctxScriptFor,ctxStillValid,emoteCtxStore,flourishAt,isFlying,isSharedWire,nearestFlyingFriend,sharedBlocked,type CtxScript,type Flourish} from '@/lib/town/emoteContexts';
import {shapeStick,walkCameraOffset,walkCameraLead,createOcclusionProbe,segmentHitsBox,cameraDollyFor,createDollyEase,isPhoneViewport} from '@/lib/town/walkControl';
import {createHiddenPlayerMarker} from '@/lib/graphics/hiddenPlayerMarker';
import {createPositionStore} from '@/lib/town/positionStore';
import {MovingIslandOverview,MovingIslandTravelMap} from './MovingIslandMap';
import {createHiddenTransformGate} from '@/lib/graphics/hiddenTransformGate';
import {Icon} from './Icon';
import { startTransition, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {readCoinProgress,setPendingBallLesson} from '@/lib/town/coinProgress';
import {createIslandSound} from '@/lib/audio/islandSound';
import type {WaterSoundFrame} from '@/lib/audio/islandSound';
/* CAM-P0 (Dec 16 2026, lag_camviews, default OFF): the stick's axes (today's .857 / .515: switch off = these numbers for ever) and the
   camera views' one hook f(camera, phase: 0 before the follow ease, 1 after its lookAt (2 = on a train roof), 3 after the override chain).
   Both are filled only by the lazy chunk lib/town/camViews/ (booted below when the switch is on); first-load cost: these lines only. */
const CX:{c:number;s:number;f:(c:T.PerspectiveCamera,p:number,t?:number)=>void;r?:ReturnType<typeof createRooftopTravel>;v?:Record<'x'|'z',number>;l:typeof beanLowSet;m:typeof meRingOff}={c:.857,s:.515,f:()=>{},l:beanLowSet,m:meRingOff/* RING-2: the lazy camera views switch my party ring off */};/* LIGHT-1 l: the beans' low-view light (lib/graphics/beanLow.ts), switched only by the lazy chunk *//* ROOF-1 r: the rooftop surfaces for the lazy chunk (camViews' ground, lib/town/roofSlope.ts); never on window (debug-hooks rule) *//* f: a no-op until the chunk boots (a plain call is ~100 B shorter than three optional calls) */
const HUD_AHEAD_MS=120,HUD_LATE_MS=200,NB_HOLD_MS=1500;/* noblock3 (was 4000): the longest the loading card waits for frame 0's programs (lib/graphics/noBlockPrograms.ts) */
const REEF_TINT_MS=650;// the reef dive's soft blend through the zone's water colour (app/globals.css .water-under.is-reef)
const SWIM_SOUND_IN:WaterSoundFrame={in:false,under:0,kind:'tread',phase:0,speed:0,fast:false,lite:false,reduced:false};// reused every frame (lib/audio/waterSound.ts)
const SWIM_SOUND_OFF:WaterSoundFrame={in:false,under:0,kind:'tread',phase:0,speed:0,fast:false,lite:false,reduced:false};// Oct 19 2026: fed every frame the swim block is skipped, so the wash stops when a jetpack take-off returns early
import {stopIslandNarration} from '@/lib/audio/islandNarration';
import {createIslandMusic} from '@/lib/audio/islandMusic';
import * as T from 'three';import {installSafeCompileAsync} from '@/lib/graphics/safeCompileAsync';
import TravelIcon from './TravelIcon';
import {createSpinGesture} from '@/lib/town/spinGesture';
import {tapHaptic} from '@/lib/town/haptics';
import {frameCapSlot,FRAME_DT_MAX,FRAME_LATE_MS,FRAME_SLOT_TOLERANCE_MS,VsyncPacer} from '@/lib/town/frameCap';
import type {InterpRoot} from '@/lib/town/fps60';import {fps60Mod,setActiveFps60} from '@/lib/town/fps60Lazy';
import {createIdleRide,IDLE_FOOT_AFTER_MS} from '@/lib/town/idleRide';
import {createIslandHeat} from '@/lib/graphics/islandHeat';import {shadowSkipMode,shadowSkipWanted,SHADOW_SKIP_LIMITS} from '@/lib/graphics/shadowSkip';
import {createFocusMode} from '@/lib/graphics/focusMode';
import {createLessonIsolation} from '@/lib/graphics/lessonIsolation';
import {WATER_UNIFORMS,SWIM_CLEAR_UNIFORMS,SWIM_FX_UNIFORMS,setWaterDetail,setSunGlitter,sunGlitterLevel,setSkySeaGlow} from '@/lib/graphics/waterSurface';
import {heatOptions,batterySaverOn,effectiveTier} from '@/lib/graphics/heatTier';import {withScoreFanBubbles} from '@/lib/town/stadiumScoreBubbles';import {createNpcChatter,createChatterOut,type ChatterActor} from '@/lib/town/npcChatter';import {THOUGHTS,loadNpcThoughts} from '@/lib/town/npcThoughtsLazy';/* first-visit diet (Dec 1 2026): the thought book loads 3 s after the island is interactive */import {createChatterBubbles} from '@/lib/graphics/chatterBubbles';
import {applyLambertScenery,sharpenSceneTextures} from '@/lib/graphics/lambertScenery';
import {applyGfxDevSwitches} from '@/lib/graphics/gfxDevSwitches';
import {comicOn,comicDevFlag,lowChaseBegin,lowChaseEnd,comicTimeOverride,comicTimeChosen,comicDepthSoft,comicMotionUpdate,comicRtWant,comicRtReady} from '@/lib/graphics/comicLook';import {RatioGate} from '@/lib/graphics/rtSets';import {highlightWarmObjects} from '@/lib/graphics/comicHighlight';
import {emitIslandFrame} from '@/lib/town/islandFrames';
import {findWallJuggleTarget} from '@/lib/town/wallJuggleTarget';
import {assistedShotYaw} from '@/lib/town/shotAssist';
import {goalFinish} from '@/lib/town/goalFinish';
import {sweepGoalFrame,type FrameHit} from '@/lib/town/goalCollisions';
import IslandSettingsHost from './IslandSettings';
import IslandLoading from './IslandLoading';
import {rememberInGame} from '@/lib/rootView';
import {registerIslandTeardown} from '@/lib/memUnload';
import {HEARTBEAT_MS,markLeft,markPlaying,markVisible,noteLostPage,resumeUrl,takeResumeKind,markLoading,markStable,clearLoading,clearCrashMark,STABLE_MS,CRASH_CLEAR_MS,markSteppingUp,clearSteppingUp,STEPUP_SAFE_MS,takeDeath,firstThisSession,graphicsCrashLevel as crashLevel,stepUpPinned} from '@/lib/playSession';
import {countStability,countStabilityOnce,countDeviceFamilyOnce} from '@/lib/analytics/stabilityEvents';
import {writeRecord,clearRecord,sendCrash,sendPendingCrash,frameBucket,peopleBucket,screenClass,type CrashRecord} from '@/lib/crashRecord';import {BUILD_ID} from '@/lib/buildUpdate';import {currentDeviceFamily} from '@/lib/analytics/deviceFamily';
import {freeGeometryCopies,freedAny as geometryFreedAny,geometryFreeEnabled,geometryFreeStats,installUploadMarks,isFreed,gpuReadbackOn,gpuVertexAccess,freeUploadedAttribute} from '@/lib/graphics/geometryCopies';
import {texturesReleasedAny} from '@/lib/graphics/releaseAfterUpload';
/** A lost context cannot be restored once geometry copies are freed OR a texture source is released (releaseAfterUpload.ts): resume path. */
const freedAny=()=>geometryFreedAny()||texturesReleasedAny()||canvasReleasedAny();
import {isChunk,sharedBackdropReady} from '@/lib/graphics/fishingBackdrop';
installUploadMarks();// before any upload (also called by lib/town/islandWarm.ts, which may upload first)
import {bootMark} from '@/lib/boot/perfMarks';import {beacon,startAlivePlus} from '@/lib/loadBeacon';import {frameSettle,settleFlags,markInteractive,interactiveSince,lateRun,LATE_MS} from '@/lib/graphics/settle';
import {takeWarmIsland,townGone,warmOneGoNeeded} from '@/lib/town/islandWarm';import {beforeOneGoBuild} from '@/lib/town/pocketBridges';import {dlMark} from '@/lib/town/dlArea';import {areaUploadMsTake,areaFrame,areaHoldTravel,areaHoldPoint,areaShoreHold,stopAreaResidency,areaFilling} from '@/lib/town/areaResidency';import {takePrebuiltShadows,prebuiltState,prebuiltWhy,prebuiltDone,prebuiltOn,onOwnRuns} from '@/lib/town/prebuiltIsland';
import {createTownDisposers,disposeTownSceneResources} from '@/lib/town/townCleanup';
import {placeEntryPrompt,placeUI,setUIHidden} from '@/lib/town/townDom';import {SAND,sandBoot} from '@/lib/town/sandLazy';import {cave,caveHere} from '@/lib/cave/gate';/* sand castle game (Dec 21 2026, DARK lag_sand) */
import {stepFocusMode,type FocusFrame} from '@/lib/town/frame/focusFrame';
import {applyJetTwist,type JetTwistFrame} from '@/lib/town/frame/jetTwist';
import {syncKnockoutLabels,type KnockoutLabelsFrame} from '@/lib/town/frame/knockoutLabels';
/** <html data-island-handoff="tan">: Town's loader is the title screen's plain tan sheet (components/landing/waterLaunch.ts). */
const tanHandoff=()=>{const v=document.documentElement.dataset.islandHandoff;return v==='tan'||v==='pill';};/* "pill": a restored save's reload, the same plain-sheet timing (Nov 5 2026) */
import IslandReturnLoading from './IslandReturnLoading';
import {isDrinkMachine} from '@/lib/town/drinkMachines';
import {createVendingMachines,type VendingMachines} from '@/lib/graphics/vendingMachines';
import {readArcadeWallet} from '@/lib/arcade/arcadeWallet';
import {createVendingKick} from '@/lib/graphics/vendingKick';
import {nearestVendingMachine,vendingMachine,vendingItemFor,type VendingMachineId} from '@/lib/town/vendingCatalog';
/** QA11 A-2: the map's Island Square vending trip lands on the Konbini machine's walk-up spot, facing it (its "Go" prompt shows at
 *  once), instead of the old Store door 10–12 m away with the machines off-screen. Clear of the Konbini door's Enter strip. */
const SQUARE_VENDING_ARRIVAL=(m=>m?{x:m.x+Math.sin(m.yaw)*2,z:m.z+Math.cos(m.yaw)*2,yaw:m.yaw+Math.PI}:{x:85,z:-50,yaw:Math.PI})(vendingMachine('plaza'));
import {isVendingPreview,testCoinsRequested} from '@/lib/town/vendingPreview';
import {grantTestingCoins} from '@/lib/arcade/arcadeWallet';
import {enforceVendingOwnership} from '@/lib/town/vendingWallet';
import {positionInfo,type PositionSelection} from '@/lib/town/playerPositions';
import dynamic from 'next/dynamic';
import {retryImport} from '@/lib/retryImport';
import RoomLayer,{type RoomBridge} from './rooms/RoomLayer';import {roomInpageOn} from '@/lib/rooms/roomSwitch';import {museumPlugin} from './rooms/museumPlugin';import {shopPlugin} from './rooms/shopPlugin';import {arcadePlugin} from './rooms/arcadePlugin';// rooms R2/R4: in-page rooms on ONE RoomLayer (room_inpage, default off)
import {stableMemo} from '@/lib/ui/stableMemo';
import {handsFull,prefetchOnIdle,prefetchPart,prefetchWhenIdle} from '@/lib/ui/idlePrefetch';
import {loadBottleLogo,loadCoaches,loadCoachLesson,loadConversation,loadCustomizer,loadFieldLearning,loadOnboarding,loadPathsPanel,loadVending} from './islandParts';
import {ensureStarterKit} from '@/lib/town/backpackStore';
/* First-visit diet (Dec 1 2026): the returning player's welcome card waits ARRIVE_QUIET_MS after arrival anyway, so it loads as the island becomes interactive. */const WelcomeBack=dynamic(()=>retryImport(()=>import('./WelcomeBack')),{ssr:false});
import {WELCOME_GO,actWelcome,type WelcomeGo} from '@/lib/welcome/act';
import {GO_PARAM,parseGo} from '@/lib/play/deepLink';
import {shouldShowIslandOnboarding} from '@/lib/town/onboarding';
import {WALK_START_YAW,isFirstEverSession,shouldWalkStart} from '@/lib/town/walkStart';import {takeLastSpotStart,lastSpotWhy,resolveStartSpot,createLastSpotSaver,LAST_SPOT_NUDGE_M,LAST_SPOT_RING_M} from '@/lib/town/lastSpot';import {waterDepthAt} from '@/lib/town/water/waterDepth';import {trackPushOut} from '@/lib/town/trainLayout';
import {hasProgress} from '@/lib/saves/hasProgress';
import {countPathLaunch} from '@/lib/analytics/learnEvents';// Paths format share (Oct 9 2026): a map increment per launch
import {LEARNING_LAUNCH} from '@/lib/town/learningProgress';
import {journeyById,type LearningId} from '@/lib/town/learningJourneys';
import {recordExploreActivity,recordExploreKnockover,exploreActivityNow} from '@/lib/town/exploreActivity';
import {createExploreZones} from '@/lib/town/exploreZones';
import {recordQuestVisit} from '@/lib/town/questProgress';
import {createIslandNpcs} from '@/lib/graphics/islandNpcs';
import {createTagOcclusion,segmentHitsSolid,tagOccluderSolids} from '@/lib/town/tagOcclusion';
import type {NpcDefinition} from '@/lib/town/npcDialogues';
import {useQuizProgress,getQuizProgress} from '@/lib/town/quizProgress';
import {equippedActions} from '@/lib/town/equipmentActions';
import {createBallAppearance} from '@/lib/graphics/ballAppearance';
import {createShopBallSkin} from '@/lib/graphics/shopBallSkin';
import {kitFromGear} from '@/lib/multiplayer/kit';import {noteLocalMotion} from '@/lib/multiplayer/localAnim';
import {NO_GEAR,SHOP_GEAR_EVENT,gearOutfit,isGearStorageKey,readIslandGear,teamOutfitWithBoots,type IslandGear} from '@/lib/shop/islandGear';
import {DEFAULT_CUSTOMIZATION,loadCustomization,saveCustomization,sanitizeCustomization,BALL_COLORS,beanLookFor,playerOutfit,type CharacterCustomization} from '@/lib/town/customization';
import {enforceRideUnlocks} from '@/lib/town/rideUnlocks';
import {COACH_VOICES,primeLessonVoice,lessonVoiceSpeaking} from '@/lib/town/useLessonVoice';
import {createIslandLighting,type TimeOfDay} from '@/lib/graphics/islandLighting';
import {captainSellActions} from '@/lib/town/fishing/boatCaptains';
import {SET_TIME_EVENT,readTimeOfDay} from '@/lib/town/fishing/timeOfDay';
import {nearBoat,resolveBoatHull,boatUnstick} from '@/lib/town/fishing/boatHull';
import {nearFerryDeck,ferryUnstick} from '@/lib/town/ferryBoarding';
import {onLandableDeck,registerLandableDeck} from '@/lib/town/landableDecks';
import {createStaticShadowBatches} from '@/lib/graphics/staticShadowBatches';import {shadowOnlyPass} from '@/lib/graphics/shadowOnly';
import {createNpcShadowBatch} from '@/lib/graphics/npcShadowBatch';
import {CARD_SEA_MS,conductor} from '@/lib/conductor';import {SEA_SURF} from '@/lib/graphics/seaSurf';import {driverQueue} from '@/lib/graphics/driverQueue';import {createSettle,settleMax,watchCard} from '@/lib/graphics/cardSettle';import {dropSceneLights,holdSceneLights} from '@/lib/graphics/sceneLights';import {createStaticShadowCache} from '@/lib/graphics/staticShadowCache';import {createUploadGate,type UploadGate} from '@/lib/graphics/uploadBudget';import {createLinkGate,type LinkGate} from '@/lib/graphics/linkGate';import {PACE_LINKS_PHONE,PACE_LINKS_DESKTOP,PACE_HUD_MS,webglFence} from '@/lib/graphics/paceBudget';import {flFast,flOn,flDefer,flArm,FL_LATE_MS,FL_NEAR_M,NPC_FILL_MS,FL_HIDE_M,FL_FORCE_MS,flSummary,TOWN_SPAWN_M} from '@/lib/fastload';import {installLoadDiag,loadDiag,DIAG_OBJECT_CAP,startPlayBeacons,installRtWatch} from '@/lib/graphics/loadDiag';import {freeupEnabled,prepareBackdropForFree,freeChunksAfterUpload} from '@/lib/graphics/freeAtUpload';import {shoreGround,shorePendingBytes} from '@/lib/graphics/islandShore';import {memOn,memPhoneOn} from '@/lib/memSwitches';import {createCalmQueue,type CalmQueue,CALM_FREE_MS,CALM_FREE_GAP_MS,CALM_FREE_MAX} from '@/lib/calmQueue';import {whenIdle,GAP_MS} from './root/islandPreload';
import {noteInteractive} from '@/lib/town/prebuiltSignals';
import {lagOn} from '@/lib/lagSwitches';import {poOn,poBeacon,poLoadTap,poTownPhase,poQuietFrame,poTexScope,poFrame0Start,poFrame0End,poStartDrip,PO_SLICE_BYTES} from '@/lib/graphics/primeOrder';import {startWelcomeWarm,whenWelcomeWarm,welcomePaced,welcomeAfterFrame0,whenWelcomeReady3,welcomeLight,whenWelcomeOpen4} from '@/lib/town/welcomeLazy';/* rc-33: the welcomeWarm chunk loads only with a welcome switch on */import {roomSliceBusySet} from '@/lib/rooms/roomSliceBusy';import {load2On,L2_PRIME_SLICES,L2_NOT_YET} from '@/lib/graphics/load2';import {fv2On} from '@/lib/graphics/firstVisit2';import {fv3On,fv3ClassifyCasters,depBeacon,FV3_SWEEP_MS,FV3_ROOM_AFTER_MS} from '@/lib/graphics/firstVisit3';import {runTownMount,townSliceMs,type TownMount} from '@/lib/town/townSlice';import {stadiumArea} from '@/lib/town/stadiumLag';// play-lag fixes (HITCHES-DEC1): each behind &lag_<name>=0
import {createPlayCompile,watchNewPrograms,isPoolMaterialObject,type PlayCompile} from '@/lib/graphics/playCompile';import {createWarmQueue,registerWarmQueue,WARM_RIDE_SPEED,type WarmQueue} from '@/lib/graphics/warmQueue';import {freeGeometryCopiesJob,runIdleSlices} from '@/lib/graphics/geometryCopies';import {createBallTargetList,buildBallTargetsFresh} from '@/lib/town/ballTargetList';import {isProductionHost} from '@/lib/dev/debugHooks';
import {createScrollingShadowCache} from '@/lib/graphics/scrollingShadowCache';
import {comicTrim,FAR_PEOPLE_SHADOW} from '@/lib/graphics/comicHeatTrim';
import {createCharacterArrival} from '@/lib/graphics/characterArrival';
import {createCoinHunt} from '@/lib/graphics/coinHunt';
import CoinHuntHud from './CoinHuntHud';
/* mounted only once the island is ready (below), so it is no part of the JS before the first frame (Dec 31 2026: that was 2 KB over its budget) */const IslandJobs=dynamic(()=>retryImport(()=>import('./IslandJobs')),{ssr:false});
/* ?hands=1 (Jan 1 2027, lib/town/handTool.ts handsWanted: the same test, lib/newIsland.ts): the button for the fishing pole and the shovel; without the switch nothing of it is fetched */const HANDS=typeof window!=='undefined'&&newIsland(window.location.search,'hands'),HandToolButton=dynamic(()=>retryImport(()=>import('./HandToolButton')),{ssr:false});
const IslandBalanceDrawer=dynamic(()=>retryImport(()=>import('./IslandBalanceDrawer')),{ssr:false});
import FishingHost from './FishingHostLazy';// Nov 10 2026 load-time pass: the host loads near the water (components/FishingHostLazy.tsx)
import {createFishingWorld,fishingKioskObstacles} from '@/lib/town/fishing/fishingWorld';
import {inGarden} from '@/lib/town/jobs/garden';
import {jobById} from '@/lib/town/jobs/jobCatalog';
import {createFocusArbiter,PRI_BOARD,PRI_STAMP,type HudCandidate,type HudFocus} from '@/lib/ui/hudStack';
import {HudStackContext} from './HudStack';
import {fishingSession} from '@/lib/town/fishing/fishingStore';
import {FISHING_CHEER_EVENT} from '@/lib/town/fishing/fishingDelightStore';
import {createJobScene,FARM_STAND_SELL,getJobRuntime} from '@/lib/town/jobs/jobScene';
import {BUG_FLY_NOTE,BUG_RIDES,BUG_WALK_NOTE} from '@/lib/town/jobs/bugCatch';
import {createWildBugs} from '@/lib/graphics/wildBugs';
import {createJobMoves,heldPose,poseForEvent,rideAllowed,RIDE_WAIT_NOTE,KICK_CONTACT,UPPER_POSES,type JobButton,type JobFrame} from '@/lib/town/jobs/jobMoves';
import MuseumHost from './Museum';
import FerryPreviewHost from './FerryPreview';
import {createLiveKnockout} from '@/lib/graphics/liveKnockout';
import {createRooftopTravel,ROOF_RECOVERY_TIME,RIDE_RADIUS,RIDE_NOSE} from '@/lib/town/rooftopTravel';
import {lighthouseFloor,lighthouseSolid,lighthouseHides,isLighthouseTower,nearLighthouse} from '@/lib/town/lighthouseGallery';
import {LADDER_FACING,nearLadderFoot,atLadderGate,footX as ladderFootX,footZ as ladderFootZ,gateX as ladderGateX,gateZ as ladderGateZ} from '@/lib/town/lighthouseLadder';
import {fillLadderPose} from '@/lib/graphics/ladderPose';import {createTrickPose} from '@/lib/graphics/trickPose';
import {roofJumpMotion,applyRoofJumpPose} from '@/lib/town/rooftopJump';
import {type MapFootprint} from './IslandOverview';
import {groundLift,lateAlways,lateLift,elevBuild} from '../lib/town/elevation';
import {depthLift,lawnRise,groundAt as depthGroundAt,depthStats,depthWeight,depthProbe} from '../lib/town/townDepth';
import {VENUES,ISLAND_SQUARE,ARCADE_DOOR,COACHES_DOOR,venueById,venueEntrance,nearestVenue,fieldSurfaceHeight,liveHalfX,liveHalfZ,liveWorldX,liveWorldZ,liveFieldPoint,BEACH_VENUE,STADIUM_VENUE,type Format,type LiveFormat,type LiveVenue,venueFloor} from '@/lib/town/venues';
import {joinableFormat} from '@/lib/town/liveJoin';
import {bindReach,bodyReach,boxNear,boxReach} from '@/lib/town/reach';
/** Pitches with a HUD pitch bar: the island pitches, plus the Sharks Beach court once its live match is joinable (Play only, no lesson).
 *  The bar's stand-in box is in world axes, so the quarter-turned court enters with its x/z extents swapped (liveHalfX/Z). */
const BEACH_BAR:readonly LiveVenue[]=joinableFormat('beach')?[{...BEACH_VENUE,width:2*liveHalfX(BEACH_VENUE),length:2*liveHalfZ(BEACH_VENUE),yaw:0}]:[];
/** Play-only bars on live venues that are not lesson pitches: the Sharks Beach court and the DRIP FC Stadium (the west stadium) (Nov 12 2026, big matches only). */
const PLAY_BARS:readonly LiveVenue[]=[...BEACH_BAR,...(joinableFormat('stadium')?[STADIUM_VENUE]:[])];
const PITCH_BARS:readonly LiveVenue[]=[...VENUES,...PLAY_BARS];
import {buildFormatFields} from '@/lib/town/fields';
import {createFieldRuntime,teachingPoseAdvances} from '@/lib/town/fieldRuntime';
import {createFieldCollision} from '@/lib/town/fieldCollision';
import {quizOutcomeStep,type FieldSession} from '@/lib/town/formatLessons';
import { PASSER, DEFENDER, passingLane, LessonPhase } from '@/lib/town/learning';
import { lessonFormat, newAttempts, recordAttempt, strokeStartsAtBall, PASSER_FACING, REPLAY_SPEED, LESSON_FORMAT_KEY, type AttemptState, type AttemptRecord, type LessonFormat, type LessonPrediction, type StrokePoint } from '@/lib/town/learningPassLite';import { loadLessonEngine, lessonEngine } from '@/lib/town/learningPassLazy';/* night-trim: the pass-lesson engine loads when a lesson starts */
import type { PuzzleWorld, PuzzleState } from '@/lib/passPuzzle';
import { createIslandShadowFit, fitShadowsToBox, setSunHour, shadowAreaCap, sunBasis, SUN_OFFSET } from '@/lib/graphics/islandShadows';
import { createVehicle } from '@/lib/graphics/vehicle';
import {createBackpack} from '@/lib/graphics/backpack';
import {createCoachPractice} from '@/lib/town/coachPractice';
import {createFlightMotion} from '@/lib/graphics/flightMotion';import {createIdleWave,stepIdleWave,IDLE_SPEED} from '@/lib/town/jetpackIdleWave';import {applyIdleGesture} from '@/lib/graphics/jetpackIdlePose';
import {createBoundaryFeedback} from '@/lib/graphics/boundaryFeedback';
import {createStadiumFlight,roofCeiling} from '@/lib/town/stadiumFlight';
import {SCREEN_FRAME,screenFrameWeight} from '@/lib/town/stadiumScreenFrame';
import {pondDiverPinOn} from '@/lib/town/pondBugs';
import {createLandingMarker} from '@/lib/graphics/landingMarker';
import {createQuizViewControls} from '@/lib/town/quizViewControls';
import {createLearningView,type LearningAngle} from '@/lib/town/learningView';
import {createJetExhaust} from '@/lib/graphics/jetExhaust';
import {createVolleyballGame} from '@/lib/graphics/volleyballGame';
import {createTreeDebris} from '@/lib/graphics/treeDebris';
import {createPropReactions} from '@/lib/graphics/propReactions';import {followLampHalos} from '@/lib/town/dressReact';
import {createPropKick,propKickTargets} from '@/lib/town/propKick';
import {stallKickNote,stallLessonStorage} from '@/lib/town/market/stallKick';
import {MARKET_STAND,FISH_SPOTS} from '@/lib/town/fishing/fishSpots';
import {GO_FISHING_EVENT,goFishingTarget,type GoFishingDetail} from '@/lib/town/fishing/fishingReach';
import {forageStore} from '@/lib/town/summitForage';
import {createStreetTraffic} from '@/lib/graphics/streetTraffic';import {carKeepsAwake} from '@/lib/town/restCars';
import {createFlightTrail,FLIGHT_TRAIL_COLORS} from '@/lib/graphics/flightTrail';
import { createRideTrail } from '@/lib/graphics/rideTrail';
import {createRideSplash,rideSplashMode,nearestRiders,RIDE_SPLASH} from '@/lib/graphics/rideSplash';
import {createRideSand,createSandEase,sandSprayStrength} from '@/lib/town/rideSand';
import {createShoreFoamFx,shoreFoamMode} from '@/lib/graphics/shoreFoamFx';
import { TRAVEL_MODES, type TravelMode } from '@/lib/town/travelModes';
import {boostPress,createJetpackActions,jetpackTakeoffHeight,PARACHUTE_REAIM_METRES,PARACHUTE_REAIM_SECONDS} from '@/lib/town/jetpackActions';
import {createBallReactions,type BallHitTarget} from '@/lib/graphics/ballReactions';
import {createRideChange} from '@/lib/graphics/rideChange';
import {createJetpackBreakup} from '@/lib/graphics/jetpackBreakup';
import {createSonicBurst} from '@/lib/graphics/sonicBurst';
import {createCharacterGlow} from '@/lib/graphics/characterGlow';
import {createBuildingGlow} from '@/lib/graphics/buildingGlow';
import {createNpcHover} from '@/lib/graphics/npcHover';
import {createOnboardingNpcFocus,type OnboardingNpcTarget} from '@/lib/graphics/onboardingNpc';
import {createCraterEffect} from '@/lib/graphics/craterEffect';
import {createLandingDust} from '@/lib/graphics/landingDust';// Summit Isle hop landings (Oct 13 2026)
import {createParachuteTrail} from '@/lib/graphics/parachuteTrail';
import {createParachute} from '@/lib/graphics/parachute';
import {attachHorizonHaze,updateHorizonHaze} from '@/lib/graphics/horizonHaze';
import {createSkyDome} from '@/lib/graphics/skyDome';
import {skyOn} from '@/lib/graphics/skySwitch';
import {flightRenderHeight} from '@/lib/town/flightRender';
import {createKnockdownFace,knockdownLift} from '@/lib/graphics/knockdown';
import {planRoofRamps,planRideRamps,rampSurface,footOf,createRampMotion} from '@/lib/town/rideRamps';import {townBakeOn,townBakeCheck,townNpcPlan,townRamps,townCheck,townCheckNpc} from '@/lib/town/townBake';import {NPC_DIALOGUES} from '@/lib/town/npcDialogues';
import {createRideRampVisuals} from '@/lib/graphics/rideRamps';
import {createRideTricks,isHeldRideAction} from '@/lib/town/rideTricks';
import {inBore,boreStep,boreSweep,boreResolve,trainKnock} from '@/lib/town/tunnelBall';import {createWalkBall,SHOT_WINDUP,SKY_MAX_APEX,KEEPUP_SKY,skyMarkShrink,strayAfterKeepUpPress} from '@/lib/town/walkBall';
import {createBallEffects} from '@/lib/graphics/ballEffects';
import {createSwimRipples,type SwimRippleInput} from '@/lib/graphics/swimRipples';import {createSwimFx} from '@/lib/graphics/swimFx';
import {NPC_SWIM} from '@/lib/town/npcSwim';
import {createPondLife} from '@/lib/town/parkPond';import {createRemotePond} from '@/lib/town/pondRemote';import {POND_NET,pondNetAllowed,netPondDragonfly,netCafeButterfly} from '@/lib/town/pondBugs';import {POND_Y,PARK_POND,pondQ,onPondJetty,pondDepthAt,nearPond} from '@/lib/town/westParkLayout';import {pondSkipEvents,type BallPond} from '@/lib/town/pondSkip';import {travelArrival,type ArrivalFrom} from '@/lib/town/travelArrival';import {createFlagKick} from '@/lib/town/flagKick';import {createStadiumOrchard} from '@/lib/graphics/stadiumOrchardFruit';// Stadium Park pond life: koi, dragonflies, wading splashes (Nov 13 2026)
import { createPlayer, profileFor, type PlayerMotion } from '@/lib/graphics/player';
import { sideGameDress, mainPlayerDress, matchPlayerDress, ownKitLook, DEFAULT_MATCH_KITS } from '@/lib/town/beanLooks';
import {createLiveJoin} from '@/lib/town/liveJoinLazy';import {createMatchFocus,MATCH_FOCUS_LIVE} from '@/lib/town/matchFocus';
import {createMatchLink} from '@/lib/multiplayer/matchLink';import {setMatchFriends} from '@/lib/multiplayer/roomParty';import {partyStore} from '@/lib/multiplayer/store';import {wireToLook} from '@/lib/multiplayer/look';
import {LiveJoinStack,LiveJoinActions,KnockoutLeave} from '@/components/LiveJoinHud';
import {KNOCKOUT_EXIT} from '@/lib/games/rooftopKnockout';
import { DEFAULT_PLAYER_NUMBER } from '@/lib/graphics/shirtNumbers';
import {firstDraws} from '@/lib/graphics/firstDraw';import {installLoadWarm,loadWarmFrameStart,loadWarmFrameEnd,loadWarmPause,loadWarmDest,loadWarmStats} from '@/lib/graphics/loadWarm';import {warmTrim,wtLater,WT_SWIM,WT_TRAIN,WT_RIDE} from '@/lib/graphics/warmTrim';import {createEssWait,essReadyOn,essReadyMode,essCapMs,ESS_CAP_MS,type EssWait} from '@/lib/graphics/coldFreeze';import {calmSplitMode,splitCompile} from '@/lib/graphics/calmSplit';import {warmMissOn,addWarmMiss} from '@/lib/graphics/warmMiss';import {installShaderSalt} from '@/lib/graphics/shaderSalt';import {comicWarmScenes as lwComicScenes,comicPrimeQuiet} from '@/lib/graphics/comicLook';import {noteProgsHold} from '@/lib/loadProgress';import {installNoBlock,noBlockBegin,noBlockEnd,noBlockFor,noBlockPrime,noBlockClean,noBlockPreissue,noBlockPrimeSoft} from '@/lib/graphics/noBlockPrograms';import {oceanFrameFor} from '@/lib/graphics/oceanFrame';import {sharpReport} from '@/lib/graphics/comicParts';import {bindCanvasRelease,canvasReleasedAny,createCanvasUploadGate,type CanvasUploadGate} from '@/lib/graphics/canvasRelease';
import { stepClockTick, stepUpDue, stepBusy, stepBusyHover, pxMoving, pxChanges } from '@/lib/graphics/lagPixels';
import {SwimRes,ActivityRes,fishResForPage,swimResForPage,swimResWater} from '@/lib/graphics/swimRes';import {tabPxPage,tabPxViewport,tabWaterCap,tabPxBeacon} from '@/lib/graphics/tabPx';
import {useRoomExitSettle} from '@/lib/town/roomExitSettle';
import { graphicsQuality, FrameBudget, MotionResolution, dynamicResolutionEnabled, comicPhoneLadder, forcedRenderRatio, forcedShadowSize, STEP_UP_AFTER_MS, stepUpSharp, stepUpAllowed, noStepUpOn, blockStepUp, phoneRatioState } from '@/lib/graphics/quality';
import { buildTown } from '@/lib/town/world';
import { District, DISTRICTS, districtAt, stepPlayer, blocked, groundBlocked, flightBlocked, ISLAND_BOUNDS, insideObstacle, clearSpotNear, publicArrivalSpot, rowNow } from '@/lib/town/simulation';
import {ballGround,OUT_OF_PLAY_NOTE} from '@/lib/town/ballSea';
import {createPierTarget} from '@/lib/town/eastPierChallenge';
import {CORAL_CAY_ARRIVAL} from '@/lib/town/coralCay';
import {drawnFloor,drawnY,setGroundDrop,standing} from '@/lib/town/drawnFloor';import {gardenOn} from '@/lib/town/garden/gate';import {gardenInsects} from '@/lib/town/garden/insectGate';import {createGroundDrop,s2LandPlaces} from '@/lib/town/groundDrop';
import {summitGoalCrossed,createSummitCameraPull,createSummitFlightLift,summitCruiseHeight,summitSolid,SUMMIT_LANDMARKS,SUMMIT_VISUAL_DROP,setSummitDrawnHeight} from '@/lib/town/summitIsle';
import {createRideSuspension,nearSummit,summitGradient} from '@/lib/town/rideSlope';
import {createSummitActivities} from '@/lib/graphics/summitActivities';// Summit Kick (Oct 12 2026)
import SummitKickHud from './SummitKickHud';
import {createSummitPractice} from '@/lib/graphics/summitPractice';// Summit 5s practice area (Nov 24 2026)
import SummitPracticeHud from './SummitPracticeHud';
import {comicBoreOn} from '@/lib/town/tunnelComic';import {BORE_S,floorAt,floorTopNear,cutFadeOpacity,createTunnelWalk,tunnelBlocksFlight,tunnelMode,tunnelSpot,TUNNEL_MODE_NOTE,lampLight,WARN_D,WARN_ETA,BUMP,bumpFade} from '@/lib/town/tunnelWalk';import {TUNNEL_TRAIN_LAMP} from '@/lib/town/trainWorld';import {TUNNEL_BED as TUNNEL_BED_Y,inSandbarHumpS} from '@/lib/town/trainTrack';import {trainSwimBlocked,swimDeckBlocked,trainWalkHeight,trainDeckAt,trestleDecks,underSandbarHump,trainLayout} from '@/lib/town/trainLayout';import {trackNearest,wrapS as trainWrapS,trackAt as trainTrackAt,leftNormal as trainLeftNormal,TRACK as TRAIN_TRACK,TRACK_DS as TRAIN_DS,TrackKind as TrainKind} from '@/lib/town/trainTrack';// Island Line (Nov 23 2026): swimmers meet the piers and the sea wall
import {createZipline} from '@/lib/graphics/zipline';import {zipStore,zipActions,ZIP_BUTTONS,type ZipActionId} from '@/lib/town/zipline';import ZiplineHud from './ZiplineHud';import TrainRideHud from './TrainRideHud';import {createTrainRide,trainRideStore,trainRideActions,trainButtons,platformSpot,STATION_ARRIVAL_DU,TRAIN_BOARD_KEY,type TrainActionId,canBoardFrom,nearHide,bodyDist} from '@/lib/town/trainRide';import {TRAIN_STATIONS,TRAIN_CROSSINGS,trackAt} from '@/lib/town/trainTrack';import {TRAIN_COUNT,TRAIN_LENGTH} from '@/lib/town/trainSchedule';import {trainClockSec,trainFrameClock} from '@/lib/town/trainSchedule';import {TRAIN_SEATS} from '@/lib/town/trainRunning';import {createStationLife} from '@/lib/town/stationLife';// Island Line riding (train Phase 3, Nov 23 2026)// Summit Isle → Coral Cay Hostel zipline (Oct 14 2026)
import {createStadiumMedia} from '@/lib/graphics/stadiumMedia';import {STADIUM_GESTURERS,STADIUM_GESTURES,STADIUM_MASCOT_ID,STADIUM_VIEWERS} from '@/lib/town/stadiumNpcs';// DRIP FC Stadium media + public viewing (Nov 13 2026)
import {wrapTravel,arriveTick,arrivePorts,stadPreOn} from '@/lib/town/arriveLazy';import {requestStadiumPre} from '@/lib/town/stadiumSit';import {createStadiumSit,HOT_HUD_MS,SIT_KEY as STADIUM_SIT_KEY,sitYieldsToTalk} from '@/lib/town/stadiumSit';import {createCafeSeat,CAFE_SEAT_KEY} from '@/lib/town/cafeSeat';import {createStadiumSound,createStadiumShake,goalBuzz,type StadiumSoundFrame} from '@/lib/audio/stadiumSound';import {stadiumMood} from '@/lib/town/stadiumMood';import {STADIUM_ARRIVAL} from '@/lib/town/westParkLayout';/* stadium-merge2: the new stadium's hooks below read globals the lazy chunk sets (lib/town/stadium2Lazy.ts): no runtime import */const S2G=()=>{const L=(globalThis as {__fiStadium2Land?:{S2RT:import('@/lib/town/stadium2Land').S2Runtime}|null}).__fiStadium2Land;return L&&L.S2RT;},s2Hub=()=>{const r=S2G();return r&&r.hub;},s2In=()=>{const h=s2Hub();return !!h&&h.view()==='inside';};// West Stadium: sit in the stands (Nov 12 2026)
import {createPaintEasel} from '@/lib/graphics/paintEasel';// Summit Isle painting easel (Oct 14 2026)
// The sea (Oct 15 2026, docs/swimming-research.md P0): wading, swimming, splash-downs, the water HUD, the parked ball.
import {strokeSurge,fovKick,easeFov} from '@/lib/town/water/swimMotion';// Natural swimming (Oct 27 2026, docs/SWIM_NATURAL_OCT27.md)
import {createWaterProbe,canSplashDown,swimStep,swimEdgePush,WATER_LEVEL,BALL_STAYS_ON_SAND,SWIM_ROOT_DEPTH,SWIM_SPEED as SEA_SWIM_SPEED} from '@/lib/town/water/waterDepth';
import {createSwimClear,SWIM_DIVE_CLEAR} from '@/lib/graphics/swimClear';
import {createClearWindow,clearBedDepthAt,CLEAR_BED} from '@/lib/town/water/clearWindow';
import {UW_SURFACE} from '@/lib/town/fishing/underwater';
import {uwDepthAt} from '@/lib/town/fishing/underwater';
import {beanSkinOf,BEAN_WATER} from '@/lib/graphics/beanSkin';
import {backNameTexture} from '@/lib/graphics/backNameTexture';
import {cmdKey,holdKey} from '@/lib/town/heldKeys';import {onLand,distanceToLand,distanceToShelfLand} from '@/lib/town/landmass';import {createTrainBonk,createBonkLines,DIZZY_S,BUBBLE_S,type BonkKind} from '@/lib/town/trainBonk';import {ROOF_WALK,roofY,roofStep,roofSettle,roofHitsPortal} from '@/lib/town/trainRoof';import {trainSurfPose,surfPose} from '@/lib/graphics/trainSeatPose';
import {createWaterState,pondDiveRoom,UNDER_TINT_MS,BELLY_SHAKE,BELLY_SHAKE_TIME,SPLASH_SCALE,type SplashSource} from '@/lib/town/water/waterState';
import {fuelStore} from '@/lib/town/fuelStore';
import {waterStore,waterActions,swimLessonDue,waterButtonsFor,waterKeyAction,DROP_IN_LABEL,DROP_IN_TITLE,SPLASH_CUES,SURFACE_CUES,SWIM_RIDE_NOTE,RIDING_NOTE,DIVE_SHALLOW_NOTE,REEF_NOTE,SWIM_EDGE_TITLE,SWIM_EDGE_NOTE,type WaterActionId} from '@/lib/town/water/waterHud';
import {countWade,swimCountFrame,countSplashDown,countSwimFast,countDive,countSwimTime,countWaterIdleCap,countSharksCircle,countSharksEscape,countRideStart,countRideLap,countRideOff,countOpenSeaWhaleRide,countRaySpot,countDiveStart,countDiveEnterEdge,countDiveExitEdge,countDivePick,countDiveRestore,countDiveGoal,countDiveWhale,countDiveEmote,countDiveSparkle,countDiveSurface,countDiveFind,countDiveBreathOut,countDiveCrest,countDiveFly,countDiveWreckVisit,countDiveWreckFind,countDiveBallFind} from '@/lib/analytics/waterEvents';
import {createOpenSeaLife} from '@/lib/graphics/openSeaLife';
import {createSharkCircle,SHARK_LINE,SHARK_BUBBLE_S,type SharkEvents} from '@/lib/town/water/sharks';
import {createAnimalRides,RIDE_PROMPT,RIDE_PROMPT_LABEL,RIDE_DISMOUNT_SPLASH,RIDE_DISMOUNT_CARRY,RIDE_WAKE,RIDE_CAM_LIFT,RIDE_SEAT_LIFT,RIDE_RISE,RIDE_WAKE_AT,DART_WAKE,type RideEvents} from '@/lib/town/water/animalRides';
import SwimLessonToast from './SwimLessonToast';
import RayLessonToast from './RayLessonToast';import ReefHintToast from './ReefHintToast';import HomeScreenTip from './HomeScreenTip';import {createReefHints,reefStore} from '@/lib/town/water/reefDiscovery';
import DiveHud from './DiveHud';
import {createDiveRuntime,diveStore,diveLift} from '@/lib/town/water/diveRuntime';import {createReefParty,reefPromptAria,reefPromptText,reefRoom,type ReefParty} from '@/lib/multiplayer/reefParty';import {divePixelCap,diveRestFrame} from '@/lib/town/water/diveCurrent';import {DIVE_SPOTS,DIVE_PROMPT} from '@/lib/town/water/diveSpots';import {DIVE_LOW_NOTE,DIVE_OUT_NOTE} from '@/lib/town/water/diveSession';import {createDiveBuoys} from '@/lib/graphics/diveBuoys';import {createDiveWreckTops} from '@/lib/graphics/diveWreckTop';import {createDivePreview} from '@/lib/graphics/divePreview';// Water P2: diving spots
import PaintEasel from './PaintEasel';
import {createBallCannon} from '@/lib/graphics/ballCannon';import BallCannonHud from './BallCannonHud';import {gardenAnimals} from '@/lib/town/animals/garden';import {createStationStampPrompt} from '@/lib/graphics/stationStampPrompt';import {createCafePrompt} from '@/lib/graphics/cafePrompt';import {createCafeButterflies} from '@/lib/graphics/cafeButterflies';import {ANIMALS} from '@/lib/town/animals/gate';import {CAFE,CAFE_OWNER,CAFE_BUTTERFLIES,CAFE_NET_OPEN,cafeSwimBlocked,cafeDeckSwimWall,chalkFixtures} from '@/lib/town/seasideCafe';import {loadIslandNews} from '@/lib/town/newsClient';import {createTrainPassengers,seatTaken} from '@/lib/town/trainPassengers';import {createTrainPassengerTalk} from '@/lib/town/trainPassengerTalk';import {trainTalkView} from '@/lib/town/trainRide';/* train-talk */import {createKenjiFigure,KENJI_SCALE} from '@/lib/graphics/trainKenji';import {U_MAX} from '@/lib/town/trainWalk';const KENJI_TALK_U=U_MAX-KENJI_SEAT.talkU;import {createTrainHover} from '@/lib/graphics/trainHover';import {KENJI,KENJI_SEAT} from '@/lib/town/trainConductor';import {OPEN_STAMP_BOOK} from '@/lib/town/islandStamps';import StampBookHost from './StampBookHost';
import {createGashaponPrompt} from '@/lib/graphics/gashaponPrompt';import GashaponHud from './GashaponHud';import {gashaponPanel,gashaponOpener} from '@/lib/gashapon/gashaponBrowser';// gashapon capsule machines (Nov 8 2026)// Summit Isle Ball Cannon (Oct 14 2026)
import {BASKET_LIMIT,basketCount} from '@/lib/town/market/market';import {createBeachFinds} from '@/lib/graphics/beachFinds';import BeachcombHud from './BeachcombHud';import {islandJobWallet as beachWallet,islandMarket as beachMarket} from '@/lib/town/jobs/islandWallet';// Beachcombing (Oct 14 2026, docs/beachcombing.md)
import {createSummitForage} from '@/lib/graphics/fruitTrees';import ForagePrompt from './ForagePrompt';import {islandMarket} from '@/lib/town/jobs/islandWallet';// Summit Isle fruit trees (Oct 13 2026)

const BallHuntLesson=dynamic(()=>retryImport(()=>import('./BallHuntLesson')),{ssr:false});
import CardOfferHost from './CardOfferHost';
// Lane 2 endgame (Sep 30 2026): graduations, certificates, the live Ferry/Museum/Coaches Board (docs/endgame-2026-09-30.md).
import GraduationHost from './GraduationHost';
import FieldPathCard from './FieldPathCard';
import {lessonCloseTarget} from '@/lib/paths/lessonReturn';
import {ENDGAME_OPEN,GRADUATIONS_CHANGED,readGraduations,type EndgameOpen} from '@/lib/endgame/graduationStore';
import {ferryUnlocked} from '@/lib/endgame/graduationModel';
import LearningHost from './LearningHost';
import CostumeMilestoneToast from './CostumeMilestoneToast';
import RideUnlockToast from './RideUnlockToast';
import FuelToast from './FuelToast';
import {fuelTravel,fuelAllowsRide,fuelCanSprint} from '@/lib/town/fuelStore';
import JobActionButton from './JobActionButton';
import {earnForBall,earnForDiveBall} from '@/lib/town/cardRewardTriggers';
import {enterActivity,islandFrame,setPlayModeSource,startCountProbe} from '@/lib/analytics/tracker';
import {hasPendingParty} from '@/lib/multiplayer/invite';
import {createSummitTravelTracker} from '@/lib/analytics/summitEvents';
import {placeAt} from '@/lib/analytics/islandPlaces';
import {fieldWhere} from '@/lib/perf/frameStats';
// Play with friends + emote analytics (Oct 22 2026, docs/analytics-multiplayer-plan.md Phase A): the party code never imports
// analytics, so PartyHost's onTrack names and the Hide / Mute choices become mp: counts here; emotes are counted in the emoteBus handler.
import {countParty,partyFrame,partyLive,watchPartyEnd} from '@/lib/analytics/partyEvents';
// Public island (Agent C, Nov 11 2026; docs/multiplayer/CLIENT-HANDOFF.md "UI agent (C): exact wiring"): inert unless publicWorldEnabled().
import {countPublicArm,countPublicConnect,countPublicSeen,countPublicSwitch,countPublicHide,countPublicReport,countPublicFallback,countPublicMatchJoin,countPublicHint,publicFrame,holdoutFrame} from '@/lib/analytics/publicEvents';import {createPublicWorld,othersNear,publicCount,type PublicWorld} from '@/lib/multiplayer/publicWorld';import {presence as publicPresence} from '@/lib/multiplayer/presenceMode';import {publicWorldEnabled} from '@/lib/multiplayer/publicFlag';import PlayerCard from '@/components/party/PlayerCard';import {tapPlayer} from '@/components/party/usePlayerTap';/* tap on a player (public island phase 1): used only behind publicWorldEnabled() */import {publicTick,strangerJoin} from '@/components/party/publicNear';
// Public island phase 3 (Nov 12 2026, lib/multiplayer/islandLife.ts): Match o'clock, the island goal, activity glows. Inert outside a public world.
import {attachIslandLife,lifeFrame,noteTeamGoal,glowFields,islandLife} from '@/lib/multiplayer/islandLife';
import {attachMapDots} from '@/lib/multiplayer/mapDots';import {attachReefCounts} from '@/lib/multiplayer/reefCounts';import {createActivityGlows} from '@/lib/graphics/activityGlow';import IslandLifeToast from '@/components/party/IslandLifeToast';import SeatBumpToast,{showSeatNote} from '@/components/SeatBumpToast';
import {liveMatch,watchLiveMatchEnd} from '@/lib/analytics/liveMatchEvents';// live matches: visits, joins, minutes (Nov 5 2026)
import {watchPartyAway} from '@/lib/analytics/partyRetentionEvents';// Phase C: off unless NEXT_PUBLIC_ANALYTICS_PARTY_RETENTION=1
import {countEmote,countEmoteCam,countEmoteSeen,countEmoteVariant,emoteCtx} from '@/lib/analytics/emoteEvents';import {onEmoteVariant} from '@/lib/town/emoteVariantHook';import {MOVE_ROLE,isMoveEmote,moveEmoteStop,moveEndAfter,moveScriptFor,moveVariantIndex,moveWeight,moveWheelOn,pickMoveVariant,type MoveScript} from '@/lib/town/moveEmotes';import {applyMoveEmote} from '@/lib/graphics/moveEmotePose';import {createMoveNudge} from '@/lib/town/emoteCamera';import {moveNudgeGoal} from '@/lib/town/emoteCameraMath';
let hiddenN=0,mutedN=0;
const onHiddenFriends=(s:ReadonlySet<number>)=>{if(s.size>hiddenN)countParty('hide');hiddenN=s.size;setHiddenFriends(s);};
const onMutedFriends=(s:ReadonlySet<number>)=>{if(s.size>mutedN)countParty('mute');mutedN=s.size;setMutedFriends(s);};
import {installHudFocusRule} from '@/lib/town/hudFocus';
import {installBackCloses,registerBackCloser} from '@/lib/town/backCloses';
import {newIsland} from '@/lib/newIsland';import {typingTarget} from '@/lib/town/typingTarget';import KeepUpCounter from './KeepUpCounter';import {readBallRecord,recordStreak} from '@/lib/konbini/konbiniBallRecord';import {keepUpStep,keepUpLinger} from '@/lib/town/keepUps';// counted keep-ups + the shared best (lib/town/keepUps.ts)
/** Party door hints on the island: each Konbini, the Museum and the Kit Shop ("2 in the Kit Shop"; docs/multiplayer-rooms-design.md Phases 1, 2 and 4). */
/** Shared reefs (lib/multiplayer/reefParty.ts): "2 exploring" over each dive flag (the buoy's flag tops out ~2.8 m over the water). */
const REEF_HINT_Y=3.9,REEF_DOOR_HINTS=DIVE_SPOTS.map(s=>({room:reefRoom(s.area),x:s.surface.x,y:WATER_LEVEL+REEF_HINT_Y,z:s.surface.z}));
const ROOM_DOOR_HINTS=[...KONBINI_DOOR_HINTS,MUSEUM_DOOR_HINT,SHOP_DOOR_HINT,ARCADE_DOOR_HINT,...REEF_DOOR_HINTS] as const;
/** The position guide (PlayerCard, PlayerArt, photo manifests, film registry and player) loads on the first live-player tap, not with the island. */
const PositionGuide=stableMemo(dynamic(()=>retryImport(()=>import('./PositionGuide')),{ssr:false}));
// Heat (overnight audit F4): Town re-renders on its HUD tick; these dialog hosts (closed almost all the time) re-render only when a
// data prop changes. Their inline callbacks reach them through stable wrappers (lib/ui/stableMemo.ts).
const IslandSettings=stableMemo(IslandSettingsHost),Museum=stableMemo(MuseumHost),FerryPreview=stableMemo(FerryPreviewHost);
// Lazy-load pass (Oct 7 2026, docs/performance-guide.md): these dialogs are not in the boot bundle. Each mounts the first time it
// is wanted and then stays mounted (its own close animation and focus restore still run); its chunk is warmed beforehand by the
// idle warm-up or by the HUD focus that offers it (components/islandParts.ts), so a first open does not wait on the network.
const CharacterCustomizer=stableMemo(dynamic(()=>retryImport(()=>import('./CharacterCustomizer')),{ssr:false})),CoachesCentre=stableMemo(dynamic(()=>retryImport(()=>import('./CoachesCentre')),{ssr:false})),IslandOnboarding=stableMemo(dynamic(()=>retryImport(()=>import('./IslandOnboarding')),{ssr:false})),NpcConversation=stableMemo(dynamic(()=>retryImport(()=>import('./NpcConversation')),{ssr:false}));
const VendingMachine=dynamic(()=>retryImport(()=>import('./VendingMachine')),{ssr:false}),FieldLearning=dynamic(()=>retryImport(()=>import('./FieldLearning')),{ssr:false}),CoachLesson=dynamic(()=>retryImport(()=>import('./CoachLesson')),{ssr:false});
// The two outdoor drink machines (lib/town/drinkMachines.ts): same in-world machine, drink stock and the Konbini consumable flow.
const DrinkMachine=dynamic(()=>retryImport(()=>import('./DrinkMachine')),{ssr:false});
/* QA Nov 13 2026: was z:-8, where the 20 m roof terrace to the south hides the player from the camera (only the pin showed on the first landing). */
const INITIAL_SPAWN={x:103,z:-20};
const INITIAL_FLIGHT_HEIGHT=28+lateAlways(103,-20);/* over the town's own ground, raised or not (?shore=1) */
type Input = {charging?:boolean;shotPower?:number;x:number;z:number;sprint:boolean;kick:boolean;juggle:boolean};
export default function Island({returningFromArcade=false,openArcadePacks=false}:{returningFromArcade?:boolean;openArcadePacks?:boolean}={}) {
  /* lastspot (owner Dec 7 2026, lib/town/lastSpot.ts): a returning player whose packs for the saved spot are all cached (decided on the title) starts back there, walking, facing as saved; null = the square. Read once (locks the decision) */
  const lastSpotRef=useRef<{x:number;z:number;yaw:number}|null|undefined>(undefined);if(lastSpotRef.current===undefined)lastSpotRef.current=!returningFromArcade?takeLastSpotStart():null;/* x1: Town only renders in the browser (Game is import()ed by gameLoader): the window test was dead */const lastSpot=lastSpotRef.current;
  const initialSpawn=returningFromArcade?ARCADE_DOOR:lastSpot?{x:lastSpot.x,z:lastSpot.z}:INITIAL_SPAWN;
  /* walk-start (owner Dec 7 2026, lib/town/walkStart.ts): a device's first-ever session starts on the ground at the square spawn, walking (jetpack free as always); `&walkstart=0` = the old jetpack arrival */
  const walkStartRef=useRef<boolean|null>(null);if(walkStartRef.current===null)walkStartRef.current=typeof window!=='undefined'&&shouldWalkStart({search:window.location.search,returning:returningFromArcade,firstEver:()=>isFirstEverSession(k=>localStorage.getItem(k),()=>hasProgress(new Proxy({},{get:(_,k)=>typeof k==='string'?localStorage.getItem(k):null})))});const walkStart=walkStartRef.current||!!lastSpot;
  const [videoPlaying,setVideoPlaying]=useState(false);
  const [talkingNpc,setTalkingNpc]=useState<NpcDefinition|null>(null),[conversationOpen,setConversationOpen]=useState(false),[talkWait,setTalkWait]=useState(false);
  const [nearbyNpc,setNearbyNpc]=useState<NpcDefinition|null>(null),nearbyNpcRef=useRef<NpcDefinition|null>(null);
  const openConversation=(npc:NpcDefinition)=>{recordExploreActivity('character',npc.id);setTalkingNpc(npc);setTalkWait(true);/* night-E: the pill shows pressed + '…' until the sheet's chunk is in (slow link) */prefetchPart(loadConversation).then(()=>{setTalkWait(false);setConversationOpen(true);});};
  const quizProgress=useQuizProgress();
  const onboardingNpcStep=useRef(false),onboardingNpcTarget=useRef<OnboardingNpcTarget|null>(null);
  const [onboardingOpen,setOnboardingOpen]=useState(false),onboardingRef=useRef(false);onboardingRef.current=onboardingOpen;const welcomeBusy=useRef<()=>string>(()=>'');/* welcome2 (lag_welcomeprep=3): mid-air / in a lesson or match; set at frame 0 */
  const [arcadeOpen,setArcadeOpen]=useState(false);const arcadeInpage=useRef(roomInpageOn('arcade')).current;// rooms R5: switch on = the RoomLayer swaps the Arcade room in-page (a game query still navigates)
  // Nov 14 2026 (smart welcome, lib/welcome/act.ts): a Welcome back suggestion tap goes through the same Enter doors (the departure
  // save and the fade); the arcade may open one cabinet (and today's challenge) by query.
  const arcadeQueryRef=useRef('');
  useEffect(()=>{const go=(event:Event)=>{const d=(event as CustomEvent<WelcomeGo>).detail;if(!d)return;
   if(d.to==='arcade'){arcadeQueryRef.current=typeof d.query==='string'&&/^\?game=[a-z]{1,12}(&today=1)?$/.test(d.query)?d.query:'';setArcadeOpen(true);}else if(d.to==='shop')setShopOpen(true);};
   window.addEventListener(WELCOME_GO,go);return()=>window.removeEventListener(WELCOME_GO,go);},[]);
  // Konbini (Sep 29 2026): like the Arcade, a document boundary that unloads the island; the departure is that store's door.
  const [konbiniDoor,setKonbiniDoor]=useState<KonbiniDoor|null>(null);
  const konbiniInpage=useRef(roomInpageOn('konbini')).current,roomBridge=useRef<RoomBridge|null>(null),roomNear=useRef<((x:number,z:number,air?:boolean)=>void)|null>(null);// rooms R2 (lib/rooms): switch on = the RoomLayer swaps the Konbini in-page
  // The Enter tap's click (onClickCapture → ui('click')) is still sounding when this runs: disposing the island sound here closed
  // its context mid-click, so the Konbini/Arcade Enter was silent (user, Oct 1 2026). Stop the loops now; dispose as the page changes.
  const leaveIslandSound=()=>{const s=soundRef.current;s?.truck(0,false);s?.move('walk',0,false);return ()=>s?.dispose();};
  useEffect(()=>{if(!konbiniDoor)return;if(konbiniInpage)return;/* rooms R2: the RoomLayer swaps in-page (fallback = this navigation) */saveKonbiniDeparture(konbiniDoor,rideRef.current);musicRef.current?.setSceneActive(false);stopIslandNarration();const disposeSound=leaveIslandSound();const timer=setTimeout(()=>{disposeSound();window.location.assign(withComicQuery(konbiniUrl(konbiniDoor)));},matchMedia('(prefers-reduced-motion:reduce)').matches?120:380);return()=>clearTimeout(timer);},[konbiniDoor]);
  const saveArcadeDeparture=useRef<()=>void>(()=>{});
  const backToIslandRef=useRef<()=>void>(()=>{window.location.replace(resumeUrl());});
  // A document boundary aborts island loading and releases its complete runtime.
  /* LANDSCAPE (owner, Dec 21 2026): the island plays either way up; the Arcade (room + games) keeps portrait-only for now (lib/orientationMode.ts) */
  useEffect(()=>requestIslandOrientation(),[]);useEffect(()=>{if(arcadeOpen)return pinPortraitOnly();},[arcadeOpen]);
  useEffect(()=>{if(!arcadeOpen)return;saveArcadeDeparture.current();if(arcadeInpage&&!arcadeQueryRef.current)return;/* rooms R5: in-page (the saved spot is where a game trip comes back to); fallback = this navigation */musicRef.current?.setSceneActive(false);stopIslandNarration();const disposeSound=leaveIslandSound();const timer=setTimeout(()=>{disposeSound();window.location.assign(withComicQuery('/arcade'+arcadeQueryRef.current));},matchMedia('(prefers-reduced-motion:reduce)').matches?120:380);return()=>clearTimeout(timer);},[arcadeOpen]);
  // The Store became eight vending machines (docs/vending-machines.md); storeOpen = a vending machine's dialog is open.
  const [storeOpen,setStoreOpen]=useState(false),[vendingId,setVendingId]=useState<VendingMachineId>('plaza'),vendingRef=useRef<VendingMachines|null>(null);
  const [formatPathRequest,setFormatPathRequest]=useState<FormatPathLaunch|null>(null);
  // Shared lesson-launch path (QA11): a lesson can start from inside Make it yours (book check, Spot it) or the
  // coin drawer, so close every overlay that would sit over the pitch or keep the island loop asleep (settingsRef).
  const closeForLesson=()=>{setSettingsOpen(false);setStoreOpen(false);setConversationOpen(false);setCustomizerOpen(false);setBalancesOpen(false);setMap(false);};
  useEffect(()=>watchLiveMatchEnd(),[]);// a match open when the tab closes is booked ('hide') before the final beat (Nov 5 2026)
  useEffect(()=>watchPartyEnd(),[]);// the host's party bands ride the final beat when the tab closes mid-party
  useEffect(()=>watchPartyAway(partyLive),[]);// mp:min_away (background minutes in a live party); a no-op while the Phase C switch is off
  useEffect(()=>{const launch=(event:Event)=>{const detail=(event as CustomEvent).detail;if(!validPathLaunch(detail))return;countPathLaunch(detail.format);primeLessonVoice();setFormatPathRequest(detail);setLearningRequest(null);closeForLesson();setFieldCatalog(detail.format);};window.addEventListener(FORMAT_PATH_LAUNCH,launch);return()=>window.removeEventListener(FORMAT_PATH_LAUNCH,launch);},[]);
  const [learningRequest,setLearningRequest]=useState<{id:LearningId;nonce:number}|null>(null);
  useEffect(()=>{const launch=(event:Event)=>{const detail=(event as CustomEvent<{id:LearningId;nonce:number}>).detail,j=journeyById(detail?.id);if(!j)return;primeLessonVoice();setFormatPathRequest(null);setLearningRequest(detail);closeForLesson();setFieldCatalog(j.format);};window.addEventListener(LEARNING_LAUNCH,launch);return()=>window.removeEventListener(LEARNING_LAUNCH,launch);},[]);
  const [storeItemRequest,setStoreItemRequest]=useState<{id:string;nonce:number}|null>(null),[pathsRequest,setPathsRequest]=useState<{nonce:number}|null>(null);
  const [coachesOpen,setCoachesOpen]=useState(false);
  const [ferryOpen,setFerryOpen]=useState(false),[graduationOpen,setGraduationOpen]=useState(false);
  // QA11 H-1 (heat): the warm-up drawer and the For grown-ups sheet cover the island, so it sleeps behind them.
  const [learningOpen,setLearningOpen]=useState(false),[grownUpsOpen,setGrownUpsOpen]=useState(false);
  const [museumOpen,setMuseumOpen]=useState(false);const museumInpage=useRef(roomInpageOn('museum')).current;// rooms R4: switch on = the RoomLayer swaps the museum in-page
  // The History Museum (Oct 3 2026) is a walk-in building like the Konbini: every way in (building tap, door prompt, ENDGAME_OPEN
  // 'museum') sets museumOpen; save the departure at its door, quiet the island and change page (components/Museum.tsx = the doors).
  useEffect(()=>{if(!museumOpen)return;if(museumInpage)return;/* rooms R4: the RoomLayer swaps in-page (fallback = this navigation) */saveMuseumDeparture(rideRef.current);musicRef.current?.setSceneActive(false);stopIslandNarration();const disposeSound=leaveIslandSound();const timer=setTimeout(()=>{disposeSound();window.location.assign(withComicQuery(MUSEUM_URL));},matchMedia('(prefers-reduced-motion:reduce)').matches?120:380);return()=>clearTimeout(timer);},[museumOpen]);
  // The Kit Shop (Oct 12 2026, lib/shop/shopDoors.ts): the museum's walk-in recipe. Every way in (building tap, door prompt, the
  // map) sets shopOpen; save the departure at its door, quiet the island and change page (/shop, components/shop/ShopRoom.tsx).
  const [shopOpen,setShopOpen]=useState(false);
  const shopInpage=useRef(roomInpageOn('shop')).current;// rooms R4: switch on = the page's one RoomLayer swaps the Kit Shop in-page (plugin, components/rooms/shopPlugin.tsx)
  const roomPlugins=useRef([...museumInpage?[museumPlugin]:[],...shopInpage?[shopPlugin]:[],...arcadeInpage?[arcadePlugin]:[]]).current;// rooms-all: one host, one door map
  const [s2Room,setS2Room]=useState<string|null>(null);useEffect(()=>{if(!shopInpage)return;const g=globalThis as {__fiS2Rooms?:unknown};g.__fiS2Rooms={plugins:roomPlugins,request:setS2Room};return()=>{delete g.__fiS2Rooms;};},[]);// eslint-disable-line react-hooks/exhaustive-deps -- stadium-shoprooms: the stadium shops' walk-in rooms (plugin made by the bowl's lazy chunk, lib/rooms/stadium2/shopPlugin.ts) ride on the same RoomLayer; nothing else here
  useEffect(()=>{if(!shopOpen)return;if(shopInpage)return;/* rooms R4: the RoomLayer swaps in-page (fallback = this navigation) */saveShopDeparture(rideRef.current);musicRef.current?.setSceneActive(false);stopIslandNarration();const disposeSound=leaveIslandSound();const timer=setTimeout(()=>{disposeSound();window.location.assign(withComicQuery(SHOP_URL));},matchMedia('(prefers-reduced-motion:reduce)').matches?120:380);return()=>clearTimeout(timer);},[shopOpen]);
  const [ballLessons,setBallLessons]=useState<string[]>([]),[coinNear,setCoinNear]=useState(''),[seaNote,setSeaNote]=useState('');
  // Card rewards: the "choose a card" offer is open (the island sleeps behind it like any other dialog).
  const [cardOfferOpen,setCardOfferOpen]=useState(false);
  useEffect(()=>{const show=()=>{setStoreOpen(false);setSettingsOpen(true);window.dispatchEvent(new Event('fi2-open-coin-panel'));};const hide=()=>setSettingsOpen(false);window.addEventListener('fi2-coin-quest-open',show);window.addEventListener('fi2-coin-hint',hide);return()=>{window.removeEventListener('fi2-coin-quest-open',show);window.removeEventListener('fi2-coin-hint',hide);};},[]);
  const [positionSelection,setPositionSelection]=useState<PositionSelection|null>(null);
  const positionSelectionRef=useRef(positionSelection);positionSelectionRef.current=positionSelection;
  // Mounted from the first selection on and kept mounted, so the guide's own close/focus-restore effect still runs.
  // It also mounts (closed) once its idle prefetch lands, so the first tap only fills an already-mounted dialog.
  const [guideWarm,setGuideWarm]=useState(false),guideMounted=useRef(false);if(positionSelection||guideWarm)guideMounted.current=true;
  // Lazy dialogs (components/islandParts.ts) mount the first time they are wanted and then stay mounted, like the guide.
  const lazyMounted=useRef<Record<string,true>>({});const mountWhen=(part:string,wanted:boolean)=>wanted?(lazyMounted.current[part]=true):lazyMounted.current[part]===true;
  /** Opens a vending machine: the given one, or the nearest. The camera zooms straight onto its face (vendingMachines.ts), then the machine face itself is the UI (VendingMachine.tsx). */
  const openVending=(id?:VendingMachineId,itemId?:string)=>{const p=positionStore.getSnapshot(),m=(id&&vendingMachine(id))||nearestVendingMachine(p.x,p.z),request=vendingItemFor(itemId);
    setStoreItemRequest(request?{id:request,nonce:Date.now()}:null);setSettingsOpen(false);setCustomizerOpen(false);setConversationOpen(false);setMap(false);setVendingId(m.id);
    const v=vendingRef.current;if(v){v.focus(m.id,()=>setStoreOpen(true));wakeLoopRef.current();}else setStoreOpen(true);};// in-world machine: always zoom onto its face (from afar the camera flies over)
  /** Old Store entry points (Settings, quests, ?store= links) redirect to the nearest vending machine. */
  const openStore=(itemId?:string)=>openVending(undefined,itemId);
  const openVendingRef=useRef(openVending);openVendingRef.current=openVending;
  const [vendingLeaving,setVendingLeaving]=useState(false);
  // The camera eases back out from a machine, then the calm flag clears (release's onDone). Safety net (Oct 21 2026, the Bug squad pill
  // went missing): onDone needs the camera to finish its ease, so a cap clears the flag anyway; a stuck flag hid the whole HUD stack.
  const leaveTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const leaveVending=()=>{setVendingLeaving(true);clearTimeout(leaveTimer.current);const done=()=>{clearTimeout(leaveTimer.current);setVendingLeaving(false);};leaveTimer.current=setTimeout(done,1600);const v=vendingRef.current;if(v)v.release(done);else done();};// camera easing back out: card offers wait so the island doesn't pause mid-move
  const getVendingMachines=useRef(()=>vendingRef.current).current;// stable: the in-world machine face follows the zoom camera
  const [customizerOpen,setCustomizerOpen]=useState(false),customizerRef=useRef(false);customizerRef.current=customizerOpen;
  const [customization,setCustomization]=useState<CharacterCustomization>({...DEFAULT_CUSTOMIZATION}),customizationRef=useRef(customization);customizationRef.current=customization;
  // Kit Shop gear on the island (Oct 26 2026, lib/shop/islandGear.ts): the worn jersey/boots/ball, read on load and on change; the frame loop applies it when the ref changes.
  const gearRef=useRef<IslandGear>(NO_GEAR);
  useEffect(()=>{const read=()=>{const next=readIslandGear();if(next.key!==gearRef.current.key)gearRef.current=next;/* relay v1.7: friends see it too (lib/multiplayer/kit.ts; the connection sends only on a change, never to an old relay) */if(multiplayerEnabled())partyConnection().setKit(kitFromGear(gearRef.current));};read();const onStorage=(e:StorageEvent)=>{if(isGearStorageKey(e.key))read();};window.addEventListener('storage',onStorage);window.addEventListener(SHOP_GEAR_EVENT,read);return()=>{window.removeEventListener('storage',onStorage);window.removeEventListener(SHOP_GEAR_EVENT,read);};},[]);
  useEffect(()=>{const progress=getQuizProgress(),value=enforceVendingOwnership(enforceRideUnlocks(loadCustomization(progress.completed,progress.total)));setCustomization(value);
   /* welcome-freeze: a first-ever session prepares the welcome's 3D preview while the island downloads (lib/town/welcomeWarm.ts) */if(!returningFromArcade&&shouldShowIslandOnboarding())startWelcomeWarm(value);},[]);
  const changeCustomization=(value:CharacterCustomization)=>{if(isVendingPreview()){customizationRef.current=value;setCustomization(value);return;}const progress=getQuizProgress(),safe=enforceVendingOwnership(enforceRideUnlocks(sanitizeCustomization(value,progress.completed,progress.total)));customizationRef.current=safe;setCustomization(safe);saveCustomization(safe);};
  // Wakes the island's render loop after it slept behind a paused menu (see wakeLoop); runs after every Town render.
  // Replays the character's arrival burst when the loading screen leaves (on first load it would otherwise finish unseen underneath).
  const arrivalRestartRef=useRef<()=>void>(()=>{});
  const wakeLoopRef=useRef<()=>void>(()=>{});useEffect(()=>{wakeLoopRef.current();});
  const [fishingOpen,setFishingOpen]=useState(false),[fishingDialog,setFishingDialog]=useState(false);// fishingOpen: live fishing or its dialogs (card offers wait); fishingDialog: Fishbook / market stand open (the island rests)
  const [balancesOpen,setBalancesOpen]=useState(false);
  // HUD stack (docs/ui/HUD_STACK.md): the one column under the coins bar, and the arbiter's focus (Town's ~150 ms HUD tick sets it
  // only when it changes). Spot it and job cards report in through refs so the arbiter can see them without extra renders.
  const [hudFocus,setHudFocus]=useState<HudFocus|null>(null),[hudStackEl,setHudStackEl]=useState<HTMLDivElement|null>(null);
  const spotWaiting=useRef(false),jobCardOpen=useRef(false);
  // The job owns the stack (HUD_STACK.md): while a shift runs or a job card is open, the guide (welcome-back) card waits. React state
  // flips only when a job starts/ends or a card opens/closes (set on change; same-value sets bail out).
  const [jobRunning,setJobRunning]=useState(false),[jobCardShown,setJobCardShown]=useState(false);
  const onSpotChange=useRef((waiting:boolean)=>{spotWaiting.current=waiting;wakeLoopRef.current?.();}).current;
  const onJobCardChange=useRef((open:boolean)=>{jobCardOpen.current=open;setJobCardShown(open);wakeLoopRef.current?.();}).current;
  // Door / post prompts never rise into the stack: its bottom edge is --hud-floor (globals.css). One ResizeObserver on the column
  // (it fires only when a piece appears, goes or rewraps), replacing the old per-toast observer and the :has() offset chains.
  useEffect(()=>installBackCloses(),[]);/* the phone's back button closes the open sheet instead of leaving the island (lib/town/backCloses.ts) */
  useEffect(()=>installHudFocusRule(),[]);/* pointer presses never leave focus on a HUD button, so Space stays the kick (lib/town/hudFocus.ts) */
  useEffect(()=>{const el=hudStackEl,app=el?.closest<HTMLElement>('.town-app');if(!el||!app||typeof ResizeObserver==='undefined')return;
   const publish=()=>{if(el.hidden)return;const top=app.getBoundingClientRect().top,r=el.getBoundingClientRect();app.style.setProperty('--hud-floor',`${Math.round((r.height>0?r.bottom+10:r.top)-top)}px`);};
   const ro=new ResizeObserver(publish);ro.observe(el);return()=>{ro.disconnect();app.style.removeProperty('--hud-floor');};},[hudStackEl]);
  // Heat (overnight audit F1): the full-screen, opaque Choose plays sheet (FieldLearning → PlaysPicker) sleeps the island like a menu.
  const [playsPickerOpen,setPlaysPickerOpen]=useState(false);
  const [settingsOpen,setSettingsOpen]=useState(false),settingsRef=useRef(false);settingsRef.current=playsPickerOpen||graduationOpen||learningOpen||grownUpsOpen||!!konbiniDoor||balancesOpen||settingsOpen||customizerOpen||conversationOpen||storeOpen||onboardingOpen||arcadeOpen||coachesOpen||museumOpen||shopOpen||ferryOpen||!!positionSelection||ballLessons.length>0||cardOfferOpen||fishingDialog;
  // Party presence (docs/multiplayer-design.md 4.4.1): what friends see over this player's force field. React-state parts here; the island loop adds lesson / quiz / map / reef / vending zoom.
  // game-smalls (Dec 4 2026, GAME-SMALLS-DEC4.md): a card offer waits after ANY room closes until the island has drawn a few frames
  // (lib/town/roomExitSettle.ts), so the dimmed picture behind it is the island, not the last room frame.
  const islandFramesRef=useRef<()=>number>(()=>0),islandFrames=useRef(()=>islandFramesRef.current()).current;
  const roomSettling=useRoomExitSettle(arcadeOpen||museumOpen||shopOpen||!!konbiniDoor,islandFrames);
  const partyFlags=useRef(townFlags()).current;Object.assign(partyFlags,{arcade:arcadeOpen,museum:museumOpen,shop:shopOpen,konbini:!!konbiniDoor,settings:settingsOpen||grownUpsOpen||balancesOpen,learning:learningOpen||graduationOpen||coachesOpen||playsPickerOpen||onboardingOpen||!!positionSelection||ballLessons.length>0,fishing:fishingOpen,chat:conversationOpen,wardrobe:customizerOpen,vending:storeOpen,other:ferryOpen||cardOfferOpen||fishingDialog});
  const [voiceEnabled,setVoiceEnabled]=useState(true),[coachVoice,setCoachVoice]=useState('kokoro_af_bella'),[controlsFlipped,setControlsFlipped]=useState(false);
  useEffect(()=>{try{setVoiceEnabled(localStorage.getItem('fi2-voice-enabled')!=='false');const coach=localStorage.getItem('fi2-coach-voice');if(COACH_VOICES.some(([id])=>id===coach))setCoachVoice(coach!);setControlsFlipped(localStorage.getItem('fi2-controls-flipped')==='true');}catch{}},[]);
  const savePreference=(key:string,value:string)=>{try{localStorage.setItem(key,value);}catch{}};
  const [timeOfDay,setTimeOfDay]=useState<TimeOfDay>('sunset'),timeRef=useRef<TimeOfDay>('sunset');
  const changeTime=(mode:TimeOfDay)=>{comicTimeChosen();timeRef.current=mode;setTimeOfDay(mode);try{readTimeOfDay();/* marks the device migrated first, so a chosen 'day' stays midday */localStorage.setItem('fi2-time-of-day',mode);}catch{}};
  // Nov 14 2026 (fishing reach): "Go fishing" from the map or the Welcome back note travels to the nearest spot.
  useEffect(()=>{const on=(e:Event)=>{goFishSpots.current=(e as CustomEvent<GoFishingDetail|undefined>).detail?.spots??null;fieldSession.current=null;setFieldCatalog(null);if(lessonRef.current)lessonCommand.current='exit';travel.current=null;goFish.current=true;setMap(false);};window.addEventListener(GO_FISHING_EVENT,on);return()=>window.removeEventListener(GO_FISHING_EVENT,on);},[]);// eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{const on=(e:Event)=>{const m=(e as CustomEvent<unknown>).detail;if(m==='day'||m==='sunset'||m==='night')changeTime(m);};window.addEventListener(SET_TIME_EVENT,on);return()=>window.removeEventListener(SET_TIME_EVENT,on);},[]);// eslint-disable-line react-hooks/exhaustive-deps -- the Fishbook's night fish toggle (lib/town/fishing/timeOfDay.ts)
  const musicRef=useRef<ReturnType<typeof createIslandMusic>|null>(null);
  const [musicEnabled,setMusicEnabled]=useState(true);
  const [musicVolume,setMusicVolume]=useState(.04),[soundVolume,setSoundVolume]=useState(.5);
  const toggleMusic=()=>{const enabled=!musicEnabled;setMusicEnabled(enabled);musicRef.current?.setEnabled(enabled);try{localStorage.setItem('fi2-music-enabled',String(enabled));}catch{}};
  const unlockAudio=()=>{soundRef.current?.unlock();musicRef.current?.unlock();};
  const soundRef=useRef<ReturnType<typeof createIslandSound>|null>(null);
  const [soundMuted,setSoundMuted]=useState(false);
  const toggleSound=()=>{const muted=!soundMuted;setSoundMuted(muted);soundRef.current?.setMuted(muted);try{localStorage.setItem('fi2-sound-muted',String(muted));}catch{}};
  const soundButton=(target:EventTarget|null)=>target instanceof Element?target.closest('button:not(:disabled), a[href], [role=button]:not([aria-disabled=true])'):null;
  const [mapFootprints,setMapFootprints]=useState<{roads:MapFootprint[];buildings:MapFootprint[]}>({roads:[],buildings:[]});
  const [juggling,setJuggling]=useState(false);
  // Counted keep-ups (Oct 22 2026, lib/town/keepUps.ts): the pill (the Konbini's KeepUpCounter) and the best shared with the Konbini.
  const [keepUps,setKeepUps]=useState<{n:number;live:boolean;newBest?:boolean;key:number}|null>(null),[keepBest,setKeepBest]=useState(0),keepUpHeld=useRef(false),/** A keep-up run is on (juggle / sky kick / trap, streak running): no NPC talk prompt, tag or talk tap (owner, Oct 24). */keepUpBusy=useRef(false),/** performance.now() of the last keep-up button press: Kick / ride presses right after it are a rolling thumb (audit Oct 24 P0 #3). */keepUpPressAt=useRef(-1e9);
  useEffect(()=>{setKeepBest(readBallRecord().best);},[]);
  useEffect(()=>{if(!keepUps||keepUps.live)return;const t=setTimeout(()=>setKeepUps(null),keepUpLinger(!!keepUps.newBest));return()=>clearTimeout(t);},[keepUps]);
  const [parachuting,setParachuting]=useState(false),parachutingRef=useRef(false);
  const [skyJuggling,setSkyJuggling]=useState(false),skyJugglingRef=useRef(false);
  const [rideMode,setRideMode]=useState<TravelMode>(returningFromArcade||walkStart?'walk':'jetpack'),rideRef=useRef<TravelMode>(returningFromArcade||walkStart?'walk':'jetpack');
  const pendingRide=useRef<TravelMode|null>(null),cancelLanding=useRef(false);
  const nearbyTruck=useRef<number|null>(null),requestedTruck=useRef<number|null>(null),truckExitRequested=useRef(false),truckBoostRequested=useRef(false),truckHonkRequested=useRef(false);
  const [truckRiding,setTruckRiding]=useState(false);
  const landOnTruck=()=>{if(nearbyTruck.current!==null){requestedTruck.current=nearbyTruck.current;pendingRide.current='walk';cancelLanding.current=false;}};
  // Island jobs are on foot (Sep 30 2026, docs/island-jobs.md §10): the job's own buttons replace Kick / Juggle / Ride.
  const [jobButtons,setJobButtons]=useState<JobButton[]|null>(null),jobButtonsRef=useRef<JobButton[]|null>(null),jobActiveRef=useRef(false);
  const pondNetActions=useRef<()=>void>(()=>{});const cafeNetActions=useRef<()=>void>(()=>{});/* Café by the Sea garden: Net it over a monarch (pondBugs.ts netCafeButterfly) */// Stadium Park pond: the Net it prompt over a dragonfly (lib/town/pondBugs.ts)
  const stadiumSitActions=useRef<()=>void>(()=>{});const cafeSeatActions=useRef<()=>void>(()=>{});// West Stadium: the Sit / Stand up prompt (installed by the island runtime)
  const ladderActions=useRef<()=>void>(()=>{});// the lighthouse ladder's Climb / Climb down prompt (installed by the island runtime)
  const rideActions=useRef<()=>void>(()=>{});// water P1b: the Hang on! prompt's tap (installed by the island runtime)
  const diveActions=useRef<()=>void>(()=>{});// water P2: the Dive / find prompt's tap (installed by the island runtime)
  const jobNoteRef=useRef<(text:string)=>void>(()=>{}),jobPressRef=useRef<(b:JobButton,phase:'tap'|'down'|'up')=>void>(()=>{});
  const pressJob=(b:JobButton,phase:'tap'|'down'|'up')=>jobPressRef.current(b,phase);
  // On the zipline (Oct 14 2026): its three ride actions take the cluster's slots (Tuck · Spin · Wave), the walk/ride/jetpack/parachute
  // and travel actions are gone until the feet are on the roof deck (lib/town/zipline.ts ZIP_BUTTONS, written only on changes).
  const zipRiding=useSyncExternalStore(zipStore.subscribe,()=>zipStore.get().riding,()=>false);
  // Island Line (train Phase 3): riding, the cluster is Get off (only at a stop) and the horn (lib/town/trainRide.ts trainButtons).
  const trainRiding=useSyncExternalStore(trainRideStore.subscribe,()=>trainRideStore.get().riding,()=>false),trainCanGetOff=useSyncExternalStore(trainRideStore.subscribe,()=>trainRideStore.get().canGetOff,()=>false),trainMoved=useSyncExternalStore(trainRideStore.subscribe,()=>trainRideStore.get().moved,()=>false);
  const trainStanding=useSyncExternalStore(trainRideStore.subscribe,()=>trainRideStore.get().standing,()=>false),trainNearSeat=useSyncExternalStore(trainRideStore.subscribe,()=>trainRideStore.get().nearSeat,()=>false),trainNearDoor=useSyncExternalStore(trainRideStore.subscribe,()=>trainRideStore.get().nearDoor,()=>false);const trainExitTo=useSyncExternalStore(trainRideStore.subscribe,()=>trainRideStore.get().exitTo,()=>'');
  const trainCluster=useMemo(()=>trainRiding?trainButtons(trainCanGetOff,trainMoved,trainStanding,trainNearSeat,trainNearDoor,trainExitTo):null,[trainRiding,trainCanGetOff,trainMoved,trainStanding,trainNearSeat,trainNearDoor,trainExitTo]);
  // In the sea (Oct 15 2026, lib/town/water/waterHud.ts): Swim fast · Float · Back to shore take the slots (wading: Back to shore
  // only); flying over splashable water the travel button reads "Drop in". Written only on changes, at the HUD tick.
  const waterView=useSyncExternalStore(waterStore.subscribe,waterStore.get,waterStore.server),waterCluster=waterButtonsFor(waterView);
  const actionCluster:readonly JobButton[]|null=zipRiding?ZIP_BUTTONS:trainCluster??waterCluster??jobButtons;
  const pressCluster=(b:JobButton,phase:'tap'|'down'|'up')=>{if(zipRiding)zipActions.press(b.id as ZipActionId,phase);else if(trainRiding)trainRideActions.press(b.id as TrainActionId,phase);else if(waterCluster)waterActions.press(b.id as WaterActionId,phase);else pressJob(b,phase);};
  const selectRide=(mode:TravelMode)=>{if(!Object.hasOwn(TRAVEL_MODES,mode))return;/* Nov 30 2026: an unknown id (a debug hook's 'skateboard') crashed the HUD label read into the island error screen */if(waterStore.get().inWater)return;if(mode!=='walk'&&caveHere()){fuelStore.say('Walk in here','It is slippery. Your ride waits outside.');return;}if(!tunnelMode(mode)&&inTunnelRef.current){fuelStore.say(TUNNEL_MODE_NOTE[0],TUNNEL_MODE_NOTE[1]);return;}if(!tunnelMode(mode)&&s2NoFlyRef.current){fuelStore.say('No flying inside the stadium','Walk out through a gate, or up to the rim, to fly.');return;}/* stadium-shape3 (owner Dec 11, switch on only) *//* Nov 27 2026 (owner): only walking and riding in the tunnel (lib/town/tunnelWalk.ts) *//* rides stop at the waterline (decision 11): walk out first */const jobId=getJobRuntime()?.run?.def.id??null;if(!rideAllowed(mode,jobActiveRef.current,jobId)){jobNoteRef.current(jobId==='bug-scout'?BUG_FLY_NOTE:RIDE_WAIT_NOTE);return;}if(!fuelAllowsRide(mode))return;if(mode==='jetpack'){pendingRide.current=null;cancelLanding.current=true;}if(rideRef.current==='jetpack'&&mode!=='jetpack'){pendingRide.current=mode;return;}rideRef.current=mode;setRideMode(mode);};
  const cycleRide=()=>{const order:TravelMode[]=['walk','scooter','bike','moped','jetpack'].filter(m=>!(inTunnelRef.current||s2NoFlyRef.current)||tunnelMode(m)) as TravelMode[];selectRide(order[(order.indexOf(rideRef.current)+1)%order.length]);};/* Nov 27 2026: in the tunnel the cycle skips the jetpack (moped -> walk; it used to stop on the refusal and stay on the moped) */
  const [fieldCatalog,setFieldCatalog]=useState<Format|null>(null),learningFormat=useRef<Format|null>(null);learningFormat.current=fieldCatalog;
  const gamesRef=useRef<ReturnType<typeof createFieldRuntime>|null>(null);
  const liveJoinRef=useRef<ReturnType<typeof createLiveJoin>|null>(null);
  /** Rooftop Knockout's Leave button (QA Nov 14 2026): read and cleared by the frame loop, which walks you off the roof. */
  const knockoutLeaveRef=useRef(false);const inTunnelRef=useRef(false);const s2NoFlyRef=useRef(false);/* stadium-shape3: on foot inside the new stadium (lag_stadium2; stadium2/flight.ts s2NoFly): no flying *//* Nov 27 2026: in the Summit tunnel (or its cutting's chase blend): no flying */
  const learningAngle=useRef<LearningAngle>('default');
  const resetQuizView=useRef<()=>void>(()=>{});
  const fieldSession=useRef<FieldSession|null>(null),fieldTravel=useRef<Format|null>(null),fieldMenu=useRef(false);
  fieldMenu.current=fieldCatalog!==null;
  const goField=(id:Format)=>{if(lessonRef.current)lessonCommand.current='exit';travel.current=null;fieldSession.current=null;setFieldCatalog(null);setMap(false);{const e=venueEntrance(venueById(id));const fc=wrapTravel(id,e,()=>{fieldTravel.current=id;});/* arrive (DARK): see go() */if(!areaHoldPoint(e.x,e.z,'field-'+id,fc))fc();}/* area-load: hold until the field's area is in (<= 6 s) */};
  const [lesson,setLesson]=useState<LessonPhase|null>(null),[laneOpen,setLaneOpen]=useState(false),[coachFeedback,setCoachFeedback]=useState('');
  const lessonRef=useRef<LessonPhase|null>(null),lessonCommand=useRef<LessonPhase|'exit'|null>(null);
  const requestLesson=(phase:LessonPhase|'exit')=>{selectRide('walk');lessonCommand.current=phase;setMap(false);setCoachFeedback('');if(phase==='intro'||phase==='practice'){setPassAttempts(newAttempts(passFormat));setAimStatus('none');}};
  // Draw-the-pass lesson flow (lib/town/learningPass.ts): brief → hint → 3 attempts, wording scaled by format.
  const [passFormat,setPassFormat]=useState<LessonFormat>('7v7'),[passAttempts,setPassAttempts]=useState<AttemptState>(()=>newAttempts('7v7')),[aimStatus,setAimStatus]=useState<'none'|'clear'|'threat'|'nobody'>('none');
  const passAttemptsRef=useRef(passAttempts);passAttemptsRef.current=passAttempts;
  const lessonAim=useRef<{straight:()=>void;play:()=>void;cancel:()=>void;replay:()=>void}|null>(null);
  useEffect(()=>{let stored:Storage|null=null;try{stored=localStorage;}catch{}const f=lessonFormat(stored);setPassFormat(f);setPassAttempts(a=>a.used?a:newAttempts(f));},[]);
  const choosePassFormat=(f:LessonFormat)=>{setPassFormat(f);setPassAttempts(a=>({...a,format:f}));try{localStorage.setItem(LESSON_FORMAT_KEY,f);}catch{}};
  const heldRidePointers=useRef(new Map<number,{action:number;button:HTMLButtonElement}>());
  /** Fly up swaps the water cluster for the land ride button under the same finger: the touch's compatibility click lands on the
   *  new button (a different element, so its own touchActionUntil guard is empty) and would cycle the jetpack straight back to
   *  walking. Clicks on the travel button are ignored until this time (verification pass, Oct 15 2026). */
  const rideSwapClickGuard=useRef(0);
  const host=useRef<HTMLDivElement>(null),input=useRef<Input>({x:0,z:0,sprint:false,kick:false,juggle:false});
  const shotHold=useRef<{id:number|'keyboard';start:number;button?:HTMLButtonElement}|null>(null);
  const cancelShotHold=()=>{const hold=shotHold.current;shotHold.current=null;input.current.charging=false;if(hold?.button){hold.button.dataset.touchActionUntil=String(performance.now()+700);hold.button.removeAttribute('data-charging');if(typeof hold.id==='number'&&hold.button.hasPointerCapture(hold.id))hold.button.releasePointerCapture(hold.id);}};
  const beginShotHold=(id:number|'keyboard',button?:HTMLButtonElement)=>{if(shotHold.current)return;shotHold.current={id,start:performance.now(),button};input.current.charging=true;input.current.shotPower=0;if(button){button.dataset.touchActionUntil=String(performance.now()+700);button.setAttribute('data-charging','true');}};
  const finishShotHold=()=>{const hold=shotHold.current;if(!hold)return;const power=Math.max(0,Math.min(1,(performance.now()-hold.start-180)/1800));if(hold.button)hold.button.dataset.touchActionUntil=String(performance.now()+700);cancelShotHold();if(rideRef.current==='walk'&&!lessonRef.current&&!settingsRef.current&&!mapRef.current&&!fieldMenu.current){input.current.shotPower=power;input.current.kick=true;tapHaptic();soundRef.current?.ui('click');}};
  useEffect(()=>{
    const canvasHost=host.current;if(!canvasHost)return;
    const pinch=(event:WheelEvent)=>{if(event.ctrlKey)event.preventDefault();};
    const gesture=(event:Event)=>event.preventDefault();
    canvasHost.addEventListener('wheel',pinch,{passive:false});
    canvasHost.addEventListener('gesturestart',gesture,{passive:false});
    canvasHost.addEventListener('gesturechange',gesture,{passive:false});
    return()=>{canvasHost.removeEventListener('wheel',pinch);canvasHost.removeEventListener('gesturestart',gesture);canvasHost.removeEventListener('gesturechange',gesture);};
  },[]);
  const travel=useRef<District|'surf'|'square'|'coaches'|'store'|'cay'|'museum'|'shop'|'summit'|'stadium'|`station-${string}`|null>(null),mapRef=useRef(false),goFish=useRef(false),goFishSpots=useRef<readonly string[]|null>(null);// goFish (Nov 14 2026): travel to the nearest fishing spot next frame (lib/town/fishing/fishingReach.ts)
  const [district,setDistrict]=useState<District>('coast'),[sceneReady,setSceneReady]=useState(false),[failed,setFailed]=useState(false),[glLost,setGlLost]=useState(false);
  const [minimumLoadElapsed,setMinimumLoadElapsed]=useState(returningFromArcade);
  const loadingComplete=sceneReady&&minimumLoadElapsed;
  useEffect(()=>{if(loadingComplete){beacon('game:interactive');markInteractive();startAlivePlus();calmQ().open();noteInteractive();conductor.control();}},[loadingComplete]);// load beacon (lib/loadBeacon.ts)
  // mem_calm (lib/calmQueue.ts): optional systems started after mount are admitted one at a time after a quiet window from
  // game:interactive (phones / tablets); `&mem_calm=0` = their own timers. calmBefore: the geometry-freeing pass before each job.
  const calmRef=useRef<CalmQueue|null>(null),calmBefore=useRef<((name:string)=>void)|null>(null);
  const calmQ=()=>calmRef.current??=createCalmQueue({calm:memPhoneOn('calm'),beacon,timing:calmSplitMode()!==null/* lag_calmsplit: cj:<job> lines */,...(settleFlags().late?{quietMs:LATE_MS}:{}),gap:fn=>{if(!conductor.on)return whenIdle(fn,GAP_MS);let off=false;void conductor.turn('calm',{rank:6}).then(ms=>{if(!off&&ms>=0)fn();});return()=>{off=true;};}/* calm-start: its jobs start in a turn of the one conductor */,before:name=>calmBefore.current?.(name)});
  useEffect(()=>()=>{calmRef.current?.dispose();calmRef.current=null;},[]);
  const [ready,setReady]=useState(false);
  useEffect(()=>{if(!ready||!shopInpage||!shoreOn())return;let off:(()=>void)|undefined,dead=false;void import('@/lib/rooms/legendHome/homeDoor').then(m=>{if(!dead)off=m.mountHomeDoor();},()=>{});return()=>{dead=true;off?.();};},[ready]);// eslint-disable-line react-hooks/exhaustive-deps
  // Found-ball lessons survive a reload (Oct 26 2026, owner): the card on screen is saved (ball id + step, lib/town/coinQuest.ts
  // pendingLesson) and reopened at that step once the island is ready; Got it clears it.
  const ballResumed=useRef(false),ballResume=useRef<{id:string;step:number}|null>(null),ballFront=ballLessons[0];
  useEffect(()=>{if(!ready)return;
   if(!ballResumed.current){ballResumed.current=true;const p=readCoinProgress().pendingLesson;if(p&&!ballFront){ballResume.current=p;setBallLessons([p.id]);return;}}
   if(ballResume.current&&ballResume.current.id!==ballFront)ballResume.current=null;
   setPendingBallLesson(ballFront?{id:ballFront,step:ballResume.current?.id===ballFront?ballResume.current.step:0}:null);
  },[ready,ballFront]);
  const ballStep=useCallback((step:number)=>{if(ballFront)setPendingBallLesson({id:ballFront,step});},[ballFront]);
  // Tan hand-off from the title screen (preload pass, Oct 9 2026): the plain tan sheet starts its 0.5 s cross-fade at once (IslandLoading
  // CSS), so the arrival starts with it and the HUD arrives as it ends, instead of the art loader's 1.5 s / 2.05 s choreography.
  useEffect(()=>{if(!loadingComplete)return;const at=(window.matchMedia('(prefers-reduced-motion: reduce)').matches?60:returningFromArcade?1050:tanHandoff()?(flOn('pace')?PACE_HUD_MS:600):2050),hud=()=>setReady(true);
   /* calm-start: the HUD is forty components, one task of 60 to 90 ms on a phone: React makes them a few ms at a time between the pictures, from a little before their time, and at once when they are not there a little after it */
   const soon=conductor.on?window.setTimeout(()=>startTransition(hud),Math.max(0,at-HUD_AHEAD_MS)):0,timer=window.setTimeout(hud,conductor.on?at+HUD_LATE_MS:at);return()=>{window.clearTimeout(soon);window.clearTimeout(timer);};},[loadingComplete,returningFromArcade]);// fl_pace: the HUD mounts as the loading sheet's 0.48 s exit (IslandLoading.module.css .exiting) ends, not 0.12 s after
  // The loading screen starts sliding away 1.55 s after loadingComplete (IslandLoading .exiting delay): start the arrival as it departs.
  useEffect(()=>{if(!loadingComplete||returningFromArcade)return;const timer=window.setTimeout(()=>arrivalRestartRef.current(),window.matchMedia('(prefers-reduced-motion: reduce)').matches?80:tanHandoff()?0:1500);return()=>window.clearTimeout(timer);},[loadingComplete,returningFromArcade]);
  // This tab is in the game now: a reload or a later visit to `/` in this tab skips the title screen (lib/rootView.ts).
  useEffect(()=>{rememberInGame();const k=takeResumeKind();if(k)countStability(k);const d=takeDeath();if(d)countStability(d==='step'?'die_step':'die_load');countDeviceFamilyOnce(firstThisSession);sendPendingCrash(d);/* a flight record left behind: the last page died on screen (lib/crashRecord.ts) */},[]);
  // The title screen's water-loader hand-off (<html data-island-handoff="tan">, components/landing/waterLaunch.ts): the loader is a plain tan
  // sheet with no artwork to show, so the 3 s minimum (there for the loader art) is skipped; the island appears once it is ready.
  useEffect(()=>{if(returningFromArcade)return;const timer=window.setTimeout(()=>setMinimumLoadElapsed(true),tanHandoff()?0:3000);return()=>window.clearTimeout(timer);},[returningFromArcade]);
  const welcomeCalm=useRef<()=>string>(()=>''),welcomePrompt=useRef<()=>boolean>(()=>false);welcomePrompt.current=()=>!!nearbyNpcRef.current&&hudFocus==='talk';/* the Talk prompt shows: a soft wait (<= 3 s) */welcomeCalm.current=()=>welcomeBusy.current()||(Object.entries({conversationOpen,arcadeOpen,storeOpen,shopOpen,museumOpen,learningOpen,coachesOpen,ferryOpen,fishingOpen,customizerOpen,settingsOpen,konbiniDoor:!!konbiniDoor}).find(e=>e[1])?.[0]??'');/* welcome2: read at each poll (this render's states) */
  useEffect(()=>{if(!(ready&&!failed&&!returningFromArcade&&shouldShowIslandOnboarding()))return;if(welcomePaced())return whenWelcomeReady3(()=>setOnboardingOpen(true),()=>welcomeCalm.current(),undefined,()=>welcomePrompt.current());/* welcome2 (DARK =3): opens on wl:ready (cap 12 s after frame 0), at a calm moment */if(welcomeLight())return whenWelcomeOpen4(()=>setOnboardingOpen(true),()=>welcomeCalm.current());/* welcome3 (DARK =4): the first calm island frame after frame 0, cap 5 s */if(!lagOn('welcomewarm')){setOnboardingOpen(true);return;}return whenWelcomeWarm(()=>setOnboardingOpen(true));},[ready,failed]);// lag_welcomewarm (DARK): opens once the preview's warm settled (cap 3 s)
  // Admin "On now" (Nov 13 2026): how the island is being played, read once per analytics beat (no render, no timer). A live code party,
  // or a party code waiting in the URL, is 'p' (With friends); the CHOSEN shared public island is 'w' (With other players) from the
  // first beat, before its socket connects or while the tutorial holds it back (owner: "Mode unknown" on a phone that just arrived);
  // a lock, Just me, or a closed / unreachable world is 's' (Just me). Registering sends one early beat (tracker.ts EARLY_BEAT_MS).
  useEffect(()=>setPlayModeSource(()=>{if(partyLive())return 'p';if(!multiplayerEnabled())return 's';const pr=publicPresence.get();
   return pr.party||hasPendingParty()?'p':publicWorldEnabled()&&(pr.mode==='public'||pr.reason==='tutorial')?'w':'s';}),[]);
  // Public island driver: lazy connect after island ready + tour done + a first real input (+3 s idle); counters from presence events.
  const publicWorld=useRef<PublicWorld|null>(null);
  useEffect(()=>{if(!multiplayerEnabled()||!publicWorldEnabled())return;
    const offEvents=publicPresence.onEvent(e=>{switch(e.type){case 'arm':countPublicArm(e.arm,e.back);break;case 'connect':countPublicConnect();break;case 'seen':countPublicSeen();break;case 'switch':countPublicSwitch(e.to);break;case 'hide':countPublicHide();break;case 'report':countPublicReport(e.reason);break;case 'fallback':countPublicFallback(e.why);break;case 'match_join':countPublicMatchJoin();break;}});// subscribed before the driver exists: it raises 'arm' as it starts
    const pub=createPublicWorld({conn:partyConnection(),look:partyLook});publicWorld.current=pub;const offLife=attachIslandLife(partyConnection(),()=>partyStore.get().you??-1);const offMap=attachMapDots(partyConnection());const offReef=attachReefCounts(partyConnection());// reef counts (Cap.Reef): players in each reef for the dive flags, live public world only// map dots (Cap.Map): the other players' rough cells, live public world only
    const input=()=>pub.noteInput();window.addEventListener('pointerdown',input,{capture:true,passive:true});window.addEventListener('keydown',input,{capture:true,passive:true});// discrete inputs only (canvas, joystick, HUD taps, keys), never per frame
    return()=>{window.removeEventListener('pointerdown',input,true);window.removeEventListener('keydown',input,true);offEvents();offLife();pub.dispose();offMap();offReef();publicWorld.current=null;};},[]);
  // mem_calm: the public world joins (islandReady true) when the queue admits it, not in the quiet window; later changes apply at once.
  const pubAdmitted=useRef(false);
  useEffect(()=>{const on=ready&&!failed,apply=()=>{publicWorld.current?.islandReady(on);publicWorld.current?.tutorialDone(on&&!onboardingOpen&&!shouldShowIslandOnboarding());};
   if(!on||pubAdmitted.current||!publicWorld.current||!calmQ().calm){apply();return;}return calmQ().admit('public-world',0,()=>{pubAdmitted.current=true;apply();});},[ready,failed,onboardingOpen]);
  // Coaches Board share links (#play=…, Oct 9 2026): open the Coaches Centre on the board once the island is ready.
  useEffect(()=>{if(ready&&!failed&&/^#play=/.test(window.location.hash))setCoachesOpen(true);},[ready,failed]);
  useEffect(()=>{if(!ready||failed)return;const url=new URL(window.location.href);const store=url.searchParams.get('store');if(store===null)return;if(store==='books'&&isVendingPreview())openVending('plaza','display:plaza:book');else openStore(store==='packs'||openArcadePacks?'packs:legend':undefined);url.searchParams.delete('store');window.history.replaceState(null,'',url.pathname+url.search);},[ready,failed]);
  // rc-on (Dec 2 2026): the in-page Arcade's Coins panel "Store" (components/ArcadeRoom.tsx) leaves the room through the in-page swap and
  // asks for the packs store here, instead of navigating to /play?from=arcade&store=packs (a whole island reload).
  useEffect(()=>{const on=(e:Event)=>{if(!ready||failed)return;const s=(e as CustomEvent<string>).detail;openStore(s==='packs'?'packs:legend':undefined);};window.addEventListener('fi:island-store',on);return()=>window.removeEventListener('fi:island-store',on);},[ready,failed]);// eslint-disable-line react-hooks/exhaustive-deps
  // Reading-page deep links (Nov 15 2026, lib/play/deepLink.ts): `?go=lesson:<id>` / `?go=fish:<spot>` once the island is ready, through
  // the Welcome back card's own actions. Unknown or malformed values are ignored; the param leaves the address bar either way.
  useEffect(()=>{if(!ready||failed)return;const url=new URL(window.location.href);if(!url.searchParams.has(GO_PARAM))return;const go=parseGo(url.searchParams.get(GO_PARAM));url.searchParams.delete(GO_PARAM);window.history.replaceState(null,'',url.pathname+url.search+url.hash);if(go)actWelcome(go,new Set(),new Set());},[ready,failed]);
  useEffect(()=>{if(testCoinsRequested())void grantTestingCoins();},[]);// dev builds on localhost only (lib/town/vendingPreview.ts, G-16)
  const [minimapCollapsed,setMinimapCollapsed]=useState(false);
  const [map,setMap]=useState(false),[goals,setGoals]=useState(0),[scored,setScored]=useState(false);
  // Admin analytics (lib/analytics/tracker.ts): which open panel the island's time goes to. A module variable, no render.
  const panelActivity=settingsOpen||map||customizerOpen||balancesOpen||onboardingOpen||ferryOpen||playsPickerOpen?'menu':storeOpen?'vending':coachesOpen?'coaches':conversationOpen?'talk':videoPlaying?'films':ballLessons.length>0?'lesson':fishingOpen?'fishing':jobRunning?'job':null;
  useEffect(()=>panelActivity?enterActivity(panelActivity):undefined,[panelActivity]);
  // Lane 2 endgame: certificates, the Coaches Board and the Ferry open other places (Paths on a format, the Ferry, the Museum).
  useEffect(()=>{const open=(event:Event)=>{const d=(event as CustomEvent<EndgameOpen>).detail;if(!d||d.target==='certificate')return;
   setFerryOpen(false);setMuseumOpen(false);setCoachesOpen(false);
   if(d.target==='paths'){if(d.format)try{localStorage.setItem('fi2-path-format-v1',d.format);}catch{}setPathsRequest({nonce:Date.now()});setSettingsOpen(true);}
   else{setSettingsOpen(false);if(d.target==='ferry')setFerryOpen(true);else if(d.target==='museum')setMuseumOpen(true);else setCoachesOpen(true);}};
   window.addEventListener(ENDGAME_OPEN,open);return()=>window.removeEventListener(ENDGAME_OPEN,open);},[]);
  const [positionStore]=useState(()=>createPositionStore(initialSpawn));
  const zoneAt=(x:number,z:number)=>(nearestVenue(x,z)?1:0)|(Math.abs(x-ISLAND_SQUARE.x)<40&&Math.abs(z-ISLAND_SQUARE.z)<35?2:0);
  const [locationZone,setLocationZone]=useState(()=>zoneAt(initialSpawn.x,initialSpawn.z)),zoneRef=useRef(locationZone),hudRenders=useRef(0);hudRenders.current++;
  const joystickPointer=useRef<number|null>(null),stickRaw=useRef(0)/* the touch stick's raw deflection 0..1 (live matches: push to sprint) */,spinGesture=useRef(createSpinGesture()),spinRequested=useRef(false);
  const joystick=useRef<HTMLDivElement>(null);
  const joystickBounds=useJoystickBounds(joystick,ready&&!failed);
  // The control mounts only after loading; the scene effect runs before its ref exists.
  useEffect(()=>{
    const element=joystick.current;if(!ready||failed||!element)return;
    const prevent=(event:Event)=>{if(event.cancelable)event.preventDefault();};
    const gestures=['touchstart','touchmove','touchend','dblclick','selectstart','contextmenu','gesturestart','gesturechange','gestureend'];
    for(const name of gestures)element.addEventListener(name,prevent,{passive:false,capture:true});
    return()=>{for(const name of gestures)element.removeEventListener(name,prevent,true);};
  },[ready,failed]);
  // Heat pass 3: thumb moves paint on the island's next rendered frame (one compositor frame per island frame, not one per touch
  // event at 60–120 Hz); the input itself still updates at once. Resets, or an island that is not drawing, paint immediately.
  const stickPaint=useRef<{x:number;y:number}|null>(null),islandFrameAt=useRef(0);
  const floatO=useRef<{x:number;y:number}|null>(null),stickTravelPx=useRef(36),updateStickRef=useRef<(e:{clientX:number;clientY:number;pointerType:string})=>void>(()=>{}),floatFade=useRef(0);
  const setStick=({x,y}:{x:number;y:number})=>{if(x===0&&y===0||performance.now()-islandFrameAt.current>100){stickPaint.current=null;paintJoystick(joystick.current,x,y,stickTravelPx.current);}else stickPaint.current={x,y};};
  /** Floating stick on phones (owner, Oct 23 2026; lib/town/floatingStick.ts): a press on the world (the canvas) or on the resting ring
   *  inside the left zone anchors the ring at the thumb. Presses that start on any button, bar, map, card or dialog never reach here
   *  (their element is the target, not the canvas), so UI taps are never stolen. Pointer work happens on press/move only, no loop. */
  useEffect(()=>{
    const el=joystick.current;if(!ready||failed||!el)return;
    const mq=window.matchMedia(PHONE_STICK_QUERY),sync=()=>{el.dataset.floating=String(mq.matches);};sync();mq.addEventListener('change',sync);
    const px=(v:string)=>parseFloat(v)||0,visible=(n:Element)=>{const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(n).visibility!=='hidden';};
    /* MOBILE-FIX-1 E (audit 12): a second finger on the world within 150 ms of the first (the stick, still in its dead zone, or a
       finger on the view) = a PINCH: the stick lets go and nothing anchors until every finger is up (camViews reads data-pinch: no view turn either) */
    const fingers=new Set<number>();let lastT=-1e9;
    const lift=(e:PointerEvent)=>{fingers.delete(e.pointerId);if(!fingers.size&&el.dataset.pinch)delete el.dataset.pinch;};
    const down=(e:PointerEvent)=>{
      if(e.pointerType==='mouse'||!(e.target instanceof HTMLCanvasElement||el.contains(e.target as Node)))return void down2(e);/* fingers on the world only (a button press beside the stick is not a pinch) */const t0=lastT;lastT=performance.now();fingers.add(e.pointerId);if(el.dataset.pinch)return;
      if(fingers.size===2&&lastT-t0<150&&e.target instanceof HTMLCanvasElement&&(joystickPointer.current===null||stickRaw.current===0)){el.dataset.pinch='true';if(joystickPointer.current!==null)releaseStick();return;}
      down2(e);};
    const down2=(e:PointerEvent)=>{
      if(el.dataset.floating!=='true'||joystickPointer.current!==null||e.pointerType==='mouse'&&e.button!==0||settingsRef.current||mapRef.current)return;
      const t=e.target as Element|null;if(!t||!(t===el||el.contains(t)||t instanceof HTMLCanvasElement&&t.closest('.town-scene')))return;
      if(el.offsetParent===null||getComputedStyle(el).visibility==='hidden')return;// fishing, lessons and job cameras hide the stick
      const ins=el.parentElement?.querySelector('.stick-insets'),cs=ins?getComputedStyle(ins):null,insets={top:px(cs?.paddingTop??''),right:px(cs?.paddingRight??''),bottom:px(cs?.paddingBottom??''),left:px(cs?.paddingLeft??'')};
      let hud=0,buttons=innerWidth;for(const n of document.querySelectorAll(STICK_HUD_SELECTOR)){const b=n.getBoundingClientRect().bottom;if(b<=HUD_ROW_MAX&&b>hud&&visible(n))hud=b;}
      for(const n of document.querySelectorAll(STICK_RIGHT_SELECTOR))if(visible(n))buttons=Math.min(buttons,n.getBoundingClientRect().left);
      const zone=stickZone(innerWidth,innerHeight,insets,hud,buttons);if(trainRideStore.get().standing)zone.right=Math.min(zone.right,innerWidth*.5);/* AAA 2 (owner shot 51): first person on a train: the left half walks, the right half looks */if(!inRect(e.clientX,e.clientY,zone))return;
      clearTimeout(floatFade.current);delete el.dataset.fading;el.style.transition='none';delete el.dataset.gliding;el.style.translate='';/* a glide home may still be running: snap first so the rect below is the true rest spot */
      const home=el.getBoundingClientRect(),r=home.width/2,a=clampAnchor(e.clientX,e.clientY,{left:insets.left,top:zone.top,right:zone.right,bottom:innerHeight-insets.bottom},r);/* MOBILE-FIX-1 A: the ring is DRAWN where it fits; the input's neutral point is the touch itself (floatO) */
      el.style.translate=`${a.x-home.left-r}px ${a.y-home.top-r}px`;el.dataset.anchored='true';el.dataset.active='true';
      joystickBounds.current=new DOMRect(a.x-r,a.y-r,r*2,r*2);floatO.current={x:e.clientX,y:e.clientY};el.dataset.ox=String(e.clientX);el.dataset.oy=String(e.clientY);joystickPointer.current=e.pointerId;if(e.cancelable)e.preventDefault();updateStickRef.current(e);
    };
    const move=(e:PointerEvent)=>{if(e.pointerId===joystickPointer.current&&el.dataset.anchored)updateStickRef.current(e);};
    /* LANDSCAPE (Dec 21 2026): turning the phone mid-press: the anchored ring, its cached rect and the zone belong to the old layout. The stick
       lets go (the thumb re-presses; iOS cancels the touch itself), a pinch flag never outlives the turn. One media-query listener, no polling. */
    const turnMq=window.matchMedia('(orientation:portrait)'),turned=()=>{fingers.clear();delete el.dataset.pinch;joystickBounds.current=null;if(joystickPointer.current!==null)releaseStick();};turnMq.addEventListener('change',turned);
    document.addEventListener('pointerdown',down,{passive:false});window.addEventListener('pointermove',move,{passive:true});window.addEventListener('pointerup',lift,true);window.addEventListener('pointercancel',lift,true);
    return()=>{turnMq.removeEventListener('change',turned);mq.removeEventListener('change',sync);document.removeEventListener('pointerdown',down);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',lift,true);window.removeEventListener('pointercancel',lift,true);clearTimeout(floatFade.current);};
  },[ready,failed]);
  /* MOBILE-FIX-1 B: one press rule for the click-only HUD controls + prompt pills (any finger: lib/town/hudPress.ts); C: the game guard
     (lib/arcade/gameGuard.ts: no pinch / double-tap zoom, no long-press callout or selection) on the island only, never the reading pages */
  useEffect(()=>{const a=installHudPress(),b=installGameGuard();return()=>{a();b();};},[]);
  /** Release: fade the anchored ring out where the thumb left it, then rest it, faint, at the bottom-left spot. */
  const floatRelease=()=>{const el=joystick.current;if(!el?.dataset.anchored)return;delete el.dataset.anchored;delete el.dataset.ox;delete el.dataset.oy;delete el.dataset.active;clearTimeout(floatFade.current);/* Owner (Oct 24 2026): glide the ring back to its rest spot instead of fading and snapping */const calm=window.matchMedia('(prefers-reduced-motion: reduce)').matches;el.style.transition=calm?'none':'translate .32s cubic-bezier(.22,.8,.24,1),opacity .16s ease-out';if(!calm)el.dataset.gliding='true';el.style.translate='';floatFade.current=window.setTimeout(()=>{el.style.transition='';delete el.dataset.gliding;},340);};
  const [mapMounted,setMapMounted]=useState(false);
  useEffect(()=>{if(map){setMapMounted(true);return;}const timer=setTimeout(()=>setMapMounted(false),window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:380);return()=>clearTimeout(timer);},[map]);
  mapRef.current=map||mapMounted;
  // Moving emotes end when a menu, dialog or room opens (lib/town/moveEmotes.ts moveEmoteStop).
  const talkingIdRef=useRef<string|null>(null);talkingIdRef.current=conversationOpen?talkingNpc?.id??null:null;/* POLISH 4: talkingNpc is never cleared (the slide-out keeps it for its leave animation), so the open flag decides: the last talk's id stuck after Done made the train talk think a chat was still open (no tag, no hover, taps ignored) */// Island Line station islanders never board mid-chat (stationLife.ts)
  const go=(to:District|'surf'|'square'|'coaches'|'store'|'cay'|'museum'|'shop'|'summit'|'stadium'|`station-${string}`)=>{if(to==='coast'||to==='oldtown'){goField(to==='coast'?'futsal':'7v7');return;}fieldSession.current=null;setFieldCatalog(null);if(lessonRef.current)lessonCommand.current='exit';setMap(false);{if(to==='stadium'||to==='station-west')S2G()?.hub?.prepAsk('map');/* stadium-S1b F8 */const commit0=()=>{travel.current=to;};/* round 2 (lag_warmtrim=3, lib/graphics/loadWarm.ts loadWarmDest): the destination's parked programs link before the arrival (<= 600 ms) */const dpAll=(to==='stadium'?STADIUM_ARRIVAL:to==='summit'?SUMMIT_LANDMARKS.gate:to==='cay'?CORAL_CAY_ARRIVAL:to==='square'?ARCADE_DOOR:to==='coaches'?COACHES_DOOR:to==='store'?SQUARE_VENDING_ARRIVAL:(DISTRICTS as Record<string,{x:number;z:number}|undefined>)[to]??null),dp=warmTrim()==='3'?dpAll:null;const commit1=dp?()=>loadWarmDest(dp.x,dp.z,commit0):commit0;/* arrive (DARK &lag_beachpre=1 / &lag_stadpre=1, lib/town/arrivePrep.ts): the destination prepared behind the pill before the cut */if(to==='stadium'&&stadPreOn())requestStadiumPre();const si=to.startsWith('station-')?TRAIN_STATIONS.findIndex(st=>'station-'+st.id===to):-1;const commit=wrapTravel(to,dpAll??(si>=0?platformSpot(si,TRAIN_STATIONS[si].s+STATION_ARRIVAL_DU,{x:0,y:0,z:0,yaw:0}):null),commit1);/* rc-area: map travel to the summit lands at its gate (~643,133), not the station's baked point st-summit: hold on the gate's own rule set */if(!(to==='summit'?areaHoldPoint(SUMMIT_LANDMARKS.gate.x,SUMMIT_LANDMARKS.gate.z,'map-summit',commit):areaHoldTravel(to,commit)))commit();}/* area-load: hold until the destination's arrival set is in (<= 6 s) */};
  /* The map is for looking: no jump from it (owner, Dec 26 2026: "make the player go there and explore by themselves"). Only the tests still jump (__fi2.mapTravel, off on the live site). */
  const mapGo=useRef<(to:string)=>void>(()=>{});mapGo.current=to=>{if(/^(station-|surf$|store$|square$|coaches$|cay$|museum$|summit$|shop$|stadium$)/.test(to))go(to as Parameters<typeof go>[0]);else goField(to as Parameters<typeof goField>[0]);};
  const moveUiOpen=useRef(false);moveUiOpen.current=!!((conversationOpen&&talkingNpc)||arcadeOpen||storeOpen||coachesOpen||ferryOpen||learningOpen||museumOpen||shopOpen||s2Room||cardOfferOpen||customizerOpen||fishingOpen||balancesOpen||settingsOpen||playsPickerOpen||konbiniDoor||onboardingOpen);
  useEffect(()=>{
    const townMount=function*():TownMount{
    const parent=host.current;if(!parent)return;
    bootMark('town:effect');
    try{if(new URLSearchParams(window.location.search).get('hud')==='0')parent.parentElement?.setAttribute('data-hud','0');}catch{}/* ?hud=0 (first-step, dev only, never linked): the DOM HUD over the canvas is hidden (globals.css) to measure its compositing cost on a phone */
    /** prebuilt-3: pre-built pages (also after a fallback; release-2: not on production hosts) get the pre-built line's gl diagnostics (rt watch, first-draw diag, play beacons); the device-built default path does not. */
    const pbLine=(prebuiltOn()||prebuiltState()==='failed')&&(!isProductionHost(window.location.hostname)||new URLSearchParams(window.location.search).get('pbdiag')==='1');/* release-2: the pre-built island is the default; its gl diagnostics stay off on production hosts (as on live) unless &pbdiag=1 */
    const disposers=createTownDisposers();// lib/town/townCleanup.ts: each resource registers its cleanup where it is made; unmount runs them newest first
    const departure=returningFromArcade?readIslandReturnPosition():null;
    const sceneSpawn=departure?{x:departure.x,z:departure.z}:{...initialSpawn};
    if(departure){rideRef.current=departure.ride;setRideMode(departure.ride);positionStore.publish(sceneSpawn);const zone=zoneAt(sceneSpawn.x,sceneSpawn.z);zoneRef.current=zone;setLocationZone(zone);}
    let renderer:T.WebGLRenderer;
    // MSAA per lib/graphics/quality phoneGraphicsFor (kept on for phones after the Sep 26 2026 visual check; the lever is PHONE_ANTIALIAS_OFF_AT_DPR2).
    // Preload pass (Oct 9 2026): the title screen may have built the static island already (lib/town/islandWarm.ts: renderer with
    // its shaders compiled, scene, world, vending machines). Take it; without one (a reload, /island-return) build as before.
    // Crash-loop guard (Nov 30 2026, lib/playSession.ts): the heavy load starts now; a page that dies before STABLE_MS is not resumed.
    const devFam=currentDeviceFamily();
    markLoading();
    {const q0=graphicsQuality();writeRecord({v:1,s:0,ph:'loading',pl:'',ac:'',rd:'',lk:comicOn()?'comic':'classic',r:q0.pixelRatio,sh:q0.shadowSize,t:effectiveTier(),q:'start',ft:0,mp:0,np:0,g:0,tx:0,pr:0,mb:0,cl:0,b:[],bd:BUILD_ID,sc:screenClass(window.matchMedia('(pointer: coarse)').matches,Math.min(screen.width,screen.height)),fm:devFam.family,os:devFam.os});}beacon('town:take-warm');
    const warm=takeWarmIsland();disposers.add(townGone);// fastload-2 fix: one island per page (a warm never starts beside Town's own)
    try{renderer=warm?.renderer??new T.WebGLRenderer({antialias:graphicsQuality().antialias,powerPreference:'default'});}catch{setFailed(true);return;}beacon('town:renderer');if(lagOn('primeorder')){poBeacon(beacon);if(poOn('log'))poLoadTap(renderer);poTownPhase(true);}/* prime-order (lib/graphics/primeOrder.ts; off: skipped) */if(pbLine)disposers.add(installRtWatch(renderer));/* rt:<size> beacons for each render target allocation (lib/graphics/loadDiag.ts; pre-built line only, prebuilt-3) */
    installNoBlock(renderer);/* lag_noblock (idempotent; the warm path installed it at creation) */driverQueue(renderer);installShaderSalt();/* ?shader_salt=<n> only */const lwH=installLoadWarm(renderer);if(lwH)disposers.add(()=>lwH.dispose());lwH?.first(firstDraws(renderer));/* first-draw: Town's own renderer (the title's has it) */const wtOn=!!lwH&&!!warmTrim();/* lag_warmtrim (lib/graphics/warmTrim.ts): the load warm gets the player's place + mode flags each frame *//* lag_loadwarm (lib/graphics/loadWarm.ts; idempotent: the title warm installed it at the renderer's creation) */bindCanvasRelease(renderer);// mem_canvas (lib/graphics/canvasRelease.ts): the island renderer's uploads release their canvases; before baseRender is captured
    installSafeCompileAsync(renderer);
    const baseRender=renderer.render;// three's own render, before the comic look / view gate wrap it (the budgeted upload draws with it: lib/graphics/uploadBudget.ts)
    let savedMuted=false;try{savedMuted=localStorage.getItem('fi2-sound-muted')==='true';}catch{}
    const savedVolume=(key:string,fallback:number)=>{try{const raw=localStorage.getItem(key),n=raw===null?fallback:Number(raw);return Number.isFinite(n)?Math.max(0,Math.min(1,n)):fallback;}catch{return fallback;}};
    // Apply the requested mix once to existing saves, then retain slider edits.
    let useNewAudioMix=true;try{useNewAudioMix=localStorage.getItem('fi2-audio-mix')!=='4-50-v1';if(useNewAudioMix){localStorage.setItem('fi2-music-volume','.04');localStorage.setItem('fi2-sound-volume','.5');localStorage.setItem('fi2-audio-mix','4-50-v1');}}catch{}
    const initialSoundVolume=useNewAudioMix?.5:savedVolume('fi2-sound-volume',.5),initialMusicVolume=useNewAudioMix?.04:savedVolume('fi2-music-volume',.04);setSoundVolume(initialSoundVolume);setMusicVolume(initialMusicVolume);
    yield;const sound=createIslandSound(savedMuted,initialSoundVolume);soundRef.current=sound;setSoundMuted(savedMuted);
    disposers.add(()=>{sound.dispose();soundRef.current=null;});
    let savedMusic=true;try{savedMusic=localStorage.getItem('fi2-music-enabled')!=='false';}catch{}
    yield;const music=createIslandMusic(savedMusic,initialMusicVolume,sound.getContext,sound.setMusicAudible,{active:()=>isVideoPlaying()||lessonVoiceSpeaking()||Boolean(fieldSession.current?.playing),onIdle:sound.setIdle});musicRef.current=music;setMusicEnabled(savedMusic);
    if(lagOn('audio')&&!(savedMuted&&!savedMusic))sound.prepare();if(lagOn('music')&&savedMusic)music.prepare(sound.peekContext());/* lag_music (lag3): the music element loaded + routed under the loading card, so the first input only resumes + plays it */// lag_audio (first-step): build the AudioContext now, under the loading card (Chrome: ~200 ms), held suspended; the first island touch only resumes it
    disposers.add(()=>{music.dispose();musicRef.current=null;});
    yield;const quality=graphicsQuality(),budget=new FrameBudget();renderer.setPixelRatio(quality.pixelRatio);
    // Phones/tablets: 1.5x pixel ratio while the view moves, full sharpness after 0.5 s still (heat audit pass 2, proposal A).
    // Phones hold one resolution (the governor's tier sets it); the moving/still switch stays a desktop-free no-op on them.
    const motionResolution=new MotionResolution(quality.pixelRatio,dynamicResolutionEnabled(window.devicePixelRatio||1,window.matchMedia('(pointer: coarse)').matches),quality.phone?quality.pixelRatio:undefined);motionResolution.useHysteresis(lagOn('res'));motionResolution.useStepDelay(lagOn('step'));const rtOn=lagOn('rt')&&comicOn(),rtGate=new RatioGate();let rtA=0,rtB=0,rtW=0,rtH=0;/* lag_rt (lag4, lib/graphics/rtSets.ts) *//* lag_step (first-step): no resize on the first step; tier changes while moving wait for the stop */// lag_res: no ratio switch on every start / stop of movement
    const fishRes=new ActivityRes(fishResForPage(),performance.now());// lag_fishres (FISHRES-DEC5.md; DARK): the rod out caps the ratio on the same class
    const tabCfg=tabPxPage(),tabWater=new SwimRes(tabCfg?1/* on / off only: the ratio is tabWaterCap(tier) */:null,performance.now());const tabWaterNow=(on:boolean)=>on?tabWaterCap(effectiveTier()):Infinity;// lag_tabpx (ON since Dec 6 2026; &lag_tabpx=0 = off), lib/graphics/tabPx.ts: tablets only; null everywhere else (lag_tabwater removed Dec 6 2026, FLIPS-DEC6.md)
    const swimRes=new SwimRes(swimResForPage(),performance.now());// lag_swimres (GAME-SMALLS-DEC4.md; ON at 1.5 since Dec 5 2026): older @3 iPhones draw the water at 1.5 while swimming / diving (lib/graphics/swimRes.ts)
    // comic look (quality.ts, Nov 29 2026): the owner's &res= holds one ratio; otherwise phones follow the heat-governed ladder
    {const forced=comicOn()?forcedRenderRatio():null;if(forced)motionResolution.fix(forced);else if(comicOn()&&quality.phone)motionResolution.useLadder(t=>comicPhoneLadder(t,window.devicePixelRatio||1),effectiveTier());}
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;applyGfxDevSwitches(renderer);/* dev-only ?gfx= A/B switches; no-op without a flag and in production */parent.appendChild(renderer.domElement);
    yield;const scene=warm?.scene??new T.Scene();scene.background=new T.Color('#e8b98b');attachHorizonHaze(scene);// lib/graphics/horizonHaze.ts: the far-plane edge fades into the sky

    // A ball-hunt hint (e.g. "Land inside the ring…") owns the top prompt slot: the Learn-plays card steps aside while it shows.
    const focusArbiter=createFocusArbiter();let hudFocusNow:HudFocus|null=null;// HUD stack arbiter (lib/ui/hudStack.ts), decided on the HUD tick
    let coinHintShown=false,seaNoteShown=false,pierNoteTimer:ReturnType<typeof setTimeout>|undefined;const pierTarget=createPierTarget(scene);// East Pier shooting ring (eastPierChallenge.ts): static, moved only on a hit.
    disposers.add(()=>{clearTimeout(pierNoteTimer);pierTarget.dispose();});
const coinHunt=createCoinHunt(scene,()=>sound.ui('click'),(text:string)=>{coinHintShown=!!text;setCoinNear(text);},c=>{earnForBall(c);setBallLessons(queue=>queue.includes(c.id)?queue:[...queue,c.id]);});
    disposers.add(()=>coinHunt.dispose());
    let bugTapOff=()=>{};
    disposers.add(()=>bugTapOff());
    yield;const jobs=createJobScene(scene,{timeOfDay:()=>timeRef.current,bugs:()=>wildBugs,tier:()=>heat.tier});// the Bug squad catches from the swarm (catching lane)// island jobs + Community Garden (docs/island-jobs.md)
    disposers.add(()=>jobs.dispose());
    const wildBugs=createWildBugs(scene,undefined,undefined,true);// Summit Isle bug swarm (Oct 20 2026, lib/graphics/bugSwarm.ts): the 20 species at their homes, fireflies at night
    disposers.add(()=>wildBugs.dispose());
    let suppressInitialArrival=returningFromArcade;const characterArrival=createCharacterArrival(scene);arrivalRestartRef.current=()=>{suppressInitialArrival=false;characterArrival.restart();wakeLoopRef.current();};
    disposers.add(()=>characterArrival.dispose());
    yield;const camera=new T.PerspectiveCamera(40,1,1,500);let swimFovOff=0,swimFovBase=40;/* Oct 27 2026: the Swim fast FOV ease (swimMotion.ts fovKick) */if(returningFromArcade)camera.position.set(initialSpawn.x+18,23+fieldSurfaceHeight(initialSpawn.x,initialSpawn.z),initialSpawn.z+30);
    const hemi=new T.HemisphereLight('#ffe0aa','#9b785c',2.0);scene.add(hemi);
    const sun=new T.DirectionalLight('#ffc477',3.0);setSunHour(timeRef.current);sun.position.set(...SUN_OFFSET);sun.castShadow=true;sun.shadow.mapSize.set(quality.shadowSize,quality.shadowSize);Object.assign(sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:100});sun.shadow.normalBias=.12*2048/quality.shadowSize;/* bias scales with the texel: 1024² phones would show acne stripes on flat roofs at .12 (heat pass 4) */sun.shadow.bias=-.0002;sun.shadow.radius=3;scene.add(sun);scene.add(sun.target);
    try{const t=readTimeOfDay();/* owner Nov 27 2026: Day (midday) / Sunset (golden hour) / Night; a 'day' saved before that was the golden hour and becomes 'sunset' once (timeOfDay.ts) */timeRef.current=t;setTimeOfDay(t);}catch{}
    // `?look=comic&time=day|sunset|night` (review aid, comic look only): force a preset for a shot. Not saved.
    try{const forced=comicTimeOverride();if(forced){timeRef.current=forced;setTimeOfDay(forced);}}catch{}
    yield;const lighting=createIslandLighting(scene,hemi,sun,renderer);lighting.update(timeRef.current,0,true);
    // Sky dome, clouds, far islets (Nov 26 2026; lib/graphics/skyDome.ts; `?sky=0` = the flat background as before). One draw on layer 1.
    yield;const skyDome=skyOn()?createSkyDome(scene.background as T.Color):null;if(skyDome){scene.add(skyDome.mesh);camera.layers.enable(1);setSkySeaGlow(skyDome.glow);skyDome.update(camera,timeRef.current,0,false);disposers.add(()=>skyDome.dispose());}
    let wasSettingsOpen=false;
    yield;const learningView=createLearningView();let wasLearning=false;
    const quizView=createQuizViewControls(renderer.domElement,camera,()=>Boolean(learningFormat.current));resetQuizView.current=quizView.reset;
    disposers.add(()=>{quizView.dispose();resetQuizView.current=()=>{};});
    const LEARNING_HIDE=['vending-machines','fishing-spots','fishing-spot-selection','market-stand-selection','fishing-live','fishing-shore-water','fishing-ambient-fish'];let learningHidden:[T.Object3D,boolean][]|null=null;
    const segOn=flOn('seg'),seg=(n:string)=>{if(segOn)beacon('seg:'+n);};/* fastload-1 &fl_seg=1: Town scene-build windows (measurement only) */
    yield;bootMark('town:scene-start');
    const world=warm?.world??buildTown(scene),vending=warm?.vending??createVendingMachines(scene,{coins:()=>readArcadeWallet().balance});world.obstacles.push(...vending.obstacles,...fishingKioskObstacles());vendingRef.current=vending;
    disposers.add(()=>{vending.dispose();vendingRef.current=null;world.dispose();});
    yield;const fields=buildFormatFields(scene),ballReactions=createBallReactions(scene,true),games=createFieldRuntime(scene,ballReactions);gamesRef.current=games;const liveJoin=createLiveJoin(scene,games,()=>parent.parentElement);liveJoinRef.current=liveJoin;liveJoin.onMatch=e=>liveMatch.on(e);/* join / leave transitions only */if(publicWorldEnabled()){const lm=liveJoin.onMatch;liveJoin.onMatch=e=>{lm?.(e);if(e.type==='goal'&&e.mine)noteTeamGoal();};}/* phase 3: my team's goal counts toward the island goal (sent only in a public world) */const activityGlows=publicWorldEnabled()?createActivityGlows(scene):null;let glowPlaying:LiveFormat|null=null;const refreshGlows=()=>activityGlows?.set(glowFields(),glowPlaying);const offGlows=activityGlows?islandLife.subscribe(refreshGlows):null;disposers.add(()=>{offGlows?.();activityGlows?.dispose();});/* phase 3: activity glows, set only when the list changes */liveJoin.ground=()=>{if(animalRides.riding)animalRides.letGo('off');if(rideRef.current!=='walk'&&pendingRide.current!=='walk')selectRide('walk');};/* Play / Learn on the pitch bar while riding or flying: the existing dismount / jetpack landing */const joinPoint={x:0,z:0};let liveJoinWas=false,packOn:T.Object3D|null=null;/* join/leave replays the first-load arrival (characterArrival) as the uniform change *//* join a live game (lib/town/liveJoinRuntime.ts) */const fieldBump=createFieldCollision();
    disposers.add(()=>{liveJoin.dispose();liveJoinRef.current=null;ballReactions.dispose();games.dispose();fields.dispose();});
    games.setBallSound((kind,gain)=>kind==='kick'||kind==='bounce'||kind==='receive'?sound.ball(kind,gain,':match'):sound.match(kind,gain));/* + the layered kick / tackle / goal one-shots (Nov 5 2026) */// live-match ball: the walking ball's kick/bounce/receive sounds, own throttle (lib/town/liveBallSound.ts)
    // ?prebuilt=1 (lib/town/prebuiltIsland.ts): the proxies were fed chunk by chunk while the packs streamed in (their arrays are gone).
    yield;const shadowBatches=(()=>{const coarse=window.matchMedia("(pointer: coarse)").matches,pre=takePrebuiltShadows();
      if(pre)try{return pre.finish(renderer,scene,coarse);}catch(e){beacon('pb:shadow-fail');console.warn('[prebuilt] shadow proxies',e);return createStaticShadowBatches(renderer,scene,false);}
      return createStaticShadowBatches(renderer,scene,coarse);})();
    disposers.add(()=>shadowBatches.dispose());disposers.add(()=>stopAreaResidency());/* area-load */
    yield;const npcShadows=createNpcShadowBatch(renderer,scene,true,comicTrim('farcast')?FAR_PEOPLE_SHADOW:Infinity);/* comic saving 2: far townsfolk do not cast (SHADOW-CACHE-NOV29.md) *//* heat pass 6b: wrapped inside shadowVisibility, so it batches only casters that survive its culling */
    disposers.add(()=>npcShadows.dispose());
    yield;const shadowVisibility=createShadowVisibility(renderer,scene,sun);
    disposers.add(()=>shadowVisibility.dispose());
    yield;const shadowCache=comicTrim('cache')?createScrollingShadowCache(renderer,scene,sun,{build:on=>{shadowVisibility.setEnabled(!on);npcShadows.setEnabled(!on);},skip:()=>(world.train?.boreDepth??0)>0}):createStaticShadowCache(renderer,scene,sun,!window.matchMedia("(pointer: coarse)").matches);/* comic saving 1: static shadow reuse while moving, every device (scrollingShadowCache.ts); the shipped look keeps the desktop at-rest cache */
    disposers.add(()=>shadowCache.dispose());
    /* Lighting 2 (Nov 28 2026): the train casts one closed shell per car, swapped in only while the sun's shadow map is drawn (trainRunning shadowPass). */{const shadowRender=renderer.shadowMap.render;renderer.shadowMap.render=(lights,sc,cam)=>{const tr=world.trainRun;tr?.shadowPass(true);shadowOnlyPass(true)/* shapes that exist only for the sun (the stadium's outer wall) */;try{shadowRender.call(renderer.shadowMap,lights,sc,cam);}finally{tr?.shadowPass(false);shadowOnlyPass(false);}};}
    coinHunt.connectCollisions(world.obstacles,world.roofObstacles);
    yield;const ballObstacleGrid=createObstacleGrid(world.obstacles),ballRoofGrid=createObstacleGrid(world.roofObstacles),ballWallGrid=createObstacleGrid(world.walls),playerOcclusion=createOcclusionProbe((x,z,r)=>ballWallGrid.query(x,z,r));
    const footprint=(o:{x:number;z:number;w:number;d:number})=>`${o.x}:${o.z}:${o.w}:${o.d}`;
    const ballBuildingHeights=new Map(world.buildings.map(b=>[footprint(b),b.height]));
    const ballAboveBuilding=(o:{x:number;z:number;w:number;d:number;/** a leaning trunk's post ends here (covePalms.ts) */over?:number},height:number)=>(o.over??ballBuildingHeights.get(footprint(o))??Infinity)<=height;
    yield;const treeDebris=createTreeDebris(scene,world.assets,(x,z)=>drawnFloor(x,z,fieldSurfaceHeight(x,z)));
    disposers.add(()=>treeDebris.dispose());
    // Kicked props sway, rustle, jolt or ripple for <1 s with a soft cue (lib/graphics/propReactions.ts); idle = one check.
    // kick-react3: comic dressing props keep no CPU position copy; a hit reads its run back from the GPU (geometryCopies gpuVertexAccess)
    yield;const propSpecs=[...world.propSpecs,...fields.propSpecs],propReactions=createPropReactions(propSpecs,{gpu:gpuReadbackOn()?{...gpuVertexAccess,freed:isFreed,drop:a=>freeUploadedAttribute(a as T.BufferAttribute,'prop-own')}:null});disposers.add(onOwnRuns(scene,propReactions.thin));/* PLAY (Dec 27 2026): only the kicked things' own corners stay in the page */
    // kick-react3 (audit 2): seats with a townsperson on them (pose bench / sit / lie) never slide out from under the sitter
    propReactions.occupy(NPC_DIALOGUES.filter(d=>d.pose==='bench'||d.pose==='sit'||d.pose==='lie'));
    disposers.add(()=>propReactions.dispose());
    // kick-react2: comic lamp halos follow the head (the night atmosphere rebuilds their mesh: looked up when a dress lamp is hit, not per frame)
    followLampHalos(propReactions,()=>{const l:T.InstancedMesh[]=[];scene.traverse(o=>{if(o.name==='comic-glow-spot-instances'&&o instanceof T.InstancedMesh)l.push(o);});return l;});
    games.setNetHit((x,y,z,vx,vz,calm)=>{propReactions.hit(x,y,z,vx,vz,calm);});// a live-match goal billows the net (lib/town/kickFx.ts)
    const propCue=(cue:string|null)=>{if(cue)document.dispatchEvent(new CustomEvent('fi2-job-cue',{detail:cue}));};
    yield;const coachPractice=createCoachPractice(scene,ballReactions);
    disposers.add(()=>coachPractice.dispose());
    const chooseFieldTarget=(event:PointerEvent)=>{const s=fieldSession.current;if(!s?.quiz||s.answer!==null||quizView.blocksSelection())return;const r=renderer.domElement.getBoundingClientRect(),view=renderer.getViewport(new T.Vector4()),top=r.height-view.y-view.w;const answer=games.pickQuiz(new T.Vector2((event.clientX-r.left-view.x)/view.z*2-1,1-(event.clientY-r.top-top)/view.w*2),camera);if(answer!==undefined){tapHaptic();s.onAnswer?.(answer);}};
    renderer.domElement.addEventListener('pointerup',chooseFieldTarget);
    disposers.add(()=>renderer.domElement.removeEventListener('pointerup',chooseFieldTarget));
    setMapFootprints({roads:world.roads,buildings:world.buildings});
    yield;const liveKnockout=createLiveKnockout(scene);
    disposers.add(()=>liveKnockout.dispose());
    yield;seg('player');const player=createPlayer('you','home',true,true);player.setShirtNumber(DEFAULT_PLAYER_NUMBER);player.setBeanLook(beanLookFor(customizationRef.current),playerOutfit(customizationRef.current));player.setProfile(profileFor('you',0));player.setDribbleFeel?.(true);scene.add(player.root);player.root.scale.setScalar(1.12);player.root.name='main-character';player.root.rotation.y=departure?.yaw??(returningFromArcade?0:lastSpot?lastSpot.yaw:walkStart?WALK_START_YAW:Math.atan2(16,33));const characterGlow=createCharacterGlow(player.root,{comic:comicOn()});
    disposers.add(()=>{characterGlow.dispose();player.dispose();});
    const characterRay=new T.Raycaster();let hoverPoint:T.Vector2|null=null,characterHovered=false;
    const ferryGlow=createBuildingGlow(world.ferry,8.3,17.3,4.8,'ferry');
    disposers.add(()=>ferryGlow.dispose());
    // Owner, Dec 27 2026: no lock over the ferry and nothing to tap on it. Only who has graduated all four paths taps the boat: it is
    // the way to their Matchday final (FerryPreview.tsx).
    let ferryOpenTo=false;const readFerry=()=>{ferryOpenTo=ferryUnlocked(readGraduations());};
    readFerry();window.addEventListener(GRADUATIONS_CHANGED,readFerry);
    disposers.add(()=>window.removeEventListener(GRADUATIONS_CHANGED,readFerry));
    let ferryWasHovered=false;
    const pointsAtFerry=()=>ferryOpenTo&&boxReach('ferry',characterRay.ray,world.ferryBounds)<Infinity;/* these all: in reach of the player and in sight (lib/town/reach.ts) */
    const characterTapPoint=new T.Vector2(),characterFoot=new T.Vector3(),characterHead=new T.Vector3();
    const nearCharacter=(point:T.Vector2,touch=false)=>{
      if(!player.root.visible)return false;
      const rect=renderer.domElement.getBoundingClientRect();
      player.root.localToWorld(characterFoot.set(0,.25,0)).project(camera);player.root.localToWorld(characterHead.set(0,1.9,0)).project(camera);
      if(characterFoot.z>1||characterFoot.z< -1||characterHead.z>1||characterHead.z< -1)return false;
      const x=point.x*rect.width/2,y=point.y*rect.height/2,ax=characterFoot.x*rect.width/2,ay=characterFoot.y*rect.height/2,bx=characterHead.x*rect.width/2,by=characterHead.y*rect.height/2,dx=bx-ax,dy=by-ay;
      const t=T.MathUtils.clamp(((x-ax)*dx+(y-ay)*dy)/Math.max(1,dx*dx+dy*dy),0,1);
      return Math.hypot(x-ax-dx*t,y-ay-dy*t)<=(touch?32:24);
    };
    const trackCharacterHover=(event:PointerEvent)=>{if(event.pointerType==='touch')return;const rect=renderer.domElement.getBoundingClientRect();hoverPoint=new T.Vector2((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);};
    const clearCharacterHover=(event?:PointerEvent)=>{if(event?.relatedTarget instanceof Element&&event.relatedTarget.closest('.store-enter-prompt'))return;hoverPoint=null;renderer.domElement.style.cursor='';};
    renderer.domElement.addEventListener('pointermove',trackCharacterHover);renderer.domElement.addEventListener('pointerleave',clearCharacterHover);
    disposers.add(()=>{renderer.domElement.removeEventListener('pointermove',trackCharacterHover);renderer.domElement.removeEventListener('pointerleave',clearCharacterHover);});
    // Konbinis (Sep 29 2026): enterable like the Arcade, with the same building highlight, hover and from-the-air Enter.
    const konbiniBox=(d:KonbiniDoor)=>{const b=KONBINI_BUILDINGS[d],up=lateLift(b.x,b.z)/* the raised town, ?shore=1 (0 without): here and below */;return new T.Box3(new T.Vector3(b.x-b.w/2,up,b.z-b.d/2),new T.Vector3(b.x+b.w/2,b.h+up,b.z+b.d/2));};
    const konbiniBounds={main:konbiniBox('main'),cay:konbiniBox('cay')},pointsAtKonbini=(d:KonbiniDoor)=>boxReach('building',characterRay.ray,konbiniBounds[d])<Infinity;
    const pointsAtArcade=()=>boxReach('building',characterRay.ray,world.arcadeBounds)<Infinity;
    // Kit Shop (Oct 12 2026): the museum's recipe: one hover/tap box over the whole flagship (volume, roof slab, rooftop sign, canopy, fin).
    const shopBounds=new T.Box3(new T.Vector3(KIT_SHOP_BOUNDS.min.x,KIT_SHOP_BOUNDS.min.y,KIT_SHOP_BOUNDS.min.z),new T.Vector3(KIT_SHOP_BOUNDS.max.x,KIT_SHOP_BOUNDS.max.y,KIT_SHOP_BOUNDS.max.z)).translate(new T.Vector3(0,lateLift(KIT_SHOP.x,KIT_SHOP.z),0)),pointsAtShop=()=>boxReach('building',characterRay.ray,shopBounds)<Infinity;
    const buildingEffects=([
      {name:'arcade',bounds:world.arcadeBounds,z:-59,w:14,d:12,h:6.2},
      {name:'coaches',bounds:world.coachesBounds,z:-43,w:22,d:12,h:7.5},
      {name:'museum',bounds:world.museumBounds,z:181,w:30,d:9,h:5},
      {name:'konbini',bounds:konbiniBounds.main,z:KONBINI_BUILDINGS.main.z,w:KONBINI_BUILDINGS.main.w,d:KONBINI_BUILDINGS.main.d,h:KONBINI_BUILDINGS.main.h},
      {name:'konbini',bounds:konbiniBounds.cay,z:KONBINI_BUILDINGS.cay.z,w:KONBINI_BUILDINGS.cay.w,d:KONBINI_BUILDINGS.cay.d,h:KONBINI_BUILDINGS.cay.h},
      {name:'museum-wing',bounds:world.museumWingBounds,z:186,w:14,d:26,h:5},
      {name:'shop',bounds:shopBounds,z:KIT_SHOP.z,w:KIT_SHOP.w,d:KIT_SHOP.d,h:KIT_SHOP.h}
    ] as const).map(({name,bounds,z,w,d,h})=>{const center=bounds.getCenter(new T.Vector3()),root=new T.Group();root.name=name+'-selection';root.position.set(center.x,lateLift(center.x,z),z);scene.add(root);const glow=createBuildingGlow(root,w,d,h,name);return{glow,dispose(){glow.dispose();root.removeFromParent();}};});
    disposers.add(()=>{buildingEffects.forEach(effect=>effect.dispose());});
    // mem_freeup (lib/graphics/freeAtUpload.ts): the static shadow proxies above have copied the chunks' positions; the backdrop is
    // built (the warm build's, or now); every chunk already on the GPU drops its CPU copy before the bake and Town's slices.
    const freeup=memOn('upload')&&freeupEnabled(comicOn());const fmb=(b:number)=>(b/1048576).toFixed(1);
    if(freeup){beacon('free:backdrop');prepareBackdropForFree(scene,Infinity);beacon(`free:mount ${fmb(freeChunksAfterUpload(scene))}MB`);}
    // mem_slices: ground the bake would upload in ONE task (Play tapped before the warm upload finished, or no warm build) goes up
    // first in budgeted slices behind the loading fill (the animate loop's ground gate); the bake runs after it, before Town's gate.
    const shoreWait=memOn('upload')&&memPhoneOn('slices')?shorePendingBytes(scene):0;
    const shoreIn=(how:string)=>{beacon('shore:baked '+how);if(freeup)beacon(`free:bake ${fmb(freeChunksAfterUpload(scene))}MB`);},bakeShore=()=>{if(world.islandShore.stats.baked){shoreIn('early');return;}/* calm-start: made on the title / under the card */if(areaShoreHold(bakeShore))return;/* area-load: waits for every ground chunk (see areaResidency.ts) */beacon('shore:bake');world.islandShore.bake(renderer,scene,shoreIn,areaShoreHold);};
    // fastload-1 fl_shore: the shore bake (a top-down GPU render + distance transforms, 0.5 s WebKit / 1.1 s Chrome 4x) runs in the frame
    // after frame 0 (FL_LATE_MS on): every reader of the field takes null until it is in. (It was meant to run while the loading card is
    // still up; on a real iPhone XS the card is gone 0.3-0.6 s before it: lag_shore, islandShore.ts, now makes the field ahead, from the
    // pre-built file or in slices, so the bake here only makes the GPU objects; `&lag_shore=0` = the old single task.)
    const flShore=flOn('shore');let shoreLate:(()=>void)|null=null;
    // fastload-1: what frame 0 did not wait for arrives in idle callbacks (Town's loop sleeps at rest, so not in the loop): the late
    // links (one step per idle callback, each new program still followed by its gap) and the far townsfolk (NPC_FILL_MS a callback,
    // never one whose home is on screen within FL_HIDE_M; after FL_FORCE_MS they come anyway: they are far and small).
    const flFr=new T.Frustum(),flM=new T.Matrix4(),flP=new T.Vector3();
    const flOffView=(x:number,z:number)=>{camera.updateMatrixWorld();flM.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);flFr.setFromProjectionMatrix(flM);
     flP.set(x,camera.position.y,z);return flP.distanceTo(camera.position)>FL_HIDE_M||!flFr.containsPoint(flP.set(x,fieldSurfaceHeight(x,z)+1,z));};
    /** `fn` works for the milliseconds it is given; true = done, a number = nothing to do now, look again after so many ms. */const flIdle=(fn:(ms:number)=>boolean|number)=>{
     if(conductor.on){void(async()=>{for(;;){const ms=await conductor.turn('townsfolk',{rank:4});if(ms<0||disposed)return;const r=fn(ms);if(r===true)return;if(r)await new Promise(go=>setTimeout(go,r as number));}})();return;}
     let cancel=()=>{};const tick=()=>{if(disposed)return;if(!document.hidden&&fn(NPC_FILL_MS)===true)return;cancel=whenIdle(tick,250);};cancel=whenIdle(tick,250);disposers.add(()=>cancel());};
    // fastload-2: the deferred work starts FL_LATE_MS after frame 0 (it bunched into the first frames: Chrome 4x long frames 6-10 -> 10-13)
    const startFlLate=()=>{shoreAfter=performance.now()+FL_LATE_MS;const late=setTimeout(startFlLateNow,FL_LATE_MS);disposers.add(()=>clearTimeout(late));};
    const startFlLateNow=()=>{if(disposed)return;const t0=performance.now();
     if(linkLate)flIdle(()=>{const g=linkLate;if(!g)return true;if(glGone||g.pending()){if(!glGone)g.step(true);return false;}beacon(`links:late ${g.stats.links} ${g.stats.ms}ms`);g.dispose();linkLate=null;linkLateDone?.();linkLateDone=null;return true;});
     if(npcFillDone&&!townSpawn)flIdle(ms=>{if(!islandNpcs.fillFar(Math.min(ms,NPC_FILL_MS),flOffView,performance.now()-t0>FL_FORCE_MS))return false;beacon('fl:npcs');npcFillDone?.();npcFillDone=null;return true;});
     // town-bake (pb_town): far plain townsfolk are made only as the player comes near (lib/fastload.ts TOWN_SPAWN_M): within FL_NEAR_M at
     // once, within TOWN_SPAWN_M only while their home is off screen (no pop in view); never all of them. fl:npcs / done when the first
     // pass has made everyone eligible; the queue is then re-checked in idle time for as long as the island runs.
     if(npcFillDone&&townSpawn)flIdle(ms=>{const before=islandNpcs.farLeft();islandNpcs.fillFar(Math.min(ms,NPC_FILL_MS),townSpawnOk);const none=islandNpcs.farLeft()===before;if(npcFillDone&&none){beacon(`fl:npcs town ${before} far`);npcFillDone();npcFillDone=null;townNpcCheck?.();}return islandNpcs.farLeft()===0||(none?400:false);});};
    const townSpawn=townBakeOn(),townSpawnOk=(x:number,z:number)=>{const d=Math.hypot(x-location.x,z-location.z);return d<FL_NEAR_M||d<TOWN_SPAWN_M&&flOffView(x,z);};
    const bakeOrLate=()=>{if(!flShore){bakeShore();return;}if(!shoreLate){shoreLate=flDefer();beacon('shore:late');}};
    if(conductor.on)world.islandShore.early(renderer,scene);/* calm-start: from the pre-built file it needs no ground */
    if(shoreWait>0)beacon(`shore:defer ${fmb(shoreWait)}MB`);else bakeOrLate();// island-wide shore field, once per world (lib/graphics/islandShore.ts)
    yield;seg('fishing');const fishing=createFishingWorld(scene,player.root,fishingSession,renderer,conductor.on?conductor:null);// fishing posts + market stand prompts (docs/fishing.md)
    disposers.add(()=>fishing.dispose());
    // Rosa's stall kick: the fishing world's "we buy" sign and fish crate (world-space meshes on the stall) wobble with it.
    {const parts=['market-stand-sign','market-stand-frame'].flatMap(name=>{const m=scene.getObjectByName(name);const a=m instanceof T.Mesh?m.geometry.getAttribute('position'):null;return a instanceof T.BufferAttribute?[{attribute:a,start:0,count:a.count}]:[];});
     propReactions.attach('stall',MARKET_STAND.x,MARKET_STAND.z,parts);}
    const stallNote={last:-Infinity,n:0};
    let nearMuseum=false,museumHovered=false,nearShop=false,shopHovered=false;let buildingHoverKind='',buildingHoverUntil=0;
    const pointsAtMuseum=()=>boxReach('building',characterRay.ray,world.museumBounds)<Infinity||boxReach('building',characterRay.ray,world.museumWingBounds)<Infinity;
    let nearStore=false,nearArcade=false,nearCoaches=false,storeHovered=false,arcadeHovered=false,coachesHovered=false;
    const pointsAtCoaches=()=>boxReach('building',characterRay.ray,world.coachesBounds)<Infinity;const storePromptPoint=new T.Vector3();
    const livePlayerGlow=createNpcHover(scene,'live-player-hover-glow');let livePlayerHover:ReturnType<typeof games.pickPlayer>=null;
    disposers.add(()=>livePlayerGlow.dispose());
    const inspectLivePlayer=(event:PointerEvent)=>{if(liveJoinRef.current?.joined||fieldSession.current||lessonRef.current||mapRef.current||settingsRef.current||quizView.blocksSelection())return false;const r=renderer.domElement.getBoundingClientRect(),point=new T.Vector2((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2),hit=games.pickPlayer(point,camera,r.width,r.height,learningFormat.current,event.pointerType==='touch');if(!hit||!learningFormat.current&&!bodyReach('livePlayer',hit,camera.position,'live:'+hit.format+':'+hit.id))return false;games.setHoverPaused(hit.format);setPositionSelection(hit);sound.ui('click');return true;};
    let pointerStart:{x:number;y:number}|null=null;
    const beginCharacterTap=(event:PointerEvent)=>{pointerStart={x:event.clientX,y:event.clientY};};
    const pickCharacter=(event:PointerEvent)=>{const start=pointerStart;pointerStart=null;if(!start||Math.hypot(event.clientX-start.x,event.clientY-start.y)>10||lessonRef.current||mapRef.current||settingsRef.current)return;if(inspectLivePlayer(event))return;if(fieldMenu.current||trainRide.active)return;/* Y6: on a train, a tap never reaches the world (its passengers: trainTalk) */const rect=renderer.domElement.getBoundingClientRect();characterTapPoint.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);characterRay.setFromCamera(characterTapPoint,camera);if(characterRay.intersectObject(player.root,true).length||nearCharacter(characterTapPoint,event.pointerType==='touch')){tapHaptic();sound.ui('click');setCustomizerOpen(true);return;}const npc=keepUpBusy.current?null:islandNpcs.pick(characterRay)??coachPractice.pick(characterRay)??volleyballGame.pick(characterRay);if(npc){tapHaptic();sound.ui('click');openConversation(npc);return;}const machine=vending.pick(characterRay);if(machine){tapHaptic();sound.ui('click');openVendingRef.current(machine);return;}{const gm=gashaponPanel.get()===null&&rideRef.current!=='jetpack'?gashaPrompt.pick(characterRay):null;if(gm){tapHaptic();sound.ui('click');gashaponOpener.open(gm.id);return;}}{const run=world.trainRun,tk=run&&rideRef.current!=='jetpack'&&!trainRide.active?trainHover.pick(characterRay,run,location.x,location.z):-1;if(tk>=0){tapHaptic();sound.ui('click');trainRide.hoverTrain=tk;if(trainRide.board())wakeLoopRef.current();else showSeatNote('Walk onto the platform to board the train.');return;}}/* Gameplay 2: a tap on a Board-eligible train is Board */if(rideRef.current!=='jetpack'&&cafePrompt.pick(characterRay)){tapHaptic();sound.ui('click');openConversation(CAFE_OWNER);return;}/* the Café by the Sea: Malia */{const sh=rideRef.current!=='jetpack'?stampPrompt.pick(characterRay):null;if(sh){tapHaptic();sound.ui('click');openStamp(sh.id);return;}}/* a station house: its stamp (Nov 23 2026) *//* a gashapon machine (Nov 9 2026): before the Konbini behind it */if(publicWorldEnabled()&&!fieldSession.current&&!liveJoinRef.current?.joined&&tapPlayer(event.clientX,event.clientY,renderer.domElement,party,()=>emoteBus.fire(EMOTE.Wave),false,undefined,undefined,(s,cam)=>bodyReach('player',s,cam.position,'player:'+s.id))){tapHaptic();sound.ui('click');return;}/* tap on a player (usePlayerTap.ts): after the islanders and machines, before the building boxes behind them */if(pointsAtFerry()){tapHaptic();sound.ui('click');setFerryOpen(true);return;}if(pointsAtMuseum()){tapHaptic();sound.ui('click');setMuseumOpen(true);return;}if(pointsAtShop()){tapHaptic();sound.ui('click');setShopOpen(true);return;}if(pointsAtArcade()){tapHaptic();sound.ui('click');setArcadeOpen(true);return;}if(pointsAtKonbini('main')||pointsAtKonbini('cay')){tapHaptic();sound.ui('click');setKonbiniDoor(pointsAtKonbini('main')?'main':'cay');return;}if(pointsAtCoaches()){tapHaptic();sound.ui('click');setCoachesOpen(true);}};
    renderer.domElement.addEventListener('pointerdown',beginCharacterTap);renderer.domElement.addEventListener('pointerup',pickCharacter);
    disposers.add(()=>{renderer.domElement.removeEventListener('pointerdown',beginCharacterTap);renderer.domElement.removeEventListener('pointerup',pickCharacter);});
    // Bug squad (catching lane): a quick tap on the screen near a bug swings the net at it (bugCatch.ts TAP_RANGE, on foot only).
    let bugTap:{x:number;y:number;t:number}|null=null;
    const bugTapDown=(e:PointerEvent)=>{bugTap=jobs.swarmJob&&rideRef.current==='walk'?{x:e.clientX,y:e.clientY,t:performance.now()}:null;};
    const bugTapUp=(e:PointerEvent)=>{const d=bugTap;bugTap=null;if(!d||!jobs.swarmJob||rideRef.current!=='walk'||Math.hypot(e.clientX-d.x,e.clientY-d.y)>12||performance.now()-d.t>400)return;
      const r=renderer.domElement.getBoundingClientRect();if(jobs.tapSwing((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1,camera))wakeLoop();};
    renderer.domElement.addEventListener('pointerdown',bugTapDown);renderer.domElement.addEventListener('pointerup',bugTapUp);
    bugTapOff=()=>{renderer.domElement.removeEventListener('pointerdown',bugTapDown);renderer.domElement.removeEventListener('pointerup',bugTapUp);};
    yield;seg('flight');const flightMotion=createFlightMotion(),idleWave=createIdleWave((Math.random()*4294967296)>>>0)/* jetpack idle gestures (owner, Nov 8 2026) */,boundaryFeedback=createBoundaryFeedback();scene.add(boundaryFeedback.root);
    // DRIP FC Stadium flight bumps (Nov 13 2026): flying into a mast, roof, screen, stand wall, the gate or a plaza flag knocks the
    // flyer back with the friend-bump flyer spin (lib/town/stadiumFlight.ts); flight only, one rectangle test a frame away from it.
    const stadiumFlight=createStadiumFlight();
    const stadiumBump=(y:number)=>{const c=stadiumFlight.contact,q=c.solid;if(!q)return;sound.boundary();if(!reduced)navigator.vibrate?.(18);
      if(q.kind==='flag'&&q.flag>=0){const fp=world.plazaFlags.poles[q.flag],push=Math.max(4,Math.hypot(velocity.x,velocity.z)*.5);propCue(propReactions.hit(fp.x,Math.min(6.5,Math.max(1,y+1)),fp.z,-c.nx*push,-c.nz*push,reduced));world.plazaFlags.react(fp.x,fp.z,push,reduced);}};
    disposers.add(()=>boundaryFeedback.dispose());
    const jetExhaust=createJetExhaust();scene.add(jetExhaust.root);
    disposers.add(()=>jetExhaust.dispose());
    const splatMaterial=new T.MeshBasicMaterial({color:'#edcf94',transparent:true,opacity:0,depthWrite:false});
    disposers.add(()=>splatMaterial.dispose());
    const dizzyStars=new T.Group();dizzyStars.name='player-dazed-stars';scene.add(dizzyStars);
    disposers.add(()=>dizzyStars.removeFromParent());
    const starShape=new T.Shape();
    for(let i=0;i<10;i++){const a=i*Math.PI/5+Math.PI/2,r=i%2?.13:.3;i?starShape.lineTo(Math.cos(a)*r,Math.sin(a)*r):starShape.moveTo(Math.cos(a)*r,Math.sin(a)*r);}starShape.closePath();
    const starGeometry=new T.ShapeGeometry(starShape),starMaterial=new T.MeshBasicMaterial({color:'#ffdf60',side:T.DoubleSide,depthWrite:false});
    disposers.add(()=>{starGeometry.dispose();starMaterial.dispose();});
    for(let i=0;i<5;i++)dizzyStars.add(new T.Mesh(starGeometry,starMaterial));
    dizzyStars.visible=false;
    const splat=new T.Mesh(new T.RingGeometry(.6,1,16),splatMaterial);splat.rotation.x=-Math.PI/2;splat.visible=false;scene.add(splat);
    disposers.add(()=>{splat.geometry.dispose();splat.removeFromParent();});
    const rideTrail=createRideTrail(),flightTrail=createFlightTrail();scene.add(rideTrail.root,flightTrail.root);
    disposers.add(()=>{rideTrail.dispose();flightTrail.dispose();});
    // Ride splash in the shallows (lib/graphics/rideSplash.ts): one pooled InstancedMesh for me + the 2 nearest riding friends; idle = no work, no draw.
    const rideSplash=createRideSplash(()=>world.islandShore.field),splashNear=new Int32Array(RIDE_SPLASH.friends),splashDist=new Float32Array(RIDE_SPLASH.friends),SPLASH_SOUND={cue:'splash-soft',gain:.22};scene.add(rideSplash.mesh);
    // Nov 17 2026: compile the splash pool's program once, off the action (it used to compile on the first ride splash or the first swim stroke: a hitch). compileAsync uses the parallel-compile extension where the browser has it; the mesh is shown only for the synchronous traversal.
    // Island Line trains (trainRunning.ts): compile their programs once, off the action, so a train's first appearance never hitches.
    // Then the trains are drawn for one frame in the real pass, out of sight (below the island): the first draw of a new vertex layout
    // costs some drivers (and SwiftShader) a one-off pipeline setup, measured as a ~200 ms hitch the first time a train came into view.
    const calmStep=conductor.on?{frame:(fn:()=>void)=>void conductor.turn('calm',{rank:6}).then(ms=>{if(ms>=0&&!disposed)fn();})}:{};/* calm-start: one object a turn */
    {const tr=world.trainRun;if(tr){let alive=true;disposers.add(()=>{alive=false;});
     disposers.add(calmQ().admit('train-warm',5000,()=>{if(!alive)return;tr.warm(true);let job:Promise<unknown>=Promise.resolve();try{job=conductor.on||calmSplitMode()==='on'?splitCompile(renderer,tr.root,camera,scene,{...calmStep,name:'train-warm',beacon,enter:()=>tr.warm(true),exit:()=>tr.warm(false)})/* lag_calmsplit (lib/graphics/calmSplit.ts): one object per step, not one burst */:renderer.compileAsync(tr.root,camera,scene);}catch{}tr.warm(false);const prime=()=>{if(alive)tr.prime(conductor.on);};return job.then(prime,prime);}));}}
    disposers.add(calmQ().admit('splash-warm',6000,()=>{const m=rideSplash.mesh;if(m.visible)return;m.visible=true;let job:Promise<unknown>|undefined;try{job=conductor.on||calmSplitMode()==='on'?splitCompile(renderer,m,camera,scene,{...calmStep,name:'splash-warm',beacon,enter:()=>{m.visible=true;},exit:()=>{m.visible=false;}})/* lag_calmsplit */:renderer.compileAsync(m,camera,scene).catch(()=>{});}catch{}m.visible=false;return job;}));
    disposers.add(()=>rideSplash.dispose());
    // Riding on sand (Nov 25 2026, lib/town/rideSand.ts): a ride on dry sand is ~15 % slower with a softer pull-away, eased over 0.3 s
    // at the sand's edge, and kicks up sand grains (the splash pool's sand(): no new draw or program). Roads, paths, built surfaces
    // and the railway are never sand. Me + the 2 nearest riding friends (their own clients slow them; here only their spray).
    const rideSand=createRideSand([...world.roads,...world.surfaceAreas.filter(a=>a.kind!=='sand')],world.surfaceAreas.filter(a=>a.kind==='sand')),sandEase=createSandEase(rideSand.at),sandFriends=[createSandEase(rideSand.at),createSandEase(rideSand.at)];
    let sandYaw=0,sandSpeed=0;
    // Shore foam interactions (lib/graphics/shoreFoamFx.ts, Oct 26 2026): the swash foam parts round my ankles, steps and the ball leave foam rings. Uniforms only: no mesh, no draw.
    const shoreFoam=createShoreFoamFx(()=>world.islandShore.field);
    disposers.add(()=>shoreFoam.reset());
    let shoreY=NaN,shoreLift=0;/* out of the water: how far the body still has to rise to the sand */let standDrop=0,standMode=0,standEase=0,ballDrop=0,ballEase=0,ballHeld=false;/* CONTACT-1: how far (m) the player and the ball are drawn under the walk height this frame */const sentRoot={position:{y:0},rotation:{y:0}};const stairRidePose={height:0,pitch:0},slopeRidePose={height:0,pitch:0,roll:0},slopeGrad={gx:0,gz:0};
    // The Bug squad's catch stage (Oct 21 2026, lib/graphics/catchStage.ts): it borrows the rig and draws with the island's renderer.
    jobs.setStagePorts({player,renderer,scene,host:()=>host.current});
    yield;seg('vehicle');const vehicle=createVehicle();scene.add(vehicle.root);/* Oct 20 2026: the always-worn backpack (backpack.ts) morphs into the classic jet */const backpack=createBackpack();backpack.attach(player.root);jobs.setBackpack({socket:backpack.sockets.sideRight,morph:()=>backpack.morph});wildBugs.setCamera(camera);/* bug-polish: the net rests on the pack's side socket while riding; the swarm spawns bugs out of the camera's view */backpack.setKit(playerOutfit(customizationRef.current));vehicle.setBackpackJet(true);const knockFace=createKnockdownFace(e=>player.setExpression(e));vehicle.root.scale.setScalar(1.12);let appliedCustomization:CharacterCustomization|null=null,appliedGear:IslandGear|null=null;let appliedTeamLook=false;let previousRide:TravelMode=rideRef.current;let arrivalFacing:number|undefined=departure?.yaw??(returningFromArcade?0:lastSpot?lastSpot.yaw:walkStart?WALK_START_YAW:Math.atan2(16,33));
    disposers.add(()=>{vehicle.dispose();backpack.dispose();});
    const npcs=Array.from({length:2},(_,i)=>{const rig=createPlayer('local'+i,i%2?'away':'home');rig.setShirtNumber(i?4:8);const dress=sideGameDress('local'+i,i%2?'away':'home',i?4:8);rig.setBeanLook(dress.look,dress.outfit);scene.add(rig.root);return rig;});
    disposers.add(()=>{npcs.forEach(r=>r.dispose());});
    const ballMaterial=new T.MeshStandardMaterial();/* white; colour, finish and skin from ballAppearance.setStyle */const ballAppearance=createBallAppearance(ballMaterial),shopBallSkin=createShopBallSkin(ballMaterial);let shopBallOn=false;const ball=new T.Mesh(ballAppearance.geometry,ballMaterial);ball.castShadow=true;ball.name='player-ball';scene.add(ball);
    disposers.add(()=>{ballAppearance.dispose();shopBallSkin.dispose();});
    // X4 (Dec 15 2026): ONE draw: the six dark pentagons are in the ball's own geometry (ballAppearance; was 7 meshes); bare() under a Kit Shop ball, whose skin has its own panels
    const ring=new T.Mesh(new T.RingGeometry(.48,.54,48),new T.MeshBasicMaterial({color:'#fff0b7',transparent:true,opacity:.8,side:T.DoubleSide,forceSinglePass:true}));ring.name='player-foot-ring';ring.rotation.x=-Math.PI/2;scene.add(ring);const RING_LINE=.026;let ringLineAt=0;const ringNormal=new T.Vector3(0,1,0),ringFace=new T.Vector3(0,0,1);const hiddenMarker=createHiddenPlayerMarker(ring);scene.add(hiddenMarker.root);
    disposers.add(()=>hiddenMarker.dispose());
    const rideChange=createRideChange();scene.add(rideChange.root);
    disposers.add(()=>rideChange.dispose());
    const guideMaterial=new T.LineDashedMaterial({color:'#e79e6b',dashSize:.35,gapSize:.22,depthTest:false});
    disposers.add(()=>guideMaterial.dispose());
    const guide=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(11,.16+lateLift(11,21),21),new T.Vector3(11,.16+lateLift(11,9),9)]),guideMaterial);guide.renderOrder=2;guide.visible=false;scene.add(guide);
    disposers.add(()=>guide.geometry.dispose());
    const receiveRing=new T.Mesh(new T.RingGeometry(.65,.72,48),new T.MeshBasicMaterial({color:'#b7e7a6',side:T.DoubleSide,forceSinglePass:true,transparent:true,opacity:.8}));receiveRing.rotation.x=-Math.PI/2;receiveRing.visible=false;scene.add(receiveRing);
    let lessonTime=0,lastLane=false;
    const setPhase=(phase:LessonPhase|null)=>{lessonRef.current=phase;setLesson(phase);lessonTime=0;if(phase)loadLessonEngine();};
    // Draw-the-pass: one fixed-size predicted-path line, a red threat ring and a target ring. Prediction
    // runs only on pointer move; while the child aims, the frozen scene sleeps until the stroke changes.
    // The path is a flat ground ribbon (a 1px line vanishes on a phone), rewritten only when the stroke changes.
    const AIM_POINTS=37,aimGeometry=new T.BufferGeometry();aimGeometry.setAttribute('position',new T.BufferAttribute(new Float32Array(AIM_POINTS*6),3));
    disposers.add(()=>aimGeometry.dispose());
    aimGeometry.setIndex(Array.from({length:AIM_POINTS-1},(_,i)=>[i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2]).flat());
    const aimMaterial=new T.MeshBasicMaterial({color:'#b7f1a4',depthTest:false,transparent:true,opacity:.85,side:T.DoubleSide});
    disposers.add(()=>aimMaterial.dispose());
    const aimLine=new T.Mesh(aimGeometry,aimMaterial);aimLine.renderOrder=3;aimLine.visible=false;aimLine.frustumCulled=false;scene.add(aimLine);
    const threatRing=new T.Mesh(new T.RingGeometry(.62,.8,48),new T.MeshBasicMaterial({color:'#e0533d',side:T.DoubleSide,forceSinglePass:true,transparent:true,opacity:.9,depthTest:false}));threatRing.rotation.x=-Math.PI/2;threatRing.renderOrder=3;threatRing.visible=false;scene.add(threatRing);
    const aimTarget=new T.Mesh(new T.RingGeometry(.4,.48,40),new T.MeshBasicMaterial({color:'#ffd17b',side:T.DoubleSide,forceSinglePass:true,transparent:true,opacity:.9,depthTest:false}));aimTarget.rotation.x=-Math.PI/2;aimTarget.renderOrder=3;aimTarget.visible=false;scene.add(aimTarget);
    const lessonDefender={x:DEFENDER.x,z:DEFENDER.z};let passerKick=0,passerFacing=PASSER_FACING,aimRevision=0,stroke:StrokePoint[]|null=null,strokePointer=-1,aimPrediction:LessonPrediction|null=null,aimRecord:AttemptRecord|null=null,lessonPass:AttemptRecord|null=null,replayReturn:LessonPhase='practice',lessonWorld:PuzzleWorld|null=null,lessonSim:{state:()=>PuzzleState;advance:(dt:number)=>void}|null=null,lessonCalled=0,lessonHold=0;
    const aimRay=new T.Raycaster(),aimPlane=new T.Plane(new T.Vector3(0,1,0),0),aimHit=new T.Vector3(),aimScreen=new T.Vector3();
    const showAim=(prediction:LessonPrediction|null)=>{aimPrediction=prediction;aimRevision++;
      if(!prediction){aimLine.visible=threatRing.visible=aimTarget.visible=false;return;}
      const a=aimGeometry.attributes.position.array as Float32Array,path=prediction.path;
      for(let i=0;i<AIM_POINTS;i++){const q=path[Math.min(i,path.length-1)],p0=path[Math.max(0,Math.min(i,path.length-1)-1)],p1=path[Math.min(path.length-1,i+1)];
        const tx=p1.x-p0.x,tz=p1.z-p0.z,l=Math.hypot(tx,tz)||1,w=.13*(1-.45*i/(AIM_POINTS-1)),nx=-tz/l*w,nz=tx/l*w,y=.05+fieldSurfaceHeight(q.x,q.z);
        a.set([q.x+nx,y,q.z+nz,q.x-nx,y,q.z-nz],i*6);}
      aimGeometry.attributes.position.needsUpdate=true;aimGeometry.computeBoundingSphere();
      const threat=prediction.threats.length>0;aimMaterial.color.set(threat?'#f1a06c':'#b7f1a4');aimLine.visible=true;
      threatRing.visible=threat;const end=path[path.length-1];aimTarget.position.set(end.x,.15+fieldSurfaceHeight(end.x,end.z),end.z);aimTarget.visible=true;};
    // Lane C's engine (lib/passPuzzle) owns stroke reading, prediction, the pass itself and the replay.
    const updateAim=()=>{const LE=lessonEngine(),kick=stroke&&lessonWorld&&LE?LE.readLessonStroke(stroke,lessonWorld):null;
      if(!kick||!lessonWorld||!LE){aimRecord=null;showAim(null);setAimStatus('none');return;}
      const prediction=LE.predictLessonPass(lessonWorld,kick);
      aimRecord={kick,prediction,receiver:{x:location.x,z:location.z},defender:{x:DEFENDER.x,z:DEFENDER.z},start:lessonWorld.snapshot(),inputs:[]};showAim(prediction);setAimStatus(prediction.threats.length||prediction.end==='intercept'?'threat':prediction.end==='receive'?'clear':'nobody');};
    const groundAt=(event:PointerEvent)=>{const r=renderer.domElement.getBoundingClientRect(),view=renderer.getViewport(new T.Vector4()),top=r.height-view.y-view.w;
      aimRay.setFromCamera(new T.Vector2((event.clientX-r.left-view.x)/view.z*2-1,1-(event.clientY-r.top-top)/view.w*2),camera);aimPlane.constant=-fieldSurfaceHeight(PASSER.x,PASSER.z);
      return aimRay.ray.intersectPlane(aimPlane,aimHit)?{x:aimHit.x,z:aimHit.z}:null;};
    const nearBallOnScreen=(event:PointerEvent)=>{const r=renderer.domElement.getBoundingClientRect();aimScreen.set(PASSER.x,fieldSurfaceHeight(PASSER.x,PASSER.z)+.2,PASSER.z).project(camera);return Math.hypot((aimScreen.x+1)/2*r.width+r.left-event.clientX,(1-aimScreen.y)/2*r.height+r.top-event.clientY)<=56;};
    const startLessonPass=(record:AttemptRecord)=>{const world=lessonWorld;if(!world||!world.kick(record.kick))return;record.inputs=world.inputs();lessonPass=record;lessonSim={state:()=>world.state,advance:dt=>world.step(dt)};lessonHold=0;stroke=null;strokePointer=-1;velocity.x=velocity.z=0;setPhase('passing');};
    const aimDown=(event:PointerEvent)=>{if(lessonRef.current!=='aim'||event.button>0)return;const p=groundAt(event);if(!p||!(strokeStartsAtBall(p)||nearBallOnScreen(event)))return;
      event.preventDefault();strokePointer=event.pointerId;try{renderer.domElement.setPointerCapture(event.pointerId);}catch{}stroke=[{x:PASSER.x,z:PASSER.z,t:event.timeStamp/1000}];updateAim();wakeLoop();};
    const aimMove=(event:PointerEvent)=>{if(event.pointerId!==strokePointer||!stroke||lessonRef.current!=='aim')return;const p=groundAt(event);if(!p)return;const last=stroke[stroke.length-1];if(Math.hypot(p.x-last.x,p.z-last.z)<.2)return;
      if(stroke.length>=64)stroke.splice(1,1);stroke.push({x:p.x,z:p.z,t:event.timeStamp/1000});updateAim();wakeLoop();};
    const aimUp=(event:PointerEvent)=>{if(event.pointerId!==strokePointer)return;strokePointer=-1;if(lessonRef.current==='aim'&&aimRecord)startLessonPass(aimRecord);else{stroke=null;updateAim();}wakeLoop();};
    renderer.domElement.addEventListener('pointerdown',aimDown);renderer.domElement.addEventListener('pointermove',aimMove);renderer.domElement.addEventListener('pointerup',aimUp);renderer.domElement.addEventListener('pointercancel',aimUp);
    disposers.add(()=>{renderer.domElement.removeEventListener('pointerdown',aimDown);renderer.domElement.removeEventListener('pointermove',aimMove);renderer.domElement.removeEventListener('pointerup',aimUp);renderer.domElement.removeEventListener('pointercancel',aimUp);});
    // Keyboard / switch access: preview a straight pass to the receiver, then play it.
    lessonAim.current={
      straight:()=>{if(lessonRef.current!=='aim')return;stroke=[{x:PASSER.x,z:PASSER.z,t:0},{x:location.x,z:location.z,t:.3}];updateAim();wakeLoop();},
      play:()=>{if(lessonRef.current==='aim'&&aimRecord)startLessonPass(aimRecord);wakeLoop();},
      cancel:()=>{if(lessonRef.current!=='aim')return;stroke=null;updateAim();setPhase('practice');wakeLoop();},
      replay:()=>{const last=passAttemptsRef.current.last;const LE=lessonEngine();if(!last||!LE||lessonRef.current==='replay'||lessonRef.current==='passing')return;replayReturn=lessonRef.current==='complete'?'complete':'practice';lessonPass=last;const run=LE.replayLessonPass(last.start,last.inputs,REPLAY_SPEED);lessonSim={state:()=>run.world.state,advance:dt=>{run.advance(dt);}};lessonHold=0;showAim(last.prediction);setPhase('replay');wakeLoop();},
    };
    disposers.add(()=>{lessonAim.current=null;});
    /* lastspot: the saved point checked on the REAL colliders (the island may have changed; the invisible boxes): free + on land + dry, else the nearest such point within 5 m; none -> the square */
    if(!lastSpot&&!departure)try{beacon('lastspot:square '+lastSpotWhy());}catch{}
    /* lastspot2: an invalid point falls back to TODAY's returning-player start (the jetpack arrival at the square, like every other fallback), not the square on foot; a first-ever session keeps its walk */
    const wetOrRail=(x:number,z:number)=>waterDepthAt(x,z)>0||!!trackPushOut(x,z,.5),startBad=(x:number,z:number)=>groundBlocked(x,z,world.obstacles,.5)||wetOrRail(x,z);let resumed=false,lastSpotJet=false;
    if(lastSpot&&!departure){const free=resolveStartSpot(sceneSpawn,startBad,LAST_SPOT_NUDGE_M);const to=free??INITIAL_SPAWN;resumed=!!free;beacon(free?`lastspot:start ${to.x.toFixed(1)},${to.z.toFixed(1)} ${lastSpotWhy()}`:'lastspot:square invalid');sceneSpawn.x=to.x;sceneSpawn.z=to.z;positionStore.publish(sceneSpawn);const zone=zoneAt(sceneSpawn.x,sceneSpawn.z);zoneRef.current=zone;setLocationZone(zone);
      if(!free&&!walkStartRef.current){lastSpotJet=true;rideRef.current='jetpack';previousRide='jetpack';setRideMode('jetpack');arrivalFacing=Math.atan2(16,33);player.root.rotation.y=arrivalFacing;}}
    /* lastspot: this device's last SAFE ground point (localStorage, never sent): offered each HUD tick (below), written <= every 5 s when it moved + on hidden / pagehide / unmount */
    const lastSpotSaver=createLastSpotSaver();let lastSpotX=NaN,lastSpotZ=NaN;{const flush=()=>lastSpotSaver.flush(),vis=()=>{if(document.visibilityState==='hidden')flush();};document.addEventListener('visibilitychange',vis);window.addEventListener('pagehide',flush);disposers.add(()=>{flush();document.removeEventListener('visibilitychange',vis);window.removeEventListener('pagehide',flush);});}
    if(publicWorldEnabled()){const spot=resumed?publicArrivalSpot(sceneSpawn.x,sceneSpawn.z,world.obstacles,Math.random,.5,{bad:startBad,maxR:LAST_SPOT_RING_M}):publicArrivalSpot(sceneSpawn.x,sceneSpawn.z,world.obstacles,Math.random,.5,{bad:wetOrRail});sceneSpawn.x=spot.x;sceneSpawn.z=spot.z;positionStore.publish(sceneSpawn);}lastSpotSaver.hold(sceneSpawn);/* lastspot2: a resume's ring is 1.5-2 m and passes the resume check itself (else the un-ringed point); every ring is dry + off the rails; the saver holds the arrival point (the record stays the pre-ring point until the player walks > 1 m) *//* public island: kids arrive on a 1.5-4 m ring, not inside each other (QA Nov 12 2026); since QA round 4 also out of a room door (two kids leaving the Museum together came out on exactly 160.2,188.1) */
    const location={...sceneSpawn},velocity={x:0,z:0},orb={x:sceneSpawn.x+.7,z:sceneSpawn.z,vx:0,vz:0};
    // Hover and taps answer only near the player and in sight (owner, Dec 31 2026): one table, one helper (lib/town/reach.ts).
    disposers.add(bindReach({at:()=>({x:location.x,y:player.root.position.y,z:location.z}),ground:fieldSurfaceHeight,solids:tagOccluderSolids(world.buildings),crosses:segmentHitsSolid}));
    yield;seg('volley');const volleyballGame=createVolleyballGame(scene,ballReactions);
    disposers.add(()=>volleyballGame.dispose());
    const truckReactions=createTruckReactions(scene);
    disposers.add(()=>truckReactions.dispose());
    const rideRamps:ReturnType<typeof planRideRamps>=(()=>{const paths=world.surfaceAreas.filter(area=>area.kind==='path'),computed=()=>[...planRideRamps(world.roads,world.obstacles,paths),...planRoofRamps(world.buildings)];/* town-bake (pb_town, lib/town/townBake.ts): the bake's ramps when they match what Town has here */
      const baked=lateAlways(103,-20)?null/* ?shore=1: the bake's ramps stand on the old ground */:townRamps({obstacles:world.obstacles.length,roads:world.roads.length,paths:paths.length,buildings:world.buildings.length});if(!baked)return computed();if(townBakeCheck())townCheck('ramps',computed(),baked);return baked;})(),rampVisuals=createRideRampVisuals(rideRamps),rampMotion=createRampMotion(rideRamps,world.obstacles,world.buildings,world.walls);scene.add(rampVisuals.root);
    disposers.add(()=>rampVisuals.dispose());
    yield;seg('traffic');const streetTraffic=createStreetTraffic(scene,world.obstacles,world.roads,rideRamps,world.signalHeads);
    // The Island Line's causeway crossing (train Phase 3): cars and trucks stop at the barrier while it is down.
    const causewayXing=TRAIN_CROSSINGS.findIndex(c=>c.id==='causeway'),causewayBarrier=causewayXing>=0?(()=>{const p=trackAt(TRAIN_CROSSINGS[causewayXing].s);const b={x:p.x,z:p.z,closed:false};streetTraffic.barriers.push(b);return b;})():null;
    disposers.add(()=>streetTraffic.dispose());
    // A kicked signal sways (propReactions): its lamps, drawn by the traffic's one instanced mesh, follow the head.
    {const lamps=streetTraffic.signals.lamps;if(lamps)world.signalHeads.forEach((h,i)=>propReactions.follow('signal',h.x,h.z,move=>lamps.sway(i,move)));}
    yield;seg('rooftop');const rooftop=createRooftopTravel([...world.buildings,...world.walkSurfaces],world.obstacles,location,world.roofObstacles,(x,z,from)=>Math.max(rampSurface(rideRamps,x,z),trainWalkHeight(x,z,from))/* Island Line: feet on the sleepers and crossing decks (trainLayout.ts) */,world.landingExclusions,world.canopies);CX.r=rooftop;Object.assign(rooftop,{soil:fieldSurfaceHeight,standing,drawn:{floor:drawnFloor,y:drawnY}/* ONE-ARM: the bare ground, and how far the player is drawn under it, for the camera */});CX.v=velocity;/* BOOST-2: the camera's velocity on every host (window.__fi2.velocity is dev-only) */
    /* stadium-fix7: every landing from the sky (the Land button, the parachute's aim and re-aim) asks the new bowl first (lag_stadium2: its rim / aisle / row, snapped and canLand-checked; null off the bowl), then the island's findLanding */
    const skyCanLand=(x:number,z:number)=>rooftop.canLand(x,z,Infinity),skyLanding=(x:number,z:number):{x:number;z:number}|null=>{const r=S2G()?.flight?.landAt?.(x,z,skyCanLand);return r?{x:r.x,z:r.z}:rooftop.findLanding(x,z);};
    let tunnelFadeO=0;const tunMove={x:0,z:0};const tunnelWalk=createTunnelWalk(),tunnelCam={x:0,y:0,z:0},tunnelLook={x:0,y:0,z:0},tunFollow={on:false,x:0,y:0,z:0};const tunnelFloorSample=(x:number,z:number)=>{const f=tunnelSpot(x,z);return TUNNEL_BED_Y+(f?floorAt(f.d):0);};let tunnelDizzy=0;/* the bump's dizzy-stars beat (s left) */const tunSaved={on:false,pose:false,cx:0,cy:0,hi:0,si:0,hr:0,hg:0,hb:0,sx:1,sy:1,sz:1,rz:0,py:0},tunWarm=new T.Color('#ffc27a');// Rail fixes: the Summit tunnel's walkways (lib/town/tunnelWalk.ts)
    // Landing from the sky (jetpack, parachute): canopies over open ground count (canopySurfaces.ts); the ground's view leaves them out.
    // Roof riding (lib/town/trainRoof.ts, Nov 24 2026): a moving train's roof is a floor from the sky (falls, parachute, the landing ring).
    const skyRoof={k:-1,x:0,u:0,y:0};
    // The trestle / bridge decks are walk + ride + landing surfaces (owner, Nov 24 2026; trainLayout.ts trestleDecks): registered once.
    for(const d of trestleDecks())disposers.add(registerLandableDeck(d));
    const skySurface=(x:number,z:number)=>{const g=rooftop.surface(x,z,Infinity);return world.trainRun?.roofAt(x,z,skyRoof)?Math.max(g,skyRoof.y):g;};
    // The floor under the rider's own height (the lighthouse gallery is a floor only from its own height: lighthouseGallery.ts),
    // for the ride's wheel pose; and the ball's floor, which sees the gallery at or just under the ball (plus one tick of a fast fall).
    const drawnGround=(x:number,z:number)=>drawnFloor(x,z,fieldSurfaceHeight(x,z));
    const riderFloor=(x:number,z:number)=>drawnFloor(x,z,rooftop.surface(x,z,rooftop.state.height));
    // The sea (Oct 15 2026): one 10 Hz depth probe (lib/town/water/waterDepth.ts), the wade/swim/splash state machine
    // (waterState.ts), the water test the walker's step reads (the shallows and the swim zone are walkable), and where the
    // ball waits on the sand (decision 3). Ride launches may end over splashable water (rooftopJump.ts canSplash).
    yield;seg('clearwin');const clearWin=createClearWindow(scene,()=>world.islandShore.field,conductor.on);// the clear water window over the shallows (lib/town/water/clearWindow.ts)
    const swimClear=createSwimClear(scene);// the swimmer's clear disc + seabed shadow + underwater body tint (lib/graphics/swimClear.ts)
    disposers.add(()=>{swimClear.dispose();clearWin.dispose();});
    /* QA Nov 14 2026: the park pond is painted on the island's ground (its bed is a flat disc just under the surface), so a diver
       under it is hidden by the ground itself and no see-through water can show them. While duck-diving in the pond a small teal
       pin (and a ring on the surface) marks where the kid is. One cone + one ring, hidden everywhere else. */
    const pondPinMat=new T.MeshBasicMaterial({color:'#81fbed',transparent:true,opacity:.95,depthWrite:false,toneMapped:false}),pondPinCone=new T.ConeGeometry(.28,.55,14),pondPinRingGeo=new T.RingGeometry(.55,.72,28);pondPinRingGeo.rotateX(-Math.PI/2);
    const pondPin=new T.Group();pondPin.name='pond-diver-pin';pondPin.visible=false;{const cone=new T.Mesh(pondPinCone,pondPinMat);cone.rotation.x=Math.PI;cone.position.y=1.6;const ring=new T.Mesh(pondPinRingGeo,pondPinMat);ring.position.y=.03;pondPin.add(cone,ring);}scene.add(pondPin);
    disposers.add(()=>{pondPin.removeFromParent();pondPinMat.dispose();pondPinCone.dispose();pondPinRingGeo.dispose();});
    let swimmingNow=()=>false;/* ?cave=1 (lib/cave/land.ts): inside, its floor is land and its pool is water; undefined without the switch */const CV=cave();const swimLand=(x:number,z:number)=>(CV?.land(x,z)??onLand(x,z))&&!(swimmingNow()&&swimDeckBlocked(x,z,WATER_LEVEL))&&!(swimmingNow()&&cafeDeckSwimWall(x,z))/* the Café by the Sea deck: a swimmer climbs out at its ladder only */;/* swimmers vs decks (trainLayout swimDeckBlocked): a high deck is not land to a swimmer */
    const waterProbe=createWaterProbe(CV?(x,z)=>CV.reach(x,z)??distanceToLand(x,z):distanceToLand,swimLand),water=createWaterState(waterProbe,()=>reduced,(x,z)=>{const f=world.islandShore.field;return f&&!CV?.here?clearBedDepthAt(f,x,z)+WATER_LEVEL-UW_SURFACE:Infinity;},(x,z)=>waterProbe.pond?pondDiveRoom(x,z):NaN/* the park pond (Nov 13 2026): its own dive bound, the deep middle only */,(x,z)=>{const f=world.islandShore.field;if(CV?.here)return NaN;if(!f)return -Infinity;const l=f.lift(x,z);return l>.02&&l<=.4?-.42+l:-Infinity;}/* Nov 25 2026: the drawn beach skirt while it stands over the water (waterState.ts WADE_SKIRT; lift is over islandShore's WATER_Y -0.42); decks, kerbs and rocks (over SHORE_HIGH 0.4) are not sand to wade on */),/* the dive keeps the body above the drawn seabed (Oct 19 2026, diving to a shore lost the diver in the bed) */waterWalk={allow:(x:number,z:number)=>waterProbe.allowed(x,z)&&!trainSwimBlocked(x,z)&&!cafeSwimBlocked(x,z)/* the Café by the Sea's posts *//* Island Line piers and sea wall (trainLayout.ts) */,speed:1};let swimEdgeHold=0,swimEdgeQuiet=0;swimmingNow=()=>water.inWater;
    /** The water surface the swimmer is in (Nov 13 2026): the sea's WATER_LEVEL, or the park pond's POND_Y (the probe's level): the
     *  splashes, ripples, drips, the swim clear disc and the camera's floor follow it. Set after each water step. */
    let waterY=WATER_LEVEL;
    // Water P1a (lib/town/water/sharks.ts): sharks circle a swimmer; the "Uh oh!" bubble, the sting, the lesson, a camera nudge.
    const sharkCircle=createSharkCircle(onLand,(x,z)=>{const f=world.islandShore.field;return f?clearBedDepthAt(f,x,z)+WATER_LEVEL-UW_SURFACE:Infinity;}/* the drawn seabed: orbiting sharks stay above it (Oct 20 2026) */),sharkHead=new T.Vector3();let sharkBubbleUntil=0;world.sharks.attend(sharkCircle);
    disposers.add(()=>world.sharks.attend(null));
    const sharkEvents=(se:SharkEvents)=>{if(se.ended)countSharksEscape();if(!se.started)return;countSharksCircle();sharkBubbleUntil=performance.now()+SHARK_BUBBLE_S*1000;
      playCues([['fi2-job-cue','sting',0]]);waterStore.set({sharkLesson:waterStore.get().sharkLesson+1});if(!reduced)water.state.shake=BELLY_SHAKE_TIME;};
    disposers.add(()=>waterStore.reset());
    rooftop.setSplashTest(canSplashDown);let splashSource:SplashSource='fall',launchFall=false,waterTintUntil=0,waterIdleWas=false;
    /** A scooter / bike / moped that splashed down (a ride launch into the sea): the swim state takes over and the ride is handed
     *  back on the first dry step (cheaper than parking it on the sand like the ball: nothing to draw, nothing to walk back to). */
    let rideBeforeWater:TravelMode|null=null,flyAfterDive=false;/* R / the jetpack while diving: surface first (quick), then launch */
    /** The splash-down sound: existing cues through the island sound's event channels (waterHud.ts SPLASH_CUES), the only timers
     *  the sea runs (≤ 5 short ones per splash, cleared on unmount). */
    const cueTimers=new Set<ReturnType<typeof setTimeout>>();
    disposers.add(()=>{for(const t of cueTimers)clearTimeout(t);cueTimers.clear();});
    const playCues=(cues:readonly (readonly [string,string,number])[])=>{for(const [event,detail,delay] of cues){if(!delay){document.dispatchEvent(new CustomEvent(event,{detail}));continue;}
      const t=setTimeout(()=>{cueTimers.delete(t);document.dispatchEvent(new CustomEvent(event,{detail}));},delay);cueTimers.add(t);}};
    const waterFxOn=()=>!(reduced||heat.staticAmbience||heat.governor.last.state==='slow')&&heat.tier<2;/* decorative ripples: the fishingLife gate */
    const splashInto=(source:SplashSource,height:number,canopy=false)=>{
      if(rideRef.current!=='walk'){if(rideRef.current!=='jetpack')rideBeforeWater=rideRef.current;rideRef.current='walk';setRideMode('walk');}// in the sea you swim; the ride comes back on the sand
      rowNow()?.beside?.(location);water.splashDown(location.x,location.z,source,Math.max(0,height-WATER_LEVEL),player.root.rotation.y,canopy);countSplashDown(source);
      if(!water.state.park){const p=rooftop.findLanding(location.x,location.z);if(p)water.state.park={x:p.x,z:p.z,y:rooftop.surface(p.x,p.z),yaw:player.root.rotation.y};}
      wakeLoop();};
    /** Fly up (user, Oct 15 2026): the jetpack takes off straight out of the water. A splash and a few drips from the ring pool,
     *  the swim ends (the ball rolls back to the feet on the next landing), the flight's climb starts from the water line. */
    const flyUp=()=>{if(!water.inWater||rideRef.current!=='walk'||!fuelStore.canUse('jetpack'))return false;// the silent check: the land fuel notice ("walk to a Konbini") hid SWIM_RIDE_NOTE from a swimmer (QA Oct 16 2026)
      if(water.diveActive){water.surfaceDive(true);flyAfterDive=true;return true;}// diving: ease up first (DIVE.quick), the water step launches at the surface
      if(caveHere()||!water.takeOff())return false;const x=location.x,z=location.z;ballEffects.splashDown(x,waterY,z,.6,reduced);
      playCues(SPLASH_CUES.feet);/* no land thud in the sea (Oct 15 2026) */rideBeforeWater=null;
      rooftop.reset(x,z,water.state.rootY);/* the climb begins from the water line (the ride change below reads this height) */
      rideSwapClickGuard.current=performance.now()+700;pendingRide.current=null;cancelLanding.current=true;rideRef.current='jetpack';setRideMode('jetpack');waterStore.set({inWater:false,swimming:false});wakeLoop();return true;};
    /** Oct 20 2026 (user: "R and the character/vehicle switcher must still take off with the jetpack inside the dive zone"): with fuel,
     *  leave the room at the buoy and fly up (flyUp's own splash and climb); without fuel the swim switcher's hint, nothing else. */
    const flyFromReef=()=>{if(!dive.diving||!water.inWater||rideRef.current!=='walk'||!fuelStore.canUse('jetpack'))return false;if(!dive.exitForFlight())return false;if(flyUp()){countDiveFly();return true;}return false;};
    waterActions.press=(id,phase)=>{if(!water.inWater)return;
      // Diving (water P2): the one action is Surface; the ride slot only answers with a hint.
      if(dive.diving){if(phase!=='tap')return;if(id==='swimride'){if(flyFromReef()){tapHaptic();sound.ui('click');}else fuelStore.say('No fuel',SWIM_RIDE_NOTE);}return;}
      if(id==='surface')return;
      // Riding a manta / the whale shark (water P1b): the one action is Let go; the ride slot only answers with a hint.
      if(animalRides.riding){if(phase!=='tap')return;if(id==='letgo'){rideEnded(animalRides.letGo('off'));tapHaptic();sound.ui('click');}else if(id==='swimride')fuelStore.say('Hanging on',RIDING_NOTE);return;}
      // The ride switcher (user, Oct 15 2026: swimming and the jetpack only): a tap flies up when fuel allows, else the hint.
      if(id==='swimride'){if(phase!=='tap')return;if(flyUp()){tapHaptic();sound.ui('click');}else fuelStore.say('No fuel',SWIM_RIDE_NOTE);return;}
      if(id==='dive'&&phase==='tap'&&SAND.d?.())return;// the big sea first: everywhere one swims (owner, Dec 25 2026)
      if(id==='dive'&&phase==='tap'&&!water.diveActive&&!water.canDive()){if(water.state.phase==='swim'||water.state.phase==='wade')fuelStore.say('Too shallow',DIVE_SHALLOW_NOTE);return;}// greyed Dive answers with a hint
      if(id==='dive'&&phase==='tap'&&!water.diveActive&&!dive.session.duckReady){fuelStore.say('Catch your breath','Float a moment, then dive again.');return;}// one breath for both dives (diveSession.ts DUCK_DRAIN)
      if(id!=='letgo'&&water.press(id,phase)){if(phase!=='up'){tapHaptic();sound.ui('click');}wakeLoop();}};
    disposers.add(()=>{waterActions.press=()=>{};});
    /** Space / 1 = Sprint (hold), Q / J / 2 = Dive / Surface (tap), E / R / 3 = the ride switcher while in the sea. */
    const waterKey=(e:KeyboardEvent,down:boolean)=>{if(!water.inWater||fieldMenu.current||lessonRef.current)return false;const id=waterKeyAction(e.code,e.key);if(!id)return false;e.preventDefault();
      if(animalRides.riding){if(down&&!e.repeat&&id!=='dive')waterActions.press('letgo','tap');return true;}if(id==='swimride'&&ridePromptShown){if(down&&!e.repeat)grabRide();return true;}/* water P1b: Let go / Hang on! */if(id==='swimride'&&dive.promptShown&&e.key.toLowerCase()==='e'){if(down&&!e.repeat)diveActions.current();return true;}/* water P2: E dives at a zone's buoy; R (and the switcher) is ALWAYS the jetpack take-off (water audit P0) */
      if(id==='swimfast'){if(down&&!e.repeat)waterActions.press(id,'down');else if(!down)waterActions.press(id,'up');}else if(down&&!e.repeat)waterActions.press(id,'tap');return true;};
    // Water P1b (lib/town/water/animalRides.ts): hang on to a manta or the whale shark (the "island friends", never hooked by fishing).
    // The "Hang on!" proximity test runs at the probe's 10 Hz while swimming; a ride is a few scalars a frame and ends after one lap.
    // Open-sea whale sharks and rays (openSeaLife.ts, lib/town/seaLifeAreas.ts, Oct 20 2026): ridable friends like the island ones.
    yield;seg('opensea');const openSea=createOpenSeaLife(scene);
    disposers.add(()=>openSea.dispose());
    // The ray lesson (seaLifeAreas.ts RAY_LESSONS): once per ray kind per visit, the first time a swimmer spots that kind.
    const raysTaught=new Set<string>();let rayLessons=0;const reefHints=createReefHints();
    const /* Dec 24 2026 (owner: you ride your own vehicles under water now): no animal offers a ride any more, so no Hang on! prompt; they only swim */animalRides=createAnimalRides(()=>[]),ridePromptPoint={x:0,z:0,yaw:0},rideSteer={x:0,z:0},dartPoint={x:0,z:0,yaw:0},ridePromptV=new T.Vector3();let ridePromptShown=false,ridePromptKind='',rideSeat=0;/* 0..1: the rider's root lifted onto the animal's back (RIDE_SEAT_LIFT, eased at RIDE_RISE) */
    disposers.add(()=>{if(animalRides.riding)animalRides.letGo('gone');});
    // The ride's sound (islandSound.ts rideCue): a rushing-water bed while held; Let go / the lap's end swells it as the animal darts off.
    const rideSound=(cue:'ride-start'|'ride-stop'|'ride-dart',gain=1)=>document.dispatchEvent(new CustomEvent('fi2-job-cue',{detail:{cue,gain}}));
    const rideEnded=(re:RideEvents)=>{if(!re.ended)return;if(re.ended==='lap'||re.ended==='time')countRideLap();else if(re.ended==='off'||re.ended==='shore')countRideOff();rideSound(re.ended==='gone'?'ride-stop':'ride-dart');
      // The dismount: a little splash from the ring pool and the feet-first cue; the swimmer glides on a little, treading water.
      ballEffects.splashDown(re.x,WATER_LEVEL,re.z,RIDE_DISMOUNT_SPLASH,reduced);playCues(SPLASH_CUES.feet);
      velocity.x=Math.sin(re.yaw)*re.speed*RIDE_DISMOUNT_CARRY;velocity.z=Math.cos(re.yaw)*re.speed*RIDE_DISMOUNT_CARRY;waterStore.set({riding:false});wakeLoop();};
    const grabRide=()=>{if(water.state.phase!=='swim'||animalRides.riding)return false;const re=animalRides.grab(Math.hypot(velocity.x,velocity.z),location.x,location.z,player.root.rotation.y);/* glides from here onto the seat */if(!re.grabbed)return false;
      countRideStart(re.grabbed);water.state.fast=false;water.surfaceDive();if(re.grabbed==='whale'&&openSea.owns(animalRides.state.riding))countOpenSeaWhaleRide();/* a grab while diving eases back up */tapHaptic();sound.ui('click');playCues(SPLASH_CUES.feet);rideSound('ride-start',re.grabbed==='whale'?.8:1);
      waterStore.set({riding:true,rideLesson:waterStore.get().rideLesson+1});wakeLoop();
      try{if(!localStorage.getItem('fi2-ride-steer-hint-v1')){localStorage.setItem('fi2-ride-steer-hint-v1','1');fuelStore.say('Steer with the stick','Push the stick to turn. Tap Let go to swim again.');}}catch{}return true;};
    rideActions.current=()=>{grabRide();};
    disposers.add(()=>{rideActions.current=()=>{};});
    // The lighthouse ladder (lib/town/lighthouseLadder.ts, run inside rooftop.update): its pose, the prompt, sounds and the ride note.
    const ladderPose=createTrickPose(),ladderPromptV=new T.Vector3();const ladderSeen={rungs:0,slides:0,landed:0,ride:0};let ladderNoteAt=-1e9,ladderPromptDown=false;
    ladderActions.current=()=>{rooftop.ladder.request();tapHaptic();sound.ui('click');};
    // West Stadium (stadiumSit.ts): Sit snaps to the nearest free seat (facing the pitch); Stand up / the stick / a ride gets up.
    /* DRIP FC Stadium soundscape (Nov 13 2026, lib/audio/stadiumSound.ts): murmur, rumble, roar and the crowd's songs, following stadiumMood; the music crossfades by distance; a goal near the bowl roars, shakes the camera a little (never flying or under reduced motion) and buzzes */const stadiumAudio=createStadiumSound(sound.stadiumHost()),stadiumShake=createStadiumShake(),stadiumFrame:StadiumSoundFrame={x:0,z:0,h:0,rx:1,rz:0,lite:false,mood:stadiumMood()};disposers.add(()=>stadiumAudio.dispose());/* ?shore=1: the sea is heard on the land, the stadium less through its walls */let seaSound:import('@/lib/audio/seaAmbience').SeaAmbience|null=null,seaGone=false;const seaFrame={x:0,z:0,h:0,rx:1,rz:0,swimming:false};if(shoreOn()){stadiumFrame.walls=true;void import('@/lib/audio/seaAmbience').then(m=>{if(!seaGone)seaSound=m.createSeaAmbience(sound.seaHost(),(x,z)=>distanceToShelfLand(x,z)>1);},()=>{});disposers.add(()=>{seaGone=true;seaSound?.dispose();});}
    const stadiumSit=createStadiumSit({parent:scene/* stadium-S1b: with lag_stadium2 the crowd, screen and feed follow the switched STADIUM onto the new lower deck */,wake:()=>wakeLoopRef.current(),phone:quality.phone,moved:seat=>{location.x=seat.x;location.z=seat.z;rooftop.reset(seat.x,seat.z,seat.y);velocity.x=velocity.z=0;player.root.rotation.y=seat.yaw;},toast:text=>showSeatNote(text),goal:()=>{if(!stadiumAudio.ready)sound.match('crowd',1);const rm=window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(stadiumShake.trigger({reduced:rm,flying:rideRef.current==='jetpack',presence:stadiumAudio.presence}))wakeLoopRef.current();if(stadiumAudio.presence>=.5)goalBuzz(navigator,rm);}});disposers.add(()=>stadiumSit.dispose());arrivePorts({renderer,scene,camera});disposers.add(()=>arrivePorts(null));/* phase 3b: the crowd (one instanced draw near the stadium) and the goal cheer */const stadiumMatch=games.entries.find(e=>e.venue.id==='stadium')??null;/* DRIP FC Stadium media + public viewing (stadiumMedia.ts): camera heads, shutter glints, viewing extras; hidden beyond 150 m */const stadiumMedia=createStadiumMedia(scene,quality.phone);disposers.add(()=>stadiumMedia.dispose());let stadiumMediaAt=0;
    /* Café by the Sea view seat (cafeSeat.ts, Nov 25 2026): Sit on the bench facing Summit Isle; the camera eases to the sea view */const cafeSeat=createCafeSeat({wake:()=>wakeLoopRef.current(),note:text=>showSeatNote(text)});
    cafeSeatActions.current=()=>{const seat=cafeSeat.press(window.matchMedia('(prefers-reduced-motion: reduce)').matches);if(seat){location.x=seat.x;location.z=seat.z;rooftop.reset(seat.x,seat.z,seat.y);velocity.x=velocity.z=0;player.root.rotation.y=seat.yaw;}tapHaptic();sound.ui('click');};
    stadiumSitActions.current=()=>{const seat=stadiumSit.press(window.matchMedia('(prefers-reduced-motion: reduce)').matches);if(seat){location.x=seat.x;location.z=seat.z;rooftop.reset(seat.x,seat.z,seat.y);velocity.x=velocity.z=0;player.root.rotation.y=seat.yaw;}tapHaptic();sound.ui('click');};
    yield;seg('npcs');const islandNpcs=createIslandNpcs(scene,{isWalkable:(x,z)=>rooftop.canLand(x,z)&&Math.abs(rooftop.surface(x,z)-fieldSurfaceHeight(x,z))<.2&&!world.roads.some(road=>Math.abs(x-road.x)<road.w/2+.4&&Math.abs(z-road.z)<road.d/2+.4),heightAt:fieldSurfaceHeight},ballReactions,flOn('npcs')?{from:sceneSpawn,nearM:FL_NEAR_M}:undefined,townBakeCheck()?null:townNpcPlan(NPC_DIALOGUES));const townNpcCheck=townBakeCheck()?()=>townCheckNpc(NPC_DIALOGUES,islandNpcs.plan(),islandNpcs.entries.map(e=>e.nIndex)):null;townNpcCheck?.();if(townNpcCheck)(window as unknown as {__townCheckNpc?:unknown}).__townCheckNpc=townNpcCheck;/* town-bake: &pb_town=check computes as today and compares (also after the far fill: window.__townCheckNpc()) */let npcFillDone=islandNpcs.farLeft()>0?flDefer():null;/* fastload-1 fl_npcs: far plain townsfolk arrive after frame 0 (below, in the loop) */
    disposers.add(()=>islandNpcs.dispose());
    islandNpcs.setTagOcclusion(createTagOcclusion(tagOccluderSolids(world.buildings)));// name tags hide behind buildings and the stadium (owner shot 139)
    shadowVisibility.addDynamicRoots([islandNpcs.root,streetTraffic.root]);npcShadows.addRoots([islandNpcs.root]);
    // Heat audit Sep 30 2026 ("only what's in view"): for each render, hide static chunks and units whose sun-swept volume misses the view (pixel-identical).
    // Both looks (owner Nov 28 2026: "only the field and not island"): the watch / quiz view draws only the watched pitch on its own
    // lawn tile (lib/graphics/lessonIsolation.ts, lib/town/lessonSurround.ts).
    yield;seg('lesson');const lessonIsolation=createLessonIsolation(scene,renderer);
    const viewGate=createViewGate(renderer,scene,sun);viewGate.addUnitRoots([islandNpcs.root,streetTraffic.root,coinHunt.root]);
    disposers.add(()=>viewGate.dispose());disposers.add(()=>lessonIsolation.dispose());
    // Emotes (user, Oct 22 2026): the Emote button is always on the island. A pick plays on you (pose + 1.5 s bubble), goes to friends
    // while a party is live, and wakes the nearest free townsperson within 5 m (lib/town/emoteReact.ts, islandNpcs.react).
    /* ambient NPC thoughts + banter (Nov 1 2026, lib/town/npcChatter.ts): local only, authored lines, seeded per day; 5 Hz scan, 2 pooled sprites */const npcChatter=createNpcChatter(withScoreFanBubbles(THOUGHTS),Math.floor(Date.now()/864e5)),chatterOut=createChatterOut(),chatterBubbles=createChatterBubbles(scene),chatFrustum=new T.Frustum(),chatMat=new T.Matrix4(),chatSphere=new T.Sphere(new T.Vector3(),1.2),chatIn={x:0,y:0,z:0,speed:0,canTrigger:false,blocked:true,quiet:false,tier:0,saver:false},chatView={stale:true},chatOnScreen=(a:ChatterActor)=>{if(chatView.stale){chatView.stale=false;chatMat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);chatFrustum.setFromProjectionMatrix(chatMat);}chatSphere.center.set(a.position.x,a.position.y+1.6,a.position.z);return chatFrustum.intersectsSphere(chatSphere);};
    disposers.add(()=>chatterBubbles.dispose());
    const emoteBubbles=createEmoteBubbles(scene),emoteFx={kind:-1,age:0,v:-1,dur:EMOTE_SECONDS},hfBag=createHighFiveBag(),hfSkill={type:'highFive' as 'highFive'|'fistBump',progress:0,side:1 as -1|1},hfPt={x:0,y:0,z:0},npcCool=new Map<string,number>(),emoteCands:EmoteCandidate[]=[],emoteFacing={x:0,z:1};let onRideNow=false,emoteRide:string='walk',emoteYaw=0,emoteSteer=0,emoteYaw0=0;let passOnBall=false,ballSay=0;/* the ONE ball (`ball`, the player's own) is driven by Pass it / Juggle with me: no second ball mesh exists */const passOut=createPassBallOut(),NOPASS:Partial<PlayerMotion>={},PASSM:Partial<PlayerMotion>={},passAir={x:0,y:0,z:0},passFeet={x:0,y:0,z:0},passPartnerFeet={x:0,y:0,z:0};let passAirOn=false;let emoteNpc:(typeof islandNpcs.entries)[number]|null=null;
    disposers.add(()=>emoteBubbles.dispose());
    // Emote contexts (user, Oct 22 2026; lib/town/emoteContexts.ts): FLYING (only beside a flying friend) and SWIMMING sets. Visual only: `flour` is added to the rig after the pose each frame.
    const ctxFx={script:null as CtxScript|null,side:1 as -1|1,friendD:-1,rip:0},flour:Flourish={roll:0,pitch:0,yaw:0,lift:0,ripple:0},friendFly={x:0,y:0,z:0};const ctxOn=()=>ctxFx.script!==null&&emoteFx.kind>=0;
    // Moving emotes (user, Oct 22 2026; lib/town/moveEmotes.ts): while you walk / run the wheel shows ten emotes layered on the walk cycle. Separate from emoteFx: they never stop you, never zoom (only the eased nudge), and end on a ride / menu / job / lesson / room.
    const moveFx={s:null as MoveScript|null,v:0,age:0,end:0,hit:false,why:'',npc:null as (typeof islandNpcs.entries)[number]|null},moveWheelState={on:false},moveNudge=createMoveNudge();
    // The Emote button shows only when there is someone to emote with (user, Oct 22 2026): a townsperson that would answer within 9 m (skaters, jugglers, seated, field players included) or a party friend within 40 m; flying / swimming need a flying / swimming friend. Computed at ~4 Hz, no allocation but the friends iterator.
    const reach={at:0},refuse={id:'',bag:createRefusalBag(),cool:new Map<string,number>(),list:[] as FieldCandidate[]},ixText={line:'',start:5};
    // Everyone PLAYING refuses emotes with one grumpy bubble (owner, Oct 23 2026): the volleyball rally, the coaches' wall practice and the live football matches.
    // Pooled candidates (no per-scan allocations past the first); scanned at ~4 Hz for the button and once per press.
    const fieldPool:FieldCandidate[]=[],refPos={x:0,y:0,z:0};
    const fieldPut=(id:string,x:number,y:number,z:number)=>{const n=refuse.list.length;let c=fieldPool[n];if(!c){c={id,x,y,z,cooldownUntil:0};fieldPool[n]=c;}c.id=id;c.x=x;c.y=y;c.z=z;c.cooldownUntil=refuse.cool.get(id)??0;refuse.list.push(c);};
    const fieldScan=()=>{refuse.list.length=0;if(volleyballGame.root.visible)for(const v of volleyballGame.entries)fieldPut(v.id,v.position.x,v.position.y,v.position.z);
      if(coachPractice.root.visible)for(const c of coachPractice.entries)fieldPut(c.id,c.position.x,c.position.y,c.position.z);
      for(const g of games.entries){if(!g.root.visible)continue;for(const [pid,rig] of g.rigs){if(!rig.root.visible)continue;const ud=rig.root.userData;fieldPut(ud.fieldKey??=('field:'+g.venue.id+':'+pid),rig.root.position.x,rig.root.position.y,rig.root.position.z);}}return refuse.list;};
    const refuseAt=(fid:string,now:number)=>{const c=refuse.list.find(q=>q.id===fid);if(!c)return null;refuse.id=fid;refuse.cool.set(fid,now+FIELD_COOLDOWN);emoteBubbles.showText(refuse.bag.next(),2.6,c.x,c.y+2.5,c.z);refPos.x=c.x;refPos.y=c.y;refPos.z=c.z;return refPos;};
    const emoteReachTick=(nowS:number)=>{if(nowS-reach.at<.25)return;reach.at=nowS;const me=player.root.position,fl=isFlying(rideRef.current,jetActions.state.phase),sw=!fl&&water.swimming&&!dive.diving&&!animalRides.riding;
      // The button shows only when someone is IN FRONT of the player (owner, Oct 22 2026: "when not facing anyone, let's not show the emotes"): within about 75 degrees of where the player faces (or right beside them).
      const faceX=Math.sin(player.root.rotation.y),faceZ=Math.cos(player.root.rotation.y),facing=(x:number,z:number)=>{const dx=x-me.x,dz=z-me.z,d=Math.hypot(dx,dz);return d<1.6||dx*faceX+dz*faceZ>=d*.26;};
      let fF=false,fS=false,fN=false;for(const f of friendsNow()){if(Math.hypot(f.x-me.x,f.y-me.y,f.z-me.z)>FLY_RANGE)continue;if(!facing(f.x,f.z)&&!modeIsFlying(f.mode)&&!modeIsSwimming(f.mode))continue;fN=true;if(modeIsFlying(f.mode))fF=true;else if(modeIsSwimming(f.mode))fS=true;}
      let npcNear=false,bestD=Infinity,bestE:(typeof islandNpcs.entries)[number]|null=null,fieldD=Infinity;
      if(!fl&&!sw){if(islandNpcs.root.visible)for(const e of islandNpcs.entries){if(!e.rig.root.visible||e.stunned||e.definition.pose==='lie'||Math.abs(e.position.y-me.y)>4||e.sm&&!seatPickable(e.sm))continue;const d=Math.hypot(e.position.x-me.x,e.position.z-me.z);if(d<=EMOTE_RANGE&&facing(e.position.x,e.position.z)){npcNear=true;if(d<bestD){bestD=d;bestE=e;}}}
        for(const c of fieldScan()){const d=Math.hypot(c.x-me.x,c.z-me.z);if(d<=EMOTE_RANGE&&Math.abs(me.y-c.y)<=4&&facing(c.x,c.z)){npcNear=true;if(d<fieldD)fieldD=d;}}}
      const kind=bestE&&bestD<fieldD?npcSetFor(npcEmoteClass(bestE.definition),rideRef.current):'';
      moveWheelState.on=moveWheelOn(moveWheelState.on,{speed:Math.hypot(velocity.x,velocity.z),ride:rideRef.current,flying:fl,swimming:sw||water.inWater,inJob:jobFrame!==NO_JOB_FRAME});
      let askBlocked=false;if(party&&emoteAsk&&emoteAsk.supported&&fN){const ai=party.nearestAskable(me.x,me.y,me.z,EMOTE_ASK.rangeM);askBlocked=ai>=0&&emoteAsk.state(ai)==='blocked';}
      emoteCtxStore.set({flying:fl,friendFlyingNear:fl&&fF,swimming:sw,friendSwimmingNear:sw&&fS,friendNear:fN,npcNear:npcNear||!!CV?.dry?.state.active&&!water.inWater/* ?cave=1: the cave itself answers */,npcKind:kind,askBlocked,moving:moveWheelState.on});};
    islandNpcs.setSparkHook(emoteBubbles.spark);
    // Ride emotes v2 (owner, Oct 22 2026: "don't have them ride away. it's impacting the zoom ... create emotes using the different bike, scooter,
    // and moped types"): on a scooter, bike or moped the wheel shows Wave + five IN-PLACE tricks for that vehicle (lib/town/rideEmotes.ts). A rolling
    // ride first brakes (brakeSeconds: 0.4-0.8 s, about a metre, speed easing to zero), then the trick plays on the spot as a pose of the rider and the
    // vehicle (no travel, no steering: the root stays inside EMOTE_BOUNDS.rootRadius) and control comes straight back. Real input, a dismount, water,
    // a crash, traffic or a blocked stop ends it at once. Friends see the same trick on their rig (its wire value + their ride mode).
    const RIDE_PAIR_GAP={min:2.4,max:3},rideStop={x:0,y:0,z:0};
    const rideScript={s:null as RideScript|null,age:0,brake:0,v0:0,dx:0,dz:0,rideWas:'walk',cue:0,armFrom:0,why:'',on:false,pose:new Float32Array(RT_CH),off:{x:0,y:0,z:0}};
    const endRideScript=(cancelCam:boolean)=>{if(!rideScript.s)return;rideScript.s=null;rideScript.on=false;rideScript.pose.fill(0);input.current.x=input.current.z=0;rideScript.armFrom=0;if(cancelCam){emoteFx.kind=-1;if(emoteNpc)emoteNpc.fx.kind=-1;emoteCam.cancel();}};
    const rideCue=(c:RideCue)=>{if(c==='horn')sound.honk();else if(c==='rev')sound.boost('forward');else{playCues([['fi2-job-cue','sting',0]]);if(!reduced){const me=player.root.position,y=player.root.rotation.y;emoteBubbles.spark(me.x+Math.sin(y)*.55,me.y+1.45,me.z+Math.cos(y)*.55);}}};
    const rideScriptStep=(dt:number)=>{const r=rideScript,sc=r.s;if(!sc)return;
      r.age+=dt;const braking=r.age<r.brake;
      const stop=rideScriptStop({age:r.age,seconds:r.brake+sc.seconds,realInput:joystickPointer.current!==null||keys.size>0,rideNow:rideRef.current,rideWas:r.rideWas,
        blockedAhead:braking&&groundBlocked(location.x+r.dx*1.2,location.z+r.dz*1.2,world.obstacles,.9),
        trafficNear:streetTraffic.cars.some(c=>c.group.visible&&Math.hypot(c.group.position.x-location.x,c.group.position.z-location.z)<10),water:water.inWater,
        crashed:rampMotion.state.phase!=='idle'||rooftop.state.falling||streetTraffic.rider.index>=0||rooftop.state.recovery>0});
      if(stop){r.why=stop+'@'+r.age.toFixed(1);endRideScript(stop!=='done');return;}
      input.current.x=input.current.z=0;const v=braking?brakeSpeed(r.v0,r.brake,r.age):0;velocity.x=r.dx*v;velocity.z=r.dz*v;/* brake to a stop, then hold still: the trick never travels */
      const ta=r.age-r.brake;r.on=ta>=0;if(!r.on){r.pose.fill(0);return;}
      while(r.cue<sc.cues.length&&ta>=sc.cues[r.cue].at)rideCue(sc.cues[r.cue++].cue);
      sampleRideTrick(sc.emote,ta,r.pose);};
    // A SEATED townsperson (bench / towel) stands up first (lib/town/npcStandUp.ts): the picked emote waits until she is standing in front of the seat, then plays as usual; she sits back down afterwards (20 s before she can be asked again).
    const standArm={on:false,fire:false,pick:0,id:'',t:0};
    /** A moving emote: plays on you over the walk / run (no velocity, no input, no zoom), goes to friends as its wire value, and the townsperson you pass answers on its route (a seated one turns its head and waves; a field player says "not now"). */
    const startMove=(pickIn:number)=>{const ms=moveScriptFor(pickIn);if(!ms)return;
      if(rideRef.current!=='walk'||isFlying(rideRef.current,jetActions.state.phase)||water.swimming||water.inWater||jobFrame!==NO_JOB_FRAME||lessonRef.current||learningFormat.current)return;
      if(emoteFx.kind>=0){emoteFx.kind=-1;endBallEmote();if(emoteNpc)emoteNpc.fx.kind=-1;emoteCam.cancel();}if(rideScript.s)endRideScript(false);standArm.on=false;emoteNpc=null;if(moveFx.s)endMove(true);
      moveFx.s=ms;moveFx.v=pickMoveVariant(ms.emote,MOVE_ROLE.Self);moveFx.age=0;moveFx.end=ms.seconds;moveFx.hit=false;moveFx.why='';emoteBubbles.show(0,ms.emote,ms.seconds);
      const toParty=multiplayerEnabled()&&partyConnection().status==='live';if(toParty){const conn=partyConnection();conn.sendEmote(ms.wire as Parameters<typeof conn.sendEmote>[0]);}
      const now=performance.now()/1000,me=player.root.position;emoteCands.length=0;buildEmoteCands(now);emoteFacing.x=Math.sin(player.root.rotation.y);emoteFacing.z=Math.cos(player.root.rotation.y);
      let id=pickEmoteNpc(emoteCands,{x:me.x,y:me.y,z:me.z},now,undefined,emoteFacing),refused=false;
      fieldScan();
      {const fp=pickFieldPlayer(refuse.list,{x:me.x,y:me.y,z:me.z},now),fe=id?islandNpcs.entries.find(q=>q.id===id):undefined;if(fp&&fieldWins(fp.d,fe?Math.hypot(fe.position.x-me.x,fe.position.z-me.z):-1)){id=null;if(refuseAt(fp.id,now))refused=true;}}
      if(id){const se=islandNpcs.entries.find(q=>q.id===id),seated=!!(se&&se.sm&&se.sm.state==='seated'),n=islandNpcs.passBy(id,ms.emote,reduced,seated);if(n){moveFx.npc=n;npcCool.set(id,now+ms.seconds+NPC_COOLDOWN_SECONDS);emoteBubbles.show(1,seated?EMOTE.Wave:ms.npcBubble,Math.min(ms.seconds,2.6));}}
      countEmote({wire:pickIn,ctx:'walk',npc:!!moveFx.npc,party:toParty,refused});countEmoteVariant('move',moveVariantIndex(ms.emote,moveFx.v));// analytics: counts only (lib/analytics/emoteEvents.ts)
    };
    const endMove=(cut:boolean)=>{const n=moveFx.npc;if(cut&&n&&n.mx)n.mx.age=n.mx.a.seconds;/* its answer ends next frame, its speed restored */moveFx.s=null;moveFx.npc=null;};
    /** Every frame: age the moving emote; stopping only shortens it (it eases out), a ride / flight / water / job / lesson / menu / room ends it. The run-by five sparks at the slap. */
    const moveStep=(dt:number,menu:boolean)=>{const m=moveFx,ms=m.s;if(!ms)return;const sp=Math.hypot(velocity.x,velocity.z);m.age+=dt;m.end=moveEndAfter(m.age,m.end,sp);
      const why=moveEmoteStop({age:m.age,end:m.end,ride:rideRef.current,flying:isFlying(rideRef.current,jetActions.state.phase),swimming:water.swimming||water.inWater,inJob:jobFrame!==NO_JOB_FRAME,lesson:!!lessonRef.current||!!fieldMenu.current||!!learningFormat.current,menuOpen:menu||moveUiOpen.current||!!(mapRef.current||settingsRef.current||vending.zooming),room:dive.diving||animalRides.riding||zipline.active||streetTraffic.rider.index>=0});
      if(why){m.why=why;endMove(why!=='done');return;}
      if(ms.hitAt>=0&&!m.hit&&m.age>=ms.hitAt){m.hit=true;if(!reduced){const me=player.root.position,n=m.npc,y=player.root.rotation.y;if(n)emoteBubbles.spark((me.x+n.position.x)/2,(me.y+n.position.y)/2+1.75,(me.z+n.position.z)/2);else emoteBubbles.spark(me.x-Math.cos(y)*.6+Math.sin(y)*.3,me.y+1.85,me.z+Math.sin(y)*.6+Math.cos(y)*.3);}}};
    const buildEmoteCands=(now:number)=>{for(const e of islandNpcs.entries)emoteCands.push({id:e.id,x:e.position.x,y:e.position.y,z:e.position.z,busy:npcBusy({travel:e.definition.travel,pose:e.definition.pose,visible:e.rig.root.visible&&islandNpcs.root.visible,stunned:e.stunned,freestyle:Boolean(e.freestyle)})||(e.sm?!seatPickable(e.sm):false),cooldownUntil:Math.max(npcCool.get(e.id)??0,e.sm&&e.sm.cool>0?now+e.sm.cool:0)});};
    // Two-ball duets with a party friend (owner, Oct 23 2026; relay v1.4): asked first, played only after the friend's Join (lib/multiplayer/emoteAsk.ts,
    // lib/town/emoteDuet.ts). duetFire / askBypass: the handler below is re-entered for an accepted duet (no ask, no townsperson, no C.Emote) or for the
    // solo emote after a No / no answer / an old relay.
    let duetFire=false,askBypass=false;const duet={on:false,role:0,friend:-1,emote:0,seed:0,npc:null as (typeof islandNpcs.entries)[number]|null,line:''},npcDuetPose={x:0,y:0,z:0,mode:0},duetNext={role:0,friend:-1,emote:0,seed:0},duetOut=createDuetOut(),duetA={x:0,y:0,z:0},duetB={x:0,y:0,z:0},duetCam={x:0,y:0,z:0},duetAt0={x:0,z:0,fx:0,fz:0,set:false};
    /** One duet frame: both bodies and both balls from the shared routine; my ball is THE ball. Ends when the friend is gone, off their feet, or moved away. */
    /** The duet partner's feet: a party friend's drawn pose, or the ball townsperson (a juggler) holding still; null = gone. */
    const duetPartner=()=>{const n=duet.npc;if(!n)return friendAt(duet.friend);if(!n.rig.root.visible||n.stunned||n.fx.kind<0)return null;npcDuetPose.x=n.position.x;npcDuetPose.y=n.position.y;npcDuetPose.z=n.position.z;return npcDuetPose;};
    const duetStep=():boolean=>{const fp=duetPartner(),me=player.root.position;
      if(emoteFx.age<.05)duetAt0.set=false;
      if(fp&&!duetAt0.set){duetAt0.set=true;duetAt0.x=me.x;duetAt0.z=me.z;duetAt0.fx=fp.x;duetAt0.fz=fp.z;}
      if(!fp||!(fp.mode===0||fp.mode===1||fp.mode===13)||Math.hypot(fp.x-duetAt0.fx,fp.z-duetAt0.fz)>1.5){emoteFx.kind=-1;endBallEmote();emoteCam.cancel();return true;}
      const mine=duet.role===0?duetA:duetB,theirs=duet.role===0?duetB:duetA;mine.x=me.x;mine.y=me.y;mine.z=me.z;theirs.x=fp.x;theirs.y=fp.y;theirs.z=fp.z;
      duetAt(duet.emote,duet.seed,emoteFx.age,duetA,duetB,duetOut);const b=duetOut.balls[duet.role];passOut.x=b.x;passOut.y=b.y;passOut.z=b.z;passOnBall=true;
      if(duet.npc){/* the townsperson's half: its body and its OWN ball (drawn on its freestyle ball mesh) */const n=duet.npc,nb=duetOut.balls[1-duet.role];n.pass=reduced?null:duetOut.actors[1-duet.role];n.passBall.x=nb.x;n.passBall.y=nb.y;n.passBall.z=nb.z;n.duetBall=n.passBall;}
      if(duetOut.sayN!==ballSay){ballSay=duetOut.sayN;const say=duet.npc&&duet.line&&ballSay===1?duet.line:duetOut.say;if(say&&!reduced)emoteBubbles.showText(say,1.8,me.x,me.y+2.7,me.z);}/* a short football tip (a townsperson opens with its own line) */
      return true;};
    /** Pass it / Juggle with me near a party friend: send the ask (true = handled: asked, waiting, or blocked). False = play it as today (alone / a townsperson). */
    const askFriend=(pick:number):boolean=>{const ea=emoteAsk;if(!party||!ea||!ea.supported)return false;if(ea.pending)return true;/* one ask at a time */
      const me=player.root.position,id=party.nearestAskable(me.x,me.y,me.z,EMOTE_ASK.rangeM);if(id<0)return false;
      const st=ea.state(id);if(st==='blocked')return true;/* the wheel greys the button ("Try again in a bit"): never sends */if(st!=='ok')return false;/* the 20 s cooldown: it plays alone, as before */
      if(!ea.ask(id,pick as WireEmote))return false;
      emoteBubbles.show(0,pick,EMOTE_ASK.timeoutMs/1000);emoteBubbles.showText('Asking '+party.nameOf(id)+'\u2026',2.4,me.x,me.y+2.7,me.z);return true;};
    // The receiver's own character reacts to a friend's one-way emote nearby: a short glance (head turn) at them, never a move it did not choose.
    const glance={id:-1,t:0},GLANCE:Partial<PlayerMotion>={lookX:0,lookY:0,lookZ:0};
    const glanceNow=():Partial<PlayerMotion>=>{if(glance.t<=0||reduced||emoteFx.kind>=0||moveFx.s)return NOPASS;const fp=friendAt(glance.id),me=player.root.position;if(!fp||Math.hypot(fp.x-me.x,fp.z-me.z)>EMOTE_ASK.rangeM+3||Math.hypot(velocity.x,velocity.z)>.3)return NOPASS;GLANCE.lookX=fp.x;GLANCE.lookY=fp.y+1.6;GLANCE.lookZ=fp.z;return GLANCE;};
    // Every townsperson answers all ten (owner, Oct 23 2026; lib/town/npcEmoteSets.ts): the nearest skater / scooter rider / juggler IN FRONT
    // answers with its own reaction when it is nearer than the ordinary pick and any field player; a juggler turns the ball emotes into a two-ball duet.
    const setPick={e:null as (typeof islandNpcs.entries)[number]|null,kind:'' as NpcSetKind};
    const pickSetNpc=():typeof setPick|null=>{const me=player.root.position,yw=player.root.rotation.y,fx=Math.sin(yw),fz=Math.cos(yw),now=performance.now()/1000;let bd=Infinity,be:(typeof islandNpcs.entries)[number]|null=null,bk:NpcSetKind='skater';
      if(!islandNpcs.root.visible)return null;
      for(const e of islandNpcs.entries){if(!e.rig.root.visible||e.stunned||Math.abs(e.position.y-me.y)>4||(npcCool.get(e.id)??0)>now)continue;const k=npcSetFor(npcEmoteClass(e.definition),rideRef.current);if(!k)continue;const dx=e.position.x-me.x,dz=e.position.z-me.z,d=Math.hypot(dx,dz);if(d>EMOTE_RANGE||!(d<1.6||dx*fx+dz*fz>=d*.26))continue;if(d<bd){bd=d;be=e;bk=k;}}
      if(!be)return null;
      emoteCands.length=0;buildEmoteCands(now);emoteFacing.x=fx;emoteFacing.z=fz;const oid=pickEmoteNpc(emoteCands,{x:me.x,y:me.y,z:me.z},now,undefined,emoteFacing),oe=oid?islandNpcs.entries.find(q=>q.id===oid):undefined;
      fieldScan();const fp=pickFieldPlayer(refuse.list,{x:me.x,y:me.y,z:me.z},now);
      if(!setNpcWins(bd,oe?Math.hypot(oe.position.x-me.x,oe.position.z-me.z):-1,fp?fp.d:-1))return null;setPick.e=be;setPick.kind=bk;return setPick;};
    /** A juggler and the player, each with their own ball: the party duet routine (lib/town/emoteDuet.ts) with the townsperson as role 1. False = play the overlay instead. */
    const startNpcDuet=(ns:NpcScript,e:(typeof islandNpcs.entries)[number],pickIn:number):boolean=>{
      if(!ns.duet||reduced||rideRef.current!=='walk'||water.inWater||lessonRef.current||liveKnockout.joined||liveJoin.joined||animalRides.riding||streetTraffic.rider.index>=0||zipline.active||jobFrame!==NO_JOB_FRAME)return false;
      const emote=ns.duet.emote,seed=ns.duet.seed>=0?ns.duet.seed:Math.floor(Math.random()*3),dur=duetSeconds(emote,seed);
      if(emoteFx.kind>=0){emoteFx.kind=-1;endBallEmote();if(emoteNpc)emoteNpc.fx.kind=-1;emoteCam.cancel();}
      if(!islandNpcs.duet(e.id,emote,dur))return false;
      emoteNpc=e;duet.on=true;duet.role=0;duet.friend=-1;duet.npc=e;duet.line=ns.line;duet.emote=emote;duet.seed=seed;ballSay=0;
      pickBallRoutine(passOut,emote===EMOTE.PassBall?'pass':'juggle',Math.random,reduced);if(walkBall.state.mode!=='attached'){dribblePlayer.x=location.x;dribblePlayer.y=player.root.position.y+standDrop;dribblePlayer.z=location.z;dribblePlayer.yaw=player.root.rotation.y;walkBall.reset(dribblePlayer);}
      emoteFx.kind=emote;emoteFx.age=0;emoteFx.v=-1;emoteFx.dur=dur;onRideNow=false;emoteRide=rideRef.current;rideScript.armFrom=0;ctxFx.script=null;emoteYaw0=player.root.rotation.y;passAirOn=false;
      emoteBubbles.show(0,pickIn,dur);emoteBubbles.show(1,ns.bubble,Math.min(dur,4));npcCool.set(e.id,performance.now()/1000+dur+NPC_COOLDOWN_SECONDS);
      const toParty=multiplayerEnabled()&&partyConnection().status==='live';if(toParty){const conn=partyConnection();conn.sendEmote(pickIn as Parameters<typeof conn.sendEmote>[0]);}/* friends see my emote as today */
      const me=player.root.position;duetCam.x=e.position.x;duetCam.y=e.position.y;duetCam.z=e.position.z;if(emoteCam.begin(emoteCamSync(),me.x,me.y,me.z,duetCam,dur,emoteCamWorld,camera.aspect,false,true,emoteYaw0,''))countEmoteCam();
      countEmote({wire:pickIn,ctx:emoteCtx(rideRef.current,false,false),npc:true,party:toParty,refused:false});countEmoteVariant(emote===EMOTE.PassBall?'pass':'juggle',passOut.routine);
      return true;};
    emoteBus.set(pickIn=>{CV?.call?.();
      if(isMoveEmote(pickIn)){startMove(pickIn);return;}/* walking / running: the moving set (startMove) */
      const rsIn=isRideEmote(pickIn)?rideScriptFor(pickIn):undefined,wireIn=pickIn>=0&&pickIn<=9?pickIn:rsIn?rsIn.wire:-1;/* a ride trick: a scooter rider answers its wire value */
      let ns:NpcScript|undefined,nsTarget:(typeof islandNpcs.entries)[number]|null=null;if(wireIn>=0&&!standArm.fire&&!duetFire&&(rideRef.current==='walk'||rideRef.current==='scooter')){const sp=pickSetNpc();if(sp&&sp.e){ns=npcScriptFor(sp.kind,wireIn);nsTarget=ns?sp.e:null;}}
      const cs=ctxScriptFor(pickIn),flyNow=isFlying(rideRef.current,jetActions.state.phase),swimNow=water.swimming&&!dive.diving&&!animalRides.riding;
      if(flyNow){if(!cs||cs.ctx!=='fly')return;ctxFx.friendD=nearestFlyingFriend(player.root.position,friendsNow(),friendFly);if(ctxFx.friendD<0)return;/* flying alone: no emotes */}
      else if(swimNow){if(!cs||cs.ctx!=='swim')return;}else if(cs)return;
      if(sharedBlocked(pickIn,emoteCtxStore.get()))return;/* a two-person flourish / ride trick (Pass it / Juggle versions) needs a friend near in the same context */
      if(!cs&&!ns&&!isRideEmote(pickIn)&&!standArm.fire&&!duetFire&&!reduced&&rideRef.current==='walk'){const nowS=performance.now()/1000,mp=player.root.position;emoteCands.length=0;buildEmoteCands(nowS);emoteFacing.x=Math.sin(player.root.rotation.y);emoteFacing.z=Math.cos(player.root.rotation.y);const sid=pickEmoteNpc(emoteCands,{x:mp.x,y:mp.y,z:mp.z},nowS,undefined,emoteFacing),se=sid?islandNpcs.entries.find(q=>q.id===sid):undefined;if(sid&&se&&se.sm&&se.sm.state==='seated'&&islandNpcs.standUp(sid,reduced)){standArm.on=true;standArm.pick=pickIn;standArm.id=sid;standArm.t=0;return;}}/* she stands up first; the emote follows (emoteStep) */
      ctxFx.script=cs??null;if(cs){const me0=player.root.position,yw=player.root.rotation.y;ctxFx.side=ctxFx.friendD>=0&&flyNow&&Math.sin(yw)*(friendFly.z-me0.z)-Math.cos(yw)*(friendFly.x-me0.x)<0?-1:1;ctxFx.rip=0;}
      const rs=rsIn;if(isRideEmote(pickIn)&&(!rs||rideRef.current!==rs.ride))return;
      if(rs&&(rampMotion.state.phase!=='idle'||rooftop.state.falling||water.inWater||streetTraffic.rider.index>=0))return;
      if(rideScript.s)endRideScript(false);
      const pick=cs?cs.wire:rs?rs.wire:pickIn;if(moveFx.s)endMove(true);/* a standing emote takes over */
      if(ns&&nsTarget&&ns.duet&&!rs&&startNpcDuet(ns,nsTarget,pickIn))return;/* a juggler: both balls (pass / juggle / show off / well played / dance) */
      const ballPick=cs||rs?-1:pick;/* flying / swimming / ride Pass it and Juggle are ball-free flourishes / tricks (docs/emotes-ten-per-context.md) */if(ballPick===EMOTE.PassBall&&ecsRide())return;/* Pass it needs feet: never on a ride */
      const ballEmote=ballPick===EMOTE.PassBall||ballPick===EMOTE.JuggleWithMe;if(ballEmote&&(rideRef.current!=='walk'||water.inWater||lessonRef.current||liveKnockout.joined||liveJoin.joined||animalRides.riding||streetTraffic.rider.index>=0||zipline.active))return;/* the ball emotes need feet on the ground and the player's own ball */
      if(ballEmote&&!duetFire&&!askBypass&&askFriend(pick))return;/* a party friend near on a v1.4 relay: ask first (lib/multiplayer/emoteAsk.ts); nothing plays until they answer */
      if(ballEmote){endBallEmote();if(duetFire){duet.on=true;duet.npc=null;duet.line='';duet.role=duetNext.role;duet.friend=duetNext.friend;duet.emote=duetNext.emote;duet.seed=duetNext.seed;}pickBallRoutine(passOut,pick===EMOTE.PassBall?'pass':'juggle',Math.random,reduced);if(walkBall.state.mode!=='attached'){dribblePlayer.x=location.x;dribblePlayer.y=player.root.position.y+standDrop;dribblePlayer.z=location.z;dribblePlayer.yaw=player.root.rotation.y;walkBall.reset(dribblePlayer);}}
      const rsBrake=rs&&!reduced?brakeSeconds(Math.hypot(velocity.x,velocity.z)):0;emoteFx.kind=rs?rs.emote:cs&&isSharedWire(pick)?cs.emote:pick;/* a ride trick runs under its own id (60+): no wire-value side effects (air five, cheer hops, dance facing) */emoteFx.age=0;onRideNow=rideRef.current==='scooter'||rideRef.current==='bike'||rideRef.current==='moped';emoteRide=rideRef.current;emoteFx.v=cs||ns||rs?-1:highFivePlan(pick,reduced||onRideNow,Math.random,hfBag);/* on a ride: one arm only, a plain air five (no spin / hop / crouch variations) */emoteFx.dur=cs?cs.seconds:rs?rsBrake+rs.seconds:emoteFx.v>=0?highFiveSeconds(emoteFx.v):emoteSeconds(pick);rideScript.armFrom=cs?cs.armFrom:0;if(ballPick===EMOTE.PassBall&&reduced)emoteFx.dur=1.5;/* reduced motion: the bubble and one pass */emoteYaw0=player.root.rotation.y;emoteBubbles.show(0,cs?cs.emote:rs?rs.emote:pick,emoteFx.dur);if(rs&&!reduced){const v0=Math.hypot(velocity.x,velocity.z);rideScript.s=rs;rideScript.age=0;rideScript.cue=0;rideScript.why='';rideScript.on=false;rideScript.rideWas=rideRef.current;rideScript.v0=v0;rideScript.brake=rsBrake;rideScript.dx=v0>.01?velocity.x/v0:0;rideScript.dz=v0>.01?velocity.z/v0:0;}{const me0=player.root.position,bd=rs&&!reduced?rideScript.v0*rideScript.brake/3:0;rideStop.x=me0.x+rideScript.dx*bd;rideStop.y=me0.y;rideStop.z=me0.z+rideScript.dz*bd;}/* where the ride will stand still for the trick */
      const toParty=multiplayerEnabled()&&partyConnection().status==='live';// analytics: this pick goes to the party
      if(duetFire){/* a duet: the relay already told old clients (S.Emote per player) */}else if(multiplayerEnabled()){const conn=partyConnection();if(conn.status==='live')conn.sendEmote(pick as Parameters<typeof conn.sendEmote>[0]);}
      const now=performance.now()/1000,me=player.root.position;emoteCands.length=0;if(emoteNpc)npcCool.delete(emoteNpc.id);passAirOn=false;
      buildEmoteCands(now);
      const yawN=player.root.rotation.y;emoteFacing.x=Math.sin(yawN);emoteFacing.z=Math.cos(yawN);let refV:{x:number;y:number;z:number}|null=null;
      let id=cs||duetFire?null:ns?nsTarget!.id:standArm.fire&&standArm.id?standArm.id:pickEmoteNpc(emoteCands,{x:me.x,y:me.y,z:me.z},now,undefined,emoteFacing);// range 9 m, the nearest one in front wins
      if(!cs&&!ns&&!standArm.fire&&!duetFire){/* townsfolk PLAYING on the field answer any emote with one refusal bubble, when no friendlier townsperson is nearer */fieldScan();const fp=pickFieldPlayer(refuse.list,{x:me.x,y:me.y,z:me.z},now),fe=id?islandNpcs.entries.find(q=>q.id===id):undefined;if(fp&&fieldWins(fp.d,fe?Math.hypot(fe.position.x-me.x,fe.position.z-me.z):-1)){id=null;refV=refuseAt(fp.id,now);}}
      if(id&&ns){emoteNpc=islandNpcs.interact(id,ns,reduced);if(emoteNpc){npcCool.set(id,now+ns.seconds+NPC_COOLDOWN_SECONDS);emoteBubbles.show(1,ns.bubble,ns.seconds);ixText.line='';ixText.start=juggleCounterStart(Math.random());if(ns.line&&!ns.counter)emoteBubbles.showText(ns.line,2.2,emoteNpc.position.x,emoteNpc.position.y+2.6,emoteNpc.position.z);if(ns.bell)playCues([['fi2-job-cue','sting',0]]);}}/* a skater / scooter rider / juggler answers on its route (npcEmoteSets.ts) */
      else if(id){npcCool.set(id,now+emoteFx.dur+NPC_COOLDOWN_SECONDS);const npcPick=rs?rs.npc:pick;/* a ride trick: the townsperson faces you and waves / cheers, stepping to 2.4-3 m from where the ride stops so the pair fits one close frame */emoteNpc=islandNpcs.react(id,npcPick,reduced,emoteFx.v,rs?rideStop:Math.hypot(velocity.x,velocity.z)<4?{x:me.x,y:me.y,z:me.z}:undefined,rs?RIDE_PAIR_GAP:pick===EMOTE.PassBall?PASS_GAP:pick===EMOTE.JuggleWithMe?JUGGLE_GAP:undefined);if(emoteNpc)emoteNpc.pass=null;if(emoteNpc){emoteBubbles.show(1,npcPick,emoteFx.dur);}}
      if(!id)emoteNpc=null;const soloBall=!emoteNpc||!!ns;/* a skater / scooter rider has no ball: you play it solo while they answer */if(ballPick===EMOTE.JuggleWithMe){if(soloBall)pickBallRoutine(passOut,'solo',Math.random,reduced);emoteFx.dur=reduced?1.5:soloBall?JUGGLE_SOLO_SECONDS:JUGGLE_SECONDS;emoteBubbles.show(0,pick,emoteFx.dur);if(emoteNpc)emoteBubbles.show(1,pick,emoteFx.dur);}/* a solo keep-up routine when nobody is near */if(duetFire&&duet.on){emoteFx.dur=duetSeconds(duet.emote,duet.seed);emoteBubbles.show(0,pick,emoteFx.dur);const fp=friendAt(duet.friend);if(fp){duetCam.x=fp.x;duetCam.y=fp.y;duetCam.z=fp.z;}}/* a two-ball duet with a party friend (lib/town/emoteDuet.ts): the pair frame on them */
      else if(ballPick===EMOTE.PassBall&&soloBall){passAirOn=true;passAir.x=me.x+Math.sin(emoteYaw0)*AIR_PARTNER;passAir.z=me.z+Math.cos(emoteYaw0)*AIR_PARTNER;passAir.y=fieldSurfaceHeight(passAir.x,passAir.z);}{const pe=id&&emoteNpc&&(!rs||Math.hypot((emoteNpc.emoteStep??emoteNpc.position).x-rideStop.x,(emoteNpc.emoteStep??emoteNpc.position).z-rideStop.z)<=EMOTE_BOUNDS.pairMaxGap)?emoteNpc:null,/* a ride trick: the pair frame only when the two fit it, else the solo ride frame */airPair=cs&&cs.ctx==='fly'&&ctxFx.friendD>=0&&ctxFx.friendD<=FLY_CAMERA_PAIR_RANGE;if(emoteCam.begin(emoteCamSync(),rs?rideStop.x:me.x,me.y,rs?rideStop.z:me.z,duetFire&&duet.on?duetCam:airPair?friendFly:refV?refV:pe?(pe.emoteStep??pe.position):passAirOn?passAir:null,emoteFx.dur+(pe?.15:0),emoteCamWorld,camera.aspect,onRideNow,ballEmote,emoteYaw0,onRideNow?rideRef.current:''))countEmoteCam();}// the gentle emote zoom (lib/town/emoteCamera.ts)
      countEmote({wire:pickIn,ctx:emoteCtx(rideRef.current,flyNow,swimNow),npc:!!emoteNpc,party:toParty,refused:!!refV});// analytics: the local emote number, context and target (lib/analytics/emoteEvents.ts)
      if(emoteFx.v>=0)countEmoteVariant('hf',emoteFx.v);if(ballEmote)countEmoteVariant(pick===EMOTE.PassBall?'pass':emoteNpc?'juggle':'keepup',passOut.routine);// analytics (Phase B): which handshake / ball routine played, by table index
    });
    // Analytics (Phase B): the dance / show-off / wave / cheer / laugh move the graphics picked for YOU, and a townsperson's show-off reaction (lib/town/emoteVariantHook.ts).
    onEmoteVariant((family,v,root)=>{if(family==='react'||root===player.root)countEmoteVariant(family,v);});
    disposers.add(()=>{emoteBus.set(null);onEmoteVariant(null);});
    // High five + emote camera (user, Oct 22 2026): the local half of the sequence (lib/town/highFive.ts), the spark at each hit, the camera zoom.
    yield;seg('emotecam');const emoteCam=createEmoteCamera(),ecs:EmoteCamState={reduced:false,riding:false,swimming:false,flying:false,inJob:false,cutscene:false,lesson:false,menuOpen:false,moving:false,cameraDist:99,onRide:false,rideSpeed:0,steer:0,rideChanged:false};
    const emoteMoving=()=>Math.hypot(velocity.x,velocity.z)>.3||Math.hypot(input.current.x,input.current.z)>.05||keys.has('w')||keys.has('a')||keys.has('s')||keys.has('d')||keys.has('arrowup')||keys.has('arrowdown')||keys.has('arrowleft')||keys.has('arrowright');
    const ecsRide=()=>rideRef.current==='scooter'||rideRef.current==='bike'||rideRef.current==='moped';
    const emoteCamSync=()=>{ecs.reduced=reduced;ecs.ctx=ctxOn()?ctxFx.script!.ctx:'';ecs.riding=(rideRef.current==='jetpack'&&ecs.ctx!=='fly')||streetTraffic.rider.index>=0||zipline.active;ecs.onRide=!ecs.riding&&(rideRef.current==='scooter'||rideRef.current==='bike'||rideRef.current==='moped');ecs.rideSpeed=Math.hypot(velocity.x,velocity.z);ecs.steer=rideScript.s?0:emoteSteer;/* a scripted ride turns by design */ecs.rideChanged=rideRef.current!==emoteRide;ecs.swimming=water.inWater;ecs.flying=ecs.ctx==='fly'?isFlying(rideRef.current,jetActions.state.phase):jetActions.state.phase!=='idle';ecs.inJob=jobFrame!==NO_JOB_FRAME;ecs.cutscene=rooftop.state.air||rooftop.state.falling;ecs.lesson=!!lessonRef.current||!!fieldMenu.current||!!learningFormat.current;ecs.menuOpen=!!(mapRef.current||settingsRef.current||vending.zooming);ecs.moving=emoteMoving();ecs.cameraDist=camera.position.distanceTo(player.root.position);return ecs;};
    // Solids for the emote camera's multi-ray test (lib/town/emoteCamClear.ts): every wall box (buildings with their real height) plus the big props (kiosks, stalls: 3.5 m tall boxes).
    const emoteSolids:Solid[]=[],emoteSolidsAt=(x:number,z:number,r:number):readonly Solid[]=>{emoteSolids.length=0;for(const o of ballWallGrid.query(x,z,r)){const w=o as unknown as Partial<Solid>;emoteSolids.push({x:o.x,z:o.z,w:o.w,d:o.d,floor:w.floor??0,top:w.top??(o as unknown as {height?:number}).height??4});}for(const o of ballObstacleGrid.query(x,z,r))if(Math.max(o.w,o.d)>=2.5&&!o.dynamic)emoteSolids.push({x:o.x,z:o.z,w:o.w,d:o.d,floor:0,top:3.5});return emoteSolids;};
    const emoteCamWorld:EmoteCamWorld={solids:emoteSolidsAt,floorAt:(x,z)=>ctxOn()&&ctxFx.script!.ctx==='swim'?Math.max(fieldSurfaceHeight(x,z),WATER_LEVEL):fieldSurfaceHeight(x,z),clear:(ex,ey,ez,tx,ty,tz)=>{const r=Math.hypot(ex-tx,ez-tz)/2+1;for(const g of [ballWallGrid,ballRoofGrid])for(const o of g.query((ex+tx)/2,(ez+tz)/2,r))if(segmentHitsBox(ex,ey,ez,tx,ty,tz,o))return false;return true;}};
    const HF_CAMERA_YAW=Math.atan2(16,33),hfFaceYaw=()=>{const n=emoteNpc;if(n&&n.fx.v>=0){const me=player.root.position;return Math.atan2(n.position.x-me.x,n.position.z-me.z);}return HF_CAMERA_YAW;};
    const hfSkillNow=()=>emoteFx.kind>=0&&emoteFx.v>=0&&!reduced&&highFiveSkill(hfSkill,emoteFx.v,0,emoteFx.age)?hfSkill:undefined;
    const hfPose=()=>{if(emoteFx.kind>=0&&emoteFx.v>=0&&!reduced){const n=emoteNpc&&emoteNpc.fx.v>=0?emoteNpc:null,me=player.root.position;applyHighFive(player.root,emoteFx.v,0,emoteFx.age,1,hfFaceYaw(),1,n?Math.hypot(n.position.x-me.x,n.position.z-me.z):NaN);}};
    // Pass it: one pooled ball between your feet and the partner's (a townsperson, or an imaginary friend in front of you); the passer hops a little at each kick.
    const endBallEmote=()=>{passOnBall=false;ballSay=0;if(emoteNpc)emoteNpc.pass=null;if(duet.on){duet.on=false;if(duet.npc){const n=duet.npc;n.duetBall=null;n.pass=null;n.fx.kind=-1;duet.npc=null;}else party?.endDuet(duet.friend);}};
    const passStep=()=>{if(duet.on&&duetStep())return;const me=player.root.position,n=emoteNpc&&emoteNpc.fx.kind>=0?emoteNpc:null;passFeet.x=me.x;passFeet.y=me.y;passFeet.z=me.z;
      if(emoteFx.kind===EMOTE.JuggleWithMe&&!n)juggleSoloAt(emoteFx.age,passFeet,player.root.rotation.y,passOut);
      else{const b=n?n.position:passAir;passPartnerFeet.x=b.x;passPartnerFeet.y=b.y;passPartnerFeet.z=b.z;if(emoteFx.kind===EMOTE.JuggleWithMe)juggleBallAt(emoteFx.age,passFeet,passPartnerFeet,passOut);else passBallAt(emoteFx.age,passFeet,passPartnerFeet,passOut);}
      if(n){n.pass=reduced?null:passOut.actors[1];n.passBall.x=passOut.x;n.passBall.y=passOut.y;n.passBall.z=passOut.z;}
      if(passOut.sayN!==ballSay){ballSay=passOut.sayN;if(passOut.say&&!reduced)emoteBubbles.showText(passOut.say,.8,passOut.x,passOut.y+.75,passOut.z);}/* the keep-up count */
      passOnBall=true;};
    /** The player's half of the ball emotes (lib/town/emotePass.ts): the rig's own strike / trap / keep-up poses, the ball released on the contact frame. */
    const passMotionNow=():Partial<PlayerMotion>=>{if(glance.t>0&&!passOnBall)return glanceNow();if(!passOnBall||emoteFx.kind<0||reduced)return NOPASS;const m=PASSM;actorMotion(duet.on?duetOut.actors[duet.role]:passOut.actors[0],emoteFacingNow()??emoteYaw0,m);m.lookX=passOut.x;m.lookY=passOut.y;m.lookZ=passOut.z;m.strikeX=0;m.strikeZ=PASS_REACH/Math.max(.1,player.root.scale.x);m.dribbling=false;return m;};
    const emoteFacingNow=():number|undefined=>{if(emoteFx.kind<0||reduced||ctxOn())return undefined;if(emoteFx.kind===EMOTE.Dance||emoteFx.kind===EMOTE.ShowOff)return emoteYaw0;/* the move spins the body itself (dancePose.ts) */if(duet.on){const fp=duetPartner(),me=player.root.position;if(fp)return Math.atan2(fp.x-me.x,fp.z-me.z);}if(emoteFx.kind===EMOTE.PassBall||emoteFx.kind===EMOTE.JuggleWithMe&&emoteNpc&&emoteNpc.fx.kind>=0){const me=player.root.position,b=emoteNpc&&emoteNpc.fx.kind>=0?emoteNpc.position:passAir;return Math.atan2(b.x-me.x,b.z-me.z);}return undefined;};
    const emoteJumpNow=()=>{if(emoteFx.kind<0||reduced||emoteFx.v>=0||onRideNow||ctxOn())return undefined;if(emoteFx.kind===EMOTE.PassBall||emoteFx.kind===EMOTE.JuggleWithMe)return undefined;/* the real leg swing replaces the hop */return emoteBody(emoteFx.kind,emoteFx.age,emoteFx.dur).jump;};
    const emoteStep=(dt:number)=>{if(glance.t>0)glance.t-=dt;if(standArm.on){standArm.t+=dt;const se=islandNpcs.entries.find(q=>q.id===standArm.id);if(!se||!se.sm||standArm.t>6||emoteMoving()||rideRef.current!=='walk'){standArm.on=false;}else if(se.sm.state==='reacting'){standArm.on=false;standArm.fire=true;emoteBus.fire(standArm.pick);standArm.fire=false;}}
      {const y=player.root.rotation.y,d=Math.atan2(Math.sin(y-emoteYaw),Math.cos(y-emoteYaw));emoteYaw=y;emoteSteer+=((dt>0?Math.abs(d)/dt:0)-emoteSteer)*Math.min(1,dt*6);}// turn rate (rad/s): a sharp steer ends a ride emote
      if(emoteFx.kind<0)return;
      if(ctxOn()){if(!ctxStillValid(ctxFx.script!.emote,isFlying(rideRef.current,jetActions.state.phase),water.swimming&&!dive.diving)){emoteFx.kind=-1;ctxFx.script=null;emoteCam.cancel();return;}/* landed / left the water: the flourish ends at once */}else if(!onRideNow&&emoteMoving()){emoteFx.kind=-1;endBallEmote();if(emoteNpc)emoteNpc.fx.kind=-1;return;}
      if(passOnBall&&(walkBall.state.mode!=='attached'||rideRef.current!=='walk'||water.inWater)){emoteFx.kind=-1;endBallEmote();emoteCam.cancel();return;}/* a kick, a ride or the sea ends the ball emote */// walking away ends the emote (and the pass, and the dance)
      const prev=emoteFx.age;emoteFx.age+=dt;
      if(emoteFx.v>=0&&!reduced){const d=HIGH_FIVES[emoteFx.v],h=hitCrossed(d,prev,emoteFx.age);if(h>=0){const me=player.root.position,n=emoteNpc&&emoteNpc.fx.v>=0?emoteNpc:null;sparkPoint(hfPt,d,h,me.x,me.y,me.z,1,!!n,n?n.position.x:0,n?n.position.y:0,n?n.position.z:0,n?n.rig.profileScale:1,hfFaceYaw());emoteBubbles.spark(hfPt.x,hfPt.y,hfPt.z);}}
      if(emoteFx.kind===EMOTE.PassBall||emoteFx.kind===EMOTE.JuggleWithMe)passStep();
      if(emoteFx.age>=emoteFx.dur){emoteFx.kind=-1;endBallEmote();}};

    const fakeFriends:{x:number;y:number;z:number;mode:number}[]=[];const friendsNow=():Iterable<{x:number;y:number;z:number;mode:number}>=>fakeFriends.length?fakeFriends:party?party.friends():[];// fakeFriends: play-test hook (__fi2.emoteTest.fakeFriends), empty in play
    let partyPitch=0;// the body's real flight pitch (flightPose.pitch), for the party colour ring
    // Ball knock-overs with party friends (relay v1.6, lib/town/ballKnock.ts): my own tumble when a friend's ball knocks ME over (S.Hit),
    // a cosmetic overlay on the drawn frame only (applyLocalTumble / restoreLocalTumble around the render); steering skips to the get-up.
    const meTumble:Tumble=createTumble(),knockWords=createKnockWords(scene);
    disposers.add(()=>knockWords.dispose());
    const onKnock=(victim:number,d:number,x:number,y:number,z:number)=>{if(victim<0){if(batterySaverOn()||rideRef.current!=='walk'||water.inWater||dive.diving||animalRides.riding||zipline.active||liveKnockout.joined||liveJoin.joined||!!lessonRef.current||!!learningFormat.current||rooftop.state.falling)return;if(!startTumble(meTumble,byteToDir(d),reduced))return;}else if(batterySaverOn())return;knockWords.show(knockWord(d),x,y+(victim<0?2.7:3.45),z,reduced);};/* a friend's word floats over their name label */
    // Island Line riders (train Phase 3): a friend's train seat code → that moving seat (from the shared clock); their seat is taken for me.
    // Nov 24 2026: any of the 28 seats a train (riderSeat), or standing in the aisle (riderStand): a standing friend is drawn train-relative,
    // eased toward each new wire spot (at most RIDER_WALK m/s), walking while it moves and facing the way it walks, else its sent facing.
    let trainNowSec=NaN;// AAA 2: this frame's train clock (trainFrameClock at the rAF timestamp), shared by the trains, riders, friends
    const RIDER_WALK=2.6,trainSeatSeen=new Float64Array(TRAIN_COUNT*TRAIN_SEATS),riderAt={u:0,x:0,yaw:0},riderSm=new Float64Array(64*5).fill(NaN);/* per member id: u, x, yaw, ms, train */
    /* rail-stops (lag_stadium2): FAIL CLOSED for a friend on the other version (their timetable differs: 432 s lap, North moved, two halts).
       A rider's pose is the platform they last stood at: one that is none of OUR platforms is not drawn in our train (they show
       standing at that spot, as an old client shows a rider). Switch off: never checked. */
    const rsOurs=(p:{x:number;z:number})=>{const L=(globalThis as {__fiStadium2Land?:{s2RiderOurs:(x:number,z:number)=>boolean}|null}).__fiStadium2Land;return !L||L.s2RiderOurs(p.x,p.z);};
    const trainSeat=(id:number,code:number,p:{x:number;y:number;z:number;yaw:number;speed:number})=>{const run=world.trainRun,k=riderTrain(code),j=riderSeat(code);if(!run||k<0||k>=TRAIN_COUNT||!rsOurs(p))return 0;
      if(j>=0){if(j>=TRAIN_SEATS)return 0;run.seatPose(k,j,p,trainNowSec===trainNowSec?trainNowSec:trainClockSec());trainSeatSeen[k*TRAIN_SEATS+j]=performance.now();if(id<64)riderSm[id*5+3]=NaN;if(trainRide.active&&trainRide.train===k&&trainRide.seat===j&&!trainRide.standing&&party&&id<(party.you??-1))trainRide.bump();return 1;}
      const onRoof=id>=0&&id<64&&riderRoof(code,riderAt);if(onRoof)riderAt.x=0;/* the roof lane (seat.ts): the centre line */
      if(id<0||id>=64||!onRoof&&!riderStand(code,riderAt))return 0;
      const o=id*5,now=performance.now(),dt=Math.min(.1,(now-riderSm[o+3])/1000);let u=riderSm[o],x=riderSm[o+1],yw=riderSm[o+2],sp=0;
      if(!(dt>=0)||riderSm[o+4]!==k||Math.hypot(riderAt.u-u,riderAt.x-x)>4){u=riderAt.u;x=riderAt.x;yw=riderAt.yaw;}
      else{const du=riderAt.u-u,dx=riderAt.x-x,d=Math.hypot(du,dx),st=Math.min(d,Math.min(RIDER_WALK,6*d)*dt);if(d>1e-4&&st>0){u+=du/d*st;x+=dx/d*st;sp=dt>0?st/dt:0;}
       const want=sp>.3?Math.atan2(dx,du):riderAt.yaw,dy=((want-yw)%(Math.PI*2)+Math.PI*3)%(Math.PI*2)-Math.PI;yw+=dy*(1-Math.exp(-10*dt));}
      riderSm[o]=u;riderSm[o+1]=x;riderSm[o+2]=yw;riderSm[o+3]=now;riderSm[o+4]=k;run.standAt(k,x,u,yw,p,trainNowSec===trainNowSec?trainNowSec:trainClockSec(),onRoof?roofY(x):undefined);p.speed=sp;return onRoof?3:2;};
    const trainSeatTaken=(k:number,j:number)=>performance.now()-trainSeatSeen[k*TRAIN_SEATS+j]<600||(()=>{const r=trainPassengers.roster(k);return !!r&&seatTaken(r,j);})();/* a friend, or an NPC passenger, sits there */
    yield;seg('party');const matchBody={x:0,z:0};const party=createPartyRuntime({scene,viewGate,onKnock,trainSeat,gaitPhase:()=>player.gaitPhase,local:()=>{partyFlags.lesson=!!lessonRef.current||!!learningFormat.current;partyFlags.quiz=!!fieldSession.current?.quiz;partyFlags.map=mapRef.current;partyFlags.reef=waterStore.get().reef;partyFlags.zoom=vending.focused!==null;sentRoot.position.y=player.root.position.y+standDrop;sentRoot.rotation.y=player.root.rotation.y;/* friends get the walk height and put it on their own drawn ground */return partyLocal(liveJoin.bodyAt(matchBody)??location/* in a live match: the player who wears my look, wherever I steer (easy matches switch players) */,sentRoot,velocity,rideRef.current,water.swimming,dive.diving,document.hidden,SAND.i===true?0/* in the surf: Busy, on The Point */:townActivity(partyFlags),partyPitch,stadiumSit.seated?stadiumSit.seat:null,trainRide.wire()??roofWire());},groundAt:fieldSurfaceHeight,landAt:onLand,phone:quality.phone,onFriendEmote:id=>{glance.id=id;glance.t=EMOTE_SECONDS;},reducedMotion:()=>reduced,onEmoteSeen:countEmoteSeen,doors:ROOM_DOOR_HINTS});const friendAt=(id:number)=>party?party.friendPose(id):null;/* a party friend's drawn pose (duets, glances) */
    disposers.add(()=>party?.dispose());
    // The Island Line (Phase 2, lib/town/trainRunning.ts): drawn friends are people on the track too (no allocation per frame).
    let trainPersonCb:((x:number,y:number,z:number)=>void)|null=null;const trainEachDrawn=(_id:number,p:{x:number;y:number;z:number;train?:number})=>{if((p.train??-1)<0)trainPersonCb?.(p.x,p.y,p.z);};// riders (train Phase 3) are in their seat, never on the track
    const trainRemotes=(cb:(x:number,y:number,z:number)=>void)=>{if(!party)return;trainPersonCb=cb;party.eachDrawn(trainEachDrawn);trainPersonCb=null;};
    const trainFrame={dt:0,camera:camera as T.Camera,player:player.root.position,eachRemote:trainRemotes,riding:-1,reduced:false,still:false,boardHold:-1,onRoof:false,air:false,fast:false,tier:0,viewProj:undefined as T.Matrix4|undefined,camPos:undefined as T.Vector3|undefined,nowSec:undefined as number|undefined};const trainView=new T.Matrix4(),trainCamPos=new T.Vector3();
    // Multiplayer slice 2 (lib/multiplayer/matchLink.ts): party friends on the same live pitch play ONE shared match (relay v1.8, Cap.Match; an old relay: everyone keeps a local match).
    const matchLink=party?createMatchLink({conn:partyConnection(),games,join:publicWorldEnabled()?strangerJoin(liveJoin):liveJoin,me:()=>party.you??-1,nameOf:id=>party.nameOf(id),setMatchFriends,dressOf:id=>(home,kits,keeper)=>{const c=wireToLook(partyStore.get().members.find(q=>q.id===id)?.look??[]);return ownKitLook(beanLookFor(c),matchPlayerDress('mp'+id,home?'home':'away',!!keeper,null,kits??DEFAULT_MATCH_KITS),playerOutfit(c),null);}}):null;
    disposers.add(()=>{matchLink?.dispose();setMatchFriends(new Set());});
    const emoteAsk=party?createEmoteAskClient(partyConnection(),{now:()=>performance.now(),nameOf:id=>party.nameOf(id),
      canShow:from=>{const fp=party.friendPose(from),me=player.root.position;return !!fp&&!hiddenFriends().has(from)&&!mutedFriends().has(from)&&Math.hypot(fp.x-me.x,fp.z-me.z)<=EMOTE_ASK.rangeM+3&&rideRef.current==='walk'&&!water.inWater&&!lessonRef.current&&!learningFormat.current&&!fieldMenu.current&&jobFrame===NO_JOB_FRAME&&!liveKnockout.joined&&!animalRides.riding&&!zipline.active&&streetTraffic.rider.index<0&&!mapRef.current&&!settingsRef.current;},
      onReply:(by,emote,reply)=>{if(reply===AskReply.Yes)return;/* S.Duet follows */askBypass=true;emoteBus.fire(emote);askBypass=false;/* it plays alone */const fp=party.friendPose(by);if(reply===AskReply.No&&fp)emoteBubbles.showText('Maybe later!',2.2,fp.x,fp.y+2.7,fp.z);},
      onDuet:(a,b,emote,seed)=>{const you=party.you;if(a!==you&&b!==you){party.duet(a,b,0,emote,seed);party.duet(b,a,1,emote,seed);return;}/* two friends: both avatars play it */
        duetNext.role=a===you?0:1;duetNext.friend=a===you?b:a;duetNext.emote=emote;duetNext.seed=seed;duetFire=true;emoteBus.fire(emote);duetFire=false;
        if(duet.on&&emoteFx.kind===emote)party.duet(duetNext.friend,-1,1-duetNext.role,emote,seed);}}):null;// friends' balls look like this ball (live feel)
    disposers.add(()=>emoteAsk?.dispose());
    const noObstacles:Parameters<typeof blocked>[2]=[],fieldBumpCtx={entries:games.entries,npcs:islandNpcs.entries,height:0,ride:'walk',disabled:false,stickX:0,stickZ:0,canMove:(x:number,z:number)=>!blocked(x,z,noObstacles,0)};
    void import('@/lib/town/rowSlide').then(m=>m.installRowSlide(CX)).catch(()=>{});// WALK-STOPS: the walker's row slide (own chunk: first-load JS budget); CAM-P0c: it also boots the camera views (lag_camviews: rowSlide.ts)
    const onboardingNpcFocus=createOnboardingNpcFocus(islandNpcs),npcHover=createNpcHover(scene);
    disposers.add(()=>{npcHover.dispose();onboardingNpcFocus.dispose();});
    let hoveredNpcId:string|null=null,boardPromptShown=false;
    const leftHand=new T.Vector3(),rightHand=new T.Vector3();
    const rollWalkingBall=createGroundBallRoll();
    const airBallFrom=new T.Vector3(),airBallTo=new T.Vector3(),dribblePlayer={x:0,y:0,z:0,yaw:0};
    const walkBall=createWalkBall(),s2Ball={g:0},ballEffects=createBallEffects(),rideTricks=createRideTricks(),jetActions=createJetpackActions(),boostQ={on:false},parachute=createParachute(),sonicBurst=createSonicBurst(),parachuteTrail=createParachuteTrail(),craterEffect=createCraterEffect(),landingDust=createLandingDust();scene.add(landingDust.root);scene.add(ballEffects.root,parachute.root,sonicBurst.root,parachuteTrail.root,craterEffect.root);
    // Possession for the Kick-press prop kicks (tree, flag, lamp / gashapon; kick audit Nov 13 2026): the ball is at the feet or under control
    // unless it is out on a shot, coming back, dropped from a keep-up or launched skyward. With it, a Kick press is always the shot.
    const ballAtFeet=()=>{const m=walkBall.state.mode;return m!=='shot'&&m!=='return'&&m!=='drop'&&m!=='sky';};
    const pondNetAt={x:0,y:0,z:0};// the dragonfly the Net it prompt floats over (pondBugs.ts)
    pondNetActions.current=()=>{const k=pondLife.nearFly(location.x,location.z,POND_NET.range);if(k<0||!pondLife.netFly(k))return;netPondDragonfly();tapHaptic();sound.ui('click');};
    yield;seg('pond');const pondLife=createPondLife(scene,{phone:quality.phone,sink:{splash:(x,z,size)=>ballEffects.splashDown(x,POND_Y,z,size,reduced),ring:(x,z,r)=>rideSplash.ring(x,POND_Y,z,r,1.1,.42),wake:(x,z,r,stretch,angle)=>rideSplash.ring(x,POND_Y,z,r,1.2,.36,stretch,angle+Math.PI/2)/* Nov 17 2026: the pond's rings ride the ride-splash pool (the swim-ripple meshes are gone) */}});disposers.add(()=>pondLife.dispose());const remotePond=createRemotePond(pondLife);/* other players' pond splashes (their interpolated poses) */
    // The ball on the park pond (lib/town/pondSkip.ts): a fast low shot skips, a slow one floats to the bank; each touch a splash ring.
    const ballPond:BallPond={level:POND_Y,x:PARK_POND.x,z:PARK_POND.z,rx:PARK_POND.rx,rz:PARK_POND.rz,q:(x,z)=>!nearPond(x,z,1)?2:onPondJetty(x,z)?1.5:pondQ(x,z)/* a box reject off the pond (the ball asks every step), the jetty's planks are dry */};
    disposers.add(()=>{craterEffect.dispose();landingDust.dispose();parachuteTrail.dispose();sonicBurst.dispose();parachute.dispose();ballEffects.dispose();});
    // play-snags (Dec 7 2026): the first kick's first-use GPU cost (the puff's first draw, the first read-back) paid ~3 s after interactive,
    // standing at the arrival, not on the first hit (lib/lagSwitches.ts kickwarm). Invisible: the puff draws with every instance at scale 0;
    // the read-back writes back the same 3 floats. Retried once a second (max 20) until a dress chunk buffer is resident.
    // play-snags3 (Dec 7 2026): it never showed in the first seconds: behind the calm queue (phones: 10 s quiet + every job before it,
    // later than most first kicks) and its one beacon waited for the GPU part (desktop has no freed dress buffer: 20 retries, ~22 s).
    // Now KW_MS after game:interactive on its own timer (no memory: one degenerate draw + one 3-float read-back), beacon at the first
    // try `kick:warm d<0|1> g<0|1> t<ms after interactive>`; a GPU part that had to wait reports `kick:warm2 d.. g.. n<tries>`.
    if(lagOn('kickwarm')){const KW_MS=2000;let kwOff=false,kwT:ReturnType<typeof setTimeout>|null=null,n=0,d=false,g=false,said=false;disposers.add(()=>{kwOff=true;if(kwT)clearTimeout(kwT);});
     const go=()=>{kwT=null;if(kwOff)return;const at=interactiveSince();if(at<0||Date.now()-at<KW_MS){kwT=setTimeout(go,250);return;}
      if(conductor.on)void conductor.turn('kick',{rank:0}).then(ms=>{if(ms>=0&&!kwOff)kick(at);});else kick(at);},kick=(at:number)=>{/* calm-start: a synchronous read-back from the graphics process: alone in a calm picture */
      d=d||landingDust.warm();g=g||propReactions.warmGpu();
      if(!said){said=true;beacon(`kick:warm d${d?1:0} g${g?1:0} t${Date.now()-at}`);}else if(d&&g||n>=20){beacon(`kick:warm2 d${d?1:0} g${g?1:0} n${n}`);return;}
      if(d&&g)return;n++;kwT=setTimeout(go,1000);};kwT=setTimeout(go,KW_MS);}
    /* Tunnel ball (Nov 27 2026): a ball inside the bore stands on the bore's floor whoever is near (never the hill over it) */const ballFloor=(x:number,z:number)=>nearSummit(x,z)&&(inBore(x,walkBall.state.y,z)||tunnelWalk.state.active&&tunnelSpot(x,z))?tunnelFloorSample(x,z):Math.max(rooftop.state.bf?.(x,z,walkBall.state.y)??rooftop.surface(x,z,-Infinity,walkBall.state.y)/* the ball's height: the Starfish Sandbar hump is overhead from the boardwalk */,lighthouseFloor(x,z,walkBall.state.y-.15+Math.max(0,-walkBall.state.vy)/30,.25));
    // Sky keep-up (Oct 24 2026, lib/town/walkBall.ts KEEPUP_SKY): ONE pooled flat red ring (1 draw call, made once, hidden by default)
    // at the predicted landing spot while the ball is way up (shrinks, and pulses unless reduced motion / Battery saver, as it nears);
    // the same ring sits amber at the feet while a big kick charges (red when full). skyCamLift eases the camera back/up so the ball stays in view.
    // Thin ring (owner, Oct 24: "SKINNIER … a little BIGGER"): a 0.09 m band, ~1/3 of the old 0.27; scaled so its outer edge = the
    // catch radius (KEEPUP_SKY.catchRadius, 1.5 m) as the ball lands, bigger while it is still high (shrinks as it nears).
    const SKY_MARK_OUTER=1.05,SKY_MARK_SCALE=KEEPUP_SKY.catchRadius/SKY_MARK_OUTER,skyMarkGeometry=new T.RingGeometry(SKY_MARK_OUTER-.045,SKY_MARK_OUTER,64),skyMarkMaterial=new T.MeshBasicMaterial({color:0xff2d2d,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    disposers.add(()=>{skyMarkGeometry.dispose();skyMarkMaterial.dispose();});
    const skyMark=new T.Mesh(skyMarkGeometry,skyMarkMaterial);skyMark.rotation.x=-Math.PI/2;skyMark.visible=false;skyMark.renderOrder=3;skyMark.frustumCulled=false;skyMark.name='keepup-sky-mark';scene.add(skyMark);let skyCamLift=0,screenFrameW=0;
    // Keep-up cues (owner, Oct 24: "very intuitive"): the button's charge ring / state (a CSS var + data attribute written only on
    // change), an edge arrow toward the mark, and first-time hints (max 3 runs, localStorage). No per-frame allocation.
    const skyArrowPoint=new T.Vector3();let keepUpCharge=-1,keepUpState='',skyArrowX=NaN,skyArrowY=NaN,skyArrowA=NaN,skyArrowOn=false,hintRuns=3,ringHints=3,trapHints=3,nudgeHints=3,skyMade=true,nudgeStreak=0,hintStep=0,hintUntil=0,hintCounted=false,hintTrapped=false,hintLaunches=0;
    try{hintRuns=Math.max(0,Number(localStorage.getItem('fi2-keepup-sky-hints'))||0);}catch{hintRuns=3;}
    try{ringHints=Math.max(0,Number(localStorage.getItem('fi2-keepup-ring-hint'))||0);}catch{ringHints=3;}
    try{trapHints=Math.max(0,Number(localStorage.getItem('fi2-keepup-trap-hint'))||0);}catch{trapHints=3;}
    try{nudgeHints=Math.max(0,Number(localStorage.getItem('fi2-keepup-hold-nudge'))||0);skyMade=localStorage.getItem('fi2-keepup-sky-made')==='1';}catch{nudgeHints=3;skyMade=true;}
    // Nov 17 2026 (docs/graphics/island-graphics-plan-nov17.md S1): rings and the wake are drawn by the ocean shader (swimFx.ts), not by ring meshes.
    const swimFx=createSwimFx(SWIM_FX_UNIFORMS),SWIM_RING_AMP=1/.35;let swimKickT=0;const swimFocus={x:0,z:0,r:9};disposers.add(()=>swimFx.clear());
    const swimRipples=createSwimRipples({spawn:(x,z,r,life,op,_stretch,_angle,still)=>{if(waterProbe.pond)rideSplash.ring(x,waterY,z,r,life,op+.1);/* the park pond is its own water: its rings ride the splash pool */else swimFx.ring(x,z,r,life,op*SWIM_RING_AMP,still);}}),swimRippleIn:SwimRippleInput={on:false,kind:'tread',phase:0,effort:0,fast:0,under:0,x:0,z:0,yaw:0,mode:0};// swim ripples: arm-stroke rings in world space (swimRipples.ts)
    // Swimming islanders (lib/town/npcSwim.ts): the same arm-stroke / treading rings as yours, sea level, only near you (below).
    const npcRipples=islandNpcs.swimmers.map(()=>createSwimRipples({spawn:(x,z,r,life,op,_stretch,_angle,still)=>swimFx.ring(x,z,r,life,op*SWIM_RING_AMP*.8,still)})),npcRippleIn:SwimRippleInput={on:false,kind:'tread',phase:0,effort:0,fast:0,under:0,x:0,z:0,yaw:0,mode:0};
    // The whale shark swims UNDER the surface (whaleShark.ts): its seabed shadow shows only over the clear window's bed, and it reuses the pooled ring FX for its trail and fin wake.
    world.whaleShark.setClearBed({strength:()=>clearWin.strength,depth:(x,z)=>{const f=world.islandShore.field;return f?uwDepthAt(f.distance(x,z),CLEAR_BED.floor):-1;}});world.whaleShark.setFx(ballEffects);
    openSea.setClearBed({strength:()=>clearWin.strength,depth:(x,z)=>{const f=world.islandShore.field;return f?uwDepthAt(f.distance(x,z),CLEAR_BED.floor):-1;}});openSea.setFx(ballEffects);world.mantas.setFx(ballEffects);/* comic look only: breach splashes (cayMantas.ts) */
    // Kicked vending machines shake and vibrate with a thunk (lib/graphics/vendingKick.ts); idle = no work.
    const vendingKick=createVendingKick({scene,entries:vending.entries,material:vending.material,size:vending.size,host:parent.parentElement});
    disposers.add(()=>vendingKick.dispose());
    const walkingFrameHit:FrameHit={x:0,y:0,z:0,t:0,nx:0,ny:0,nz:0,part:'post'};
    const landingMarker=createLandingMarker();scene.add(landingMarker.root);
    disposers.add(()=>landingMarker.dispose());
    let landingPreview:{x:number;z:number}|null=null,previewX=Infinity,previewZ=Infinity,previewAge=1;
    const flight={cruiseHeight:departure?.ride==='jetpack'?departure.flightHeight:INITIAL_FLIGHT_HEIGHT,height:departure?.flightHeight??(returningFromArcade||(walkStart&&!lastSpotJet)?fieldSurfaceHeight(location.x,location.z):INITIAL_FLIGHT_HEIGHT),takeoffTime:1.05,startHeight:fieldSurfaceHeight(location.x,location.z),landTime:-1,landHeight:0,landing:null as {x:number;z:number}|null};
    saveArcadeDeparture.current=()=>saveIslandReturnPosition({version:1,x:location.x,z:location.z,yaw:player.root.rotation.y,ride:rideRef.current,flightHeight:flight.height,camera:{x:camera.position.x,y:camera.position.y,z:camera.position.z}});
    disposers.add(()=>{saveArcadeDeparture.current=()=>{};});
    // Summit Isle activities (lib/graphics/summitActivities.ts): built on demand; idle = a few comparisons per frame.
    const summitTravel=createSummitTravelTracker();// admin analytics: Sandbar crossings + how players arrive on Summit Isle
    const summitFun=createSummitActivities(scene,{teleport:(x,z,yaw)=>{location.x=x;location.z=z;velocity.x=velocity.z=0;rooftop.reset(x,z);player.root.rotation.y=yaw;arrivalFacing=yaw;walkBall.reset({x,y:rooftop.state.height,z,yaw});orb.x=x;orb.z=z;orb.vx=orb.vz=0;},impact:(x,y,z)=>ballEffects.impact(x,y,z)});
    disposers.add(()=>summitFun.dispose());
    // The Summit 5s practice area (lib/graphics/summitPractice.ts, owner Nov 24 2026): walk onto the pitch to practise; local only.
    // Off the pitch Town pays one x test per frame; everything is built on entry and disposed on exit.
    const practice=createSummitPractice(scene,{canvas:()=>renderer.domElement,root:()=>parent.parentElement,walkBall,
      player:()=>({x:location.x,y:rooftop.state.height,z:location.z,yaw:player.root.rotation.y,vx:velocity.x,vz:velocity.z}),
      place:(x,z,yaw)=>{location.x=x;location.z=z;velocity.x=velocity.z=0;rooftop.reset(x,z);player.root.rotation.y=yaw;arrivalFacing=yaw;walkBall.reset({x,y:rooftop.state.height,z,yaw});orb.x=x;orb.z=z;orb.vx=orb.vz=0;},
      nudge:(x,z)=>{location.x=x;location.z=z;},
      stowRide:()=>{if(rideRef.current!=='walk'&&rideRef.current!=='jetpack'){rideRef.current='walk';setRideMode('walk');}},
      // A picked-up practice ball on the walking ball: plain white with the classic dark panels (owner Nov 25 2026; the Kit Shop
      // skin steps aside); null = the player's own ball again.
      setBallStyle:style=>{if(style){if(shopBallOn){shopBallSkin.setDesign(null);shopBallOn=false;}ballAppearance.invalidate();ballAppearance.setStyle('classic','#ffffff');ballAppearance.invalidate();}
        else{const shopBall=shopBallSkin.setDesign(gearRef.current.ball);ballAppearance.invalidate();if(!shopBall)ballAppearance.setStyle(customizationRef.current.ball);else ballAppearance.bare();shopBallOn=shopBall;}},
      impact:(x,y,z)=>ballEffects.impact(x,y,z),goal:()=>{setGoals(n=>n+1);setScored(true);goalTimer=2.5;},wake:()=>wakeLoopRef.current?.()});
    disposers.add(()=>practice.dispose());
    if(shoreOn()){/* Nando's home on stilts (lib/rooms/legendHome/homeDoor.ts): where the player is, and the way back out */const g=globalThis as {__fiHomePort?:unknown};g.__fiHomePort={at:()=>({x:location.x,y:rooftop.state.height,z:location.z,busy:rideRef.current!=='walk'}),put:(x:number,y:number,z:number,yaw:number)=>{location.x=x;location.z=z;velocity.x=velocity.z=0;rooftop.reset(x,z,y);player.root.rotation.y=yaw;arrivalFacing=yaw;},/* the sleeping island is what the room's openings look out on (homeWorld.ts): its water, wind and clouds go on */isle:{scene,camera,own:()=>[player.root],nightY:()=>WATER_UNIFORMS.uWaterNight.value.y,step:(dt:number,still:boolean)=>{world.updateWater(dt,still);skyDome?.update(camera,timeRef.current,dt,!still);}}};disposers.add(()=>{delete g.__fiHomePort;});}
    yield;seg('cannon');const cannon=createBallCannon(scene,{teleport:(x,z,yaw)=>{location.x=x;location.z=z;velocity.x=velocity.z=0;rooftop.reset(x,z);player.root.rotation.y=yaw;arrivalFacing=yaw;},kick:()=>sound.ball('kick'),impact:(x,y,z)=>ballEffects.impact(x,y,z),splash:(x,y,z)=>ballEffects.splash(x,y,z)});// Summit Isle Ball Cannon (idle: flag checks)
    disposers.add(()=>cannon.dispose());
    const gashaStatic=world.gashaponStatic,gashaPrompt=createGashaponPrompt(scene,{...gashaStatic,hide:id=>{propReactions.settle();gashaStatic.hide(id);},show:id=>{propReactions.settle();gashaStatic.show(id);}});/* kick audit: a kick shake ends before the open machine's swap rewrites its runs */let gashaHovered=false;const gashaCanHover=(()=>{try{return matchMedia('(hover: hover)').matches;}catch{return true;}})();/* QA Nov 9 2026: a phone's tap leaves the Gashapon button :hover (sticky), which held the LAST machine hovered from anywhere, so the next machine's button opened the previous one */// gashapon machines: 12 distance checks per frame, the prompt only when near; desktop hover glow (12 ray/box tests while the pointer is on the canvas)
    disposers.add(()=>gashaPrompt.dispose());
    const stampPrompt=createStationStampPrompt(scene);disposers.add(()=>stampPrompt.dispose());const cafePrompt=createCafePrompt(scene);disposers.add(()=>cafePrompt.dispose());const s2Stores=S2G()?.st?.({scene,renderer,onOpen:()=>resetInputs()})??null;if(s2Stores)disposers.add(()=>s2Stores.dispose());/* stadium stores (S2, Dec 10 2026, DARK &lag_stadium2=1&s2_demo=1): two test shop fronts by the main gate until S1's facade mounts them; lazy chunk */let cafeHovered=false,cafeBoardAt=-1e9;const cafeButterflies=createCafeButterflies(scene,quality.phone);disposers.add(()=>cafeButterflies.dispose());const animals=ANIMALS.m?.animals(scene,{phone:quality.phone,solids:[world.obstacles],people:islandNpcs.entries,sun:{x:SUN_OFFSET[0],y:SUN_OFFSET[1],z:SUN_OFFSET[2]},compile:o=>renderer.compileAsync(o,camera,scene)}),animalsFrame={dt:0,x:0,y:0,z:0,speed:0,ball:null as {x:number;y:number;z:number}|null,camera,night:false,reduced:false,tier:0};if(animals)disposers.add(()=>animals.dispose());const gardenLife=gardenAnimals(scene,{phone:quality.phone,solids:[world.obstacles],people:islandNpcs.entries,sun:{x:SUN_OFFSET[0],y:SUN_OFFSET[1],z:SUN_OFFSET[2]},compile:o=>renderer.compileAsync(o,camera,scene),say:(t,x,y,z)=>{if(!reduced)emoteBubbles.showText(t,3.2,x,y,z);}}),gardenFrame={dt:0,x:0,y:0,z:0,speed:0,ball:null as {x:number;y:number;z:number}|null,camera,night:false,dusk:false,reduced:false,tier:0};if(gardenLife)disposers.add(()=>gardenLife.dispose());/* ?garden=1: cat, rabbit, hedgehog, frog, birds (lib/town/animals/garden) *//* ?animals=1: pigeons, gulls, ducks, crabs, small birds that live (lib/town/animals) */const insects=cove()?.insects(scene,renderer,camera,[world.obstacles,world.roofObstacles],quality.phone)??(gardenOn()?gardenInsects(scene,renderer,camera,[world.obstacles,world.roofObstacles],quality.phone):null);if(insects)disposers.add(()=>insects.dispose());/* ?cove=1 / ?shore=1: butterflies, bees, fireflies (lib/town/insects) */const cafeNetAt={x:0,y:0,z:0};cafeNetActions.current=()=>{if(!CAFE_NET_OPEN)return;const k=cafeButterflies.nearFly(location.x,location.z,CAFE_BUTTERFLIES.net);if(k<0||!cafeButterflies.netFly(k))return;netCafeButterfly();tapHaptic();sound.ui('click');};/* Café by the Sea (Nov 24 2026, seasideCafe.ts): hover outline + Visit café, the garden's monarchs */let stampHovered=false;const openStamp=(id:string)=>window.dispatchEvent(new CustomEvent(OPEN_STAMP_BOOK,{detail:{stamp:id}}));// Island stamp book (Nov 23 2026): station houses' hover outline + Collect stamp
    gashaponOpener.set(id=>gashaPrompt.focus(id,()=>gashaponPanel.open(id)));// Nov 9 2026 (owner): opening zooms onto the machine's glass first, like the vending machines
    disposers.add(()=>gashaponOpener.set(null));
    yield;seg('easel');const easel=createPaintEasel(scene,renderer,{wake:()=>wakeLoopRef.current(),player:()=>player.root});let easelSlot=0;// Summit Isle painting easel: idle = one compare per frame
    disposers.add(()=>easel.dispose());
    // Play-test hooks. The ones that MOVE the player (teleport, location, velocity, rooftop) are left off on the live site
    // (lib/dev/debugHooks.ts, Nov 8 2026); the game's own moves use the summitFun/cannon teleport ports above, not __fi2.
    const debugMove=debugMoveHooksAllowed(window.location.hostname);
    (window as unknown as {__fi2?:unknown}).__fi2={summitFun,practice,conductor,cannon,stampPrompt,get hudRenders(){return hudRenders.current;},get lessonPass(){return {phase:lessonRef.current,time:lessonTime,sleeping:loopSleeping,prediction:aimPrediction,record:lessonPass,defender:{...lessonDefender},threatVisible:threatRing.visible,aimVisible:aimLine.visible,camera,canvas:renderer.domElement};},positionStore,get hiddenTransforms(){return hiddenTransforms;},get renderStats(){return renderStats;},shadowCache,shadowVisibility,viewGate,shadowBatches,npcShadows,liveKnockout,player,characterArrival,coinHunt,treeDebris,rideRamps,rampMotion,streetTraffic,volleyballGame,music:music.getState,sound:sound.debug,scene,renderer,camera,games,world,openSea,coachPractice,islandNpcs,truckReactions,walkBall,rideTricks,jetActions,ballReactions,fieldSession,fieldTravel,...(debugMove?{location,velocity,rooftop}:{}),rideRef,vehicle,flight,flightPoses:flightMotion.poses,pendingRide,vending,vendingKick,pierTarget,bounds:ISLAND_BOUNDS,selectRide:(m:TravelMode)=>selectRide(m),get jobFrame(){return jobFrame;},jobMoves:()=>jobMoves,ball,emote:(e:number)=>emoteBus.fire(e),party,get emoteAsk(){return emoteAsk;},get duet(){return {...duet};},get emoteFx(){return {kind:emoteFx.kind,age:emoteFx.age,dur:emoteFx.dur};}};
    (window as unknown as {__fi2:Record<string,unknown>}).__fi2.lessonIsolation=lessonIsolation;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.openVending=(id:VendingMachineId)=>openVending(id);(window as unknown as {__fi2:Record<string,unknown>}).__fi2.vendingSpots=()=>vendingRef.current?.entries.map(e=>({id:e.machine.id,x:e.machine.x,y:e.machine.y,z:e.machine.z,yaw:e.machine.yaw,triangles:e.geometry.getAttribute('position').count/3}));/* screenshots / tests (scripts/shoot-comic-vending.cjs, tests/comic-vending.cjs): open a named machine's close-up */// lesson isolation, both looks (tests / probes: .skip, .stats)
    (window as unknown as {__fi2:Record<string,unknown>}).__fi2.trains=world.trainRun;// Island Line trains (tests / gfx probe: .drawn, .cluster)
    // ?prebuilt=1 status for test harnesses (pbverify-*.cjs): active = this island came from the baked packs (no fallback)
    Object.defineProperty((window as unknown as {__fi2:Record<string,unknown>}).__fi2,'prebuilt',{configurable:true,get:()=>{const phase=prebuiltState();let chunks=0,baked=0;scene.traverse(o=>{if((o as T.Mesh).isMesh&&o.name.startsWith('island-chunk-')){chunks++;if(o.userData.mergeIndex!==undefined&&!o.name.includes((((o as T.Mesh).material as T.Material)?.uuid)||'\u0000')||/^island-chunk-(cove|west|north-hills|road-isles|stadium-bank|east-green)|:cove-palms$/.test(o.name)/* the new island's hills and plants: always grown on the device */)baked++;}});
     return {active:(phase==='ready'||phase==='done')&&chunks>0&&baked===chunks,phase:phase??'off',chunks,reason:prebuiltWhy()};}});
    disposers.add(()=>{delete (window as unknown as {__fi2?:unknown}).__fi2;});
    (window as unknown as {__fi2:Record<string,unknown>}).__fi2.meTumble=meTumble;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.liveJoin=liveJoin;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.liveGames=games;/* headless checks: join a live game *//* headless checks: my ball knock-over tumble (lib/town/ballKnock.ts) */
    (window as unknown as {__fi2:Record<string,unknown>}).__fi2.motionResolution=motionResolution;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.swimRes=swimRes;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.fishRes=fishRes;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.groundLift=groundLift;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.depth={lift:depthLift,rise:lawnRise,groundAt:depthGroundAt,stats:depthStats,weight:depthWeight,probe:depthProbe};/* headless checks: town kerb depth (lib/town/townDepth.ts) */(window as unknown as {__fi2:Record<string,unknown>}).__fi2.elevBuild=elevBuild;/* headless checks: elevation (lib/town/elevation.ts) */(window as unknown as {__fi2:Record<string,unknown>}).__fi2.easel=easel;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.stadiumSit=stadiumSit;/* headless checks: stadium seats */(window as unknown as {__fi2:Record<string,unknown>}).__fi2.gasha=gashaPrompt;/* headless checks: gashapon hover + zoom */(window as unknown as {__fi2:Record<string,unknown>}).__fi2.wildBugs=wildBugs;/* play-tests (scripts/check-bug-squad-browser.cjs): place the player like the summit rides do */if(debugMove)(window as unknown as {__fi2:Record<string,unknown>}).__fi2.mapTravel=(to:string)=>mapGo.current(to);if(debugMove)(window as unknown as {__fi2:Record<string,unknown>}).__fi2.teleport=(x:number,z:number,yaw=0)=>{location.x=x;location.z=z;velocity.x=velocity.z=0;rooftop.reset(x,z);player.root.rotation.y=yaw;arrivalFacing=yaw;walkBall.reset({x,y:rooftop.state.height,z,yaw});orb.x=x;orb.z=z;orb.vx=orb.vz=0;};
    /* release smoke check (scripts/smoke-fishing.mjs): analytics count probe, off a production host and only when the page opted in */if(countProbeAllowed(window.location.hostname,(window as unknown as {__fiCountProbe?:unknown}).__fiCountProbe))(window as unknown as {__fi2:Record<string,unknown>}).__fi2.counts=startCountProbe();
    (window as unknown as {__fi2:Record<string,unknown>}).__fi2.rides=animalRides;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.rideSplash=rideSplash;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.rideSand={at:rideSand.at,ease:sandEase.out};(window as unknown as {__fi2:Record<string,unknown>}).__fi2.swimFx=swimFx;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.emoteTest={emoteFx,moveFx,moveWheelState,get nudge(){return moveNudge.amount;},hfBag,emoteCam,ctxFx,fakeFriends,passOut,get passOn(){return passOnBall;},ball,get npc(){return emoteNpc;},get why(){return rideScript.why+'|'+emoteCam.why;},get rideScript(){return rideScript.s?{label:rideScript.s.label,emote:rideScript.s.emote,age:rideScript.age,brake:rideScript.brake,on:rideScript.on}:null;},...(debugMove?{velocity,location}:{})};/* play-tests: force the shuffled bag, read the running variation */// water P1b probes
    if(process.env.NODE_ENV!=='production')void import('../lib/dev/fxStage');// effect review stage (scripts/shot-comic-fx.cjs); never in production builds
    (window as unknown as {__fi2:Record<string,unknown>}).__fi2.water=water;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.sharkCircle=sharkCircle;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.waterProbe=waterProbe;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.partyHeat=()=>party?{shown:party.shown,rigs:party.rigs}:null;/* heat checks (scripts/check-mp-heat-recheck.cjs) */(window as unknown as {__fi2:Record<string,unknown>}).__fi2.water=water;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.sharkCircle=sharkCircle;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.waterProbe=waterProbe;
    // Heat pass 4: thermal fallback tiers + Battery saver (lib/graphics/heatTier). Tier 0 (default) changes nothing.
    // Fishing focus mode (lib/graphics/focusMode.ts): one switch freezes the background while the fishing shot is on.
    // Since Oct 12 2026 (user: "dont have npcs move in at all") everything holds still while fishing, near or far; ?fishfocus=near
    // brings back the old live ring (anything within FOCUS_LIVE_M of the angler kept moving) and ?fishfocus=0 turns it off (A/B).
    const focusParam=new URLSearchParams(window.location.search).get('fishfocus'),focus=createFocusMode(scene,renderer,camera),focusAllowed=focusParam!=='0',focusNearLive=focusParam==='near',FOCUS_LIVE_M=30;
    disposers.add(()=>focus.dispose());
    const focusLive={games:true,traffic:true,volleyball:true,coaches:true};
    // Match focus (owner, Nov 5 2026: "pause everything else on the island while playing the game"; lib/town/matchFocus.ts): while I am
    // JOINED in a live match the background holds still (townsfolk, traffic, groups, ferry, lighthouse, sea life, bugs, fruit, beach finds)
    // and the ball hunt sleeps; ?matchfocus=0 turns it off (A/B runs).
    const matchFocus=createMatchFocus(new URLSearchParams(window.location.search).get('matchfocus')!=='0');(window as unknown as {__fi2:Record<string,unknown>}).__fi2.matchFocus=matchFocus;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.waterClock=()=>WATER_UNIFORMS.uWaterTime.value;
    const MATCH_HOLD={x:0,z:0,r:-1,still:true};
    if(lagOn('behind')){const t=window.setTimeout(()=>{void import('@/lib/graphics/behindHouses').then(m=>{if(disposed)return;const b=m.createBehindHouses({renderer,scene,camera,busy:()=>propReactions.active||areaFilling()});disposers.add(()=>b.dispose());Object.assign((window as unknown as {__fi2?:object}).__fi2??{},{behind:b});}).catch(()=>{});},25_000);disposers.add(()=>window.clearTimeout(t));}/* DARK: what houses hide is not drawn while the camera stands still */
    yield;seg('heat');const heat=createIslandHeat({renderer,sun,resolution:motionResolution,npcs:islandNpcs,traffic:streetTraffic,governed:quality.phone,shadowFixed:comicOn()&&forcedShadowSize()!==null});(window as unknown as {__fi2:Record<string,unknown>}).__fi2.heat=heat;const stadLag=lagOn('stadheat')||lagOn('stadres');let stadArea=false;/* lag_stadheat / lag_stadres (lib/town/stadiumLag.ts): the stadium area each frame */const shadowSkipState={x:0,y:0,z:0,q:new T.Quaternion(),ok:false};(window as unknown as {__fi2:Record<string,unknown>}).__fi2.shadowSkip={get on(){return heat.skipping;},mode:shadowSkipMode(),limits:SHADOW_SKIP_LIMITS};(window as unknown as {__fi2:Record<string,unknown>}).__fi2.propReactions=propReactions;/* probe: kick reactions (leftovers B fence strip) */(window as unknown as {__fi2:Record<string,unknown>}).__fi2.chatter={slots:npcChatter.slots,where:(id:string)=>islandNpcs.entries.find(e=>e.id===id)?.position};(window as unknown as {__fi2:Record<string,unknown>}).__fi2.focus=focus;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.islandWater=world.islandShore;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.clearWin=clearWin;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.propReactions=propReactions;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.propSpecs=propSpecs;if(quality.phone&&heatOptions().lambertScenery)applyLambertScenery(scene);// visible option, off by default
    disposers.add(()=>heat.dispose());
    sharpenSceneTextures(scene,renderer.capabilities.getMaxAnisotropy());// quality pass: crisp textures at grazing angles
    // Water P2 (lib/town/water/diveSpots.ts, diveSession.ts, diveRuntime.ts; lib/graphics/diveRoom.ts, diveBuoys.ts): the diving
    // spots. At the surface: a lighter patch in the ocean shader (uniforms written once, here) and the dive-flag buoy (one instanced
    // draw, bobbing on the water clock in the vertex shader). Swimming into a patch shows "Dive"; a tap swaps the island for the
    // sealed underwater room (the island is neither stepped nor drawn while you dive) until you surface; the room is then disposed.
    const diveBuoys=createDiveBuoys(DIVE_SPOTS);scene.add(diveBuoys.root);
    const diveWreckTops=createDiveWreckTops(scene);// the stranded wrecks' tops out of the water near a wreck zone (lib/graphics/diveWreckTop.ts; HUD tick, hidden at heat tier 3+)
    disposers.add(()=>diveWreckTops.dispose());
    const divePreview=createDivePreview(scene,(x,z)=>{const f=world.islandShore.field;return f?clearBedDepthAt(f,x,z):Infinity;},clearWin.shoalMaterial(),undefined,conductor.on?conductor:null);for(const m of [...divePreview.meshes,...divePreview.tellMeshes,divePreview.decal])m.userData.nbPreissue='late';/* noblock2: linked before a shoal is near (they are hidden until then); first-draw: after the first seconds */// the see-through shoal's seabed preview under the 2 nearest patches (lib/graphics/divePreview.ts)
    disposers.add(()=>divePreview.dispose());
    // The reef's going under / coming up (water audit #6): a short soft blend through the zone's own water colour (the room's fog),
    // never brighter than the water (`.water-under.is-reef`, app/globals.css), instead of the bright splash-down flash.
    const showUnderTint=(color?:string)=>{if(reduced)return;const tint=uiElement<HTMLElement>('[data-water-under]');if(tint){tint.hidden=false;tint.classList.remove('is-on');tint.classList.toggle('is-reef',!!color);tint.style.backgroundColor=color??'';void tint.offsetWidth;tint.classList.add('is-on');waterTintUntil=performance.now()+(color?REEF_TINT_MS:UNDER_TINT_MS);}};
    // Shared reefs (docs/multiplayer-rooms-design.md Phase 5): divers in the same reef see each other; the layer lives only while under.
    let reefParty:ReefParty|null=null;const reefLocal={x:0,y:0,z:0,facing:0,speed:0,busy:false,hidden:false},reefInvite={n:-1,world:false,v:{text:'',aria:''}};
    const endReefParty=()=>{if(party)party.setRoomLayer(null);reefParty?.dispose();reefParty=null;};disposers.add(endReefParty);
    yield;seg('dive');const dive=createDiveRuntime({scene,renderer,camera,player,phone:quality.phone,reduced:()=>reduced,lite:()=>heat.tier>=2,ui:sel=>uiElement(sel),place:(el,l,t)=>placeEntryPrompt(el,l,t),hide:(el,h)=>setUIHidden(el,h),
      /* Shared reefs: "Dive in: 2 friends exploring" while others are under at this spot (the door hint's cached count; one object per count) */
      entrySeed:()=>{const y=party?partyStore.get().you:undefined;return typeof y==='number'&&y>=0?y:null;},/* shared reefs: divers start a step apart */
      invite:spot=>{const n=party?party.roomCount(reefRoom(spot.area)):0;if(n<=0)return null;const w=partyStore.get().kind==='world';if(n!==reefInvite.n||w!==reefInvite.world){reefInvite.n=n;reefInvite.world=w;reefInvite.v={text:reefPromptText(n,w),aria:reefPromptAria(n,w)};}return reefInvite.v;},
      beforeRender:(_s,cam,dt)=>{if(reefParty)reefParty.update(dt,performance.now(),cam);},
      /* Seamless Explore: the way out across the edge lands in water deep enough for the duck-dive (else swims up; never land or a pier) */
      water:(x,z)=>water.edgeWaterAt(x,z),
      /* Explore delight (Oct 21 2026): no whale / a still sparkle at heat tier 3+ / Battery saver (reduced motion is added in the runtime);
         the whale song and its once-per-zone chime, the friend's wave / high five (the pop when the hands meet), today's sparkle */
      calm:()=>heat.tier>=3,whale:ev=>{if(ev==='pass'){countDiveWhale();sound.whaleSong();}else{tapHaptic();sound.ui('expand');}},
      emote:(kind,ev,first)=>{if(ev==='start'){if(first)countDiveEmote();tapHaptic();if(kind==='wave')sound.ui('click');}else{sound.ui('path-pop');tapHaptic();}},
      sparkle:()=>{countDiveSparkle();tapHaptic();sound.ui('path-pop');},
      entered:(spot,edge)=>{if(edge)countDiveEnterEdge();else countDiveStart();music.setDucked(true);sound.move(rideRef.current,0,false);reefStore.clearHint();/* Oct 25 2026: a waiting reef hint never shows over the reef (the hint tick sleeps while under) *//* Explore v2: the island's music and footstep / wind bed stop while under (the reef bed plays) */if(spot.theme.wreck)countDiveWreckVisit();if(water.diveActive)water.surfaceDive(true);water.state.fast=false;velocity.x=velocity.z=0;diveLift.up=diveLift.down=false;
        if(edge){showUnderTint(spot.theme.water);}/* Seamless Explore (diveEdge.ts): swum in under the water across the zone's edge: no splash or plunge, only the soft blend through the zone's water colour (none with reduced motion: an instant swap) */
        else{ballEffects.splashDown(location.x,WATER_LEVEL,location.z,.35,reduced);sound.waterPlunge();showUnderTint(spot.theme.water);tapHaptic();}/* the duck-dive's plunge; the dive frame then feeds sound.swim under (low-pass bed) */
        waterStore.set({reef:true,reefLesson:waterStore.get().reefLesson+1});
        /* Shared reefs: the friend layer in the dive scene, sending this reef's room pose (the island runtime forwards its beat to it) */
        endReefParty();const room0=dive.room;if(party&&room0){reefParty=createReefParty({scene:room0.scene,area:spot.area,phone:quality.phone,reducedMotion:()=>reduced,onEmoteSeen:countEmoteSeen,
          local:()=>{const st=dive.session.state;reefLocal.x=st.x;reefLocal.y=st.y-1.15;reefLocal.z=st.z;reefLocal.facing=st.yaw;reefLocal.speed=Math.hypot(st.vx,st.vz);reefLocal.hidden=document.hidden;return reefLocal;}});if(reefParty)party.setRoomLayer(reefParty);}
        wakeLoop();},
      surfaced:(spot,reason)=>{if(reason==='edge')countDiveExitEdge();else countDiveSurface();music.setDucked(false);endReefParty();/* shared reefs: the reef layer ends (the next island pose warps back) */waterStore.set({reef:false});if(reason==='leave')return;
        // Seamless Explore (diveEdge.ts): swum out across the zone's edge. The island wakes with the diver just outside the blob on the
        // bearing they left by, still under (the duck-dive goes on: tint, fog, bubbles, the breath ring, Q to come up), heading on outward;
        // the follow camera moves with them (no swoop across the zone). Too shallow there: they come up and swim.
        if(reason==='edge'){const e=dive.edgeExit,st=dive.session.state,sp=Math.min(SEA_SWIM_SPEED,Math.hypot(st.vx,st.vz));camera.position.x+=e.x-visualLocation.x;camera.position.z+=e.z-visualLocation.z;
          location.x=previousLocation.x=visualLocation.x=e.x;location.z=previousLocation.z=visualLocation.z=e.z;velocity.x=Math.sin(e.yaw)*sp;velocity.z=Math.cos(e.yaw)*sp;player.root.rotation.y=e.yaw;
          if(!(e.under&&water.underNow())){ballEffects.drips(location.x,WATER_LEVEL,location.z,reduced);sound.waterSurface();}showUnderTint(spot.theme.water);wakeLoop();return;}
        if(reason==='fly'){location.x=previousLocation.x=visualLocation.x=spot.surface.x;location.z=previousLocation.z=visualLocation.z=spot.surface.z;velocity.x=velocity.z=0;return;}/* R / the switcher: back at the buoy, then flyUp() launches */
        // Back at the buoy, treading water: a splash and drips from the ring pool, the surfacing plip; the island resumes.
        location.x=previousLocation.x=visualLocation.x=spot.surface.x;location.z=previousLocation.z=visualLocation.z=spot.surface.z;velocity.x=velocity.z=0;
        ballEffects.splashDown(location.x,WATER_LEVEL,location.z,.45,reduced);ballEffects.drips(location.x,WATER_LEVEL,location.z,reduced);playCues(SURFACE_CUES);sound.waterSurface();showUnderTint(spot.theme.water);water.gasp();/* Oct 25 2026: two deep breaths at the buoy */wakeLoop();},
      found:(f,first,at)=>{if(first){countDiveFind();if(f.kind==='relic'&&dive.session.state.spot?.theme.wreck)countDiveWreckFind();if(f.kind==='ball'){countDiveBallFind();const zone=at??dive.session.state.spot;if(zone)earnForDiveBall(zone,f);/* the card choice; DiveHud holds it until the lesson card closes */}}tapHaptic();sound.ui('click');if(f.kind==='clam'||f.kind==='ball')document.dispatchEvent(new CustomEvent('fi2-path-cue',{detail:'path-pop'}));},
      credit:(id,coins,reason)=>{void beachWallet.credit(id,coins,reason);},
      low:()=>diveStore.set({note:DIVE_LOW_NOTE}),out:()=>{countDiveBreathOut();diveStore.set({note:DIVE_OUT_NOTE});},
      crest:()=>countDiveCrest(),fly:()=>flyFromReef(),
      /* Explore v2: a pickup, a restored reef, an underwater goal (sounds from the existing set, haptics, totals-only analytics) */
      picked:(kind,first)=>{if(first)countDivePick();tapHaptic();sound.ui(kind==='treasure'?'path-pop':'click');},
      restored:()=>{countDiveRestore();tapHaptic();sound.ui('expand');},goal:()=>{countDiveGoal();tapHaptic();sound.ui('expand');}});
    disposers.add(()=>{dive.dispose();diveBuoys.dispose();});
    dive.slots(location.x,location.z);
    diveActions.current=()=>{if(dive.diving){dive.use();return;}if(SAND.d?.())return;if(water.state.phase==='swim'&&!animalRides.riding&&dive.start())sound.ui('click');};
    disposers.add(()=>{diveActions.current=()=>{};});
    (window as unknown as {__fi2:Record<string,unknown>}).__fi2.dive=dive;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.reefParty=()=>reefParty?{room:reefParty.room,shown:reefParty.shown,rigs:reefParty.rigs,friends:reefParty.debugFriends()}:null;/* headless checks (shared reefs): who this diver sees */(window as unknown as {__fi2:Record<string,unknown>}).__fi2.reefHints=()=>{const o:Record<string,string>={};scene.traverse(c=>{if(c.name==='party-door-hint'&&c.visible&&c.userData.text)o[`${c.position.x.toFixed(0)},${c.position.z.toFixed(0)}`]=String(c.userData.text);});if(new URLSearchParams(window.location.search).has('reefdebug'))o.debug=JSON.stringify({counts:DIVE_SPOTS.map(s=>party?party.roomCount(reefRoom(s.area)):-1),members:partyStore.get().members.map(m=>[m.id,m.room,m.presence])});return o;};(window as unknown as {__fi2:Record<string,unknown>}).__fi2.diveBuoys=diveBuoys;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.divePreview=divePreview;
    const targetMovement=(target:BallHitTarget):{canMove:(nx:number,nz:number)=>boolean;move:(nx:number,nz:number)=>void}=>( {canMove:(nx,nz)=>rooftop.canLand(nx,nz)&&Math.abs(rooftop.surface(nx,nz)-target.y)<.3,move:(nx,nz)=>{const npc=islandNpcs.entries.find(e=>'npc:'+e.id===target.id);if(npc){npc.position.x=nx;npc.position.z=nz;return;}const volleyball=volleyballGame.entries.find(e=>'npc:'+e.id===target.id);if(volleyball){volleyball.position.x=nx;volleyball.position.z=nz;return;}const coach=coachPractice.entries.find(e=>'npc:'+e.id===target.id);if(coach){coach.offset.x+=nx-coach.position.x;coach.offset.z+=nz-coach.position.z;coach.position.x=nx;coach.position.z=nz;return;}for(const field of games.entries){const prefix='field:'+field.venue.id+':';if(target.id.startsWith(prefix)){const actor=field.sim.players[target.id.slice(prefix.length)];if(actor){const f=liveFieldPoint(field.venue,nx,nz);actor.x=f.x;actor.y=f.y;actor.vx=actor.vy=0;}break;}}}} );
    // Friends' kicked balls vs MY townspeople (relay v1.2 balls; each screen knocks its own NPCs, the same reaction and threshold as my ball).
    const NO_TARGETS:BallHitTarget[]=[];let knockTargets:BallHitTarget[]=NO_TARGETS;
    const friendBallKnock=(x:number,y:number,z:number,vx:number,vz:number)=>{for(let i=0;i<knockTargets.length;i++){const t=knockTargets[i];if(!ballReactions.get(t.id)&&ballTouches(x,y,z,t.x,t.y,t.z,.9)){ballReactions.hit(t,vx,vz,'classic',targetMovement(t));return;}}};
    let truckHitAge=0,lastHitTruck=-1;const lastTruckHitPosition={x:0,z:0},lightRidePosition=new T.Vector3();
    const previousLocation={...location},visualLocation={...location};let previousFlightHeight=NaN;// the flight height drawn between ticks (lib/town/flightRender.ts)
    /** A height counted from the raised town's ground under the player (elevation.ts; the height itself without ?shore=1): doors, nets and the pond ask how far the feet are off the ground, not off the sea. */
    const overLand=(y:number)=>y-lateLift(visualLocation.x,visualLocation.z);
    const keys=new Set<string>(),camTarget=new T.Vector3(),lookAt=new T.Vector3(),walkOffset={x:18,z:30},walkLead={x:0,z:0},landscapeDolly=createDollyEase();
    yield;seg('jetpack');const jetpackBreakup=createJetpackBreakup();scene.add(jetpackBreakup.root);
    disposers.add(()=>jetpackBreakup.dispose());
    let spinCrashAge=Infinity;
    /* what a street car is hit with: the speed the last frame's steps began with (the car's own box has stopped the rider by the time the
       traffic looks) and the rider's reach */
    const hitBy={x:0,z:0,get radius(){return rideRef.current==='walk'?.32:RIDE_RADIUS;},get nose(){return RIDE_NOSE[rideRef.current];}};
    const renderStats={rendered:0,skipped:0,sleeps:0,idleRide:0};islandFramesRef.current=()=>renderStats.rendered;/* roomExitSettle: the card offer counts island frames after a room closes */let loopSleeping=false,resizeRevision=0,idleSince=0,idleRevision=-1,idleAppearance:CharacterCustomization|null=null,idleTimeOfDay='',idleGrace=0;
    // A quiz question waiting for its answer (or answered, once its replay has ended or paused) sleeps like a menu once the camera
    // has settled. Canvas gestures bump quizInput and wake it.
    let idleQuiz='',quizInput=0,cameraMoving=false,lastCameraZoom=1;const lastCameraPosition=new T.Vector3(),lastCameraQuaternion=new T.Quaternion();
    const wakeQuizInput=(event:Event)=>{if(!fieldSession.current?.quiz||event.type==='pointermove'&&!(event as PointerEvent).buttons)return;quizInput++;wakeLoop();};
    for(const name of ['pointerdown','pointermove','wheel','touchstart','touchmove'] as const)renderer.domElement.addEventListener(name,wakeQuizInput,{passive:true});
    disposers.add(()=>{for(const name of ['pointerdown','pointermove','wheel','touchstart','touchmove'] as const)renderer.domElement.removeEventListener(name,wakeQuizInput);});
    const domCache=new Map<string,HTMLElement>();const uiElement=<E extends HTMLElement>(selector:string)=>{const previous=domCache.get(selector);if(previous?.isConnected)return previous as E;const el=parent.parentElement?.querySelector<E>(selector);if(el)domCache.set(selector,el);return el;};
    /** Door "Enter" prompts (QA11 A-1): the projected door point, but globals.css keeps the pill below the HUD row and below a
     *  "Talk to …" prompt (the same :has() stacking rule as the ball-hunt hint), so it never overlaps another tap target. */
    let hudX=NaN,hudZ=NaN,hudJuggling:boolean|undefined,signalMode='',hudStreak=0,streakKey=0;
    let viewportW=1,viewportH=1;
    // Heat (overnight audit F2): a leaving field card used to rewrite disabled/tabindex on every frame of its 350 ms fade (each write is a
    // mutation that can restyle the page's :has() rules). Write only on change, like setUIHidden.
    const setCardInactive=(button:HTMLButtonElement)=>{if(!button.disabled)button.disabled=true;if(button.tabIndex!==-1)button.tabIndex=-1;};
    let uploadGate:UploadGate|null=null,groundGate:UploadGate|null=null;let canvasGate:CanvasUploadGate|null|undefined;const uploadDone=(st:UploadGate['stats'])=>{(window as Window&{__fiUpload?:unknown}).__fiUpload=st;};
    let pxLiftSeen=0;const pxAt={x:0,z:0};const gridLate=lagOn('grid')?FRAME_LATE_MS:Infinity,trainSmooth=lagOn('trainsmooth'),fishActive=lagOn('fishactive');// lag_grid: a late frame restarts the 33.3 ms grid (lib/town/frameCap.ts)
    const pacer=lagOn('vsync')?new VsyncPacer(l=>beacon(l)):null,capSlot=(now:number,last:number,interval:number)=>pacer?pacer.slot(now,last,interval,FRAME_SLOT_TOLERANCE_MS,gridLate):frameCapSlot(now,last,interval,FRAME_SLOT_TOLERANCE_MS,gridLate);// lag_vsync (v2, vsync2 Dec 3): measure the display continuously, count whole periods, fail safe to the time grid; beacons vs:rate / vs:fallback (frameCap.ts VsyncPacer)
     // lag_fps60 (DARK, FPS60-DEC4.md; lib/town/fps60.ts): 60 fps on eligible phones with a governor; split rate (townsfolk on even frames, the shadow map on odd ones).
     const F6=lagOn('fps60')?fps60Mod():null;if(lagOn('fps60')&&!F6)beacon('fps60:lazy miss');/* rc-28: lag_fps60's code is a lazy chunk (fps60Lazy.ts) */const f60=F6?(()=>{let q:URLSearchParams;try{q=new URLSearchParams(window.location.search);}catch{q=new URLSearchParams();}
       const v=F6!.fps60Eligible({ua:navigator.userAgent,w:screen.width,h:screen.height,reducedMotion:window.matchMedia('(prefers-reduced-motion: reduce)').matches,extra:q.get('fps60_class'),tablet:!!tabCfg/* TABPX-DEC6: the tablet class only under the budget */});
       {const hv=q.get('fps60_heavy');if(hv!==null)for(const k of Object.keys(F6!.FPS60_HEAVY))F6!.FPS60_HEAVY[k]=hv.split(',').includes(k);}/* phone A/B: `&fps60_heavy=swim,dive` = only those scenes stay at 30 (default: F6!.FPS60_HEAVY) */
       const gov=new F6!.Fps60Governor(l=>beacon(l),q.get('fps60_force')==='1'&&v.ok,v.ok?'':`${v.why}${v.cls?' '+v.cls:''}`);beacon(v.ok?`fps60:class ${v.cls}`:`fps60:off ${gov.why}`);setActiveFps60(gov);disposers.add(()=>setActiveFps60(null));
       const R=4096,rec={t:new Float64Array(R),iv:new Float32Array(R),wk:new Float32Array(R),on:new Uint8Array(R),n:0};
       const parts=F6!.fps60Parts(q);gov.quick=parts.sw;gov.retry=parts.retry;if(parts.lp||parts.retry)beacon(`fps60:fix ${[parts.lp?'lp':'',parts.retry?'retry':''].filter(Boolean).join(',')}`);/* TABPX-DEC6: lowpower meter + retry back-off (on with lag_fps60) */if(parts.ip||parts.shd||parts.sw||parts.cov||parts.badge||parts.demo)beacon(`fps60:v2 ${(['ip','shd','sw','cov','badge','demo'] as const).filter(k=>parts[k]).join(',')}`);/* ROUND 2 sub-switches (FPS60-DEC4.md ROUND 2): all off = round 1 */
       const o={gov,meter:Object.assign(new F6!.RafMeter(),{low:parts.lp}),split:q.get('fps60_split')!=='0',npc60:q.get('fps60_npc')==='60',sh:q.get('fps60_sh'),parity:0,npcAcc:0,npcDt:0,fast:true,px0:-1,wasOn:false,rec,
         parts,ip:parts.ip?new F6!.NpcInterp():null,stepped:true,demo30:false,swOn:false,swPend:-1,swFrom:0,swTo:0,swWhy:'',swCount:0,areaMs:0,
         badge:parts.badge&&q.get('fps')==='1'?F6!.createFps60Badge(gov,parts.demo,to60=>{o.demo30=!to60;if(to60)gov.kick(performance.now());beacon(`fps60:demo ${to60?60:30}`);}):null,
         probe:null as null|(()=>void),softAt:-1e9,progN:-1,
         /** ROUND 2 fps60_sw: this frame is not judged: an area streams, or did within SOFT_TAIL_MS (its packs' first draws upload and
          *  link right after the fill), or this frame linked a new shader program (first sight of something: one-off, at 30 too). */
         soft(t:number):boolean{const pn=renderer.info.programs?.length??0;if(areaFilling()||pn!==o.progN&&o.progN>=0)o.softAt=t;o.progN=pn;return t-o.softAt<F6!.FPS60_GOV.softTailMs;},
         record(t:number,iv:number,wk:number,on:boolean){const i=rec.n%R;rec.t[i]=t;rec.iv[i]=iv;rec.wk[i]=wk;rec.on[i]=on?1:0;rec.n++;}};
       if(o.badge)disposers.add(()=>o.badge?.dispose());
       (window as unknown as {__fiFps60?:unknown}).__fiFps60={gov,meter:o.meter,rec,o,get npcs(){return islandNpcs;},get player(){return player;},get camera(){return camera;},get games(){return games;},get scene(){return scene;}};return o;})():null;
     /** ROUND 2 `fps60_cov` (FPS60-DEC4.md ROUND 2 item 4): the Scene root stops auto-updating its own (identity) matrix, so the matrix walk no
      *  longer forces every static child's matrixWorld to be recomputed each frame (JS-FRAME-PROFILE-DEC2.md ablation: -0.65 ms / frame at
      *  4x, 23 % of updateMatrixWorld); movers still update through their own matrixAutoUpdate. Nothing moves the Scene root. */
     if(f60?.parts.cov){scene.matrixAutoUpdate=false;scene.updateMatrix();scene.updateMatrixWorld(true);}
     /** ROUND 2 `fps60_ip`: the townsfolk rig roots in entry order (entries only grow: fillFar appends). */
     let ipRoots:InterpRoot[]=[],ipLen=-1;const ipR=()=>{const E=islandNpcs.entries;if(E.length!==ipLen){ipLen=E.length;ipRoots=E.map(e=>e.rig.root);}return ipRoots;};
     /** lag_fps60 split rate: called once per island frame before the townsfolk step; true = step them now with f60NpcDt (the summed dt). */
     let f60NpcDt=0;const f60Npc=(dt:number):boolean=>{if(!f60){f60NpcDt=dt;return true;}
       const on=f60.gov.on,split=on&&f60.split;f60.parity=on?f60.parity^1:0;const half=split&&(f60.sh==='2'||f60.sh!=='1'&&!f60.fast);heat.setFps60(on,half,f60.parity===1);
       f60.npcAcc+=dt;if(split&&!f60.npc60&&f60.parity===1){f60.stepped=false;return false;}f60.stepped=true;f60NpcDt=f60.npcAcc;f60.npcAcc=0;return true;};
    const lagGc=lagOn('gc'),ballTargetList=createBallTargetList(),ballTargetSources={npcs:islandNpcs.entries,volley:volleyballGame.entries,volleyVisible:false,coach:coachPractice.entries,fields:games.entries};// lag_gc
    let warmQ:WarmQueue|null=null,warmSpeed=0;const warmFly=(()=>{try{return new URLSearchParams(window.location.search).get('warm_fly')==='1';}catch{return false;}})();/* measurement only (smooth-warm2): `&warm_fly=1` = no speed pause, the headroom rule alone *//* lag_warm: the player's recent speed (m/s, held ~1-2 s after a stop): the warm pauses only while moving fast on a ride / the jetpack */disposers.add(()=>{if(warmQ){registerWarmQueue(renderer,null);warmQ.dispose();warmQ=null;}});// lag_warm: programs linked before first sight (lib/graphics/warmQueue.ts)
    let settle:((waiting?:boolean)=>boolean)|null=null,drawnAt=0/* the island first drawn behind the card */,playCompile:PlayCompile|null=null,compileHold=false,nbHold=0,seaLate=false,nbIssued=false,lwPrimed=false,essW:EssWait|null=null,essOn=essReadyOn();/* coldfreeze lag_essready (lib/graphics/coldFreeze.ts): the essential programs complete + first-used before the card drops *//* noblock2: the card stays up until frame 0's programs linked (NB_HOLD_MS cap) */// lag_compile: Town's real scene compiled behind the loading card (lib/graphics/playCompile.ts)
    let firstFrame=true,lastRendered=0,shadowElevation=0,boostLean=0,dashFace=NaN,dashTail=0,flightHeading=player.root.rotation.y;
    if(konbiniInpage||museumInpage||shopInpage||arcadeInpage){roomBridge.current={renderer,camera,party:party??null,blocked:()=>firstFrame||!!lessonRef.current||!!learningFormat.current||!!fieldSession.current||liveJoin.joined||trainRideStore.get().riding||!!SAND.w};if(conductor.on||lagOn('roomslice'))roomSliceBusySet(()=>rideRef.current==='jetpack');/* roomtex (Dec 6, DARK): room slices wait while flying (lib/rooms/roomSlice.ts) */disposers.add(()=>{roomBridge.current=null;});}sandBoot({scene,renderer,camera,people:()=>[player.root,vehicle.root,ball,...npcs.map(n=>n.root)],obs:world.obstacles,solids:world.roofObstacles,onOpen:()=>resetInputs(),walk:()=>selectRide('walk'),fly:()=>rideRef.current==='jetpack',rt:rooftop,npcs:islandNpcs,mute:m=>{setSoundMuted(m);sound.setMuted(m);},sea:{at:location,prev:previousLocation,seen:visualLocation,v:velocity,water,probe:waterProbe,allow:waterWalk.allow,heat,wake:wakeLoop,dive,tap:tapPlayer,near:publicTick}},f=>disposers.add(f));// rooms R2: what the in-page room host needs (one renderer per page)
    disposers.add(handsFull(()=>!!SAND.w||!!moveFx.s||!!rideScript.s||emoteFx.kind>=0||jetActions.state.phase!=='idle'||walkBall.state.mode==='windup'||walkBall.state.kick>0||!!roofJumpMotion(rooftop.jump,rideRef.current)));/* no part is loaded ahead of time while you dive or are in the middle of a move */
    // Summit Isle hops (lib/town/slopeHop.ts): the landing squash (strength 0…1, age s), the in-air pitch, and the camera's eased height.
    let hopSquash=0,hopAge=9,hopPitch=0,camGroundY=NaN;
    const coarse=window.matchMedia("(pointer: coarse)").matches;
    const pitchVisibility=createPitchVisibility(),fieldCardExit=new Map<HTMLButtonElement,number>();
    let {right:shadowRight,up:shadowUp}=sunBasis();
    const islandShadowFit=createIslandShadowFit(sun);// the sun's shadow box follows the camera's view, terrain heights included (Summit Isle cut-off fix)
    let last=performance.now(),frame=0,elapsed=0,accumulator=0,disposed=false,lastDistrict:District='coast',lastHud=0,goalTimer=0,lastFieldCheck=-Infinity,cachedVisibleVenue:LiveFormat|null=null,lmVenue:LiveFormat|null=null;
    disposers.add(()=>{disposed=true;cancelAnimationFrame(frame);});
    if(gardenOn())void import('@/lib/town/garden/mount').then(m=>{if(!disposed)disposers.add(m.mountGarden(scene,world.assets,{trees:(x,z,part)=>propReactions.attach('tree',x,z,[part])}));}).catch(e=>console.warn('garden',e));/* GARDEN (Dec 30 2026; Dec 31: asked for only here, `disposed` must exist before the import can answer: it was read too early and the old garden stayed for good): the old garden stands until the new one is ready, and for good if it cannot be fetched */
    const resetInputs=(preserveMovement=false)=>{cancelShotHold();heldRidePointers.current.clear();spinGesture.current.reset();spinRequested.current=false;if(!preserveMovement)keys.clear();input.current={x:preserveMovement?input.current.x:0,z:preserveMovement?input.current.z:0,sprint:preserveMovement&&input.current.sprint,kick:false,juggle:false};if(!preserveMovement)releaseStick();};
    /** A job's action cluster owns Space / J / R while it runs (hold steps: key down = press, key up = release). */
    const jobKey=(e:KeyboardEvent,down:boolean)=>{const list=jobButtonsRef.current;if(!list||fieldMenu.current||lessonRef.current)return false;const key=e.code==='Space'?'Space':e.key.toLowerCase()==='j'?'J':e.key.toLowerCase()==='r'?'R':e.key.toLowerCase()==='e'&&list.some(b=>b.key==='E')?'E':'';if(!key)return false;
      e.preventDefault();const b=list.find(x=>x.key===key);if(!b){if(key==='R'&&down&&!e.repeat)jobNoteRef.current(RIDE_WAIT_NOTE);return true;}
      if(b.hold){if(down&&!e.repeat)jobPressRef.current(b,'down');else if(!down)jobPressRef.current(b,'up');}else if(down&&!e.repeat)jobPressRef.current(b,'tap');return true;};
    const keydown=(e:KeyboardEvent)=>{sound.unlock();music.unlock();if(settingsRef.current||SAND.i)return;if(typingTarget(e.target))return;/* typing a name / code: no game hotkeys (lib/town/typingTarget.ts) */if(cmdKey(keys,e))return;/* Cmd: a screenshot, a browser key (heldKeys.ts) */if(dive.key(e,true,keys))return;/* diving: Escape / Space surface, E uses a find, Q / Z rise and sink */if(waterKey(e,true))return;/* in the sea: Space swim fast, Q float, E back to shore / fly up (before the focused-button rule: a tapped HUD button must not swallow the game keys) */if(e.target instanceof HTMLButtonElement&&['Enter',' '].includes(e.key))return;if(zipline.key(e,true))return;if(trainRide.active&&e.key.toLowerCase()==='e'&&!e.repeat&&nearbyNpcRef.current&&(trainTalk.aimed/* train-talk */||!trainRideStore.get().canGetOff&&!trainRideStore.get().exitTo)){e.preventDefault();openConversation(nearbyNpcRef.current);return;}/* Gameplay 3: E talks to a passenger between stops */if(trainRide.key(e,true))return;/* on the zipline: Space/1 tuck, Q/2 spin, E/3 wave; no ride change in the air */if(jobKey(e,true))return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();holdKey(keys,e);if(e.repeat)return;if(e.key.toLowerCase()==='r'&&!fieldMenu.current&&!lessonRef.current&&!rooftop.ladder.active)cycleRide();if(e.key.toLowerCase()==='e'&&nearbyNpcRef.current&&!keepUpBusy.current&&!fieldMenu.current&&!lessonRef.current&&!mapRef.current)openConversation(nearbyNpcRef.current);if(e.key.toLowerCase()==='m')setMap(v=>!v);if(e.key==='Escape')setMap(false);if(e.code==='Space'){if(streetTraffic.rider.index>=0)truckBoostRequested.current=true;else if(rideRef.current==='walk'&&!lessonRef.current&&!fieldMenu.current)beginShotHold('keyboard');else input.current.kick=true;}if(e.key.toLowerCase()==='j'&&!fieldMenu.current&&!lessonRef.current){if(streetTraffic.rider.index>=0)truckHonkRequested.current=true;else input.current.juggle=true;}};
    const keyup=(e:KeyboardEvent)=>{keys.delete(e.key.toLowerCase());if(typingTarget(e.target))return;if(e.key==='Meta')keys.clear();if(dive.key(e,false,keys))return;if(zipline.key(e,false))return;if(trainRide.key(e,false))return;if(waterKey(e,false))return;if(jobKey(e,false))return;if(e.code==='Space'&&shotHold.current?.id==='keyboard')finishShotHold();};
    const blur=()=>{resetInputs();sound.silence();water.press('swimfast','up');diveLift.up=diveLift.down=false;/* Oct 25 2026: a held Swim fast / ▲ ▼ never sticks on after a tab switch or a phone call (the release never arrives) */};
    const visibility=()=>{sound.visibility();music.visibility();last=performance.now();accumulator=0;if(document.hidden)blur();};
    const finishJoystick=(event:PointerEvent)=>{releaseStick(event);releaseRideAction(event.pointerId);};
    const finishTouches=(event:TouchEvent)=>{if(event.touches.length===0)releaseStick();};
    window.addEventListener('pointerup',finishJoystick,true);window.addEventListener('pointercancel',finishJoystick,true);window.addEventListener('touchend',finishTouches,{passive:true});window.addEventListener('touchcancel',finishTouches,{passive:true});window.addEventListener('pagehide',blur);
    disposers.add(()=>{window.removeEventListener('pointerup',finishJoystick,true);window.removeEventListener('pointercancel',finishJoystick,true);window.removeEventListener('touchend',finishTouches);window.removeEventListener('touchcancel',finishTouches);window.removeEventListener('pagehide',blur);});
    window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',visibility);
    disposers.add(()=>{window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',visibility);});
    const resize=()=>{resizeRevision++;shadowCache.invalidate();wakeLoop();const w=parent.clientWidth,h=parent.clientHeight;if(w===viewportW&&h===viewportH)return;viewportW=w;viewportH=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();islandShadowFit.invalidate();islandShadowFit.setAreaCap(shadowAreaCap(w/h,isPhoneViewport(w,h,coarse)));/* phone landscape: shadow box <= 1.25x the portrait area */if(tabCfg){tabPxViewport(w,h);motionResolution.setTier(effectiveTier());beacon(tabPxBeacon(motionResolution.wantSharp));}/* lag_tabpx (DARK): the budget follows the viewport (rotation) */};const observer=new ResizeObserver(resize);observer.observe(parent);window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);resize();
    disposers.add(()=>{observer.disconnect();window.removeEventListener('resize',resize);window.visualViewport?.removeEventListener('resize',resize);});
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // ---- Island job character moves (docs/island-jobs.md §10, lib/town/jobs/jobMoves.ts): poses, Kick the tree, the ball set aside.
    yield;seg('jobs');const jobMoves=createJobMoves(),NO_JOB_FRAME:JobFrame={pose:null,stand:null,ball:null,still:false,caught:false};let jobFrame=NO_JOB_FRAME,jobWas=false,jobStroke=9,jobKickLast=0;
    const jobHandL=new T.Vector3(),jobHandR=new T.Vector3();const jobSpotV=new T.Vector3();
    /** Fuel (bug A6): false until the player first moves after the arrival; the opening hover is never charged. */
    let fuelArmed=false;
    const jobFloor=(x:number,z:number)=>rooftop.surface(x,z),jobPlayer=()=>({x:location.x,z:location.z,y:rooftop.state.height,yaw:player.root.rotation.y});
    const jobBallNow=()=>({x:ball.position.x,y:ball.position.y,z:ball.position.z});
    const canStandJob=(x:number,z:number)=>rooftop.canLand(x,z)&&Math.abs(rooftop.surface(x,z)-rooftop.state.height)<.35;
    jobNoteRef.current=text=>jobs.note(text);
    /** The job's pose, facing, kick and step-back over the walking motion (only while a job frame is live). */
    const withJob=(m:NonNullable<Parameters<typeof player.update>[5]>)=>{const f=jobFrame;if(f===NO_JOB_FRAME||rideRef.current!=='walk')return m;
      if(f.pose){m.job=f.pose;if(!UPPER_POSES.has(f.pose.kind)){m.juggle=undefined;m.dribbling=false;}}
      if(f.facing!==undefined){m.facing=f.facing;m.intentHeading=undefined;}
      if(f.kick!==undefined){m.kick=f.kick;m.actionKind='pass';m.strikeX=0;m.strikeZ=.65/Math.max(.1,player.root.scale.x);m.powerKick=false;m.shotCharge=undefined;m.juggle=undefined;m.dribbling=false;}
      if(f.shotStep!==undefined)m.shotStep=f.shotStep;
      if(f.ball)m.dribbling=false;
      return m;};
    const offJobView=jobs.subscribe(()=>{const a=jobs.getView().active,next=a?.buttons??null;if(jobActiveRef.current!==!!a)setJobRunning(!!a);jobActiveRef.current=!!a;
      if(JSON.stringify(next)!==JSON.stringify(jobButtonsRef.current)){jobButtonsRef.current=next;setJobButtons(next);}});
    disposers.add(()=>offJobView());
    const offJobEvents=jobs.onEvent((e,def)=>{if(e.type==='pump')jobStroke=0;if(rideRef.current!=='walk')return;const p=poseForEvent(def,e);if(!p)return;
      const target=p.at==='spot'&&e.index!==undefined?jobs.spot(e.index):p.at==='item'&&e.x!==undefined&&e.z!==undefined?{x:e.x,z:e.z}:p.at==='deliver'?jobs.deliverPoint():null;
      jobMoves.start(p.kind,jobPlayer(),target,jobFloor,reduced,jobBallNow(),!!p.basket);wakeLoop();});
    disposers.add(()=>offJobEvents());
    jobPressRef.current=(b,phase)=>{if(!b.enabled&&phase!=='up'){if(b.id==='kick')jobs.note('Walk up to a tree with ripe fruit (follow the arrow), then Kick the tree.');else{const h=jobs.disabledHint(b.id);if(h)jobs.note(h);}return;}
      // Bug squad (catching lane): Ride cycles walk → scooter → bike → moped (never flying); bugs are caught on foot, so Swing net
      // while riding hops off first (user: "you must walk to catch the bugs").
      if(jobs.run?.def.id==='bug-scout'){if(b.id==='ride'){if(phase==='up')return;const order=BUG_RIDES;selectRide(order[(order.indexOf(rideRef.current)+1)%order.length] as TravelMode);wakeLoop();return;}
        if((b.id==='net'||b.id==='jar')&&rideRef.current!=='walk'){if(phase==='up')return;selectRide('walk');jobs.note(BUG_WALK_NOTE);wakeLoop();return;}}
      if(rideRef.current!=='walk'||!jobs.run)return;tapHaptic();wakeLoop();
      if(b.id==='kick'){const tree=jobs.armedTree();if(!tree||jobMoves.kicking)return;
        jobMoves.startKick(tree,jobPlayer(),reduced,jobBallNow(),()=>{sound.ball('bounce');ballEffects.impact(ball.position.x,ball.position.y,ball.position.z);jobs.act('kick');},canStandJob);return;}
      if(b.hold){jobs.act(phase==='up'?b.id+':up':b.id);return;}
      if(phase!=='up')jobs.act(b.id);};
    // Summit Isle fruit trees (lib/graphics/fruitTrees.ts): shake one to forage; the character's push is a job pose (jobMoves).
    yield;seg('forage');const forage=createSummitForage(scene,{obstacles:world.obstacles,busy:()=>jobMoves.busy||jobMoves.kicking||!!jobs.run||summitFun.kickPhase==='playing',gather:id=>islandMarket.gather(id),cue:propCue,haptic:tapHaptic,shook:(x,z)=>coinHunt.treeHit(x,z)/* Summit Isle tree balls (Oct 15 2026) */,
      pose:(trunk,how)=>{jobMoves.start(how.kind??'treeshake',jobPlayer(),trunk,jobFloor,reduced,jobBallNow(),false,how);wakeLoop();},
      // The tree kick (Oct 15 2026, lib/town/summitTreeKick.ts): a Kick press with a trunk in reach ahead becomes a kick at it (the shot hold is cancelled).
      kick:{pressed:()=>shotHold.current,take:cancelShotHold,hasBall:()=>ballAtFeet()},yaw:()=>player.root.rotation.y,
      // Shaking from a ride or the air (Oct 14 2026): hop off the usual way (the switch to walking), or land beside the trunk with
      // the usual guided jetpack landing (a parachute folds into it); fruitTrees.ts waits until on foot, then walks in and grips.
      dismount:(how,spot)=>{if(how==='ride'){if(rideRef.current==='walk'||rideRef.current==='jetpack')return false;selectRide('walk');wakeLoop();return (rideRef.current as TravelMode)==='walk';}
        const phase=jetActions.state.phase;if(rideRef.current!=='jetpack'||pendingRide.current||flight.landing||phase!=='idle'&&phase!=='parachute')return false;if(phase==='parachute')jetActions.reset();
        pendingRide.current='walk';cancelLanding.current=false;const at=rooftop.canLand(spot.x,spot.z,Infinity)?spot:rooftop.findLanding(spot.x,spot.z);flight.landing=at?{x:at.x,z:at.z}:null;wakeLoop();return true;},
      touchdown:()=>{const y=rooftop.state.height;landingDust.trigger(location.x,y,location.z,.7,y<.6,reduced);sound.land(.6);}});(window as unknown as {__fi2:Record<string,unknown>}).__fi2.forage=forage;
    disposers.add(()=>{forage.dispose();});
    // Stadium Park orchards (Nov 13 2026, owner; lib/graphics/stadiumOrchardFruit.ts): walk up to a fruit tree to pick into the basket.
    const orchard=createStadiumOrchard(scene,{trees:world.westPark.orchard,gather:id=>islandMarket.gather(id),cue:propCue,haptic:tapHaptic});disposers.add(()=>orchard.dispose());
    // Kicking a plaza flag pole (Nov 13 2026, owner; lib/town/flagKick.ts): a Kick press at a pole plays the tree kick's pose and the
    // flag's own kick animation (plazaFlags.ts kickFlag: the pole shakes hard, the cloth whips), with the island's clank.
    const flagKick=createFlagKick({poles:world.plazaFlags.poles,pressed:()=>shotHold.current,take:cancelShotHold,hasBall:()=>ballAtFeet(),busy:()=>jobMoves.busy||jobMoves.kicking||!!jobs.run||summitFun.kickPhase==='playing',
      pose:(pole,how)=>{jobMoves.start('treekick',jobPlayer(),pole,jobFloor,reduced,jobBallNow(),false,how);wakeLoop();},
      strike:(k,dx,dz)=>{world.plazaFlags.kickFlag(k,dx,dz,reduced);propCue('clank');tapHaptic();wakeLoop();}});
    // Kicking a lamp, post, bollard, lifebuoy stand or gashapon machine (kick audit, Nov 13 2026, owner; lib/town/propKick.ts): the
    // same Kick press and pose at the prop, and its propReactions kick reaction (lamps sway, a gashapon shakes and rattles).
    const propKick=createPropKick({targets:propKickTargets(propReactions.specs()),pressed:()=>shotHold.current,take:cancelShotHold,hasBall:()=>ballAtFeet(),busy:()=>jobMoves.busy||jobMoves.kicking||!!jobs.run||summitFun.kickPhase==='playing'||flagKick.kicking,
      pose:(at,how)=>{jobMoves.start('treekick',jobPlayer(),at,jobFloor,reduced,jobBallNow(),false,how);wakeLoop();},
      strike:(t,vx,vz)=>{propCue(propReactions.hit(t.x,t.y,t.z,vx,vz,reduced));tapHaptic();wakeLoop();}});
    // The zipline (lib/graphics/zipline.ts): the tower's prompt, the ride on the tick (input locked), the rider, camera and effects.
    yield;seg('zipline');const zipline=createZipline(scene,{place:(x,z,y)=>{location.x=x;location.z=z;velocity.x=velocity.z=0;rooftop.reset(x,z,y);},
      land:(x,z,yaw)=>{location.x=x;location.z=z;velocity.x=velocity.z=0;rooftop.reset(x,z);player.root.rotation.set(0,yaw,0);arrivalFacing=yaw;walkBall.reset({x,y:rooftop.state.height,z,yaw});orb.x=x;orb.z=z;orb.vx=orb.vz=0;},
      dismount:()=>{if(rideRef.current==='walk'||rideRef.current==='jetpack')return false;selectRide('walk');wakeLoop();return (rideRef.current as TravelMode)==='walk';},
      where:()=>({x:location.x,z:location.z,y:rooftop.state.height}),touchdown:(x,y,z)=>{landingDust.trigger(x,y,z,.8,false,reduced);sound.land(.8);},whoosh:()=>sound.boost('forward'),swish:()=>sound.boost('up'),haptic:tapHaptic,
      busy:()=>jobMoves.busy||jobMoves.kicking||!!jobs.run||summitFun.kickPhase==='playing',hold:on=>{heat.hold(on);islandShadowFit.hold(on);}});(window as unknown as {__fi2:Record<string,unknown>}).__fi2.zipline=zipline;
    disposers.add(()=>zipline.dispose());
    // The Island Line ride (lib/town/trainRide.ts, train Phase 3): Board on a platform, the seat, the ride camera, Get off, the horn,
    // the stop announcements ("Next stop … Did you know?").
    yield;seg('station');const stationLife=createStationLife(islandNpcs);// Island Line Phase 4: station islanders turn to an arriving train; boarders ride off and back
    // Gameplay 3: NPC passengers on the trains (lib/town/trainPassengers.ts: seeded by the timetable lap, one instanced draw, talkable while riding)
    const trainPassengers=createTrainPassengers(scene,{away:id=>islandNpcs.isAway(id),boreDepth:()=>world.train?.boreDepth??-1});disposers.add(()=>trainPassengers.dispose());
    /* train-talk (lib/town/trainPassengerTalk.ts): no labels; Talk when close / aimed, a tap on a passenger near your seat */const trainTalk=createTrainPassengerTalk(scene,trainPassengers,{hoverSound:()=>sound.sceneHover(false),states:()=>world.trainRun?.states,carMatrix:(k,c,out)=>world.trainRun?world.trainRun.carMatrixOf(k,c,out):out.identity(),open:npc=>openConversation(npc),blocked:()=>moveUiOpen.current||keepUpBusy.current||!trainTalkView(trainRide.view),viewOk:()=>trainTalkView(trainRide.view)/* shot 144: + the eye inside a car */});trainTalk.attach(renderer.domElement);disposers.add(()=>trainTalk.dispose());
    const kenjiFig=createKenjiFigure(scene);disposers.add(()=>kenjiFig.dispose());{const dbg=(window as unknown as {__fi2?:Record<string,unknown>}).__fi2;if(dbg)dbg.kenji=kenjiFig;}/* checks: Kenji's drawn rig (only where the debug hooks are on) *//* Conductor Kenji in the leading cab (lib/graphics/trainKenji.ts) */
    yield;seg('trainride');const trainRide=createTrainRide({run:()=>world.trainRun,
      place:(x,z,y,yaw)=>{location.x=x;location.z=z;velocity.x=velocity.z=0;rooftop.reset(x,z,y);player.root.rotation.set(0,yaw,0);arrivalFacing=yaw;walkBall.reset({x,y,z,yaw});orb.x=x;orb.z=z;orb.vx=orb.vz=0;},
      seat:p=>{location.x=p.x;location.z=p.z;visualLocation.x=p.x;visualLocation.z=p.z;velocity.x=velocity.z=0;rooftop.state.height=p.y;player.root.position.set(p.x,p.y,p.z);player.root.rotation.y=p.yaw;},
      taken:trainSeatTaken,dismount:()=>{if(rideRef.current!=='walk')selectRide('walk');},cue:(name,gain)=>{document.dispatchEvent(new CustomEvent('fi2-job-cue',{detail:{cue:name,gain}}));if(name==='train-horn')trainPassengers.horn(trainRide.train,trainClockSec());},haptic:tapHaptic,
      hold:on=>{heat.hold(on);islandShadowFit.hold(on);},ground:fieldSurfaceHeight});
    const trainHover=createTrainHover(scene);disposers.add(()=>trainHover.dispose());
    // RIDE 3 (owner shot 48): no seat glow; the Sit button's label is the cue.
    // The train bonk (lib/town/trainBonk.ts, owner Nov 24 2026): every train hit throws the local player clear (the trains never wait),
    // a squash + back flip + stars + bubble line, then the rooftop 'dizzy' pose. bonkSpot: the landing, on the ground beside the line
    // (never on the line, a roof or up a cliff), the sea only when `seaOk` (knocked off a bridge / trestle). One bubble sprite.
    /** Nov 27 2026 (tunnel: "the speech bubble sits above the frame in the low chase view"): in the bore (40 deg lens, chase camera 2.9 m up)
     *  a bubble anchored 2.7-3.1 m over the feet is off the top of the frame. There the anchor comes down until the bubble's top (0.95 m
     *  sprite) is inside the view (NDC y 0.88), by at most 2 m; elsewhere it is unchanged. Two projections a shown bubble a frame. */
    const bubbleV1=new T.Vector3(),bubbleV2=new T.Vector3();
    const bubbleY=(x:number,y:number,z:number)=>{if(!inTunnelRef.current)return y;bubbleV1.set(x,y,z).project(camera);bubbleV2.set(x,y+.95,z).project(camera);const top=.88,span=bubbleV2.y-bubbleV1.y;if(bubbleV2.z>1||bubbleV2.y<=top||span<=1e-4)return y;return y-Math.min(2,.95*(bubbleV2.y-top)/span);};
    const trainBonk=createTrainBonk((Date.now()&0xffff)+1),bonkBubble=createChatterBubbles(scene);disposers.add(()=>bonkBubble.dispose());let bonkShown=false;const bonkAt={x:0,y:0,z:0},bonkSaved={on:false,order:'XYZ' as T.EulerOrder,rx:0,ry:0,sy:1,cx:0,cy:0};
    const bonkSpot=(x0:number,z0:number,ux:number,uz:number,fx:number,fz:number,y:number,seaOk:boolean,maxDrop:number)=>{
      for(const r of [3.4,4.4,5.6,7,9])for(const f of [1.2,0,2.4,-1.2]){const x=x0+ux*r+fx*f,z=z0+uz*r+fz*f;if(trainWalkHeight(x,z)>0)continue;
        if(!onLand(x,z)&&!onLandableDeck(x,z)){if(seaOk&&canSplashDown(x,z))return {x,z,y:WATER_LEVEL,splash:true};continue;}
        const g=rooftop.surface(x,z);if(g-y>1.2||y-g>maxDrop||!rooftop.canLand(x,z))continue;return {x,z,y:g,splash:false};}
      const p=rooftop.findLanding(x0+ux*4,z0+uz*4,-Infinity);return p?{x:p.x,z:p.z,y:rooftop.surface(p.x,p.z),splash:false}:null;};
    const startBonk=(kind:BonkKind,ux:number,uz:number,fx:number,fz:number,seaOk:boolean,maxDrop=3)=>{
      const y0=rooftop.state.height,spot=bonkSpot(location.x,location.z,ux,uz,fx,fz,y0,seaOk,maxDrop);if(!spot)return false;
      if(rideRef.current!=='walk'&&rideRef.current!=='jetpack'){rideRef.current='walk';setRideMode('walk');}// the ride is stowed on a knock-away
      const line=trainBonk.start(kind,location.x,y0,location.z,spot.x,spot.y,spot.z,Math.atan2(-ux,-uz),reduced,spot.splash);
      document.dispatchEvent(new CustomEvent('fi2-job-cue',{detail:{cue:'train-bonk',gain:1}}));if(!reduced)navigator.vibrate?.([30,20,45]);
      if(line){bonkBubble.show(0,line,BUBBLE_S,'shout');bonkShown=true;}knockWords.show('Bonk!',location.x,y0+2.7,location.z,reduced);
      velocity.x=velocity.z=0;walkBall.reset({x:spot.x,y:spot.y,z:spot.z,yaw:player.root.rotation.y});wakeLoop();return true;};
    (window as unknown as {__fi2:Record<string,unknown>}).__fi2.trainBonk=trainBonk;
    (window as unknown as {__fi2:Record<string,unknown>}).__fi2.tunnelWalk=tunnelWalk;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.fieldBump=fieldBump;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.npcs=islandNpcs;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.landingDust=landingDust;/* kick-warm pixel check (root = the puff mesh) + walk checks: townsfolk bumps (stats.bumps) + where they stand (PLAY-SNAGS2) *//* headless checks: the tunnel walk / bump */
    // Tunnel ride + track + train bump (Nov 27 2026, owner: "if train comes by. add animation to get flatten and pushed to the sides";
    // lib/town/tunnelWalk.ts). In the bore the throw above has nowhere to land, so a train that reaches someone on the track squashes
    // them flat, pushes / tumbles them to the nearer walkway, they pop back with a wobble and the dizzy stars, ~1.5 s (reduced motion:
    // a quick slide). Before that: the hint (once per train), the train's headlight glow growing in the bore (TUNNEL_TRAIN_LAMP: the
    // lit tube's shader), a small camera nudge. A few float ops per train, only while in the tunnel. Local only (the relay carries no
    // reaction for it; friends see the walker slide to the walkway).
    const comicBore=comicBoreOn();const tunnelLines=createBonkLines((Date.now()&0xfff)+7),tunnelFx={warned:-1,shake:0},tunQ={x:0,z:0,tx:1,tz:0};
    const tunnelTrain=()=>{const run=world.trainRun;tunnelFx.shake=0;const f=run?tunnelSpot(location.x,location.z):null;if(!run||!f){TUNNEL_TRAIN_LAMP.value.w=0;return;}
      const st=run.states,w=tunnelWalk.warn(st,f.s);
      // the headlight glow: the coming train's front, brighter as it nears (gone once it has passed)
      if(w.train>=0&&w.gap<90){const q=trainTrackAt(st[w.train].s,tunQ);TUNNEL_TRAIN_LAMP.value.set(q.x,q.z,w.gap,Math.min(1,(90-w.gap)/60));}else TUNNEL_TRAIN_LAMP.value.w=0;
      // a train near (coming within 50 m, or passing): the chase camera leans over to the walker's walkway (tunnelWalk.chase)
      {let near=false;for(let i=0;i<st.length&&!near;i++){const a=trainWrapS(f.s-st[i].s),b=trainWrapS(st[i].s-f.s);near=a<50||b<TRAIN_LENGTH+6;}tunnelWalk.state.trainSide=near?(tunnelWalk.bump.active?tunnelWalk.bump.side:f.side):0;}
      if(trainRide.active)return;
      if(f.d<WARN_D&&!tunnelWalk.bump.active&&w.eta<WARN_ETA){if(tunnelFx.warned!==w.train){tunnelFx.warned=w.train;fuelStore.say('Train coming: step aside!','Hop up onto the walkway. Scan, like checking your shoulder before the ball arrives!');}
        if(!reduced&&w.eta<2.5)tunnelFx.shake=.05*(1-w.eta/2.5);tunnelWalk.state.scan=true;}else{tunnelWalk.state.scan=false;if(w.eta>WARN_ETA+3)tunnelFx.warned=-1;}
      if(tunnelWalk.hit(st,f.s,f.d,TRAIN_LENGTH)>=0&&tunnelWalk.bumpStart(location,reduced)){
        if(rideRef.current!=='walk'){rideRef.current='walk';setRideMode('walk');}// the ride is stowed, as the train bonk does
        document.dispatchEvent(new CustomEvent('fi2-job-cue',{detail:{cue:'train-bonk',gain:1}}));if(!reduced)navigator.vibrate?.([30,20,45]);
        knockWords.show(reduced?'Whoosh!':'Boing!',location.x,bubbleY(location.x,tunnelWalk.state.height+2.4,location.z),location.z,reduced);bonkBubble.show(0,tunnelLines.next('track'),BUBBLE_S);bonkShown=true;
        const b=tunnelWalk.bump;walkBall.reset({x:b.x1+b.tx*.9,y:b.h1,z:b.z1+b.tz*.9,yaw:player.root.rotation.y});orb.x=b.x1+b.tx*.9;orb.z=b.z1+b.tz*.9;wakeLoop();}};
    // Roof riding (lib/town/trainRoof.ts, owner Nov 24 2026): k = the train whose roof I stand on (-1: none), the train-frame spot (x, u),
    // facing (train frame), seconds since touchdown (the wobbly surfer landing); hop: a jump off the roof in flight (own ballistic arc,
    // keeping the train's speed: it lands on the ground, the sea, or another roof). One train-relative pose a frame, no allocation.
    const roofRide={k:-1,x:0,u:0,yaw:0,age:9,walk:false,hop:false,hx:0,hy:0,hz:0,vx:0,vy:0,vz:0,top:0,roll:0},roofO={k:-1,x:0,u:0,y:0},roofPt={x:0,y:0,z:0,yaw:0,lean:0},roofMat=new T.Matrix4(),roofPreview={x:0,z:0};
    let roofLanding=-1;const roofCam={on:false,x:0,y:0,z:0};const roofLand={x:0,u:0};
    // The landing ring's prediction under a canopy (trainRunning roofTouch): the glide and sink seen over the last frames, the trains'
    // motion; a roof it will meet first gets the ring on that roof spot (drawn where the spot is now: it rides in with the train).
    const chuteV={x:0,z:0,y:0,lx:NaN,lz:NaN,lh:0},chuteO={k:-1,x:0,u:0,y:0,t:0},ringPt={x:0,y:0,z:0,yaw:0,lean:0},chuteFloor=(x:number,z:number)=>Math.max(fieldSurfaceHeight(x,z),WATER_LEVEL);
    const chuteRoof=(h:number)=>{const c=chuteV,run=world.trainRun;if(!run)return false;
      if(c.lx===c.lx&&h>1e-3){const k=1-Math.exp(-h*6);c.x+=((location.x-c.lx)/h-c.x)*k;c.z+=((location.z-c.lz)/h-c.z)*k;c.y+=((flight.height-c.lh)/h-c.y)*k;}else{c.x=c.z=0;c.y=-3;}
      c.lx=location.x;c.lz=location.z;c.lh=flight.height;
      if(!run.roofTouch(location.x,flight.height,location.z,c.x,Math.min(-.5,c.y),c.z,chuteFloor,chuteO))return false;
      run.standAt(chuteO.k,chuteO.x,chuteO.u,0,ringPt,undefined,roofY(chuteO.x));roofPreview.x=ringPt.x;roofPreview.z=ringPt.z;return true;};const trainLayoutKind=(i:number)=>trainLayout().profile.kind[i];
    const roofAttach=(o:{k:number;x:number;u:number;y:number})=>{roofRide.k=o.k;roofRide.x=o.x;roofRide.u=o.u;roofSettle(roofRide);roofRide.age=0;roofRide.hop=false;roofRide.yaw=0;velocity.x=velocity.z=0;rooftop.reset(location.x,location.z,o.y);sound.ball('bounce');recordExploreActivity('roofDrop');};
    /** Pose the roof rider from this frame's train states (tick, and again right after the trains update: no lag behind the car). */
    const roofPose=()=>{const run=world.trainRun;if(!run||roofRide.k<0)return;run.standAt(roofRide.k,roofRide.x,roofRide.u,roofRide.yaw,roofPt,undefined,roofY(roofRide.x));location.x=roofPt.x;location.z=roofPt.z;rooftop.reset(roofPt.x,roofPt.z,roofPt.y);};
    /** Riding a roof: the arms-out surfer stance (trainSeatPose.ts), the arms windmilling through the wobbly landing (none with reduced
     *  motion); the rig's gait shows while you walk the roof. */
    const roofSurfPose=trainSurfPose(),roofSurf=()=>{const s=rooftop.state.slide,k=s?Math.hypot(s.gx,s.gz):0;if(roofRide.k<0&&!s)return undefined;surfPose(roofSurfPose,!s&&roofRide.walk,s?9:roofRide.age,reduced);for(const l of roofSurfPose.legs){l.y=.075-l.z*k;l.toe=Math.atan(k);}return roofSurfPose;};/* ROOF-2: sliding down a roof face too steep to stand on (roofPlanes.ts): the same stance, the front foot down the slope */
    /** Presence (seat.ts riderRoofCode): standing on train k's roof, sent with where I really am; null when not on a roof. */
    const roofWireOut={train:0,seat:0,x:0,y:0,z:0,yaw:0,standing:false,u:0,sx:0,face:0,roof:true};
    function roofWire(){if(roofRide.k<0)return null;const w=roofWireOut;w.train=roofRide.k;w.x=location.x;w.y=roofPt.y;w.z=location.z;w.yaw=roofPt.yaw;w.u=roofRide.u;w.face=roofRide.yaw;return w;}
    (window as unknown as {__fi2:Record<string,unknown>}).__fi2.roofRide=roofRide;
    /* dev only (screenshots / tests: scripts/shoot-comic-fishing.cjs): stand at a named fishing spot and start fishing there */if(debugMove)(window as unknown as {__fi2:Record<string,unknown>}).__fi2.openFishing=(spotId:string)=>{const s=FISH_SPOTS.find(f=>f.id===spotId);if(!s)return false;const at=s;location.x=at.x;location.z=at.z;velocity.x=velocity.z=0;rooftop.reset(at.x,at.z);walkBall.reset({x:at.x,y:rooftop.state.height,z:at.z,yaw:player.root.rotation.y});orb.x=at.x;orb.z=at.z;orb.vx=orb.vz=0;fishingSession.start(spotId);return true;};
    let meNearHid=false,kenjiNearHid=false;const kenjiBubble=createChatterBubbles(scene);disposers.add(()=>kenjiBubble.dispose());let kenjiShown=false;// Gameplay 2: Conductor Kenji's line from the cab (trainConductor.ts)// Gameplay 2: the green outline on a Board-eligible train
    trainRideActions.board=()=>{if(trainRide.board())wakeLoop();};trainRideActions.press=(id,phase)=>trainRide.press(id,phase);trainRideActions.view=v=>{if(trainRide.setView(v))wakeLoop();};
    (window as unknown as {__fi2:Record<string,unknown>}).__fi2.trainRide=trainRide;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.shadowFit=islandShadowFit;/* the sun's shadow box (stats, half size): flicker audits */(window as unknown as {__fi2:Record<string,unknown>}).__fi2.trainPassengers=trainPassengers;(window as unknown as {__fi2:Record<string,unknown>}).__fi2.trainTalk=trainTalk;/* train-talk */
    disposers.add(()=>{trainRide.dispose();trainRideActions.board=()=>{};trainRideActions.press=()=>{};trainRideActions.view=()=>{};});
    // Beachcombing (lib/graphics/beachFinds.ts, docs/beachcombing.md): shells and sea creatures on every island's beaches.
    const beach=createBeachFinds(scene,{quiet:()=>conductor.on&&conductor.quiet,obstacles:[...world.obstacles,...world.buildings],paved:[...world.surfaceAreas,...world.roads],busy:()=>jobMoves.busy||jobMoves.kicking||!!jobs.run,dismount:()=>{if(rideRef.current==='walk'||rideRef.current==='jetpack')return false;selectRide('walk');wakeLoop();return (rideRef.current as TravelMode)==='walk';},gather:id=>beachMarket.gather(id),
      reward:(id,coins,reason)=>{void beachWallet.credit(id,coins,reason);},cue:propCue,haptic:tapHaptic,pose:(kind,at)=>{jobMoves.start(kind,jobPlayer(),at,jobFloor,reduced,jobBallNow());wakeLoop();}});(window as unknown as {__fi2:Record<string,unknown>}).__fi2.beach=beach;
    disposers.add(()=>beach.dispose());
    // ?hands=1: the rod (fishing from anywhere, lib/town/fishing/handsTown.ts) and the shovel. Fetched here, after the island is built, and only with the switch.
    let hands:import('@/lib/town/fishing/handsTown').Hands|null=null,digging:ReturnType<typeof import('@/lib/town/digging').createDigging>|null=null;if(HANDS){let gone=false;disposers.add(()=>{gone=true;hands?.dispose();hands=null;digging?.dispose();digging=null;});
     void retryImport(()=>import('@/lib/town/fishing/handsTown')).then(m=>{if(!gone)hands=m.createHands({scene,session:fishingSession,obstacles:world.obstacles,roofObstacles:world.roofObstacles,buildings:world.buildings,ground:fieldSurfaceHeight,dig:()=>digging?.reach()??null});},()=>{/* no rod this time; the stalls work as ever */});
     // The shovel (lib/town/digging, its contract at the top of that file): it listens to the button itself; ticked after the body is placed, its pose goes through jobMoves.
     void retryImport(()=>import('@/lib/town/digging')).then(m=>{if(gone)return;digging=m.createDigging({scene,player:{root:player.root,hands:player.handPositions},ground:jobFloor,obstacles:[...world.obstacles,...world.buildings],paved:[...world.surfaceAreas,...world.roads],assets:world.assets,
      pose:(kind,at,how)=>{jobMoves.start(kind,jobPlayer(),at,jobFloor,reduced,jobBallNow(),false,how);wakeLoop();},posing:()=>jobMoves.now,view:()=>Math.atan2(-camera.matrixWorld.elements[8],-camera.matrixWorld.elements[10]),canStand:canStandJob,busy:()=>jobMoves.busy||jobMoves.kicking||!!jobs.run,reduced:()=>reduced,
      wallet:{gather:id=>islandMarket.gather(id),room:()=>BASKET_LIMIT-basketCount(islandMarket.read()),credit:(id,coins,reason)=>{void beachWallet.credit(id,coins,reason);}},cue:propCue,haptic:tapHaptic,quiet:()=>conductor.on&&conductor.quiet});
      (window as unknown as {__fi2:Record<string,unknown>}).__fi2.digging=digging;},()=>{/* no shovel this time */});}
    const handsAway=()=>rideRef.current!=='walk'||caveHere()||water.inWater||trainRide.active||zipline.active||animalRides.riding||streetTraffic.rider.index>=0||!!SAND.i||liveJoin.joined||!!stadiumSit.seated||!!cafeSeat.seated||!!jobs.run;
    const summitFlight=createSummitFlightLift(),summitCamera=createSummitCameraPull(),rideSuspension=createRideSuspension();
    // Rides rest on Summit Isle's DRAWN grass (lib/town/drawnGround.ts), which stands above the walked height where its coarse mesh
    // strays; the triangle index is built on the first ride there. Elsewhere: the walked height, unchanged.
    yield;seg('drawn');const summitDrawn=createDrawnGround(()=>{const out:T.Mesh[]=[];scene.traverse(o=>{if((o as T.Mesh).isMesh&&/^(summit-isle-ground-|summit-isle-pitch$|summit-sandbar-)/.test(o.name))out.push(o as T.Mesh);});return out;});
    setSummitDrawnHeight(summitDrawnHeight);disposers.add(()=>setSummitDrawnHeight(null));/* REL-14 (AUDIT20-FIX 6): the walk height on the hill follows the DRAWN hill (summitDrawnHill.ts, summitIsle.ts summitWalkGround) */
    /* CONTACT-1 (Dec 22 2026; lib/town/drawnFloor.ts, groundDrop.ts; &lag_contact=0 = as before): whatever is drawn on natural ground stands on the DRAWN ground; physics and the camera keep the walk height. The small places' table comes after the start. */
    const s2Island=!!(globalThis as {__fiStadium2Land?:unknown}).__fiStadium2Land,groundDrop=lagOn('contact')?createGroundDrop(world,s2Island?s2LandPlaces():null):null;
    if(groundDrop){setGroundDrop(groundDrop,(x,z,from)=>rooftop.surface(x,z,from));let gone=false;const t=setTimeout(()=>{void(s2Island?import('@/lib/town/groundDrop.s2.data').then(m=>[m.GROUND_DROP]):Promise.all([import('@/lib/town/groundDrop.data'),import('@/lib/town/groundPlaces.data')]).then(([m,p])=>[m.GROUND_DROP,p.GROUND_PLACES])).then(([rows,first])=>{if(!gone)groundDrop.table(rows,first);},()=>{});},s2Island?4000:0);disposers.add(()=>{gone=true;clearTimeout(t);setGroundDrop(null);standing.drop=0;});}
    const rideGround=(x:number,z:number)=>{const h=fieldSurfaceHeight(x,z);if(groundDrop){const f=rooftop.surface(x,z,rooftop.state.height);return f>h+.005&&f<h+.3?f:h-groundDrop(x,z);}/* the drawn ground, or the low deck, under each tyre */if(!nearSummit(x,z))return h;const d=summitDrawn.height(x,z)+SUMMIT_VISUAL_DROP;return d>h?d:h;};let rideRoll=0;// Summit Isle: smoothed flight height and camera pull-in
    function liftJetpack(dt:number){// take off to the height cruise holds over this spot (Summit Isle: over the mountain), the same curve everywhere
      const top=flight.takeoffTime<1.05?summitCruiseHeight(location.x,location.z,flight.cruiseHeight):flight.cruiseHeight;
      flight.takeoffTime=Math.min(1.05,flight.takeoffTime+dt);flight.height=jetpackTakeoffHeight(flight.startHeight,top,flight.takeoffTime,reduced);
    }
    let landCheck=false;// Nov 27 2026 (owner 164): a landing this frame: resolve it out of any prop collider (rooftop.settle below)
    function landingImpact(height:number){
      coinHunt.land({x:location.x,y:height,z:location.z},true);landCheck=true;// the landing push-out (owner 164) rides this one landing path
      const nearby:BallHitTarget[]=[...islandNpcs.entries.map(e=>({id:'npc:'+e.id,...e.position})),...volleyballGame.entries.filter(()=>volleyballGame.root.visible).map(e=>({id:'npc:'+e.id,...e.position})),...coachPractice.entries.map(e=>({id:'npc:'+e.id,...e.position})),...games.entries.flatMap(e=>Array.from(e.rigs.entries()).filter(([,rig])=>e.root.visible&&rig.root.visible).map(([id,rig])=>({id:'field:'+e.venue.id+':'+id,x:rig.root.position.x,y:rig.root.position.y,z:rig.root.position.z})))];
      let hit=false;for(const p of nearby){const dx=p.x-location.x,dz=p.z-location.z;if(Math.abs(p.y-height)>.8||Math.hypot(dx,dz)>4)continue;const yaw=Math.hypot(dx,dz)>.05?Math.atan2(dx,dz):player.root.rotation.y;hit=ballReactions.hit(p,Math.sin(yaw)*14,Math.cos(yaw)*14)||hit;}
      if(hit){sound.impact();tapHaptic();}
    }
    let wasTruckRiding=false;let truckLanding:number|null=null;const truckApproach={x:0,z:0};
    // Map travel keeps the movement mode (Nov 13 2026, owner bug; lib/town/travelArrival.ts): read before the jump, applied after it.
    const travelFrom=():ArrivalFrom=>({ride:rideRef.current,phase:jetActions.state.phase,swimming:water.inWater||water.swimming||dive.diving||animalRides.riding,air:flight.height-rooftop.surface(location.x,location.z,Infinity)});
    /** After the jump to (x, z) (location and rooftop already set): the ride, the flight height, dry again from the sea; returns the camera's base height. */
    const applyArrival=(from:ArrivalFrom,x:number,z:number,station=false)=>{const ground=fieldSurfaceHeight(x,z),a=travelArrival(from,{groundY:ground,water:ballGround(x,z)==='sea'||nearPond(x,z)&&pondDepthAt(x,z)>1/* the park pond's swim-deep middle (Nov 13 2026) */,station/* a station pin lands a flyer on the platform (live audit Nov 24 2026) */});
      if(from.swimming){if(dive.diving)dive.dispose();if(animalRides.riding){animalRides.letGo('gone');rideSound('ride-stop');}water.reset();rideBeforeWater=null;waterStore.set({inWater:false,swimming:false,riding:false});}
      pendingRide.current=null;cancelLanding.current=false;if(rideRef.current!==a.ride){rideRef.current=a.ride;setRideMode(a.ride);}
      if(a.flying){jetActions.reset();truckLanding=null;flight.landing=null;flight.landTime=-1;flight.takeoffTime=1.05;flight.height=flight.startHeight=a.flightHeight;previousFlightHeight=a.flightHeight;}
      walkBall.reset({x,y:rooftop.state.height,z,yaw:player.root.rotation.y});return a.flying?a.flightHeight:ground;};
    function tick(dt:number){
      if(hands&&input.current.kick)hands.kick();
      liveKnockout.buttons(input.current);// Rooftop Knockout: kick on press (buffered) and Dodge, before anything clears the buttons.
      if(liveKnockout.frozen){input.current.kick=input.current.juggle=false;velocity.x=velocity.z=0;}const arenaPosition=liveKnockout.playerPosition();if(arenaPosition){location.x=arenaPosition.x;location.z=arenaPosition.z;rooftop.reset(location.x,location.z,arenaPosition.y);velocity.x=velocity.z=0;if(liveKnockout.frozen){input.current.kick=input.current.juggle=false;return;}}
      {const at=liveJoin.position(joinPoint);if(at){location.x=at.x;location.z=at.z;rooftop.reset(location.x,location.z);velocity.x=velocity.z=0;}}// joined a live match: the sim moves you; the camera and minimap follow your slot
      if(animalRides.darting)animalRides.dartStep(dt);// the animal shoots off / swims back to its loop after a ride (animalRides.ts DART_*, RET_*): only while it does, and before any early return (a take-off must not freeze it mid-sea)
      if(liveKnockout.frozen)return;
      if(summitFun.holdPlayer(input.current,keys,dt)){velocity.x=velocity.z=0;return;}
      if(practice.holdPlayer()){velocity.x=velocity.z=0;return;}// the practice editor holds you (and the balls) still
      if(zipline.holdPlayer(input.current,keys,dt)){velocity.x=velocity.z=0;return;}
      if(trainRide.holdPlayer(input.current.x,input.current.z,keys)){velocity.x=velocity.z=rooftop.state.recovery=0;return;}/* Y6: the hold skips rooftop.update, so a dizzy spell from before boarding froze: its stars floated in the car all ride */
      // The train bonk's throw (trainBonk.ts): the player flies on its arc, then lands dizzy (or splashes into the sea off a bridge).
      {const ph=trainBonk.step(dt,bonkAt);if(ph!=='idle'){location.x=bonkAt.x;location.z=bonkAt.z;velocity.x=velocity.z=0;const bs=trainBonk.state;
        if(ph==='landed'){if(bs.splash){rooftop.reset(location.x,location.z,WATER_LEVEL);splashInto('fall',bs.peak);}else{rooftop.reset(location.x,location.z,bs.y1);rooftop.state.recovery=DIZZY_S;}const tip=trainBonk.tip(bs.kind);if(tip)showSeatNote(tip);}
        else rooftop.reset(location.x,location.z,bonkAt.y);
        orb.x=location.x+.7;orb.z=location.z;return;}}// on the Island Line: seated, the stick looks around// riding the zipline: input locked, the stick looks around
      {const so={walk:rideRef.current==='walk',x:location.x,z:location.z,reduced};if(stadiumSit.holdPlayer(dt,input.current,keys,so)||cafeSeat.holdPlayer(dt,input.current,keys,so)){velocity.x=velocity.z=0;return;}}// seated in the stadium's stands
      if(easel.holdPlayer(input.current)){velocity.x=velocity.z=0;return;}// seated at the painting easel
      if(cannon.holdPlayer(input.current,keys,dt)){velocity.x=velocity.z=0;return;}// Ball Cannon seat: the stick and arrow keys aim

      if(cancelLanding.current){cancelLanding.current=false;if(flight.landing){flight.landing=null;flight.landTime=-1;flight.startHeight=flight.height;flight.takeoffTime=0;}}
      if(Number.isFinite(spinCrashAge)){spinCrashAge+=dt;if(rooftop.state.recovery<=0)spinCrashAge=Infinity;}
      // The dizzy fall is a joke for walkers (4.5 thumb circles). It used to break a scooter, bike, moped or jetpack in the middle of an empty
      // street, "like there is a hidden object" (owner, Dec 22 2026): on a ride the circles are just circles.
      if(spinRequested.current){spinRequested.current=false;if(coarse&&rideRef.current==='walk'&&!liveKnockout.joined&&!fieldMenu.current&&!lessonRef.current&&!rooftop.state.falling&&rooftop.state.recovery<=0&&!water.inWater){
        resetInputs();velocity.x=velocity.z=0;walkBall.reset({...location,y:rooftop.state.height,yaw:player.root.rotation.y});rideTricks.reset();tapHaptic();spinCrashAge=0;rooftop.state.recovery=ROOF_RECOVERY_TIME;sound.fall();
      }}

      if(rideRef.current==='jetpack'){
        streetTraffic.rider.index=-1;
        if(water.inWater){if(dive.diving)dive.dispose();/* water P2: a map trip from under the water: up at once */if(animalRides.riding){animalRides.letGo('gone');rideSound('ride-stop');}water.reset();rideBeforeWater=null;waterStore.set({inWater:false,swimming:false,riding:false});}// a map trip out of the sea straight into flight: dry again
        if(requestedTruck.current!==null){truckLanding=requestedTruck.current;requestedTruck.current=null;flight.landing=null;flight.landTime=-1;}
        if(!pendingRide.current){truckLanding=null;roofLanding=-1;}
        // Land over a moving train's roof (trainRoof.ts): ease down onto the roof spot under me, train-relative (it moves with the car).
        if(pendingRide.current&&truckLanding===null&&roofLanding<0&&(!flight.landing||flight.landTime<0)/* release blocker Nov 24 2026: also while gliding to a ground spot (the frame Land was pressed can miss a roof by a slow frame's travel: phone 1 in 10 went to the ground beside the train) */&&world.trainRun?.roofAt(location.x,location.z,roofO,.3)&&flight.height>roofO.y-.2){roofLanding=roofO.k;roofLand.x=roofO.x;roofLand.u=roofO.u;flight.landTime=0;flight.landHeight=flight.height;}
        if(roofLanding>=0&&pendingRide.current&&world.trainRun){const t=flight.landTime=Math.min(1,flight.landTime+dt*1.25),ease=t*t*(3-2*t);world.trainRun.standAt(roofLanding,roofLand.x,roofLand.u,0,roofPt,undefined,roofY(roofLand.x));
          flight.height=T.MathUtils.lerp(flight.landHeight,roofPt.y,ease);location.x=roofPt.x;location.z=roofPt.z;velocity.x=velocity.z=0;
          if(t>=1){roofO.k=roofLanding;roofO.x=roofLand.x;roofO.u=roofLand.u;roofO.y=roofPt.y;roofLanding=-1;pendingRide.current=null;flight.landing=null;flight.landTime=-1;rideRef.current='walk';setRideMode('walk');roofAttach(roofO);}
          orb.x=location.x+.7;orb.z=location.z;return;}
        if(pendingRide.current&&truckLanding===null&&!flight.landing)truckLanding=streetTraffic.landingTruckAt(location.x,location.z)?.index??null;
        if(truckLanding!==null&&pendingRide.current){
          truckExitRequested.current=false;const bed=streetTraffic.bedPoint(truckLanding);
          if(flight.landTime<0){flight.landTime=0;flight.landHeight=flight.height;truckApproach.x=location.x-bed.x;truckApproach.z=location.z-bed.z;}
          flight.landTime=Math.min(1,flight.landTime+dt);const t=flight.landTime,ease=t*t*(3-2*t);flight.height=T.MathUtils.lerp(flight.landHeight,bed.y,ease);
          location.x=bed.x+truckApproach.x*(1-ease);location.z=bed.z+truckApproach.z*(1-ease);
          velocity.x=velocity.z=0;
          if(t>=1){streetTraffic.touchdown(truckLanding);truckLanding=null;pendingRide.current=null;flight.landing=null;flight.landTime=-1;rideRef.current='walk';setRideMode('walk');rooftop.reset(bed.x,bed.z,bed.y);sound.ball('bounce');}
          return;
        }
        if(!flight.landing&&!pendingRide.current&&flight.takeoffTime>=1.05){
          if(jetActions.state.phase==='parachute'){if(input.current.kick)jetActions.parachuteAction(0,player.root.rotation.y);if(input.current.juggle)jetActions.parachuteAction(1,player.root.rotation.y);}
          const bp=boostPress(jetActions.state.phase,boostQ.on,input.current.kick);boostQ.on=bp.queued;/* MOBILE-FIX-1 D: a tap in the dash is queued */if(bp.fire){const dy=(CX as {b?:number}).b??player.root.rotation.y;/* BOOST-2: along the view's heading in Behind you / Eye level */jetActions.start(0,flight.height,dy,null);sonicBurst.trigger(location.x,flight.height,location.z,dy,false,FLIGHT_TRAIL_COLORS[customizationRef.current.jetpack],customizationRef.current.jetpack==='classic',customizationRef.current.jetpack);sound.boost();}
          if(input.current.juggle)jetActions.start(1,flight.height,player.root.rotation.y,skyLanding(location.x,location.z));
        }
        input.current.kick=input.current.juggle=false;
        if(jetActions.state.phase==='parachute'&&pendingRide.current)jetActions.cut(flight.height);
        if(jetActions.state.phase==='dash'){const b=(CX as {b?:number}).b;if(b!==undefined)jetActions.state.yaw=b;}/* BOOST-2: flying in Behind you / Eye level the dash turns with the view (turn-with-view) */
        if(jetActions.state.phase!=='idle'){
          const sx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+input.current.x,sy=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0)+input.current.z;
          let scanHeld=keys.has(' ');if(!scanHeld&&jetActions.state.phase==='parachute')for(const hold of heldRidePointers.current.values()){if(hold.action===0){scanHeld=true;break;}}
          let stadiumHit=false;const phase=jetActions.state.phase,oldX=location.x,oldZ=location.z,result=jetActions.update(dt,location,flight.height,{blocked:(x,z)=>flightBlocked(x,z)||summitSolid(x,z,flight.height)||!!cove()?.solidAt(x,z,flight.height)||lighthouseSolid(x,z,flight.height)||stadiumFlight.solid(x,z,flight.height)&&(stadiumHit=true),floor:skySurface,steer:{x:sx*CX.c+sy*CX.s,z:-sx*CX.s+sy*CX.c},scanHeld,reducedMotion:reduced,findLanding:skyLanding,splash:canSplashDown});flight.height=result.height;
          // A dash / glide / parachute step blocked by a stadium solid, or a fall that drifted into one: the same knock-back and spin.
          {const sb=stadiumFlight.resolve(location,oldX,oldZ,flight.height,null,reduced);if(sb.fresh)stadiumBump(flight.height);else if(stadiumHit&&stadiumFlight.knock(reduced))stadiumBump(flight.height);}
          if(phase==='charge'&&jetActions.state.phase==='blast'){sonicBurst.trigger(location.x,flight.height,location.z,0,true,FLIGHT_TRAIL_COLORS[customizationRef.current.jetpack],false,customizationRef.current.jetpack);sound.boost('up');}
          velocity.x=(location.x-oldX)/dt;velocity.z=(location.z-oldZ)/dt;
          if(result.landed&&result.splash){
            // Into the sea (decision 4): a fall or a cut canopy over water within 60 m of land lands IN it. No crater, no
            // recovery lockout: the splash, the dip and the surface (lib/town/water/waterState.ts), then treading water on foot.
            pendingRide.current=null;rideRef.current='walk';setRideMode('walk');flight.landing=null;flight.landTime=-1;rooftop.reset(location.x,location.z,result.height);velocity.x=velocity.z=0;
            splashInto(splashSource,result.drop??flight.height,result.canopy);splashSource='fall';orb.x=location.x+.7;orb.z=location.z;return;}
          if(result.landed&&world.trainRun?.roofAt(location.x,location.z,roofO,.1)&&Math.abs(result.height-roofO.y)<.9){pendingRide.current=null;rideRef.current='walk';setRideMode('walk');flight.landing=null;flight.landTime=-1;roofAttach(roofO);orb.x=location.x+.7;orb.z=location.z;return;}// onto a moving train's roof
          if(result.landed){
            // Validate every touchdown, including falls onto props, roof edges and stairs.
            if(!rooftop.canLand(location.x,location.z,Infinity)){const safe=skyLanding(location.x,location.z);if(!safe){flight.height=result.height+2;return;}location.x=safe.x;location.z=safe.z;result.height=rooftop.surface(safe.x,safe.z,Infinity);flight.height=result.height;}
            landingImpact(result.height);const mode=pendingRide.current??'walk';pendingRide.current=null;rideRef.current=mode;setRideMode(mode);flight.landing=null;flight.landTime=-1;rooftop.reset(location.x,location.z,result.height);if(result.crashed){craterEffect.trigger(location.x,result.height,location.z);rooftop.state.recovery=ROOF_RECOVERY_TIME;sound.impact();if(!reduced)navigator.vibrate?.([45,30,65]);}velocity.x=velocity.z=0;}
          orb.x=location.x+.7;orb.z=location.z;return;
        }
        if(pendingRide.current&&!flight.landing){
          // "Drop in" (decision 4): switching to walk over splashable water drops you into the sea instead of hopping to the beach.
          // Also during the climb (user, Oct 15 2026: "flying from the swimming makes you automatically land near the shore and
          // guides you there. remove that"): a land / out-of-fuel during a Fly up's take-off used to skip this and glide to findLanding's beach.
          if(truckLanding===null&&canSplashDown(location.x,location.z)){pendingRide.current='walk';splashSource='dropin';jetActions.crash(flight.height);return;}
          flight.landing=skyLanding(location.x,location.z);/* stadium-shape3 / fix7: over the new bowl a landing goes to the rim / a row under the flyer, else the nearest one (never the pitch) */
        }
        const target=flight.landing;
        if(target){
          if(!rooftop.canLand(target.x,target.z,Infinity)){flight.landing=null;flight.landTime=-1;return;}
          const dx=target.x-location.x,dz=target.z-location.z,d=Math.hypot(dx,dz);
          if(d>.1){const was=flight.height;liftJetpack(dt);flight.height+=summitFlight.update(location.x,location.z,dx/d*20,dz/d*20,flight.height,dt,flight.cruiseHeight);flight.height=Math.min(flight.height,Math.max(was,roofCeiling(location.x,location.z,was)));if(flight.takeoffTime>=1.05){const step=Math.min(d,dt*20),g=stadiumFlight.glide(location,target,flight.height,step,reduced);if(g.fresh)stadiumBump(flight.height);if(g.lift)flight.height+=g.lift*dt;}}/* the landing glide bumps off the stadium (walls: hop over; masts: round) */
          else{location.x=target.x;location.z=target.z;const floor=rooftop.surface(target.x,target.z,Infinity);
            if(flight.landTime<0){flight.landTime=0;flight.landHeight=flight.height;}
            flight.landTime=Math.min(.95,flight.landTime+dt);const t=flight.landTime/.95;
            if(reduced)flight.height=T.MathUtils.lerp(flight.landHeight,floor,t);
            else if(t<.72){const u=t/.72;flight.height=T.MathUtils.lerp(flight.landHeight,floor,u*u*(3-2*u));}
            else flight.height=floor+Math.sin((t-.72)/.28*Math.PI)*.65;
            if(t>=1){landingImpact(floor);flight.height=floor;const mode=pendingRide.current??'walk';pendingRide.current=null;flight.landing=null;rideRef.current=mode;setRideMode(mode);rooftop.reset(location.x,location.z,floor);}}

          velocity.x=velocity.z=0;return;
        }
        const sx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+input.current.x,sy=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0)+input.current.z;
        const ix=sx*CX.c+sy*CX.s,iz=-sx*CX.s+sy*CX.c,len=Math.hypot(ix,iz);
        // Clear Summit Isle's tower. During the take-off (no velocity yet) the lift looks where the stick points, at cruise speed, so
        // a take-off straight at the steep north face starts climbing at once (it used to skim ~2 m over the top).
        const lookTakeoff=flight.takeoffTime<1.05&&len>.01?TRAVEL_MODES.jetpack.maxSpeed/Math.max(1,len):0;
        {const was=flight.height;liftJetpack(dt);flight.height+=summitFlight.update(location.x,location.z,lookTakeoff?ix*lookTakeoff:velocity.x,lookTakeoff?iz*lookTakeoff:velocity.z,flight.height,dt,flight.cruiseHeight);flight.height=Math.min(flight.height,Math.max(was,roofCeiling(location.x,location.z,was)));}/* QA Nov 14 2026: held under a stand roof (stadiumFlight.ts roofCeiling) */
        if(flight.takeoffTime<1.05){velocity.x=velocity.z=0;return;}
        if(len>.01){const nx=ix/len,nz=iz/len;if(flightBlocked(location.x+nx*1.2,location.z+nz*1.2)){sound.boundary();boundaryFeedback.hit(location.x+nx*.8,flight.height,location.z+nz*.8,-nx,-nz,Math.max(.7,Math.hypot(velocity.x,velocity.z)/25));}}
        {const ox=location.x,oz=location.z;stepPlayer(location,velocity,{x:ix,z:iz,sprint:false},dt,[],'jetpack');if(stadiumFlight.resolve(location,ox,oz,flight.height,velocity,reduced).fresh)stadiumBump(flight.height);/* masts, roofs, screen, stands, gate, flags: knocked back */
          if(nearSummit(location.x,location.z)&&tunnelBlocksFlight(location.x,location.z,flight.height)){location.x=ox;location.z=oz;velocity.x=velocity.z=0;}/* Nov 27 2026: no flying into the tunnel (solid like a wall; after the stadium sweep so that stays the step's first resolve) */}
        orb.x=location.x+.7;orb.z=location.z;return;
      }

      const phase=lessonRef.current;
      if(phase){
        lessonTime+=dt;
        if(phase==='watch'){
          const t=T.MathUtils.smoothstep(lessonTime,1,3.5);location.x=11-6*t;location.z=9;
          const pass=T.MathUtils.smoothstep(lessonTime,3.8,5);orb.x=T.MathUtils.lerp(PASSER.x,location.x,pass);orb.z=T.MathUtils.lerp(PASSER.z,location.z,pass);
          if(lessonTime>6){location.x=11;location.z=9;orb.x=PASSER.x;orb.z=PASSER.z;setPhase('practice');}
          return;
        }
        if((phase==='passing'||phase==='replay')&&lessonPass&&lessonSim){
          // The live pass steps the engine; "Watch again" re-runs the recorded kick through replay() at 0.38×.
          const record=lessonPass,sim=lessonSim;sim.advance(dt);const f=lessonEngine()!.lessonFrame(sim.state());
          orb.x=f.ball.x;orb.z=f.ball.z;location.x=f.receiver.x;location.z=f.receiver.z;lessonDefender.x=f.defender.x;lessonDefender.z=f.defender.z;passerKick=f.kick;passerFacing=f.passerFacing;lessonCalled=f.done||!f.flying&&f.kick>=.36?0:1;
          threatRing.position.set(lessonDefender.x,.15+fieldSurfaceHeight(lessonDefender.x,lessonDefender.z),lessonDefender.z);
          if(f.done)lessonHold+=dt;
          if(f.done&&lessonHold>(phase==='replay'?.9:.6)){
            if(phase==='passing')record.outcome=f.outcome;
            const success=record.outcome==='receive',back=phase==='replay'?replayReturn:success?'complete':'practice';
            if(phase==='passing')setPassAttempts(recordAttempt(passAttemptsRef.current,record));
            if(back==='practice'){location.x=record.receiver.x;location.z=record.receiver.z;orb.x=PASSER.x;orb.z=PASSER.z;}
            lessonDefender.x=DEFENDER.x;lessonDefender.z=DEFENDER.z;passerKick=0;passerFacing=PASSER_FACING;lessonPass=null;lessonSim=null;lessonCalled=0;showAim(null);setAimStatus('none');setPhase(back);
          }
          return;
        }
        if(phase==='aim'){if(input.current.kick){input.current.kick=false;if(aimRecord)startLessonPass(aimRecord);}velocity.x=velocity.z=0;return;}
        if(phase!=='practice')return;
      }
      const sx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+input.current.x;
      const sy=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0)+input.current.z;
      // Screen-relative controls follow the fixed camera heading.
      // Bug squad (Oct 20 2026): Net down slows the walk to careful steps; the release cinematic holds the player still.
      const jw=rideRef.current==='walk'?jobs.walkScale:1;let ix=(sx*CX.c+sy*CX.s)*jw,iz=(-sx*CX.s+sy*CX.c)*jw;{const st=practice.steer(ix,iz,dt);ix=st.x;iz=st.z;}/* practice cameras: screen-relative steering (identity off the pitch) */
      // Tunnel controls (Nov 27 2026, owner: "the keyboard arrows are hard to use in the tunnel"; lib/town/tunnelWalk.ts steer): in the
      // bore and its cutting's chase view the stick maps to the chase camera (Up = on along the bore, Down = back toward the camera,
      // Left / Right = across), blended over 0.3 s in / out; same length as the island's mapping (island speeds untouched).
      if(!learningFormat.current){tunnelWalk.steer(sx,sy,ix,iz,location.x,location.z,velocity.x,velocity.z,dt,tunMove);S2G()?.cam?.steer(sx,sy,dt,tunMove)/* stadium-interior: the stick follows the bowl's inside camera */;if(rideRef.current==='walk')CV?.dry?.steer(sx,sy,dt,tunMove);/* ?cave=1: ... and the cave's own lens */ix=tunMove.x;iz=tunMove.z;}
      // Track assist (owner, Nov 24 2026: "make it easier to go on the track, but still have the option to fall off"): moving along the
      // line within ~2 m of the rails toward / on a trestle, a soft pull to the deck's centre (never forced: steering away (< ~45° off
      // the line) cancels it). The deck's kerb holds (trainLayout.ts kerbHold); a jump goes over it.
      {const il=Math.hypot(ix,iz);if(il>.1&&!rooftop.state.falling&&!water.inWater&&!underSandbarHump(location.x,location.z,rooftop.state.height)/* on the boardwalk under the hump: not on the line */){const h=trackNearest(location.x,location.z,2.6);
        if(h){const p=trainTrackAt(h.s),n=trainLeftNormal(p.tx,p.tz),along=(ix*p.tx+iz*p.tz)/il,dir=along>=0?1:-1,ahead=Math.floor(((h.s+dir*8)%TRAIN_TRACK.length+TRAIN_TRACK.length)%TRAIN_TRACK.length/TRAIN_DS)%TRAIN_TRACK.n;
          const onDeck=trainDeckAt(location.x,location.z),toward=onDeck||trainLayoutKind(ahead)===TrainKind.Sea;
          const lat=(location.x-p.x)*n.x+(location.z-p.z)*n.z;// + left of the line
          // POLISH 4 (owner shots 71 / 72, "can't walk or ride on it"): the soft 0.35 pull lost to a keyboard's 8 headings (up to 22° off
          // the line): a walker drifted off the 2.6 m deck at the head into the water and a ride stopped at the sea's edge. Now, heading
          // within 45° of the line toward / on a deck, the move follows the line (the input's sideways part is dropped) with a firmer
          // pull to the centre; steering more than 45° off still leaves the line (and pushing off a deck's edge still drops you in).
          if(toward&&Math.abs(along)>.7){const pull=-Math.max(-1,Math.min(1,lat/1.1))*.5*il;ix=p.tx*dir*il+n.x*pull;iz=p.tz*dir*il+n.z*pull;}}}}
      if(streetTraffic.rider.index>=0){
        const index=streetTraffic.rider.index,bed=streetTraffic.bedPoint(index);
        if(truckExitRequested.current){
          truckExitRequested.current=false;
          const yaw=streetTraffic.cars[index].group.rotation.y;let exit=null;
          findExit:for(const radius of [3.5,4.5,5.5])for(const angle of [yaw+Math.PI/2,yaw-Math.PI/2,yaw+Math.PI,yaw]){const x=bed.x+Math.sin(angle)*radius,z=bed.z+Math.cos(angle)*radius;if(rooftop.canLand(x,z)&&rooftop.surface(x,z)-groundLift(x,z)<1){exit={x,z};break findExit;}}
          if(exit){truckExitRequested.current=false;streetTraffic.rider.index=-1;location.x=exit.x;location.z=exit.z;rooftop.reset(exit.x,exit.z);sound.stair('walk','down');}
        }
        // A held thumb or blocked exit stays attached instead of colliding with the truck.
        if(streetTraffic.rider.index>=0){location.x=bed.x;location.z=bed.z;rooftop.reset(bed.x,bed.z,bed.y);velocity.x=velocity.z=0;orb.x=bed.x;orb.z=bed.z;return;}
      }
      // Roof riding (trainRoof.ts): walk the roof train-relative (clamped, round the roof units), jump off any time (Space / kick /
      // juggle), and the tunnel portal bonks you off backwards onto the ground beside its mouth (trainBonk.ts).
      if(roofRide.k>=0||roofRide.hop){const run=world.trainRun;
        if(!run||rideRef.current!=='walk'||trainRide.active||water.inWater){roofRide.k=-1;roofRide.hop=false;}
        else if(roofRide.k>=0){const k=roofRide.k,st=run.states[k];roofRide.age+=dt;run.carMatrixOf(k,0,roofMat);const e=roofMat.elements,ax=Math.hypot(e[0],e[2])||1,az=Math.hypot(e[8],e[10])||1;roofRide.roll=e[1]/ax;
          const len=Math.hypot(ix,iz),sp=ROOF_WALK*(len>1?1/len:1)*dt*(roofRide.age<.8?.35:1);/* the wobbly landing: barely moving for the first 0.8 s */
          roofRide.walk=len>.05&&roofRide.age>=.8;if(len>.05){const dx=(ix*e[0]+iz*e[2])/ax,du=(ix*e[8]+iz*e[10])/az;roofStep(roofRide,dx*sp,du*sp);roofRide.yaw=Math.atan2(dx,du);}
          roofPose();velocity.x=velocity.z=0;orb.x=location.x+.7;orb.z=location.z;
          const hx=e[8]/az,hz=e[10]/az;
          if(roofHitsPortal(st.s,roofRide.u)){const side=roofRide.x>=0?1:-1,lx=e[0]/ax,lz=e[2]/ax;roofRide.k=-1;if(!startBonk('tunnel',lx*side,lz*side,-hx,-hz,false,9))startBonk('tunnel',-lx*side,-lz*side,-hx,-hz,false,9);return;}
          if((input.current.kick||input.current.juggle||keys.has(' '))&&roofRide.age>.5){input.current.kick=input.current.juggle=false;const w=len>.05?2.2/Math.max(1,len):0;
            Object.assign(roofRide,{k:-1,hop:true,hx:location.x,hy:roofPt.y,hz:location.z,vx:hx*st.v+ix*w,vz:hz*st.v+iz*w,vy:5.2,top:roofPt.y});sound.stair('walk','up');}
          return;}
        else{const h=roofRide;h.vy-=22*dt;const nx=h.hx+h.vx*dt,nz=h.hz+h.vz*dt,ny=h.hy+h.vy*dt;h.top=Math.max(h.top,ny);
          if(h.vy<0&&run.roofAt(nx,nz,roofO,.4)&&ny<=roofO.y+.05&&h.hy>=roofO.y-.4){location.x=nx;location.z=nz;roofAttach(roofO);roofPose();return;}// onto a roof (the next car, another train); pad .4: a hop that comes down over the gap between two cars lands on one (roofSettle), never falls through
          h.hx=nx;h.hz=nz;h.hy=ny;location.x=nx;location.z=nz;velocity.x=velocity.z=0;orb.x=nx+.7;orb.z=nz;
          if(ny<=WATER_LEVEL+.05&&canSplashDown(nx,nz)){h.hop=false;rooftop.reset(nx,nz,WATER_LEVEL);splashInto('fall',h.top);return;}
          const g=rooftop.surface(nx,nz,ny);if(ny<=g){h.hop=false;rooftop.reset(nx,nz,g);if(h.top-g>2.2){landingImpact(g);rooftop.state.recovery=.8;}return;}
          rooftop.reset(nx,nz,ny);return;}}
      const wasFalling=rooftop.state.falling;
      const moveLength=Math.hypot(ix,iz);
      if(moveLength>.01&&!rooftop.state.falling&&rooftop.state.recovery===0){const bx=location.x+ix/moveLength*.65,bz=location.z+iz/moveLength*.65;if(groundBlocked(bx,bz,[],0)&&!(rideRef.current==='walk'&&waterProbe.allowed(bx,bz)))sound.boundary();}
      if((walkBall.state.mode==='windup'||parachute.covering()||jobFrame.still||jobs.locked)&&rideRef.current==='walk')velocity.x=velocity.z=0;
      if(rideRef.current==='walk'&&walkBall.state.mode==='windup'&&walkBall.state.age<SHOT_WINDUP*.55&&!rooftop.state.falling&&rooftop.state.recovery===0){
        const dx=Math.sin(walkBall.state.yaw)*2.8,dz=Math.cos(walkBall.state.yaw)*2.8,nx=location.x+dx*dt,nz=location.z+dz*dt;
        if(rooftop.canLand(nx,nz)&&Math.abs(rooftop.surface(nx,nz)-rooftop.state.height)<.35){velocity.x=dx;velocity.z=dz;}
      }
      if(rideRef.current!=='walk'&&rooftop.ladder.active)rooftop.ladder.cancel();// a ride or Fly chosen on the ladder: it lets go
      const stairBefore=rooftop.state.height;
      const rampBefore={...location},rampStep=rampMotion.update(dt,location,velocity,rideRef.current,reduced);
      const holdStill=walkBall.state.mode==='windup'||parachute.covering()||jobFrame.still&&rideRef.current==='walk';
      if(liveKnockout.joined)liveKnockout.steer(velocity,ix,iz,dt);
      if(liveJoin.joined){liveJoin.steer(ix,iz,keys,keys.has('shift'),stickRaw.current);/* sprint is a HELD state (Sprint button or Shift) or, with "Push stick to sprint" on (Nov 5 2026), the knob pinned on the ring with hysteresis (lib/town/liveControls.ts STICK_SPRINT; the raw stick fixed the old flicker near full push) */velocity.x=velocity.z=0;}
      // Float held (lib/town/water): the lazy circle steers instead of the stick, at the circle's slow drift.
      const mx=liveJoin.joined?0:ix,mz=liveJoin.joined?0:iz;
      rideSteer.x=ix;rideSteer.z=iz;// the same camera-relative stick / keys / joystick vector the truck reads
      if(animalRides.riding&&water.swimming&&rideRef.current==='walk'){rideEnded(animalRides.step(dt,location,velocity,rideSteer,waterWalk.allow,waterProbe.d,waterProbe.isLand));}/* the hull probe: kicked off before the body reaches the sand (RIDE_HULL) */// water P1b: the rider steers the animal with the stick like the truck (animalRides.ts)
      else if(water.swimming&&rideRef.current==='walk'){
        // Swimming: no obstacles in the sea; momentum, the Swim fast hold, the soft 60 m edge (waterDepth.ts swimStep). The dip and
        // the surfacing hold the body still.
        if(water.state.phase==='swim')swimStep(location,velocity,{x:holdStill?0:mx,z:holdStill?0:mz},water.state.fast,dt,waterWalk.allow,swimLand,waterProbe.d,reduced||water.pose.kind!=='crawl'?1:strokeSurge(water.pose.phase,water.pose.effort),water.state.under);/* Oct 27 2026 (swimMotion.ts): the stroke's surge, the glide under */else velocity.x=velocity.z=0;
        // QA Oct 25: pushing into the edge of the swimmable sea said nothing (the swimmer just stopped): after ~1 s of pushing, a note; again after 20 s.
        swimEdgeHold=water.state.phase==='swim'&&!holdStill&&swimEdgePush(location.x,location.z,{x:mx,z:mz},waterWalk.allow,swimLand)?swimEdgeHold+dt:0;swimEdgeQuiet=Math.max(0,swimEdgeQuiet-dt);if(swimEdgeHold>1&&swimEdgeQuiet===0){swimEdgeQuiet=20;fuelStore.say(SWIM_EDGE_TITLE,SWIM_EDGE_NOTE);}
      }else if(!rampStep.owns){waterWalk.speed=water.speedScale;
        {const rm=rideRef.current;sandEase.step(dt,location.x,location.z,(rm==='scooter'||rm==='bike'||rm==='moped')&&!rooftop.state.falling&&!rooftop.state.air&&rooftop.state.height<fieldSurfaceHeight(location.x,location.z)+.3);}/* riding on sand: eased speed / acceleration scales (rideSand.ts) */
        // Rail fixes (Nov 26 2026): the Summit tunnel's walkways (lib/town/tunnelWalk.ts). Inside, the walk step skips the hill's
        // ground and obstacles over the bore: the walker stays on the nearer walkway at its height until they leave by a mouth.
        // Nov 27 2026: walk AND ride anywhere across the bore (tracks too), at the floor's height; a train bump (tunnelBump below) owns the step.
        // reduced-motion train bump: a short dim instead of the squash (tunnelWalk.ts bumpFade; one style write while it changes)
        {const o=Math.max(tunnelWalk.bump.active&&tunnelWalk.bump.reduced?bumpFade(tunnelWalk.bump.age):0,cutFadeOpacity(tunnelWalk.state.cutFade));/* + the reduced-motion camera cut's dim */if(o!==tunnelFadeO){tunnelFadeO=o;const fd=uiElement<HTMLElement>('[data-tunnel-fade]');if(fd)fd.style.opacity=o?o.toFixed(3):'';}}
        if(tunnelWalk.state.active){const bs=tunnelWalk.bumpStep(dt,location);
         const dizzyLeft=tunnelDizzy;if(dizzyLeft>0)tunnelDizzy=Math.max(0,dizzyLeft-dt);
         if(bs!=='idle'){velocity.x=velocity.z=0;if(bs==='dizzy'&&!reduced)tunnelDizzy=BUMP.dizzy;}
         else if(dizzyLeft>0)velocity.x=velocity.z=0;
         else{const mode=rideRef.current,sprint=(input.current.sprint||keys.has('shift'))&&fuelCanSprint()&&mode==='walk';stepPlayer(location,velocity,{x:holdStill?0:mx,z:holdStill?0:mz,sprint},dt,[],mode);}
         if(bs==='idle'&&tunnelWalk.constrain(location,velocity,dt,reduced,rideRef.current)==='exit')rooftop.reset(location.x,location.z);else{rooftop.state.height=tunnelWalk.state.height;rooftop.state.falling=false;rooftop.state.air=false;}}
        /* ?cave=1: in the sea cave as in the bore: the headland over it and its palms do not count (lib/cave/caveWalk.ts) */
        else if(CV?.dry?.state.active){stepPlayer(location,velocity,{x:holdStill?0:mx,z:holdStill?0:mz,sprint:(input.current.sprint||keys.has('shift'))&&fuelCanSprint()&&!water.inWater},dt,[],'walk',.32,water.speedScale,0,waterWalk.allow);
         if(CV.dry.constrain(location,velocity,dt)==='exit')rooftop.reset(location.x,location.z);else{rooftop.state.height=CV.dry.state.height;rooftop.state.falling=false;rooftop.state.air=false;}}
        else{rooftop.update(dt,location,velocity,{x:holdStill?0:mx,z:holdStill?0:mz,sprint:(input.current.sprint||keys.has('shift'))&&fuelCanSprint()&&water.state.zone!=='knee'&&water.state.zone!=='waist'},rideRef.current,rideRef.current==='walk'?waterWalk:undefined,sandEase.out);cove()?.leap(dt,location,holdStill?0:mx,holdStill?0:mz,velocity,rideRef.current,rooftop,canSplashDown);/* ?cove=1 */
         if(!wasFalling&&!rooftop.state.air&&!rooftop.jump.active&&!water.inWater&&rowNow()?.kerb?.(rampBefore,location,stairBefore,rideRef.current==='walk'?.3:.5)){if(rooftop.state.falling)rooftop.reset(location.x,location.z);velocity.x=(location.x-rampBefore.x)/dt;velocity.z=(location.z-rampBefore.z)/dt;}
         if(nearSummit(location.x,location.z)&&tunnelMode(rideRef.current)&&!water.inWater&&!rooftop.state.falling&&!rooftop.state.air&&!rooftop.jump.active&&tunnelWalk.tryEnter(location,rooftop.state.height,rideRef.current))rooftop.state.height=tunnelWalk.state.height;
         if(CV?.dry&&!rooftop.state.falling&&!rooftop.state.air&&!rooftop.jump.active)CV.dry.tryEnter(location,rooftop.state.height,rideRef.current);}
        // A fall or jump (off a bridge, a rooftop, the zipline) that crosses a moving train's roof lands on it (trainRoof.ts).
        if(rideRef.current==='walk'&&(wasFalling||rooftop.state.falling||rooftop.jump.active)&&stairBefore>rooftop.state.height+.05&&world.trainRun?.roofAt(location.x,location.z,roofO,.15)&&stairBefore>=roofO.y-.25&&rooftop.state.height<=roofO.y+.3){roofAttach(roofO);roofPose();}}
      // The boats' hulls are solid (Nov 11 2026, owner: "getting stuck here with the boat"; lib/town/fishing/boatHull.ts): from the water beside the open deck you climb aboard, off the deck's side you hop into the sea, the wheelhouse and bow push you back out, and a push that goes nowhere for 1.5 s beside a boat frees you. A box test when away from the boats; also frees a restored save inside a hull on the first frame.
      if(rideRef.current==='walk'&&!rooftop.state.falling&&!rooftop.jump.active&&!animalRides.riding&&nearBoat(location.x,location.z)){const hr=resolveBoatHull(location,rampBefore,onLandableDeck,performance.now()/1000);if(hr==='board'||hr==='hop'){velocity.x=velocity.z=0;}if(boatUnstick(dt,location,moveLength>.3&&!holdStill,onLandableDeck(location.x,location.z)))velocity.x=velocity.z=0;}
      // The ferry deck (live QA Nov 12 2026: stuck beside the cabin after a jetpack landing or a climb from the sea; ferryBoarding.ts): out of a cabin/rail collider at once, and a push that goes nowhere for 1.5 s is freed, like the boats.
      if(rideRef.current==='walk'&&!rooftop.state.falling&&!rooftop.jump.active&&!animalRides.riding&&!water.swimming&&rooftop.state.height>1.2&&nearFerryDeck(location.x,location.z)&&ferryUnstick(dt,location,moveLength>.3&&!holdStill))velocity.x=velocity.z=0;
      // Nov 27 2026 (owner 164: a bike landed inside the station's line board and was stuck): any landing (a fall, a jump, a jetpack
      // touchdown) that ends inside a prop collider is moved to the nearest free spot (rooftopTravel.ts settle; within 3 m, on the same floor).
      if(landCheck||wasFalling&&!rooftop.state.falling){landCheck=false;if(!tunnelWalk.state.active&&!CV?.here&&!(rooftop.state.height>fieldSurfaceHeight(location.x,location.z)+1&&S2G()?.flight?.skyOk?.(location.x,location.z)!=null)/* stadium-fix7: up on the new bowl's rim / rows the ground's ball obstacles (the shop boxes under the rim, the stands' colliders) are 20 m below: their push-out threw a rim lander 1 m onto the outer parapet and off the stadium */&&rooftop.settle(location,rideRef.current==='walk'?.34:.6)){visualLocation.x=location.x;visualLocation.z=location.z;velocity.x=velocity.z=0;}}
      // A fall, a rooftop jump or a ride launch that ends over splashable water (decision 4): a water landing, not a knockdown.
      if(rooftop.jump.fall)launchFall=true;
      if(wasFalling&&!rooftop.state.falling&&canSplashDown(location.x,location.z)){const src:SplashSource=launchFall?'launch':'roof';rooftop.state.impact=false;rooftop.state.recovery=0;rooftop.state.landImpact=0;splashInto(src,cove()?.leapHeight(rooftop.state.dropStart)??rooftop.state.dropStart);}
      if(!rooftop.state.falling&&!rooftop.jump.active)launchFall=false;
      // The lighthouse ladder: a soft tread per rung, a whoosh as a slide starts, a thud at the foot, and the ride note.
      {const ls=rooftop.ladder.state;if(ls.rungs!==ladderSeen.rungs){ladderSeen.rungs=ls.rungs;sound.stair('walk',ls.speed<0?'down':'up');}
       if(ls.slides!==ladderSeen.slides){ladderSeen.slides=ls.slides;sound.boost('forward');}
       if(ls.landed!==ladderSeen.landed){ladderSeen.landed=ls.landed;if(ls.impact>.3)sound.land(ls.impact);}
       if(ls.rideBlocked!==ladderSeen.ride){ladderSeen.ride=ls.rideBlocked;if(performance.now()-ladderNoteAt>6000){ladderNoteAt=performance.now();fuelStore.say('Park your ride to climb','Hop off and walk to the ladder, then push up to climb.');}}}
      // A hop's touchdown (lib/town/slopeHop.ts): squash, dust and a thud, all scaled by the landing's closing speed.
      if(rooftop.state.landImpact>0&&!trainRide.active&&roofRide.k<0&&!roofRide.hop&&!world.trainRun?.roofAt(location.x,location.z,roofO,.4)){/* never landing dust inside a train car, nor on a moving roof (AAA 2, owner shot 54: world-space puffs left behind at 12.7 m/s read as a trail from the feet) */const power=Math.min(1,rooftop.state.landImpact/10);hopSquash=Math.max(.25,power);hopAge=0;const y=rooftop.state.height;landingDust.trigger(location.x,y,location.z,power*(.5+.5*Math.min(1,rooftop.state.lastAir/.8)),y<.6,reduced);sound.land(power);}
      // A job action steps the player up to its spot (the plant, the tree's kicking spot), on walkable ground only.
      if(jobFrame.stand&&rideRef.current==='walk'&&!rooftop.state.falling){const sx=jobFrame.stand.x-location.x,sz=jobFrame.stand.z-location.z,sd=Math.hypot(sx,sz);
        if(sd>.03){const stepLen=Math.min(sd,(jobMoves.kicking?6:3.5)*dt),nx=location.x+sx/sd*stepLen,nz=location.z+sz/sd*stepLen;if(jobFrame.free?!groundBlocked(nx,nz,ballObstacleGrid.query(nx,nz,.6),.32)&&Math.abs(rooftop.surface(nx,nz)-rooftop.state.height)<.35:canStandJob(nx,nz)){location.x=nx;location.z=nz;}}}
      // Live-field players are solid: slide round them with a soft bump, never a knockdown (lib/town/fieldCollision).
      {fieldBumpCtx.height=rooftop.state.height;fieldBumpCtx.ride=rideRef.current;fieldBumpCtx.stickX=holdStill?0:mx;fieldBumpCtx.stickZ=holdStill?0:mz;/* WALK-STOPS: the walker slides round a townsperson at half the stick's pace */fieldBumpCtx.disabled=rampStep.owns||rooftop.state.falling||rooftop.state.recovery>0||!!phase||liveKnockout.joined||liveJoin.joined;const bump=fieldBump.step(dt,location,velocity,fieldBumpCtx);if(bump&&fieldBump.feedbackReady()){sound.ball('receive');if(!reduced)navigator.vibrate?.(bump.strength>.6?12:8);}}
      const stairDelta=rooftop.state.height-stairBefore;
      if(!rampStep.owns&&!wasFalling&&!rooftop.state.falling&&rooftop.state.recovery===0&&Math.abs(stairDelta)>.01&&Math.abs(stairDelta)<=1&&world.walkSurfaces.some(s=>Math.abs(location.x-s.x)<=s.w/2+.1&&Math.abs(location.z-s.z)<=s.d/2+.5))sound.stair(rideRef.current,stairDelta>0?'up':'down');
      if(rampStep.crashed){resetInputs();rideTricks.reset();sound.impact();if(!reduced)navigator.vibrate?.([25,30,35]);}
      if(rampStep.recovered){const landingRamp=rideRamps.find(r=>r.landingOnly);if(landingRamp){for(const distance of [.6,1.2,1.8,2.4,3.2]){const x=location.x-Math.sin(landingRamp.yaw)*distance,z=location.z-Math.cos(landingRamp.yaw)*distance;if(rooftop.canLand(x,z)&&rooftop.surface(x,z)-groundLift(x,z)<.5){location.x=x;location.z=z;break;}}}rooftop.reset(location.x,location.z);rooftop.state.recovery=1.8;velocity.x=velocity.z=0;resetInputs();}
      if(rampStep.landed){if(rampMotion.state.ramp?.cannon)recordExploreActivity('ramp');coinHunt.land({x:location.x,y:rooftop.surface(location.x,location.z),z:location.z});rooftop.reset(location.x,location.z);sound.ball('bounce');if(!reduced)navigator.vibrate?.(18);}
      if(!rampStep.owns&&!rooftop.state.falling&&rooftop.state.recovery===0&&rampMotion.enter(rampBefore,location,velocity,rideRef.current,rooftop.state.height)){rooftop.reset(location.x,location.z,rampMotion.state.ramp?footOf(rampMotion.state.ramp):0);rideTricks.reset();sound.boost('forward');}
      if(!wasFalling&&rooftop.state.falling)sound.fall();
      if(rooftop.jump.started)sound.boost('up');if(rooftop.jump.landed){sound.stair(rideRef.current,'down');if(!reduced)navigator.vibrate?.(18);}
      if(rooftop.state.impact){coinHunt.land({x:location.x,y:rooftop.state.height,z:location.z});sound.impact();}
      if(rooftop.state.impact&&!reduced)navigator.vibrate?.([45,30,65]);
      if(phase==='practice'){
        location.x=T.MathUtils.clamp(location.x,3.8,18.2);location.z=T.MathUtils.clamp(location.z,6,12);
        const lane=passingLane(location);
        // Calling for the ball freezes play: the receiver waves, and the child draws the pass from the ball.
        if(input.current.kick&&passAttemptsRef.current.result==='spent')input.current.kick=false;
        const LE=lessonEngine();if(input.current.kick&&!LE)loadLessonEngine();/* night-trim: the call waits for the engine chunk (kick stays pending) */
        if(input.current.kick&&LE){velocity.x=velocity.z=0;setCoachFeedback(lane.open?'':'You called from behind the defender. Watch for the red ring.');stroke=null;aimRecord=null;lessonWorld=LE.createLessonWorld({x:location.x,z:location.z},passAttemptsRef.current.format);showAim(null);setAimStatus('none');setPhase('aim');input.current.kick=false;}
        return;
      }
      if(liveKnockout.frozen)return;
      if(liveJoin.joined){input.current.kick=input.current.juggle=input.current.charging=false;input.current.shotPower=0;walkBall.reset({...location,y:rooftop.state.height,yaw:player.root.rotation.y});return;}// the match's buttons are read by liveJoin.steer; the walk ball waits in the kit bag
      if(liveKnockout.joined){if(input.current.kick){if(liveKnockout.kick(player.root.rotation.y))sound.ball('kick');input.current.kick=false;input.current.shotPower=0;}input.current.juggle=false;walkBall.reset({...location,y:rooftop.state.height,yaw:player.root.rotation.y});return;}
      // The water step (lib/town/water/waterState.ts): zones with hysteresis, the ball parked on the sand, ripples, the splash events.
      {const C=cove();if(C&&rooftop.state.height<(C.WEST?.top??10.5)&&!rooftop.jump.active)C.offRock(location,dt,rooftop.state.height);/* ?cove=1 */rooftop.wet(location.x,location.z);const speed=Math.hypot(velocity.x,velocity.z),ev=water.step(dt,location.x,location.z,{stick:Math.min(1,moveLength),moving:speed>.15,speed,landY:drawnY(location.x,location.z,rooftop.state.height),yaw:player.root.rotation.y,airborne:tunnelWalk.state.active/* Nov 27 2026 (owner 169, the ball moving while standing in the bore): the bore under the hill read as the shore, so every ~0.5 s the walker 'waded in' and out and the parked ball rolled back to the feet: in the tunnel the feet are never in the sea */||rooftop.state.falling||rooftop.jump.active||rooftop.state.air||rampStep.owns||streetTraffic.rider.index>=0||rideRef.current!=='walk'&&nearPond(location.x,location.z)/* a ground ride on the park pond's shelf: the pond's own spray (parkPond.ts), not the water model */});waterY=waterProbe.level??WATER_LEVEL;
        if(ev.entered){countWade();rooftop.state.recovery=0;rooftop.state.impact=false;/* the sea takes over from any knockdown (a fall outside the splash test still lands in water) */if(!water.state.park){const p=rooftop.findLanding(location.x,location.z);if(p)water.state.park={x:p.x,z:p.z,y:rooftop.surface(p.x,p.z),yaw:player.root.rotation.y};}}
        if(ev.swimStarted&&swimLessonDue(animalRides.riding))waterStore.set({lesson:waterStore.get().lesson+1});
        {const ph=water.state.phase;swimCountFrame(dt,ph==='swim'||ph==='under'||ph==='surface');}// wa:swim_start: once per real swim (≥ 1.5 s, gaps < 3 s bridged; waterEvents.ts)
        if(ev.swimSeconds>0)countSwimTime(ev.swimSeconds);
        if(ev.sped)countSwimFast();
        // Dive (waterState.ts DIVE): a soft splash going under, drips + the plip + the head-shake coming up, a small bubble ring over
        // the diver now and then (the same ring pool, ≤ ~2 a second, decorative: waterFxOn), the jetpack launch once back up.
        if(ev.dived){countDive();ballEffects.splashDown(location.x,waterY,location.z,.45,reduced);if(!reduced&&!waterProbe.pond)swimFx.ring(location.x,location.z,1.6,1,1.3);sound.waterPlunge();
          try{if(!localStorage.getItem('fi2-dive-hint-v1')){localStorage.setItem('fi2-dive-hint-v1','1');fuelStore.say('Breathe in, then go under','Tap the up arrow to swim back up.');}}catch{}}
        if(ev.rose&&water.inWater){ballEffects.drips(location.x,waterY,location.z,reduced);playCues(SURFACE_CUES);sound.waterSurface();}
        if(ev.bubble&&!reduced&&!animalRides.riding)/* the diver's marker: on every tier (≤ ~2 pooled rings a second) */ballEffects.ripple(location.x+(Math.random()-.5)*.5,waterY,location.z+(Math.random()-.5)*.5,.08,.3);
        if(flyAfterDive&&(!water.inWater||!water.diveActive)){flyAfterDive=false;if(water.inWater)flyUp();}
        if(water.inWater&&!ev.flew&&!waterProbe.pond/* no sharks in the park pond */)sharkEvents(sharkCircle.tick(dt,{x:location.x,z:location.z,swimming:water.state.phase==='swim'&&!animalRides.riding/* water P1b: not while riding */,distanceToLand:waterProbe.d},world.sharks.schools));else if(sharkCircle.state.active)sharkEvents(sharkCircle.release());
        // Water P1b (animalRides.ts): the hold-on pose rolling with the animal's turns, its bigger wake from the same ring pool, letting
        // go if the swim ends under the ride, and the "Hang on!" proximity test (10 Hz, swimming only).
        if(animalRides.riding){if(!water.inWater||water.state.phase!=='swim')rideEnded(animalRides.letGo('off'));else{const pose=water.pose,rs=animalRides.state;pose.kind='hold';pose.effort=rs.roll;pose.fast=0;ev.wake=false;ev.stroke=0;/* no swim strokes: the ride has its own wake */
          if(animalRides.wakeDue()&&waterFxOn()&&rs.riding){const f=rs.riding,k=RIDE_WAKE[f.kind],at=RIDE_WAKE_AT[f.kind],fx=Math.sin(f.fyaw),fz=Math.cos(f.fyaw),rx=fz,rz=-fx;/* Oct 20 2026: on the ANIMAL (its snout / wings), not between it and the rider */
            ballEffects.ripple(f.fx+fx*at.bow,WATER_LEVEL,f.fz+fz*at.bow,.3*k,.5);ballEffects.ripple(f.fx+fx*at.back+rx*at.side,WATER_LEVEL,f.fz+fz*at.back+rz*at.side,.42*k,.7);ballEffects.ripple(f.fx+fx*at.back-rx*at.side,WATER_LEVEL,f.fz+fz*at.back-rz*at.side,.42*k,.7);}}}
        // The dart's bigger wake behind the departing animal (the same ring pool), while it is still fast.
        if(animalRides.darting&&animalRides.dartWakeDue(dartPoint)&&waterFxOn()&&(animalRides.state.dart||animalRides.state.ret)){const k=RIDE_WAKE[(animalRides.state.dart||animalRides.state.ret)!.kind]*DART_WAKE,fx=Math.sin(dartPoint.yaw),fz=Math.cos(dartPoint.yaw),rx=fz,rz=-fx;
          ballEffects.ripple(dartPoint.x-fx*1.4+rx*.9,WATER_LEVEL,dartPoint.z-fz*1.4+rz*.9,.42*k,.7);ballEffects.ripple(dartPoint.x-fx*1.4-rx*.9,WATER_LEVEL,dartPoint.z-fz*1.4-rz*.9,.42*k,.7);}
        animalRides.scan(dt,location.x,location.z,water.inWater&&water.state.phase==='swim'&&!waterProbe.pond);
        {const de=dive.duck(dt,water.inWater&&water.state.diving&&!dive.diving);if(de.low)diveStore.set({note:DIVE_LOW_NOTE});if(de.out){countDiveBreathOut();diveStore.set({note:DIVE_OUT_NOTE});water.surfaceDive();}
          /* Seamless Explore (diveEdge.ts): duck-diving across a zone's edge (1 m into its blob) swims straight into its reef room, no tap */
          else if(!SAND.d&&water.state.diving&&water.state.under>.35&&water.state.phase==='swim'&&!animalRides.riding&&rideRef.current==='walk')dive.edgeEnter(location.x,location.z,player.root.rotation.y,Math.hypot(velocity.x,velocity.z),water.state.dive);}/* one breath for both dives: the duck-dive drains the reef's breath ring (diveSession.ts DUCK_DRAIN) */
        dive.scan(dt,location.x,location.z,water.inWater&&water.state.phase==='swim'&&!animalRides.riding&&(rideRef.current as string)!=='jetpack');/* Oct 20 2026 (user): no Dive button while flying, only when swimming */// water P2: the Dive prompt's patch test (10 Hz) and the breath refill
        if(ev.left&&walkBall.state.mode==='attached'){walkBall.state.mode='return';walkBall.state.age=0;}/* the parked ball rolls back to the feet */
        if(ev.left&&rideBeforeWater){const m=rideBeforeWater;rideBeforeWater=null;if(rideRef.current==='walk'&&rideAllowed(m,jobActiveRef.current)&&fuelAllowsRide(m)){rideRef.current=m;setRideMode(m);}}/* the ride that splashed down comes back on the sand */
        if(ev.splash>0){
          // The splash (user, Oct 15 2026: "update to splash animation and sound"): the ring pool's crown + the spray burst, sized by
          // the drop and the entry (feet < belly < clean dive, waterState.ts SPLASH_SCALE), the body thud and the cue set by entry.
          const size=(.6+ev.splash*.9)*SPLASH_SCALE[water.state.entry];ballEffects.splashDown(location.x,waterY,location.z,size,reduced);
          if(!reduced&&!waterProbe.pond){swimFx.ring(location.x,location.z,1.5+1.2*size,1.3,1.6);swimFx.ring(location.x,location.z,.9+.6*size,.85,1.2);rideSplash.spray(rideSplashMode(heat.tier,heat.saver,reduced),location.x,waterY,location.z,1,0,10,1.6+size,3,1,.14);}/* Nov 17 2026: the entry ring in the water itself (swimFx.ts) + pool droplets */
          playCues(SPLASH_CUES[water.state.entry]);/* no land thud in the sea (Oct 15 2026) */document.dispatchEvent(new CustomEvent('fi2-water-splash',{detail:{entry:water.state.entry,source:water.state.source,size}}));if(!reduced)navigator.vibrate?.([30,20,40]);
          if(ev.tint){const tint=uiElement<HTMLElement>('[data-water-under]');if(tint){tint.hidden=false;tint.classList.remove('is-on');void tint.offsetWidth;tint.classList.add('is-on');waterTintUntil=performance.now()+UNDER_TINT_MS;}}}
        else if(ev.ripple>0&&!animalRides.riding/* riding: the ride's own wake on the animal */&&!(waterProbe.pond&&water.state.phase==='wade')/* the pond's own footstep splashes (parkPond.ts) */&&(ev.surfaced||waterFxOn()&&water.state.phase!=='swim')){if(ev.surfaced&&!waterProbe.pond)swimFx.ring(location.x,location.z,1.5,1.1,1.1);else ballEffects.ripple(location.x,waterY,location.z,ev.ripple);if(ev.surfaced){ballEffects.drips(location.x,waterY,location.z,reduced);playCues(SURFACE_CUES);}}
        // Swim ripples (user, Oct 19 2026): the foot ring is hidden in the sea; thin rings spread from the hands per arm entry (the
        // pose's stroke clock), a slow one treading, a V behind Swim fast. World space, ≤ 6 live, lite on heat tier 2+, still when reduced.
        {const si=swimRippleIn,p=water.pose;si.on=water.state.phase==='swim'&&!animalRides.riding;si.kind=p.kind;si.phase=p.phase;si.effort=p.effort;si.fast=p.fast;si.under=p.under??0;si.x=location.x;si.z=location.z;si.yaw=player.root.rotation.y;si.mode=reduced?2:waterFxOn()?0:1;swimRipples.update(dt,si);
          // Nov 17 2026 (graphics plan S3): stroke and kick spray through the ride-splash pool (no new pool or draw; a rider in the swash
          // and a swimmer never coexist). A few droplets where each hand enters ahead, a low fizz at the kicking feet behind, a small
          // burst when the wade turns into a swim. Droplets only: off for reduced motion / tier 3+ / Battery saver, half at tier 2.
          {const sm=rideSplashMode(heat.tier,heat.saver,reduced);
           if(sm>=2&&si.on&&si.under<.05){const fx=Math.sin(si.yaw),fz=Math.cos(si.yaw);
            if(ev.swimStarted&&!waterProbe.pond){swimFx.ring(si.x,si.z,1.5,1.1,1.1);rideSplash.spray(sm,si.x,waterY,si.z,fx,fz,6,1.3,2.2,.6,.12);}
            if(p.kind==='crawl'){
             if(ev.stroke){const sd=ev.stroke;rideSplash.spray(sm,si.x+fx*.9+fz*.32*sd,waterY,si.z+fz*.9-fx*.32*sd,fx,fz,3+Math.round(2*p.effort),.6+speed*.4,.5+.4*p.effort,.14,.035+.025*p.effort)/* small and low: they never hang before the face */;}
             if(p.fast>0||p.effort>.35&&!(p.glide!>.3)&&sm>2){/* the kick throws water up behind, never ahead (Dec 31 2026: on the plain crawl too) */swimKickT+=dt;if(swimKickT>=(p.fast>0?.085:.15)){swimKickT=0;rideSplash.spray(sm,si.x-fx*.85,waterY,si.z-fz*.85,-fx,-fz,1,.8,p.fast>0?1.15:.9,.3,.055);}}else swimKickT=0;}}}
          {const ss=SWIM_SOUND_IN;ss.in=si.on;ss.under=si.under;ss.kind=p.kind;ss.phase=p.phase;ss.speed=p.effort;ss.fast=p.fast>0;ss.lite=!waterFxOn();ss.reduced=reduced;sound.swim(dt,ss);}}}
      const ballPlayer=water.inWater&&BALL_STAYS_ON_SAND&&water.state.park?water.state.park:{...location,y:rooftop.state.height,yaw:player.root.rotation.y};
      if(rideRef.current!=='walk'){if(rampMotion.state.phase==='idle'&&input.current.kick)rideTricks.start(rideRef.current,0);if(rampMotion.state.phase==='idle'&&input.current.juggle)rideTricks.start(rideRef.current,1);input.current.kick=input.current.juggle=false;walkBall.reset(ballPlayer);orb.x=location.x+.7;orb.z=location.z;orb.vx=orb.vz=0;return;}
      // A job's own buttons own the ball while it runs: no kicks, juggles or charged shots; a set-down or kicked ball is placed
      // by jobMoves (Kick the tree, the ball beside the player while the hands work).
      if(jobButtonsRef.current||water.inWater||practice.bare){input.current.kick=input.current.juggle=false;input.current.shotPower=0;input.current.charging=false;if(walkBall.state.mode==='charging'||walkBall.state.mode==='windup')walkBall.reset(ballPlayer);}
      if(jobFrame.ball){orb.x=jobFrame.ball.x;orb.z=jobFrame.ball.z;orb.vx=orb.vz=0;return;}
      goalTimer=Math.max(0,goalTimer-dt);
      const nearbyWalls=ballWallGrid.query(ballPlayer.x,ballPlayer.z,8).filter(w=>w.floor<=ballPlayer.y+.4&&w.top>ballPlayer.y+1.15&&Math.abs(ballPlayer.x-w.x)<=w.w/2+8&&Math.abs(ballPlayer.z-w.z)<=w.d/2+8);
      const wallTarget=(input.current.juggle||walkBall.state.mode==='juggle'||walkBall.state.mode==='wall-juggle')?findWallJuggleTarget(ballPlayer,ballPlayer.yaw,(x,z)=>nearbyWalls.find(w=>Math.abs(x-w.x)<=w.w/2&&Math.abs(z-w.z)<=w.d/2)?.top??false,walkBall.state.mode==='wall-juggle'):null;
      // The keep-up button / J: a press starts or continues a counted run (walkBall keepUp); holding it lifts the armed touch.
      if(input.current.juggle&&!rooftop.state.falling)walkBall.keepUp(ballPlayer,wallTarget??undefined);
      if(!keys.has('j')&&!keepUpHeld.current)walkBall.keepUpRelease();
      walkBall.updateWallTarget(ballPlayer,wallTarget??undefined);
      ballTargetSources.volleyVisible=volleyballGame.root.visible;const targets:BallHitTarget[]=lagGc?ballTargetList.build(ballTargetSources):buildBallTargetsFresh(ballTargetSources);// lag_gc: one pooled list (lib/town/ballTargetList.ts)
      const ballAway=walkBall.state.mode==='shot'||walkBall.state.mode==='return';
      if(!liveKnockout.joined&&input.current.charging&&!rooftop.state.falling&&!water.inWater&&walkBall.state.mode!=='charging'&&(!ballAway||shotHold.current&&performance.now()-shotHold.current.start>180)){if(ballAway)walkBall.reset(ballPlayer);walkBall.beginCharge(ballPlayer,ballPlayer.yaw);}
      if(walkBall.state.mode==='charging'&&!input.current.charging&&!input.current.kick)walkBall.reset(ballPlayer);
      if(input.current.kick&&ballAway&&(input.current.shotPower??0)===0){walkBall.reset(ballPlayer);}
      if(input.current.kick&&!rooftop.state.falling){
        const obstacles=world.obstacles.filter(o=>!ballAboveBuilding(o,ballPlayer.y+.5));
        const yaw=summitFun.aim(ballPlayer,ballPlayer.yaw)??coinHunt.aim(ballPlayer,ballPlayer.yaw,(x,z)=>!blocked(x,z,obstacles,.2)&&rooftop.surface(x,z)<=ballPlayer.y+.6)??pierTarget.aim(ballPlayer,ballPlayer.yaw)??assistedShotYaw(ballPlayer,ballPlayer.yaw,targets.filter(t=>!ballReactions.get(t.id)),(x,z)=>!blocked(x,z,obstacles,.2)&&rooftop.surface(x,z)<=ballPlayer.y+.6);const power=input.current.shotPower??0,finish=goalFinish(ballPlayer,power,VENUES);walkBall.shoot(ballPlayer,power>0?ballPlayer.yaw:yaw,power,finish);input.current.shotPower=0;
      }
      input.current.kick=input.current.juggle=false;
      const previousBall={x:walkBall.state.x,z:walkBall.state.z};

      const ballEnv:Parameters<typeof walkBall.update>[2]={
        frame:(from,to)=>{if(!sweepGoalFrame(from,to,.2,walkingFrameHit))return null;if(walkBall.state.mode==='shot'||walkBall.state.mode==='wall-juggle')propCue(propReactions.hit(walkingFrameHit.x,walkingFrameHit.y,walkingFrameHit.z,walkBall.state.vx,walkBall.state.vz,reduced));return walkingFrameHit;},
        bound:(from,to)=>nearSummit(from.x,from.z)?boreSweep(from,to):null,/* Tunnel ball (Nov 27 2026, lib/town/tunnelBall.ts): the bore's walls and arch bounce the ball */
        juggleHead:player.juggleHead,headTop:player.headTop,
        moving:Math.hypot(velocity.x,velocity.z)>.15||Math.hypot(input.current.x,input.current.z)>.1,
        ballStyle:customizationRef.current.ball,
        floor:ballFloor,
        // Out to sea (ballSea.ts): open water no longer stops the ball; only real solids over it (the buoy, any obstacle) do.
        pond:ballPond,pondSplash:(kind,x,z,strength,skip)=>{pondLife.splash(x,z,strength,reduced||heat.staticAmbience?2:waterFxOn()?0:1,reduced);pondSkipEvents.emit(kind,x,z,strength,skip);if(kind==='skip')document.dispatchEvent(new CustomEvent('fi2-job-cue',{detail:{cue:'splash-soft',gain:.45+.6*Math.min(1,strength)}}));/* a skipping ball's plip: the island sound's soft splash (rate-limited there) */},
        sea:ballGround,splash:(x,y,z)=>{ballEffects.splash(x,y,z);document.dispatchEvent(new CustomEvent('fi2-path-cue',{detail:'undock'}));const pierNote=pierTarget.splash(x,z,ballPlayer);if(pierNote){seaNoteShown=true;setSeaNote(pierNote);clearTimeout(pierNoteTimer);pierNoteTimer=setTimeout(()=>setSeaNote(''),6500);return;}if(!seaNoteShown){seaNoteShown=true;setSeaNote(OUT_OF_PLAY_NOTE);clearTimeout(pierNoteTimer);pierNoteTimer=setTimeout(()=>setSeaNote(''),5000);}},// one tracked timer for both notes (code review finding 10)
        blocked:(x,z,y)=>{if((walkBall.state.mode==='shot'||walkBall.state.mode==='wall-juggle')&&coinHunt.hit(x,y,z,walkBall.state.vx,walkBall.state.vz))return false;const react=()=>{if(walkBall.state.mode!=='shot'&&walkBall.state.mode!=='wall-juggle')return;const sp=Math.hypot(walkBall.state.vx,walkBall.state.vz);jobs.ballContact(x,y,z,walkBall.state.mode);treeDebris.hit(x,y,z,sp,reduced);forage.ballHit(x,y,z,walkBall.state.vx,walkBall.state.vz);coinHunt.treeHit(x,z,y);const before=propReactions.lastStart,propHit=propReactions.hit(x,y,z,walkBall.state.vx,walkBall.state.vz,reduced);propCue(propHit);{const ls=propReactions.lastStart;if(propHit&&ls&&ls!==before&&ls.kind==='fence')landingDust.trigger(x,Math.max(0,y-.35),z,.12,true,reduced);else if(propHit&&ls&&ls!==before&&ls.puff){const ox=location.x-x,oz=location.z-z,ol=Math.hypot(ox,oz)||1;landingDust.trigger(x+ox/ol*.45,Math.max(0,y-.35),z+oz/ol*.45,ls.kind==='planter'&&ls.h<1?.3:.45/* audit 3: a pot / small planter puffs smaller */,ls.kind!=='planter'&&ls.kind!=='bush',reduced);}/* kick-react3: heavy dress props, pots / beds / hedges and occupied seats puff at the foot, on the kicker's side (under a seat the high camera never saw it), as their own motion is too small to read at the game's camera *//* a little dust / wood-chip puff where a ball hits a fence (owner shot 218) */}if(propHit==='spring')world.plazaFlags.react(x,z,sp,reduced);/* a plaza flag flutters harder (lib/town/plazaFlags.ts) */
        // Rosa's fish stall: a little water/ice splash off the crates (pooled rings) and one line (the lesson once per device, then Rosa now and then).
        if(propHit==='stall'){if(!reduced)ballEffects.splash(x,Math.max(.6,y),z);const said=stallKickNote(elapsed,stallNote,stallLessonStorage);if(said)forageStore.set({note:said.text,notes:forageStore.get().notes+1,tip:said.tip});}
        world.umbrellaReaction.hit(x,y,z,sp,reduced);if(vendingKick.kick(vendingKick.hitAt(x,y,z),sp)){document.dispatchEvent(new CustomEvent('fi2-vending-cue',{detail:'thunk'}));if(!reduced)navigator.vibrate?.(14);}};if(nearSummit(x,z)&&inBore(x,y,z))return boreStep(x,z,y);if(CV?.here&&CV.land(x,z)!==undefined){const s=!!cove()?.solidAt(x,z,y,true);if(s)react();return s;}/* ?cave=1: the rock round the hall, not the palms over it *//* Tunnel ball (Nov 27 2026): in the bore only the walkway kerb is a wall (the lining is env.bound; the hill over it is not a solid here) */if(summitSolid(x,z,y)||lighthouseSolid(x,z,y)||cove()?.solidAt(x,z,y,true)){react();return true;}if(walkBall.state.mode==='shot'&&ballGround(x,z)!=='land'){const hitSolid=coinHunt.buoySolid(x,y,z)||ballObstacleGrid.query(x,z,.19).some(o=>insideObstacle(x,z,o,.19));if(hitSolid)react();return hitSolid;}const collision=!s2Ball.g&&blocked(x,z,ballObstacleGrid.query(x,z,.19).filter(o=>!ballAboveBuilding(o,y+.05)&&!isLighthouseTower(o)),.19)||ballRoofGrid.query(x,z,.19).some(o=>y>o.floor&&y<o.top+.2&&Math.abs(x-o.x)<o.w/2+.19&&Math.abs(z-o.z)<o.d/2+.19);if(collision)react();return collision;},
        hit:(x,y,z,vx,vz)=>{if(world.umbrellaReaction.hit(x,y,z,Math.hypot(vx,vz),reduced))return true;if(coinHunt.hit(x,y,z,vx,vz))return true;const target=targets.find(t=>!ballReactions.get(t.id)&&y>=t.y-.1&&y<=t.y+1.9&&Math.hypot(x-t.x,z-t.z)<.9);if(!target)return !!party&&party.ballVsFriends(x,y,z,vx,vz);/* a party friend: C.Hit (relay v1.6); the ball bounces off them */return recordExploreKnockover(ballReactions.hit(target,vx,vz,customizationRef.current.ball,targetMovement(target)));},
        impact:(x,y,z)=>{ballEffects.impact(x,y,z);sound.ball('bounce');},strike:()=>{sound.ball('kick');if(walkBall.state.mode==='shot')ballEffects.launch(walkBall.state.x,walkBall.state.y,walkBall.state.z,walkBall.state.charge);},receive:()=>sound.ball('receive')
      };S2G()?.ball?.(ballEnv,walkBall.state,rooftop.surface,s2Ball);/* stadium-ball (lag_stadium2): at the new bowl its floors, walls and ceilings stand in (stadium2/ballSurface.ts) */walkBall.update(dt,ballPlayer,ballEnv);
      if(party&&walkBall.state.mode==='shot'&&party.ballVsFields(walkBall.state))sound.ball('bounce');
      // Tunnel ball (Nov 27 2026): a passing train knocks a free ball on the track on ahead and off to the walkway (cartoon; a few float ops, near the Summit only)
      {const m=walkBall.state.mode,bs=walkBall.state;if((m==='shot'||m==='drop'||m==='sky')&&world.trainRun&&nearSummit(bs.x,bs.z)){const k=trainKnock(world.trainRun.states,bs.x,bs.y,bs.z,TRAIN_LENGTH);if(k){walkBall.knock(k.vx,k.vy,k.vz);ballEffects.impact(bs.x,bs.y,bs.z);sound.ball('bounce');}}}
      if(party){knockTargets=targets;party.eachFastFriendBall(friendBallKnock);knockTargets=NO_TARGETS;}/* friends' kicked balls knock MY townspeople over (each screen its own; lib/town/ballKnock.ts) */// a busy friend's force field bounces the ball (and shakes)
      if(nearSummit(walkBall.state.x,walkBall.state.z))boreResolve(walkBall.state);/* leftovers A2 (owner 214 / 215): never in the lining or the kerb face */
      Object.assign(orb,{x:walkBall.state.x,z:walkBall.state.z,vx:walkBall.state.vx,vz:walkBall.state.vz});
      summitFun.ball(walkBall.state,ballPlayer);// Summit Kick: kicks and hoops
      if(goalTimer===0&&walkBall.state.mode==='shot'&&(VENUES.some(v=>[-1,1].some(side=>{const plane=v.z+side*v.length/2;if((previousBall.z-plane)*side>=0||(orb.z-plane)*side<0||Math.abs(walkBall.state.y-venueFloor(v))>v.goalHeight)return false;const t=(plane-previousBall.z)/(orb.z-previousBall.z);return Math.abs(previousBall.x+(orb.x-previousBall.x)*t-v.x)<v.goalWidth/2-.1;}))||summitGoalCrossed(previousBall,orb,walkBall.state.y))){setGoals(n=>n+1);setScored(true);goalTimer=2.5;walkBall.recall();}
      if(goalTimer===0)setScored(false);
    }
    /** A paused island (menus) stops requesting frames once its frozen frame is drawn: an idle rAF chain would still force a
     * main-thread frame 60 times a second, restyling every running CSS animation over it (even composited ones). Any Town
     * render (menu open/close, appearance, time of day) and any resize wakes it. */
    // Nov 30 2026 (iPhone kick-outs; lib/playSession.ts, KICKOUT-MEMORY-NOV29.md): this tab is playing. The heartbeat keeps the
    // player's spot in the island-return slot, so a page iOS reloads (memory) comes straight back in at that spot, not at the title.
    const beat=()=>{if(disposed)return;markPlaying();saveArcadeDeparture.current();};
    // Crash-loop guard (lib/playSession.ts): STABLE_MS of play lets a reload come straight back in; CRASH_CLEAR_MS clears the device's
    // crash mark; a hidden tab or a deliberate leave is not a load crash. Gentle start (quality.ts PHONE_GENTLE_START, off by default):
    // after STEP_UP_AFTER_MS of visible, cool play with no crash mark the ladder lifts to the screen's ratio.
    // Crash flight recorder (lib/crashRecord.ts): one small record every 5 s while visible and on notable events; removed on a
    // deliberate leave or when hidden, so one left behind at the next load means the page died on screen. Fixed vocabularies only.
    const recT0=performance.now(),crumbs:[string,number][]=[];let recFrames=0,recAct='walk',recLastPlace='',recLastRide='',recLastAct='',recLastTier=-1,recTick=performance.now(),recFt=0,ctxLostCount=0,stepping=false;
    const crumb=(c:string)=>{crumbs.push([c,Math.round((performance.now()-recT0)/1000)]);if(crumbs.length>8)crumbs.shift();};
    const qState=():CrashRecord['q']=>{if(!quality.phone)return 'desktop';if(forcedRenderRatio())return 'fixed';const st=phoneRatioState();
     return st.startsWith('crash mark')?(crashLevel()>=2?'min':'low'):st.startsWith('resumed')?'resumed':st==='stepped up'?'stepped':st==='pinned 2.0'?'pinned':st==='full from start'?'full':st==='always 2.0'?'always2':'start';};
    const record=(ph:CrashRecord['ph']):CrashRecord=>{const c=renderer.domElement,sh=sun.shadow.mapSize.x,party=partyStore.get();
     return {v:1,s:Math.round((performance.now()-recT0)/1000),ph,pl:recLastPlace,ac:recLastAct,rd:rideRef.current,lk:comicOn()?'comic':'classic',r:renderer.getPixelRatio(),sh,t:effectiveTier(),q:qState(),ft:frameBucket(recFt),
      mp:party.status!=='idle'?1:0,np:peopleBucket(Math.max(0,party.members.length-1)),g:renderer.info.memory.geometries,tx:renderer.info.memory.textures,pr:renderer.info.programs?.length??0,
      mb:Math.round((c.width*c.height*(comicOn()?16:8)+sh*sh*4)/1e6),cl:ctxLostCount,b:crumbs.slice(),bd:BUILD_ID,sc:screenClass(window.matchMedia('(pointer: coarse)').matches,Math.min(screen.width,screen.height)),fm:devFam.family,os:devFam.os};};
    const recWrite=()=>{if(disposed||document.hidden)return;try{writeRecord(record(stepping?'stepup':'playing'));}catch{}};
    const recTimer=window.setInterval(()=>{if(disposed||document.hidden)return;const t=performance.now();recFt=recFrames>0?(t-recTick)/recFrames:999;recFrames=0;recTick=t;
     const pl=placeAt(location.x,location.z);if(pl!==recLastPlace){recLastPlace=pl;crumb('enter:'+pl);}if(recAct!==recLastAct){recLastAct=recAct;crumb('act:'+recAct);}
     if(rideRef.current!==recLastRide){recLastRide=rideRef.current;crumb('ride:'+recLastRide);}const tier=effectiveTier();if(tier!==recLastTier){if(recLastTier>=0)crumb('tier:'+tier);recLastTier=tier;}recWrite();},5000);
    const recVis=()=>{if(document.hidden){crumb('hidden');clearRecord();}else{crumb('shown');recWrite();}};document.addEventListener('visibilitychange',recVis);
    const recLeave=()=>clearRecord();window.addEventListener('pagehide',recLeave);
    recWrite();
    disposers.add(()=>{clearInterval(recTimer);document.removeEventListener('visibilitychange',recVis);window.removeEventListener('pagehide',recLeave);clearRecord();});
    // Safeguard counters (ks:q_*, once per session, phones in the comic look without `&res=`): the state the session settled in.
    const countsQ=quality.phone&&comicOn()&&!forcedRenderRatio();
    if(countsQ){const c=crashLevel();if(c>=2)countStabilityOnce('q_min',firstThisSession);else if(c)countStabilityOnce('q_low',firstThisSession);else if(stepUpPinned())countStabilityOnce('q_pin2',firstThisSession);}
    const stableTimer=window.setTimeout(()=>{if(disposed)return;markStable();if(countsQ&&phoneRatioState().startsWith('start cap'))countStabilityOnce('q_2x',firstThisSession);},STABLE_MS),clearTimer=window.setTimeout(()=>{if(!disposed)clearCrashMark();},CRASH_CLEAR_MS);
    const onHiddenLoad=()=>{if(document.hidden){clearSteppingUp();/* crashmark-fix: the load mark itself is taken down on hidden and put back when shown (lib/playSession.ts) */}};document.addEventListener('visibilitychange',onHiddenLoad);
    // Step-up (option B, quality.ts COMIC_PHONE_CAP): after STEP_UP_AFTER_MS of visible tier-0 play, at a still, settled moment (no
    // hitch while moving), write the stepping-up mark, THEN lift the cap (the 3.0 targets are allocated on the next frame); clear the
    // mark after STEPUP_SAFE_MS alive. A heat step-down first blocks the step-up for the session. `&res=` (motionResolution.fix) skips it.
    let visiblePlayMs=0,lastStepCheck=performance.now(),safeTimer=0;const stepClock={play:0,calm:0},flyRes=lagOn('flyres'),hoverOn=lagOn('hover'),hoverClock={ms:0,x:0,z:0};
    let stepTimer=0;const startStep=()=>{lastStepCheck=performance.now();stepTimer=window.setInterval(()=>{const t=performance.now(),dt=t-lastStepCheck;lastStepCheck=t;if(disposed||document.hidden||glGone)return;
     if(effectiveTier()>0){blockStepUp();clearInterval(stepTimer);return;}stepClockTick(stepClock,Math.min(dt,2000),stepBusyHover(hoverClock,recAct,Math.hypot(velocity.x,velocity.z),Math.hypot(location.x-hoverClock.x,location.z-hoverClock.z)*1000/Math.max(1,dt),Math.min(dt,2000),hoverOn)/* lag_hover: hovering >= 2 s (the arrival hover) is calm */,flyRes);hoverClock.x=location.x;hoverClock.z=location.z;visiblePlayMs=stepClock.play;/* lag_flyres (lagPixels.ts): the clock holds while flying / riding / fast */
     if(stepUpDue(stepClock,motionResolution.settled(t),flyRes,STEP_UP_AFTER_MS)/* today: STEP_UP_AFTER_MS at a settled moment, or 2x the wait if never still; lag_flyres: only after 2 s of standing / walking */&&stepUpAllowed()){clearInterval(stepTimer);if(noStepUpOn()){beacon('px:nostepup');return;}/* xs-nostepup (quality.ts): the XS class keeps 2.0 / 1.75; one line at the moment it would have stepped up */stepping=true;crumb('stepup');beacon('s:stepup-3x');recWrite();markSteppingUp();stepUpSharp();motionResolution.setTier(effectiveTier());safeTimer=window.setTimeout(()=>{if(disposed)return;beacon('e:stepup-3x');stepping=false;clearSteppingUp();countStabilityOnce('q_3x',firstThisSession);},STEPUP_SAFE_MS);}},1000);};/* mem_calm: the step-up clock starts when the queue admits it (after the quiet window and a freeing pass) */if(quality.phone&&comicOn()&&!forcedRenderRatio()&&stepUpAllowed()){if(calmQ().calm)disposers.add(calmQ().admit('stepup',0,startStep,9));else startStep();/* prebuilt-3: calm off = the live line's immediate step-up clock */}
    disposers.add(()=>{clearTimeout(stableTimer);clearTimeout(clearTimer);clearInterval(stepTimer);clearTimeout(safeTimer);document.removeEventListener('visibilitychange',onHiddenLoad);clearLoading();/* Town gone (a room, the title): this page is not loading the island any more */});
    const onPageHide=()=>{saveArcadeDeparture.current();markLeft();clearSteppingUp();/* the load mark: lib/playSession.ts takes it down on pagehide, back on a bfcache restore */},onPageShow=(e:PageTransitionEvent)=>{if(e.persisted)beat();};
    const beatTimer=window.setInterval(()=>{if(!document.hidden)beat();},HEARTBEAT_MS);
    /* Nov 30 2026: a hidden visibilitychange follows pagehide on a leave; only a shown page re-marks (lib/playSession.ts markVisible) */const onVis=()=>{if(disposed)return;saveArcadeDeparture.current();markVisible(document.hidden);};window.addEventListener('pagehide',onPageHide);window.addEventListener('pageshow',onPageShow);document.addEventListener('visibilitychange',onVis);
    disposers.add(()=>{clearInterval(beatTimer);window.removeEventListener('pagehide',onPageHide);window.removeEventListener('pageshow',onPageShow);document.removeEventListener('visibilitychange',onVis);});
    // A lost WebGL context (the GPU process restarted, or memory pressure): pause drawing; three rebuilds its state on a restore and
    // everything uploads again. If no restore comes within GL_RESTORE_WAIT_MS (or the CPU copies of the geometry were freed, so a
    // re-upload would draw nothing), a calm card offers "Back to the island" (a fresh page at the same spot) instead of a dead view.
    let glGone=false,glCardTimer=0;const GL_RESTORE_WAIT_MS=3000;
    const glCard=()=>{if(!glGone||disposed)return;countStability('ctxcard');try{sendCrash(record('playing'),'ctx');}catch{}noteLostPage();setGlLost(true);};
    // Freed geometry copies cannot be re-uploaded after a restore: straight to the resume path (same spot, fresh page), at most once in
    // two minutes per tab (a GPU that keeps dropping the context gets the card and the player's own tap instead of a reload loop).
    const autoResume=()=>{try{const k='fi2-geofree-ctx-resume',t=+(sessionStorage.getItem(k)??0);if(Date.now()-t<120_000)return false;sessionStorage.setItem(k,String(Date.now()));return true;}catch{return false;}};
    const onGlLost=(e:Event)=>{e.preventDefault();if(glGone)return;glGone=true;ctxLostCount++;crumb('ctxlost');countStability('ctxlost');clearTimeout(glCardTimer);if(freedAny()){glCard();if(autoResume())backToIslandRef.current?.();return;}glCardTimer=window.setTimeout(glCard,GL_RESTORE_WAIT_MS);};
    const onGlRestored=()=>{if(!glGone||freedAny())return;glGone=false;crumb('ctxback');clearTimeout(glCardTimer);countStability('ctxback');setGlLost(false);renderer.shadowMap.needsUpdate=true;last=performance.now();accumulator=0;if(loopSleeping)wakeLoop();};
    renderer.domElement.addEventListener('webglcontextlost',onGlLost);renderer.domElement.addEventListener('webglcontextrestored',onGlRestored);
    disposers.add(()=>{clearTimeout(glCardTimer);renderer.domElement.removeEventListener('webglcontextlost',onGlLost);renderer.domElement.removeEventListener('webglcontextrestored',onGlRestored);});
    backToIslandRef.current=()=>{saveArcadeDeparture.current();window.location.replace(resumeUrl());};
    // Free the CPU copies of uploaded static geometry (lib/graphics/geometryCopies.ts; handoff GEOFREE-NOV30.md): on by default for
    // phones and tablets under the comic look (`&geofree=0` off, `&geofree=1` anywhere). The fishing backdrop is copied from the chunks
    // first (a few ms a slice); then a few passes after the island is built, and one a minute for parts built later. Characters
    // (createPlayer rigs), the vending cabinets and anything marked keepCpu are kept; the player is skipped too.
    let calmFrame:((first:boolean)=>void)|null=null;let leanFree:(()=>number)|null=null;let shoreAfter=0;let linkGate:LinkGate|null=null,linkTried=false,linkLate:LinkGate|null=null,linkLateDone:(()=>void)|null=null;const flLinks=flOn('links');disposers.add(()=>{linkGate?.dispose();linkLate?.dispose();});// mem_calm geometry passes after frame 0 (below)
    if(geometryFreeEnabled(window.location.search,{comic:comicOn(),coarse:window.matchMedia('(pointer: coarse)').matches})){installUploadMarks();let passes=0,ready=false;
     // Until the backdrop is built, the chunks it copies from (and the umbrella canopies it copies whole) are held back; the rest goes now.
     const held=()=>{const out:T.Object3D[]=[player.root];if(ready)return out;for(const o of scene.children)if(isChunk(o))out.push(o);scene.traverse(o=>{if(o.userData.umbrellaAnimated)out.push(o);});return out;};
     let slicing:(()=>void)|null=null,firstFreeDone=false;disposers.add(()=>slicing?.());const geoBeacon=(f:number)=>beacon(`geofree:${geometryFreeStats.passes} ${(f/1048576).toFixed(1)}MB`);
     const pass=()=>{if(disposed||glGone||document.hidden)return;if(!lagOn('free')){geoBeacon(freeGeometryCopies(scene,held()));return;}const eager=ready&&!firstFreeDone;if(eager&&slicing){slicing();slicing=null;}if(!slicing){if(eager)firstFreeDone=true;slicing=runIdleSlices(freeGeometryCopiesJob(scene,held()),f=>{slicing=null;geoBeacon(f);},eager?6:4,500,12,eager);}};// lag_free: the first pass (the big copies) in a 6 ms slice after every frame, so it ends within ~1-2 s of the old one-task pass; later passes in <= 4 ms idle slices (lag_free x image mode: the calm f0 pass below already frees everything at once, so it counts as the first pass and the eager one is skipped)
     let prepBeacon=false;const prep=()=>{if(disposed)return;if(!prepBeacon){prepBeacon=true;beacon('backdrop:build');}if(focus.prepareBackdrop(8)){beacon('backdrop:ready');if(!ready){ready=true;pass();}}else window.setTimeout(prep,16);};
     // mem_calm (lib/calmQueue.ts): a pass over ALL uploaded, eligible geometry (same rules, no SETTLE_MS wait) right after frame 0, then after
     // each frame that uploaded something new (at most CALM_FREE_MAX, CALM_FREE_GAP_MS apart, for CALM_FREE_MS), and before each admitted
     // job when something was uploaded since the last pass. The backdrop (already built at mount under mem_freeup) is a queue job otherwise.
     if(calmQ().calm){let seen=-1,lastAt=0,extra=0,t0=0,freeAsked=false;
      const freeAll=(why:string)=>{if(disposed||glGone||document.hidden)return;if(!ready&&sharedBackdropReady(scene))ready=true;seen=geometryFreeStats.uploads;lastAt=performance.now();firstFreeDone=true;const f=freeGeometryCopies(scene,held(),Infinity);beacon(`free:all ${(f/1048576).toFixed(1)}MB ${why}`);};
      calmFrame=first=>{const now=performance.now();if(first){t0=now;freeAll('f0');return;}if(now-t0>CALM_FREE_MS){calmFrame=null;return;}if(conductor.on){/* calm-start: a walk over the whole scene each time: alone in a calm picture, and not once a second */if(!freeAsked&&geometryFreeStats.uploads!==seen&&now-lastAt>=CALM_FREE_GAP_MS*4&&extra<CALM_FREE_MAX){freeAsked=true;void conductor.turn('free',{rank:5}).then(ms=>{freeAsked=false;if(ms>=0&&!disposed){extra++;freeAll('up'+extra);}});}return;}
       if(geometryFreeStats.uploads!==seen&&now-lastAt>=CALM_FREE_GAP_MS&&extra<CALM_FREE_MAX){extra++;freeAll('up'+extra);}};
      calmBefore.current=name=>{if(geometryFreeStats.uploads!==seen||name==='stepup')freeAll(name);};
      if(sharedBackdropReady(scene))ready=true;else disposers.add(calmQ().admit('backdrop',8000,()=>new Promise<void>(res=>{const step=()=>{if(disposed){res();return;}if(focus.prepareBackdrop(8)){beacon('backdrop:ready');ready=true;freeAll('backdrop');res();}else window.setTimeout(step,16);};step();})));
     }else window.setTimeout(prep,8000);
     const geoTimer=window.setInterval(()=>{pass();if(++passes===4){clearInterval(geoTimer);const slow=window.setInterval(pass,60_000);disposers.add(()=>clearInterval(slow));}},15_000);disposers.add(()=>clearInterval(geoTimer));
     leanFree=()=>freeGeometryCopies(scene,held(),Infinity);/* ?lean=1 (settleLean below) */
     (window as unknown as {__fi2?:Record<string,unknown>}).__fi2&&Object.assign((window as unknown as {__fi2:Record<string,unknown>}).__fi2,{geoFree:geometryFreeStats,freeGeometry:()=>{focus.prepareBackdrop(Infinity);ready=true;return freeGeometryCopies(scene,[player.root],Infinity);}});}
    function wakeLoop(){if(!loopSleeping||disposed||isVideoPlaying())return;loopSleeping=false;cancelAnimationFrame(frame);last=performance.now();accumulator=0;frame=requestAnimationFrame(animate);}
    wakeLoopRef.current=wakeLoop;
    // Idle ride / flight (lib/town/idleRide.ts, Oct 1 2026): no input and no travel for 4 s on a ride or the jetpack → 20 fps.
    let diveRestAt=-1;const idleRide=createIdleRide(),idleInput=new AbortController(),stir=()=>idleRide.stir(performance.now());
    disposers.add(()=>idleInput.abort());
    renderer.domElement.addEventListener('pointerdown',emoteCam.tap,{signal:idleInput.signal});// tapping the screen ends the emote zoom at once
    for(const type of ['pointerdown','pointermove','keydown','wheel'])window.addEventListener(type,stir,{capture:true,passive:true,signal:idleInput.signal});
    // Fishing delight pass (Nov 7 2026, docs/fishing.md "Delight pass"): a big, rare, golden or legend catch gets a cheer from the nearest free
    // islander within 14 m (hop and clap, reduced motion keeps it still; their normal emote cooldown applies). One-shot, on the catch only.
    window.addEventListener(FISHING_CHEER_EVENT,()=>{const me=player.root.position,now=performance.now()/1000;let best:(typeof islandNpcs.entries)[number]|null=null,bd=14;
     for(const q of islandNpcs.entries){if(q.fx.kind>=0||q.stunned||!q.rig.root.visible||(npcCool.get(q.id)??0)>now)continue;const d=Math.hypot(q.position.x-me.x,q.position.z-me.z);if(d<bd){bd=d;best=q;}}
     if(!best)return;const rm=window.matchMedia('(prefers-reduced-motion: reduce)').matches,n=islandNpcs.react(best.id,EMOTE.Cheer,rm);if(n){npcCool.set(best.id,now+emoteSeconds(EMOTE.Cheer)+NPC_COOLDOWN_SECONDS);emoteBubbles.showText('Wow, what a catch!',2.2,n.position.x,n.position.y+2.6,n.position.z);}},{signal:idleInput.signal});
    const dailyPlay=createDailyPlay({now:Date.now,claim:grantDailyPlayCoins,earned:amount=>window.dispatchEvent(new CustomEvent('fi2-daily-play-earned',{detail:{amount}}))});
    let dailyX=location.x,dailyZ=location.z;
    const exploreZones=createExploreZones(exploreActivityNow(),kind=>recordExploreActivity(kind));// Coral Cay / East Jetty (G-13) / stadium (Nov 13 2026) checklist items
    // Frame-loop steps moved to lib/town/frame (Nov 10 2026 split): each takes one long-lived context built here, once.
    const jetTwistFrame:JetTwistFrame={reduced,jetActions,customizationRef,player,vehicle};
    const knockoutLabelsFrame:KnockoutLabelsFrame={uiElement,liveKnockout};
    const focusFrame:FocusFrame={focusAllowed,focusNearLive,focusParam,FOCUS_LIVE_M,fishing,easel,learningFormat,lessonRef,fieldMenu,focus,islandNpcs,heat,focusLive,games,streetTraffic,volleyballGame,coachPractice};
    /** ?lean=1 (lib/graphics/settle.ts): at the settle point (after the uploads, before frame 0) drop what the page can: the prebuilt
     *  module's slots / chunk meta / baked gameplay JSON (prebuiltDone, idempotent), three's file cache, the render lists, the CPU copies
     *  of every chunk already on the GPU (freeChunksAfterUpload, once the backdrop has copied them) and of every other uploaded, eligible
     *  geometry (the calm f0 pass, run now instead of after frame 0). */
    const settleLean=()=>{let b=0;try{prebuiltDone();}catch{}try{T.Cache.clear();}catch{}try{renderer.renderLists.dispose();}catch{}
     try{b+=freeChunksAfterUpload(scene);}catch{}try{b+=leanFree?.()??0;}catch{}beacon(`lean:${(b/1048576).toFixed(1)}MB`);};
    // load2 a (lib/graphics/load2.ts): the tier-A hold starts at Town's FIRST gate frame (ground / upload / canvas gates) and ticks in each,
    // so its LW_CAP_MS overlaps the uploads instead of being a pure wait after them (XS: lw:set came 1.1-2 s after town:built, then 2.0 s cap)
    // load2 c: once the gates are done, the full frame is drawn once behind the card in no-block SOFT mode (a program still compiling is
    // skipped, never waited for) into the real comic targets at the real size: the driver's first-use cost of every ready program + texture
    // is paid here, inside the hold's wait, not as frame 0 (XS: frame0:comic-scene -> frame0:ink 1.7-2.3 s)
    const l2a=load2On('a'),l2c=load2On('c'),l2Slices=L2_PRIME_SLICES;let l2Primed=0,l2Skips=0;
    // load2 c: one full frame (comic scene + ink) into the real targets, complete programs first-used, compiling ones skipped (noBlockPrimeSoft);
    // a second one after the hold if the first skipped draws (their programs completed during the hold); frame0:* beacons stay frame 0's
    // sliced: the scene's top-level children in L2_PRIME_SLICES groups (lights and anything holding one always drawn: same light set = same
    // program keys as frame 0), one group per frame behind the card; slice 0 = the whole frame again after the hold for what was skipped
    let l2Groups:T.Object3D[][]|null=null;
    function l2PrimeRun(slice:number){l2Primed++;const nb=noBlockFor(renderer),s0=nb?.stats.softSkips??0,t0=performance.now();drawnAt||=t0;const p0=renderer.info.programs?.length??0;
     const hide:T.Object3D[]=[];
     try{if(conductor.on)for(const o of scene.children)if(o.visible&&L2_NOT_YET.test(o.name)){o.visible=false;hide.push(o);}if(slice>0){if(!l2Groups){const kids=scene.children.filter(o=>o.visible),w=kids.map(o=>{let n=0,lit=false;o.traverse(x=>{if((x as T.Light).isLight)lit=true;else if((x as T.Mesh).isMesh||(x as T.Points).isPoints||(x as T.Line).isLine||(x as T.Sprite).isSprite)n++;});return lit?-1:n;});
       const tot=w.reduce((a,n)=>a+Math.max(0,n),0),per=Math.max(1,tot/l2Slices);l2Groups=Array.from({length:l2Slices},()=>[]);let acc=0;kids.forEach((o,k)=>{if(w[k]<0)return;l2Groups![Math.min(l2Slices-1,Math.floor(acc/per))].push(o);acc+=w[k];});}
      for(let g=0;g<l2Groups.length;g++)if(g!==slice-1)for(const o of l2Groups[g])if(o.visible){o.visible=false;hide.push(o);}}
      comicPrimeQuiet(true);noBlockPrimeSoft(renderer,()=>renderer.render(scene,camera));}catch{/* frame 0 draws it as before */}finally{comicPrimeQuiet(false);for(const o of hide)o.visible=true;}
     const sk=(nb?.stats.softSkips??0)-s0;if(slice>0)l2Skips+=sk;else l2Skips=sk;beacon(`l2:prime${slice||'f'} ${Math.round(performance.now()-t0)} skip${sk} +${(renderer.info.programs?.length??0)-p0}p`);}
    // lag_fv2 (lib/graphics/firstVisit2.ts; off: never called): sh = the sun's shadow pass (scrolling cache + map, every caster visible) in
    // a card frame of its own, the main pass culled by a near-zero camera (offset 1 mm: not a stable frame for the static cache); pre = noblock2's preissue set (dive previews, the ocean hole)
    // compiled here, behind the card, instead of after frame 0 (then nb:preissue finds them made)
    let fv2ShDone=false;
    function fv2ShadowFrame(){const t0=performance.now();
     try{const c=(camera as T.PerspectiveCamera).clone();c.near=.1;c.far=.2;c.updateProjectionMatrix();c.position.y+=.001;c.updateMatrixWorld();/* a key of its own for the static shadow cache (staticShadowCache.ts builds on the 3rd frame with the SAME camera: prime1-3 + primef stay as today, primef / frame 0 builds it with every group visible) */renderer.shadowMap.needsUpdate=true;comicPrimeQuiet(true);noBlockPrimeSoft(renderer,()=>renderer.render(scene,c));}
     catch{/* prime 1 draws it as before */}finally{comicPrimeQuiet(false);}beacon(`fv2:sh ${Math.round(performance.now()-t0)}`);}
    // lag_fv3 (lib/graphics/firstVisit3.ts; off: never called): dep = every plain shadow caster gets one of three shared depth materials
    // (a fixed small set of depth programs, made on the title by `early`), before the first shadowed render, then re-swept a few times
    let fv3DepDone=false,fv3RoomRun:{done:boolean}|null=null;
    function fv3DepStart(){try{beacon(depBeacon(fv3ClassifyCasters(scene)));}catch{/* three's own path */}
     let i=0;const sweep=()=>{if(disposed)return;try{fv3ClassifyCasters(scene);}catch{}const d=i+1<FV3_SWEEP_MS.length?FV3_SWEEP_MS[i+1]-FV3_SWEEP_MS[i]:30000;i++;setTimeout(sweep,d);};setTimeout(sweep,FV3_SWEEP_MS[0]);}
    // room = the Arcade room's own preparation (fv3-pre2 option A): FV3_ROOM_AFTER_MS after frame 0, on calm frames, roomslice slices (never behind the card)
    function fv3RoomStart(){if(!fv3On('room')||fv3RoomRun)return;fv3RoomRun={done:false};const run=fv3RoomRun;window.setTimeout(()=>{if(disposed)return;void import('@/lib/rooms/fv3RoomWarm').then(m=>m.fv3RoomWarm(renderer,()=>disposed,beacon)).catch(()=>{}).finally(()=>{run.done=true;});},FV3_ROOM_AFTER_MS);}
    function fv2PreStart(){if(!fv2On('pre'))return;let n=0;
     try{if(lagOn('ocean')||lagOn('swimhole'))oceanFrameFor(scene).prepare();n=noBlockPreissue(renderer,scene,camera);}catch{/* nb:preissue after frame 0 as before */}
     beacon(`fv2:pre ${n}`);}
    function lwPrimeOnce(){if(!lwH||lwPrimed||disposed)return;lwPrimed=true;try{if(flOn('prelink')||warmMissOn())fields.primeLighting(timeRef.current);/* lag_warmmiss: on the device-build path too (the spot pool hid by day before the hold's walk) */}catch{}if(conductor.on)holdSceneLights(renderer,scene);/* calm-start: no walk over the island for every compile */try{addWarmMiss(lwH);}catch{}try{const cw=lwComicScenes(renderer);if(cw)lwH.addScreen(cw.scenes,cw.camera,!!cw.post);}catch{}try{if(comicOn())lwH.add(highlightWarmObjects(),false);}catch{}}
    const l2Tick=()=>{if(!l2a||!lwH||disposed)return;try{lwPrimeOnce();lwH.hold(scene,camera);}catch{/* the normal hold below */}};
    function animate(now:number){
      if(firstFrame&&groundGate&&!disposed){frame=requestAnimationFrame(animate);last=now;accumulator=0;if(document.hidden||glGone)return;l2Tick();if(groundGate.pending()){groundGate.step();return;}/* mem_slices: the ground's budgeted slices, then the bake, then Town's own gate */bootMark('ground:done');groundGate.dispose();groundGate=null;bakeOrLate();makeTownGate();return;}
      if(firstFrame&&uploadGate?.pending()&&!disposed){frame=requestAnimationFrame(animate);if(!document.hidden&&!glGone){uploadGate.step();l2Tick();}last=now;accumulator=0;return;}
      if(firstFrame&&!disposed&&canvasGate===undefined)try{canvasGate=createCanvasUploadGate(renderer,scene);if(canvasGate)bootMark('town:canvas-upload-start');}catch{canvasGate=null;}
      if(firstFrame&&canvasGate?.pending()&&!disposed){frame=requestAnimationFrame(animate);if(!document.hidden&&!glGone){canvasGate.step();l2Tick();}last=now;accumulator=0;return;}/* mem_canvas: the rest of the visible scene's canvas textures, in slices behind the loading fill, so each is released before frame 0 */
      if(firstFrame&&canvasGate){bootMark('town:canvas-upload-done');canvasGate=null;}/* mem_upload: one upload slice per frame behind the loading fill before the first frame (lib/graphics/uploadBudget.ts) */
      if(firstFrame&&uploadGate){bootMark('town:upload-done');uploadDone(uploadGate.stats);uploadGate.dispose();uploadGate=null;}
      if(firstFrame&&lwH&&!lwPrimed&&!disposed)lwPrimeOnce();/* lag_loadwarm: frame 0's light set, the ink pass, the highlight twins (tier B) */
      if(firstFrame&&!fv3DepDone&&!disposed){fv3DepDone=true;if(fv3On('dep'))fv3DepStart();}/* lag_fv3 dep: before the first shadowed render */
      if(firstFrame&&l2c&&l2Primed===0&&poOn('ord'))poQuietFrame();/* prime-order ord: prime 1's frame issues no new link (off: skipped) */
      if(firstFrame&&l2c&&l2Primed<l2Slices&&lwH&&!disposed&&!document.hidden&&!glGone&&(l2Primed>0||lwH.hold(scene,camera))){frame=requestAnimationFrame(animate);if(l2Primed===0&&!fv2ShDone&&(fv2On('sh')||fv2On('pre'))){fv2ShDone=true;fv2PreStart();if(fv2On('sh'))fv2ShadowFrame();try{lwH.hold(scene,camera);}catch{}last=now;accumulator=0;return;}/* lag_fv2: the shadow pass' own card frame + play's programs compiling, before prime 1 */l2PrimeRun(l2Primed+1);try{lwH.hold(scene,camera);}catch{}last=now;accumulator=0;return;}/* only while the hold is still WAITING (headless d10: a clean hold + the prime = +0.3 s; d3 with the cap: -1 s) *//* load2 c: frame 0 primed behind the card, inside the hold's wait (one frame, its own task) */
      if(firstFrame&&lwH&&!disposed&&lwH.hold(scene,camera)){frame=requestAnimationFrame(animate);conductor.card();try{const [a,b]=lwH.progress();noteProgsHold(b>0?a/b:1);}catch{}last=now;accumulator=0;return;}/* lag_loadwarm: the card waits for tier A (what the first frames draw), <= 2 s, 0 with a warm cache */if(firstFrame&&l2c&&l2Primed===l2Slices&&l2Skips>0&&!disposed&&!document.hidden&&!glGone){frame=requestAnimationFrame(animate);l2PrimeRun(0);last=now;accumulator=0;return;}/* load2 c: the draws the first prime skipped, after the hold *//* lag_fv3 room: the Arcade room prepared behind the card (off: false at once) */
      if(firstFrame&&!linkTried){linkTried=true;if(flOn('prelink')||warmMissOn())try{fields.primeLighting(timeRef.current);}catch{}/* fl_prelink: the frame-0 light set (no spot pool by day) */if(memPhoneOn('links')){try{linkGate=createLinkGate(renderer,scene,camera,sceneSpawn,{beacon,gap:fn=>whenIdle(fn,GAP_MS),split:flLinks,names:segOn,...(flOn('pace')?{pace:flFast()?PACE_LINKS_DESKTOP:PACE_LINKS_PHONE}:{})/* fl_pace: no idle gap per link before frame 0 (lib/graphics/paceBudget.ts) */,away:conductor.on?L2_NOT_YET:undefined});beacon(`links:start ${linkGate.stats.items}${flLinks?' v'+linkGate.stats.view:''}`);}catch{linkGate=null;}}}
      if(firstFrame&&(flLinks?linkGate?.pendingView():linkGate?.pending())&&!disposed){frame=requestAnimationFrame(animate);if(!document.hidden&&!glGone)linkGate?.step();last=now;accumulator=0;return;}/* mem_links: the first frames' programs linked one at a time behind the fill (lib/graphics/linkGate.ts) */
      if(firstFrame&&linkGate){beacon(`links:end ${linkGate.stats.links} ${linkGate.stats.ms}ms`);if(flLinks&&linkGate.pending()){linkLate=linkGate;linkLateDone=flDefer();}else linkGate.dispose();linkGate=null;}/* fl_links: the rest after frame 0 */
      if(firstFrame&&!disposed&&frameSettle(()=>{if(disposed)return;cancelAnimationFrame(frame);last=performance.now();accumulator=0;frame=requestAnimationFrame(animate);},settleFlags().lean?settleLean:undefined)){last=now;accumulator=0;return;}/* ?settle=<s> / gcnudge / lean (lib/graphics/settle.ts): the loop stops behind the fill */
      if(nbHold&&!disposed){/* noblock2: behind the card: the programs play needs at once but frame 0 does not draw (dive previews, the ocean's hole) are issued now; the card drops after the first frame that drew everything with its own program */conductor.card(0,SEA_SURF.busy?.()?CARD_SEA_MS:undefined);/* calm-start: a short wait left the sea half made: stripes at the horizon, the swell and the shore waves 0.3 to 2 s after the card */
       const pre=()=>{if(nbIssued)return;nbIssued=true;try{if(lagOn('ocean')||lagOn('swimhole'))oceanFrameFor(scene).prepare();beacon(`nb:preissue ${noBlockPreissue(renderer,scene,camera,scene,conductor.on?conductor:null)}`);}catch{}};if(!conductor.on)pre();
       if(essOn&&!essW){try{essW=createEssWait(renderer,scene,camera,{beacon,extra:lwComicScenes(renderer),mode:essReadyMode()===2?2:1,capMs:essReadyMode()===2?essCapMs():undefined,skip:conductor.on?wtLater:null});/* round 2: essready=2 = the named list, cap &ess_cap (800 ms) */loadWarmPause(renderer,true);}catch{essW=null;essOn=false;}}/* coldfreeze: made once; the load warm's issuing pauses while the card waits */
       const essHold=!!essW&&essW.step();
       if(!essHold&&(noBlockClean(renderer)||performance.now()-nbHold>NB_HOLD_MS)){if(!conductor.on||(pre()/* behind what the first picture needs, not in front of it */,(settle??=createSettle(settleMax(window.location.search,performance.now()-drawnAt),undefined,webglFence(renderer.getContext()),webglFence(renderer.getContext()),seaLate))(lwH?.quick()?conductor.drawing:!!noBlockFor(renderer)?.wanted(true),!!SEA_SURF.busy?.(),noBlockClean(renderer)))/* calm-start: the first slow pictures stay behind the card (lib/graphics/cardSettle.ts); a slow driver's street fills up after it, as before: only what is ready is waited for */){beacon(`nb:hold ${Math.round(performance.now()-nbHold)} ${noBlockClean(renderer)?'clean':'cap'}`);nbHold=0;if(essOn)loadWarmPause(renderer,false);noBlockPrime(renderer,false);setSceneReady(true);}}}
      if(compileHold&&!disposed){if(!playCompile){playCompile=createPlayCompile(renderer,scene,camera,beacon,isPoolMaterialObject);disposers.add(()=>playCompile?.dispose());}if(!playCompile.pending()){compileHold=false;setSceneReady(true);if(!isProductionHost(window.location.hostname)){const stop=watchNewPrograms(renderer,n=>console.info('[lag_compile] programs first made in play:',n.join(', ')));disposers.add(stop);}}}/* lag_compile: after frame 0 (the frame's own lights), behind the card */
      loopSleeping=false;if(firstFrame){drawnAt||=performance.now();bootMark('town:frame0-start');if(poOn('log'))poFrame0Start(renderer);noBlockPrime(renderer,true);/* noblock2: frame 0 and the frames behind the card never block on a link */loadDiag()?.armObjects(DIAG_OBJECT_CAP);}
      else{if(shoreLate&&!disposed&&!document.hidden&&!glGone&&now>=shoreAfter&&!(conductor.on&&conductor.quiet&&world.islandShore.stats.baked)){bakeShore();shoreLate();shoreLate=null;}}/* fastload-1 fl_shore: the bake in the frame after frame 0 */
      if(disposed||isVideoPlaying()){last=now;accumulator=0;return;}frame=requestAnimationFrame(animate);
      if(document.hidden||glGone){last=now;pacer?.reset();f60?.meter.reset();return;}pacer?.observe(now);f60?.meter.observe(now,f60.gov.on);
      const paused=(mapRef.current||settingsRef.current)&&!(onboardingRef.current&&onboardingNpcStep.current),quiz=fieldSession.current,quizWaiting=!paused&&Boolean(quiz?.quiz&&(quiz.answer===null||!teachingPoseAdvances(quiz,quizOutcomeStep(quiz))));
      // A frozen draw-the-pass aim sleeps like a waiting quiz; each stroke change (aimRevision) wakes one short burst.
      const aimWaiting=!paused&&!quizWaiting&&lessonRef.current==='aim'&&strokePointer<0;
      const easelStill=!paused&&!quizWaiting&&!aimWaiting&&easel.still(reduced||heat.staticAmbience);// seated at the easel with nothing moving: sleep until a command wakes it
      const quizKey=quizWaiting?`${quiz!.lesson.id}:${quiz!.question}:${learningAngle.current}:${quizInput}:${quiz!.answer}:${quiz!.outcomeProgress??0}`:aimWaiting?`aim:${aimRevision}`:easelStill?`easel:${easel.revision}`:'';
      if(!paused&&!quizWaiting&&!aimWaiting&&!easelStill){idleSince=0;idleTimeOfDay=timeRef.current;}else{
        if(!idleSince||idleRevision!==resizeRevision||idleAppearance!==customizationRef.current||idleTimeOfDay!==timeRef.current||idleQuiz!==quizKey||quizWaiting&&cameraMoving){idleGrace=idleTimeOfDay!==timeRef.current?3000:quizWaiting||aimWaiting?1200:0;idleSince=now;idleRevision=resizeRevision;idleAppearance=customizationRef.current;idleTimeOfDay=timeRef.current;idleQuiz=quizKey;}
        if(now-idleSince>idleGrace){last=now;accumulator=0;renderStats.skipped++;renderStats.sleeps++;cancelAnimationFrame(frame);loopSleeping=true;return;}
      }
      if(easel.frameMs){const slot=capSlot(now,easelSlot,Math.max(easel.frameMs,heat.frameMs));if(slot<0)return;easelSlot=slot;}else easelSlot=0;// seated at the easel: the 20 fps idle cap
      // Treading water or floating counts like an idle ride (docs/swimming-research.md §2.3): 20 fps after 4 s without input.
      // Explore (water P2; Explore v2 Oct 21 2026, user: "freeze everything else with the island while this is running"): under the water the
      // island is FROZEN. This branch runs before any island work, so nothing below it runs while diving: no island rest heuristics (the
      // players, every car's distance, the townsfolk), no island step (NPCs, traffic, sea life, sharks, rides, bugs, ball, jobs, the water
      // and its clock), no HUD tick, no shadow refresh, no island render. Only: the room's own rest cap (dive.resting: hovering with nothing
      // the player moved still moving → 20 fps after 3 s, 15 fps after 30 s), the heat governor fed with the room's frames (so heat tiers
      // and Battery saver keep adapting underwater), the motion resolution, the dive step and ONE room render (tests/explore-v2.cjs).
      if(dive.diving){if(f60&&F6!.FPS60_HEAVY.dive)f60.gov.drop(now,'dive',false);/* lag_fps60: the dive room stays at 30 */const rest0=idleRide.interval(now,dive.resting,IDLE_FOOT_AFTER_MS,true);if(rest0>0){if(diveRestAt<0)diveRestAt=now;}else diveRestAt=-1;const restFrame=diveRestFrame(rest0,rest0>0?now-diveRestAt:0);/* Explore life: 12 fps after a minute's rest */heat.setRest(restFrame>0,restFrame);renderStats.idleRide=restFrame;
        if(restFrame||coarse||heat.cap30){const slot=capSlot(now,lastRendered,Math.max(restFrame,heat.frameMs));if(slot<0)return;lastRendered=slot;}else lastRendered=now;
        idleRide.sample(now,player.root.position,player.root.position);
        const ms=now-last;last=now;const dt=Math.max(0,Math.min(ms/1000,FRAME_DT_MAX)),active=!mapRef.current&&!settingsRef.current&&!vending.zooming&&!gashaPrompt.zooming;
        {comicMotionUpdate(now,!dive.resting,!active);const res=motionResolution.update(now,!dive.resting,!active,restFrame>0,Math.min(divePixelCap(quality.phone,!dive.resting),tabWaterNow(!!tabCfg)/* lag_tabpx: the tablet water budget in the reef room */));/* Explore life: the soft fogged room draws at 1.25 moving / 1.5 still on phones */if(res){renderer.setPixelRatio(res);renderer.setViewport(0,0,viewportW,viewportH);}}
        const sx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+input.current.x,sy=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0)+input.current.z;
        dive.frame(active?dt:0,{sx,sy,lift:(keys.has('q')?1:0)-(keys.has('z')?1:0)},viewportW,viewportH);{const ss=SWIM_SOUND_IN,st=dive.session.state;ss.in=dive.diving;ss.under=st.phase==='rising'?Math.max(0,1-st.rise/.45):1;ss.kind=st.effort>.12?'crawl':'tread';ss.phase=dive.strokePhase;/* Oct 25 2026: was 0, so the reef's strokes were silent */ss.speed=st.effort;ss.fast=false;ss.lite=!waterFxOn();ss.reduced=reduced;sound.swim(active?dt:0,ss);}/* the reef sounds under water: the duck-dive's low-pass bed */
        heat.afterRender(now,ms,performance.now()-now,renderer.info.render.calls,'dive');renderStats.rendered++;
        if(stickPaint.current){paintJoystick(joystick.current,stickPaint.current.x,stickPaint.current.y,stickTravelPx.current);stickPaint.current=null;}return;}
      const waterIdle=water.resting();
      // Heat audit Oct 17 2026: standing still on foot for 3 s (no input, nothing moving near or on screen) rests at 20 fps like an idle ride.
      // Heat offsets Oct 19 2026: "quiet" = nothing moving near or on screen (townsfolk within 35 m, field players, a carried truck, and since Dec 27 2026 only cars that DRIVE in the picture within 45 m: lib/town/restCars.ts).
      // On a phone the 20 fps foot rest also accepts walking townsfolk (as an idle ride always has); field players and cars driving in the picture still block it.
      const restNear=!paused&&games.stats.visiblePlayers===0&&streetTraffic.rider.index<0&&!carKeepsAwake(streetTraffic.cars,location.x,location.z,camera)/* one that drives, in the picture or about to be (restCars.ts) */,quietNear=restNear&&islandNpcs.stats.moving===0;
      const footRest=rideRef.current==='walk'&&!waterIdle&&!(trainSmooth&&trainRide.active)/* lag_trainsmooth (TRAIN-SMOOTH-DEC4.md): seated / standing on a train is a ride, not a foot rest: no 20 fps rest while it dwells at a station */&&!(fishActive&&fishing.live)/* lag_fishactive (GAME-SMALLS-DEC4.md): the rod out is play, not a foot rest */&&!paused&&!pendingRide.current&&!rooftop.state.air&&!rooftop.state.falling&&walkBall.state.mode==='attached'&&jetActions.state.phase==='idle'&&!zipline.active&&!jobMoves.busy&&!jobMoves.kicking&&summitFun.kickPhase!=='playing'&&!practice.busy&&!fishing.focused&&!heat.focused&&(coarse?restNear:quietNear);
      // A quiet rest also refreshes shadows at half rate, and after 30 s without input drops to 15 fps (idleRide IDLE_DEEP_*).
      const idleFrame=idleRide.interval(now,rideRef.current!=='walk'||waterIdle||footRest,footRest?IDLE_FOOT_AFTER_MS:undefined,quietNear);heat.setRest(idleFrame>0&&quietNear,idleFrame);
      renderStats.idleRide=idleFrame;if(waterIdle&&idleFrame&&!waterIdleWas&&!dive.diving)countWaterIdleCap();waterIdleWas=waterIdle&&idleFrame>0;
      if(waterTintUntil&&now>=waterTintUntil){waterTintUntil=0;const tint=uiElement<HTMLElement>('[data-water-under]');if(tint){tint.hidden=true;tint.classList.remove('is-on','is-reef');tint.style.backgroundColor='';}}
      if(idleFrame||coarse||heat.cap30){const slot=capSlot(now,lastRendered,f60&&f60.gov.on&&!idleFrame?F6!.FPS60_MS/* lag_fps60: the 16.7 ms slot */:Math.max(idleFrame,heat.frameMs));if(slot<0)return;lastRendered=slot;}else lastRendered=now;
      idleRide.sample(now,player.root.position,camera.position);
      const ms=now-last;last=now;trainNowSec=trainFrameClock(now);
      const dt=Math.max(0,Math.min(ms/1000,FRAME_DT_MAX)),active=!mapRef.current&&!settingsRef.current&&!vending.zooming&&!gashaPrompt.zooming;
      if(rideScript.s)rideScriptStep(active?dt:0);
      {const tr=ms>0?Math.hypot(location.x-pxAt.x,location.z-pxAt.z)*1000/ms:0;pxAt.x=location.x;pxAt.z=location.z;pxMoving(active&&(recAct==='ride'||tr>1));}if(pxChanges()!==pxLiftSeen){pxLiftSeen=pxChanges();motionResolution.setTier(effectiveTier());}/* lag_pxmove: moving frames feed the strong-phone rule; the cap lifted (Android proven fast) or withdrawn (a class iPhone measured slow) re-applies the ladder once (lagPixels.ts) */
      // The Bug squad's catch stage (Oct 21 2026; jobScene.ts stageFrame): a swing that connects plays on a sealed stage; the island is
      // neither stepped nor drawn while it does (one stage render instead). Menus hold it (dt 0).
      if(jobs.staging){if(active)elapsed+=dt;jobs.stageFrame(active?dt:0,elapsed);renderStats.rendered++;return;}
      // Focus mode: on once the fishing camera has arrived, off the moment fishing stops (the camera eases out over a live island).
      stepFocusMode(focusFrame);// lib/town/frame/focusFrame.ts
      // Match focus: decided before any held system runs; `heldDt` is 0 while joined and clamped for the first frames after leaving.
      {const mf=matchFocus.step(liveJoin.joined,liveJoin.format,active?dt:0);if(mf==='enter'){MATCH_HOLD.x=location.x;MATCH_HOLD.z=location.z;islandNpcs.setFocus(MATCH_HOLD);}else if(mf==='exit'&&!focus.active)islandNpcs.setFocus(null);}
      const backgroundFrozen=focus.active||matchFocus.active,live=matchFocus.active?MATCH_FOCUS_LIVE:focusLive,heldDt=matchFocus.dt;
      coinHunt.update(heldDt,{x:location.x,y:rideRef.current==='jetpack'?flight.height:rooftop.state.height+rampMotion.state.lift,z:location.z},active&&!fieldMenu.current&&!lessonRef.current&&!matchFocus.active/* coins never count in a match (match focus) */,reduced,rampMotion.state.phase==='air'?rampMotion.state.ramp?.id??null:null,jetActions.state.phase==='parachute',rideRef.current==='jetpack');
      jobs.setPlayer(player.root.rotation.y,rideRef.current,water.inWater);
      jobs.setBadgesHidden(liveJoin.joined||trainRideStore.get().riding);jobs.update(dt,{x:location.x,y:rideRef.current==='jetpack'?flight.height:rooftop.state.height+rampMotion.state.lift,z:location.z},rideRef.current==='walk'?walkBall.state:null,active&&!fieldMenu.current&&!lessonRef.current,!fieldMenu.current&&!lessonRef.current,reduced);
      world.umbrellaReaction.update(active&&!fieldMenu.current?dt:0,reduced);
      treeDebris.update(active&&!fieldMenu.current?dt:0,!fieldMenu.current&&!lessonRef.current,reduced);
      // Stadium Plaza flags: walking into a pole sways it like a ball hit (a soft one) and the cloth flutters; the wave's clock.
      if(active&&rideRef.current==='walk'){const fb=world.plazaFlags.bump(location.x,location.z);if(fb>=0){const fp=world.plazaFlags.poles[fb],sp=Math.hypot(velocity.x,velocity.z),yaw=player.root.rotation.y,ux=sp>.3?velocity.x/sp:Math.sin(yaw),uz=sp>.3?velocity.z/sp:Math.cos(yaw),push=Math.max(2.2,sp);propCue(propReactions.hit(fp.x,1,fp.z,ux*push,uz*push,reduced));world.plazaFlags.react(fp.x,fp.z,push,reduced);}}
      {const b=active&&rideRef.current!=='jetpack'?cove()?.brushed(location.x,location.z,velocity):null;if(b)propCue(propReactions.hit(b.x,b.y,b.z,velocity.x,velocity.z,reduced));}/* ?cove=1: a bush one wades through rustles */
      world.plazaFlags.update(active&&!fieldMenu.current?dt:0,reduced);
      propReactions.update(active&&!fieldMenu.current?dt:0,reduced);
      ballReactions.update(active&&!fieldMenu.current?dt:0,camera,reduced,!fieldMenu.current&&!lessonRef.current);
      lighting.update(timeRef.current,dt,reduced);if(signalMode!==timeRef.current){signalMode=timeRef.current;if(setSunHour(timeRef.current)){({right:shadowRight,up:shadowUp}=sunBasis());shadowElevation=NaN;}/* the sun's height is the hour's: every shadow fit starts again */world.updateTrafficSignals(timeRef.current);streetTraffic.setTimeOfDay(timeRef.current);}
      streetTraffic.root.visible=!fieldMenu.current&&!lessonRef.current&&!s2In();/* stadium-S1b F1: no traffic drawn or updated inside the bowl */
      if(truckBoostRequested.current){truckBoostRequested.current=false;if(streetTraffic.rider.index>=0)streetTraffic.boost();}
      if(truckHonkRequested.current){truckHonkRequested.current=false;if(streetTraffic.rider.index>=0)sound.honk();}
      const driveX=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+input.current.x,driveZ=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0)+input.current.z;
      const dailyMoved=Math.hypot(location.x-dailyX,location.z-dailyZ)>.001;dailyX=location.x;dailyZ=location.z;
      dailyPlay.step(dt,dailyPlayCounts({active,menuOpen:!!fieldMenu.current,inLesson:!!lessonRef.current,onTruck:streetTraffic.rider.index>=0,steering:Math.hypot(driveX,driveZ)>.1,moved:dailyMoved}),!document.hidden);// any steered ride counts (G-11)
      if(active&&!exploreZones.finished)exploreZones.step(dt,location.x,location.z,rideRef.current==='jetpack');
      // Admin analytics: base activity + a place/heat-map sample every ~5 s (lib/analytics/tracker.ts; a no-op when not counting).
      recFrames++;islandFrame(location.x,location.z,recAct=fieldSession.current?(fieldSession.current.quiz?'quiz':'lesson'):lessonRef.current?'lesson':fieldMenu.current?'watch':rideRef.current==='jetpack'||jetActions.state.phase==='parachute'?'fly':rideRef.current!=='walk'||streetTraffic.rider.index>=0?'ride':water.inWater?'swim':'walk',placeAt);
      if(publicWorld.current){const t=performance.now();lifeFrame(t,Date.now(),publicCount());activityGlows?.frame(camera,t);{const pl=liveJoin.joined?liveJoin.format:null;if(pl!==glowPlaying){glowPlaying=pl;refreshGlows();}}/* phase 3: the Match o'clock clock (1 Hz) and no glow over my own pitch */publicFrame(t,othersNear());holdoutFrame(t);publicTick(t,location.x,location.z,liveJoin.joined||liveKnockout.joined||!!lessonRef.current||!!fieldSession.current);}// public island: minutes with others near; the first-time card's 25 m check (2 Hz) and its busy flag
      partyFrame(performance.now());// minutes in a live party: a comparison per frame, a sample every ~5 s (lib/analytics/partyEvents.ts)
      try{fieldWhere(location.x,location.z,recAct,liveJoin.joined||liveKnockout.joined,placeAt);}catch{/* lag field: place + state about once a second (lib/perf/frameStats.ts) */}
      summitTravel.sample(location.x,location.z,rideRef.current==='jetpack'||jetActions.state.phase==='parachute',dt);
      if(causewayBarrier&&world.trainRun)causewayBarrier.closed=world.trainRun.crossingClosed(causewayXing);
      if(streetTraffic.root.visible&&(!backgroundFrozen||live.traffic))streetTraffic.update(active?heldDt:0,{x:location.x,y:rideRef.current==='jetpack'?flight.height:rooftop.state.height+rampMotion.state.lift,z:location.z},{drive:{x:driveX*CX.c+driveZ*CX.s,z:-driveX*CX.s+driveZ*CX.c},vx:rooftop.state.recovery>0?0:velocity.x,vz:rooftop.state.recovery>0?0:velocity.z,hit:rooftop.state.recovery>0?undefined:hitBy,reduced,onCrash:()=>{resetInputs();velocity.x=velocity.z=0;rideTricks.reset();rampMotion.reset();spinCrashAge=0;rooftop.state.recovery=ROOF_RECOVERY_TIME;sound.impact();tapHaptic();},people:islandNpcs.entries});
      const hitTruck=streetTraffic.rider.index>=0?streetTraffic.cars[streetTraffic.rider.index]:null;
      const ride=rideRef.current,lightRide=ride==='scooter'||ride==='bike'||ride==='moped'?ride:null;
      const rideSpeed=Math.hypot(velocity.x,velocity.z),grounded=rampMotion.state.lift<.45&&!rooftop.state.falling;
      lightRidePosition.set(location.x,rooftop.state.height,location.z);
      const hitIndex=hitTruck?.index??(lightRide==='scooter'?-2:lightRide==='bike'?-3:-4);
      if((!hitTruck&&(!lightRide||!grounded||rideSpeed<2))||!active||fieldMenu.current||lessonRef.current||(hitTruck&&Math.abs(hitTruck.driveSpeed)<1)){lastHitTruck=-1;truckHitAge=0;}
      else{
        const hitPosition=hitTruck?.group.position??lightRidePosition;
        if(lastHitTruck!==hitIndex){lastHitTruck=hitIndex;lastTruckHitPosition.x=hitPosition.x;lastTruckHitPosition.z=hitPosition.z;truckHitAge=.1;}
        truckHitAge+=dt;
        if(truckHitAge>=.1){truckHitAge=0;const position=hitPosition,yaw=hitTruck?.group.rotation.y??player.root.rotation.y;
          let collision=false;
          const strike=(target:BallHitTarget)=>{
            if(ballReactions.get(target.id)||!(hitTruck?truckHitsCharacter(lastTruckHitPosition,position,yaw,target):lightRide&&rideHitsCharacter(lastTruckHitPosition,position,yaw,target,lightRide)))return;
            const movement=targetMovement(target);
            movement.canMove=(x,z)=>!blocked(x,z,ballObstacleGrid.query(x,z,.4).filter(o=>!o.dynamic),.4)&&Math.abs(rooftop.surface(x,z)-target.y)<.3;
            if(ballReactions.hit(target,hitTruck?Math.sin(yaw)*hitTruck.driveSpeed:velocity.x,hitTruck?Math.cos(yaw)*hitTruck.driveSpeed:velocity.z,'sunset',movement,'truck')){collision=true;sound.impact();}
          };
          // Townsfolk get the soft fieldCollision bump from the character's own rides; only a truck knocks them over.
          if(hitTruck)for(const e of islandNpcs.entries)strike({id:'npc:'+e.id,...e.position});
          for(const e of volleyballGame.entries)if(volleyballGame.root.visible)strike({id:'npc:'+e.id,...e.position});
          for(const e of coachPractice.entries)strike({id:'npc:'+e.id,...e.position});
          // Live-field players only get the soft fieldCollision bump from the character's own rides; a truck still knocks them.
          for(const e of games.entries)if(hitTruck&&Math.abs(venueFloor(e.venue)-position.y)<1&&Math.abs(e.venue.x-position.x)<liveHalfX(e.venue)+8&&Math.abs(e.venue.z-position.z)<liveHalfZ(e.venue)+8)for(const token of e.liveFrame.tokens){const p=e.sim.players[token.id];strike({id:'field:'+e.venue.id+':'+token.id,x:liveWorldX(e.venue,p.x,p.y),y:venueFloor(e.venue)+.105,z:liveWorldZ(e.venue,p.x,p.y)});}
          if(collision){
            const witnesses:{root:T.Object3D;id?:string}[]=[];
            const add=(root:T.Object3D,id?:string)=>{if(!root.visible||Math.hypot(root.position.x-position.x,root.position.z-position.z)>19||Math.abs(root.position.y-position.y)>2||witnesses.some(w=>w.root.position.distanceTo(root.position)<5))return;witnesses.push({root,id});};
            for(const e of games.entries)for(const [id,rig] of e.rigs)if(!ballReactions.get('field:'+e.venue.id+':'+id))add(rig.root);
            for(const e of islandNpcs.entries)if(!ballReactions.get('npc:'+e.id))add(e.rig.root,e.id);
            if(truckReactions.trigger(witnesses.slice(0,3).map(w=>({root:w.root,context:w.id?'island' as const:'match' as const})),!!lightRide&&!hitTruck))for(const witness of witnesses.slice(0,3))if(witness.id)islandNpcs.reactToTruck(witness.id,position.x,position.z);
          }
          lastTruckHitPosition.x=position.x;lastTruckHitPosition.z=position.z;
        }
      }
      truckReactions.update(active&&!fieldMenu.current?dt:0,reduced,!fieldMenu.current&&!lessonRef.current);
      if(streetTraffic.rider.index>=0&&rideRef.current!=='jetpack'){const bed=streetTraffic.bedPoint(streetTraffic.rider.index);location.x=bed.x;location.z=bed.z;rooftop.reset(bed.x,bed.z,bed.y);}
      for(const index of [7,8])coinHunt.moveTruck(index,streetTraffic.bedPoint(index),streetTraffic.rider.index===index,streetTraffic.ballSeat(index));
      if(settingsRef.current!==wasSettingsOpen){resetInputs();wasSettingsOpen=settingsRef.current;}
      // Keep the approved resolution steady; reduce repeated work instead of lowering graphics.
      if(lessonCommand.current&&rideRef.current!=='jetpack'){
        const command=lessonCommand.current;lessonCommand.current=null;if(command!=='exit'){trainRide.finish();roofRide.k=-1;roofRide.hop=false;roofLanding=-1;}/* owner Nov 25: a lesson started from the train (Coaches / Learn) takes you off it, as map travel does */resetInputs();velocity.x=velocity.z=orb.vx=orb.vz=0;
        stroke=null;strokePointer=-1;lessonPass=null;lessonSim=null;lessonWorld=null;lessonCalled=0;aimRecord=null;showAim(null);lessonDefender.x=DEFENDER.x;lessonDefender.z=DEFENDER.z;passerKick=0;passerFacing=PASSER_FACING;
        if(command==='exit'){setPhase(null);location.x=-7;location.z=14;orb.x=-6.3;orb.z=14;}else{setPhase(command);location.x=11;location.z=9;orb.x=PASSER.x;orb.z=PASSER.z;setCoachFeedback('');}
      }
      arriveTick(now);/* arrive (DARK switches): one prep slice of a map trip being prepared behind the pill; then the frames after the cut */
      if(fieldTravel.current){trainRide.finish();roofRide.k=-1;roofRide.hop=false;roofLanding=-1;/* owner Nov 25: off the train / its roof first, like map travel */const from=travelFrom();suppressInitialArrival=false;streetTraffic.rider.index=-1;rampMotion.reset();arrivalFacing=Math.atan2(16,33);player.root.rotation.y=arrivalFacing;characterArrival.restart();const v=venueById(fieldTravel.current),entrance=venueEntrance(v),p=clearSpotNear(entrance.x,entrance.z,world.obstacles);/* A1 (Oct 3 2026): the 7v7 entrance is inside a vending machine */location.x=p.x;location.z=p.z;velocity.x=velocity.z=0;orb.x=p.x+.7;orb.z=p.z;orb.vx=orb.vz=0;fieldTravel.current=null;rooftop.reset(p.x,p.z);const camY=applyArrival(from,p.x,p.z);camera.position.set(p.x+18,23+camY,p.z+30);resetInputs();}
      // Fast travel keeps the movement mode (Nov 13 2026, owner; was "lands ON FOOT", G-13): walking, riding and flying arrive as they
      // left, swimming arrives on foot (lib/town/travelArrival.ts applyArrival); a mode change still runs the ride-change block below.
      if(goFish.current&&!travel.current){goFish.current=false;trainRide.finish();roofRide.k=-1;roofRide.hop=false;roofLanding=-1;/* owner Nov 25: Go fishing (welcome card / deep link) from the train or its roof: off it first, or the seat / aisle walk pulled you straight back on */const from=travelFrom();suppressInitialArrival=false;streetTraffic.rider.index=-1;rampMotion.reset();characterArrival.restart();const s=goFishingTarget(location.x,location.z,goFishSpots.current),target=clearSpotNear(s.x,s.z,world.obstacles);arrivalFacing=Math.atan2(s.buoy.x-target.x,s.buoy.z-target.z);player.root.rotation.y=arrivalFacing;location.x=target.x;location.z=target.z;velocity.x=velocity.z=0;orb.x=target.x+.7;orb.z=target.z;orb.vx=orb.vz=0;rooftop.reset(target.x,target.z);const camY=applyArrival(from,target.x,target.z);camera.position.set(target.x+18,23+camY,target.z+30);resetInputs();}
      if(travel.current){trainRide.finish();/* fast travel while riding: off the train first */roofRide.k=-1;roofRide.hop=false;roofLanding=-1;/* owner Nov 25: standing on a train's roof, map travel did nothing (the roof ride pulled you back on): off the roof too */const from=travelFrom();suppressInitialArrival=false;streetTraffic.rider.index=-1;rampMotion.reset();arrivalFacing=Math.atan2(16,33);player.root.rotation.y=arrivalFacing;characterArrival.restart();if(travel.current==='store'){arrivalFacing=SQUARE_VENDING_ARRIVAL.yaw;player.root.rotation.y=arrivalFacing;}/* round5-finish: the Stadium Shuttle's stop arrival (station-stadium -> SHUTTLE_ARRIVAL) left the first-load code with the bus service (S2_SHUTTLE_ON false: no stop pin); restoring the shuttle restores it (tests/stadium2-shuttle.cjs) */if(travel.current==='stadium'){arrivalFacing=STADIUM_ARRIVAL.yaw;player.root.rotation.y=arrivalFacing;if(from.ride==='jetpack')from.ride='walk';}/* RC-49 (owner: the arrival is the Main Entrance): a flyer arrives ON FOOT there (applyArrival: walk mode, on the ground, the ground camera), facing the entrance; other pins keep the mode (owner Nov 25) */const stationTo=travel.current.startsWith('station-')?TRAIN_STATIONS.findIndex(st=>'station-'+st.id===travel.current):-1;if(stationTo>=0){const sp=platformSpot(stationTo,TRAIN_STATIONS[stationTo].s+STATION_ARRIVAL_DU,{x:0,y:0,z:0,yaw:0});arrivalFacing=sp.yaw+Math.PI;player.root.rotation.y=arrivalFacing;}const named=(stationTo>=0?platformSpot(stationTo,TRAIN_STATIONS[stationTo].s+STATION_ARRIVAL_DU,{x:0,y:0,z:0,yaw:0}):travel.current==='square'?ARCADE_DOOR:travel.current==='coaches'?COACHES_DOOR:travel.current==='store'?SQUARE_VENDING_ARRIVAL:travel.current==='cay'?CORAL_CAY_ARRIVAL:travel.current==='museum'?museumExitPoint():travel.current==='shop'?shopExitPoint():travel.current==='summit'?SUMMIT_LANDMARKS.gate:travel.current==='stadium'?STADIUM_ARRIVAL:DISTRICTS[travel.current as District]),target=clearSpotNear(named.x,named.z,world.obstacles);location.x=target.x;location.z=target.z;velocity.x=velocity.z=0;orb.x=target.x+.7;orb.z=target.z;orb.vx=orb.vz=0;travel.current=null;rooftop.reset(target.x,target.z);const camY=applyArrival(from,target.x,target.z,stationTo>=0);camera.position.set(target.x+18,23+camY,target.z+30);resetInputs();}
      if(previousRide!==rideRef.current){rampMotion.reset();rideChange.trigger(({walk:1,scooter:1.65,bike:2.15,moped:2.3,jetpack:1.4} as const)[rideRef.current]*.54);jetActions.reset();sound.ride(rideRef.current);if(rideRef.current==='jetpack'){flightMotion.reset();summitFlight.reset();flight.cruiseHeight=INITIAL_FLIGHT_HEIGHT;flight.height=rooftop.state.height;flight.startHeight=flight.height;flight.takeoffTime=0;flight.landTime=-1;flight.landing=null;}velocity.x=velocity.z=0;walkBall.reset({...location,y:rooftop.state.height,yaw:player.root.rotation.y});resetInputs(true);previousRide=rideRef.current;}
      if(Math.hypot(location.x-visualLocation.x,location.z-visualLocation.z)>3){previousLocation.x=location.x;previousLocation.z=location.z;previousFlightHeight=flight.height;accumulator=0;}
      if(fieldMenu.current){if(!wasLearning)resetInputs();velocity.x=velocity.z=0;accumulator=0;previousLocation.x=location.x;previousLocation.z=location.z;previousFlightHeight=flight.height;}
      if(active){elapsed+=dt;if(!fieldMenu.current){accumulator+=dt;hitBy.x=velocity.x;hitBy.z=velocity.z;while(accumulator>=1/60){previousLocation.x=location.x;previousLocation.z=location.z;previousFlightHeight=flight.height;tick(1/60);accumulator-=1/60;}}}
      else{accumulator=0;velocity.x=velocity.z=0;input.current.kick=false;}
      if(wasTruckRiding!==(streetTraffic.rider.index>=0)){wasTruckRiding=streetTraffic.rider.index>=0;setTruckRiding(wasTruckRiding);}
      sound.truck(streetTraffic.rider.index>=0?streetTraffic.cars[streetTraffic.rider.index].driveSpeed:0,active&&!fieldMenu.current&&!lessonRef.current&&streetTraffic.rider.index>=0);
      sound.move(rideRef.current,Math.hypot(velocity.x,velocity.z),active&&!animalRides.riding/* water P1b: the ride's own rushing-water bed, no footsteps */&&!fieldMenu.current&&!lessonRef.current&&!['parachute','fall'].includes(jetActions.state.phase)&&(rideRef.current==='jetpack'||!rooftop.state.falling&&rooftop.state.recovery===0));
      const blend=accumulator*60;
      visualLocation.x=active?T.MathUtils.lerp(previousLocation.x,location.x,blend):location.x;visualLocation.z=active?T.MathUtils.lerp(previousLocation.z,location.z,blend):location.z;
      animalRides.present(active?blend:1,visualLocation);// riding (Oct 20 2026, "not together"): the animal's drawn pose and the rider's seat on it, from ONE interpolation
      const customizationChanged=appliedCustomization!==customizationRef.current||appliedGear!==gearRef.current;
      if(customizationChanged){appliedCustomization=customizationRef.current;appliedGear=gearRef.current;const ownOutfit=gearOutfit(playerOutfit(appliedCustomization),appliedGear);player.setAppearance(appliedCustomization);player.setBeanLook(beanLookFor(appliedCustomization),ownOutfit);beanSkinOf(player)?.setBackName(backNameTexture(appliedGear.jersey?.name,appliedGear.jersey?.font));/* the worn jersey's back name, painted once per name/font change (backNameTexture.ts), own player only */vehicle.setCustomization(appliedCustomization);backpack.setKit(ownOutfit);
       // Kit Shop ball first (lib/graphics/shopBallSkin.ts); none worn = the backpack/vending ball style as before.
       const shopBall=shopBallSkin.setDesign(appliedGear.ball);if(!shopBall&&shopBallOn)ballAppearance.invalidate();if(!shopBall)ballAppearance.setStyle(appliedCustomization.ball);if(shopBall!==shopBallOn){shopBallOn=shopBall;if(shopBall)ballAppearance.bare();}}
      // Team colours for the player's own character while the draw-the-pass lesson or rooftop knockout is on (lib/town/beanLooks mainPlayerDress); own look restored after.
      {const inTeam=Boolean(lessonRef.current)||liveKnockout.joined;if(inTeam!==appliedTeamLook||inTeam&&customizationChanged){appliedTeamLook=inTeam;const c=customizationRef.current,g=gearRef.current,d=mainPlayerDress(beanLookFor(c),gearOutfit(playerOutfit(c),g),inTeam,DEFAULT_PLAYER_NUMBER);player.setBeanLook(d.look,inTeam?teamOutfitWithBoots(d.outfit,g):d.outfit);}}
      const isParachuting=jetActions.state.phase==='parachute',airJuggling=isParachuting&&jetActions.state.juggleAge>=0,airJuggleCycle=jetActions.state.juggleAge/.8,airJugglePhase=airJuggleCycle-Math.floor(airJuggleCycle),airJuggleSide=(Math.floor(airJuggleCycle)%2===0?1:-1) as -1|1;if(skyJugglingRef.current!==airJuggling){skyJugglingRef.current=airJuggling;setSkyJuggling(airJuggling);}if(parachutingRef.current!==isParachuting){parachutingRef.current=isParachuting;setParachuting(isParachuting);}
      const vendingHide=vending.hidesPlayer||gashaPrompt.hidesPlayer||stadiumSit.hidesPlayer/* stadium-fix11 (owner B: "the player's head in the seated view"): seated in the new bowl the camera is the sitter's view */;player.root.visible=!fieldMenu.current&&!vendingHide&&!liveJoin.joined;ring.visible=!fieldMenu.current&&!vendingHide&&rideRef.current!=='jetpack'&&!party?.meRing&&!(water.inWater&&water.state.phase==='swim')&&!liveJoin.joined;// no static foot ring in the sea: swim ripples instead
      ball.visible=!fieldMenu.current&&!vendingHide&&!practice.bare&&(rideRef.current==='walk'||airJuggling);/* practising: no ball until you walk up to one */
      if(Math.hypot(velocity.x,velocity.z)>.1)arrivalFacing=undefined;
      const flightPose=rideRef.current==='jetpack'?flightMotion.update(active?dt:0,elapsed,velocity.x,velocity.z,flightHeading,flight.landTime>=0?'landing':flight.takeoffTime<1.05?'takeoff':'cruise',flight.landTime>=0?flight.landTime/.95:flight.takeoffTime/1.05,reduced,location.x,location.z,flight.height,jetActions.state.phase,customizationRef.current.jetpack):undefined;
      partyPitch=flightPose?.pitch??0;
      if(rooftop.state.falling||rooftop.state.recovery>0)rideTricks.reset();
      const groundVariant=rideRef.current==='scooter'||rideRef.current==='bike'||rideRef.current==='moped'?customizationRef.current[rideRef.current]:'classic';
      const trickPose=rideTricks.update(active?dt:0,rideRef.current,reduced,groundVariant,keys.has(rideTricks.state.action===0?' ':'j')||Array.from(heldRidePointers.current.values()).some(hold=>hold.action===rideTricks.state.action));
      trickPose.pitch+=rampMotion.state.trickPitch;trickPose.roll+=rampMotion.state.trickRoll;trickPose.yaw+=rampMotion.state.trickYaw;trickPose.lift+=rampMotion.state.lift;trickPose.pitch+=rampMotion.state.pitch*(reduced?.3:1);trickPose.roll+=rampMotion.state.roll*(reduced?.2:1);trickPose.yaw+=rampMotion.state.yaw*(reduced?.2:1);rampVisuals.root.visible=!fieldMenu.current;rampVisuals.update(rampMotion.state,reduced);
      if(flightPose){if(jetActions.state.phase==='charge'){flightPose.compression=.26*Math.min(1,jetActions.state.age/.65);flightPose.thrust=1.5;}if(jetActions.state.phase==='blast'){flightPose.thrust=2.6;flightPose.pitch=-.15;flightPose.compression=.07;}if(jetActions.state.phase==='dash')flightPose.thrust=2.2;boostLean=T.MathUtils.damp(boostLean,jetActions.state.phase==='dash'?(reduced?.6:1.25):0,jetActions.state.phase==='dash'?22:12,active?dt:0);flightPose.pitch=Math.max(flightPose.pitch,boostLean);}
      // Island job moves: start/end of a job resets the ball and the poses; per frame only while a job runs (or its ball rests).
      const jobRun=jobs.run;
      if(!!jobRun!==jobWas){jobWas=!!jobRun;cancelShotHold();if(!jobRun)jobMoves.end();/* the last one-shot pose plays out (bug A9) */jobFrame=NO_JOB_FRAME;walkBall.reset({...location,y:rooftop.state.height,yaw:player.root.rotation.y});}
      if(active){jobStroke+=dt;jobFrame=(jobRun||jobMoves.parked||jobMoves.kicking||jobMoves.posing||digging?.held())&&rideRef.current==='walk'?jobMoves.update(dt,jobPlayer(),jobFloor,heldPose(jobRun,elapsed,jobStroke)??digging?.held()??null):NO_JOB_FRAME;}
      if(jobFrame.caught){sound.ball('receive');walkBall.reset({...location,y:rooftop.state.height,yaw:player.root.rotation.y});}
      if(jobFrame.kick!==undefined){if(jobKickLast<KICK_CONTACT&&jobFrame.kick>=KICK_CONTACT)sound.ball('kick');jobKickLast=jobFrame.kick;}else jobKickLast=0;
      const steppingBack=rideRef.current==='walk'&&walkBall.state.mode==='charging'&&walkBall.state.age>.18&&walkBall.state.age<.65,steppingIn=rideRef.current==='walk'&&walkBall.state.mode==='windup'&&walkBall.state.age<SHOT_WINDUP*.55;
      // Released stick/keys at speed: request a planted stop (the 'you' profile is identity, so only the stop changes).
      const steering=Math.hypot(input.current.x,input.current.z)>.1||keys.has('w')||keys.has('a')||keys.has('s')||keys.has('d')||keys.has('arrowup')||keys.has('arrowdown')||keys.has('arrowleft')||keys.has('arrowright');
      const intentSX=input.current.x+(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),intentSZ=input.current.z+(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
      const walkBrake=rideRef.current==='walk'&&!steering&&!rooftop.state.falling&&streetTraffic.rider.index<0?T.MathUtils.smoothstep(Math.hypot(velocity.x,velocity.z),1,3.2):0;
      const onLadder=fillLadderPose(ladderPose,rooftop.ladder.state,reduced)>0;
      // No "Change ride" while climbing (QA Nov 14 2026: a tap mid-climb dropped you to the foot on the ride): globals.css hides it.
      {const travel=uiElement<HTMLElement>('.travel-actions');if(travel&&travel.hasAttribute('data-on-ladder')!==rooftop.ladder.active)travel.toggleAttribute('data-on-ladder',rooftop.ladder.active);}
      // Gameplay 3 (walking inside the train): the rig walks in the train frame (trainRide.gait), then goes back to its world spot
      // RIDE 3 (owner Nov 24 2026: "jittery"): seated, the rig is animated at a fixed spot (no travel speed from the train's motion: no
      // run bob or lean chasing it); the seat port places it with this frame's car after the trains moved (trainRide.frame below).
      /* BOOST-2: a dash in Behind you / Eye level: the body's facing eases to the view's heading (4 /s in the dash, back to the usual 10 /s
         over DASH_TAIL s after): a 30 fps dash frame moves > 3 m, which player.ts reads as a jump and holds the yaw, so the body was left
         behind and caught up in one 17 deg step after the dash */
      {const d=active?dt:0,b=rideRef.current==='jetpack'?(CX as {b?:number}).b:undefined,dash=b!==undefined&&jetActions.state.phase==='dash';if(dash)dashTail=.4;else if(dashTail>0)dashTail=b===undefined?0:Math.max(0,dashTail-d);
       if(b!==undefined&&(dash||dashTail>0)){if(Number.isNaN(dashFace))dashFace=player.root.rotation.y;dashFace+=Math.atan2(Math.sin(b-dashFace),Math.cos(b-dashFace))*(1-Math.exp(-d*(dash?4:10-15*dashTail)));}else dashFace=NaN;}
      const trainGait=trainRide.gait,trainStill=trainRide.active&&!trainGait.on&&trainRide.walking<0&&trainRide.exiting<0,gWx=player.root.position.x,gWy=player.root.position.y,gWz=player.root.position.z,gWyaw=player.root.rotation.y;
      player.update(trainGait.on?trainGait.x:trainStill?0:visualLocation.x,trainGait.on?trainGait.z:trainStill?0:visualLocation.z,active?dt:0,elapsed,reduced,noteLocalMotion(zipline.motion(cannon.pose(withJob({trick:onLadder?ladderPose:(trainRide.trick()??stadiumSit.trick()??cafeSeat.trick()??roofSurf()??SAND.t),skill:liveKnockout.joined?liveKnockout.dodgeSkill:hfSkillNow(),called:(emoteFx.kind>=0&&!reduced&&emoteFx.v<0?emoteCalled(emoteFx.kind,emoteFx.age,emoteFx.dur):0)||(moveFx.s&&reduced?moveWeight(moveFx.age,moveFx.end):0)||(lessonRef.current==='aim'?1:lessonRef.current==='passing'||lessonRef.current==='replay'?lessonCalled:lessonRef.current?0:undefined),intentHeading:rideRef.current==='walk'&&tunnelWalk.state.ctlW>0?(Math.hypot(tunMove.x,tunMove.z)>.05?Math.atan2(tunMove.x,tunMove.z):undefined):rideRef.current==='walk'&&Math.hypot(intentSX,intentSZ)>.05?Math.atan2(intentSX*CX.c+intentSZ*CX.s,-intentSX*CX.s+intentSZ*CX.c):undefined,brake:walkBrake,truckRiding:streetTraffic.rider.index>=0,truckSpeed:streetTraffic.rider.index>=0?streetTraffic.cars[streetTraffic.rider.index].driveSpeed:0,turnSmoothing:water.swimming?7:jetActions.state.phase==='parachute'?(jetActions.state.scanAge>=0?18:3):Number.isNaN(dashFace)?undefined:60/* BOOST-2: the body = dashFace */,swim:water.pose.w>0?water.pose:undefined,juggleTouch:walkBall.state.mode==='juggle'?walkBall.state.juggleTouch:'foot',parachute:jetActions.state.phase==='parachute',parachuteSpin:jetActions.state.scanIntensity,parachuteJuggle:airJuggling?{phase:airJugglePhase,side:airJuggleSide}:undefined,wallSplat:rampMotion.state.phase==='splat',mopedStand:Math.max(trickPose.stand,rideScript.on&&!reduced?rideScript.pose[RT.STAND]:0),mopedSuperman:reduced?0:rampMotion.state.trickStretch,flyingCar:['flying-car','mini-plane'].includes(customizationRef.current.jetpack),rocketboard:customizationRef.current.jetpack==='rocketboard',jump:roofJumpMotion(rooftop.jump,rideRef.current)??emoteJumpNow(),rooftopPose:jetActions.state.phase==='fall'?(jetActions.state.age<.65?'hang':'fall'):rideRef.current==='jetpack'?undefined:rooftop.state.falling?(rooftop.state.hangTime>0?'hang':'fall'):rooftop.state.recovery>0?'dizzy':undefined,flight:flightPose,facing:trainGait.on?(Number.isNaN(trainGait.facing)?undefined:trainGait.facing):onLadder?LADDER_FACING:emoteFacingNow()??(jetActions.state.scanAge>=0&&!reduced?jetActions.state.scanYaw:streetTraffic.rider.index>=0?streetTraffic.cars[streetTraffic.rider.index].group.rotation.y:rideRef.current==='walk'&&(walkBall.state.mode==='windup'||walkBall.state.kick>0)?walkBall.state.yaw:(CX as {y?:number}).y??(Number.isNaN(dashFace)?arrivalFacing:dashFace)),travelMode:rideRef.current,shotStep:steppingBack?(walkBall.state.age-.18)/.47:steppingIn?walkBall.state.age/(SHOT_WINDUP*.55):undefined,actionKind:rideRef.current==='walk'&&walkBall.state.kick>0?'shot':undefined,strikeX:rideRef.current==='walk'&&walkBall.state.kick>0?0:undefined,strikeZ:rideRef.current==='walk'&&walkBall.state.kick>0?.65/Math.max(.1,player.root.scale.x):undefined,shotPower:walkBall.state.charge,shotCharge:rideRef.current==='walk'&&walkBall.state.mode==='charging'?walkBall.state.charge:undefined,powerKick:rideRef.current==='walk'&&(walkBall.state.mode==='windup'||walkBall.state.mode==='shot'&&walkBall.state.kick>0),dribbling:liveKnockout.joined?liveKnockout.hasBall:rideRef.current==='walk'&&Math.hypot(orb.x-visualLocation.x,orb.z-visualLocation.z)<1.3,kick:rideRef.current==='walk'?(liveKnockout.joined?liveKnockout.kickPose:walkBall.state.kick):undefined,juggle:rideRef.current==='walk'&&(walkBall.state.mode==='juggle'||walkBall.state.mode==='wall-juggle'&&(walkBall.state.wallPhase==='receive'||walkBall.state.wallPhase==='kick'))?walkBall.state.jugglePhase:undefined,juggleLift:walkBall.state.counted?walkBall.state.keepLift:undefined,skyWindup:rideRef.current==='walk'?walkBall.state.skyWind:0,skyBalance:rideRef.current==='walk'?walkBall.state.skyBalance:0,skyTrap:walkBall.state.skyTrap,skyKick:walkBall.state.skyKick,skyKickSide:walkBall.state.skyKickSide,skyMoveAge:rideRef.current==='walk'?walkBall.state.skyMoveAge:-1,kickSide:walkBall.state.juggleSide,...passMotionNow()}),player.root.scale.x),active?blend:1)));
      if(trainGait.on){trainGait.facing=NaN;trainRide.gaitYaw=player.root.rotation.y;player.root.position.set(gWx,gWy,gWz);player.root.rotation.y=gWyaw;}
      else if(trainStill){player.root.position.set(gWx,gWy,gWz);player.root.rotation.y=gWyaw;}
      if(emoteFx.kind>=0&&!reduced&&ctxFx.script){const cs=ctxFx.script;if(cs.arm>=0&&emoteFx.age>=cs.armFrom)applyRideEmote(player.root,cs.arm,emoteFx.age,Math.max(0,Math.min(1,(emoteFx.age-cs.armFrom)/.2,(emoteFx.dur-emoteFx.age)/.2)));}else if(emoteFx.kind>=0&&!reduced){const k=emoteFx.kind;if(rideRef.current==='scooter'||rideRef.current==='bike'||rideRef.current==='moped'){if(rideScript.on&&rideScript.s)applyRideTrickBody(player.root,rideScript.s.emote,0,1,rideScript.pose);/* the in-place vehicle trick: the whole rider (lib/graphics/rideEmotePose.ts) */else if(!rideScript.s&&rideRef.current===emoteRide&&emoteFx.age>=rideScript.armFrom&&(k===0||k===1||k===2||k===5))applyRideEmote(player.root,k,emoteFx.age,Math.max(0,Math.min(1,emoteFx.age/.2,(emoteFx.dur-emoteFx.age)/.2)));}else if(emoteFx.v<0&&!passOnBall)applyEmoteArms(player.root,k,emoteFx.age,emoteFx.dur);}
      /* Jetpack idle gestures (owner, Nov 8 2026: "when flying and idled like this, animate the character to wave"): hovering with no input for 2.5 s plays a wave, then random variations (lib/town/jetpackIdleWave.ts); anything else blends it out in 0.15 s */
      if(rideRef.current==='jetpack'||idleWave.kind>=0){const ok=active&&rideRef.current==='jetpack'&&!steering&&!input.current.sprint&&!keys.has('shift')&&Math.hypot(velocity.x,velocity.z)<IDLE_SPEED&&jetActions.state.phase==='idle'&&flight.landTime<0&&flight.takeoffTime>=1.05&&emoteFx.kind<0&&!moveFx.s&&!water.inWater&&!fieldMenu.current&&!lessonRef.current&&!liveKnockout.joined&&streetTraffic.rider.index<0;if(stepIdleWave(idleWave,active?dt:0,ok,reduced,active?ms/1000:0)>0)applyIdleGesture(player.root,idleWave.kind,idleWave.age,idleWave.w);}
      if(moveFx.s&&!reduced&&emoteFx.kind<0)applyMoveEmote(player.root,moveFx.s.emote,moveFx.v,moveFx.age,moveWeight(moveFx.age,moveFx.end));/* a moving emote: upper body over the walk / run (lib/graphics/moveEmotePose.ts) */
      hfPose();
      if(stadiumSit.seat)player.root.rotation.y=stadiumSit.yaw;if(cafeSeat.seat)player.root.rotation.y=cafeSeat.yaw;// in a stadium seat: facing the pitch
      if(animalRides.riding)player.root.rotation.y=animalRides.state.drawYaw;// riding (Oct 20 2026): face the animal's drawn heading exactly (the grab's turn glides in at RIDE_RISE)
      flightHeading=player.root.rotation.y;
      vehicle.update(rideRef.current,visualLocation.x,visualLocation.z,player.root.rotation.y,active?dt:0,Math.hypot(velocity.x,velocity.z)+(rideScript.on&&!reduced?rideScript.pose[RT.WHEEL]:0)/* a burnout / rev spins the wheels on the spot */,flightPose);vehicle.root.visible=vehicle.root.visible&&!fieldMenu.current&&!vending.hidesPlayer&&!gashaPrompt.hidesPlayer&&(customizationRef.current.jetpack==='ironman'||!['parachute','fall'].includes(jetActions.state.phase));
      let groundY=rooftop.state.sf?.(visualLocation.x,visualLocation.z)??rooftop.state.height;/* ROOF-2: on a slanted roof the floor under the drawn spot */const onOwnFeet=!!groundDrop&&!tunnelWalk.state.active&&streetTraffic.rider.index<0&&!trainRide.active;if(onOwnFeet&&rideRef.current==='walk')groundY=drawnY(visualLocation.x,visualLocation.z,groundY);/* CONTACT-1 */let ridePitch=0,slopeRoll=0;
      // In a hop the ride flies level, easing into a small wheelie, and the suspension carries on from it, so the touchdown
      // compresses it and springs back (rideSlope.ts createRideSuspension).
      hopPitch=T.MathUtils.damp(hopPitch,rooftop.state.air?(reduced?-.04:-.14):0,rooftop.state.air?5:12,active?dt:0);
      if(rideRef.current!=='walk'&&rideRef.current!=='jetpack'&&!rooftop.state.falling&&rooftop.state.air){ridePitch=hopPitch;if(nearSummit(visualLocation.x,visualLocation.z)||onOwnFeet){if(onOwnFeet)groundY=drawnY(visualLocation.x,visualLocation.z,groundY);const s=rideSuspension.update(active?dt:0,groundY,ridePitch);groundY=s.y;ridePitch=s.pitch;}}
      else if(rideRef.current!=='walk'&&rideRef.current!=='jetpack'&&!rooftop.state.falling&&groundY<=fieldSurfaceHeight(visualLocation.x,visualLocation.z)+.2){const yaw=player.root.rotation.y,summit=nearSummit(visualLocation.x,visualLocation.z);if(summit)summitGradient(visualLocation.x,visualLocation.z,slopeGrad);rideSlopePose(rideRef.current,visualLocation.x,visualLocation.z,yaw,rideGround,summit?slopeGrad.gx*Math.cos(yaw)-slopeGrad.gz*Math.sin(yaw):0,slopeRidePose,groundDrop?rideClearance(rideRef.current):0);ridePitch=slopeRidePose.pitch;groundY=slopeRidePose.height;slopeRoll=slopeRidePose.roll;
        // Summit Isle's slopes: the drawn ride eases over the ground's kinks and ridges, its pitch easing to the slope (rideSlope.ts).
        if(nearSummit(visualLocation.x,visualLocation.z)||onOwnFeet){const s=rideSuspension.update(active?dt:0,groundY,ridePitch+hopPitch);groundY=Math.max(s.y,groundY-.02);ridePitch=s.pitch;}else rideSuspension.reset();}else rideSuspension.reset();// ≤ 2 cm into the grass
      if(rideRef.current!=='walk'&&rideRef.current!=='jetpack'&&!rooftop.state.falling&&!rooftop.state.air&&!rooftop.jump.active&&rooftop.state.height>fieldSurfaceHeight(visualLocation.x,visualLocation.z)+.2&&rampMotion.state.phase==='idle'&&streetTraffic.rider.index<0){rideSurfacePose(rideRef.current,visualLocation.x,visualLocation.z,player.root.rotation.y,rooftop.state.height,riderFloor,stairRidePose);ridePitch=stairRidePose.pitch;groundY=stairRidePose.height;}
      if(tunnelWalk.state.active&&rideRef.current!=='walk'&&rideRef.current!=='jetpack'){rideSurfacePose(rideRef.current,visualLocation.x,visualLocation.z,player.root.rotation.y,tunnelWalk.state.height,tunnelFloorSample,stairRidePose);ridePitch=stairRidePose.pitch;groundY=stairRidePose.height;slopeRoll=0;rideSuspension.reset();}/* Nov 27 2026: a ride in the tunnel: both tyres on the bore's floor (rails, ballast, kerb), never the hill over it */
      if(rideRef.current==='jetpack'){groundY=active?flightRenderHeight(previousFlightHeight,flight.height,blend):flight.height;if(onOwnFeet)groundY=drawnY(visualLocation.x,visualLocation.z,groundY);}
      if(streetTraffic.rider.index>=0){const truck=streetTraffic.cars[streetTraffic.rider.index],bed=streetTraffic.bedPoint(truck.index);groundY=bed.y;ridePitch=truck.group.rotation.x;player.root.position.x=bed.x;player.root.position.z=bed.z;}
      if(water.inWater&&rideRef.current==='walk'&&streetTraffic.rider.index<0&&!rooftop.state.falling){groundY=water.state.rootY;// wading: the feet on the shelf; swimming: the root under the water line
        rideSeat+=((animalRides.riding?1:0)-rideSeat)*(1-Math.exp(-(active?dt:0)*RIDE_RISE));if(rideSeat<1e-3&&!animalRides.riding)rideSeat=0;groundY+=rideSeat*RIDE_SEAT_LIFT;}/* riding: prone on the risen animal's back */else rideSeat=0;
      if(rideRef.current==='walk'&&!water.inWater&&!rooftop.state.falling&&!rooftop.state.air&&overLand(groundY)<.05&&pondLife.active)groundY-=pondLife.wade(visualLocation.x,visualLocation.z);/* wading in the park pond: since Nov 13 2026 the water model (waterState.ts, the probe's pond) sets a wader's or swimmer's height, so this only covers a frame outside it */
      /* CONTACT-1: standDrop = how far under the walk height the body is drawn (0 in the water, the bore, on a truck or a train, where the height is their own); the change from one to the other is eased */
      if(groundDrop){const swim=water.inWater&&rideRef.current==='walk',m=swim?2:onOwnFeet?1:0,y=rideRef.current==='jetpack'?flight.height:rooftop.state.height,want=m===1?y-drawnY(visualLocation.x,visualLocation.z,y):0;if(m!==standMode){standMode=m;standEase=standDrop-want;}else if(standEase)standEase=Math.abs(standEase)<1e-4?0:standEase*Math.exp(-12*(active?dt:0));if(m!==2)groundY-=standEase;standDrop=want+standEase;standing.drop=standDrop;if(active&&m===1)groundDrop.walked(Math.hypot(velocity.x,velocity.z)*dt);}
      /* leaving the water (Dec 31 2026): the wader stands up to .45 m lower than the walker at the same spot; that step is eased out like standEase, it popped up in one picture */
      if(water.inWater&&rideRef.current==='walk'&&!rooftop.state.falling){shoreY=groundY;shoreLift=0;}
      else{if(shoreY===shoreY){const up=groundY-shoreY;shoreLift=onOwnFeet&&rideRef.current==='walk'&&!rooftop.state.falling&&!rooftop.state.air&&Math.abs(up)<.8?up:0;shoreY=NaN;}if(shoreLift){shoreLift=Math.abs(shoreLift)<1e-3?0:shoreLift*Math.exp(-12*(active?dt:0));groundY-=shoreLift;}}
      player.root.rotation.order='YXZ';player.root.rotation.x=ridePitch;vehicle.root.rotation.order='YXZ';vehicle.root.rotation.x=ridePitch;player.root.position.y=groundY;vehicle.root.position.y=groundY;
      const crash=rideRef.current==='jetpack'?0:rooftop.state.recovery/ROOF_RECOVERY_TIME;
      const collapse=Number.isFinite(spinCrashAge)?T.MathUtils.smoothstep(spinCrashAge,.15,.65):1;
      const squash=(crash>.5?1:T.MathUtils.smoothstep(crash,.28,.5))*collapse;
      let hovering=false;
      if(hoverPoint&&active&&!fieldMenu.current&&!lessonRef.current){characterRay.setFromCamera(hoverPoint,camera);hovering=characterRay.intersectObject(player.root,true).length>0||nearCharacter(hoverPoint);}
      if(hovering&&!characterHovered)sound.sceneHover(rideRef.current==='jetpack');characterHovered=hovering;
      const canEnter=active&&!fieldMenu.current&&!lessonRef.current&&!trainRide.active&&!zipline.active&&!animalRides.riding&&!stadiumSit.seated&&!cafeSeat.seated;/* Z1 (audit M2 + minor 10): seated, on the zipline or an animal ride the same (the seat's Stand up and the rides' own buttons do not read it) *//* Y6 (owner Dec 15): riding a train, no world prompt, hover outline, pointer or key (the ride's own Get off / Talk / horn stay) */
      const doorFoot=canEnter&&rideRef.current!=='jetpack'&&!rooftop.state.falling&&Math.abs(overLand(groundY))<1,nearEntrance=(x:number,z:number,width:number)=>doorFoot&&location.z>z-3&&location.z<z+8&&Math.abs(location.x-x)<width;
      nearMuseum=nearEntrance(168,188,16);
      nearShop=doorFoot&&shopDoorNear(location.x,location.z);
      nearStore=false;nearArcade=nearEntrance(103,-50,8);nearCoaches=nearEntrance(161,-34,11);
      const konbiniNear=(door:KonbiniDoor)=>doorFoot&&konbiniDoorNear(door,location.x,location.z),nearKonbiniMain=konbiniNear('main'),nearKonbiniCay=konbiniNear('cay');roomNear.current?.(location.x,location.z,rideRef.current==='jetpack'&&overLand(flight.height)>4);/* rooms R3 groundwork: prepare the Konbini near its door (throttled in RoomLayer) */
      const flightNear=(bounds:T.Box3)=>canEnter&&rideRef.current==='jetpack'&&flight.height<bounds.min.y+3&&Math.hypot(Math.max(bounds.min.x-location.x,0,location.x-bounds.max.x),Math.max(bounds.min.z-location.z,0,location.z-bounds.max.z))<12;
      // Gashapon machines (Nov 9 2026, owner): hovering one glows it and offers its button; it wins over the building behind it (the
      // Konbini pairs stand against the shopfront), also while the pointer sits on its button (hoverPoint stays latched there).
      {const btn=uiElement<HTMLButtonElement>('[data-gashapon-go]');if(btn&&!btn.hidden&&gashaCanHover&&btn.matches(':hover'))gashaPrompt.holdHover(btn.dataset.gashaponGo,now);else gashaPrompt.hover(hoverPoint&&canEnter&&rideRef.current!=='jetpack'?characterRay:null,now);}
      const overGasha=gashaPrompt.hovered!==null;if(overGasha){if(!gashaHovered)sound.sceneHover(false);buildingHoverUntil=0;}gashaHovered=overGasha;
      // Gameplay 2 (owner, Nov 24 2026): a Board-eligible train under the pointer glows green and makes Board the hovered target;
      // it beats the station house behind it (asked first; the Board button resting under the pointer holds it).
      {const btn=uiElement<HTMLButtonElement>('[data-train-board]'),held=!!btn&&!btn.hidden&&gashaCanHover&&btn.matches(':hover')&&trainHover.hovered>=0&&trainHover.holds(world.trainRun??null,location.x,location.z);
       if(!held)trainHover.hover(hoverPoint&&canEnter&&!overGasha&&rideRef.current!=='jetpack'?characterRay:null,world.trainRun??null,location.x,location.z,now);trainHover.update(trainRide.active?null:world.trainRun??null,dt,reduced);}
      const overTrain=trainHover.hovered>=0;trainRide.hoverTrain=overTrain?trainHover.hovered:-1;
      {const btn=uiElement<HTMLButtonElement>('[data-stamp-go]');if(btn&&!btn.hidden&&gashaCanHover&&btn.matches(':hover'))stampPrompt.holdHover(btn.dataset.stampGo,now);else stampPrompt.hover(hoverPoint&&canEnter&&!overGasha&&!overTrain&&rideRef.current!=='jetpack'?characterRay:null,now);}
      {const cb=uiElement<HTMLButtonElement>('[data-cafe-go]');if(cb&&!cb.hidden&&gashaCanHover&&cb.matches(':hover'))cafePrompt.holdHover(now);else cafePrompt.hover(hoverPoint&&canEnter&&!overGasha&&!overTrain&&stampPrompt.hovered===null&&rideRef.current!=='jetpack'?characterRay:null,now);}/* the Café by the Sea */const overStamp=stampPrompt.hovered!==null||overTrain||cafePrompt.hovered;if(cafePrompt.hovered&&!cafeHovered)sound.sceneHover(false);cafeHovered=cafePrompt.hovered;if(overStamp){if(!stampHovered)sound.sceneHover(false);buildingHoverUntil=0;}stampHovered=overStamp;// a station house (stamps)
      const overMuseum=!!(hoverPoint&&canEnter&&rideRef.current!=='jetpack'&&!overGasha&&!overStamp&&pointsAtMuseum());
      if(overMuseum&&!museumHovered)sound.sceneHover(rideRef.current==='jetpack');museumHovered=overMuseum;
      const overShop=!!(hoverPoint&&canEnter&&rideRef.current!=='jetpack'&&!overGasha&&!overStamp&&pointsAtShop());
      if(overShop&&!shopHovered)sound.sceneHover(rideRef.current==='jetpack');shopHovered=overShop;
      const buildingHover=!!hoverPoint&&canEnter&&rideRef.current!=='jetpack'&&!overGasha&&!overStamp,overStore=false,overArcade=buildingHover&&pointsAtArcade(),overCoaches=buildingHover&&pointsAtCoaches(),overKonbiniMain=buildingHover&&pointsAtKonbini('main'),overKonbiniCay=buildingHover&&pointsAtKonbini('cay');
      if(overStore&&!storeHovered||overArcade&&!arcadeHovered||overCoaches&&!coachesHovered)sound.sceneHover(rideRef.current==='jetpack');storeHovered=overStore;arcadeHovered=overArcade;coachesHovered=overCoaches;
      const hoveredBuilding=overStore?'store':overArcade?'arcade':overCoaches?'coaches':overMuseum?'museum':overShop?'shop':overKonbiniMain?'konbini':overKonbiniCay?'caykonbini':'';if(hoveredBuilding){buildingHoverKind=hoveredBuilding;buildingHoverUntil=now+450;}
      const buildingTargets=[{index:0,kind:'arcade',x:103,z:-53,active:overArcade||nearArcade||flightNear(world.arcadeBounds)},{index:1,kind:'coaches',x:161,z:-37,active:overCoaches||nearCoaches||flightNear(world.coachesBounds)},{index:2,kind:'museum',x:168,z:186,active:overMuseum||nearMuseum||flightNear(world.museumBounds)},{index:3,kind:'konbini',x:KONBINI_BUILDINGS.main.x,z:KONBINI_BUILDINGS.main.z,active:overKonbiniMain||nearKonbiniMain||flightNear(konbiniBounds.main)},{index:4,kind:'caykonbini',x:KONBINI_BUILDINGS.cay.x,z:KONBINI_BUILDINGS.cay.z,active:overKonbiniCay||nearKonbiniCay||flightNear(konbiniBounds.cay)},{index:5,kind:'museum',x:168,z:186,active:overMuseum||nearMuseum||flightNear(world.museumBounds)||flightNear(world.museumWingBounds)},{index:6,kind:'shop',x:KIT_SHOP.x,z:KIT_SHOP.z,active:overShop||nearShop||flightNear(shopBounds)}];
      const singleBuilding=coarse||viewportW<=600;
      const highlightedBuilding=singleBuilding?buildingTargets.filter(b=>b.active).sort((a,b)=>Math.hypot(location.x-a.x,location.z-a.z)-Math.hypot(location.x-b.x,location.z-b.z))[0]?.kind:undefined;
      const overOf=[overArcade,overCoaches,overMuseum,overKonbiniMain,overKonbiniCay,overMuseum,overShop];// comic highlight state (the shipped glow ignores it): pointed at = hover, in reach / from the air = enter
      for(const b of buildingTargets)buildingEffects[b.index].glow.update(b.active&&(!singleBuilding||b.kind===highlightedBuilding),dt,reduced||singleBuilding&&b.kind!==highlightedBuilding,overOf[b.index]?'hover':'enter');

      let hoveredNpc=hoverPoint&&canEnter&&!hovering?(islandNpcs.pick(characterRay)??coachPractice.pick(characterRay)??volleyballGame.pick(characterRay)):null;
      if(!hoveredNpc&&hoverPoint&&canEnter&&!hovering&&hoveredNpcId){const last=islandNpcs.entries.find(e=>e.id===hoveredNpcId)??coachPractice.entries.find(e=>e.id===hoveredNpcId)??volleyballGame.entries.find(e=>e.id===hoveredNpcId);if(last&&!ballReactions.get('npc:'+last.id)){const center=new T.Vector3(last.position.x,last.position.y+1,last.position.z);if(characterRay.ray.distanceToPoint(center)<1.1&&bodyReach('npc',last.position,characterRay.ray.origin,'last:'+last.id))hoveredNpc=last.definition;}}
      const hoveredEntry=hoveredNpc?(islandNpcs.entries.find(e=>e.id===hoveredNpc.id)??coachPractice.entries.find(e=>e.id===hoveredNpc.id)??volleyballGame.entries.find(e=>e.id===hoveredNpc.id)):undefined;
      if(hoveredNpc&&hoveredNpc.id!==hoveredNpcId)sound.sceneHover(rideRef.current==='jetpack');hoveredNpcId=hoveredNpc?.id??null;
      npcHover.update(hoveredEntry?{id:hoveredEntry.id,...hoveredEntry.position}:null,dt,reduced);
      renderer.domElement.style.cursor=hovering||hoveredNpc||overStore||overArcade||overCoaches||overMuseum||overShop||overKonbiniMain||overKonbiniCay||overGasha?'pointer':'';
      characterGlow.update(hovering,dt,reduced);
      player.root.scale.set(1+squash*.65,1-squash*.82,1+squash*.65);vehicle.root.scale.setScalar(1.12);
      // Hop landing: the rider crouches into the landing and rises, the ride's body squashes on its springs (a damped bounce,
      // ~0.5 s; bigger for a harder landing). A little stretch while in the air.
      {hopAge+=active?dt:0;const sq=hopAge<.9?hopSquash*Math.exp(-hopAge*7)*Math.cos(hopAge*15)*(reduced?.4:1):0,air=rooftop.state.air&&!reduced?.04:0;
       if(sq||air){player.root.scale.x*=1+.08*sq;player.root.scale.z*=1+.08*sq;player.root.scale.y*=1-.16*sq+air;player.root.position.y-=.1*sq;if(rideRef.current!=='walk'&&rideRef.current!=='jetpack'){vehicle.root.scale.y*=1-.12*sq;/* squashes about its tyres' contact: no drop into the ground (Oct 23 2026) */}}}player.root.rotation.z=streetTraffic.rider.index>=0?streetTraffic.cars[streetTraffic.rider.index].group.rotation.z:0;
      if(crash>0&&!reduced){player.root.rotation.z=Math.sin(elapsed*5)*.15*(1-squash);player.root.rotation.x+=Math.cos(elapsed*4)*.1*(1-squash);}
      if(Number.isFinite(spinCrashAge)&&crash>0){player.root.rotation.z+=squash*.8;if(rideRef.current!=='walk')player.root.position.x+=Math.cos(player.root.rotation.y)*squash*.65;}
      fieldBump.pose(player.root,active?dt:0,reduced);
      // Roof riding: the wobbly surfer landing (arms-out sways, a stumble back, ~1 s, stronger the faster the train), then a gentle sway
      // with the car's roll on curves. None with reduced motion.
      if(roofRide.k>=0)player.root.rotation.y=roofPt.yaw;
      if(roofRide.k>=0&&!reduced){const a=roofRide.age,v=world.trainRun?world.trainRun.states[roofRide.k].v:0,kk=Math.min(1.5,.5+v/10);
        if(a<1.2){player.root.rotation.z+=Math.sin(a*13)*.3*Math.exp(-a*3)*kk;player.root.rotation.x-=.25*Math.exp(-a*5)*kk*Math.cos(roofRide.yaw);}
        player.root.rotation.z+=roofRide.roll*5+Math.sin(elapsed*2.1)*.025*Math.min(1,v/6);}
      zipline.pose(player.root,active?blend:1,active?dt:0,reduced);if(zipline.active||trainRide.active||roofRide.k>=0||roofRide.hop){ring.visible=false;ball.visible=false;}// on the zipline: the rider hangs from the cable
      vehicle.setCrash(crash*collapse);
      splat.visible=crash>0&&!fieldMenu.current;
      if(splat.visible){const progress=1-crash;splat.position.set(location.x,groundY+.04,location.z);splat.scale.setScalar(1+progress*3);splatMaterial.opacity=(1-progress)*.65;}

      const wallSplat=rampMotion.state.phase==='splat';
      dizzyStars.visible=(crash>0||wallSplat||tunnelDizzy>0)&&!fieldMenu.current;
      if(dizzyStars.visible){
        dizzyStars.position.set(visualLocation.x,groundY+(wallSplat?rampMotion.state.lift:0)+2*(1-squash*.82)+.55,visualLocation.z);
        dizzyStars.scale.setScalar(wallSplat?1:Math.min(1,Math.max(rooftop.state.recovery,tunnelDizzy)/.4));
        dizzyStars.children.forEach((star,i)=>{const a=(reduced?0:elapsed*3.5)+i*Math.PI*2/5;star.position.set(Math.cos(a)*.9,reduced?0:Math.sin(a*2)*.12,Math.sin(a)*.65);star.quaternion.copy(camera.quaternion);});
      }
      const bob=flightPose?.bob??0;
      player.root.rotation.z+=flightPose?.roll??0;vehicle.root.rotation.z=flightPose?.roll??0;player.root.rotation.x+=flightPose?.pitch??0;vehicle.root.rotation.x+=flightPose?.pitch??0;player.root.position.y+=bob;vehicle.root.position.y+=bob;
      const bikeSway=crash>0||rooftop.state.falling||rampMotion.state.phase==='air'||wallSplat?0:(player.bikeRoll+player.rideTurnRoll)*(rideTricks.state.active?.3:1);
      rideRoll=T.MathUtils.damp(rideRoll,slopeRoll,8,active?dt:0);player.root.rotation.z+=bikeSway+rideRoll;vehicle.root.rotation.z+=bikeSway+rideRoll;
      if(rideRef.current==='walk'&&(walkBall.state.mode==='charging'||walkBall.state.mode==='windup')){
        const back=walkBall.state.mode==='charging'?T.MathUtils.smoothstep(walkBall.state.age,.18,.65):T.MathUtils.smoothstep(walkBall.state.charge*1.8,0,.47)*(1-T.MathUtils.smoothstep(walkBall.state.age,0,SHOT_WINDUP*.55));
        const x=player.root.position.x-Math.sin(player.root.rotation.y)*back*1.1,z=player.root.position.z-Math.cos(player.root.rotation.y)*back*1.1;
        if(rooftop.canLand(x,z)&&Math.abs(rooftop.surface(x,z)-groundY)<.35){player.root.position.x=x;player.root.position.z=z;}
      }
      // Kick the tree: two steps back from the set ball, then in to strike it (a visual offset, like the charged shot's step back).
      if(jobFrame.back&&rideRef.current==='walk'){const x=player.root.position.x-Math.sin(player.root.rotation.y)*jobFrame.back,z=player.root.position.z-Math.cos(player.root.rotation.y)*jobFrame.back;
        if(rooftop.canLand(x,z)&&Math.abs(rooftop.surface(x,z)-groundY)<.35){player.root.position.x=x;player.root.position.z=z;}}
      if(jobFrame.lean&&rideRef.current==='walk'){player.root.position.x+=Math.sin(player.root.rotation.y)*jobFrame.lean;player.root.position.z+=Math.cos(player.root.rotation.y)*jobFrame.lean;}// the tree shake's hands-on lean (visual)
      if(digging)digging.update(dt,location.x,location.z,player.root.rotation.y,active&&!handsAway()&&!rooftop.state.falling&&!rooftop.state.air);// ?hands=1: marks, shovel, the dig
      if(jobs.holding&&(rideRef.current==='walk'||jobs.swarmJob)){player.handPositions(jobHandL,jobHandR);jobs.holdProps(jobHandL,jobHandR,player.root.rotation.y);}
      const showLanding=rideRef.current==='jetpack'&&!fieldMenu.current&&!lessonRef.current;
      const overPickup=streetTraffic.updateLandingIndicator(location.x,location.z,showLanding,elapsed,reduced,truckLanding);
      if(showLanding&&!overPickup){
        previewAge+=dt;
        if(jetActions.state.phase!=='parachute')chuteV.lx=NaN;
        if(roofLanding>=0&&world.trainRun){world.trainRun.standAt(roofLanding,roofLand.x,roofLand.u,0,ringPt,undefined,roofY(roofLand.x));roofPreview.x=ringPt.x;roofPreview.z=ringPt.z;landingPreview=roofPreview;}// easing down onto a roof (Land): the ring stays on that roof spot, riding with the train
        else if(world.trainRun?.roofAt(location.x,location.z,roofO,.1)){roofPreview.x=location.x;roofPreview.z=location.z;landingPreview=roofPreview;}// over a moving train's roof: Land would put me on the roof spot under me
        else if(jetActions.state.phase==='parachute'&&jetActions.state.target)landingPreview=chuteRoof(dt)?roofPreview:jetActions.state.target;// the canopy's glide + sink meets a passing roof first: the ring on that roof spot
        else if(flight.landing)landingPreview=flight.landing;
        else if(rooftop.canLand(location.x,location.z,Infinity)){landingPreview={x:location.x,z:location.z};previewX=location.x;previewZ=location.z;}
        else if(previewAge>=.12&&(!landingPreview||Math.hypot(location.x-previewX,location.z-previewZ)>PARACHUTE_REAIM_METRES||previewAge>=PARACHUTE_REAIM_SECONDS&&Math.hypot(location.x-previewX,location.z-previewZ)>.3)){// same re-aim budget as the parachute (findLanding scans far rings over open sea)
          /* over the sea a landing drops in where you are (above): no ring on the beach to steer for (Oct 15 2026) */landingPreview=canSplashDown(location.x,location.z)?null:rooftop.findLanding(location.x,location.z);previewX=location.x;previewZ=location.z;previewAge=0;}
        const cover=coinHunt.manholeTarget();if(cover)landingPreview=cover;// right over an unopened manhole: target its cover
      }
      landingMarker.update(landingPreview,flight.height,skySurface,showLanding&&!overPickup,elapsed,reduced,showLanding&&!overPickup&&coinHunt.manholeTarget()?3.2:1);// the same ring, sized to sit around a manhole's rim
      if(streetTraffic.rider.index>=0&&!reduced&&streetTraffic.rider.landingAge<.85){const age=streetTraffic.rider.landingAge,settle=Math.exp(-age*5),compress=Math.sin(Math.min(1,age/.3)*Math.PI)*.18;player.root.scale.y*=1-compress;player.root.scale.x*=1+compress*.2;player.root.rotation.z+=Math.sin(age*20)*settle*.1;player.root.position.y+=Math.sin(age*16)*settle*.06;}
      boundaryFeedback.update(active?dt:0,reduced,camera);stadiumFlight.update(active?dt:0,reduced);boundaryFeedback.root.visible=!fieldMenu.current;
      applyRoofJumpPose(rooftop.jump,rideRef.current,reduced,player.root,vehicle.root);
      /* FEET-1 (Dec 22 2026): on a slope each boot on the floor under it (lib/town/footSlope.ts); not while something else owns the legs */rooftop.hooks.feet?.(active?dt:0,player.root,groundY,rideRef.current==='walk'&&emoteFx.kind<0&&!moveFx.s&&walkBall.state.mode!=='juggle'&&!water.inWater&&!stadiumSit.seat&&!cafeSeat.seat&&!trainRide.active&&!onLadder);
      player.root.position.y+=trickPose.lift;vehicle.root.position.y+=trickPose.lift;player.root.rotation.x+=trickPose.pitch;vehicle.root.rotation.x+=trickPose.pitch;player.root.rotation.y+=trickPose.yaw;vehicle.root.rotation.y+=trickPose.yaw;player.root.rotation.z+=trickPose.roll;vehicle.root.rotation.z+=trickPose.roll;
      if(rideScript.on&&!reduced){/* ride emote v2: the in-place trick (lib/town/rideEmotes.ts): pitch about its axle, yaw about its wheel, hops; the vehicle alone for a tail-whip */const p=rideScript.pose,o=trickRootOffset(p,player.root.rotation.y,rideScript.off);player.root.position.x+=o.x;player.root.position.z+=o.z;player.root.position.y+=o.y+p[RT.RLIFT];vehicle.root.position.x+=o.x;vehicle.root.position.z+=o.z;vehicle.root.position.y+=o.y;player.root.rotation.x+=p[RT.PITCH];vehicle.root.rotation.x+=p[RT.PITCH];player.root.rotation.z+=p[RT.ROLL];vehicle.root.rotation.z+=p[RT.ROLL];player.root.rotation.y+=p[RT.YAW];vehicle.root.rotation.y+=p[RT.YAW]+p[RT.VYAW];}
      if(ctxOn()&&!reduced){/* emote flourish (lib/town/emoteContexts.ts): visual only, gone with the emote */const cs=ctxFx.script!;flourishAt(cs.emote,emoteFx.age,emoteFx.dur,flour,ctxFx.side);player.root.position.y+=flour.lift;vehicle.root.position.y+=flour.lift;player.root.rotation.x+=flour.pitch;vehicle.root.rotation.x+=flour.pitch;player.root.rotation.z+=flour.roll;vehicle.root.rotation.z+=flour.roll;
        if(flour.ripple>0&&cs.ctx==='swim'&&elapsed-ctxFx.rip>.35){ctxFx.rip=elapsed;swimFx.ring(location.x,location.z,1.7,.9,1);swimFx.ring(location.x+Math.sin(player.root.rotation.y)*.4,location.z+Math.cos(player.root.rotation.y)*.4,1.1,.7,1);}
        else if(flour.ripple>0&&cs.ctx==='fly'&&elapsed-ctxFx.rip>.35){ctxFx.rip=elapsed;emoteBubbles.spark(location.x+Math.sin(player.root.rotation.y)*.5,player.root.position.y+2.1,location.z+Math.cos(player.root.rotation.y)*.5);}/* the glowing star / comet: one sparkle ring (no allocation) */}
      if(wallSplat){const yaw=rampMotion.state.ramp!.yaw,flatten=reduced?.55:.2;player.root.rotation.set(0,yaw,0,'YXZ');player.root.scale.set(1.28,1.1,flatten);player.root.position.x+=Math.sin(yaw)*.6;player.root.position.z+=Math.cos(yaw)*.6;vehicle.root.rotation.set(.3,yaw,.55,'YXZ');vehicle.root.position.y=groundY+Math.max(0,rampMotion.state.lift-.8);}
      applyJetTwist(jetTwistFrame);// lib/town/frame/jetTwist.ts: the blast / dash spin
      const arrivalScale=characterArrival.update(dt,visualLocation.x,groundY,visualLocation.z,reduced||suppressInitialArrival,!fieldMenu.current&&!lessonRef.current);if(suppressInitialArrival&&characterArrival.getState().done)suppressInitialArrival=false;
      player.root.scale.multiplyScalar(arrivalScale);vehicle.root.scale.multiplyScalar(arrivalScale);
      // Falls with bean bodies (lane F): keep a squashed or knocked-over body on the ground, and show the fall on the face.
      if(crash>0)player.root.position.y+=knockdownLift(player.root,groundY);
      knockFace.update(active?dt:0,rooftop.state.falling||jetActions.state.phase==='fall',crash>0||wallSplat||water.state.dazed>0);
      vehicle.syncArmor(player.root,rideRef.current==='jetpack'&&!['parachute','fall'].includes(jetActions.state.phase));
      backpack.update(active?dt:0,rideRef.current,customizationRef.current.jetpack,jetActions.state.phase!=='parachute'&&jetActions.state.phase!=='fall',flightPose?.thrust??1,Math.hypot(velocity.x,velocity.z),water.pose.w,reduced);
      craterEffect.update(active?dt:0,reduced);if(fieldMenu.current)craterEffect.root.visible=false;
      landingDust.update(active?dt:0);// kick-react3: never called before, so a triggered puff (touchdown, fence / prop hit) never animated: its 24 instances stayed at the world origin, shown for the rest of the session
      jetpackBreakup.update(active?dt:0,skySurface,!fieldMenu.current);
      sonicBurst.root.visible=!fieldMenu.current;sonicBurst.update(active?dt:0,reduced);
      parachuteTrail.root.visible=!fieldMenu.current;parachuteTrail.update(visualLocation.x,groundY,visualLocation.z,player.root.rotation.y,active?dt:0,jetActions.state.phase==='parachute',reduced);if(fieldMenu.current)parachuteTrail.root.visible=false;
      parachute.root.visible=!fieldMenu.current;parachute.update(visualLocation.x,groundY,visualLocation.z,player.root.rotation.y,jetActions.state.phase==='parachute',jetActions.state.age,active?dt:0,rooftop.surface(visualLocation.x,visualLocation.z,Infinity),reduced,jetActions.state.phase==='fall');

      if(jetActions.state.phase==='parachute'){player.handPositions(leftHand,rightHand);parachute.attachHands(leftHand,rightHand,vehicle.harnessAnchor);}
      jetExhaust.update(visualLocation.x,groundY+bob,visualLocation.z,player.root.rotation.y,drawnGround(visualLocation.x,visualLocation.z),active?dt:0,vehicle.root.visible&&rideRef.current==='jetpack'&&customizationRef.current.jetpack==='classic'&&active,flight.takeoffTime<1.05||Boolean(flight.landing)||['charge','blast','dash'].includes(jetActions.state.phase),reduced);
      flightTrail.root.visible=!fieldMenu.current;flightTrail.update(visualLocation.x,groundY+bob,visualLocation.z,flightHeading,Math.hypot(velocity.x,velocity.z),active?dt:0,customizationRef.current.jetpack,vehicle.root.visible&&rideRef.current==='jetpack'&&customizationRef.current.jetpack!=='classic'&&active&&!['parachute','fall'].includes(jetActions.state.phase),['dash','blast'].includes(jetActions.state.phase),reduced,jetActions.state.phase==='blast');
      rideTrail.update(visualLocation.x,groundY,visualLocation.z,player.root.rotation.y,Math.hypot(velocity.x,velocity.z),active?dt:0,vehicle.root.visible&&rideRef.current!=='walk'&&rideRef.current!=='jetpack'&&active&&!fieldMenu.current&&rampMotion.state.phase!=='air'&&!trainRide.active,reduced,groundVariant,rideTricks.state.active||rampMotion.state.phase==='climb'||rideScript.on&&rideScript.pose[RT.PUFF]>0/* exhaust puffs / burnout smoke */);
      islandNpcs.root.visible=!fieldMenu.current&&!lessonRef.current;
      emoteStep(active?dt:0);moveStep(active?dt:0,!active);
      if(emoteNpc&&emoteNpc.ix&&emoteNpc.ix.s.counter){const ln=keepUpLine(emoteNpc.ix.age,emoteNpc.ix.s.seconds,ixText.start);if(ln!==ixText.line){ixText.line=ln;emoteBubbles.showText(ln,.62,emoteNpc.position.x,emoteNpc.position.y+2.6,emoteNpc.position.z);}}
      if(emoteBubbles.textActive()){const v=refuse.id?volleyballGame.entries.find(q=>q.id===refuse.id):undefined;if(v)emoteBubbles.followText(v.position.x,v.position.y+2.5,v.position.z);else if(emoteNpc)emoteBubbles.followText(emoteNpc.position.x,emoteNpc.position.y+2.6,emoteNpc.position.z);}else refuse.id='';
      if(emoteBubbles.active(0)){const me=player.root.position;emoteBubbles.follow(0,me.x,bubbleY(me.x,me.y+2.7,me.z),me.z);}
      {const bn=emoteNpc??moveFx.npc;if(bn&&emoteBubbles.active(1))emoteBubbles.follow(1,bn.position.x,bubbleY(bn.position.x,bn.position.y+2.9*bn.rig.profileScale,bn.position.z),bn.position.z);}
      {/* ambient NPC chatter: near (slow walk / scooter / bike / moped within 5 m), social-pair banter, rare idle; off in lessons, menus, chat, match */const rm=rideRef.current;chatIn.x=location.x;chatIn.y=player.root.position.y;chatIn.z=location.z;chatIn.speed=Math.hypot(velocity.x,velocity.z);
       chatIn.canTrigger=(rm==='walk'||rm==='scooter'||rm==='bike'||rm==='moped')&&!isFlying(rm,jetActions.state.phase)&&!water.inWater&&!water.swimming&&!dive.diving&&!animalRides.riding&&!zipline.active;
       chatIn.blocked=!active||!!SAND.i||!islandNpcs.root.visible||!!lessonRef.current||!!learningFormat.current||!!fieldSession.current||fieldMenu.current||moveUiOpen.current||liveKnockout.joined||liveJoin.joined||jobFrame!==NO_JOB_FRAME||trainRide.active;/* AAA audit: no thought bubbles over the ride camera (a platform islander's bubble filled the phone screen) */chatIn.quiet=emoteFx.kind>=0||emoteBubbles.textActive();chatIn.tier=heat.tier;chatIn.saver=heat.saver;chatView.stale=true;
       npcChatter.step(dt,chatIn,islandNpcs.entries,chatOnScreen,chatterOut);for(let i=0;i<chatterOut.n;i++){const c=chatterOut.cmds[i];if(c.op==='show')chatterBubbles.show(c.slot,c.text,c.seconds,npcChatter.slots[c.slot]?.kind==='banter'?'speech':'thought');/* comic look: thoughts in a cloud, banter in a speech balloon */else chatterBubbles.hide(c.slot);}
       for(let i=0;i<npcChatter.slots.length;i++){const sl=npcChatter.slots[i],sp=sl.speaker as (typeof islandNpcs.entries)[number]|null;if(sl.on&&sp)chatterBubbles.follow(i,sp.position.x,sp.position.y+(sp.label.visible?2.5*sp.rig.profileScale+.62:2.75*sp.rig.profileScale),sp.position.z);}/* QA Nov 14 2026: with the name tag up (2.5 m, 1.09 m tall) the bubble sat over it (Tama on her lounger); it now starts just above the tag */
       chatterBubbles.update(active?dt:0,reduced,camera);}
      emoteBubbles.update(active?dt:0,reduced);if(knockWords.alive)knockWords.update(active?dt:0);
      if(party){const tid=islandNpcs.taggedId;let tagged=null;if(tid)for(const e of islandNpcs.entries)if(e.id===tid){tagged=e;break;}party.avoidLabelsNear(tagged?.position.x??0,tagged?.position.y??0,tagged?.position.z??0,!!tagged);}/* friends' tags never cover the shown townsperson's label (remoteAvatars.avoidLabelsNear) */
      party?.update(active?dt:0,performance.now(),camera);{const rk=rideRef.current,me=(rk==='scooter'||rk==='bike'||rk==='moped')&&vehicle.root.visible&&active&&!fieldMenu.current&&rampMotion.state.phase!=='air'&&!rooftop.state.air,fr=party?.riders??null;/* the ride splash: nothing at all unless someone rides or a drop is still in the air */
        if(me||fr||rideSplash.alive){rideSplash.begin(active?dt:0,rideSplashMode(heat.tier,heat.saver,reduced));
          if(me){const yaw=player.root.rotation.y,sp=Math.hypot(velocity.x,velocity.z),wet=rideSplash.rider(0,visualLocation.x,groundY,visualLocation.z,yaw,sp);if(rideSplash.soundDue(wet))document.dispatchEvent(new CustomEvent('fi2-job-cue',{detail:SPLASH_SOUND}));
            let dy=yaw-sandYaw;dy-=Math.round(dy/(Math.PI*2))*Math.PI*2;const fdt=active&&dt>0?dt:0,turn=fdt?dy/fdt:0,brake=fdt?(sandSpeed-sp)/fdt:0;sandYaw=yaw;sandSpeed=sp;
            if(wet<=.02&&sandEase.out.on)rideSplash.sand(0,visualLocation.x,groundY,visualLocation.z,yaw,sp,sandSprayStrength(sp,turn,brake));}/* sand grains behind the rear wheel (rideSand.ts): more on turns and braking */
          if(fr){const n=nearestRiders(fr,visualLocation.x,visualLocation.z,RIDE_SPLASH.friends,splashNear,splashDist);for(let i=0;i<n;i++){const j=splashNear[i],fs=sandFriends[i];if(rideSplash.rider(1+i,fr.x[j],fr.y[j],fr.z[j],fr.yaw[j],fr.speed[j])<=.02&&fs&&fs.step(0,fr.x[j],fr.z[j]).on)rideSplash.sand(1+i,fr.x[j],fr.y[j],fr.z[j],fr.yaw[j],fr.speed[j],sandSprayStrength(fr.speed[j],0,0));}}
          rideSplash.end();}}
      {const bs=walkBall.state;if(shoreFoam.update(active&&!s2In()?dt:0/* stadium-land-b L3: paused inside the new bowl (always 'away' with lag_stadium2 off) */,shoreFoamMode(heat.tier,heat.saver,reduced),visualLocation.x,groundY+standDrop,visualLocation.z,Math.hypot(velocity.x,velocity.z),player.root.rotation.y,bs.x,bs.y,bs.z,Math.hypot(bs.vx,bs.vz),ball.visible,Math.hypot(camera.position.x-visualLocation.x,camera.position.z-visualLocation.z)))ballEffects.splash(bs.x,WATER_LEVEL,bs.z);}/* one pooled splash when the ball drops into the swash */
      if(!s2In()){const bs=walkBall.state;pondLife.update(active?dt:0,{swimming:water.swimming&&rideRef.current==='walk',x:visualLocation.x,z:visualLocation.z,speed:Math.hypot(velocity.x,velocity.z),onGround:overLand(groundY)<.05&&rideRef.current!=='jetpack',ballX:bs.x,ballY:bs.y,ballZ:bs.z,ballOn:ball.visible,shown:world.westShown,mode:reduced||heat.staticAmbience?2:waterFxOn()?0:1,
        y:groundY,heading:player.root.rotation.y,riding:rideRef.current!=='walk'&&rideRef.current!=='jetpack',reduced,calm:rideRef.current==='walk'&&overLand(groundY)<.05&&Math.hypot(velocity.x,velocity.z)<POND_NET.calmSpeed,ballWet:bs.pondSkipsLeft>=0&&(bs.mode==='shot'||bs.mode==='drop')});if(party){remotePond.begin(active?dt:0,reduced||heat.staticAmbience?2:waterFxOn()?0:1,reduced);if(pondLife.active)party.eachDrawn(remotePond.member);remotePond.end();}}/* Stadium Park pond: koi, dragonflies, wading / ball splashes (only near it) */
      if(meTumble.age>=0)stepTumble(meTumble,active?dt:0,Math.hypot(input.current.x,input.current.z)>.1);/* my knock-over tumble: steering skips to the get-up (no input lock) */
      if(f60?.ip)f60.ip.restore(ipR());/* ROUND 2 fps60_ip: roots back on their simulation state */
      if(f60Npc(active?heldDt:0))islandNpcs.update(f60NpcDt/* lag_fps60 split rate: = active?heldDt:0 when off */,elapsed,reduced,{x:visualLocation.x,y:groundY,z:visualLocation.z},!active||!islandNpcs.root.visible,!coarse&&viewportW>600,hoveredNpcId,camera,(rideRef.current==='jetpack'&&overLand(flight.height)>1.2)||vending.focused!==null||stadiumSit.seated||trainRide.active/* owner Nov 24 2026: no islander tags while riding the train */||boardPromptShown/* POLISH 4 (shot 69): a station islander's tag sat under the Board button: none while Board shows (Board > Talk) *//* the low stand view (QA Nov 14 2026: a bench coach's tag sat huge and clipped over the pitch) */||emoteCam.active||keepUpBusy.current||liveJoin.joined/* joined a live match (data-live-join): no townsfolk name tag over the pitch (Lua floated above the beach court); back on Leave */);fieldBump.applyNpcNudges();if(f60?.ip)f60.ip.after(ipR(),f60.gov.on&&f60.split&&!f60.npc60,f60.stepped);/* ROUND 2 fps60_ip: drawn half way between the last two 30 Hz states on the step frame */
      {const fx=waterFxOn(),si=npcRippleIn;for(let i=0;i<npcRipples.length;i++){const e=islandNpcs.swimmers[i],s=e.swim!;si.on=active&&e.rig.root.visible&&e.distance<NPC_SWIM.ripples&&Math.abs(s.x-location.x)+Math.abs(s.z-location.z)<NPC_SWIM.ripples*1.42;/* e.distance goes stale once the islander is culled (Nov 17 2026: a floater 180 m away kept the sea's ring block live) */si.kind=s.kind;si.phase=s.phase;si.effort=s.effort;si.x=s.x;si.z=s.z;si.yaw=s.yaw;si.mode=reduced?2:fx?0:1;npcRipples[i].update(active?heldDt:0,si);}}
      // Swim wake + ring uniforms (swimFx.ts, Nov 17 2026): the V wake follows the crawling player at the sea surface on tiers 0-1 (the decorative
      // gate waterFxOn: off with reduced motion, heat tier 2+, the slow governor and Battery saver, where one lite or static ring stays); the rings age here every frame.
      {const p=water.pose,yaw=player.root.rotation.y,on=water.state.phase==='swim'&&!animalRides.riding&&!waterProbe.pond&&(p.under??0)<.05&&p.kind==='crawl'&&waterFxOn()&&!heat.saver;
       swimFx.wake(active?dt:0,on,location.x-Math.sin(yaw)*.3,location.z-Math.cos(yaw)*.3,Math.hypot(velocity.x,velocity.z)/SEA_SWIM_SPEED,p.fast);
       // The contact collar: a small foam ring where the hips lie in the water, on every tier (one uniform; it lifts a little on each stroke).
       {const surf=water.state.phase==='swim'&&!animalRides.riding&&!waterProbe.pond&&(p.under??0)<.05,back=p.kind==='crawl'?.62:.05;/* crawling: round the kicking feet, never a ring ahead of the swimmer */
        swimFx.collar(active?dt:0,surf,location.x-Math.sin(yaw)*back,location.z-Math.cos(yaw)*back,reduced||heat.staticAmbience?.75:.72+.28*Math.abs(Math.sin(p.phase)));}
       swimFocus.x=location.x;swimFocus.z=location.z;swimFx.update(active?dt:0,water.state.phase==='swim'&&!waterProbe.pond?swimFocus:null);}
      const hudTick=now-lastHud>(stadiumSit.hot?HOT_HUD_MS:150);
      /* lastspot: a safe ground point = walking or a ride on the ground (not the jetpack / the air / a fall), dry land clear of colliders (r 0.5), off the railway + platforms, not in a match / lesson / seat / truck / train / zipline / tunnel / animal ride / travel hold; anything else keeps the last one (tested only when the player moved) */
      if(hudTick&&(location.x!==lastSpotX||location.z!==lastSpotZ)){const lx=location.x,lz=location.z;lastSpotX=lx;lastSpotZ=lz;let safe=false;try{safe=rideRef.current!=='jetpack'&&!flight.landing&&!travel.current&&!lessonRef.current&&!fieldSession.current&&!fieldMenu.current&&!liveJoin.joined&&!liveKnockout.joined&&!stadiumSit.seated&&streetTraffic.rider.index<0&&!tunnelWalk.state.active&&!CV?.here&&!zipline.active&&!trainRide.active&&!dive.diving&&!water.inWater&&!animalRides.riding&&!rooftop.state.falling&&!rooftop.state.air&&Math.abs(player.root.position.y-fieldSurfaceHeight(lx,lz))<.3&&waterDepthAt(lx,lz)===0&&!groundBlocked(lx,lz,ballObstacleGrid.query(lx,lz,3),.5)&&!trackPushOut(lx,lz,.5);}catch{safe=false;}lastSpotSaver.offer(safe?{x:lx,z:lz,yaw:player.root.rotation.y}:null);}
      else if(hudTick)lastSpotSaver.offer(null);// in the stadium bowl the Sit prompt joins the arbiter within ~50 ms
      if(hudTick)waterStore.set({inWater:water.inWater,swimming:water.swimming,diving:water.diveActive,diveOk:water.canDive()||!!SAND.d?.(true),flyOk:fuelStore.canUse('jetpack')&&!CV?.here,dropIn:rideRef.current==='jetpack'&&jetActions.state.phase==='idle'&&!flight.landing&&!pendingRide.current&&flight.takeoffTime>=1.05&&streetTraffic.rider.index<0&&canSplashDown(location.x,location.z),riding:animalRides.riding});
      if(hudTick){const visitor={x:visualLocation.x,y:groundY,z:visualLocation.z};const next=keepUpBusy.current||liveJoin.joined/* playing: the people by the touchline wait */?null:trainRide.active?(!trainTalkView(trainRide.view)?trainTalk.candidate(camera,-1,false,0,0,false)/* owner shot 80: outside views, no Talk */:trainRide.standing&&kenjiFig.at.k===trainRide.train&&trainRide.spot.u>KENJI_TALK_U?trainTalk.offerOther(kenjiFig.npc(),kenjiFig.at,2.05*KENJI_SCALE,camera)/* shot 81: his tag is the Talk control */:trainTalk.candidate(camera,trainRide.train,trainRide.standing,location.x,location.z,!!(trainRideStore.get().canGetOff||trainRideStore.get().exitTo))/* train-talk: close / aimed only, no labels */):/* owner Nov 24 2026: no Talk to passengers or islanders while riding (distracting); only Conductor Kenji, right at the cab partition */[islandNpcs.root.visible?islandNpcs.nearest(visitor):null,coachPractice.nearest(visitor),volleyballGame.nearest(visitor)].filter((npc):npc is NpcDefinition=>npc!==null).sort((a,b)=>Math.hypot(a.x-visitor.x,a.z-visitor.z)-Math.hypot(b.x-visitor.x,b.z-visitor.z))[0]??null;if(next?.id!==nearbyNpcRef.current?.id){nearbyNpcRef.current=next;setNearbyNpc(next);}}
      npcs.forEach((rig,i)=>{
        rig.root.visible=Boolean(lessonRef.current);if(!lessonRef.current)return;
        if(lessonRef.current&&i<2){const phase=lessonRef.current,live=phase==='aim'||phase==='passing'||phase==='replay',point=i===0?PASSER:lessonDefender;
          // Passer: wind-up and strike on the pass (kick contact = release). Marker: ready stance while the pass is on.
          rig.update(point.x,point.z,dt,elapsed,reduced,!live?undefined:i===0?{facing:passerFacing,kick:passerKick,actionKind:'pass'}:{ready:1,lookX:orb.x,lookZ:orb.z});rig.root.position.y=drawnGround(point.x,point.z);return;}
        const center=i<3?15:-38,angle=elapsed*.22+i*2.1;rig.update(10+Math.sin(angle)*4+(i%2),center+Math.cos(angle)*7,dt,elapsed,reduced);});
      guide.visible=receiveRing.visible=Boolean(lessonRef.current)&&!aimLine.visible&&lessonRef.current!=='passing'&&lessonRef.current!=='replay';
      if(threatRing.visible&&lessonRef.current==='aim')threatRing.position.set(lessonDefender.x,.15+fieldSurfaceHeight(lessonDefender.x,lessonDefender.z),lessonDefender.z);
      if(lessonRef.current){const lane=passingLane(location);guideMaterial.color.set(lane.open?'#b7f1a4':'#f1a06c');const a=guide.geometry.attributes.position.array as Float32Array;a.set([PASSER.x,.16+fieldSurfaceHeight(PASSER.x,PASSER.z),PASSER.z,location.x,.16+groundY,location.z]);guide.geometry.attributes.position.needsUpdate=true;guide.computeLineDistances();receiveRing.position.set(PASSER.x,.14+fieldSurfaceHeight(PASSER.x,PASSER.z),PASSER.z);if(lane.open!==lastLane){lastLane=lane.open;setLaneOpen(lane.open);}}
      const walkingBall=rideRef.current==='walk'&&!lessonRef.current&&!liveKnockout.joined&&!liveJoin.joined&&!trainRide.active;/* riding the Island Line (seated or walking the aisle): no ball, no ball trail or sparkles in the car (owner shot 28) */
      if(walkingBall&&walkBall.state.mode==='attached'&&!jobFrame.ball&&!water.inWater){
        player.dribbleContact(airBallFrom);dribblePlayer.x=visualLocation.x;dribblePlayer.z=visualLocation.z;dribblePlayer.y=groundY+standDrop-(rooftop.state.bf?.6:0)/* ROOF-2: downhill on a roof the ball lies lower than the feet */;dribblePlayer.yaw=player.root.rotation.y;
        walkBall.syncDribble(dribblePlayer,airBallFrom,tunnelWalk.state.active?tunnelFloorSample:rooftop.state.bf??rooftop.surface);/* Nov 27 2026 (owner 169: "when standing the ball is moving"): in the bore the dribble's footprint read the HILL over it (always > 1.1 m up), so the touch shrank to the feet and sprang back every frame: the bore's own floor there */if(tunnelWalk.state.active)boreResolve(walkBall.state);orb.x=walkBall.state.x;orb.z=walkBall.state.z;
      }
      ball.position.set(orb.x,walkingBall?walkBall.state.y:.25+fieldSurfaceHeight(orb.x,orb.z),orb.z);
      /* CONTACT-1: the ball rolls on the drawn ground; in keep-ups it goes with the body (the boot is that much lower); a change between the two in the air is eased */
      if(groundDrop){const m=walkBall.state.mode,held=walkingBall&&(m==='juggle'||m==='wall-juggle'),r=walkingBall?.2:.25,want=tunnelWalk.state.active?0:held?standDrop:ball.position.y-r-drawnY(orb.x,orb.z,ball.position.y-r);if(held!==ballHeld){ballHeld=held;ballEase+=ballDrop-want;}else ballEase*=Math.exp(-10*(active?dt:0));if(Math.abs(ballEase)<1e-4)ballEase=0;ballDrop=want+ballEase;ball.position.y-=ballDrop;}
      if(tunnelWalk.state.active&&!walkingBall)ball.position.y=tunnelWalk.state.height+.25;/* riding in the tunnel: at the rider's feet (the hill's ground is overhead); walking: the ball's own flight (Tunnel ball, Nov 27 2026) */
      if(walkingBall&&jobFrame.ball){ball.position.set(jobFrame.ball.x,jobFrame.ball.y,jobFrame.ball.z);orb.x=jobFrame.ball.x;orb.z=jobFrame.ball.z;}
      if(passOnBall&&walkingBall&&emoteFx.kind>=0){ball.position.set(passOut.x,passOut.y,passOut.z);ball.rotation.x=emoteFx.age*8;}// Pass it / Juggle with me move THE player's ball (no second ball); normal dribble resumes at the feet when it ends
      if(airJuggling){player.ballContact(airJuggleSide,airBallFrom);player.ballContact(airJuggleSide===1?-1:1,airBallTo);ball.position.lerpVectors(airBallFrom,airBallTo,airJugglePhase);ball.position.y+=.19+4*airJugglePhase*(1-airJugglePhase)*(reduced?.3:.7);ball.rotation.x+=active?dt*4:0;}
      const ballSquash=walkingBall&&!reduced?Math.max(Math.sin(walkBall.state.bounce/.16*Math.PI)*.22,walkBall.state.mode==='attached'?(player.dribblePress??0)*.07:0):0;/* + a sole pressing on the ball (dribbleStop) */ball.scale.set((1+ballSquash)*1.0125,(1-ballSquash)*1.0125,(1+ballSquash)*1.0125);
      ballEffects.root.visible=walkingBall&&!fieldMenu.current&&!zipline.active;ballEffects.update(active?dt:0,ball.position,walkingBall&&(walkBall.state.mode==='shot'&&!walkBall.state.floating||walkBall.state.mode==='wall-juggle'||walkBall.state.mode==='juggle'||walkBall.state.mode==='sky'),reduced,camera,walkBall.state.mode==='shot'&&!walkBall.state.floating?walkBall.state.charge:0,walkBall.state.mode==='charging'?walkBall.state.charge:-1,BALL_COLORS[customizationRef.current.ball],customizationRef.current.ball);
      keepUpBusy.current=rideRef.current==='walk'&&walkBall.state.counted;// no talking during keep-ups: hides the Talk prompt + tags
      {const bs=walkBall.state,sky=walkingBall&&bs.mode==='sky'&&!fieldMenu.current,charge=walkingBall&&bs.counted&&bs.skyWind>0&&bs.mode!=='sky'&&!fieldMenu.current;
       if(skyMark.visible!==(sky||charge))skyMark.visible=sky||charge;
       // Steady ring (owner, Oct 24: "must not vibrate"): no pulse; the point is the locked prediction (moves only on a rebound / new
       // kick). It stays big while the ball rises, then shrinks smoothly and monotonically with the fall (eased by the share of fall
       // TIME left) to exactly the catch radius as the ball touches down.
       if(sky){const s=SKY_MARK_SCALE*(1+.35*skyMarkShrink(bs.vy,bs.y,bs.skyY,bs.skyApexY));skyMark.position.set(bs.skyX,bs.skyY-.2+.04,bs.skyZ);skyMark.scale.set(s,s,1);
        // "Catch now": the ball is coming down and the player stands in the ring → it turns bright green (and the button glows).
        skyMarkMaterial.color.setHex(bs.skyCatch?0x3dff6e:0xff2d2d);skyMarkMaterial.opacity=1;}
       else if(charge){const s=.45+.55*bs.skyWind;skyMark.position.set(visualLocation.x,groundY+.04,visualLocation.z);skyMark.scale.set(s,s,1);skyMarkMaterial.color.setHex(bs.skyWind>=1?0xe53935:0xffb300);skyMarkMaterial.opacity=.75;}
       // The keep-up button: charge ring (--keepup-charge, 1/40 steps) + state idle / charging / full / catch, written on change.
       const btn=uiElement<HTMLElement>('.touch-juggle[data-keepup-button]');
       if(btn){const c=walkingBall&&bs.counted?bs.skyRing:0,q=Math.round(c*40),st=walkingBall&&bs.counted&&bs.skyCatch?'catch':c>=1?'full':c>0?'charging':'';
        if(q!==keepUpCharge){keepUpCharge=q;btn.style.setProperty('--keepup-charge',String(q/40));}if(st!==keepUpState){keepUpState=st;if(st)btn.dataset.keepup=st;else delete btn.dataset.keepup;btn.toggleAttribute("data-keepup-calm",batterySaverOn());}}
       // Edge arrow toward the mark: shown while the ball is up and the mark is off-screen or more than 4 m away.
       const arrow=uiElement<HTMLElement>('[data-keepup-arrow]'),far=sky&&Math.hypot(bs.skyX-visualLocation.x,bs.skyZ-visualLocation.z)>4;
       if(arrow){let on=false;if(sky){skyArrowPoint.set(bs.skyX,bs.skyY,bs.skyZ).project(camera);const behind=skyArrowPoint.z>1,off=behind||Math.abs(skyArrowPoint.x)>.92||Math.abs(skyArrowPoint.y)>.88;
         if(off||far){on=true;let nx=behind?-skyArrowPoint.x:skyArrowPoint.x,ny=behind?-skyArrowPoint.y:skyArrowPoint.y;let a=Math.PI/2,x=0,y=0;
          if(off){const m=Math.max(Math.abs(nx)/.86,Math.abs(ny)/.8,1e-3);nx/=m;ny/=m;a=Math.atan2(-ny,nx);}else ny+=.12;// on-screen but far: hover over the mark, pointing down
          x=Math.round((nx+1)*viewportW/2);y=Math.round((1-ny)*viewportH/2);const ad=Math.round(a*20)/20;
          if(x!==skyArrowX||y!==skyArrowY||ad!==skyArrowA){skyArrowX=x;skyArrowY=y;skyArrowA=ad;arrow.style.transform=`translate(${x}px,${y}px) rotate(${ad}rad)`;}}}
        if(on!==skyArrowOn){skyArrowOn=on;arrow.hidden=!on;}}
       // First-time hints (keep-up audit Oct 24 P0 #4), each with its own localStorage count (max 3, try/catch): "Hold to kick it high!"
       // as a run starts (3 runs), "Run to the ring!" on a sky kick (3 kicks; an un-pressed arrival traps it, no tap needed) and
       // "Tap to keep going!" after a trap (3 traps; the ball waits KEEPUP_SKY.settle s for the press).
       const trapped=walkingBall&&bs.counted&&bs.mode==='attached',hint=hintRuns<3||ringHints<3||trapHints<3||nudgeHints<3&&!skyMade||hintStep?uiElement<HTMLElement>('[data-keepup-hint]'):null;
       if(hint){const now=performance.now(),counted=walkingBall&&bs.counted;
        if(counted&&!hintCounted&&hintRuns<3){hintRuns++;hintLaunches=bs.skyLaunches;hintStep=1;hintUntil=now+2600;hint.textContent='Hold to power up, let go to kick high!';hint.hidden=false;try{localStorage.setItem('fi2-keepup-sky-hints',String(hintRuns));}catch{/* private mode */}}
        else if(counted&&bs.mode==='sky'&&bs.skyLaunches>hintLaunches&&ringHints<3&&hintStep!==2){ringHints++;hintLaunches=bs.skyLaunches;hintStep=2;hintUntil=now+3200;hint.textContent='Run to the ring!';hint.hidden=false;try{localStorage.setItem('fi2-keepup-ring-hint',String(ringHints));}catch{/* private mode */}}
        // Never made a sky kick yet: the hold hint again after the 2nd normal touch of a run (its own count, max 3, guarded).
        else if(counted&&!skyMade&&nudgeHints<3&&!hintStep&&bs.mode==='juggle'&&bs.skyBalance===0&&bs.streak===3&&nudgeStreak!==3){nudgeHints++;hintStep=1;hintUntil=now+2600;hint.textContent='Hold to power up, let go to kick high!';hint.hidden=false;try{localStorage.setItem('fi2-keepup-hold-nudge',String(nudgeHints));}catch{/* private mode */}}
        else if(trapped&&!hintTrapped&&trapHints<3){trapHints++;hintStep=3;hintUntil=now+KEEPUP_SKY.settle*1000;hint.textContent='Tap to keep going!';hint.hidden=false;try{localStorage.setItem('fi2-keepup-trap-hint',String(trapHints));}catch{/* private mode */}}
        if(hintStep&&(now>hintUntil||!walkingBall||hintStep===3&&!trapped)){hintStep=0;hint.hidden=true;}
        if(!skyMade&&bs.skyLaunches>0){skyMade=true;try{localStorage.setItem('fi2-keepup-sky-made','1');}catch{/* private mode */}}
        nudgeStreak=counted?bs.streak:0;hintCounted=counted;}else hintCounted=walkingBall&&bs.counted;
       hintTrapped=trapped;}
      if(knockoutLeaveRef.current){knockoutLeaveRef.current=false;if(liveKnockout.joined){const {x,z,yaw}=KNOCKOUT_EXIT;location.x=x;location.z=z;velocity.x=velocity.z=0;rooftop.reset(x,z);player.root.rotation.y=yaw;arrivalFacing=yaw;walkBall.reset({x,y:rooftop.state.height,z,yaw});orb.x=x;orb.z=z;orb.vx=orb.vz=0;}}
      liveKnockout.update(active?dt:0,location,groundY,rideRef.current==='walk',camera,!fieldMenu.current&&!lessonRef.current,reduced,player.root.rotation.y);
      liveKnockout.feedback(sound,reduced);liveKnockout.posePlayer(player.root);if(liveKnockout.joined)ball.visible=false;
      // Join a live game (owner decisions Nov 4 2026): the pitch bar's Play (FieldPathCard, also while riding or flying: Play
      // lands / dismounts via liveJoin.ground) opens the side + position picker; Start joins once grounded and on foot.
      {const busy=!!lessonRef.current||!!learningFormat.current||!!fieldSession.current||fieldMenu.current;
       const canOffer=!busy&&!liveKnockout.joined&&!water.inWater&&!zipline.active&&streetTraffic.rider.index<0&&jobFrame===NO_JOB_FRAME;
       const canJoin=canOffer&&rideRef.current==='walk'&&!pendingRide.current&&!animalRides.riding&&!rooftop.state.falling&&emoteFx.kind<0;
       liveJoin.feet=groundY;// a raised pitch (the rooftop futsal court) is joined from its own level, never from the street under it
       const left=liveJoin.update(active?dt:0,elapsed,location.x,location.z,canOffer,canJoin,camera,reduced,(home,kits,keeper)=>{const c=customizationRef.current;return ownKitLook(beanLookFor(c),matchPlayerDress('you',home?'home':'away',!!keeper,null,kits??DEFAULT_MATCH_KITS),gearOutfit(playerOutfit(c),gearRef.current),c.costume);},(x,y,z,colour)=>hiddenMarker.pinAt(x,y,z,elapsed,reduced,colour),liveJoin.joined&&(busy||rideRef.current!=='walk'));
       // Uniform change (Nov 4 2026): joining (street kit → bib) and leaving (bib → street kit) replay the first-load teleport arrival
       // (lib/graphics/characterArrival.ts: rings, beam, 12 sparks + the 0.12 → 1 scale pop). Reduced motion: arrival.update hides it and returns 1 = instant swap.
       matchLink?.update();// friends on this match: roster, snapshots, inputs (nothing without a Cap.Match party)
       if(liveJoin.joined!==liveJoinWas){liveJoinWas=liveJoin.joined;suppressInitialArrival=false;characterArrival.restart();if(liveJoin.joined&&!reduced)liveJoin.pop(.12);if(!liveJoin.joined){packOn=player.root;backpack.attach(player.root);}}
       else if(liveJoin.joined&&!characterArrival.getState().done)liveJoin.pop(arrivalScale);
       // The worn backpack goes with you into the match (owner: the joined avatar keeps everything but the shirt): re-parented to the slot rig, 1 draw call moved, none added.
       if(liveJoin.joined&&liveJoin.format){const r=games.humanRoot(liveJoin.format,'me');if(r&&packOn!==r){packOn=r;backpack.attach(r);}}
       if(left){location.x=left.x;location.z=left.z;rooftop.reset(location.x,location.z);velocity.x=velocity.z=0;walkBall.reset({...location,y:rooftop.state.height,yaw:player.root.rotation.y});}
       if(liveJoin.joined)ball.visible=false;}
      const arenaStatus=uiElement<HTMLElement>('[data-knockout-status]');if(arenaStatus){setUIHidden(arenaStatus,!liveKnockout.joined||Boolean(liveKnockout.countdown));const message=liveKnockout.status;if(arenaStatus.textContent!==message)arenaStatus.textContent=message;}
      const arenaLeave=uiElement<HTMLElement>('[data-knockout-leave]');if(arenaLeave)setUIHidden(arenaLeave,!liveKnockout.joined);
      syncKnockoutLabels(knockoutLabelsFrame);// lib/town/frame/knockoutLabels.ts: Kick/Dodge labels in the knockout arena
      // Live feel: my ball for friends (relay v1.2; visual only there): at my feet while dribbling, juggling, or free (a shot / loose ball).
      if(party){const bm=walkBall.state.mode,feet=walkingBall&&(bm==='attached'||bm==='charging'||bm==='windup')&&!jobFrame.ball&&!(passOnBall&&emoteFx.kind>=0),jug=walkingBall&&(bm==='juggle'||bm==='wall-juggle')&&!airJuggling;
       party.ball(!ball.visible||fieldMenu.current?0:feet?1:jug?2:3,ball.position.x,ball.position.y+ballDrop,ball.position.z);}
      const ballDt=active?dt:0;
      const groundRolling=walkingBall&&['attached','charging','windup'].includes(walkBall.state.mode);
      rollWalkingBall(ball,ballDt,groundRolling);
      if(!groundRolling&&walkingBall&&['juggle','wall-juggle'].includes(walkBall.state.mode)){
        const spin=5*ballDt;
        ball.rotation.x+=Math.cos(player.root.rotation.y)*spin;ball.rotation.z-=Math.sin(player.root.rotation.y)*spin;
      }else if(!groundRolling){ball.rotation.x+=orb.vz*ballDt/.19;ball.rotation.z-=orb.vx*ballDt/.19;}
      rideChange.update(active?dt:0,visualLocation.x,groundY,visualLocation.z,reduced);if(fieldMenu.current)rideChange.root.visible=false;
      ring.position.set(visualLocation.x,(groundDrop?.06:.10)+groundY,visualLocation.z);
      const ringSize=({walk:1,scooter:1.65,bike:2.15,moped:2.3,jetpack:1} as const)[rideRef.current];ring.scale.setScalar(reduced?ringSize:T.MathUtils.lerp(ring.scale.x,ringSize,1-Math.exp(-dt*10)));/* Nov 8 2026 (owner: "make this ring skinnier", same on foot, scooter, bike, moped): the line is RING_LINE wide at every ride size (the scale used to fatten it, 0.13 on a bike), rebuilt in place only while the size moves */if(Math.abs(ring.scale.x-ringLineAt)>.004){ringLineAt=ring.scale.x;const rg=new T.RingGeometry(.54-RING_LINE/ringLineAt,.54,48);(ring.geometry.attributes.position.array as Float32Array).set(rg.attributes.position.array as Float32Array);ring.geometry.attributes.position.needsUpdate=true;rg.dispose();}
      // Slopes (user, Oct 26 2026: "fix the circles so it shows better when going down hill"): the flat ring sank into the rising ground and showed as an arc.
      // On open terrain it now lies in the ground's own plane (slope from four height reads across the ring) and sits a hair higher; on roofs, ramps and in the air it stays flat.
      // Nov 27 2026 (owner 169: "the ring is not flat"): in the bore the ring took the HILL's slope over it; there it lies flat just over
      // the highest floor under it (walkway / rail / sleepers: tunnelWalk.ts floorTopNear).
      const ringTun=tunnelWalk.state.active?tunnelSpot(visualLocation.x,visualLocation.z):null;if(ringTun){ring.rotation.set(-Math.PI/2,0,0);ring.position.y=TUNNEL_BED_Y+floorTopNear(ringTun.d,.54*ring.scale.x)+.05;}
      else if(rideRef.current!=='jetpack'&&(rooftop.state.sf||groundY<=fieldSurfaceHeight(visualLocation.x,visualLocation.z)+.2)){const R=.54*ring.scale.x,at=rooftop.state.sf??(groundDrop?drawnGround:fieldSurfaceHeight)/* ROOF-2: in a slanted roof's plane too; CONTACT-1: the drawn ground's */,hx=(at(visualLocation.x+R,visualLocation.z)-at(visualLocation.x-R,visualLocation.z))/(2*R),hz=(at(visualLocation.x,visualLocation.z+R)-at(visualLocation.x,visualLocation.z-R))/(2*R),sl=Math.min(1.2,Math.hypot(hx,hz));
       if(sl>.02){ringNormal.set(-hx,1,-hz).normalize();ring.quaternion.setFromUnitVectors(ringFace,ringNormal);ring.position.y+=.05+R*sl*.25;}else ring.rotation.set(-Math.PI/2,0,0);}else ring.rotation.set(-Math.PI/2,0,0); 
      const current=location.x>25?'coast':districtAt(location.z);if(current!==lastDistrict){lastDistrict=current;setDistrict(current);}
      // One fixed golden sunset treatment across every neighborhood.
      
      onboardingNpcFocus.restore(camera);
      // One consistent island view. Walking/travel changes position, never zoom or angle.
      if(rideRef.current==='jetpack'||!(water.inWater&&water.state.phase==='swim'))sound.swim(dt,SWIM_SOUND_OFF);
      groundY+=standDrop;/* CONTACT-1: from here on, for the camera, the walk height: it does not nod at a path's edge */
      const flying=rideRef.current==='jetpack',rampCamera=['climb','air','splat'].includes(rampMotion.state.phase),mobileTravel=coarse&&(rideRef.current!=='walk'||streetTraffic.rider.index>=0);
      // Through a hop the camera's height eases (no jolt at take-off or touchdown); otherwise it is the ground height exactly.
      // Flying: the flight height is already smooth (eased take-off and landing, the summit lift's spring, the parachute's eased
      // sink, all drawn interpolated), so the camera follows it exactly. The hop lag below reset itself whenever it passed 4 m, which
      // during the blast and the parachute opening made the camera saw up and down by ~3 m a frame (Oct 14 2026 parachute shake).
      if(flying)camGroundY=groundY;
      else{const prevY=Number.isFinite(camGroundY)?camGroundY:groundY;let off=prevY-groundY;if(Math.abs(off)>4)off=0;
       off=rooftop.state.air||hopAge<.7?(prevY+(groundY-prevY)*(1-Math.exp(-(active?dt:0)*6)))-groundY:off*Math.exp(-(active?dt:0)*6);if(Math.abs(off)<1e-4)off=0;camGroundY=groundY+off;}
      walkCameraOffset(camera.aspect,walkOffset);camTarget.set(visualLocation.x+(flying||mobileTravel?16:walkOffset.x),23+camGroundY+(rampCamera?rampMotion.state.lift:0)+(mobileTravel?1:0),visualLocation.z+(flying||mobileTravel?33:walkOffset.z));
      // Phone landscape (batch 2, Oct 23 2026): dolly in along the same view line so the world is ~2× the portrait width, not 4.7× (lib/town/walkControl.ts cameraDollyFor); eased on a rotation.
      {const dolly=landscapeDolly.update(cameraDollyFor(camera.aspect,isPhoneViewport(viewportW,viewportH,coarse),flying?'fly':mobileTravel?'ride':water.inWater?(water.pose.under?'dive':'swim'):'walk'),dt,reduced);if(dolly!==1){camTarget.x=visualLocation.x+(camTarget.x-visualLocation.x)*dolly;camTarget.y=camGroundY+(camTarget.y-camGroundY)*dolly;camTarget.z=visualLocation.z+(camTarget.z-visualLocation.z)*dolly;}}
      if(water.inWater){camTarget.y+=water.state.camDip;if(animalRides.riding)camTarget.y+=RIDE_CAM_LIFT;/* water P1b: a little higher while riding */if(water.pose.under){const f=1-.12*(water.pose.under??0);/* diving: the root already took the camera down; dolly in a little */camTarget.x=visualLocation.x+(camTarget.x-visualLocation.x)*f;camTarget.y=camGroundY+(camTarget.y-camGroundY)*f;camTarget.z=visualLocation.z+(camTarget.z-visualLocation.z)*f;}if(water.pose.under){/* Oct 19 2026: diving, the root (camGroundY) already carries the body down; slide the follow offset onto the fixed view axis (16,23,33) so the view line runs through the diver: centred on every aspect */const u=Math.min(1,water.pose.under*SWIM_DIVE_CLEAR),hy=(camTarget.y-camGroundY)/23;camTarget.x+=(visualLocation.x+16*hy-camTarget.x)*u;camTarget.z+=(visualLocation.z+33*hy-camTarget.z)*u;}if(water.state.shake>0&&!reduced){camTarget.x+=(Math.random()-.5)*2*BELLY_SHAKE;camTarget.z+=(Math.random()-.5)*2*BELLY_SHAKE;}}// the splash-down's dip and a belly-flop's shake
      // A7: portrait views centre the walker; walking looks a little ahead of travel (lib/town/walkControl.ts).
      if(rideRef.current==='walk'&&streetTraffic.rider.index<0&&!reduced&&!lessonRef.current){walkCameraLead(velocity.x,velocity.z,walkLead);camTarget.x+=walkLead.x;camTarget.z+=walkLead.z;}
      // Coach lesson on a portrait phone: frame passer, marker and receiver above the coach card (same view angle).
      if(lessonRef.current&&camera.aspect<.85){const fx=(PASSER.x+lessonDefender.x+location.x)/3,fz=(PASSER.z+lessonDefender.z+location.z)/3,shift=5.5/Math.hypot(16,33),scale=1.2;
        camTarget.set(fx+16*shift+16*scale,groundY+23*scale,fz+33*shift+33*scale);}
      // Public viewing on a portrait phone (lib/town/stadiumScreenFrame.ts, QA Nov 14 2026): frame the big screen above the walker.
      {const want=camera.aspect<.85&&rideRef.current==='walk'&&!flying&&!lessonRef.current&&!water.inWater?screenFrameWeight(visualLocation.x,visualLocation.z):0;screenFrameW+=(want-screenFrameW)*(reduced?1:1-Math.exp(-dt*3));if(screenFrameW<1e-3&&want===0)screenFrameW=0;
       if(screenFrameW>0){const k=SCREEN_FRAME.back*screenFrameW;camTarget.z-=SCREEN_FRAME.north*screenFrameW;camTarget.x+=(camTarget.x-visualLocation.x)*k;camTarget.y+=(camTarget.y-groundY)*k;camTarget.z+=(camTarget.z-visualLocation.z+SCREEN_FRAME.north*screenFrameW)*k;}}
      // Summit Isle's tower (lib/town/summitIsle.ts summitCameraFrame): when the hill would come between, the follow camera rises a
      // little, then dollies in along its view line (never closer than 35%), then rises further. Eased.
      // In the sea (Oct 20 2026, user: "when diving near the shore, the player is not in view"): the sight line starts at the water
      // line, not at the swimming / diving root under it (that read the sea as hill between: the camera rose up to 30 m, the diver
      // left the frame off the bottom near Summit Isle's shores). tests/swim-clear.cjs pins it.
      {const f=summitCamera.update(visualLocation.x,visualLocation.z,water.inWater?Math.max(groundY,WATER_LEVEL):groundY,camTarget.x,camTarget.y,camTarget.z,dt);if(f<1){camTarget.x=visualLocation.x+(camTarget.x-visualLocation.x)*f;camTarget.y=groundY+(camTarget.y-groundY)*f;camTarget.z=visualLocation.z+(camTarget.z-visualLocation.z)*f;}camTarget.y+=summitCamera.lift;}
      // Sky keep-up: ease the follow camera back and up (same view direction) while the ball is way up, so ball and player both stay in frame.
      {const bs=walkBall.state,want=rideRef.current==='walk'&&bs.mode==='sky'?Math.min(1,Math.max(0,(bs.y-groundY-3)/(SKY_MAX_APEX-3))):0;skyCamLift+=(want-skyCamLift)*(reduced?1:1-Math.exp(-dt*2.5));if(skyCamLift>.002){camTarget.x+=4*skyCamLift;camTarget.y+=9.75*skyCamLift;camTarget.z+=8.25*skyCamLift;}}
      CV?.dry?.back(camera);/* ?cave=1 */stadiumShake.restore(camera);moveNudge.restore(camera);emoteCam.restore(camera);jobs.restoreCamera(camera);liveJoin.cameraRestore(camera);practice.cameraRestore(camera);CX.f(camera,0,now);/* CAM-P0: Town's own follow pose back before its ease; `now`: the camera moves by this frame's time too *//* the live-match camera angle (lib/town/liveJoinCamera.ts) and the practice pitch's */
      // AAA 2 (owner shot 54, "riding the train from the top shakes the view"): on a roof (or hopping car to car) the follow eases in
      // the TRAIN's frame: the offset from the rider eases toward the wanted one, and the camera is put at rider + offset again right
      // after the trains move (below, roofPose), so it neither lags 3 m behind a 12.7 m/s train nor shakes with each frame's dt.
      const roofCamOn=(roofRide.k>=0||roofRide.hop||roofLanding>=0&&!!pendingRide.current)&&!learningFormat.current&&(!flying||roofLanding>=0);/* + the jetpack's ease down onto a moving roof (owner: "landing on the train shakes the view") */
      // Tunnel entry (Nov 28 2026): the follow camera carries on from ITS OWN last spot, not from the tunnel-blended one (see the blend below).
      if(tunFollow.on){camera.position.set(tunFollow.x,tunFollow.y,tunFollow.z);tunFollow.on=false;}
      if(roofCamOn){const gy=rooftop.state.height;if(!roofCam.on){roofCam.on=true;roofCam.x=camera.position.x-visualLocation.x;roofCam.y=camera.position.y-gy;roofCam.z=camera.position.z-visualLocation.z;}
       const q=reduced?1:1-Math.exp(-dt*4);roofCam.x+=(camTarget.x-visualLocation.x-roofCam.x)*q;roofCam.y+=(camTarget.y-gy-roofCam.y)*q;roofCam.z+=(camTarget.z-visualLocation.z-roofCam.z)*q;
       camera.position.set(visualLocation.x+roofCam.x,gy+roofCam.y,visualLocation.z+roofCam.z);}
      else roofCam.on=false;
      // One bad number must not empty the picture for good (Dec 29 2026): an eased position never leaves NaN again, so it starts over at its target.
      if(!Number.isFinite(camera.position.x+camera.position.y+camera.position.z)&&Number.isFinite(camTarget.x+camTarget.y+camTarget.z))camera.position.copy(camTarget);
      if(!learningFormat.current&&!roofCamOn){camera.position.lerp(camTarget,reduced?1:1-Math.exp(-dt*(mobileTravel?20:flying?14:rampCamera?10:4)));
        // Bound follow lag on phones so boosted rides stay near the center.
        if(mobileTravel){const lag=camera.position.distanceTo(camTarget);if(lag>1.2)camera.position.lerp(camTarget,1-1.2/lag);}
        // Vertical blast speed exceeds the eased follow; lock altitude to keep the pilot framed.
        if(jetActions.state.phase!=='idle')camera.position.y=camTarget.y;
      }
      // Keep the viewing direction constant even while the follow position eases.
      lookAt.set(camera.position.x-16,camera.position.y-23,camera.position.z-33);
      if(!learningFormat.current)camera.lookAt(lookAt);
      CX.f(camera,roofCamOn?2:1);/* CAM-P0: the chosen view, the base every override below starts from (lib/town/camViews/core.ts) */
      // Rail fixes (Nov 26 2026): in the Summit tunnel the follow camera blends (by how far in the walker is, tunnelWalk.state.k) to a
      // chase view behind and above them along the bore; out of it, the follow's own ease brings it back (no snap either way).
      // Comic bore (Nov 28 2026): a train's headlight reads on the tunnel's walls ahead of its nose for anyone watching (a rider, a
      // walker outside): the first train with its nose in the bore (the walker inside keeps tunnelTrain's own, above). A few compares.
      if(comicBore&&!tunnelWalk.state.active){const run=world.trainRun,TL=TUNNEL_TRAIN_LAMP.value;let lit=false;if(run&&nearSummit(visualLocation.x,visualLocation.z))for(let i=0;i<run.states.length&&!lit;i++){const ts=run.states[i].s;if(ts>BORE_S[0]-14&&ts<BORE_S[1]+2){const q=trainTrackAt(ts,tunQ);TL.set(q.x,q.z,0,1);lit=true;}}if(!lit)TL.w=0;}
      if(!tunnelWalk.state.active)tunnelWalk.approach(visualLocation.x,visualLocation.z,tunnelMode(rideRef.current)&&!water.inWater&&!trainRide.active/* Tunnel entry (Nov 28 2026): a train rider is not a walker: no chase view, camera hold or dimming under the ride camera */&&nearSummit(visualLocation.x,visualLocation.z));inTunnelRef.current=tunnelWalk.state.active||tunnelWalk.state.k>0;tunnelWalk.settle();s2NoFlyRef.current=rideRef.current!=='jetpack'&&!!S2G()?.flight?.noFly?.(location.x,location.z,rooftop.state.height);
      if(tunnelWalk.state.k>0&&!learningFormat.current&&tunnelWalk.chase(visualLocation.x,groundY,visualLocation.z,player.root.rotation.y,dt,reduced,tunnelCam,tunnelLook)){const k=tunnelWalk.state.k;
       // Tunnel entry (Nov 28 2026, owner: "there's a glitch right at the beginning"): this blend was written back into the follow
       // camera, which eases from wherever the camera was last frame, so the two fought: k = 0.07 already put the view HALF way to
       // the chase camera (a ~45 m whip in the first metre of the approach, different at every frame rate). The follow camera's own
       // spot is kept aside now, so k is the true share of the chase view: an even swing over the approach's distance, in and out.
       tunFollow.on=true;tunFollow.x=camera.position.x;tunFollow.y=camera.position.y;tunFollow.z=camera.position.z;
       camera.position.set(camera.position.x+(tunnelCam.x-camera.position.x)*k,camera.position.y+(tunnelCam.y-camera.position.y)*k,camera.position.z+(tunnelCam.z-camera.position.z)*k);
       camera.lookAt(lookAt.x+(tunnelLook.x-lookAt.x)*k,lookAt.y+(tunnelLook.y-lookAt.y)*k,lookAt.z+(tunnelLook.z-lookAt.z)*k);}
      if(!learningFormat.current){vending.applyCamera(camera,dt,reduced);gashaPrompt.applyCamera(camera,dt,reduced);fishing.applyCamera(camera,dt,reduced);}
      // Nov 27 2026 (owner: "only walking and riding in the tunnel"): the ride button shows flying is off in here: a greyed, struck-out
      // jetpack badge (globals.css .travel-nofly) and the reason in its title. A DOM attribute from the frame (no React render).
      {const nf=inTunnelRef.current||s2NoFlyRef.current,b=uiElement<HTMLButtonElement>('.travel-actions button.travel-mode:not([data-job-onfoot])');if(b&&b.hasAttribute('data-no-fly')!==nf){b.toggleAttribute('data-no-fly',nf);if(nf)b.title=inTunnelRef.current?TUNNEL_MODE_NOTE[0]:'No flying inside the stadium';else b.removeAttribute('title');}const s2nf=s2NoFlyRef.current&&!inTunnelRef.current;if(b&&b.hasAttribute('data-s2-nofly')!==s2nf)b.toggleAttribute('data-s2-nofly',s2nf);}/* stadium-fix11 (owner E: "marked no fly but not shown"): inside the new stadium's covered space the ride button carries a greyed, struck-out jetpack badge (globals.css; the Summit tunnel keeps none: owner Nov 27) */
      // Live match: the camera button's angle (Broadcast = this view; Behind you / Wide / Close ease in over it). Free at rest.
      if(!learningFormat.current){liveJoin.cameraApply(camera,active?dt:0,reduced);practice.cameraApply(camera,active?dt:0,reduced);}
      if(!learningFormat.current){if(emoteCam.active){const pv=player.root.position,n=emoteNpc,close=n&&(n.fx.kind>=0||n.ix!==null)&&Math.hypot(n.position.x-pv.x,n.position.z-pv.z)<(rideScript.s?EMOTE_BOUNDS.pairMaxGap:ecsRide()?7:12);emoteCam.track(rideScript.s?location.x:pv.x,pv.y,rideScript.s?location.z:pv.z,ctxOn()&&ctxFx.script!.ctx==='fly'?((ctxFx.friendD=nearestFlyingFriend(pv,friendsNow(),friendFly))>=0&&ctxFx.friendD<=FLY_CAMERA_PAIR_RANGE?friendFly:null):close?n!.position:passAirOn&&emoteFx.kind===EMOTE.PassBall?passAir:null);}emoteCam.apply(camera,dt,emoteCamSync(),reduced);{const pv=player.root.position;moveNudge.apply(camera,dt,moveFx.s?moveNudgeGoal({reduced,zooming:emoteCam.active,speed:Math.hypot(velocity.x,velocity.z),age:moveFx.age,end:moveFx.end}):0,pv.x,pv.y+1.2,pv.z);}/* a moving emote: no zoom, only a gentle eased nudge (emoteCameraMath.ts moveNudgeGoal) */}
      if(!learningFormat.current)jobs.applyCamera(camera,dt,reduced);
      if(!learningFormat.current){cannon.applyCamera(camera,dt,reduced);easel.applyCamera(camera,dt,reduced);zipline.applyCamera(camera,dt,reduced);S2G()?.cam?.apply(camera,dt,visualLocation,groundY,player.root,flying,stadiumSit,lessonRef,liveJoin,emoteCam,reduced);stadiumSit.applyCamera(camera,dt);cafeSeat.applyCamera(camera);stadiumShake.apply(camera,dt,{reduced,flying:rideRef.current==='jetpack'});}
      CX.f(camera,3);/* CAM-P0: another writer moved the camera = it owns it (Classic) */
      if(CV?.dry){if(CV.dry.watch(location.x,location.z,!!SAND.i))rooftop.reset(location.x,location.z);if(rideRef.current==='walk'&&!learningFormat.current)CV.dry.lens(camera,visualLocation.x,groundY,visualLocation.z,player.root.rotation.y,dt,reduced);}/* ?cave=1: the cave's own arm, on the drawn picture only (put back above) */
      {const pv=player.root.position;world.stadiumRoofs.update(dt,pv.x,pv.y,pv.z,camera.position.x,camera.position.y,camera.position.z,reduced);}// West Stadium: a roof that would hide the player fades (two box tests near the stadium)
      // The eyepiece sits at the player's head: hide the player (and their ride, which hangs off player.root) while looking
      // through it, so the view never shows the character (Oct 14 2026, user). Restored exactly as it was on the way out.
      // A7: hidden behind a building: the foot ring draws through it so the player is never lost (~6 Hz probe, no new draw).
      if(water.inWater&&camera.position.y<waterY+.25)camera.position.y=waterY+.25;if(water.inWater&&SEA_SURF.lift)camera.position.y=Math.max(camera.position.y,WATER_LEVEL+.25+SEA_SURF.lift(camera.position.x,camera.position.z,true));/* nor inside a swell */// never under the opaque ocean plane
      if(!liveJoin.joined)hiddenMarker.update((rideRef.current==='walk'||rideRef.current!=='jetpack'&&nearLighthouse(visualLocation.x,visualLocation.z))&&!learningFormat.current&&!fieldMenu.current&&ring.visible&&(playerOcclusion.update(dt,visualLocation.x,groundY,visualLocation.z,camera.position.x,camera.position.y,camera.position.z)||lighthouseHides(visualLocation.x,groundY,visualLocation.z,camera.position.x,camera.position.y,camera.position.z)),visualLocation.x,groundY,visualLocation.z,dt,elapsed,reduced);
      const learning=learningFormat.current;
      const fullWidth=viewportW,fullHeight=viewportH;
      if(sharkBubbleUntil){const b=uiElement<HTMLElement>('[data-shark-bubble]');if(b){player.root.localToWorld(sharkHead.set(0,2.3,0)).project(camera);const off=performance.now()>=sharkBubbleUntil||sharkHead.z>1||sharkHead.z< -1;if(off){if(performance.now()>=sharkBubbleUntil)sharkBubbleUntil=0;}else placeUI(b,(sharkHead.x+1)*fullWidth/2,(1-sharkHead.y)*fullHeight/2);if(b.hidden!==off)b.hidden=off;}else sharkBubbleUntil=0;}// the sharks' "Uh oh!" (≤ 1.5 s)
      const viewportWidth=fullWidth,viewportHeight=fullHeight;
      quizView.restore();
      renderer.setViewport(0,fullHeight-viewportHeight,viewportWidth,viewportHeight);
      if(Math.abs(camera.aspect-viewportWidth/viewportHeight)>.0001){camera.aspect=viewportWidth/viewportHeight;camera.updateProjectionMatrix();}
      // Natural swimming (Oct 27 2026, swimMotion.ts): Swim fast eases the FOV open a little (≤ 3°) and back; no roll. Off with reduced
      // motion, heat tier 2+, Battery saver, the slow governor (waterFxOn) and in a lesson. At rest no projection update at all.
      {const sp=Math.hypot(velocity.x,velocity.z),want=!learning&&water.swimming&&water.state.fast&&!animalRides.riding?fovKick(Math.max(0,Math.min(1,(sp/SEA_SWIM_SPEED-1)/.7)),waterFxOn()):0;
       if(want!==swimFovOff){if(swimFovOff===0)swimFovBase=camera.fov;swimFovOff=easeFov(swimFovOff,want,dt);camera.fov=swimFovBase+swimFovOff;camera.updateProjectionMatrix();}}
      if(learning){learningView.update(camera,venueById(learning),fieldSession.current,dt,reduced,learningAngle.current,{width:viewportWidth,height:viewportHeight,mobile:fullWidth<=600||coarse});quizView.apply([fieldSession.current?.lesson.id,fieldSession.current?.quiz,fieldSession.current?.question,learningAngle.current].join(':'),learningView.target,dt,reduced);}
      else if(wasLearning){camera.up.set(0,1,0);camera.zoom=1;camera.updateProjectionMatrix();learningView.reset();camera.position.set(location.x+18,23+groundY,location.z+30);camera.lookAt(location.x+2,groundY,location.z-3);}
      if(Boolean(learning)!==wasLearning){
        world.setVisible(!learning);coinHunt.setSceneryVisible(!learning);
        fields.setIsolated(Boolean(learning));
      }
      // The watch view shows only the watched pitch: island props that live outside world/fields (vending machines, fishing
      // posts, their glows and live fishing art) hide too, and get their own visibility back afterwards.
      if(learning){if(!learningHidden){learningHidden=[];for(const name of LEARNING_HIDE){const o=scene.getObjectByName(name);if(o)learningHidden.push([o,o.visible]);}}for(const [o] of learningHidden)o.visible=false;}
      else if(learningHidden){for(const [o,v] of learningHidden)o.visible=v;learningHidden=null;}
      fields.roots.forEach((root,id)=>root.visible=!learning||id===learning);
      if(learning){const v=venueById(learning);if(v&&lessonIsolation.id!==learning){const match=scene.getObjectByName('match-'+learning);lessonIsolation.enter(learning,{x:v.x,z:v.z,width:v.width,length:v.length,floor:venueFloor(v)},new Set([...fields.roots.values(),...fields.surrounds.values(),...(match?[match]:[])]),fields.surrounds.get(learning)??null);}/* the lesson's own match root (fieldRuntime.ts: players, ball, trails) is kept whole */}else{lessonIsolation.exit();if(!lessonIsolation.warmed&&(fieldMenu.current||settingsRef.current))lessonIsolation.warm();/* bounds cached while a menu covers the island: no hitch on a lesson's first frame */}
      wasLearning=Boolean(learning);
      fields.updateLighting(timeRef.current,camera,learning,dt,reduced,liveKnockout.joined,player.root.position);
      onboardingNpcTarget.current=onboardingNpcFocus.update(camera,onboardingRef.current&&onboardingNpcStep.current,location,fullWidth,fullHeight,dt,reduced);
      // Quality pass: the watch view fits the shadow map to the watched pitch (the view-based fit spanned ~680 m there).
      // Everywhere else the box follows what the camera sees, terrain heights included (lib/graphics/islandShadows.ts createIslandShadowFit).
      const watchedVenue=learning?venueById(learning):null,neededShadowElevation=watchedVenue?-1-VENUES.indexOf(watchedVenue):0;
      if(neededShadowElevation!==shadowElevation){shadowElevation=neededShadowElevation;if(watchedVenue)fitShadowsToBox(sun,watchedVenue.width/2+3,watchedVenue.length/2+3,0,6);else islandShadowFit.invalidate();}
      if(watchedVenue){sun.target.position.set(watchedVenue.x,venueFloor(watchedVenue),watchedVenue.z);
      // Keep the shadow texture aligned to its texels.
      const shadowCamera=sun.shadow.camera,texelX=(shadowCamera.right-shadowCamera.left)/sun.shadow.mapSize.x,texelY=(shadowCamera.top-shadowCamera.bottom)/sun.shadow.mapSize.y;
      const shadowX=sun.target.position.dot(shadowRight),shadowY=sun.target.position.dot(shadowUp);
      sun.target.position.addScaledVector(shadowRight,Math.round(shadowX/texelX)*texelX-shadowX).addScaledVector(shadowUp,Math.round(shadowY/texelY)*texelY-shadowY);
      sun.position.set(sun.target.position.x+SUN_OFFSET[0],sun.target.position.y+SUN_OFFSET[1],sun.target.position.z+SUN_OFFSET[2]);}
      // (else: the box follows the view in islandShadowFit.update just before the render, after every camera writer: see there)
      const inspectEnabled=active&&!fieldSession.current&&!lessonRef.current&&!quizView.blocksSelection()&&!liveJoin.joined;
      let ferryHovered=false;if(inspectEnabled&&hoverPoint){characterRay.setFromCamera(hoverPoint,camera);ferryHovered=pointsAtFerry();}ferryGlow.update(ferryHovered,dt,reduced,'hover');if(ferryHovered&&!ferryWasHovered)sound.sceneHover(rideRef.current==='jetpack');ferryWasHovered=ferryHovered;if(ferryHovered)renderer.domElement.style.cursor='pointer';
      livePlayerHover=inspectEnabled&&hoverPoint?games.pickPlayer(hoverPoint,camera,fullWidth,fullHeight,learning):null;if(livePlayerHover&&!learning&&!bodyReach('livePlayer',livePlayerHover,camera.position,'live:'+livePlayerHover.format+':'+livePlayerHover.id))livePlayerHover=null;
      games.setHoverPaused(positionSelectionRef.current?.format??livePlayerHover?.format??null);
      livePlayerGlow.update(livePlayerHover?{id:livePlayerHover.format+':'+livePlayerHover.id,x:livePlayerHover.x,y:livePlayerHover.y,z:livePlayerHover.z}:null,dt,reduced);
      const positionTip=uiElement<HTMLDivElement>('[data-position-tip]');if(positionTip){if(comicOn()&&positionTip.dataset.comic===undefined)positionTip.dataset.comic='';/* the comic caption plate (owner, Nov 29 2026: same as the name tags) */setUIHidden(positionTip,!livePlayerHover);if(livePlayerHover){const tip=positionInfo(livePlayerHover)?.name+" · What’s this position?";if(positionTip.textContent!==tip)positionTip.textContent=tip;placeUI(positionTip,T.MathUtils.clamp(livePlayerHover.screenX,120,fullWidth-120),Math.max(90,livePlayerHover.screenY-46));renderer.domElement.style.cursor='pointer';}}
      fieldBump.updateNudges(active?dt:0,reduced);if(!backgroundFrozen||live.games)games.update(active?dt*liveJoin.timeScale:0/* a joined trick's slow motion (1 otherwise) */,elapsed,camera,fieldSession.current,active,learning,viewportHeight,location);// focus: far matches hold still, drawn as they were
      if(!backgroundFrozen||live.coaches)coachPractice.update(active?heldDt:0,elapsed,camera,!learning,reduced,hoveredNpcId);
      if(!backgroundFrozen||live.volleyball)volleyballGame.update(active?heldDt:0,camera,!learning&&!lessonRef.current,reduced,hoveredNpcId);
      // One stable screen-space entry point for whichever field is in view.
      let visibleVenue=cachedVisibleVenue;
      if(now-lastFieldCheck>=100){lastFieldCheck=now;visibleVenue=null;let bestFieldScore=Infinity;
      if(!fieldMenu.current&&!mapRef.current&&(!settingsRef.current||onboardingRef.current)&&!lessonRef.current){
        for(const v of VENUES){
          // Clip the actual pitch polygon to the screen. A bounding rectangle can
          // overlap the view even after the whole angled field has left it.
          // Owner (Oct 24 2026): the pitch card only shows while you are standing in that pitch's space, not whenever it is in sight.
          if(Math.abs(player.root.position.x-v.x)>v.width/2+3||Math.abs(player.root.position.z-v.z)>v.length/2+3)continue;
          // …and on its level: the rooftop futsal court's bar never shows from the street under the garage roof (flying over it still counts).
          if(player.root.position.y<venueFloor(v)-1)continue;
          // QA Oct 25: on Eleven Park a corner sits behind the camera from mid-pitch, so the projection says Infinity; standing in the pitch still counts.
          const score=Math.min(pitchVisibility(camera,v.x,.2+venueFloor(v),v.z,v.width,v.length),1e3);
          if(score<bestFieldScore){bestFieldScore=score;visibleVenue=v.id;}
        }
        // The Sharks Beach court's Play-only bar (Nov 4 2026): the same "standing in the court" test (its box in world axes).
        for(const v of PLAY_BARS){if(Math.abs(player.root.position.x-v.x)>v.width/2+3||Math.abs(player.root.position.z-v.z)>v.length/2+3)continue;
          const score=Math.min(pitchVisibility(camera,v.x,.2,v.z,v.width,v.length),1e3);if(score<bestFieldScore){bestFieldScore=score;visibleVenue=v.id;}}
      }
      cachedVisibleVenue=visibleVenue;
      if(visibleVenue!==lmVenue){lmVenue=visibleVenue;liveMatch.venue(visibleVenue);}/* live match visits (Nov 5 2026): only on a change, at most every 100 ms */
      }
      if(fieldMenu.current||mapRef.current||settingsRef.current&&!onboardingRef.current||lessonRef.current)visibleVenue=null;

      world.updateArcade(now,reduced||heat.staticAmbience||!active||!!learning||backgroundFrozen||!!fieldMenu.current||!!lessonRef.current,camera);// Arcade roof neon flicker (lib/town/arcadeNeonFlicker.ts): steady when reduced, tiers 3-4, menus, lessons, matches
      {const stillWater=reduced||heat.staticAmbience||heat.governor.last.state==='slow';world.updateWater(active&&!learning?dt:0,stillWater);setWaterDetail(stillWater?0:quality.phone?1:2);setSunGlitter(sunGlitterLevel(heat.tier,heat.saver,heat.governor.last.state==='slow',reduced));/* tropical water glitter + shallow caustics (docs/TROPICAL_WATER_OCT26.md) */
       clearWin.update(dt,player.root.position.x,player.root.position.z,heat.tier+(quality.phone&&heat.tier>=2?1:0),WATER_UNIFORMS.uShore.value,camera);swimClear.hideBed=clearWin.strength>0;
       divePreview.update(dt,player.root.position.x,player.root.position.z,heat.tier+(quality.phone&&heat.tier>=2?1:0),!dive.diving);
       BEAN_WATER.uBeanWaterY.value=waterY;BEAN_WATER.uBeanWaterStill.value=reduced||heat.staticAmbience?0:1;
       swimClear.update(dt,player.root.position.x,player.root.position.z,player.root.rotation.y,water.inWater?water.pose.w:0,waterProbe.depth,waterY,SWIM_ROOT_DEPTH+water.state.dive,beanSkinOf(player)?.meshes??null,water.state.under);
       {const on=pondDiverPinOn(!!waterProbe.pond,water.state.under);if(pondPin.visible!==on)pondPin.visible=on;if(on){pondPin.position.set(player.root.position.x,waterY,player.root.position.z);pondPin.children[0].position.y=1.6+(reduced?0:Math.sin(elapsed*4)*.08);}}/* the pond diver's pin (above) */
       // Diving: open the disc where the view ray to the body crosses the surface (toward the camera), so the deeper body stays in it.
       if(water.state.dive>.05&&swimClear.strength>0){const px=player.root.position.x,pz=player.root.position.z,dx=camera.position.x-px,dz=camera.position.z-pz,hd=Math.hypot(dx,dz),h=Math.max(1,camera.position.y-waterY),D=water.state.dive+.2,k=hd>1e-3?D/(h+D):0;SWIM_CLEAR_UNIFORMS.uSwimXZ.value.set(px+dx*k,pz+dz*k);swimClear.holeAt(px+dx*k,pz+dz*k);
         // A visibility floor: the deeper body keeps some of its own colour (beanUnder ≤ 1 − 0.5 × under; the depth absorption still tints it).
         const parts=beanSkinOf(player)?.meshes,cap=1-.5*Math.min(1,(water.pose.under??0)*SWIM_DIVE_CLEAR);if(parts)for(let i=0;i<parts.length;i++){const bu=(parts[i].material as {beanUniforms?:{beanUnder?:{value:number}}}).beanUniforms?.beanUnder;if(bu&&bu.value>cap)bu.value=cap;}}}// water: lib/graphics/waterSurface.ts (still = the cheap static path, no recompile)
      world.updateFerry(active&&!learning&&!backgroundFrozen?heldDt:0,reduced||heat.staticAmbience);
      {trainFrame.dt=active&&!learning?dt:0;trainFrame.nowSec=trainNowSec===trainNowSec?trainNowSec:undefined;trainFrame.riding=trainRide.train;trainFrame.boardHold=trainRide.waiting;trainFrame.reduced=reduced;trainFrame.still=heat.staticAmbience;trainFrame.onRoof=roofRide.k>=0||roofRide.hop||roofLanding>=0;trainFrame.air=rideRef.current==='jetpack'||!!pendingRide.current||rooftop.state.air||rooftop.state.falling;trainFrame.tier=effectiveTier();trainFrame.fast=rideRef.current!=='walk'&&rideRef.current!=='jetpack'&&Math.hypot(velocity.x,velocity.z)>4.5;{const run=world.trainRun;if(run){const t=performance.now();for(let k=0;k<TRAIN_COUNT;k++){let on=trainRide.train===k?1:0;for(let j=0;j<TRAIN_SEATS&&!on;j++)if(t-trainSeatSeen[k*TRAIN_SEATS+j]<600)on=1;run.ridden[k]=on;}}}if((roofRide.k>=0||roofRide.hop)&&rideRef.current!=='walk'){roofRide.k=-1;roofRide.hop=false;}/* the jetpack (or a ride) taken out on a roof: off the roof, from its height (the walk tick that drops a roof ride never runs in flight) */const tr=world.updateTrains(trainFrame);if(tr.walkInTrain>=0&&!trainRide.active&&rideRef.current!=='jetpack'&&canBoardFrom(rideRef.current)&&!rooftop.state.falling&&!water.inWater&&roofRide.k<0)trainRide.walkIn(tr.walkInTrain,tr.walkInCar,tr.walkInDoor);/* POLISH 4 (shot 69): walked in through an open door */if(roofRide.k>=0){roofPose();player.root.position.set(roofPt.x,roofPt.y,roofPt.z);}else if(roofLanding>=0&&pendingRide.current&&world.trainRun){/* AAA 2: easing down onto a moving roof: the spot from THIS frame's car (the tick placed it from the last one: 21 cm behind at 12.7 m/s) */const ox0=location.x,oz0=location.z;world.trainRun.standAt(roofLanding,roofLand.x,roofLand.u,0,roofPt,undefined,roofY(roofLand.x));location.x=roofPt.x;location.z=roofPt.z;visualLocation.x+=roofPt.x-ox0;visualLocation.z+=roofPt.z-oz0;player.root.position.x+=roofPt.x-ox0;player.root.position.z+=roofPt.z-oz0;}if(roofCam.on){camera.position.set(location.x+roofCam.x,rooftop.state.height+roofCam.y,location.z+roofCam.z);lookAt.set(camera.position.x-16,camera.position.y-23,camera.position.z-33);camera.lookAt(lookAt);camera.updateMatrixWorld();}/* AAA 2: the roof camera from this frame's car (above) */if(world.trainRun)stationLife.update(world.trainRun.states,performance.now()/1000,location,talkingIdRef.current??hoveredNpcId);trainRide.frame(trainFrame.dt,reduced);if(!learningFormat.current)trainRide.applyCamera(camera,dt,reduced);trainPassengers.update(world.trainRun??null,(trainNowSec===trainNowSec?trainNowSec:trainClockSec()),camera,trainRide.train,effectiveTier(),reduced);trainTalk.frame(camera,trainRide.active?trainRide.train:-1,trainRide.standing,location.x,location.z,talkingIdRef.current,dt,reduced);/* train-talk */kenjiFig.update(world.trainRun??null,camera,trainRide.train,trainFrame.dt,(trainNowSec===trainNowSec?trainNowSec:trainClockSec()),reduced);trainTalk.syncTag();/* shot 91: Kenji's tag after he moves */if(!tunnelWalk.state.active){if(!comicBore)TUNNEL_TRAIN_LAMP.value.w=0;/* comic bore: the camera section above owns it (a train's headlight on the walls for any viewer) */tunnelFx.shake=0;tunnelWalk.state.trainSide=0;tunnelWalk.state.scan=false;}if(tunnelWalk.state.active)tunnelTrain();else if(tr.knock&&rideRef.current!=='jetpack'&&!trainBonk.active&&!trainRide.active&&!water.inWater&&startBonk(tr.knock,tr.knockX,tr.knockZ,tr.dirX,tr.dirZ,trainDeckAt(location.x,location.z))){/* thrown clear (trainBonk) */}else if(tr.nudgeX||tr.nudgeZ){location.x+=tr.nudgeX;location.z+=tr.nudgeZ;visualLocation.x+=tr.nudgeX;visualLocation.z+=tr.nudgeZ;player.root.position.x+=tr.nudgeX;player.root.position.z+=tr.nudgeZ;camera.position.x+=tr.nudgeX;camera.position.z+=tr.nudgeZ;camera.updateMatrixWorld();}/* AAA 2: the block-and-slide clamp moves me, my rig and the follow camera together this frame (it moved only the location: the drawn rig and the camera caught up a frame later) */if(tr.note)showSeatNote(tr.note);
        if(bonkShown){const pr=player.root.position;bonkBubble.follow(0,pr.x,bubbleY(pr.x,pr.y+3.1,pr.z),pr.z);bonkBubble.update(dt,reduced);bonkShown=bonkBubble.active(0);}
        const driverView=trainRide.active&&trainRide.view==='driver';/* AAA 2: the Driver's view hides Kenji and his bubble; his warnings come as the ride's note */if(tr.say&&driverView)trainRideStore.set({note:tr.say,notes:trainRideStore.get().notes+1});else if(tr.say){kenjiBubble.show(0,tr.say,KENJI.bubbleS);kenjiShown=true;}if(kenjiShown&&driverView){kenjiBubble.hide(0);kenjiBubble.update(dt,reduced);kenjiShown=kenjiBubble.active(0);}else if(kenjiShown){if(tr.sayTrain>=0)kenjiBubble.follow(0,tr.cabX,bubbleY(tr.cabX,tr.cabY,tr.cabZ),tr.cabZ);else kenjiBubble.hide(0);kenjiBubble.update(dt,reduced);kenjiShown=kenjiBubble.active(0);}}// Conductor Kenji: only while a line shows// Island Line trains (trainRunning.ts): timetable positions, crossings, boards, people on the track
      world.updateSharks(active&&!learning?heldDt:0,reduced||heat.staticAmbience,camera,location);// Coral Cay sharks: sleep when far/off screen
      if(!s2In())openSea.update(active&&!learning?heldDt:0,reduced||heat.staticAmbience,world.sharks.frustum,location);if(openSea.spot(dt,location.x,location.z,water.inWater)){countRaySpot();const k=openSea.lastSpotted();if(k&&!raysTaught.has(k)){raysTaught.add(k);waterStore.set({rayLesson:++rayLessons,rayKind:k});}}// open-sea whale sharks + rays: capped, far ones at 15 Hz
      // Reef discovery (Oct 21 2026, reefDiscovery.ts): the once-per-zone "Something shimmers over there" hint while flying or swimming, 2 Hz.
      reefHints.step(active&&!learning?dt:0,location.x,location.z,active&&!learning&&!lessonRef.current&&!fieldMenu.current&&!jobActiveRef.current&&!dive.diving&&!dive.session.state.near/* Oct 25 2026: not over another zone's Explore prompt */&&(water.inWater/* Oct 25 2026: wading in counts too (the kid is heading out to sea) */||rideRef.current==='jetpack'),dive.diving,dive.diving?diveStore.get().spot:'',camera.matrixWorld.elements);
      world.updateLighthouse(active&&!learning&&!backgroundFrozen?heldDt:0,timeRef.current,reduced||heat.staticAmbience||heat.governor.last.state==='slow',camera,location);// East Jetty beam: night/dusk only, sleeps far/off-screen
      // Fuel (docs/economy/FUEL_2026-09-30.md): charge this tick's movement; out of fuel on a ride/jetpack → land and walk.
      // Bug A6: the arrival burst and the opening jetpack hover are scripted, not the player's travel: free until the first move.
      if(!fuelArmed&&(Math.hypot(input.current.x,input.current.z)>.1||keys.size>0||Math.hypot(velocity.x,velocity.z)>.5)&&characterArrival.getState().done)fuelArmed=true;
      if(hudTick&&fuelTravel(now,rideRef.current,location.x,location.z,input.current.sprint||keys.has('shift'),!active||!!learning||!!lessonRef.current||fieldMenu.current||streetTraffic.rider.index>=0,rideRef.current==='jetpack'&&overLand(flight.height)>.5,!fuelArmed,Math.hypot(driveX,driveZ)>.1||rideRef.current==='jetpack'&&(flight.takeoffTime<1.05||jetActions.state.phase==='dash'||jetActions.state.phase==='charge'||jetActions.state.phase==='blast'))&&rideRef.current!=='walk'&&pendingRide.current!=='walk'){if(rideRef.current==='jetpack')pendingRide.current='walk';else{rideRef.current='walk';setRideMode('walk');}}
      if(hudTick){if(active&&!fieldMenu.current&&!lessonRef.current&&rideRef.current!=='jetpack'&&!rooftop.state.falling&&Math.abs(player.root.position.y-fieldSurfaceHeight(location.x,location.z))<1){const visited=nearestVenue(location.x,location.z);if(visited)recordQuestVisit(visited.id);}const nextJuggling=rideRef.current==='walk'&&(walkBall.state.mode==='juggle'||walkBall.state.mode==='wall-juggle'||walkBall.state.mode==='sky');/* the keep-ups pill (lib/town/keepUps.ts): polled on the HUD tick, so it also ends when a ride / the sea resets the ball */if(walkBall.state.streak!==hudStreak){const step=keepUpStep(hudStreak,walkBall.state.streak);hudStreak=walkBall.state.streak;let newBest=false;if(step.finished>0){const r=recordStreak(step.finished);newBest=r.newBest&&step.finished>=2;setKeepBest(r.best);}if(step.view)setKeepUps({...step.view,newBest:!step.view.live&&newBest,key:step.view.live?0:++streakKey});}if(hudJuggling!==nextJuggling){hudJuggling=nextJuggling;setJuggling(nextJuggling);}if(hudX!==location.x||hudZ!==location.z){hudX=location.x;hudZ=location.z;positionStore.publish({x:hudX,z:hudZ});const zone=zoneAt(hudX,hudZ);if(zone!==zoneRef.current){zoneRef.current=zone;setLocationZone(zone);}}lastHud=now;}
      const mobileEntry=coarse||fullWidth<=600;
      const entries=[['arcade',nearArcade,103,11,-53,world.arcadeBounds],['coaches',nearCoaches,161,11.8,-37,world.coachesBounds],['museum',nearMuseum,168,9.5,186,world.museumBounds],['shop',nearShop,SHOP_DOOR.x,4.4,SHOP_DOOR.front,shopBounds],['konbini',nearKonbiniMain,KONBINI_DOORS.main.x,3.2,KONBINI_DOORS.main.front,konbiniBounds.main],['caykonbini',nearKonbiniCay,KONBINI_DOORS.cay.x,3.1,KONBINI_DOORS.cay.front,konbiniBounds.cay]] as const;
      const truckCandidate=canEnter&&rideRef.current==='jetpack'&&truckLanding===null&&!pendingRide.current?streetTraffic.landingTruckAt(location.x,location.z):undefined;
      nearbyTruck.current=truckCandidate?.index??null;
      // Ride prompts sit in the HUD stack's task slot (docs/ui/HUD_STACK.md): the stack places them, the arbiter shows them.
      const riding=canEnter&&streetTraffic.rider.index>=0;
      const exitPrompt=uiElement<HTMLButtonElement>('[data-truck-exit]');if(exitPrompt)setUIHidden(exitPrompt,!(riding&&hudFocusNow==='hop-off'));
      const truckPrompt=uiElement<HTMLButtonElement>('[data-truck-land]');if(truckPrompt)setUIHidden(truckPrompt,!(truckCandidate&&hudFocusNow==='land-truck'));
      let closestEntry:typeof entries[number][0]|undefined,closestEntryDistance=Infinity;
      // One contextual action on desktop and touch. Explicit hover wins over proximity.
      if(!truckCandidate&&streetTraffic.rider.index<0)for(const [kind,near,x,,z,bounds] of entries){
        const prompt=uiElement<HTMLButtonElement>(`[data-${kind}-enter]`);
        const hoverEntry=canEnter&&!mobileEntry&&((kind===buildingHoverKind&&now<buildingHoverUntil)||!!prompt?.matches(':hover'))&&(boxNear('building',bounds)||kind==='museum'&&boxNear('building',world.museumWingBounds));
        if(mobileEntry?!near&&!flightNear(bounds):!near&&!hoverEntry)continue;
        // Distance to the DOOR (QA Nov 14 2026): the Arcade and Coaches tuples carry the building's middle (5 and 4 m inside the
        // door) for the prompt, so Haruto at the Arcade door always out-ranked Enter and a phone player could not get in.
        const doorZ=kind==='arcade'?ARCADE_DOOR.z:kind==='coaches'?COACHES_DOOR.z:z;
        const distance=hoverEntry?-1:(location.x-x)**2+(location.z-doorZ)**2;
        if(distance<closestEntryDistance){closestEntry=kind;closestEntryDistance=distance;}
      }
      let shownEntry=false;
      for(const [kind,,x,y,z] of entries){const prompt=uiElement<HTMLButtonElement>(`[data-${kind}-enter]`);if(prompt){let hidden=kind!==closestEntry||hudFocusNow!=='enter';if(!hidden){storePromptPoint.set(x,y+lateLift(x,z),z).project(camera);hidden=storePromptPoint.z< -1||storePromptPoint.z>1||rideRef.current==='jetpack'&&(Math.abs(storePromptPoint.x)>1.05||Math.abs(storePromptPoint.y)>1.05);/* flying: a building that is out of view shows no Enter button (owner, Oct 24 2026) */if(!hidden)placeEntryPrompt(prompt,T.MathUtils.clamp((storePromptPoint.x+1)*fullWidth/2,75,fullWidth-75),T.MathUtils.clamp((1-storePromptPoint.y)*fullHeight/2,90,fullHeight-160));}if(!hidden)shownEntry=true;setUIHidden(prompt,hidden);}}
      // Job edge arrow (Oct 1 2026: every job, not only Wall rebounds' circle): toward the beacon's goal (the loose ball, the ball
      // box, the next mark, the pump station…) while it is off screen. HUD tick only, style written on change.
      if(hudTick){const el=uiElement<HTMLElement>('[data-job-spot-arrow]');if(el){const spot=jobs.arrowGoal;let show=false;
        if(spot&&canEnter){jobSpotV.set(spot.x,rooftop.surface(spot.x,spot.z)+.2,spot.z).project(camera);let x=jobSpotV.x,y=jobSpotV.y;const behind=jobSpotV.z>1;
          if(behind||Math.abs(x)>.9||Math.abs(y)>.9){show=true;if(behind){x=-x;y=-y;}const m=Math.max(Math.abs(x),Math.abs(y))||1;x/=m;y/=m;
            const t=`translate(${Math.round((x*.84+1)/2*fullWidth)}px,${Math.round((1-y*.8)/2*fullHeight)}px) rotate(${Math.atan2(-y,x).toFixed(2)}rad)`;if(el.style.transform!==t)el.style.transform=t;}}
        if(el.hidden!==!show)setUIHidden(el,!show);}}
      const vendingPrompt=uiElement<HTMLButtonElement>('[data-vending-go]');
      const vendingTarget=vending.update({now,dt,reduced,hoverRay:hoverPoint&&canEnter?(characterRay.setFromCamera(hoverPoint,camera),characterRay):null,canEnter,location,groundY:player.root.position.y,camera,width:fullWidth,height:fullHeight,hidePrompt:hudFocusNow!=='vending'||rideRef.current==='jetpack'||water.inWater/* Go only on foot, scooter, bike or moped (owner, Oct 24 2026) */,prompt:vendingPrompt??null,placeUI:placeEntryPrompt,setUIHidden,onHoverStart:()=>sound.sceneHover(rideRef.current==='jetpack')});
      if(vending.hovered)renderer.domElement.style.cursor='pointer';
      vendingKick.update(active&&!fieldMenu.current?dt:0,camera,reduced,fullWidth,fullHeight,active&&!fieldMenu.current&&!learning);
      const fishingHover=fishing.update({x:location.x,z:location.z,onFoot:rideRef.current!=='jetpack'&&!rooftop.state.falling&&streetTraffic.rider.index<0&&overLand(player.root.position.y)<1.2&&!water.inWater,canEnter,ray:hoverPoint&&canEnter?characterRay:null,now,dt,elapsed,reduced,camera,width:fullWidth,height:fullHeight,mobile:mobileEntry,blocked:hudFocusNow!=='fish'&&hudFocusNow!=='sell',ui:uiElement,place:placeEntryPrompt,hide:setUIHidden});
      const summitWant=summitFun.update({now,dt,elapsed,reduced,camera,width:fullWidth,height:fullHeight,x:location.x,z:location.z,onFoot:active&&rideRef.current==='walk'&&!rooftop.state.falling&&streetTraffic.rider.index<0,canEnter,sunset:timeRef.current==='sunset',focusKey:hudFocusNow==='enter'?focusArbiter.current?.key??null:null,ui:uiElement,place:placeEntryPrompt,hide:setUIHidden});
      practice.update({dt:active?dt:0,reduced,camera,allowed:!lessonRef.current&&summitFun.kickPhase==='idle'&&!liveJoin.joined&&!liveKnockout.joined&&!trainRide.active&&rideRef.current!=='jetpack'&&!rooftop.state.falling&&!water.inWater&&!zipline.active&&!animalRides.riding&&streetTraffic.rider.index<0});// Summit 5s practice
      const cannonWant=cannon.update({dt,reduced,camera,width:fullWidth,height:fullHeight,x:location.x,z:location.z,onFoot:active&&rideRef.current==='walk'&&!rooftop.state.falling&&streetTraffic.rider.index<0,canEnter,focusKey:hudFocusNow==='enter'?focusArbiter.current?.key??null:null,ui:uiElement,place:placeEntryPrompt,hide:setUIHidden});// Ball Cannon
      wildBugs.update({dt:active&&!backgroundFrozen?heldDt:0,x:location.x,z:location.z,night:timeRef.current==='night',sunset:timeRef.current==='sunset',tier:heat.tier,reduced,phone:quality.phone,busy:!!jobs.run&&!jobs.swarmJob,job:jobs.swarmJob});
      const easelWant=easel.update({x:location.x,z:location.z,onGround:active&&rideRef.current!=='jetpack'&&!rooftop.state.falling&&streetTraffic.rider.index<0,canEnter,camera,width:fullWidth,height:fullHeight,focusKey:hudFocusNow==='enter'?focusArbiter.current?.key??null:null,ui:uiElement,place:placeEntryPrompt,hide:setUIHidden});// Summit Isle painting easel
      const gashaWant=gashaPrompt.update({x:location.x,z:location.z,groundY:player.root.position.y,onFoot:active&&rideRef.current!=='jetpack'&&!rooftop.state.falling&&streetTraffic.rider.index<0&&!water.inWater,canEnter,focusKey:hudFocusNow==='enter'?focusArbiter.current?.key??null:null,panelOpen:gashaponPanel.get()!==null,camera,width:fullWidth,height:fullHeight,ui:uiElement,place:placeEntryPrompt,hide:setUIHidden,dt,reduced});// gashapon capsule machines
      const zipWant=zipline.update({x:location.x,z:location.z,onFoot:active&&rideRef.current==='walk'&&!rooftop.state.falling&&streetTraffic.rider.index<0,onRide:active&&rideRef.current!=='walk'&&rideRef.current!=='jetpack'&&!rooftop.state.falling&&streetTraffic.rider.index<0&&rampMotion.state.phase!=='air',canEnter,reduced,camera,width:fullWidth,height:fullHeight,focusKey:hudFocusNow==='enter'?focusArbiter.current?.key??null:null,ui:uiElement,place:placeEntryPrompt,hide:setUIHidden});// the zipline tower
      const trainWant=trainRide.want(location.x,location.z,rooftop.state.height,canEnter&&active&&canBoardFrom(rideRef.current)&&(rideRef.current==='walk'||rampMotion.state.phase!=='air')&&!rooftop.state.falling&&streetTraffic.rider.index<0);/* on foot or the scooter / bike / moped (owner, Nov 25): not the jetpack */// the Island Line: Board on a platform
      const stampWant=stampPrompt.update({x:location.x,z:location.z,groundY:player.root.position.y,onFoot:active&&rideRef.current!=='jetpack'&&!rooftop.state.falling&&streetTraffic.rider.index<0&&!water.inWater,canEnter,focusKey:hudFocusNow==='enter'?focusArbiter.current?.key??null:null,camera,width:fullWidth,height:fullHeight,ui:uiElement,place:placeEntryPrompt,hide:setUIHidden,dt,reduced});// Island stamp book: a station house
      const pa={x:location.x,z:location.z,y:groundY/* x1 (B3): a stadium prompt shows on its own level only */,onFoot:active&&rideRef.current!=='jetpack'&&!rooftop.state.falling&&streetTraffic.rider.index<0&&!water.inWater,wading:active&&rideRef.current==='walk'&&!rooftop.state.falling&&streetTraffic.rider.index<0&&water.inWater/* the sandbar's castle has sea on both sides (sandIsland.ts) */,canEnter,focusKey:hudFocusNow==='enter'?focusArbiter.current?.key??null:null,camera,width:fullWidth,height:fullHeight,ui:uiElement,place:placeEntryPrompt,hide:setUIHidden};/* stadium-fix1: one prompt-argument object for the café and the stadium stores (first-frame JS) */const s2Want=s2Stores?s2Stores.update(pa):null;const sandWant=SAND.s?.(pa)??(SAND.u?SAND.u(pa):null);/* stadium stores (S2, dark) */const cafeWant=cafePrompt.update({...pa,canEnter:canEnter&&!jobs.run,dt,reduced});// Café by the Sea: Visit café
      {const dc=Math.hypot(location.x-CAFE.x,location.z-CAFE.z);if(dc<90&&performance.now()-cafeBoardAt>600000){cafeBoardAt=performance.now();loadIslandNews('scores').then(feed=>{const b=chalkFixtures(feed,Date.now());world.cafe?.drawFixtures(b.title,b.lines);}).catch(()=>{});}}/* the café chalkboard: today's real fixtures, once per 10 min while near (cached feed) */
      if(animals){const F=animalsFrame;F.dt=active&&!backgroundFrozen?dt:0;F.x=location.x;F.y=player.root.position.y;F.z=location.z;F.speed=Math.hypot(velocity.x,velocity.z);F.ball=walkBall.state;F.night=timeRef.current==='night';F.reduced=reduced||heat.staticAmbience;F.tier=heat.tier;animals.update(F);}
      if(gardenLife){const F=gardenFrame;F.dt=active&&!backgroundFrozen?dt:0;F.x=location.x;F.y=player.root.position.y;F.z=location.z;F.speed=Math.hypot(velocity.x,velocity.z);F.ball=walkBall.state;F.night=timeRef.current==='night';F.dusk=timeRef.current!=='day';F.reduced=reduced||heat.staticAmbience;F.tier=heat.tier;gardenLife.update(F);}
      cafeButterflies.update(active?dt:0,{x:location.x,z:location.z,speed:Math.hypot(velocity.x,velocity.z),camera,reduced:reduced||heat.staticAmbience,night:timeRef.current==='night',tier:heat.tier,phone:quality.phone});
      insects?.update({dt:active&&!backgroundFrozen?dt:0,x:location.x,y:player.root.position.y,z:location.z,speed:Math.hypot(velocity.x,velocity.z),height:fullHeight,night:timeRef.current==='night',reduced:reduced||heat.staticAmbience,tier:heat.tier,me:player.root,ball:walkBall.state});
      const cafeNetK=CAFE_NET_OPEN&&cafeButterflies.active&&pondNetAllowed({ride:rideRef.current,onGround:!rooftop.state.falling&&!rooftop.state.air&&overLand(groundY)<.05,canEnter,job:!!jobs.run,under:water.diveActive,swimming:water.swimming})?cafeButterflies.nearFly(location.x,location.z,CAFE_BUTTERFLIES.net):-1;
      const cafeNetWant=cafeNetK>=0?{key:CAFE_BUTTERFLIES.key,distance:Math.hypot(cafeButterflies.flyAt(cafeNetK,cafeNetAt).x-location.x,cafeNetAt.z-location.z)}:null;
      {const prompt=uiElement<HTMLButtonElement>('[data-cafe-net]');if(prompt){let hidden=!(cafeNetWant&&hudFocusNow==='enter'&&focusArbiter.current?.key===CAFE_BUTTERFLIES.key);if(!hidden){ladderPromptV.set(cafeNetAt.x,cafeNetAt.y+.9,cafeNetAt.z).project(camera);hidden=ladderPromptV.z< -1||ladderPromptV.z>1;if(!hidden)placeEntryPrompt(prompt,T.MathUtils.clamp((ladderPromptV.x+1)*fullWidth/2,90,fullWidth-90),T.MathUtils.clamp((1-ladderPromptV.y)*fullHeight/2,90,fullHeight-160));}setUIHidden(prompt,hidden);}}
      boardPromptShown=!!trainWant&&hudFocusNow==='enter'&&focusArbiter.current?.key===TRAIN_BOARD_KEY;trainRide.prompt(uiElement<HTMLButtonElement>('[data-train-board]'),boardPromptShown,camera,fullWidth,fullHeight,placeEntryPrompt,setUIHidden);
      if(!s2In())orchard.update({dt:active?dt:0,x:location.x,z:location.z,y:player.root.position.y,onFoot:active&&rideRef.current==='walk'&&!rooftop.state.falling&&streetTraffic.rider.index<0&&!jobs.run,shown:world.westShown,reduced});// Stadium Park orchards
      flagKick.update({dt,x:location.x,z:location.z,yaw:player.root.rotation.y,onFoot:active&&rideRef.current==='walk'&&!rooftop.state.falling&&streetTraffic.rider.index<0,canEnter:canEnter&&!jobs.run,reduced});// plaza flag pole kick
      const forageWant=forage.update({dt,x:location.x,z:location.z,onFoot:active&&rideRef.current==='walk'&&!rooftop.state.falling&&streetTraffic.rider.index<0,
        arrival:!active||streetTraffic.rider.index>=0||rooftop.state.falling?null:rideRef.current==='jetpack'?((jetActions.state.phase==='idle'||jetActions.state.phase==='parachute')&&!pendingRide.current&&!flight.landing&&flight.takeoffTime>=1.05?'fly':null):rideRef.current!=='walk'&&rampMotion.state.phase!=='air'?'ride':null,
        air:()=>flight.height-rooftop.surface(location.x,location.z,Infinity),canEnter:canEnter&&!jobs.run,frozen:backgroundFrozen,reduced,camera,width:fullWidth,height:fullHeight,focusKey:hudFocusNow==='enter'?focusArbiter.current?.key??null:null,ui:uiElement,place:placeEntryPrompt,hide:setUIHidden});// Summit Isle fruit trees
      propKick.update({dt,x:location.x,z:location.z,yaw:player.root.rotation.y,onFoot:active&&rideRef.current==='walk'&&!rooftop.state.falling&&streetTraffic.rider.index<0,canEnter:canEnter&&!jobs.run,reduced});// lamp / post / gashapon kick (after the tree and flag kicks)
      const beachWant=beach.update({dt,x:location.x,z:location.z,onFoot:active&&(rideRef.current==='walk'||rideRef.current==='bike'||rideRef.current==='scooter'||rideRef.current==='moped')&&!rooftop.state.falling&&streetTraffic.rider.index<0,canEnter:canEnter&&!jobs.run,frozen:backgroundFrozen,reduced,camera,width:fullWidth,height:fullHeight,focusKey:hudFocusNow==='enter'?focusArbiter.current?.key??null:null,ui:uiElement,place:placeEntryPrompt,hide:setUIHidden});// Beachcombing
      // Water P1b (animalRides.ts): "Hang on!" over the nearest manta / the whale shark (the 10 Hz pick), the island's prompt style.
      const rideNear=canEnter?animalRides.state.near:null,rideWant=rideNear?{key:'ride',distance:animalRides.state.nearDist}:null;
      {const prompt=uiElement<HTMLButtonElement>('[data-ride-grab]');if(prompt){let hidden=!(rideNear&&hudFocusNow==='enter'&&focusArbiter.current?.key==='ride');
        if(!hidden&&rideNear){animalRides.anchor(rideNear,ridePromptPoint);ridePromptV.set(ridePromptPoint.x,WATER_LEVEL+1.4,ridePromptPoint.z).project(camera);hidden=ridePromptV.z< -1||ridePromptV.z>1;
          if(!hidden){placeEntryPrompt(prompt,T.MathUtils.clamp((ridePromptV.x+1)*fullWidth/2,90,fullWidth-90),T.MathUtils.clamp((1-ridePromptV.y)*fullHeight/2,90,fullHeight-160));
            if(ridePromptKind!==rideNear.kind){ridePromptKind=rideNear.kind;prompt.setAttribute('aria-label',RIDE_PROMPT_LABEL[rideNear.kind]);prompt.dataset.rideGrab=rideNear.kind;}}}
        if(prompt.hidden!==hidden)setUIHidden(prompt,hidden);ridePromptShown=!hidden;}}
      // The lighthouse ladder (lighthouseLadder.ts): "Climb" at its foot, "Climb down" at the gallery's gate (on foot; pushing works too).
      const ladderKind=canEnter&&rideRef.current==='walk'&&!rooftop.ladder.active&&!rooftop.state.falling?(nearLadderFoot(location.x,location.z,rooftop.state.height,1.5)?1:atLadderGate(location.x,location.z,rooftop.state.height,1.3)?2:0):0;
      if(stadLag){stadArea=stadiumArea(stadArea,location.x,location.z);heat.stadium(stadArea,stadiumSit.live,now);}
      {const se=stadiumMatch;stadiumSit.match(se&&!se.dormant?se:null,now,reduced);{const sf=stadiumFrame,me=camera.matrixWorld.elements;sf.x=location.x;sf.z=location.z;sf.h=rideRef.current==='jetpack'?flight.height:rooftop.state.height;sf.rx=me[0];sf.rz=me[2];sf.lite=heat.tier>=2||heat.saver;sf.sim=se&&!se.dormant?se.sim:null;stadiumAudio.update(dt,sf);music.setStadiumFade(stadiumAudio.musicFade);if(seaSound){const q=seaFrame;q.x=sf.x;q.z=sf.z;q.h=sf.h;q.rx=sf.rx;q.rz=sf.rz;q.swimming=water.inWater&&rideRef.current!=='jetpack';seaSound.update(dt,q,stadiumAudio.presence);}}{const cue=stadiumMedia.update(stadiumMediaAt?(now-stadiumMediaAt)/1000:0,location,se&&!se.dormant?se.ball.position:null,reduced,effectiveTier());/* the bench, the mascot and the public-viewing fans answer the match (the shared emote answers, islandNpcs.react; hidden fans return null) */if(cue.goal){islandNpcs.react(STADIUM_MASCOT_ID,EMOTE.Dance,reduced);for(const id of STADIUM_GESTURERS)islandNpcs.react(id,EMOTE.Cheer,reduced);for(let i=0;i<STADIUM_VIEWERS.length;i++)islandNpcs.react(STADIUM_VIEWERS[i],i%3===1?EMOTE.Dance:EMOTE.Cheer,reduced);}else if(cue.miss){let said=false;for(const id of STADIUM_VIEWERS){const n=islandNpcs.react(id,EMOTE.WellPlayed,reduced);if(n&&!said&&Math.hypot(n.position.x-location.x,n.position.z-location.z)<45){said=true;emoteBubbles.showText('Ooh, so close!',2.2,n.position.x,n.position.y+2.6,n.position.z);}}}else if(cue.gesture>=0)islandNpcs.react(STADIUM_GESTURERS[cue.gesture%STADIUM_GESTURERS.length],STADIUM_GESTURES[cue.gesture%STADIUM_GESTURES.length],reduced);}stadiumMediaAt=now;sound.stadiumCrowd(stadiumAudio.supported?0:stadiumSit.ambience);/* the old single loop only where OfflineAudioContext is missing */stadiumSit.bar(uiElement<HTMLElement>('[data-field="stadium"][data-live-bar]'));}// West Stadium (phase 3): the big screen's score, the stand view's ball follow
      const sitOk=canEnter&&rideRef.current==='walk'&&!rooftop.state.falling&&!rooftop.ladder.active&&streetTraffic.rider.index<0,sitWant=stadiumSit.want(/* stadium-stands: Sit is on in the new bowl too (its seat table: stadium2/standsSeats.ts via stadiumSeats nearestSeat) */location.x,location.z,rooftop.state.height,sitOk);// West Stadium: Sit / Stand up
      const cafeSitWant=cafeSeat.want(location.x,location.z,rooftop.state.height,sitOk);
      cafeSeat.prompt(uiElement<HTMLButtonElement>('[data-cafe-sit]'),!!cafeSitWant&&hudFocusNow==='enter'&&focusArbiter.current?.key===CAFE_SEAT_KEY,camera,fullWidth,fullHeight,placeEntryPrompt,setUIHidden);
      stadiumSit.prompt(uiElement<HTMLButtonElement>('[data-stadium-sit]'),!!sitWant&&hudFocusNow==='enter'&&focusArbiter.current?.key===STADIUM_SIT_KEY,camera,fullWidth,fullHeight,placeEntryPrompt,setUIHidden);
      // Stadium Park pond: Net it over a dragonfly within reach (on foot, free to act; pondBugs.ts).
      const pondNetK=pondLife.active&&pondNetAllowed({ride:rideRef.current,onGround:!rooftop.state.falling&&!rooftop.state.air&&overLand(groundY)<.05,canEnter,job:!!jobs.run,under:water.diveActive,swimming:water.swimming})?pondLife.nearFly(location.x,location.z,POND_NET.range):-1;
      const pondNetWant=pondNetK>=0?{key:POND_NET.key,distance:Math.hypot(pondLife.flyAt(pondNetK,pondNetAt).x-location.x,pondNetAt.z-location.z)}:null;
      {const prompt=uiElement<HTMLButtonElement>('[data-pond-net]');if(prompt){let hidden=!(pondNetWant&&hudFocusNow==='enter'&&focusArbiter.current?.key===POND_NET.key);
        if(!hidden){ladderPromptV.set(pondNetAt.x,pondNetAt.y+.9,pondNetAt.z).project(camera);hidden=ladderPromptV.z< -1||ladderPromptV.z>1;
          if(!hidden)placeEntryPrompt(prompt,T.MathUtils.clamp((ladderPromptV.x+1)*fullWidth/2,90,fullWidth-90),T.MathUtils.clamp((1-ladderPromptV.y)*fullHeight/2,90,fullHeight-160));}
        setUIHidden(prompt,hidden);}}
      const ladderWant=ladderKind?{key:'ladder',distance:ladderKind===1?Math.hypot(ladderFootX-location.x,ladderFootZ-location.z):Math.hypot(ladderGateX-location.x,ladderGateZ-location.z)}:null;
      {const prompt=uiElement<HTMLButtonElement>('[data-ladder-go]');if(prompt){let hidden=!(ladderWant&&hudFocusNow==='enter'&&focusArbiter.current?.key==='ladder');
        if(!hidden){const down=ladderKind===2;ladderPromptV.set(down?ladderGateX:ladderFootX,(down?rooftop.state.height+4.8:2.3),down?ladderGateZ:ladderFootZ).project(camera);hidden=ladderPromptV.z< -1||ladderPromptV.z>1;
          if(!hidden){placeEntryPrompt(prompt,T.MathUtils.clamp((ladderPromptV.x+1)*fullWidth/2,90,fullWidth-90),T.MathUtils.clamp((1-ladderPromptV.y)*fullHeight/2,90,fullHeight-160));
            if(ladderPromptDown!==down){ladderPromptDown=down;prompt.textContent=down?'Climb down':'Climb';prompt.setAttribute('aria-label',down?'Climb down the ladder':'Climb the ladder');}}}
        if(prompt.hidden!==hidden)setUIHidden(prompt,hidden);}}
      if((rideRef.current as string)==='jetpack')dive.scan(0,location.x,location.z,false);/* Oct 20 2026 (user: Explore + Breath stayed on screen after flying away): the water step that runs the scan is skipped while flying, so clear the patch and the breath pill here */
      dive.prompt(camera,fullWidth,fullHeight,canEnter&&hudFocusNow==='enter'&&focusArbiter.current?.key==='dive');if(party){const ns=dive.session.state.near;party.muteRoomHint(dive.promptShown&&ns?reefRoom(ns.area):-1);}/* shared reefs: the invite carries the count, so that flag's hint steps aside */// water P2: "Dive" over the buoy (while in the patch)
      if(fishingHover.hoverStarted)sound.sceneHover(false);if(fishingHover.hovered)renderer.domElement.style.cursor='pointer';
      // HUD stack arbiter (lib/ui/hudStack.ts, docs/ui/HUD_STACK.md): on the HUD tick, every prompt that wants the focus slot
      // competes (ride > job sign > nearest proximity action > Spot it > hint > Learn Plays, with hysteresis); only a change
      // re-renders. The prompts above read hudFocusNow, so exactly one shows.
      if(hudTick&&hands){hands.update({x:location.x,z:location.z,y:rooftop.state.height,yaw:player.root.rotation.y,away:handsAway(),wait:!canEnter||rooftop.state.falling||!!rooftop.state.air,phone:fullHeight>fullWidth},now);}
      if(hudTick){const cands:HudCandidate[]=[],jobView=jobs.getView();
        if(riding)cands.push({kind:'hop-off',distance:0});
        if(truckCandidate)cands.push({kind:'land-truck',distance:0});
        if(jobView.near){const board=jobById(jobView.near)?.board;cands.push({kind:'job-offer',key:jobView.near,distance:board?Math.hypot(board.x-location.x,board.z-location.z):0});}
        else if(jobView.stand)cands.push({kind:'job-offer',key:'farm-stand',distance:Math.hypot(FARM_STAND_SELL.x-location.x,FARM_STAND_SELL.z-location.z)});// the farm stand's Sell button shares the job-sign slot
        const npc=nearbyNpcRef.current;if(npc)cands.push({kind:'talk',key:npc.id,distance:Math.hypot(npc.x-location.x,npc.z-location.z)});
        if(closestEntry)cands.push({kind:'enter',key:closestEntry,distance:closestEntryDistance<0?-1:Math.sqrt(closestEntryDistance)});
        if(vendingTarget)cands.push({kind:'vending',key:vendingTarget,distance:vending.targetDistance,pri:stampWant?PRI_STAMP:0/* Jan 2 2027: a peer of the stamp only where there is one: at 1 everywhere it beat the Konbini's Enter on half its doorstep */});/* final verify Nov 24 2026: the station drink machines sit on the back of the station house, so the machine and Collect stamp are peers (the nearer wins); at pri 0 the stamp always won and the machine could not be used */
        if(fishingHover.wants)cands.push({kind:fishingHover.wants,distance:fishingHover.wantsDistance});
        if(summitWant)cands.push({kind:'enter',key:summitWant.key,distance:summitWant.distance});if(cannonWant)cands.push({kind:'enter',key:cannonWant.key,distance:cannonWant.distance});// Summit Kick post / Ball Cannon
        if(easelWant)cands.push({kind:'enter',key:easelWant.key,distance:easelWant.distance});if(gashaWant)cands.push({kind:'enter',key:gashaWant.key,distance:gashaWant.distance});/* gashapon */// Summit Isle painting easel
        if(zipWant)cands.push({kind:'enter',key:zipWant.key,distance:zipWant.distance});if(sandWant)cands.push({kind:'enter',key:sandWant.key,distance:sandWant.distance});// the zipline tower
        if(trainWant)cands.push({kind:'enter',key:trainWant.key,distance:trainWant.distance,pri:PRI_BOARD});if(stampWant)cands.push({kind:'enter',key:stampWant.key,distance:trainWant&&stampWant.distance<0?0:stampWant.distance/* AUDIT20-FIX: a train at the platform: a hovered station house is no hover (the pointer left on Collect / Stamped held it: no Board on desktop at North) */,pri:PRI_STAMP});if(cafeWant)cands.push({kind:'enter',key:cafeWant.key,distance:cafeWant.distance});if(s2Want)cands.push({kind:'enter',key:s2Want.key,distance:s2Want.distance});if(cafeNetWant)cands.push({kind:'enter',key:cafeNetWant.key,distance:cafeNetWant.distance});/* Café by the Sea: Visit café, Net it (garden monarchs) *//* owner (Nov 24 2026): Board > Collect stamp > Talk; a hovered target wins */// a station house: Collect stamp// a train at the platform: Board
        if(forageWant)cands.push({kind:'enter',key:forageWant.key,distance:forageWant.distance});// Summit Isle fruit tree
        if(beachWant)cands.push({kind:'enter',key:beachWant.key,distance:beachWant.distance});// Beachcombing find
        if(ladderWant)cands.push({kind:'enter',key:ladderWant.key,distance:ladderWant.distance});// the lighthouse ladder
        if(sitWant&&!sitYieldsToTalk(stadiumSit.seated,npc?Math.hypot(npc.x-location.x,npc.z-location.z):null))cands.push({kind:'enter',key:sitWant.key,distance:sitWant.distance});if(cafeSitWant&&!sitYieldsToTalk(cafeSeat.seated,npc?Math.hypot(npc.x-location.x,npc.z-location.z):null))cands.push({kind:'enter',key:cafeSitWant.key,distance:cafeSitWant.distance});/* the café's view bench */// a stadium seat (steps aside right next to a coach on an aisle)
        if(pondNetWant)cands.push({kind:'enter',key:pondNetWant.key,distance:pondNetWant.distance});// a pond dragonfly
        if(rideWant)cands.push({kind:'enter',key:rideWant.key,distance:rideWant.distance});{const dw=canEnter?dive.want():null;if(dw)cands.push({kind:'enter',key:dw.key,distance:dw.distance});}/* water P2: Dive */diveBuoys.near(location.x,location.z);diveWreckTops.update(location.x,location.z,heat.tier);dive.slots(location.x,location.z);// water P1b: Hang on! (a manta / the whale shark)
        if(spotWaiting.current)cands.push({kind:'spot',distance:0});
        if(coinHintShown||seaNoteShown)cands.push({kind:'hint',distance:0});
        if(visibleVenue)cands.push({kind:'learn',key:visibleVenue,distance:Infinity});
        const next=focusArbiter.choose(cands,{ridingTruck:streetTraffic.rider.index>=0,flying:rideRef.current==='jetpack',jobActive:!!jobView.active||jobCardOpen.current,inGarden:inGarden(location.x,location.z),train:trainRide.active},now)?.kind??null;
        if(next!==hudFocusNow){hudFocusNow=next;setHudFocus(next);}
        emoteReachTick(performance.now()/1000);// the Emote button: only with someone to emote with (flying / swimming: a friend doing the same)
      }
      const contextOwnsAction=hudFocusNow!=='learn';
      if(contextOwnsAction){for(const v of PITCH_BARS){const button=uiElement<HTMLButtonElement>(`[data-field="${v.id}"]`);if(button&&(!button.hidden||!button.disabled||fieldCardExit.has(button))){setUIHidden(button,true);setCardInactive(button);delete button.dataset.leaving;fieldCardExit.delete(button);}}}
      else {
      for(const v of PITCH_BARS){const button=uiElement<HTMLButtonElement>(`[data-field="${v.id}"]`);if(!button)continue;if(v.id===visibleVenue){if(button.hidden||button.disabled){if(button.hidden&&button.hasAttribute('data-live-bar'))liveMatch.barShown(v.id);/* a pitch visit: the Learn + Play bar appeared (deduped per visit in liveMatchEvents) */setUIHidden(button,false);if(button.disabled)button.disabled=false;if(button.tabIndex!==0)button.tabIndex=0;delete button.dataset.leaving;fieldCardExit.delete(button);}}else if(!button.hidden){setCardInactive(button);if(!fieldCardExit.has(button)){fieldCardExit.set(button,now);button.dataset.leaving='true';}if(visibleVenue||reduced||now-fieldCardExit.get(button)!>=350){button.hidden=true;delete button.dataset.leaving;fieldCardExit.delete(button);}}}
      }

      // Dynamic resolution switches at this frame boundary; the canvas CSS size is unchanged, only the drawing buffer.
      const viewMoved=camera.position.distanceToSquared(lastCameraPosition)>1e-6||1-Math.abs(camera.quaternion.dot(lastCameraQuaternion))>1e-9||camera.zoom!==lastCameraZoom;
      comicMotionUpdate(now,viewMoved||Math.hypot(velocity.x,velocity.z)>.1||Boolean(learning&&!quiz?.quiz),paused||Boolean(quiz?.quiz)||aimWaiting);/* ?aa=move proposal (comicLook.ts): the scene target's MSAA follows the SAME moving / sharp signals as the line below */
      const resolution=motionResolution.update(now,viewMoved||Math.hypot(velocity.x,velocity.z)>.1||Boolean(learning&&!quiz?.quiz)||fishActive&&fishing.live/* lag_fishactive: the rod out keeps the moving ratio (no settle step up) */,paused||Boolean(quiz?.quiz)||aimWaiting,idleFrame>0,Math.min(swimRes.cap(now,swimResWater(water.state.phase)),fishRes.cap(now,fishing.live),tabWaterNow(tabWater.cap(now,swimResWater(water.state.phase)||fishing.live)!==Infinity)/* lag_tabpx (DARK): tablet water budget while swimming / diving / the rod out */)/* Dec 5 2026: swimming / diving only, not wading *//* lag_swimres: in the water on the pixel-bound class */);// a rest of 8 s+ on a phone: the moving ratio (REST_SOFT_MS)
      updateHorizonHaze(scene,camera);// the camera is final for this frame (lib/graphics/horizonHaze.ts)
      skyDome?.update(camera,timeRef.current,dt,WATER_UNIFORMS.uSunGlitter.value>0&&!reduced);// drift frozen with the glitter (heat tier >= 2, saver, slow, reduced motion)
      // Near-camera fade (owner, Nov 24 2026; lib/town/trainRide.ts nearHide): riding, a body the camera is in or nearly in (a side
      // view pulled in by the spring arm, a close zoom) is not drawn this frame: me and Conductor Kenji (hysteresis, no allocation).
      if(trainRide.active||trainRide.blend>0){const c=camera.position,pr=player.root.position;meNearHid=nearHide(meNearHid,bodyDist(c.x,c.y,c.z,pr.x,pr.y,pr.z));if(meNearHid)player.root.visible=false;
       const kr=kenjiFig.root;if(kr&&kr.visible&&trainRide.active&&trainRide.view==='driver')kr.visible=false;/* AAA 2: no conductor in the Driver's view */if(kr&&kr.visible){kenjiNearHid=nearHide(kenjiNearHid,bodyDist(c.x,c.y,c.z,kr.position.x,kr.position.y,kr.position.z));if(kenjiNearHid)kr.visible=false;}}else meNearHid=kenjiNearHid=false;
      if(rtOn){/* lag_rt (lag4): the comic targets of the next ratios are made in idle time; a switch waits until its set exists (<= 400 ms) */const tw=tabWaterNow(tabWater.want!==Infinity),a=Math.min(motionResolution.wantSharp,swimRes.want,fishRes.want,tw),b=Math.min(motionResolution.wantMoving,swimRes.want,fishRes.want,tw);/* lag_swimres: the water ratio's set first */if(a!==rtA||b!==rtB||viewportWidth!==rtW||viewportHeight!==rtH){rtA=a;rtB=b;rtW=viewportWidth;rtH=viewportHeight;comicRtWant(renderer,a===b?[a]:[a,b]);}
        const r=rtGate.next(resolution,now,x=>comicRtReady(renderer,x));if(r){renderer.setPixelRatio(r);renderer.setViewport(0,fullHeight-viewportHeight,viewportWidth,viewportHeight);}}
      else if(resolution){renderer.setPixelRatio(resolution);renderer.setViewport(0,fullHeight-viewportHeight,viewportWidth,viewportHeight);}
      stadiumSit.pre(renderer,scene,camera,now);/* arrive (DARK &lag_stadpre=1): one prebuild slice ahead of need */
      stadiumSit.feed(renderer,scene,camera,now,heat.tier,heat.shadowDue,rideRef.current==='walk'&&!rooftop.state.air&&!rooftop.state.falling);// the big screen's back face: a throttled low-res broadcast feed near a live stadium match (lib/town/stadiumFeed.ts)
      {const h=s2Hub();if(h)h.prepTick(renderer,camera,scene,location.x,location.z,beacon);}/* stadium-S1b F8: one warm step a frame near the bowl (train, foot, flight) */
      if(trainBonk.active){const bp=trainBonk.pose(),r=player.root;bonkSaved.on=true;bonkSaved.order=r.rotation.order;bonkSaved.rx=r.rotation.x;bonkSaved.ry=r.rotation.y;bonkSaved.sy=r.scale.y;bonkSaved.cx=camera.position.x;bonkSaved.cy=camera.position.y;
        r.rotation.order='YXZ';r.rotation.y=trainBonk.state.yaw;r.rotation.x+=bp.flip;r.scale.y*=1-bp.squash*.35;if(bp.shake){camera.position.x+=Math.sin(now*.09)*bp.shake;camera.position.y+=Math.cos(now*.11)*bp.shake;}}/* the bonk: cosmetic, on the drawn frame only */
      // Tunnel (Nov 27 2026, lib/town/tunnelWalk.ts): the camera held inside the bore after every camera effect (owner 156: a turn
      // swung it out through the lining: white), the train-coming nudge, the bump's squash / tumble / wobble, and the lamps' warm light
      // on the walker (the scene's sun off and the fill warmed by the nearest lamps; restored after the render). Drawn frame only.
      if(tunnelWalk.state.k>0){if(tunnelWalk.clampCam(camera.position))camera.lookAt(visualLocation.x,player.root.position.y+.75,visualLocation.z);
       const ts=tunnelSpot(visualLocation.x,visualLocation.z),kk=ts?tunnelWalk.state.k*Math.min(1,Math.max(0,(ts.u+1)/4)):0;tunSaved.on=true;tunSaved.cx=camera.position.x;tunSaved.cy=camera.position.y;
       tunSaved.hi=hemi.intensity;tunSaved.si=sun.intensity;tunSaved.hr=hemi.color.r;tunSaved.hg=hemi.color.g;tunSaved.hb=hemi.color.b;
       if(ts&&kk>0){const L=Math.min(1,lampLight(visualLocation.x,player.root.position.y+1,visualLocation.z,ts.s));sun.intensity*=1-.85*kk;hemi.intensity*=1-kk*(.45-.55*L);hemi.color.lerp(tunWarm,.6*kk*L);}
       if(tunnelFx.shake){camera.position.x+=Math.sin(now*.07)*tunnelFx.shake;camera.position.y+=Math.cos(now*.09)*tunnelFx.shake;}
       if(tunnelWalk.bump.active){const tp=tunnelWalk.pose(),r=player.root;tunSaved.pose=true;tunSaved.sx=r.scale.x;tunSaved.sy=r.scale.y;tunSaved.sz=r.scale.z;tunSaved.rz=r.rotation.z;tunSaved.py=r.position.y;
        r.scale.y*=(1-.8*tp.flat)*(1+tp.wobble);r.scale.x*=(1+.6*tp.flat)*(1-.5*tp.wobble);r.scale.z*=(1+.6*tp.flat)*(1-.5*tp.wobble);r.rotation.z+=tp.roll;r.position.y+=tp.hop;}}
      {const p=player.root.position,sk=shadowSkipState;const speed=sk.ok&&dt>0?Math.hypot(p.x-sk.x,p.y-sk.y,p.z-sk.z)/dt:0,turn=sk.ok?camera.quaternion.angleTo(sk.q):0;warmSpeed=Math.max(speed,warmSpeed*(f60?F6!.decay30(.95,dt):.95)/* lag_fps60: per 30 fps frame */);if(f60)f60.fast=speed>SHADOW_SKIP_LIMITS.speed||turn*(ms>0?(1000/30)/ms:1)>SHADOW_SKIP_LIMITS.turn||(walkBall.state.mode==='attached'?0:Math.hypot(walkBall.state.vx,walkBall.state.vy,walkBall.state.vz))>SHADOW_SKIP_LIMITS.ball;/* lag_fps60: the shadow map at 60 while the eye follows something fast */if(f60&&f60.parts.shd&&!f60.fast)f60.fast=speed>F6!.FPS60_SHD.player||(walkBall.state.mode==='attached'?0:Math.hypot(walkBall.state.vx,walkBall.state.vy,walkBall.state.vz))>F6!.FPS60_SHD.ball||!restNear||(world.trainRun?.movingNear??false);/* ROUND 2 fps60_shd: the map at 60 whenever a caster the eye can follow moves (the player at any walking pace, the ball, field players, a car within 45 m or the ridden car, a train near); townsfolk alone stay at half rate (interpolated, under a shadow texel per frame) */sk.x=p.x;sk.y=p.y;sk.z=p.z;sk.q.copy(camera.quaternion);sk.ok=true;const wb=walkBall.state; heat.setSkip(shadowSkipWanted(shadowSkipMode(),{phone:quality.phone,x:location.x,z:location.z,blocked:Boolean(learning)||liveJoin.joined||liveKnockout.joined,speed,turn,ball:wb.mode==='attached'?0:Math.hypot(wb.vx,wb.vy,wb.vz),trainNear:world.trainRun?.movingNear??false}));}/* comic look, water-heavy places: shadow map every 2nd frame while nothing near moves fast (lib/graphics/shadowSkip.ts) */if(meTumble.age>=0)applyLocalTumble(meTumble,player.root,player.root.position.y);/* knocked over by a friend's ball: cosmetic, restored right after the render */const lb=party?.localBump?.on?party.localBump:stadiumFlight.pose.on?stadiumFlight.pose:null;if(lb)applyLocalBump(lb,player.root,vehicle.root);/* a friend bump: cosmetic, on the drawn frame only (restored right after the render; no gameplay code sees it) */if(!(learning&&venueById(learning)))islandShadowFit.update(camera);/* shadow flicker fix (Nov 28 2026, owner shot 296): the sun's shadow box is fitted to the camera that is DRAWN, so after every camera writer (the train ride's views, the zipline, ...). It ran before trainRide.applyCamera, so on the train the box was fitted to the follow camera the ride then replaced: part of the view fell outside the box (no shadows) and each refit as that hidden camera drifted moved and resized the box (whole shadows blinking, edges re-cut), even at rest. lib/graphics/islandShadows.ts */heat.beforeRender(location,Boolean(learning&&!quiz?.quiz)||(!learning&&!viewMoved&&Math.hypot(velocity.x,velocity.z)<.05&&games.stats.visiblePlayers>0));comicDepthSoft.value=learning||liveJoin.joined||liveKnockout.joined?0:1;/* players must read the far end of a pitch: lessons and joined live matches *//* comic depth softness: off in lessons (comicLook.ts COMIC_DEPTH) */lowChaseBegin(camera,player.root,dt);/* `?cam=low` comparison only (comicLook.ts); a no-op without it */const wtF=wtOn?(water.inWater?WT_SWIM:0)|(world.trainRun?.movingNear||trainRideStore.get().riding?WT_TRAIN:0)|(rideRef.current!=='walk'?WT_RIDE:0):0;/* lag_warmtrim: swim / train / ride flags for the approach warms */warmQ?.frameStart();loadWarmFrameStart(renderer,warmSpeed<.2,wtOn?player.root.position:undefined,wtF,warmSpeed,conductor.on?conductor.quiet?2:conductor.drawing?3:1:0);/* coldfreeze lag_warmpace=idle: the player stands still; lag_warmtrim: + the player's place */noBlockBegin(renderer);try{renderer.render(scene,camera);}finally{noBlockEnd(renderer);}/* lag_noblock: a pending program skips its object this frame (lib/graphics/noBlockPrograms.ts) */warmQ?.frameEnd();loadWarmFrameEnd(renderer);lowChaseEnd(camera);renderStats.rendered++;trainView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);camera.getWorldPosition(trainCamPos);trainFrame.viewProj=trainView;trainFrame.camPos=trainCamPos;/* the trains cull with the camera as drawn (the ride views move it after the trains update) */heat.afterRender(now,ms,performance.now()-now,renderer.info.render.calls,learning??'');if(f60){const g=f60.gov,on=g.on,px=pxChanges();if(on&&!f60.wasOn)f60.px0=px;f60.wasOn=on;g.sample({now,interval:ms,work:performance.now()-now,rest:idleFrame>0,block:heat.tier>0?'tier':heat.saver?'saver':f60.meter.blocked?'lowpower':on&&px!==f60.px0?'sharp':f60.demo30?'demo':F6!.FPS60_HEAVY.swim&&water.inWater?'swim':F6!.FPS60_HEAVY.match&&(liveJoin.joined||liveKnockout.joined)?'match':F6!.FPS60_HEAVY.area&&(f60.parts.sw?(f60.areaMs=areaUploadMsTake())>=F6!.FPS60_GOV.areaCostMs/* ROUND 2 fps60_sw: heavy only when a fill really ran this long since the last frame */:areaFilling())?'area':'',soft:f60.parts.sw&&f60.soft(now)});f60.record(now,ms,performance.now()-now,on);
       if(f60.parts.sw){const R=f60.rec.t.length;if(g.on!==f60.swOn){f60.swOn=g.on;if(f60.swPend<0){f60.swPend=f60.rec.n;f60.swFrom=g.on?30:60;f60.swTo=g.on?60:30;f60.swWhy=g.on?'enter':(g.lastDrop||g.why||'?').replace(/ /g,'_');}}
        if(f60.swPend>=0&&f60.rec.n-f60.swPend>=10){let mx=0;for(let i=Math.max(0,f60.swPend-10,f60.rec.n-R);i<f60.rec.n;i++)mx=Math.max(mx,f60.rec.iv[i%R]);if(f60.swCount++<60)beacon(`fps60:sw ${f60.swFrom} ${f60.swTo} ${f60.swWhy} ${Math.round(mx)}`);f60.swPend=-1;}}/* ROUND 2: fps60:sw <from> <to> <why> <longest frame ms of the 10 before + 10 after> */
       if(f60.badge)f60.badge.frame(now);if(f60.probe)f60.probe();}/* lag_fps60 governor (lib/town/fps60.ts) */positionStore.frame(location.x,location.z,camera);/* RADAR-1: the minimap cone reads this frame's camera */areaFrame(location.x,location.z,player.root.position.y,!!trainRide.active,camera);/* area-load (pb_area): residency follows the player */emitIslandFrame(now);islandFrameAt.current=performance.now();if(stickPaint.current){paintJoystick(joystick.current,stickPaint.current.x,stickPaint.current.y,stickTravelPx.current);stickPaint.current=null;}if(lb&&lb.on)restoreLocalBump(player.root,vehicle.root);restoreLocalTumble(player.root);if(tunSaved.on){tunSaved.on=false;camera.position.x=tunSaved.cx;camera.position.y=tunSaved.cy;hemi.intensity=tunSaved.hi;sun.intensity=tunSaved.si;hemi.color.setRGB(tunSaved.hr,tunSaved.hg,tunSaved.hb);if(tunSaved.pose){tunSaved.pose=false;const r=player.root;r.scale.set(tunSaved.sx,tunSaved.sy,tunSaved.sz);r.rotation.z=tunSaved.rz;r.position.y=tunSaved.py;}}if(bonkSaved.on){bonkSaved.on=false;const r=player.root;r.rotation.order=bonkSaved.order;r.rotation.x=bonkSaved.rx;r.rotation.y=bonkSaved.ry;r.scale.y=bonkSaved.sy;camera.position.x=bonkSaved.cx;camera.position.y=bonkSaved.cy;}// minimap and thumb move on this frame (heat pass 3)
      cameraMoving=camera.position.distanceToSquared(lastCameraPosition)>1e-8||1-Math.abs(camera.quaternion.dot(lastCameraQuaternion))>1e-10||camera.zoom!==lastCameraZoom;lastCameraPosition.copy(camera.position);lastCameraQuaternion.copy(camera.quaternion);lastCameraZoom=camera.zoom;
      if(!firstFrame)conductor.frame(!cameraMoving);/* calm-start: at most one job's piece, after this picture (lib/conductor.ts) */if(!firstFrame&&warmQ)warmQ.step(undefined,document.hidden||conductor.on&&conductor.quiet||!!SAND.i||(!warmFly&&rideRef.current!=='walk'&&warmSpeed>WARM_RIDE_SPEED)||(!warmFly&&areaFilling())||!!lessonRef.current||!!learningFormat.current||!!fieldSession.current||liveJoin.joined||trainRideStore.get().riding,now);/* lag_warm: idle compiles after the frame, only with headroom left in it (now = the frame's start) (paused while a ride / the jetpack moves faster than WARM_RIDE_SPEED: streaming areas; the opening jetpack hover and a parked ride warm; not in a match / lesson / train ride) */
      if(firstFrame){firstFrame=false;loadDiag()?.uninstall();bootMark('town:frame0-end');dlMark('f0');/* dl-area ledger + critical gate (off: nothing) */beacon(flSummary());/* fastload-2: which fast-path parts ran (lib/fastload.ts) */if(welcomePaced()||welcomeLight()){welcomeBusy.current=()=>rooftop.state.falling||rooftop.state.air||rooftop.jump.active?'air':rideRef.current==='jetpack'?'jetpack':lessonRef.current?'lesson':learningFormat.current?'learning':fieldSession.current?'field':'';welcomeAfterFrame0(()=>!!linkLate?.pending()||(loadWarmStats()?.inFlight??0)>0);}/* welcome2 (DARK lag_welcomeprep=3): the welcome's warm starts only now, paced (lib/town/welcomeWarm.ts) */fv3RoomStart();/* lag_fv3 room (off: returns at once) */if(lagOn('primeorder')){if(poOn('log'))poFrame0End(renderer);poTownPhase(false);if(poOn('tex'))poStartDrip(renderer,()=>disposed);}/* prime-order (off: skipped) */if(flLinks||flOn('npcs')||flShore){flArm(beacon);startFlLate();}if(freeup)beacon(`free:frame0 ${fmb(freeChunksAfterUpload(scene))}MB`);calmFrame?.(true);if(pbLine){const stopPlay=startPlayBeacons(renderer,scene,isFreed,conductor.on?0:10);disposers.add(stopPlay);}if(lagOn('compile')){compileHold=true;window.setTimeout(()=>{if(compileHold&&!disposed){compileHold=false;setSceneReady(true);}},2500);/* a sleeping loop never strands the card */}else if(noBlockFor(renderer)){nbHold=Math.max(1,performance.now());seaLate=!!SEA_SURF.busy?.();if(seaLate)conductor.card(0,CARD_SEA_MS);watchCard({held:()=>!!nbHold&&!disposed,hidden:()=>document.hidden,last:()=>last,draw:()=>{cancelAnimationFrame(frame);animate(performance.now());},lift:()=>{nbHold=0;if(essOn)loadWarmPause(renderer,false);noBlockPrime(renderer,false);setSceneReady(true);}},NB_HOLD_MS+1500+(essOn?ESS_CAP_MS:0),conductor.on);/* noblock2: the card waits for a clean frame (the loop check above); calm-start: also when no pictures come by themselves */}else setSceneReady(true);/* lag_compile: the card stays up while the pools compile */sharpReport(renderer,'f0',beacon);window.setTimeout(()=>{if(!disposed)sharpReport(renderer,'10s',beacon);},10000);}else calmFrame?.(false);
      if(firstFrame&&lagOn('warm')&&!warmQ)try{warmQ=createWarmQueue(renderer,{beacon,order:lagOn('warmlist'),blockAware:lagOn('warmmiss')||load2On('b')});warmQ.watch(scene,camera);if(lagOn('warmlist')&&comicOn()&&comicDevFlag('hover')!=='old')warmQ.add(highlightWarmObjects());/* lag_warmlist (lag3): nearest-first order, urgent room jobs sliced, the hover highlight's programs before the first hover */registerWarmQueue(renderer,warmQ);}catch{warmQ=null;}
    }
    if(new URLSearchParams(window.location.search).get('lesson')==='space'){rideRef.current='walk';setRideMode('walk');previousRide='walk';lessonCommand.current='intro';}
    const hiddenTransforms=createHiddenTransformGate(scene,renderer);
    disposers.add(()=>hiddenTransforms.dispose());
    disposers.add(()=>{conductor.reset();dropSceneLights(scene);});// calm-start: every job that waits for a turn is told that this island is gone
    const initialFlying=rideRef.current==='jetpack',initialHeight=initialFlying?flight.height:fieldSurfaceHeight(sceneSpawn.x,sceneSpawn.z);
    const stopVideoSubscription=subscribeVideoPlayback(playing=>{
      setVideoPlaying(playing&&isFilmPlaying());sound.setMediaPaused(playing);music.setMediaPaused(playing);
      cancelAnimationFrame(frame);last=performance.now();accumulator=0;
      if(playing)resetInputs();else if(!disposed)frame=requestAnimationFrame(animate);
    });
    disposers.add(()=>stopVideoSubscription());
    bootMark('town:built');
    camera.position.set(sceneSpawn.x+(initialFlying?16:18),23+initialHeight,sceneSpawn.z+(initialFlying?33:30));if(departure?.camera)camera.position.set(departure.camera.x,departure.camera.y,departure.camera.z);camera.lookAt(camera.position.x-16,initialHeight,camera.position.z-33);if(pbLine)installLoadDiag(renderer);/* (pre-built line only, prebuilt-3) fine-grained first-draw beacons (lib/graphics/loadDiag.ts); `&gate=geo` geometry only in the gate, `&gate=notex` real materials without textures */const makeTownGate=()=>{if(memOn('upload')){try{let gateMode='';try{gateMode=new URLSearchParams(window.location.search).get('gate')??'';}catch{}uploadGate=createUploadGate(renderer,baseRender,scene,null,sceneSpawn,{textures:gateMode!=='geo'&&gateMode!=='notex',view:camera,realMaterials:gateMode==='notex',...(poOn('tex')?poTexScope(camera):{})},poOn('mix')?PO_SLICE_BYTES:undefined,freeup?m=>freeChunksAfterUpload(scene,m):undefined);/* no ahead compile: per-slice compileAsync built ~47 programs the first frames never draw (163 vs 116 linked, +50 MB GPU), so programs still link at first draw */bootMark('town:upload-start');}catch{uploadGate=null;}}};if(shoreWait>0){try{groundGate=createUploadGate(renderer,baseRender,scene,null,sceneSpawn,{textures:false,view:null,only:shoreGround(scene),label:'ground'},undefined,freeup?m=>freeChunksAfterUpload(scene,m):undefined);}catch{groundGate=null;}if(!groundGate){bakeShore();makeTownGate();}}else makeTownGate();cancelAnimationFrame(frame);if(!isVideoPlaying())frame=requestAnimationFrame(animate);
    /* mem_unload (lib/memUnload.ts): the same teardown also runs when the page goes (after its pagehide saves), once */
    return registerIslandTeardown(()=>{disposers.runAll();disposeTownSceneResources(scene);renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();},()=>{disposers.runAll();disposeTownSceneResources(scene);renderer.dispose();/* page going: no forceContextLoss (WebKit keeps a lost context's GPU memory until GC) */});
    };
    /* load-time lag_townslice (DARK): off = drained here in one task (today); on = slices of townSliceMs(), one task each (lib/town/townSlice.ts) */
    const sliced=lagOn('townslice');
    /* rc-28b: a one-go build (no warm / warm still building) first waits for the pocket-bridge rows, <= 500 ms (normally already here: no wait) */
    let stopMount:(()=>void)|null=null,unmounted=false;
    const cancelWait=beforeOneGoBuild(comicOn()&&warmOneGoNeeded(),()=>{if(!unmounted)stopMount=runTownMount(townMount(),sliced,{ms:townSliceMs(),onError:e=>{console.error('Town mount failed',e);setFailed(true);},onDone:n=>{if(sliced)beacon(`town:slices ${n}`);}});},{beacon});
    return()=>{unmounted=true;cancelWait();stopMount?.();};
  },[]);
  useEffect(()=>{musicRef.current?.setDucked(Boolean(fieldCatalog||lesson));},[fieldCatalog,lesson]);
  // The card code (PlayerCard, PlayerArt, photo manifests, film registry) is no longer in the island bundle: warm it while
  // the island is idle, and the binder's own chunk when the Paths menu opens, so a first card or binder opens without a parse stall.
  // Its code is read in one idle moment and it is put on the page in the next, neither while you dive or are in the middle of a move (lib/ui/idlePrefetch.ts, Dec 26 2026).
  useEffect(()=>{if(!ready)return;let stop=()=>{},read=false;const cancel=calmQ().admit('guide',20000/* first-visit diet (Dec 1 2026): was 6 s; after the first 15 s of play */,()=>new Promise<void>(res=>{stop=prefetchOnIdle([()=>import('./PositionGuide').then(()=>{read=true;}),async()=>{if(read)setGuideWarm(true);res();}],0);}));return()=>{cancel();stop();};},[ready]);
  useEffect(()=>{if(settingsOpen){void import('./CardCollection');prefetchPart(loadFieldLearning);}},[settingsOpen]);
  // Lazy-load pass (Oct 7 2026): the island's dialogs load on first use. One idle warm-up, 20 s (first-visit diet, Dec 1 2026: was 8 s) after the island is interactive and
  // only while the tab is visible, fetches the parts one tap away from anywhere (Paths, your character, a lesson, a chat); the HUD
  // focus warms what the player is standing next to; a new player's welcome starts loading with the island.
  useEffect(()=>{if(!ready||failed)return;ensureStarterKit();let stop=()=>{};const cancel=calmQ().admit('prefetch',20000/* first-visit diet: was 8 s */,()=>{stop=prefetchOnIdle([loadPathsPanel,loadBottleLogo,loadCustomizer,loadFieldLearning,loadCoachLesson],0);});return ()=>{cancel();stop();};},[ready,failed]);
  useEffect(()=>{if(!ready||failed)return;let stop=()=>{};const cancel=calmQ().admit('thoughts',3000,()=>{stop=prefetchOnIdle([loadNpcThoughts],0);});return ()=>{cancel();stop();};},[ready,failed]);// first-visit diet: the NPC thought book, 3 s after the island is interactive (chatter waits for the player to stand near someone); mem_calm admits it like the other warm-ups
  useEffect(()=>{if(!ready)return;return lateRun(()=>{if(hudFocus==='talk')prefetchWhenIdle(loadCoachLesson);const part=hudFocus==='talk'?loadConversation:hudFocus==='vending'?loadVending:hudFocus==='learn'?loadFieldLearning:hudFocus==='enter'?loadCoaches:null;if(part)prefetchWhenIdle(part);});},[hudFocus,ready]);/* ?late=1 (lib/graphics/settle.ts) */
  useEffect(()=>{if(!returningFromArcade&&shouldShowIslandOnboarding())return lateRun(()=>prefetchPart(loadOnboarding));},[]);
  /* Travel = ring radius − knob radius from the live bounds, so a bigger (or floating) ring keeps the same dead zone and full-tilt ratios. */
  const updateStick=(e:{clientX:number;clientY:number;pointerType:string})=>{const rect=joystickBounds.current??(joystickBounds.current=joystick.current!.getBoundingClientRect()),T=stickTravelPx.current=stickTravel(rect.width),v=stickInput(e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2,T);const o=floatO.current;if(o&&joystick.current?.dataset.anchored){const f=floatStick(o,e.clientX,e.clientY);v.x=f.x;v.y=f.y;v.px=f.x*T;v.py=f.y*T;if(f.followed){joystick.current.dataset.ox=String(o.x);joystick.current.dataset.oy=String(o.y);}}/* MOBILE-FIX-1 A: the floating stick reads from the touch-down point (dead zone, soft curve, dragging base) */setStick({x:v.px,y:v.py});stickRaw.current=Math.hypot(v.x,v.y);shapeStick(v.x,v.y,input.current);/* A7: dead zone + walk floor (lib/town/walkControl.ts) */if(spinGesture.current.update(v.x,v.y,performance.now(),e.pointerType==='touch'&&window.matchMedia('(pointer:coarse)').matches))spinRequested.current=true;};
  updateStickRef.current=updateStick;
  // Secondary touches do not reliably synthesize click while the joystick is captured.
  const travelControlDown=(e:React.PointerEvent<HTMLButtonElement>,activate:()=>void)=>{if(e.pointerType==='mouse')return;e.preventDefault();e.currentTarget.dataset.touchActionUntil=String(performance.now()+700);activate();tapHaptic();soundRef.current?.ui('click');};
  const travelControlClick=(e:React.MouseEvent<HTMLButtonElement>,activate:()=>void)=>{if(e.detail!==0&&performance.now()<Math.max(Number(e.currentTarget.dataset.touchActionUntil??0),rideSwapClickGuard.current))return;activate();};
  const releaseRideAction=(pointerId:number)=>{const hold=heldRidePointers.current.get(pointerId);if(!hold)return;heldRidePointers.current.delete(pointerId);hold.button.dataset.touchActionUntil=String(performance.now()+700);};
  // A Kick / ride-switch press within KEEPUP_STRAY_MS of a keep-up press during a run is a thumb rolling over: ignored (a later,
  // deliberate shot still ends the run as before).
  const strayAfterKeepUp=()=>strayAfterKeepUpPress(keepUpBusy.current,performance.now(),keepUpPressAt.current);
  const guardedCycleRide=()=>{if(document.querySelector('.travel-actions[data-on-ladder]'))return;if(!strayAfterKeepUp())cycleRide();};
  const actionDown=(e:React.PointerEvent<HTMLButtonElement>,action:'kick'|'juggle')=>{if(action==='kick'&&strayAfterKeepUp()){e.preventDefault();return;}const mode=rideRef.current,variant=mode==='bike'?customizationRef.current.bike:mode==='moped'?customizationRef.current.moped:'';if(!truckRiding&&(isHeldRideAction(mode,variant,action==='kick'?0:1)||mode==='jetpack'&&parachutingRef.current&&action==='kick')){e.preventDefault();heldRidePointers.current.set(e.pointerId,{action:action==='kick'?0:1,button:e.currentTarget});e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.dataset.touchActionUntil=String(performance.now()+700);input.current[action]=true;tapHaptic();soundRef.current?.ui('click');return;}if(!truckRiding&&action==='kick'&&rideRef.current==='walk'&&!lessonRef.current&&e.button===0){e.preventDefault();if(shotHold.current)return;beginShotHold(e.pointerId,e.currentTarget);e.currentTarget.setPointerCapture(e.pointerId);return;}if(e.pointerType==='mouse')return;e.preventDefault();e.currentTarget.dataset.touchActionUntil=String(performance.now()+700);if(truckRiding){if(action==='kick')truckBoostRequested.current=true;else truckHonkRequested.current=true;}else input.current[action]=true;tapHaptic();soundRef.current?.ui('click');};
  const actionClick=(e:React.MouseEvent<HTMLButtonElement>,action:'kick'|'juggle')=>{if(action==='kick'&&strayAfterKeepUp())return;if(performance.now()<Number(e.currentTarget.dataset.touchActionUntil??0))return;if(truckRiding){if(action==='kick')truckBoostRequested.current=true;else truckHonkRequested.current=true;}else input.current[action]=true;};
  const releaseStick=(e?:{pointerId:number})=>{if(e&&e.pointerId!==joystickPointer.current)return;const pointer=joystickPointer.current;joystickPointer.current=null;floatO.current=null;stickRaw.current=0;joystickBounds.current=null;if(pointer!==null&&joystick.current?.hasPointerCapture(pointer))joystick.current.releasePointerCapture(pointer);spinGesture.current.reset();floatRelease();setStick({x:0,y:0});input.current.x=input.current.z=0;};
  // Fishing hides the stick without remounting its native gesture blockers. Release any captured thumb first.
  useEffect(()=>{if(fishingOpen)releaseStick();},[fishingOpen]);// eslint-disable-line react-hooks/exhaustive-deps
  // The "calm moment" rule (GraduationHost's blocked list): no ceremony over a menu, lesson, shop door or card offer. QA11: the
  // welcome-back card and costume/ride toasts reuse it and also wait for the graduation ceremony and settings/Paths.
  const closeFieldLesson=()=>{fieldSession.current=null;setFieldCatalog(null);if(learningRequest||formatPathRequest){const back=lessonCloseTarget(formatPathRequest);setFormatPathRequest(null);setLearningRequest(null);if(back==='paths'){setPathsRequest({nonce:Date.now()});setSettingsOpen(true);}}};
  // Back closes non-dialog states too (Oct 26 2026, owner; lib/town/backCloses.ts): a pitch lesson, the coach lesson and the
  // expanded corner minimap on a phone. Fishing registers its own (FishingHost). Refs keep each closer current without re-registering.
  const backClose=useRef({field:closeFieldLesson,lesson:()=>requestLesson('exit')});backClose.current={field:closeFieldLesson,lesson:()=>requestLesson('exit')};
  const fieldOpen=!!fieldCatalog,coachLessonOpen=!!lesson;
  useEffect(()=>fieldOpen?registerBackCloser(()=>backClose.current.field()):undefined,[fieldOpen]);
  useEffect(()=>coachLessonOpen?registerBackCloser(()=>backClose.current.lesson()):undefined,[coachLessonOpen]);
  useEffect(()=>{if(!ready||minimapCollapsed||!window.matchMedia('(max-width:600px),(pointer:coarse)').matches)return;return registerBackCloser(()=>setMinimapCollapsed(true));},[ready,minimapCollapsed]);
  const calmBlocked=learningOpen||grownUpsOpen||cardOfferOpen||vendingLeaving||fishingOpen||ballLessons.length>0||conversationOpen||onboardingOpen||customizerOpen||storeOpen||arcadeOpen||coachesOpen||museumOpen||shopOpen||!!s2Room||ferryOpen||map||!!positionSelection||!!fieldCatalog||!!lesson||!!konbiniDoor;
  const toastBlocked=calmBlocked||graduationOpen||settingsOpen;
  /* Calm HUD (Oct 21 2026): one card under the coins bar. While an action prompt shows (Talk, a job sign, Hop off, Land on truck,
     Spot it), the welcome-back note waits (hidden, its dwell paused) and comes back after (docs/ui/HUD_STACK.md "Calm HUD"). */
  const actionFocus=hudFocus==='talk'||hudFocus==='job-offer'||hudFocus==='hop-off'||hudFocus==='land-truck'||hudFocus==='spot';
  // The HUD stack sleeps under any dialog, menu, lesson or the live fishing session (fishing has its own top HUD); notes wait.
  const stackCovered=calmBlocked||graduationOpen||settingsOpen||balancesOpen;
  // Phones (Oct 22 2026): the little map folds away when a dialog, menu or job card opens, so the cluster stays calm; the toggle opens it again.
  const mapFoldNow=stackCovered||jobCardShown;/* x1: `map` is in calmBlocked already (stackCovered) */
  /* x1-phone-flow (audit B5, Dec 15: a new phone player never saw the mini-map; a returning one lost it after the first map trip / shop room):
     a cover HIDES it while open and it RETURNS to the state it had before (open for a new player); a fold by hand is kept (mmWas holds it) */
  const mmWas=useRef(false);
  useEffect(()=>{if(window.matchMedia('(max-width:600px),(pointer:coarse)').matches)setMinimapCollapsed(v=>mapFoldNow?(mmWas.current=v,true):mmWas.current);},[mapFoldNow]);
  return <main onPointerDownCapture={unlockAudio} onPointerUpCapture={unlockAudio} onKeyDownCapture={unlockAudio} onPointerOverCapture={e=>{const button=soundButton(e.target);/* relatedTarget null = the browser re-hit-testing after the DOM changed under a resting pointer (an animating preview re-rendering a button), not the pointer arriving: no hover tick, or it repeats while you hover Done. */if(e.pointerType!=='touch'&&button&&e.relatedTarget instanceof Node&&!button.contains(e.relatedTarget))soundRef.current?.ui(button.getAttribute('data-sound')==='slide'?'slide':'hover');}} onFocusCapture={e=>{if(soundButton(e.target))soundRef.current?.ui('hover');}} onClickCapture={e=>{const button=soundButton(e.target);if(button&&!(e.detail!==0&&performance.now()<Number((button as HTMLElement).dataset.touchActionUntil??0))){tapHaptic();const cue=(button as HTMLElement).dataset.uiSound;soundRef.current?.ui(cue==='expand'||cue==='collapse'?cue:'click');}}} data-train-riding={trainRiding?'':undefined} className={'town-app'+(loadingComplete?' island-revealing':'')+' district-'+district+(controlsFlipped?' controls-flipped':'')+(lesson||fieldCatalog?' in-lesson':'')+(locationZone&1?' at-field':'')+(locationZone&2?' at-square':'')}>
    <HudStackContext.Provider value={hudStackEl}>
    {/* Polish Nov 14 2026 (keyboard): the island's canvas comes first, so a click on the island starts the Tab order at the top row
        (Paths, Settings, then the coin pocket) and the bottom controls (map, ride, actions) come after. The scene is absolute with no
        z-index, so the HUD after it in the DOM still paints over it. */}
    <div className="town-scene" ref={host}/><div className="tunnel-fade" data-tunnel-fade="" aria-hidden="true"/>
    {ready&&!failed&&mountWhen('conversation',conversationOpen||talkWait||hudFocus==='talk'/* night-E: mounted closed while the chunk comes, so its CSS loads alongside; Y1: from the Talk prompt on, so React's first lazy reveal (~300 ms) is paid before the tap */)&&<NpcConversation npc={talkingNpc} next={nearbyNpc} open={conversationOpen} onOpenChange={setConversationOpen} actions={captainSellActions(talkingNpc,()=>setConversationOpen(false))}/>}
    {ready&&!failed&&mountWhen('onboarding',onboardingOpen)&&<IslandOnboarding npcTarget={onboardingNpcTarget} onNpcStepChange={active=>{onboardingNpcStep.current=active;if(active)wakeLoopRef.current();}} open={onboardingOpen} onClose={()=>setOnboardingOpen(false)} value={customization} onChange={changeCustomization}/>}
    {ready&&!failed&&!settingsRef.current&&!map&&!fieldCatalog&&!lesson&&<CoinHuntHud near={hudFocus==='hint'?coinNear||seaNote:''}/>}
    {balancesOpen&&<IslandBalanceDrawer onClose={()=>setBalancesOpen(false)}/>}
    {ready&&!failed&&<FishingHost paused={balancesOpen} onOpenChange={setFishingOpen} onDialogChange={setFishingDialog}/>}
    {ready&&!failed&&<BeachcombHud blocked={stackCovered}/>}{ready&&!failed&&<StampBookHost/>}{ready&&!failed&&<ForagePrompt/>}{ready&&!failed&&<SummitKickHud/>}{ready&&!failed&&<SummitPracticeHud/>}{ready&&!failed&&<ZiplineHud/>}{ready&&!failed&&<TrainRideHud/>}{ready&&!failed&&<BallCannonHud/>}{ready&&!failed&&<PaintEasel/>}{ready&&!failed&&<GashaponHud/>}{/* Summit Isle: Summit Kick, the zipline, the Ball Cannon, the easel */}
    {ready&&!failed&&<LearningHost blocked={map||storeOpen||conversationOpen||customizerOpen||arcadeOpen||onboardingOpen} spotAllowed={hudFocus==='spot'} onSpotChange={onSpotChange} onOpenChange={setLearningOpen}/>/* Lane 3: the daily warm-up and live-match Spot it */}
    {ready&&!failed&&<FerryPreview open={ferryOpen} onOpenChange={setFerryOpen}/>}
    {ready&&!failed&&<Museum open={museumOpen&&!museumInpage} onOpenChange={setMuseumOpen}/>}
    {ready&&!failed&&mountWhen('coaches',coachesOpen)&&<CoachesCentre open={coachesOpen} onOpenChange={setCoachesOpen}/>}
    {ready&&!failed&&isDrinkMachine(vendingId)&&<DrinkMachine machineId={vendingId} open={storeOpen} onOpenChange={open=>{setStoreOpen(open);if(!open)leaveVending();}} machines={getVendingMachines}/>}
    {ready&&!failed&&mountWhen('vending',storeOpen&&!isDrinkMachine(vendingId))&&<VendingMachine machineId={vendingId} itemRequest={storeItemRequest} open={storeOpen&&!isDrinkMachine(vendingId)} onOpenChange={open=>{setStoreOpen(open);if(!open)leaveVending();}} value={customization} onChange={changeCustomization} onEquipRide={selectRide} machines={getVendingMachines}/>}
    {ready&&!failed&&mountWhen('customizer',customizerOpen)&&<CharacterCustomizer open={customizerOpen} onOpenChange={setCustomizerOpen} value={customization} onChange={changeCustomization} completedQuizCount={quizProgress.completed} totalQuizCount={quizProgress.total} onEquipRide={selectRide}/>}
    {ready&&!failed&&!fieldCatalog&&!lesson&&<IslandSettings onGrownUpsOpenChange={setGrownUpsOpen} pathsRequest={pathsRequest} onRestartOnboarding={()=>setOnboardingOpen(true)} onOpenStore={openStore} onStartLearning={()=>{setFieldCatalog(nearestVenue(positionStore.getSnapshot().x,positionStore.getSnapshot().z)?.id??'futsal');}} voiceEnabled={voiceEnabled} onVoiceChange={value=>{setVoiceEnabled(value);savePreference('fi2-voice-enabled',String(value));}} coachVoice={coachVoice} onCoachVoiceChange={value=>{setCoachVoice(value);savePreference('fi2-coach-voice',value);}} controlsFlipped={controlsFlipped} onControlsFlippedChange={value=>{releaseStick();setControlsFlipped(value);savePreference('fi2-controls-flipped',String(value));}} onOpenMap={()=>setMap(true)} open={settingsOpen} onOpenChange={value=>{setSettingsOpen(value);if(value)setMap(false);}} musicEnabled={musicEnabled} musicVolume={musicVolume} soundVolume={soundVolume} onMusicVolumeChange={value=>{setMusicVolume(value);musicRef.current?.setVolume(value);savePreference('fi2-music-volume',String(value));}} onSoundVolumeChange={value=>{setSoundVolume(value);soundRef.current?.setVolume(value);savePreference('fi2-sound-volume',String(value));}} onMusicChange={value=>{setMusicEnabled(value);musicRef.current?.setEnabled(value);try{localStorage.setItem('fi2-music-enabled',String(value));}catch{}}} soundMuted={soundMuted} onSoundMutedChange={value=>{setSoundMuted(value);soundRef.current?.setMuted(value);try{localStorage.setItem('fi2-sound-muted',String(value));}catch{}}} timeOfDay={timeOfDay} onTimeOfDayChange={changeTime}/>}
    {/* The welcome's "Earn coins" step rings the coin pocket ([data-job-wallet]), so the pocket stays on screen behind the welcome
        (the modal keeps it inert); job offers and toasts wait until it closes. */}
    {ready&&!failed&&<IslandJobs onOpenBalances={()=>setBalancesOpen(true)} blocked={(settingsRef.current&&!onboardingOpen)||map||!!fieldCatalog||!!lesson} cardOfferOpen={cardOfferOpen} holdToasts={stackCovered||onboardingOpen} offerAllowed={hudFocus==='job-offer'&&!onboardingOpen} onCardChange={onJobCardChange} onRequestWalk={()=>{if(rideRef.current!=='walk')selectRide('walk');}}/>}
    <div className="job-spot-arrow" data-job-spot-arrow hidden aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M4 12h13 M12 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
    <button type="button" className="store-enter-prompt" data-vending-go aria-label="Go to the vending machine" hidden onClick={e=>{const id=e.currentTarget.dataset.vending as VendingMachineId|undefined;if(id)openVending(id);}}>Go</button>
    <button type="button" className="store-enter-prompt" data-arcade-enter aria-label="Enter Arcade" hidden onClick={()=>setArcadeOpen(true)}>Enter</button>
    {arcadeOpen&&!(arcadeInpage&&!arcadeQueryRef.current)&&<div className="arcade-departure-fade" data-arcade-departure aria-hidden="true"/>}
    <button type="button" className="store-enter-prompt" data-konbini-enter aria-label="Enter the Konbini" hidden onClick={()=>setKonbiniDoor('main')}>Enter</button>
    <button type="button" className="store-enter-prompt" data-ride-grab="" aria-label="Hang on" hidden onClick={()=>rideActions.current()}>{RIDE_PROMPT}</button><button type="button" className="store-enter-prompt" data-ladder-go="" aria-label="Climb the ladder" hidden onClick={()=>ladderActions.current()}>Climb</button><button type="button" className="store-enter-prompt" data-pond-net="" aria-label="Net the dragonfly" hidden onClick={()=>pondNetActions.current()}>Net it</button><button type="button" className="store-enter-prompt" data-stadium-sit="" aria-label="Sit down and watch" hidden onClick={()=>stadiumSitActions.current()}>Sit</button><button type="button" className="store-enter-prompt" data-cafe-sit="" aria-label="Sit and enjoy the view of Summit Isle" hidden onClick={()=>cafeSeatActions.current()}>Sit</button><button type="button" className="store-enter-prompt" data-dive-go="" aria-label="Dive" hidden onClick={()=>diveActions.current()}>{DIVE_PROMPT}</button>{/* water P2: Dive over the buoy; underwater, the find in reach */}{/* water P1b: Hang on! over a manta / the whale shark */}
    <button type="button" className="store-enter-prompt" data-caykonbini-enter aria-label="Enter the Coral Cay Konbini" hidden onClick={()=>setKonbiniDoor('cay')}>Enter</button>
    {konbiniDoor&&!konbiniInpage&&<KonbiniDoorSlide mode="enter"/>}
    <button type="button" className="store-enter-prompt" data-museum-enter aria-label="Enter History Museum" hidden onClick={()=>setMuseumOpen(true)}>Enter</button>
    <button type="button" className="store-enter-prompt" data-shop-enter aria-label="Enter KIT SHOP" hidden onClick={()=>setShopOpen(true)}>Enter</button>
    <button type="button" className="store-enter-prompt" data-cafe-go="" aria-label="Visit the Café by the Sea: talk to Malia" hidden onClick={()=>openConversation(CAFE_OWNER)}>Visit café</button><button type="button" className="store-enter-prompt" data-cafe-net="" aria-label="Net the monarch butterfly" hidden onClick={()=>cafeNetActions.current()}>Net it</button><button type="button" className="store-enter-prompt" data-stamp-go="" hidden onClick={e=>{const id=e.currentTarget.dataset.stampGo;if(id)window.dispatchEvent(new CustomEvent(OPEN_STAMP_BOOK,{detail:{stamp:id}}));}}>Collect stamp</button>
    {shopOpen&&!shopInpage&&<ShopDoorSlide mode="enter"/>}
    <button type="button" className="store-enter-prompt" data-coaches-enter aria-label="Enter Coaches" hidden onClick={()=>setCoachesOpen(true)}>Enter</button>
    {/* HUD stack (docs/ui/HUD_STACK.md, lib/ui/hudStack.ts): one column under the coins bar. Slot order is CSS (task → focus → toast →
        guide); other components portal in with <HudSlot>. Town's own pieces render here; its HUD tick decides which one has the focus. */}
    {/* data-job-running: on a landscape phone the running job's panel docks top-left, out of the column's flow, so the column's notes
        (toast slot) dock top-right while it runs instead of landing on its Stop job (globals.css, docs/ui/HUD_STACK.md). */}
    <div className="hud-stack" data-hud-stack ref={setHudStackEl} hidden={stackCovered} data-job-running={jobRunning||undefined}>
    <div data-knockout-status data-hud-slot="task" className="knockout-status" role="status" hidden/>
    <LiveJoinStack onPress={(b,down)=>liveJoinRef.current?.press(b,down)}/>
    {/* Keep-ups (Oct 22 2026): the Konbini's pill, in the task slot (it is what the player is doing): shows from the first touch,
        fades ~2 s after the drop (keepUpLinger); hidden in a lesson / the field menu (no ball there). */}
    {keepUps&&rideMode==='walk'&&!lesson&&<KeepUpCounter key={'keepups-'+keepUps.key} placement="island" data-hud-slot="task" data-island-keepups={keepUps.n} n={keepUps.n} live={keepUps.live} best={keepBest} newBest={keepUps.newBest}/>}
    <button type="button" className="store-enter-prompt" data-hud-slot="task" data-truck-exit hidden onPointerDown={e=>travelControlDown(e,()=>{truckExitRequested.current=true;})} onClick={e=>travelControlClick(e,()=>{truckExitRequested.current=true;})}>Hop off</button>
    <button type="button" className="store-enter-prompt" data-hud-slot="task" data-truck-land hidden onPointerDown={e=>travelControlDown(e,landOnTruck)} onClick={e=>travelControlClick(e,landOnTruck)}>Land on truck</button>
    {ready&&!failed&&nearbyNpc&&hudFocus==='talk'&&!trainRiding/* owner shot 81: on the train the name tag is the Talk control (tap it; E still works) */&&<button className="npc-talk-prompt" data-hud-slot="focus" data-tour="npcs" aria-keyshortcuts="E" aria-busy={talkWait} onClick={()=>openConversation(nearbyNpc)}>Talk to {nearbyNpc.name}</button>}
    {/* Clear path (Oct 4 2026): the pitch card starts or continues this pitch's Paths lesson (components/FieldPathCard.tsx). */}
    {VENUES.map(v=><FieldPathCard key={v.id} venue={v} onPlays={()=>setFieldCatalog(v.id)} onLaunch={()=>{liveJoinRef.current?.ground();}} onPlay={()=>liveJoinRef.current?.press('play',true)}/>)}
    {/* The Sharks Beach court (Nov 4 2026): a Play-only bar (no beach lesson), shown when its live match is joinable. */}
    {PLAY_BARS.map(v=><FieldPathCard key={v.id} venue={v} onPlays={()=>{}} onLaunch={()=>{liveJoinRef.current?.ground();}} onPlay={()=>liveJoinRef.current?.press('play',true)}/>)}
    </div>

    {ready&&!failed&&<><aside className={'town-minimap'+(minimapCollapsed?' is-minimized':'')}>
      {<button tabIndex={minimapCollapsed?-1:0} aria-hidden={minimapCollapsed} id="corner-map" className="minimap-content" data-hud-press=""/* LANDSCAPE (Dec 21 2026): two-thumb play: the radar opens the map for a second finger too (lib/town/hudPress.ts PRESS_SCOPE) */ aria-label="View map" onClick={()=>setMap(true)}><div className="minimap-heading">Explore the island <span>N <Icon name="up"/></span></div><MovingIslandOverview roads={mapFootprints.roads} buildings={mapFootprints.buildings} store={positionStore} active={!minimapCollapsed}/><div className="minimap-footer">View Map <span><Icon name="external"/></span></div></button>}
    </aside>



    <div className="travel-actions" data-tour="controls" data-emote-grid=""data-job-buttons={actionCluster?'':undefined} data-zipline-actions={zipRiding?'':undefined} data-water-actions={waterCluster?'':undefined} data-train-actions={trainRiding?'':undefined}>{trainCluster?null:actionCluster?(actionCluster.find(b=>b.slot==='ride')?<JobActionButton b={actionCluster.find(b=>b.slot==='ride')!} className="travel-mode" onPress={pressCluster}/>:<button type="button" className="travel-mode job-action" data-job-onfoot aria-disabled aria-label="On foot for the job: rides wait until it is done" title="On foot during the job · R" onPointerDown={e=>travelControlDown(e,()=>jobNoteRef.current(RIDE_WAIT_NOTE))} onClick={e=>travelControlClick(e,()=>jobNoteRef.current(RIDE_WAIT_NOTE))}><TravelIcon kind="walk"/><small>On foot</small></button>):<button className="travel-mode" data-drop-in={waterView.dropIn?'':undefined} title={waterView.dropIn?DROP_IN_TITLE:undefined} onClick={e=>travelControlClick(e,()=>{guardedCycleRide();if(e.detail===0){tapHaptic();soundRef.current?.ui('click');}})}/* MOBILE-FIX-1 D (audit 13): the ride changes on release INSIDE the button (lib/town/hudPress.ts), never on a press that drags away */ aria-label={waterView.dropIn?DROP_IN_TITLE:`Travel mode: ${rideMode==='jetpack'?({classic:'Twin jet','flying-car':'Flying car',helicopter:'Helicopter pack',ironman:'Iron Man suit',rocketboard:'Rocket surfboard','mini-plane':'Mini airplane'}[customization.jetpack]):TRAVEL_MODES[rideMode].label}. ${waterView.dropIn?DROP_IN_LABEL+'. ':''}Change ride`}><span className="travel-iconwrap"><TravelIcon kind={rideMode}/>{/* Oct 15 2026 (user): icon only over the water too; "Drop in" stays in the title and the aria-label */}</span></button>}<button className="minimap-toggle" aria-label={minimapCollapsed?'Expand map':'Minimize map'} aria-expanded={!minimapCollapsed} aria-controls="corner-map" onPointerDown={e=>travelControlDown(e,()=>setMinimapCollapsed(value=>!value))} onClick={e=>travelControlClick(e,()=>setMinimapCollapsed(value=>!value))}><TravelIcon kind={minimapCollapsed?'map':'minus'}/></button><div className="touch-actions">{actionCluster?<>{actionCluster.filter(b=>b.slot==='shoot').map(b=><JobActionButton key={b.id} b={b} className="touch-shoot" onPress={pressCluster}/>)}{actionCluster.filter(b=>b.slot==='juggle').map(b=><JobActionButton key={b.id} b={b} className="touch-juggle" onPress={pressCluster}/>)}{trainRiding&&actionCluster.filter(b=>b.slot==='extra').map(b=><JobActionButton key={b.id} b={b} className="touch-juggle touch-walk" onPress={pressCluster}/>)/* Gameplay 3: Walk / Sit on the train */}</>:<><button className="touch-shoot" aria-label={truckRiding?'Speed up':lesson?'Call for pass':(parachuting?'Sky scan':equippedActions(rideMode,customization)[0])} onPointerDown={e=>actionDown(e,'kick')} onPointerUp={e=>{releaseRideAction(e.pointerId);if(shotHold.current?.id===e.pointerId)finishShotHold();}} onPointerCancel={e=>{releaseRideAction(e.pointerId);if(shotHold.current?.id===e.pointerId)cancelShotHold();}} onLostPointerCapture={e=>{releaseRideAction(e.pointerId);if(shotHold.current?.id===e.pointerId)cancelShotHold();}} onContextMenu={e=>e.preventDefault()} onKeyDown={e=>{if(e.code==='Space'&&parachutingRef.current){e.preventDefault();e.stopPropagation();heldRidePointers.current.set(-1,{action:0,button:e.currentTarget});if(!e.repeat)input.current.kick=true;return;}if(e.code==='Space'&&!truckRiding&&rideRef.current==='walk'&&!lessonRef.current){e.preventDefault();e.stopPropagation();if(!e.repeat)beginShotHold('keyboard',e.currentTarget);}}} onKeyUp={e=>{if(e.code==='Space'&&parachutingRef.current){e.preventDefault();e.stopPropagation();releaseRideAction(-1);return;}if(e.code==='Space'&&shotHold.current?.id==='keyboard'){e.preventDefault();e.stopPropagation();finishShotHold();}}} onBlur={e=>{releaseRideAction(-1);if(shotHold.current?.button===e.currentTarget)cancelShotHold();}} title={`${truckRiding?'Speed up':(parachuting?'Sky scan — hold to spin faster and look for open space':equippedActions(rideMode,customization)[0])} · Space${rideMode==='walk'&&!truckRiding?'. Hold for a higher, stronger kick.':''}`} onClick={e=>actionClick(e,'kick')}>{truckRiding?<TravelIcon kind="boost"/>:<TravelIcon kind={parachuting?'spin':rideMode==='scooter'?'spin':rideMode==='bike'?'front':rideMode==='moped'?'stand':rideMode==='jetpack'?'boost':'shoot'}/>}</button><button className="touch-juggle" data-keepup-button="" hidden={Boolean(lesson)} aria-label={truckRiding?'Honk':rideMode==='walk'&&juggling?'Keep-up: tap as the ball drops, hold for a higher kick':(parachuting?(skyJuggling?'Stop juggling':'Juggle'):equippedActions(rideMode,customization)[1])} title={`${truckRiding?'Honk':(parachuting?'Juggle in the sky — alternate soft touches while you glide':equippedActions(rideMode,customization)[1])} · J`} aria-pressed={parachuting?skyJuggling:rideMode==='walk'?juggling:undefined} onPointerDown={e=>{if(rideMode==='walk'&&!truckRiding&&e.button===0){/* keep-ups: track the hold (lift) for touch, pen and mouse; a mouse presses on down, not on click */keepUpHeld.current=true;keepUpPressAt.current=performance.now();const b=e.currentTarget;b.dataset.holding='true';try{b.setPointerCapture(e.pointerId);}catch{/* synthetic */}if(e.pointerType==='mouse'){e.preventDefault();b.dataset.touchActionUntil=String(performance.now()+700);input.current.juggle=true;return;}}actionDown(e,'juggle');}} onPointerUp={e=>{keepUpHeld.current=false;keepUpPressAt.current=performance.now();delete e.currentTarget.dataset.holding;}} onPointerCancel={e=>{keepUpHeld.current=false;delete e.currentTarget.dataset.holding;}} onLostPointerCapture={e=>{keepUpHeld.current=false;delete e.currentTarget.dataset.holding;releaseRideAction(e.pointerId);}} onClick={e=>actionClick(e,'juggle')}>{truckRiding?<Icon name="horn" size={26}/>:<TravelIcon kind={parachuting?(skyJuggling?'stop':'juggle'):rideMode==='bike'?'back':rideMode==='scooter'||rideMode==='moped'?'jump':rideMode==='jetpack'?'skydive':'juggle'}/>}<i className="keepup-charge-ring" aria-hidden="true"/><b className="keepup-badge" aria-hidden="true"/><span className="keepup-hint" data-keepup-hint="" hidden aria-live="polite"/></button></>}</div>{trainRiding?null:<EmoteControl ride={rideMode}/>/* Y6: no emotes on a train */}<EmoteAskCard/>{HANDS&&<HandToolButton/>}</div><div className="touch-controls"><div className="joystick" data-edge="false" ref={joystick} draggable={false} onDragStart={e=>e.preventDefault()} onContextMenu={e=>e.preventDefault()} onPointerDown={e=>{if(e.currentTarget.dataset.floating==='true')return;/* phones: the floating listener anchors it */if(joystickPointer.current!==null){if(e.currentTarget.hasPointerCapture(joystickPointer.current))return;releaseStick();}e.preventDefault();joystickBounds.current=null;joystickPointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);updateStick(e);}} onPointerMove={e=>{if(e.pointerId===joystickPointer.current&&e.currentTarget.hasPointerCapture(e.pointerId)){e.preventDefault();updateStick(e);}}} onPointerUp={releaseStick} onPointerCancel={releaseStick} onLostPointerCapture={releaseStick} role="group" aria-label="Drag to move"><i className="joystick-contact" aria-hidden="true"><i className="joystick-contact-arc"/></i><span  aria-hidden="true"/></div><i className="stick-insets" aria-hidden="true"/></div>
    <LiveJoinActions onPress={(b,down)=>liveJoinRef.current?.press(b,down)} onSlot={id=>liveJoinRef.current?.selectSlot(id)}/>
    <KnockoutLeave onLeave={()=>{knockoutLeaveRef.current=true;}}/>
    <div className="water-under" data-water-under hidden aria-hidden="true"/>{/* the splash-down's "under" tint (lib/town/water) */}<i className="keepup-arrow" data-keepup-arrow="" hidden aria-hidden="true"/><div className="shark-bubble" data-shark-bubble hidden role="status">{SHARK_LINE}</div>
    {scored&&<div className="goal-toast" role="status">GOLAZO! <span>GO GET ANOTHER.</span></div>}</>}
    {ready&&!failed&&<GraduationHost blocked={calmBlocked} onOpenChange={setGraduationOpen}/>}
    {ready&&!failed&&<CardOfferHost blocked={roomSettling/* the island draws first after a room closes */||graduationOpen||vendingLeaving||fishingOpen||ballLessons.length>0||!!lesson||conversationOpen||onboardingOpen||customizerOpen||storeOpen||arcadeOpen||coachesOpen||museumOpen||shopOpen||!!s2Room||ferryOpen||map||!!positionSelection} onOpenChange={setCardOfferOpen}/>}
    {ready&&!failed&&<CostumeMilestoneToast blocked={toastBlocked}/>}{ready&&!failed&&<RideUnlockToast blocked={toastBlocked}/>}{ready&&!failed&&<SwimLessonToast blocked={toastBlocked}/>}{ready&&!failed&&<SwimLessonToast blocked={toastBlocked} which="shark"/>}{ready&&!failed&&<SwimLessonToast blocked={toastBlocked} which="ride"/>}{ready&&!failed&&<RayLessonToast blocked={toastBlocked}/>}{ready&&!failed&&<ReefHintToast blocked={hudFocus==='talk'/* somebody is speaking to you: their words first (Dec 26 2026) */||toastBlocked}/>}{/* Nov 14 2026 (retention): once per phone, "Your island is saved · Add to Home Screen" */}{ready&&!failed&&<HomeScreenTip blocked={toastBlocked}/>}{ready&&!failed&&<SwimLessonToast blocked={toastBlocked} which="dive"/>}{ready&&!failed&&<DiveHud/>}{ready&&!failed&&<FuelToast blocked={stackCovered/* also waits under the island pocket (bug A3) */}/>}{ready&&!failed&&<WelcomeBack blocked={toastBlocked||jobRunning||jobCardShown||actionFocus} held={stackCovered}/>}
    {ballLessons.length>0&&<BallHuntLesson key={ballLessons[0]} spotId={ballLessons[0]} startStep={ballResume.current?.id===ballLessons[0]?ballResume.current.step:0} onStep={ballStep} onDismiss={()=>setBallLessons(queue=>queue.slice(1))}/>}
    {fieldCatalog&&<FieldLearning pathRequest={formatPathRequest??undefined} learningId={learningRequest?.id} onResetQuizView={()=>resetQuizView.current()} onResizeSound={()=>soundRef.current?.ui('hover')} onWake={()=>wakeLoopRef.current()} onLivePause={paused=>gamesRef.current?.setPaused(fieldCatalog,paused)} onPickerChange={setPlaysPickerOpen} readMatch={()=>gamesRef.current?.getView(fieldCatalog)??null} cameraAngle={learningAngle} key={formatPathRequest?.nonce??learningRequest?.nonce??fieldCatalog} format={fieldCatalog} session={fieldSession} voiceEnabled={voiceEnabled} coachVoice={coachVoice} narrationPaused={arcadeOpen||settingsOpen||map||conversationOpen||videoPlaying||cardOfferOpen} onClose={closeFieldLesson}/>}
    {lesson&&<CoachLesson phase={lesson} open={laneOpen} feedback={coachFeedback} onWatch={()=>requestLesson('watch')} onPractice={()=>requestLesson('practice')} onPass={()=>{input.current.kick=true;}} onExit={()=>requestLesson('exit')} format={passFormat} onFormat={choosePassFormat} attempts={passAttempts} aimStatus={aimStatus} onStraight={()=>lessonAim.current?.straight()} onPlay={()=>lessonAim.current?.play()} onCancel={()=>lessonAim.current?.cancel()} onReplay={()=>lessonAim.current?.replay()}/>}
    {!ready&&!failed&&(returningFromArcade?<IslandReturnLoading exiting={loadingComplete}/>:<IslandLoading exiting={loadingComplete}/>)}
    {glLost&&!failed&&<div className="town-loading" data-gl-lost="" role="alert"><h2>The island took a little break.</h2><p>Tap to jump back in where you were.</p><button className="pixel-button" onClick={()=>backToIslandRef.current()}>Back to the island</button></div>}
    {failed&&<div className="town-loading"><h2>The island needs WebGL.</h2><p>Enable hardware acceleration in your browser, then reload.</p><button className="pixel-button" onClick={()=>window.location.reload()}>TRY AGAIN</button></div>}
    {guideMounted.current&&<PositionGuide selection={positionSelection} onClose={()=>{setPositionSelection(null);gamesRef.current?.setHoverPaused(null);}}/>}
    <div data-position-tip className="live-position-tip" role="status" hidden/>
    <MovingIslandTravelMap store={positionStore} open={map} onOpenChange={setMap} {...mapFootprints}/>
    {/* Inside the provider (QA Oct 22 2026) so the party's notes join the HUD stack under the coins bar like every other toast. */}
    {multiplayerEnabled()&&<PartyHost islandReady={ready&&!failed} introDone={!onboardingOpen} connection={partyConnection()} look={partyLook} onTrack={countParty} onHiddenChange={onHiddenFriends} onMutedChange={onMutedFriends} publicBlocked={toastBlocked} onPublicCard={countPublicHint}/>}
    {publicWorldEnabled()&&<PlayerCard blocked={toastBlocked} onHideFriend={onHiddenFriends}/>}{publicWorldEnabled()&&ready&&!failed&&<IslandLifeToast blocked={toastBlocked}/>}{ready&&!failed&&<SeatBumpToast/>}
    {(konbiniInpage||museumInpage||shopInpage||arcadeInpage)&&ready&&!failed&&<RoomLayer bridge={roomBridge} door={konbiniInpage?konbiniDoor:null} konbini={konbiniInpage} plugins={roomPlugins} request={museumInpage&&museumOpen?{room:'museum'}:shopInpage&&shopOpen?{room:'shop'}:arcadeInpage&&arcadeOpen&&!arcadeQueryRef.current?{room:'arcade'}:null} onRequestDone={()=>{setMuseumOpen(false);setShopOpen(false);setArcadeOpen(false);}} onRequestFallback={room=>{if(room==='shop'){saveShopDeparture(rideRef.current);const d=leaveIslandSound();window.setTimeout(()=>{d();window.location.assign(withComicQuery(SHOP_URL));},120);return;}if(room==='arcade'){const d=leaveIslandSound();window.setTimeout(()=>{d();window.location.assign(withComicQuery('/arcade'));},120);return;}saveMuseumDeparture(rideRef.current);const d=leaveIslandSound();window.setTimeout(()=>{d();window.location.assign(withComicQuery(MUSEUM_URL));},120);}}
      {...s2Room?{request:{room:'s2shop',door:s2Room},onRequestDone:()=>setS2Room(null),onRequestFallback:()=>{setS2Room(null);(globalThis as {__fiS2Rooms?:{fallback?:()=>void}}).__fiS2Rooms?.fallback?.();}}:null/* stadium-shoprooms: a stadium shop's Enter (its own request / done / fallback; the pinned props above are untouched) */} {...s2Room==='home'?{request:{room:'home',door:'home'}}:null/* Nando's home, same way in */} nearRef={roomNear} onDone={()=>setKonbiniDoor(null)} onFallback={door=>{saveKonbiniDeparture(door,rideRef.current);const d=leaveIslandSound();window.setTimeout(()=>{d();window.location.assign(withComicQuery(konbiniUrl(door)));},120);}}/>}
    </HudStackContext.Provider>
  </main>;
}
