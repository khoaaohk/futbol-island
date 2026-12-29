// Node (tests, the bake) and the server build: the town's late dressing at once. The client build takes townDress.web.ts instead (next.config.mjs).
import {buildRoofLife} from './roofLife';
export type TownDress={/** the builders, once they are there */m:{buildRoofLife:typeof buildRoofLife}|null;wait:Promise<void>|null;enter():void};
export const TOWN_DRESS:TownDress={m:{buildRoofLife},wait:null,enter(){}};
