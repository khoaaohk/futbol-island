'use client';
import {useEffect,useState} from 'react';
import {readBeacon,beaconText} from '@/lib/loadBeacon';
import {isProductionHost} from '@/lib/dev/debugHooks';
import styles from './Title.module.css';

/** Load-progress beacon readout (Nov 30 2026, diagnostic; lib/loadBeacon.ts): the previous load's last steps, so a phone killed while
 *  the island loads shows how far it got. Shown under the "We're fixing this" card (`force`), and with `?beacon=1`. A non-production host
 *  only writes it to the console (Dec 31 2026: on the owner's preview it pushed the title's buttons out of the picture). Read once at mount, before this page starts a new record. */
export default function LoadBeaconPanel({force=false}:{force?:boolean}){
 const [text,setText]=useState<string|null>(null);
 useEffect(()=>{try{
  const q=new URLSearchParams(window.location.search).get('beacon')==='1',dev=!isProductionHost(window.location.hostname),r=readBeacon();
  if(!(force||q||dev))return;if(!r&&!q)return;
  const t=beaconText(r);console.log(t);if(force||q)setText(t);
 }catch{}},[force]);
 if(!text)return null;
 return <pre className={styles.cardBody} data-load-beacon style={{font:'10px/1.3 ui-monospace,Menlo,monospace',whiteSpace:'pre-wrap',textAlign:'left',margin:'8px 0 0',opacity:.85,userSelect:'text'}}>{text}</pre>;
}
