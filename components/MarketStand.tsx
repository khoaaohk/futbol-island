'use client';
/**
 * THE farmers-market sell stand: Fish · Produce · Cards in one dialog (docs/fishing.md, docs/sell-shop.md).
 * Fish + Produce: shared registry lib/town/market/goods.ts and the shared rules/soft cap in lib/town/market/market.ts
 * (island jobs agent). Cards: components/MarketCardsSection.tsx (sell-shop agent), rendered as the third section.
 * Coins go into the shared wallet through the island bridge (lib/town/jobs/islandWallet.ts).
 * Heat: no timers or loops; the coin burst is a one-shot CSS animation (hidden for reduced motion).
 */
import {useEffect,useRef,useState,useSyncExternalStore,type CSSProperties} from 'react';
import {DoneButton} from './DoneButton';
import FishArt from './FishArt';
import ProduceArt from './ProduceArt';
import BeachFindArt from './BeachFindArt';
import {digFindById} from '@/lib/town/digging/digFinds';
import MarketCardsSection from './MarketCardsSection';
import shell from './ModalShell.module.css';
import styles from './MarketStand.module.css';
import {useArcadeWallet} from '@/lib/arcade/arcadeWallet';
import {islandJobWallet,islandMarket} from '@/lib/town/jobs/islandWallet';
import {goodById,type GoodKind} from '@/lib/town/market/goods';
import {BASKET_LIMIT,MARKET_FULL_PRICE_COINS,basketCount,type SaleResult} from '@/lib/town/market/market';
import {MARKET_STORAGE_KEY,allowanceUsed,basketLines,sellOneGood} from '@/lib/town/market/marketStand';
import {MARKET,MARKET_BUYERS,buyerTakes,type MarketBuyer} from '@/lib/economy';
import {fishSold} from '@/lib/analytics/fishingEvents';
// Nov 14 2026 (come back tomorrow, docs/fishing.md): today's fish of the day fetches double at every fish buyer.
import {fishOfTheDay} from '@/lib/town/fishing/fishDaily';
const MARKET_LADDER_FULL_EACH=MARKET.ladder.fullEach;
import {FISH_SPOTS,MARKET_STAND,fishById} from '@/lib/town/fishing/fishCatalog';
import {beachFindById,OPEN_SHELLBOOK} from '@/lib/town/beachcombing';

type Tab='fish'|'produce'|'beach'|'cards';
const TABS:{id:Tab;label:string}[]=[{id:'fish',label:'Fish'},{id:'produce',label:'Produce'},{id:'beach',label:'Beach'},{id:'cards',label:'Cards'}];// Beach: beachcombing finds (Oct 14 2026)
const useMarket=()=>useSyncExternalStore(islandMarket.subscribe,islandMarket.read,islandMarket.read);
const sellPorts={read:()=>JSON.parse(localStorage.getItem(MARKET_STORAGE_KEY)??'null'),write:(v:unknown)=>localStorage.setItem(MARKET_STORAGE_KEY,JSON.stringify(v)),credit:(id:string,amount:number,reason:string)=>islandJobWallet.credit(id,amount,reason),refresh:()=>islandMarket.refresh()};

/** `farm`: Mele's Coral Cay farm stand (Sep 30 2026: produce; Nov 6 2026: fish too) and the two boat captains (`marina`, `kofi`:
 *  fish only) buy at the same prices and under the same daily allowance, ladder and Training meter as Rosa's stand: ONE shared
 *  market state (lib/economy.ts MARKET_BUYERS), so selling there never pays more than selling here. */
export type StandPlace=MarketBuyer;
const STAND_NOTE:Record<Exclude<StandPlace,'rosa'>,string>={
 farm:'I buy fish, fruit and veg at the same fixed prices as Rosa\u2019s market. Beach finds and card swaps are at Rosa\u2019s stand on the main island.',
 marina:'No need to sail back to shore: I buy your fish right here, at the same fixed prices as Rosa\u2019s market. Produce and beach finds go to Rosa.',
 kofi:'Sell me your catch right here on the boat, at the same fixed prices as Rosa\u2019s market. Produce and beach finds go to Rosa or Mele.',
};
const STAND_TITLE:Record<StandPlace,string>={rosa:`${MARKET_STAND.seller}'s Market Stand`,farm:'Coral Cay Farm Stand',marina:'Captain Marina buys fish',kofi:'Skipper Kofi buys fish'};
export default function MarketStand({open,onOpenChange,initialTab,place='rosa'}:{open:boolean;onOpenChange:(open:boolean)=>void;initialTab?:Tab;place?:StandPlace}){
 const rosa=place==='rosa',tabs=TABS.filter(t=>buyerTakes(place,t.id)),first=tabs[0].id;
 const dialog=useRef<HTMLDialogElement>(null),close=useRef<HTMLButtonElement>(null),restore=useRef<HTMLElement|null>(null);
 const [tab,setTab]=useState<Tab>('fish'),wallet=useArcadeWallet(),market=useMarket();
 const [note,setNote]=useState<{id:number;coins:number;text:string;lesson?:string}|null>(null),[busy,setBusy]=useState(false);
 useEffect(()=>{const el=dialog.current;if(!el)return;if(open&&!el.open){restore.current=document.activeElement instanceof HTMLElement?document.activeElement:null;islandMarket.refresh();
  const s=islandMarket.read();const want=initialTab&&tabs.some(t=>t.id===initialTab)?initialTab:undefined;
  setTab(want??(tabs.length===1?first:basketLines(s,'fish').length||!basketLines(s,'produce').length?'fish':'produce'));setNote(null);el.showModal();close.current?.focus();}
  else if(!open&&el.open){el.close();restore.current?.focus({preventScroll:true});}},[open,initialTab,place]);// eslint-disable-line react-hooks/exhaustive-deps
 const done=(r:SaleResult)=>{setBusy(false);if(!r.ok){setNote({id:Date.now(),coins:0,text:r.reason});return;}const first=goodById(r.lines[0]?.id??'');
  const fishCount=r.lines.reduce((a,l)=>a+(goodById(l.id)?.kind==='fish'?l.count:0),0);if(fishCount)fishSold(fishCount);// analytics: the number only
  setNote({id:Date.now(),coins:r.credited||r.coins,text:`${r.lines.map(l=>`${l.count} ${l.name}`).join(', ')} sold. ${r.message}`,lesson:first?.lesson});};
 const sellAll=(kind:GoodKind)=>{if(busy)return;setBusy(true);void islandMarket.sell(kind).then(done,()=>setBusy(false));};
 const sellOne=(id:string)=>{if(busy)return;setBusy(true);void sellOneGood(id,sellPorts).then(done,()=>setBusy(false));};
 const used=allowanceUsed(market),count=basketCount(market),capLeft=Math.max(0,MARKET_FULL_PRICE_COINS-market.soldToday);
 return <dialog ref={dialog} className={styles.dialog} aria-labelledby="market-stand-title" data-market-stand data-market-place={place} onCancel={e=>{e.preventDefault();onOpenChange(false);}} onClick={e=>{if(e.target===e.currentTarget)onOpenChange(false);}} onKeyDown={e=>e.stopPropagation()} onKeyUp={e=>e.stopPropagation()}>
  <section className={`${styles.panel} ${shell.shell}`}>
   <header className={shell.header}><div><h2 id="market-stand-title">{STAND_TITLE[place]}</h2></div><DoneButton ref={close} onDone={()=>onOpenChange(false)}/></header>
   <div className={shell.body}>
    <div className={styles.top}>
     {!rosa?<p className={styles.rosa} data-farm-stand-note={place==='farm'?'':undefined} data-buyer-note={place}><b>{MARKET_BUYERS[place].who}:</b> “{STAND_NOTE[place]}”</p>
     :<p className={styles.rosa}><b>{MARKET_STAND.seller}:</b> “I buy fresh fish, garden produce, empty shells from the beach and — if you ever want to swap — cards. Fixed prices, no haggling!”</p>}
     <div className={styles.wallet} data-market-balance><span className={styles.coin} aria-hidden="true"/><b>{wallet.balance}</b><small>coins</small></div>
    </div>
    <div className={styles.allowance} aria-label={`Full-price sales today: ${Math.min(market.soldToday,MARKET_FULL_PRICE_COINS)} of ${MARKET_FULL_PRICE_COINS} coins`}>
     <div className={styles.meter}><div style={{transform:`scaleX(${used})`}}/></div>
     {/* Nov 14 2026 (fishing reach): what is left at full price today, plainly, as a number (was one long sentence). */}
     <p className={styles.capLeft} data-market-cap-left={capLeft}><span>{capLeft>0?<><b>{capLeft} coins</b> left at full price today</>:<b>Half price until tomorrow</b>}</span><span>Basket {count}/{BASKET_LIMIT}</span></p>
     <p>{capLeft>0?`Rosa pays full price for the first ${MARKET_FULL_PRICE_COINS} coins each day, then half price.`:'Great trading today! Full prices come back tomorrow.'} After {MARKET_LADDER_FULL_EACH} of one kind today, more of the same fetch a bit less (rare catches and finds skip that rule).</p>
     {buyerTakes(place,'fish')&&(()=>{const f=fishOfTheDay(market.day||Date.now());return <p className={styles.fotd} data-market-fotd={f.id}><FishArt fish={f} size={40}/><span><b>Fish of the day: {f.name}</b>It fetches double today, while the full-price coins last.</span></p>;})()}
    </div>
    <div className={styles.tabs} role="tablist" aria-label="What to sell">{tabs.map(t=>{const n=t.id==='cards'?null:basketLines(market,t.id).reduce((a,l)=>a+l.count,0);return <button key={t.id} type="button" role="tab" id={`market-tab-${t.id}`} aria-selected={tab===t.id} aria-controls={`market-panel-${t.id}`} onClick={()=>{setTab(t.id);setNote(null);}}>{t.label}{n?<span>{n}</span>:null}</button>;})}</div>
    {note&&<p key={note.id} className={styles.note} role="status" data-market-note>
     {note.coins>0&&<span className={styles.burst} aria-hidden="true">{[0,1,2,3,4].map(i=><i key={i} style={{'--i':i} as CSSProperties}/>)}</span>}
     {note.coins>0&&<b>+{note.coins} coin{note.coins===1?'':'s'}</b>} {note.text}{note.lesson&&<small><em>Football lesson</em>{note.lesson}</small>}
    </p>}
    <div role="tabpanel" id={`market-panel-${tab}`} aria-labelledby={`market-tab-${tab}`}>
     {tab==='cards'?null:<Goods kind={tab} lines={basketLines(market,tab)} busy={busy} onOne={sellOne} onAll={()=>sellAll(tab)} seller={MARKET_BUYERS[place].who}/>}
     {rosa&&<MarketCardsSection active={tab==='cards'} onSold={(coins,name)=>setNote({id:Date.now(),coins,text:`${name} traded in.`})}/>}
    </div>
   </div>
  </section>
 </dialog>;
}

function Goods({kind,lines,busy,onOne,onAll,seller}:{kind:'fish'|'produce'|'beach';lines:ReturnType<typeof basketLines>;busy:boolean;onOne:(id:string)=>void;onAll:()=>void;seller:string}){
 if(!lines.length&&kind==='beach')return <div className={styles.empty} data-market-beach-empty><b>No beach finds in your basket yet.</b><p>Look for little sparkles on the sand of Summit Isle, Coral Cay, North Beach and South Beach. I only buy empty shells: living animals go back in the sea.</p><button type="button" className={styles.one} onClick={()=>window.dispatchEvent(new Event(OPEN_SHELLBOOK))} data-market-shellbook>Shellbook</button></div>;
 if(!lines.length)return <div className={styles.empty}>{kind==='fish'?<><b>No fish in your basket yet.</b><p>Look for the little fishing posts with a red float (F on the map): {FISH_SPOTS.filter(s=>!s.area).map(s=>s.name).join(', ')}, plus {FISH_SPOTS.filter(s=>s.area).length} more along the Coral Cay causeway and round Coral Cay.</p></>:<><b>No produce in your basket yet.</b><p>Pick ripe fruit and vegetables at the Community Garden, just north of the market, or work a Harvest day on Coral Cay Farm.</p></>}</div>;
 const total=islandMarket.quote(kind).coins;
 return <section className={styles.goods} aria-label={kind==='fish'?'Sell fish':kind==='beach'?'Sell beach finds':'Sell produce'}>
  <ul>{lines.map(({good,count,each,eachText,full,plenty,fotd})=>{const fish=kind==='fish'?fishById(good.id):undefined;return <li key={good.id} data-good={good.id} data-plenty={plenty||undefined}>
   <span className={styles.art}>{fish?<FishArt fish={fish} size={64}/>:kind==='beach'&&(beachFindById(good.id)??digFindById(good.id))?<BeachFindArt find={(beachFindById(good.id)??digFindById(good.id))!} size={44}/>:<ProduceArt good={good} size={40}/>}</span>
   <span className={styles.name}><b>{count>1?good.plural:good.name} × {count}</b>{fish&&<small>{fish.club.name}</small>}{plenty&&<small className={styles.plenty} data-plenty-note>{`${seller} already has plenty of ${good.plural.toLowerCase()} today: ${eachText}. Fresh tomorrow!`}</small>}</span>
   <span className={styles.price} data-market-price={good.id}><b>{eachText}</b>{fotd&&<small className={styles.fotdTag} data-fotd-price>Fish of the day: double</small>}{each<full&&<small>full price {full}</small>}</span>
   <button type="button" className={styles.one} disabled={busy} onClick={()=>onOne(good.id)} aria-label={`Sell one ${good.name} (${eachText})`}>Sell 1</button>
  </li>;})}</ul>
  <button type="button" className={styles.all} disabled={busy} onClick={onAll} data-market-sell-all={kind}>Sell all {kind==='beach'?'beach finds':kind} · {total} coin{total===1?'':'s'}</button>
  {kind==='beach'&&<button type="button" className={styles.one} onClick={()=>window.dispatchEvent(new Event(OPEN_SHELLBOOK))} data-market-shellbook>Shellbook</button>}
 </section>;
}
