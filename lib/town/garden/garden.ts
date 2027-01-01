import {Pen} from './kit';
import {BEDS} from './plan';
import {drawBed} from './beds';
import {drawYard} from './yard';
/** The whole garden, a plot a step (a phone draws between them). */
export function* growGarden():Generator<undefined,Pen>{const g=new Pen();for(let i=0;i<BEDS.length;i++){drawBed(g,BEDS[i],i);yield;}drawYard(g);return g;}
