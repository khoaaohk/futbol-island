'use client';
/**
 * The Shellbook's second part, "Dug up" (Jan 1 2027, ?hands=1): what the shovel found (lib/town/digging/digFinds.ts), how many, one
 * true fact and one football tip each. The Shellbook's own cards; reads the save once, when the book opens.
 */
import {useState} from 'react';
import BeachFindArt from './BeachFindArt';
import styles from './Fishbook.module.css';
import {DIG_FINDS,DIG_RARITY_LABEL} from '@/lib/town/digging/digFinds';
import {DIG_RULE,DIG_RULE_GRASS,readDig} from '@/lib/town/digging/digRules';

export default function DigBook(){
 const [save]=useState(()=>readDig(Date.now())),got=DIG_FINDS.filter(f=>save.book[f.id]).length;
 return <>
  <section className={styles.spot} data-shellbook-section="dig">
   <h3 className={styles.spotTitle}>Dug up <small>{got} / {DIG_FINDS.length}</small></h3>
   <p className={styles.intro}>Take your shovel to a beach or to open grass outside the town, and look for a small crack that sparkles. There are new ones every day.</p>
   <ul className={styles.grid}>{DIG_FINDS.map(f=>{const e=save.book[f.id];return <li key={f.id} data-caught={!!e} data-shellbook-find={f.id}>
    <BeachFindArt find={f} hidden={!e} size={72}/>
    {e?<><h3>{f.name}</h3><p className={styles.eyebrow}>{DIG_RARITY_LABEL[f.rarity]}</p>
     <p>Found {e.found} · {f.purse?`${f.value} coins each, straight into your purse`:`${f.value} coin${f.value===1?'':'s'} at Rosa’s stand`}</p>
     <div className={styles.fact}><span className={styles.tag}>True fact</span><p>{f.fact}</p><span className={styles.tag}>Football tip</span><p>{f.football}</p></div></>
    :<><h3>Not found yet</h3><p className={styles.eyebrow}>{DIG_RARITY_LABEL[f.rarity]}</p><p className={styles.found}>Dig where the ground sparkles</p></>}
   </li>;})}</ul>
  </section>
  <section className={styles.keeper}><h3>The digging rule</h3><p>{DIG_RULE} {DIG_RULE_GRASS}</p></section>
 </>;
}
