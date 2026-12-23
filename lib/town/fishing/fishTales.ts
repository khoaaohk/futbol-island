// trim-dec22: the fish tales and story chapters (~13 KB gzip of text) are read only on the catch card and in the Fishbook, so in the browser they
// travel with those (components/FishingHost.tsx, FishbookExtras.tsx import this file) and not in the JS before the first frame. The client build
// gives fishCatalog.ts / fishingHooks.ts the empty *.web.ts tables; this file fills them before that UI renders. In Node it changes nothing.
import {FISH} from './fishCatalog';
import {FISH_STORIES} from './fishStories';
import {LEGEND_CHAPTERS,SPECIES_CHAPTERS} from './fishChapters';
import {LEGEND_CHAPTERS as LEGEND_SLOTS,SPECIES_CHAPTERS as SPECIES_SLOTS} from './fishChapters.web';
Object.assign(SPECIES_SLOTS,SPECIES_CHAPTERS);Object.assign(LEGEND_SLOTS,LEGEND_CHAPTERS);
for(const f of FISH)if(!f.story)f.story=FISH_STORIES[f.id];
