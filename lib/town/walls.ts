// Node (tests, the bake) and the server build: the walls' light at once. The client build takes walls.web.ts instead (next.config.mjs).
import * as art from './wallArt';
import {lagOn} from '../lagSwitches';
export const WALLS:art.Walls={m:lagOn('walls')?art:null};
art.own.w=WALLS;
