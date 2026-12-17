import {RuleExtraSection} from '@/lib/site/GuideParts';
import {addedFor} from '@/lib/site/protectedAdditions';

/** Dec 5 2026 (owner: protected pages that dropped > 5 positions get ADDITIONS ONLY): the page's added sections, rendered below its
 *  existing content sections and before its FAQ (lib/site/protectedAdditions.ts). Each is marked `data-added` so
 *  tests/seo-protected-pages.cjs can prove nothing else on the page changed. Renders nothing for any other page. */
export default function AddedSections({path}:{path:string}){
 const a=addedFor(path);if(!a||!a.sections.length)return null;
 return <>{a.sections.map(x=><RuleExtraSection key={x.id} x={x} added={x.id}/>)}</>;
}
/** Dec 17 2026 (SEO batch 1): the page's quick-answer block(s), rendered right under its opening (`top` in
 *  lib/site/protectedAdditions.ts), inside `data-added` like the sections below. Renders nothing for any other page. */
export function AddedTop({path}:{path:string}){
 const a=addedFor(path);if(!a||!a.top?.length)return null;
 return <>{a.top.map(x=><RuleExtraSection key={x.id} x={x} added={x.id}/>)}</>;
}
