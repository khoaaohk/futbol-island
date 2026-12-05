// The look half of lib/town/customization.ts (split Nov 26 2026, feet batch C carry-over): the option tables for the bean and
// the kit, the defaults, and the pure functions that turn a saved look into a BeanLook / Outfit. It imports NO unlock data
// (coin quest, ball hunts, fishing, costumes), so the move library's on-tap 3D viewer can show the visitor's own bean without
// downloading them. customization.ts re-exports everything here and builds CUSTOMIZATION_OPTIONS from LOOK_OPTIONS: the
// game's behaviour is unchanged.
import {CAP_REWARDS,type CapReward} from '../endgame/graduationModel';
import {DEFAULT_HOME_KIT,DEFAULT_AWAY_KIT,type BeanLook,type Outfit,type BeanBuild,type BeanEyes,type BeanMouth,type BeanHairStyle,type BeanHeadwear} from '../graphics/beanLook';
import type {VendingSpecialBall} from './specialBalls';
export type CharacterCustomization = {
  costume:string;
  character:'male'|'female'|'captain'|'explorer';
  face:'warm'|'deep'|'light'; body:'balanced'|'strong'|'slim'; clothing:'classic'|'coast'|'sunset';
  ball:'classic'|'sunset'|'neon'|'frost'|'solar'|'cosmic'|VendingSpecialBall; scooter:'classic'|'coast'|'sunset'|'mint'|'stunt'|'comet'; bike:'classic'|'coast'|'sunset'|'bmx'|'road'|'mountain'; moped:'classic'|'coast'|'sunset'|'retro'|'delivery'|'sport'; jetpack:'classic'|'flying-car'|'helicopter'|'ironman'|'rocketboard'|'mini-plane';
  /** Bean builder (docs/bean-characters/CONTRACT.md, lane D). Colour fields hold palette ids, not raw hex, so saves sanitise. */
  bodyColor:string; skinTone:string; eyes:BeanEyes; mouth:BeanMouth; hair:BeanHairStyle; hairColor:string; build:BeanBuild; headwear:BeanHeadwear; headwearColor:string;
};
export type CustomizationKey=keyof CharacterCustomization;
/** `graduate` (Lane 2, Sep 30 2026): a graduation reward (lib/endgame/graduationModel.ts CAP_REWARDS), worn once that path graduates. */
export type CustomizationOption={id:string;label:string;color:string;unlock?:number|'all';equipment?:boolean;coinReward?:boolean;color2?:string;graduate?:CapReward};
/** The bean-builder keys, in the order the builder shows them. */
export const BEAN_KEYS=['bodyColor','skinTone','eyes','mouth','hair','hairColor','build','headwear','headwearColor'] as const;
export type BeanKey=typeof BEAN_KEYS[number];
export type LookKey='character'|'face'|'body'|'clothing'|BeanKey;
export const LOOK_OPTIONS:Record<LookKey,CustomizationOption[]>={
  character:[{id:'male',label:'Male',color:'#edb957'},{id:'female',label:'Female',color:'#356478'},{id:'captain',label:'Captain',color:'#f0d27b'},{id:'explorer',label:'Explorer',color:'#85966a'}],
  face:[{id:'warm',label:'Warm',color:'#bc8562'},{id:'deep',label:'Deep',color:'#765039'},{id:'light',label:'Light',color:'#d4a17c'}],
  body:[{id:'balanced',label:'Balanced',color:'#819574'},{id:'strong',label:'Strong',color:'#526f58'},{id:'slim',label:'Slim',color:'#b2b386'}],
  clothing:[{id:'classic',label:'Classic kit',color:'#edb957'},{id:'coast',label:'Coast stripes',color:'#356478'},{id:'sunset',label:'Sunset jacket',color:'#c8734f'}],
  bodyColor:[{id:'coral',label:'Coral',color:'#ff7a6b'},{id:'sky',label:'Sky',color:'#5fb8f2'},{id:'mint',label:'Mint',color:'#6fcfb4'},{id:'lilac',label:'Lilac',color:'#b99af0'},{id:'berry',label:'Berry',color:'#e2578a'},{id:'lime',label:'Lime',color:'#9ad04a'},{id:'tangerine',label:'Tangerine',color:'#ffa24c'},{id:'bubblegum',label:'Bubblegum',color:'#f06fb0'},{id:'lagoon',label:'Lagoon',color:'#4fc3c7'},{id:'sunflower',label:'Sunflower',color:'#f5c542'}],
  skinTone:[{id:'porcelain',label:'Porcelain',color:'#fff3e4'},{id:'fair',label:'Fair',color:'#fde6d2'},{id:'peach',label:'Peach',color:'#f6d2b0'},{id:'honey',label:'Honey',color:'#e9b98f'},{id:'caramel',label:'Caramel',color:'#c98f63'},{id:'bronze',label:'Bronze',color:'#a86f48'},{id:'cocoa',label:'Cocoa',color:'#7a4b31'},{id:'espresso',label:'Espresso',color:'#5c3a28'}],
  eyes:[{id:'dots',label:'Dots',color:'#294a3e'},{id:'ovals',label:'Ovals',color:'#294a3e'},{id:'happy',label:'Happy',color:'#294a3e'},{id:'ticks',label:'Sparkle',color:'#294a3e'},{id:'sleepy',label:'Sleepy',color:'#294a3e'}],
  mouth:[{id:'smile',label:'Smile',color:'#294a3e'},{id:'grin',label:'Grin',color:'#294a3e'},{id:'smirk',label:'Smirk',color:'#294a3e'},{id:'o',label:'Wow',color:'#294a3e'}],
  hair:[{id:'crop',label:'Crop',color:'#3a2518'},{id:'tuft',label:'Tuft',color:'#3a2518'},{id:'curls',label:'Curls',color:'#3a2518'},{id:'ponytail',label:'Ponytail',color:'#3a2518'},{id:'bun',label:'Bun',color:'#3a2518'},{id:'puffs',label:'Puffs',color:'#3a2518'},{id:'long',label:'Long',color:'#3a2518'},{id:'none',label:'None',color:'#3a2518'}],
  hairColor:[{id:'black',label:'Black',color:'#1a1210'},{id:'dark',label:'Dark brown',color:'#3a2518'},{id:'brown',label:'Brown',color:'#5a3a22'},{id:'chestnut',label:'Chestnut',color:'#8a5a2b'},{id:'ginger',label:'Ginger',color:'#b04a2a'},{id:'golden',label:'Golden',color:'#c98a3a'},{id:'blonde',label:'Blonde',color:'#e3c07a'},{id:'blue',label:'Blue dye',color:'#3f6fd8'},{id:'pink',label:'Pink dye',color:'#ef7fb8'}],
  build:[{id:'regular',label:'Regular',color:'#819574'},{id:'tall',label:'Tall',color:'#819574'},{id:'short',label:'Short',color:'#819574'},{id:'wide',label:'Wide',color:'#819574'}],
  headwear:[{id:'none',label:'None',color:'#e8d8b0'},{id:'cap',label:'Cap',color:'#23315e'},{id:'beanie',label:'Beanie',color:'#ff7a3c'},{id:'headband',label:'Headband',color:'#ffffff'},{id:'bucket',label:'Bucket hat',color:'#ffffff'},{id:'visor',label:'Visor',color:'#ffc83d'},{id:'keeper',label:'Keeper cap',color:'#3d8f5a'}],
  headwearColor:[{id:'navy',label:'Navy',color:'#23315e',color2:'#ffc83d'},{id:'red',label:'Red',color:'#e0453d',color2:'#ffffff'},{id:'orange',label:'Orange',color:'#ff7a3c',color2:'#ffffff'},{id:'gold',label:'Gold',color:'#ffc83d',color2:'#23315e'},{id:'white',label:'White',color:'#f7f3ea',color2:'#ff6b5e'},{id:'green',label:'Green',color:'#3d8f5a',color2:'#e8f04a'},{id:'pink',label:'Pink',color:'#ff5d8f',color2:'#ffffff'},{id:'teal',label:'Teal',color:'#2f9c9a',color2:'#fff4cd'},...CAP_REWARDS.map(c=>({id:c.id,label:c.label,color:c.color,color2:c.color2,graduate:c.graduate}))]
};
type BeanFields=Pick<CharacterCustomization,BeanKey>;
/** Male and female presets set sensible starting points; every option stays open to both. */
export const BEAN_PRESETS:Record<'male'|'female',BeanFields>={
  male:{bodyColor:'coral',skinTone:'caramel',eyes:'dots',mouth:'smile',hair:'crop',hairColor:'dark',build:'regular',headwear:'none',headwearColor:'navy'},
  female:{bodyColor:'sky',skinTone:'honey',eyes:'ovals',mouth:'smile',hair:'ponytail',hairColor:'dark',build:'regular',headwear:'none',headwearColor:'pink'},
};
export const DEFAULT_CUSTOMIZATION:CharacterCustomization={costume:'none',character:'male',face:'warm',body:'balanced',clothing:'classic',ball:'classic',scooter:'classic',bike:'classic',moped:'classic',jetpack:'classic',...BEAN_PRESETS.male};
const LEGACY_SKIN:Record<CharacterCustomization['face'],string>={warm:'caramel',deep:'cocoa',light:'peach'};
const LEGACY_BUILD:Record<CharacterCustomization['body'],BeanBuild>={balanced:'regular',strong:'wide',slim:'tall'};
/** Bean defaults for a save made before the builder existed, so returning players keep a similar look. */
export function migrateBeanFields(legacy:Pick<CharacterCustomization,'character'|'face'|'body'>):BeanFields{
  const base={...BEAN_PRESETS[legacy.character==='female'?'female':'male'],skinTone:LEGACY_SKIN[legacy.face],build:LEGACY_BUILD[legacy.body]};
  if(legacy.character==='captain')return {...base,headwear:'headband',headwearColor:'gold'};
  if(legacy.character==='explorer')return {...base,headwear:'bucket',headwearColor:'green'};
  return base;
}
const lookHex=(key:LookKey,id:string)=>LOOK_OPTIONS[key].find(option=>option.id===id)?.color??LOOK_OPTIONS[key][0].color;
/** The bean look for the main character (lane A renders it with setBeanLook). */
export function beanLookFor(value:CharacterCustomization):BeanLook{
  const trim=LOOK_OPTIONS.headwearColor.find(option=>option.id===value.headwearColor)??LOOK_OPTIONS.headwearColor[0];
  return {body:lookHex('bodyColor',value.bodyColor),skin:lookHex('skinTone',value.skinTone),build:value.build,eyes:value.eyes,mouth:value.mouth,blush:value.character==='female'?'#ff8fae':'#ff8f8f',
    hair:{style:value.hair,color:lookHex('hairColor',value.hairColor)},headwear:value.headwear,headwearColor:trim.color,headwearColor2:trim.color2};
}
/** The main player's shirt number: the classic playmaker's 10. */
export const MAIN_PLAYER_NUMBER=10;
/** The player's own kit, from the current clothing choice. */
export function playerOutfit(value:CharacterCustomization):Outfit{
  const kit=value.clothing==='coast'?DEFAULT_AWAY_KIT:value.clothing==='sunset'?{...DEFAULT_HOME_KIT,shirt:'#c8734f',shirt2:'#ffe2b8',shorts:'#655549',socks:'#c8734f',socks2:'#655549',boots:'#3a2f28'}:DEFAULT_HOME_KIT;
  return {...kit,kind:'kit',number:MAIN_PLAYER_NUMBER};
}
/** Read-only look for a viewer (the move library): the saved character, kit and bean choices, each checked against its
 *  table, in the order sanitizeCustomization applies them. No unlock checks and no gear: costume, ball and rides stay at
 *  their defaults (the save was already sanitised by the game when it was written; a viewer never writes it back). */
export function sanitizeLook(value:unknown):CharacterCustomization{
  const result={...DEFAULT_CUSTOMIZATION};
  if(!value||typeof value!=='object')return result;
  const pick=(key:LookKey)=>{const selected=LOOK_OPTIONS[key].find(option=>option.id===(value as Record<string,unknown>)[key]);if(selected)(result as Record<string,string>)[key]=selected.id;};
  (['character','face','body','clothing'] as const).forEach(pick);
  Object.assign(result,migrateBeanFields(result));
  BEAN_KEYS.forEach(pick);
  return result;
}
