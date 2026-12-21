import styles from '@/app/(site)/site.module.css';
/**
 * The "Open this diagram as a picture" link under a guide diagram (rich-results-images, Nov 27 2026: Google Images). The inline
 * SVG stays the diagram readers see; inline SVG is not indexed as an image, so the link now also shows the same drawing's
 * 1200 x 630 PNG (/learn/diagrams/<slug>.png, ~40-50 KB, the page's og:image and its /sitemap-images.xml entry) as a small
 * lazy thumbnail with plain alt text. Server-rendered, no client code; width/height set so nothing shifts while it loads.
 */
export const DIAGRAM_W=1200,DIAGRAM_H=630;
export function DiagramPicture({image,alt,label}:{image:string;alt:string;label:string}){
 return <a className={styles.picLink} href={image} data-diagram-picture="">
  <img className={styles.picThumb} src={image} width={DIAGRAM_W} height={DIAGRAM_H} alt={alt} loading="lazy" decoding="async"/>
  <span>{label}</span>
 </a>;
}
/** Plain alt text for a diagram picture, from its title ("the 2-3-1 formation", "Offside"). */
export const diagramAlt=(title:string,lang:'en'|'es'|'pt'='en')=>{
 const t=title.replace(/^(the|la|el|las|los|o|a|os|as)\s+/i,'');
 return lang==='es'?`Diagrama de fútbol: ${t}`:lang==='pt'?`Diagrama de futebol: ${t}`:`Soccer diagram: ${t}`;
};
