import GridDiagram from './GridDiagram';
import {DiagramPicture,diagramAlt} from '@/lib/site/DiagramPicture';
import rt from '@/components/site/railTarget.module.css';
import {railId} from '@/lib/site/railId';
import {gridKey,type GridScene} from './grid';
import type {Drill} from './drills';
import styles from '@/app/(site)/site.module.css';
/**
 * Shared parts of the drill and practice-plan pages (SEO cluster 3, Nov 10 2026), next to lib/site/GuideParts.tsx: the setup
 * diagram with its caption and key, a numbered list, and a drill list. Server-rendered; classes from
 * app/(site)/site.module.css only (docs/seo/DESIGN.md), no client code and no animation.
 */
export function GridFigure({id,scene,small,image}:{id:string;scene:GridScene;small?:boolean;image?:string}){
 return <figure className={styles.figure}>
  <div className={styles.art}><GridDiagram id={id} scene={scene} small={small}/></div>
  <figcaption className={styles.caption}>{scene.caption} {gridKey(scene)}{image&&<DiagramPicture image={image} alt={diagramAlt(scene.title)} label="Open this diagram as a picture"/>}</figcaption>
 </figure>;
}
export const Steps=({items}:{items:readonly string[]})=><ol>{items.map(t=><li key={t}>{t}</li>)}</ol>;
export function DrillList({items,ids}:{items:readonly {drill:Drill;line:string}[];ids?:string}){
 return <ul className={styles.list}>{items.map(({drill:d,line})=><li key={d.slug} id={ids?railId(ids,d.path):undefined} className={ids?rt.target:undefined}><a href={d.path}><span className={styles.itemTitle}>{d.name}</span><span className={styles.itemMeta}>{line} {d.agesText.replace(/ \(.*$/,'')}.</span></a></li>)}</ul>;
}
