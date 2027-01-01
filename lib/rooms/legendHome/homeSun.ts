import {islandSunOffset} from '@/lib/graphics/comicLook';
import {COMIC_SKY} from '@/lib/graphics/comicSky';
import {STILT_AT} from '@/lib/town/stilt/door';
import type {Hour} from './homeArt';
/**
 * Nando's home: where the sun and the moon stand, for everything in the room: the disc and the clouds' lit sides (homeView.ts), the light on the water (homeSea.ts), the patches on the floor (homeHouse.ts), the light and the
 * shadows of people (homeScene.ts), the cloths (homeWind.ts). The ONE source is the island's own: its light's bearing (comicLook.ts islandSunOffset, which the sky, the sea and the shadows outside read) and the height the
 * island's sky gives the disc at this hour (comicSky.ts COMIC_SKY), turned into the room by the house's own yaw (lib/town/stilt/door.ts). Nothing here is set by hand.
 */
/** A direction on the map (x east, z south) in the room's frame: room x = towards the open sea in the north, room z = towards the east. */
export const toRoom=(wx:number,wz:number):{x:number;z:number}=>{const c=Math.cos(STILT_AT.yaw),s=Math.sin(STILT_AT.yaw);return {x:-(wx*s+wz*c),z:wx*c-wz*s};};
/** Unit vector towards the sun (the moon at night), level. */
export const SUN_LOCAL=(()=>{const [x,,z]=islandSunOffset(),d=toRoom(x,z),l=Math.hypot(d.x,d.z);return {x:d.x/l,z:d.z/l};})();
/** How high it stands, degrees. */
export const sunHeight=(hour:Hour):number=>COMIC_SKY[hour].elev;
/** Unit vector towards it. */
export const sunVector=(hour:Hour):[number,number,number]=>{const e=sunHeight(hour)*Math.PI/180;return [SUN_LOCAL.x*Math.cos(e),Math.sin(e),SUN_LOCAL.z*Math.cos(e)];};
