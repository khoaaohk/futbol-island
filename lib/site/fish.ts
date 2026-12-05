import {FISH,FISH_SPOTS,RARITY_LABEL,type FishSpecies} from '@/lib/town/fishing/fishCatalog';
import {WHEN_LABEL} from '@/lib/town/fishing/nightFish';
/**
 * The Fishbook as plain reading pages (/fish, /fish/<id>): read-only views of lib/town/fishing/fishCatalog.ts (which already
 * merges fishSpecials, deepSeaFish and nightFish). Where an animal lives is island fiction ("Island story"); the club fact is
 * real ("Real football fact") with a plain-text source credit and no outside link, the same rule as the in-game Fishbook.
 */
export const SITE_FISH:FishSpecies[]=FISH;
const LANG:Record<string,string>={en:'',it:' (Italian)',es:' (Spanish)',pt:' (Portuguese)',fr:' (French)',nl:' (Dutch)',de:' (German)',ja:' (Japanese)',th:' (Thai)'};
/** Same credit wording as components/Fishbook.tsx: the data's `credit`, else the source's site name. */
export function fishCredit(f:FishSpecies):string{
 if(f.club.credit)return f.club.credit;
 try{const h=new URL(f.club.source).hostname.replace(/^www\./,''),w=h.match(/^([a-z]+)\.wikipedia\.org$/);return w?`Wikipedia${LANG[w[1]]??''}`:h;}catch{return 'source on file';}
}
export const rarityWord=(f:FishSpecies)=>RARITY_LABEL[f.rarity];
export const fishPlaces=(f:FishSpecies)=>FISH_SPOTS.filter(s=>f.spots.includes(s.id)).map(s=>({name:s.name,story:s.story}));
export const fishWhen=(f:FishSpecies)=>f.when?WHEN_LABEL[f.when]:null;
export const fishById=(id:string)=>SITE_FISH.find(f=>f.id===id);
export const fishPath=(id:string)=>`/fish/${id}`;
/** Nov 21 2026 (thin-page cleanup, owner approved: "clean up weak or look-alike pages"): every fish page has the same shape
 *  (a ~70-100 word real-animal note plus "How to catch it" sentences built from the game data), about 150-240 words of its own.
 *  The common and uncommon species (mostly everyday food fish: cod, sardine, mackerel ...) stay real pages reached by links
 *  but are robots noindex, follow and out of sitemap.xml and sitemap-images.xml (lib/site/paths.ts NOINDEX_FISH_PATHS), like
 *  the single card pages. The rare and legendary animals kids look up (sharks, octopuses, the whale shark, the oarfish ...),
 *  /fish and the Fishbook hubs stay indexed. */
/** Dec 1 2026 (SEO, on-site SEO owned by us): the exceptions to the rarity rule, a common or uncommon species Google keeps showing in
 *  search. Its page has the same real content as the indexed ones (a checked ~80-100 word note with sources, the catch tips), so it
 *  goes back in the index and the sitemap. common-dab: 548 impressions at position 10.1, Nov 9-29 ("common dab" 521). The only noindex
 *  fish with 100+ impressions (all fish pages together: 694). Add an id here only with the same evidence. */
export const INDEXED_FISH_EXCEPTIONS:ReadonlySet<string>=new Set(['common-dab']);
/** Dec 4 2026 (owner-delegated decision C, "make your best judgment"): the 28 rare / legendary species Google had not indexed
 *  (Search Console "Discovered / Crawled, not indexed", Dec 4 export) are game collectibles nobody searches a football site for.
 *  Same mechanism as the common fish: the pages stay for players, robots noindex, follow, out of sitemap.xml and
 *  sitemap-images.xml. The rare / legendary pages Google did index stay indexed; /fish and the Fishbook hubs are unchanged. */
export const NOINDEX_FISH_DEC4:ReadonlySet<string>=new Set(['albacore','bigeye-tuna','black-scabbardfish','blacktip','blue-shark','bull-shark','coconut-crab','coelacanth','dusky-shark','greenland-shark','hammerhead','mako','moray','oarfish','ocean-sunfish','oceanic-whitetip','patagonian-toothfish','reef-shark','reef-squid','sand-tiger','seahorse','shark','sixgill-shark','spider-crab','swordfish','thresher','tiger-shark','zebra-shark']);
export const fishIndexed=(f:Pick<FishSpecies,'rarity'|'id'>)=>!NOINDEX_FISH_DEC4.has(f.id)&&(f.rarity==='rare'||f.rarity==='legendary'||INDEXED_FISH_EXCEPTIONS.has(f.id));
export const INDEXED_FISH:FishSpecies[]=SITE_FISH.filter(fishIndexed);
/** The drawing as a picture (Nov 10 2026): /fish/<id>/art.png, built at build time (app/(site)/fish/[id]/art.png/route.tsx). */
export const fishArtPath=(id:string)=>`/fish/${id}/art.png`;
export const FISH_ART_SIZE={width:920,height:560} as const;
