/**
 * Dev-only effect review stage (Nov 29 2026, comic effects pass). Loaded by Town.tsx with a dynamic import behind
 * `process.env.NODE_ENV!=='production'`, so it is never in a production bundle. It only hands the effect factories to
 * scripts/shot-comic-fx.cjs (window.__fxStage.make), which builds its OWN instances beside the player, steps them with a fixed
 * dt while the game loop is held, and shoots before | after frame strips. Nothing here runs unless that script calls it.
 */
import * as T from 'three';
import {createBallEffects} from '../graphics/ballEffects';
import {createGoalFrameBurst} from '../graphics/goalFrameBurst';
import {createBallReactions} from '../graphics/ballReactions';
import {createCharacterArrival} from '../graphics/characterArrival';
import {createLandingDust} from '../graphics/landingDust';
import {createRideTrail} from '../graphics/rideTrail';
import {createJetExhaust} from '../graphics/jetExhaust';
import {createParachuteTrail} from '../graphics/parachuteTrail';
import {createSonicBurst} from '../graphics/sonicBurst';
import {createFlightTrail} from '../graphics/flightTrail';
import {createBoundaryFeedback} from '../graphics/boundaryFeedback';
import {createCoinEffects} from '../graphics/coinEffects';
import {createFxRings} from '../graphics/matchFxRings';
import {createNpcHover} from '../graphics/npcHover';
import {createLandingMarker} from '../graphics/landingMarker';
import {createForceFields} from '../graphics/forceField';
import {createKnockoutTelegraphs} from '../graphics/knockoutTelegraphs';
import {createRideChange} from '../graphics/rideChange';
import {createCraterEffect} from '../graphics/craterEffect';
import {createJoinMarkers} from '../graphics/joinMarkers';
import {createKeeperMarkers} from '../graphics/keeperMarkers';
import {createRemoteJets} from '../graphics/remoteJets';
import {createKnockoutCountdown} from '../graphics/knockoutCountdown';
import {fxStats} from '../graphics/comicFx';
export const FX_STAGE={T,fxStats,make:{createBallEffects,createGoalFrameBurst,createBallReactions,createCharacterArrival,createLandingDust,createRideTrail,createJetExhaust,createParachuteTrail,createSonicBurst,createFlightTrail,createBoundaryFeedback,createCoinEffects,createFxRings,createNpcHover,createLandingMarker,createForceFields,createKnockoutTelegraphs,createRideChange,createCraterEffect,createJoinMarkers,createKeeperMarkers,createRemoteJets,createKnockoutCountdown} as Record<string,unknown>};
try{if(typeof window!=='undefined')(window as unknown as {__fxStage?:typeof FX_STAGE}).__fxStage=FX_STAGE;}catch{}
