/** For tests/animals.cjs: the herds, the folds and the ground in ONE bundle, so that the raised town (?shore=1) handed over on the global is the same for all three. */
import {shore} from '../../lib/town/shoreAll/gate';
import {setLate} from '../../lib/town/elevation';
{const U=shore();if(U)setLate(U.REGION);}
export {islandHerds} from '../../lib/town/animals/places';
export {cut,cutsNow} from '../../lib/town/animals/index';
export {createAnimals,MODES} from '../../lib/town/animals/life';
export {fieldSurfaceHeight} from '../../lib/town/venues';
