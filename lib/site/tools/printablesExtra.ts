import {LINEUP_SHEET_PAGES,LINEUP_SHEETS_HUB,type LsFile} from './lineupSheets';
import {POSITION_SHEET_PAGES} from './positionSheets';
/**
 * The printable sheets added by SEO sets 2 and 4 (Dec 1 2026, branch seo-tools): lineup sheets (/tools/soccer-lineup-sheets/*) and
 * field diagrams with positions (/tools/soccer-field-diagrams/*-with-positions). They are NOT in PRINTABLES (the protected field
 * diagrams hub lists PRINTABLES), but their .svg/.png files are served by the same file route, so printables.ts adds these to
 * PRINT_FILES and asks extraFilePage for a file's canonical page.
 */
type ExtraPage={path:string;files:readonly LsFile[]};
const EXTRA_PAGES:readonly ExtraPage[]=[...LINEUP_SHEET_PAGES,...POSITION_SHEET_PAGES];
export const EXTRA_PRINT_FILES:readonly LsFile[]=EXTRA_PAGES.flatMap(p=>p.files);
export const extraFilePage=(name:string)=>EXTRA_PAGES.find(p=>p.files.some(f=>f.name===name));
/** Their rows in TOOL_PAGES (registry.ts): the sitemap (lib/site/paths.ts), feed, search, llms-full.txt and the image sitemap read that list. */
const img=(files:readonly LsFile[])=>`/tools/soccer-field-diagrams/files/${files[0].name}.png`;
const row=(p:{path:string;h1:string;title:string;description:string;blurb:string},files:readonly LsFile[])=>({path:p.path,name:p.h1,title:p.title,description:p.description,blurb:p.blurb,kind:'printable' as const,image:img(files)});
export const EXTRA_TOOL_PAGES=[...LINEUP_SHEET_PAGES.map(p=>row(p,p.files)),row(LINEUP_SHEETS_HUB,LINEUP_SHEET_PAGES[1].files),...POSITION_SHEET_PAGES.map(p=>row(p,p.files))];
