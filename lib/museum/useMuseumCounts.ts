'use client';
import {useCoinProgress,readCoinProgress} from '../town/coinProgress';
import {useBackpack,readBackpackGroups} from '../town/backpackStore';
import type {BackpackItem} from '../town/backpack';
import {graduatedFormats} from '../endgame/graduationModel';
import {useGraduations,readGraduations} from '../endgame/graduationStore';
import type {MuseumCounts} from '../endgame/museum';

/** The player's own collection, for the "Your Collection" wing: found ball-hunt spot ids, and the backpack's card and book
 *  items with each group's own one-line lesson (lib/town/backpack.ts). Nothing here is new content. */
export type MuseumCollection={balls:readonly string[];cards:readonly BackpackItem[];books:readonly BackpackItem[];cardLesson:string;bookLesson:string};
/** What opens the museum's cases (unchanged from the Sep 30 dialog): hidden balls found, player cards and pop-up books in the
 *  backpack, and path graduations. `ready` = the backpack has read its stores (cases are built only then). */
export function useMuseumCounts():MuseumCounts&{ready:boolean;collection:MuseumCollection}{
 const coins=useCoinProgress(),{groups,ready}=useBackpack(),record=useGraduations();
 const group=(kind:string)=>groups.find(g=>g.kind===kind);
 const cards=group('card'),books=group('book');
 return {balls:coins.collected.length,cards:cards?.items.length??0,books:books?.items.length??0,graduations:graduatedFormats(record).length,ready,
  collection:{balls:coins.collected,cards:cards?.items??[],books:books?.items??[],cardLesson:cards?.lesson??'',bookLesson:books?.lesson??''}};
}
/** Rooms R4: the same counts read once outside React (lib/rooms/museumRoomModule.ts prepares the hall before its UI mounts). */
export function readMuseumCounts():MuseumCounts{
 const groups=readBackpackGroups(),n=(kind:string)=>groups.find(g=>g.kind===kind)?.items.length??0;
 return {balls:readCoinProgress().collected.length,cards:n('card'),books:n('book'),graduations:graduatedFormats(readGraduations()).length};
}
