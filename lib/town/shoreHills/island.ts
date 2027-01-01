// The same inputs, taken straight from the island's modules: for Node checks and drafts only (the game hands them in, deps.ts).
import {TRACK} from '../trainTrack';
import {ISLAND_SHORE,INTERIOR_GRASS} from '../shoreline';
import {insidePolygon,ringDistance} from '../elevation';
import {setShoreDeps} from './deps';
setShoreDeps({TRACK,ISLAND_SHORE,INTERIOR_GRASS,insidePolygon,ringDistance});
