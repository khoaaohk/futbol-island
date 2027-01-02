// THE SEA CAVE (?cave=1, only together with ?shore=1; Jan 1 2027): what its three parts (the way in, below, looks and life) say to each other. Types only: nothing of it is in a download.
export type NodeId='P'|'T1'|'A'|'T2'|'B'|'T3'|'C'|'T4'|'D'|'T5'|'G'|'E'|'O'|'L1'|'L'|'S'|'K';
export type CaveNode={id:NodeId;x:number;z:number;/** w: metres over the water line */floor:number;roof:number;half:number};
export type Zone='throat'|'hall'|'pool'|'ledge'|'water'|null;
/** Pure, no three.js, no clock. x, z island metres; heights are w (island y = w - .43 = local y under water). */
export interface CavePlan{
  nodes:Readonly<Record<NodeId,CaveNode>>; edges:readonly (readonly [NodeId,NodeId])[]; main:readonly NodeId[];
  /** wet part: 0 in the middle, 1 at the wall, 9 far off */ q(x:number,z:number):number;
  floorAt(x:number,z:number):number;/* NaN outside */ roofAt(x:number,z:number):number;/* 99 = open (P, O, L) */
  /** A ball of r here: -1 = no room, 0 = just room (ask beside it, too), 1 = wide open round it. */room(x:number,y:number,z:number,r:number):number;
  /** pushes p (island x, z; y = w) back inside, r clear of the wall; true = moved */ keepIn(p:{x:number;y:number;z:number},r:number):boolean;
  /** dry part */ zone(x:number,z:number):Zone; ground(x:number,z:number):number; hallRoof(x:number,z:number):number;
  /** metres to the pool's (or L's) rim, 0 = not water */ inset(x:number,z:number):number;
  /** along the main way: 0 pool .. 1 sea; point at t */ along(x:number,z:number):number; at(t:number):{x:number;y:number;z:number};
  /** unit way to the nearest way out */ wayOut(x:number,z:number):{x:number;z:number;to:'P'|'L'|'E'};
  arch:{x:number;z:number;ax:number;az:number;ix:number;iz:number;half:number;high:number};
  springs:readonly {x:number;z:number}[];
}
/** One object on globalThis.__fiCave, set by gate.ts when the switch is on, else undefined. */
export interface CaveHub{
  plan:CavePlan;/** this page's player is inside, dry or wet */here:boolean;
  dry:CaveDry|null;/* mount.ts sets it when loaded */ wet:(CaveWet&{/** somebody called up in the hall */call?():void})|null;/* the big sea, once the rock is made */
  /** the cave's part of the sea book: there before lib/under/seaIds.ts is evaluated */book?:import('./caveBook').CaveBook;
  /** an emote in the hall: the cave answers (mount.ts) */call?():void;
}
export interface CaveDry{state:{active:boolean;height:number;k:number};
  tryEnter(p:{x:number;z:number},height:number,ride:string):boolean;
  constrain(p:{x:number;z:number},v:{x:number;z:number},dt:number):'in'|'exit';
  chase(x:number,y:number,z:number,yaw:number,dt:number,calm:boolean,cam:{x:number;y:number;z:number},look:{x:number;y:number;z:number}):boolean;
  clampCam(c:{x:number;y:number;z:number}):boolean;dispose():void}
/** lane B -> underWorld.ts */
export interface CaveWet{group:import('three').Object3D;frame(t:number,dt:number,me:{x:number;y:number;z:number},eye:{x:number;y:number;z:number},/** the lens: a next place whose way in is not in the picture is not drawn */view?:import('three').Camera):{/** hide the open sea */alone:boolean};dispose():void}
/** lane C makes these, A and B mount them */
export type MakeHall=(T:typeof import('three'),plan:CavePlan,phone:boolean)=>Generator<void,{group:import('three').Object3D;update(t:number,far:boolean):void;dispose():void}>;
export type MakeCaveLife=(U:import('../under/water').WaterUniforms,plan:CavePlan,tier:0|1|2)=>Generator<void,CaveWet>;
