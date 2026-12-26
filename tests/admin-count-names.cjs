#!/usr/bin/env node
// The five longest lists of counters stand twice since Dec 26 2026: the ids in lib/analytics/countIds.ts (in every page's first download), what they are
// called in lib/analytics/countNames.ts (the admin only). Both must hold the same, in the same order; and the words must stay out of the first download.
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
process.chdir(path.resolve(__dirname,'..'));
const {createLoader}=require('./summit-harness.cjs'),L=createLoader(),I=L('lib/analytics/countIds.ts'),N=L('lib/analytics/countNames.ts');
const PAIRS={SUMMIT_IDS:['SUMMIT_COUNT_EVENTS','su:'],STABILITY_IDS:['STABILITY_EVENTS',''],FISHING_IDS:['FISHING_COUNT_EVENTS','fi:'],WATER_IDS:['WATER_COUNT_EVENTS','wa:'],PARTY_IDS:['PARTY_COUNT_EVENTS','mp:']};
for(const [ids,[names,pre]] of Object.entries(PAIRS)){
 assert.deepEqual([...I[ids]],N[names].map(r=>r[0]),`countIds.ts ${ids} and countNames.ts ${names}: a counter is in one and not in the other`);
 assert.equal(new Set(I[ids]).size,I[ids].length,ids+': twice');
 for(const [id,name] of N[names])assert(typeof name==='string'&&name.length>2,'no name: '+id);
 if(pre)for(const id of I[ids])assert(I.isCountId(pre+id),'not allowed: '+pre+id);
}
for(const [id] of N.STABILITY_COUNT_ROWS)assert(I.isCountId('ks:'+id),'not allowed: ks:'+id);
// ---- no word of them on the way to a player
const src=fs.readFileSync('lib/analytics/countIds.ts','utf8'),short=new Set([...I.PARTY_FF_BUCKETS,...I.PARTY_PEAK_BUCKETS,...I.PARTY_LEN_BUCKETS].map(r=>r[0]));/* these three stay there: sponsor.ts and the relay's card read them */
for(const [names] of Object.values(PAIRS))for(const [id,name] of N[names])if(/ /.test(name)&&!short.has(id))assert(!src.includes(`'${name}'`),`countIds.ts holds the name of ${id}: "${name}"`);
const seen=new Set(),reads=[];(function go(f){if(seen.has(f))return;seen.add(f);const s=fs.readFileSync(f,'utf8');for(const m of s.matchAll(/^import(?! type)[^'"]*from\s*'(\.[^']+)'|^import\s*'(\.[^']+)'/gm)){const b=path.join(path.dirname(f),m[1]||m[2]);for(const e of ['.ts','.tsx',''])if(fs.existsSync(b+e)&&fs.statSync(b+e).isFile()){if(/countNames|seaReport|islandLabels/.test(b))reads.push(f);go(b+e);break;}}})('lib/analytics/tracker.ts');
assert.deepEqual(reads,[],'the tracker (first download) loads the admin\'s words');
console.log('admin-count-names: ok ('+Object.keys(PAIRS).map(k=>I[k].length).join(' + ')+' counters)');
