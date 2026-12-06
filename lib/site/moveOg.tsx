import fs from 'node:fs';
import path from 'node:path';
import {ogCard} from './ogImage';
import {MOVE_PAGES,catalogMove,movePageBySlug} from './skillMovePages';
import {movePublic} from './skillMovesPublic';
import {MOVE_PAGES_ES} from '../i18n/es/skillMoves';
/**
 * A public skill move's share picture (Dec 5 2026, the five-move launch): the site's own og card (lib/site/ogImage.tsx: cream
 * paper, brush title, gold band) with a frame rendered by the move viewer on the picture panel (public/moves/<slug>/share.jpg,
 * 880 x 550, made from the viewer's poster capture). 1200 x 630, drawn at build time, English at <move>/og.png, Spanish at
 * <move>/og-es.png. Only public moves get one; a hidden move keeps its poster as the share picture.
 */
export const ogMoveSlugs=()=>MOVE_PAGES.filter(p=>movePublic(p.slug)&&fs.existsSync(artFile(p.slug))).map(p=>({slug:p.slug}));
const artFile=(slug:string)=>path.join(process.cwd(),'public/moves',slug,'share.jpg');
export const moveOgPath=(slug:string,es:boolean)=>`/learn/soccer-skill-moves/${slug}/${es?'og-es':'og'}.png`;
export function moveOg(slug:string,es:boolean){
 const p=movePageBySlug(slug),c=catalogMove(slug);if(!p||!c||!movePublic(slug))return new Response('Not found',{status:404});
 const src=`data:image/jpeg;base64,${fs.readFileSync(artFile(slug)).toString('base64')}`;
 const e=es?MOVE_PAGES_ES[slug]:undefined;
 // eslint-disable-next-line @next/next/no-img-element
 const art=<img src={src} width={440} height={275} alt="" style={{borderRadius:24}}/>;
 return ogCard({eyebrow:es?'Movimientos de fútbol · Futbol Island':'Soccer skill moves · Futbol Island',title:e?e.name:p.name,lines:[es?'Paso a paso, con un jugador 3D que puedes frenar.':'Step by step, with a 3D player you can slow down.'],art});
}
/** The hub's share picture: the same card, "Soccer skill moves", with the first listed move's frame. */
export const hubOgPath=(es:boolean)=>`/learn/soccer-skill-moves/${es?'og-es':'og'}.png`;
export function hubOg(es:boolean){
 const slug=ogMoveSlugs()[0]?.slug;if(!slug)return new Response('Not found',{status:404});
 const src=`data:image/jpeg;base64,${fs.readFileSync(artFile(slug)).toString('base64')}`;
 // eslint-disable-next-line @next/next/no-img-element
 const art=<img src={src} width={440} height={275} alt="" style={{borderRadius:24}}/>;
 return ogCard({eyebrow:es?'Futbol Island · Educación':'Futbol Island · Education',title:es?'Movimientos de fútbol':'Soccer skill moves',lines:[es?'Fintas y recortes paso a paso, en 3D.':'Feints and cuts, step by step in 3D.'],art});
}
