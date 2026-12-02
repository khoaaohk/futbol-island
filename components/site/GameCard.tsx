import styles from '@/app/(site)/site.module.css';
import {deepLinkRel} from '@/lib/site/playLinks';
import type {TermGameCard} from '@/lib/site/termGames';
/** The game card under a term page's answer (Dec 1 2026, lib/site/termGames.ts): the game's own picture (lazy, width and height
 *  set, so nothing moves), its name (a link to its /games page), one line and the Play button (the mint onward face; the page's
 *  one gold button stays at its end). Server component, no client code. `data-game-card` names the game for click counts: a tap
 *  on the island fallback (/play) is already counted by the section funnel (sf:p_learn_terms, lib/analytics/siteFunnelIds.ts). */
export default function GameCard({card,lang='en'}:{card:TermGameCard|undefined;lang?:'en'|'es'}){
 if(!card)return null;
 return <aside className={styles.gameCard} data-game-card={card.id} aria-label={lang==='es'?`Juego: ${card.name}`:`Game: ${card.name}`}>
  <img className={styles.gameCardPic} src={card.img.src} width={card.img.w} height={card.img.h} alt={card.img.alt} loading="lazy" decoding="async"/>
  <div className={styles.gameCardText}>
   <p className={styles.gameCardName}>{card.page?<a href={card.page}>{card.name}</a>:card.name}</p>
   <p className={styles.gameCardLine}>{card.line}</p>
   <a className={styles.onwardPlay} href={card.href} rel={deepLinkRel(card.href)} data-game-card-play={card.id}>{card.button}</a>
  </div>
 </aside>;
}
