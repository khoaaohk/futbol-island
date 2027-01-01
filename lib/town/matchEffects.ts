import * as T from 'three';
import {memOn} from '../memSwitches';
import {lazyCanvasMap} from '../graphics/lazyFx';
import type {MatchSim} from './match/matchSim';
import {type LiveVenue,venueFloor} from './venues';
import {createBallEffects} from '../graphics/ballEffects';
import {createGoalFrameBurst} from '../graphics/goalFrameBurst';
import {createKickFx} from './kickFx';
import {reportMatchConcept,matchFeedConcept,matchStatConcept} from '../learning/spotIt';
/** "Overhead kick!" stays as it is; "Kick-in" gets a full stop (no "!." in the teaching feed, code review finding 17). */
export const sentence=(t:string)=>/[.!?]$/.test(t.trim())?t.trim():t.trim()+'.';

export type MatchEvent={id:number;time:number;text:string};
/** Live ball flight uses the walking character's shot trail (line, ghosts, sparkles, launch rings), fed the
 * RENDERED ball after it is placed, so the trail always starts at the ball; goals are driven by score changes. */
export function createMatchEffects(parent:T.Group,venue:LiveVenue){
 const root=new T.Group();root.name='live-effects-'+venue.id;parent.add(root);
 const flightTrail=createBallEffects();flightTrail.root.name='ball-flight-trail';root.add(flightTrail.root);
 // Kick effects (Nov 5 2026, lib/town/kickFx.ts): team-coloured power-scaled trails, foot flares, landing / got-it / tackle rings.
 const kick=createKickFx(root,venue,flightTrail);
 const frameBurst=createGoalFrameBurst();root.add(frameBurst.root);let lastFrameContact=0;
 // Purple identifies lofted passes over the top; ground passes keep the team tint.
 // Shots use the character's classic ball colour (BALL_COLORS.classic).
 let lastSim:MatchSim|null=null,flying=false,shotFlight=false,powerFlight=false,pendingLaunch=false,flightDt=0,flightColor='#eee4c4';
 let lastGold=0,lastBlue=0,celebration=9,lastPasses=0,lastShots=0,lastTurnovers=0,sequence=0,lastCombo=0,lastNote=0,lastSwitches=0,lastOffside=0;
 // The goal-mouth ring sits on the scoring end: along the pitch's long axis, turned with the venue (the beach court runs east–west).
 const yaw=venue.yaw??0,endX=Math.sin(yaw)*venue.length/2,endZ=Math.cos(yaw)*venue.length/2;
 const events:MatchEvent[]=[];const announce=(sim:MatchSim,text:string)=>{events.push({id:++sequence,time:sim.matchTime,text});if(events.length>80)events.shift();};
 const stats={passes:0,shots:0,goals:0,trailVertices:0};
 const ringGeometry=new T.RingGeometry(.85,1,40),ringMaterial=new T.MeshBasicMaterial({color:'#efbb54',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,toneMapped:false});
 const rings=[new T.Mesh(ringGeometry,ringMaterial),new T.Mesh(ringGeometry,ringMaterial.clone())];rings.forEach(r=>{r.rotation.x=-Math.PI/2;root.add(r);});
 const lazyFx=memOn('lazyfx');/* mem_lazyfx: the badge and lightning pictures are made at this pitch's first goal */
 const badgeMat=new T.SpriteMaterial({map:null,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}),badgeMap=lazyCanvasMap(badgeMat,512,192,lazyFx);badgeMat.map=badgeMap.initial;
 const badge=new T.Sprite(badgeMat);badge.name='goal-celebration';badge.renderOrder=9;root.add(badge);
 // One pooled billboard adds a team-colored light burst without real-time lights.
 const lightMat=new T.SpriteMaterial({map:null,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}),lightMap=lazyCanvasMap(lightMat,640,320,lazyFx);lightMat.map=lightMap.initial;
 const light=new T.Sprite(lightMat);
 light.name='goal-score-lightning';light.renderOrder=8;light.visible=false;root.add(light);
 function paintLight(home:boolean){
  const {canvas:lightCanvas,texture:lightTexture}=lightMap.get(),c=lightCanvas.getContext('2d')!,color=home?'255,192,69':'108,183,255';c.clearRect(0,0,640,320);
  const glow=c.createRadialGradient(320,160,55,320,160,285);glow.addColorStop(0,`rgba(${color},0)`);glow.addColorStop(.45,`rgba(${color},.65)`);glow.addColorStop(1,`rgba(${color},0)`);c.fillStyle=glow;c.fillRect(0,0,640,320);
  c.strokeStyle=`rgb(${color})`;c.lineWidth=5;c.lineJoin='round';c.shadowColor=`rgb(${color})`;c.shadowBlur=14;
  for(const side of [-1,1])for(const row of [-1,1]){
   c.beginPath();c.moveTo(320+side*190,160+row*54);c.lineTo(320+side*229,160+row*79);c.lineTo(320+side*220,160+row*50);c.lineTo(320+side*289,160+row*106);c.stroke();
  }
  c.strokeStyle='#fff7d9';c.lineWidth=2;c.shadowBlur=4;
  for(const side of [-1,1]){c.beginPath();c.moveTo(275,160+side*74);c.lineTo(304,160+side*96);c.lineTo(324,160+side*83);c.lineTo(365,160+side*124);c.stroke();}
  // Feather the whole burst to transparent before the texture edge, including
  // the lightning strokes. The existing billboard and texture are reused.
  c.save();c.shadowBlur=0;c.globalCompositeOperation='destination-in';c.translate(320,160);c.scale(320,160);
  const edgeFade=c.createRadialGradient(0,0,0,0,0,1);edgeFade.addColorStop(0,'rgba(255,255,255,1)');edgeFade.addColorStop(.55,'rgba(255,255,255,1)');edgeFade.addColorStop(.78,'rgba(255,255,255,.55)');edgeFade.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=edgeFade;c.fillRect(-1,-1,2,2);c.restore();
  lightTexture.needsUpdate=true;
 }
 const gold=new T.Color('#efbb54'),blue=new T.Color('#609de3');
 /** `watching`: this pitch is on screen, not in a lesson and the camera is near (fieldRuntime). Only then may a concept the
  *  child learned raise a "Spot it!" callout (lib/learning/spotIt.ts): event-driven on counter/serial changes, throttled there. */
 function update(sim:MatchSim,dt:number,enabled:boolean,reduced:boolean,watching=false){
  root.visible=enabled;celebration+=dt;kick.consume(sim,enabled,reduced);
  if(sim.frameContact.serial!==lastFrameContact){
   lastFrameContact=sim.frameContact.serial;
   if(enabled){const hit=sim.frameContact;frameBurst.trigger(hit.x,hit.y-venueFloor(venue),hit.z);}
  }
  if(!enabled)frameBurst.clear();
  if(sim.stats.passes>lastPasses){stats.passes+=sim.stats.passes-lastPasses;announce(sim,`${sim.possession==='gold'?'Gold':'Blue'} passes${sim.ball.target?' to '+sim.ball.target.toUpperCase():''}.`);}
  if(sim.stats.shots>lastShots){stats.shots+=sim.stats.shots-lastShots;pendingLaunch=true;announce(sim,`${sim.possession==='gold'?'Gold':'Blue'} shoots toward goal.`);}
  if(sim.stats.turnovers>lastTurnovers)announce(sim,`${sim.possession==='gold'?'Gold':'Blue'} wins possession.`);lastTurnovers=sim.stats.turnovers;
  // [spot it] learned concepts seen live (a switch, an offside call, a regain); counters are read every update, reports only on change.
  if(watching){const id=venue.id;if(sim.stats.switches>lastSwitches)reportMatchConcept(id,matchStatConcept('switches'),true);if(sim.stats.offsideCalls>lastOffside)reportMatchConcept(id,matchStatConcept('offsideCalls'),true);}
  lastSwitches=sim.stats.switches;lastOffside=sim.stats.offsideCalls;
  lastPasses=sim.stats.passes;lastShots=sim.stats.shots;
  // [combos] combination plays announce themselves with the reason they work (lib/town/match/combos.ts)
  const feed=sim.combos?.feed;if(feed&&feed.serial!==lastCombo){lastCombo=feed.serial;announce(sim,feed.reason?`${feed.text} ${feed.reason}.`:`${feed.text}.`);if(watching)reportMatchConcept(venue.id,matchFeedConcept(feed.text),true);}
  // The sim's own teaching lines (beach rules, periods, full time).
  const note=sim.note;if(note.serial!==lastNote){lastNote=note.serial;announce(sim,note.reason?`${sentence(note.text)} ${sentence(note.reason)}`:sentence(note.text));}
  if(sim.score.gold>lastGold||sim.score.blue>lastBlue){celebration=0;stats.goals++;announce(sim,`Goal for ${sim.score.gold>lastGold?'Gold':'Blue'}! Gold ${sim.score.gold}, Blue ${sim.score.blue}.`);const home=sim.score.gold>lastGold;paintLight(home);const {canvas,texture}=badgeMap.get(),c=canvas.getContext('2d')!;c.clearRect(0,0,512,192);c.fillStyle='rgba(243,166,196,.65)';c.fillRect(0,0,512,192);c.textAlign='center';c.fillStyle='#502b40';c.font='bold 72px Arial';c.fillText('GOAL!',256,82);c.fillStyle='#502b40';c.font='bold 40px Arial';c.fillText(`${sim.score.gold}  —  ${sim.score.blue}`,256,150);texture.needsUpdate=true;badge.position.set(venue.x,5,venue.z);rings.forEach(r=>{r.material.color.copy(home?gold:blue);r.position.set(venue.x+(home?-1:1)*endX,.24,venue.z+(home?-1:1)*endZ);});}
  lastGold=sim.score.gold;lastBlue=sim.score.blue;
  badge.visible=enabled&&celebration<2.5;badge.material.opacity=Math.min(1,(2.5-celebration)*2);const pop=reduced?1:1+.1*Math.sin(Math.min(1,celebration/.35)*Math.PI);badge.scale.set(9*pop,3.375*pop,1);badge.position.y=5+(reduced?0:Math.min(.7,celebration*.3));
  light.visible=enabled&&celebration>=0&&celebration<(reduced?2.5:1.35);
  light.position.copy(badge.position);light.scale.set(14*(reduced?1:1+Math.min(1,celebration/1.35)*.16),7*(reduced?1:1+Math.min(1,celebration/1.35)*.16),1);
  // A single smooth burst; reduced motion keeps a quiet, stationary halo.
  light.material.opacity=reduced?.2*Math.max(0,Math.min(1,(2.5-celebration)*2)):Math.max(0,1-celebration/1.35)*Math.min(1,celebration/.08);
  rings.forEach((r,i)=>{const age=celebration-i*.2;r.visible=enabled&&!reduced&&age>=0&&age<1.3;r.scale.setScalar(1+Math.max(0,age)*5);r.material.opacity=Math.max(0,.65-age*.5);});
  flying=enabled&&!sim.ball.owner&&Math.hypot(sim.ball.vx,sim.ball.vy)>2&&sim.goalHold<=0;
  shotFlight=flying&&kick.isShot(sim);flightDt=dt;powerFlight=shotFlight&&!!sim.powerShot;flightColor=kick.colour(sim,shotFlight,powerFlight);lastSim=sim;
  if(!enabled)pendingLaunch=false;
 }
 /** Call after the ball mesh is placed: `ball` is the rendered ball in the match root's space; `at` = a player's rig position. */
 function trail(ball:T.Vector3,camera:T.Camera,reduced:boolean,at:((id:string,out:T.Vector3)=>boolean)|null=null){
  if(lastSim)kick.draw(lastSim,ball,flightDt,flying,at);
  frameBurst.update(flightDt,camera,reduced);
  if(pendingLaunch&&flying)flightTrail.launch(ball.x,ball.y,ball.z,powerFlight?1:.6);pendingLaunch=false;
  // A human's power shot (full charge, owner Nov 4 2026): the same pooled trail at full power in flame orange with the
  // 'solar' rings (bigger ghosts, launch rings at full size). No new meshes, materials or draw calls.
  flightTrail.update(flightDt,ball,flying,reduced,camera,powerFlight?1:shotFlight?.6:0,-1,flightColor,powerFlight?'solar':'classic');
  stats.trailVertices=flying&&!reduced?20:0;
 }
 /** A goal replay is playing (fieldRuntime, after update): the live GOAL! card, its light burst and the goal-mouth rings are over
  *  (hidden now, and not back after the replay: the replay is the goal's moment). */
 function quiet(){celebration=9;badge.visible=light.visible=false;rings[0].visible=rings[1].visible=false;}
 /** A friend's match took over this field's sim (multiplayer puppet, QA round 1 Nov 5 2026): its score is the shared match's, not a
  *  goal: take it as seen, so no GOAL! card / announcement pops when I walk up to or join a friends' match. */
 const syncScore=(sim:MatchSim)=>{lastGold=sim.score.gold;lastBlue=sim.score.blue;};
 return {root,stats,events,update,quiet,syncScore,trail,kick,impact:(x:number,y:number,z:number)=>flightTrail.impact(x,y,z),dispose(){root.removeFromParent();kick.dispose();frameBurst.dispose();flightTrail.dispose();ringGeometry.dispose();rings.forEach(r=>r.material.dispose());badgeMap.dispose();badge.material.dispose();lightMap.dispose();light.material.dispose();}};
}
