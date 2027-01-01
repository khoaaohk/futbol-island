/** For tests/garden-animals.cjs: the garden's animals and the ground in one bundle; the raised town when it is handed over on the global. */
import {shore} from '../../lib/town/shoreAll/gate';
import {lateLift,setLate} from '../../lib/town/elevation';
{const U=shore();if(U)setLate(U.REGION);}
export {lateLift};
export * from '../../lib/town/animals/garden/life';
export {footing,lawn} from '../../lib/town/animals/garden/ground';
export {BEDS,TREES,BORDERS} from '../../lib/town/garden/plan';
export {GARDEN_SOLIDS} from '../../lib/town/garden/gate';
