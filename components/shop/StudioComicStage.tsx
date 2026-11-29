'use client';
import type {CSSProperties} from 'react';
import {comicOn} from '@/lib/graphics/comicLook';
import s from './StudioComicStage.module.css';
/**
 * The three Kit Shop studios' stage under the comic look (`?look=comic`, Nov 29 2026; owner: the studios showed "a 3D item on a plain
 * beige gradient"). ONE backdrop for Ball, Boot and Jersey so they read as the same corner of the shop: the shop's cream wall with a
 * halftone tone and its shelves in soft focus at the sides, navy skirting with the orange line, the timber boards, a track spot and
 * an inked display plinth in the shop's navy + orange.
 * It is plain CSS BEHIND the studio's transparent canvas: the item's own renderer, materials, tone curve and colours are not
 * touched (a design's colours must stay exact), nothing animates and no GPU work is added to the studio's frame.
 * Without the switch it renders nothing, so the shipped studios are unchanged.
 * `floor`: where the wall meets the boards (% of the stage height). `plinthAt` / `plinthW`: the plinth top's centre and width.
 * `shadowAt`: a soft contact shadow on the boards instead (the hanging jersey). `fit`: on phones the Boot studio fits the boot above
 * its sheet and publishes where it sits (--fit-cy / --fit-ppw on its stage); the plinth and the floor line follow, as its own plinth does.
 */
export default function StudioComicStage({floor,plinthAt,plinthW='min(60%,420px)',shadowAt,fit}:{floor:number;plinthAt?:number;plinthW?:string;shadowAt?:number;fit?:boolean}){
 if(!comicOn())return null;
 return <div className={fit?`${s.stage} ${s.fit}`:s.stage} aria-hidden="true" data-comic-stage style={{'--floor':`${floor}%`,'--py':`${plinthAt??shadowAt??floor}%`,'--pw':plinthW} as CSSProperties}>
  <i className={s.shelves}/><i className={s.tone}/><i className={s.beam}/><i className={s.lamp}/><i className={s.floor}/>
  {plinthAt!==undefined&&<i className={s.plinth}/>}{shadowAt!==undefined&&<i className={s.shadow}/>}
 </div>;
}
