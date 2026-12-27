/** The live island's land, for the little pages here: it has to be there before anything asks it (tests/stadium-land.cjs does the same in Node). */
import * as land from '../../lib/town/stadium2Land';
(globalThis as unknown as {__fiStadium2Land:unknown}).__fiStadium2Land=land;
