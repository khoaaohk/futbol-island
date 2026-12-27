import {createContext} from 'react';
import type {MapLabel,MapLayout} from '@/lib/town/mapLayout';
/** What changes on the full island map while its ground stands still (the ground is memoized, IslandOverview.tsx): whether it is open, the names as the window shows them, and the layout (how large
 *  the signs are: `size` = against one 9.5 m round, so people's dots are as large as they; `hit` = half a thumb's width, metres). */
export const MapLive=createContext<{open:boolean;names:readonly MapLabel[];L:MapLayout|null;size:number;hit:number}>({open:false,names:[],L:null,size:1,hit:22});
