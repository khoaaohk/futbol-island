import styles from './Title.module.css';

/**
 * The title screen's first picture (owner, Dec 29 2026, "make version 1 live"): the player on the beach, one foot on the ball. Static markup, no
 * client code: the five other scenes and the changing are in titleShow.ts, which TitleScene fetches after the page has loaded.
 * Real pictures of the game (public/title, three crops: tall phone, short phone, wide screen; AVIF with WebP behind it; a device loads one).
 */
const WIDE='(min-width:600px) and (min-aspect-ratio:1/1)',SHORT='(max-height:800px),(min-width:600px)',P='/title/beach-';
export default function TitleScenes(){
 return <div className={styles.scenes} data-title-scenes>
  <picture className={styles.pic} data-scene="beach" data-on="" data-first="">
   <source media={WIDE} type="image/avif" srcSet={P+'wide.avif'}/><source media={WIDE} srcSet={P+'wide.webp'}/>
   <source media={SHORT} type="image/avif" srcSet={P+'short.avif'}/><source media={SHORT} srcSet={P+'short.webp'}/>
   <source type="image/avif" srcSet={P+'tall.avif'}/>
   {/* A plain picture on purpose: art-directed crops of files that are already small. */}
   {/* eslint-disable-next-line @next/next/no-img-element */}
   <img src={P+'tall.webp'} alt="Your player stands on the beach and smiles at you, one foot on the ball. Across the water the island town and its lighthouse stand under a low sun." decoding="sync" fetchPriority="high" draggable={false}/>
  </picture>
 </div>;
}
