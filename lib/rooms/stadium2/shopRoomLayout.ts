/**
 * stadium-shoprooms (Dec 11 2026, owner at the Matchday Store front: "also for the match day store and club shop should open into
 * separate rooms like the boot store and arcade where you can walk around and interact with the space"). The two stadium shops'
 * interiors as DATA (pure: tests/stadium2-shoprooms.cjs loads this file in Node). One engine (shopRoomScene.ts) builds both; only
 * the fixtures, colours, branding and the displays differ (the Konbini's two-variant rule).
 *
 * Room frame (the Kit Shop's, a little smaller): x -7..7 (14 m), z -5.5 (back wall) .. 4 (the shopfront with the door gap at x 0),
 * no wall on the camera side (the camera looks in from +z over a low sill). A display's `item` is a storeCatalog.json item id of the
 * same store: walking to its `stand` spot shows "Look" (the existing view-only StorePanel opens on that item). No prices, no buying.
 */
export type Box={minX:number;maxX:number;minZ:number;maxZ:number};
export type Pt={x:number;z:number};
export const SR_ROOM={halfW:7,back:-5.5,front:4,h:4.4} as const;
export const SR_DOOR={x:0,half:1.2} as const;
export const SR_BODY=.3,SR_WALL=.1;
/** Metres from a display's stand spot / the talk spot that count as "at it" (the Kit Shop's NEAR_STATION / NEAR_NPC). */
export const SR_NEAR=1.4;
/** Where you appear (just inside the door) and walk to on arrival. */
export const SR_ARRIVE={x:0,z:SR_ROOM.front+.4} as const,SR_ARRIVE_TO={x:0,z:SR_ROOM.front-1.8} as const;
export type FixtureKind='rail'|'scarfWall'|'cubbies'|'bootWall'|'shelf'|'table'|'plinth'|'stand'|'counter'|'mirror'|'gearTable'|'bench';
/** A fixture: centre (x, z), size w (along x) x d (along z); `solid` = a collider box of that footprint. */
export type Fixture={kind:FixtureKind;x:number;z:number;w:number;d:number;solid:boolean};
export type DisplayKind='hang'|'ball'|'boots'|'scarf';
/** A catalogue item shown as a physical object: art centre (x, y, z), facing +z, w x h metres; `stand` = where you look at it from. */
export type Display={item:string;kind:DisplayKind;x:number;y:number;z:number;w:number;h:number;stand:Pt};
export type ShopScheme={wall:string;wallLow:string;feature:string;featureLow:string;floorA:string;floorB:string;trim:string;wood:string;woodDark:string;ink:string;cream:string;accent:string};
export type ShopKeeper={id:string;name:string;role:string;greeting:string;lines:string[];character:'male'|'female';face:string;skin:number;hair:string;top:string;top2:string};
export type ShopRoomLayout={store:string;title:string;scheme:ShopScheme;brand:'logo'|'band';fixtures:Fixture[];displays:Display[];
 clerk:{x:number;z:number;yaw:number};talk:Pt;keeper:ShopKeeper};

const H=Math.PI/2;
/** The Club Shop: kits and scarves in the club green (the shopfront's #1f5c3f / cream), the MLS GO mark (green, primary) on the back wall. */
const CLUB:ShopRoomLayout={store:'club-shop',title:'Club Shop',brand:'logo',
 scheme:{wall:'#f6efdf',wallLow:'#e8dcc2',feature:'#1f5c3f',featureLow:'#17482f',floorA:'#dcd0b6',floorB:'#cfc1a3',trim:'#c9a066',wood:'#c9995e',woodDark:'#96683f',ink:'#203a33',cream:'#f7f3ea',accent:'#2f8f5a'},
 fixtures:[
  {kind:'rail',x:-4.6,z:-5.05,w:4,d:.9,solid:true},
  {kind:'scarfWall',x:4.6,z:-5.2,w:4,d:.6,solid:true},
  {kind:'shelf',x:-6.62,z:-1.6,w:.76,d:3.6,solid:true},
  {kind:'mirror',x:-6.85,z:1.9,w:.3,d:1.3,solid:true},
  {kind:'table',x:-1.4,z:-1.3,w:2.6,d:1.3,solid:true},
  {kind:'plinth',x:1.7,z:-1.3,w:1,d:1,solid:true},/* stadium-fix8: the second display in the MIDDLE of the floor (beside the table), as in the Kit Shop */
  {kind:'counter',x:4.8,z:1.5,w:1.1,d:2.6,solid:true},
  {kind:'bench',x:-1.4,z:1.6,w:1.6,d:.55,solid:true},
 ],
 displays:[
  {item:'lagoon-hoops',kind:'hang',x:-5.6,y:1.65,z:-4.82,w:1.15,h:1.15,stand:{x:-5.6,z:-3.5}},
  {item:'midnight-waves',kind:'hang',x:-3.6,y:1.65,z:-4.82,w:1.15,h:1.15,stand:{x:-3.6,z:-3.5}},
  {item:'supporters-scarf',kind:'scarf',x:4.6,y:1.7,z:-4.85,w:.5,h:1.5,stand:{x:4.6,z:-3.5}},
  {item:'sunset-ball',kind:'ball',x:-.75,y:1.28,z:-1.3,w:.5,h:.5,stand:{x:-.75,z:.05}},
  {item:'retro-boots',kind:'boots',x:1.7,y:1.29,z:-1.3,w:1.1,h:.63,stand:{x:1.7,z:-.05}}/* stadium-fix8: bigger, standing ON the plinth (it floated 16 cm over it, a thin dark streak from the shop camera) */,
 ],
 clerk:{x:6.1,z:1.5,yaw:-H},talk:{x:3.65,z:1.5},
 keeper:{id:'s2-club-keeper',name:'Ama',role:'Club Shop keeper',character:'female',face:'deep',skin:5,hair:'bun',top:'#1f5c3f',top2:'#f7f3ea',
  greeting:'Welcome to the Club Shop! Have a look around: walk up to a shirt or the scarf to see it close.',
  lines:['Fans wear their club colours so everyone in the stand can see who they sing for.',
   'Scarves first became a football tradition because winter matches were cold. Now fans hold them up high before kick-off.',
   'A club usually has a home kit and an away kit, so the two teams on the pitch never look the same.',
   'Hoops go round the body and stripes go up and down. Both make a team easy to spot from far away.']},
};
/** The Matchday Store: balls, boots and matchday gear in the navy and gold of its shopfront, the four MLS GO colours as a banner. */
const MATCHDAY:ShopRoomLayout={store:'matchday-store',title:'Matchday Store',brand:'band',
 scheme:{wall:'#eef1f5',wallLow:'#d9dfe8',feature:'#1b2a4a',featureLow:'#142038',floorA:'#d3d9e2',floorB:'#c3cad6',trim:'#ffd23f',wood:'#b98552',woodDark:'#8a5f38',ink:'#1b2a4a',cream:'#f7f3ea',accent:'#2a5bd7'},
 fixtures:[
  {kind:'cubbies',x:-4.6,z:-5.15,w:4,d:.7,solid:true},
  {kind:'bootWall',x:4.6,z:-5.15,w:4,d:.7,solid:true},
  {kind:'shelf',x:6.62,z:-1.4,w:.76,d:3.6,solid:true},
  {kind:'stand',x:-1.5,z:-1.6,w:1,d:1,solid:true},
  {kind:'gearTable',x:2.2,z:-1.3,w:2.6,d:1.3,solid:true},
  {kind:'counter',x:-4.8,z:1.5,w:1.1,d:2.6,solid:true},
  {kind:'bench',x:2.2,z:1.7,w:1.6,d:.55,solid:true},
 ],
 displays:[
  {item:'ocean-ball',kind:'ball',x:-5.4,y:1.62,z:-4.95,w:.56,h:.56,stand:{x:-5.4,z:-3.55}},
  {item:'classic-ball',kind:'ball',x:-3.8,y:1.62,z:-4.95,w:.56,h:.56,stand:{x:-3.8,z:-3.55}},
  {item:'fins-boots',kind:'boots',x:3.8,y:1.57,z:-4.92,w:1.2,h:.68,/* stadium-fix8: readable from the shop camera */stand:{x:3.8,z:-3.55}},
  {item:'track-boots',kind:'boots',x:5.4,y:1.57,z:-4.92,w:1.2,h:.68,stand:{x:5.4,z:-3.55}},
  {item:'coral-halves',kind:'hang',x:-1.5,y:1.75,z:-1.5,w:1.15,h:1.15,stand:{x:-1.5,z:-.2}},
 ],
 clerk:{x:-6.1,z:1.5,yaw:H},talk:{x:-3.65,z:1.5},
 keeper:{id:'s2-matchday-keeper',name:'Rui',role:'Matchday Store keeper',character:'male',face:'light',skin:3,hair:'crop',top:'#1b2a4a',top2:'#ffd23f',
  greeting:'Welcome to the Matchday Store! Balls on the left, boots on the right. Walk up to one to see it close.',
  lines:['A full-size match ball weighs about as much as a small apple and a half: between 410 and 450 grams.',
   'Before a match the referee checks the ball. It has to be round and pumped to the right pressure.',
   'Boot studs help you grip the grass. Short studs for firm pitches, longer ones when the pitch is soft and muddy.',
   'Cones and bibs are a coach’s best friends: cones mark out drills and bibs split the squad into teams.']},
};
export const SHOP_ROOMS:Readonly<Record<string,ShopRoomLayout>>={'club-shop':CLUB,'matchday-store':MATCHDAY};
export const shopRoomLayout=(store:string):ShopRoomLayout|null=>SHOP_ROOMS[store]??null;

/** The room's colliders: every solid fixture + the low sill either side of the door (the walls are the room clamp). */
export function shopRoomObstacles(L:ShopRoomLayout):Box[]{
 const o:Box[]=L.fixtures.filter(f=>f.solid).map(f=>({minX:f.x-f.w/2,maxX:f.x+f.w/2,minZ:f.z-f.d/2,maxZ:f.z+f.d/2}));
 o.push({minX:-SR_ROOM.halfW-1,maxX:SR_DOOR.x-SR_DOOR.half,minZ:SR_ROOM.front-.1,maxZ:SR_ROOM.front+1},{minX:SR_DOOR.x+SR_DOOR.half,maxX:SR_ROOM.halfW+1,minZ:SR_ROOM.front-.1,maxZ:SR_ROOM.front+1});
 return o;
}
/** Inside the room (the door gap lets you step out the front) and clear of every obstacle by the body radius. */
export function shopRoomBlocked(x:number,z:number,obstacles:readonly Box[],r=SR_BODY){
 if(Math.abs(x)>SR_ROOM.halfW-SR_WALL-r||z<SR_ROOM.back+SR_WALL+r)return true;
 if(z>SR_ROOM.front-SR_WALL-r&&!(Math.abs(x-SR_DOOR.x)<=SR_DOOR.half-.15&&z<=SR_ROOM.front+.6))return true;
 for(const o of obstacles)if(x>o.minX-r&&x<o.maxX+r&&z>o.minZ-r&&z<o.maxZ+r)return true;
 return false;
}
/** Push a body out of the obstacles (two passes) and clamp it to the room (the Kit Shop's shopCollide on this frame). */
export function shopRoomCollide(p:Pt,obstacles:readonly Box[],r=SR_BODY){
 for(let pass=0;pass<2;pass++)for(const o of obstacles){if(p.x>o.minX-r&&p.x<o.maxX+r&&p.z>o.minZ-r&&p.z<o.maxZ+r){
  const dl=p.x-(o.minX-r),dr=o.maxX+r-p.x,db=p.z-(o.minZ-r),df=o.maxZ+r-p.z,mn=Math.min(dl,dr,db,df);
  if(mn===dl)p.x=o.minX-r;else if(mn===dr)p.x=o.maxX+r;else if(mn===db)p.z=o.minZ-r;else p.z=o.maxZ+r;}}
 const inDoor=Math.abs(p.x-SR_DOOR.x)<SR_DOOR.half-.15;
 p.x=Math.max(-SR_ROOM.halfW+SR_WALL+r,Math.min(SR_ROOM.halfW-SR_WALL-r,p.x));
 p.z=Math.max(SR_ROOM.back+SR_WALL+r,Math.min(inDoor?SR_ROOM.front+.6:SR_ROOM.front-SR_WALL-r,p.z));
 return p;
}
/** Walking out through the door gap (moving out): the room's exit, as the Kit Shop's. */
export const shopRoomExiting=(x:number,z:number,vz:number)=>z>SR_ROOM.front-.1&&Math.abs(x-SR_DOOR.x)<SR_DOOR.half&&vz>.15;
/** What you stand at: the nearest display stand / the talk spot within SR_NEAR, or null. */
export function shopRoomNearest(L:ShopRoomLayout,x:number,z:number):{kind:'look';item:string}|{kind:'talk'}|null{
 let best:{kind:'look';item:string}|{kind:'talk'}|null=null,bd=SR_NEAR;
 for(const d of L.displays){const dist=Math.hypot(d.stand.x-x,d.stand.z-z);if(dist<bd){bd=dist;best={kind:'look',item:d.item};}}
 const dt=Math.hypot(L.talk.x-x,L.talk.z-z);if(dt<bd)best={kind:'talk'};
 return best;
}
