#!/usr/bin/env node
/** Lists every URL changed by branch seo-content-2 (Dec 1 2026), priority order, absolute. Part A (English + Spanish twins), then the
 * Spanish "En español" block pages (keys of lib/i18n/es/local.ts), the ones with Search Console impressions first. usage: node scripts/seo-content-2-urls.cjs */
const fs=require('node:fs'),path=require('node:path');
const B='https://futbolisland.app',src=fs.readFileSync(path.join(__dirname,'../lib/i18n/es/local.ts'),'utf8');
const keys=[...src.matchAll(/^ '((?:terms|positions|rules)\/[a-z0-9-]+)':\{names/gm)].map(m=>m[1]);
const fam={terms:'soccer-terms',positions:'soccer-positions',rules:'soccer-rules'};
const asPath=k=>{const [f,s]=k.split('/');return `/es/learn/${fam[f]}/${s}`;};
const first=['terms/chip','terms/marking','terms/extra-time','positions/central-midfielder','positions/attacking-midfielder','terms/box-to-box','rules/offside','positions/center-back','terms/nutmeg','terms/false-nine','rules/yellow-and-red-cards'];
const A=['/learn/soccer-rules/yellow-and-red-cards','/learn/soccer-terms/yellow-card','/learn/soccer-terms/red-card','/learn/soccer-rules/futsal-rules','/learn/soccer-rules/futsal-vs-soccer','/learn/soccer-terms/far-post','/learn/soccer-terms/near-post'];
const AES=A.map(p=>'/es'+p);
const ordered=[...first.filter(k=>keys.includes(k)),...keys.filter(k=>!first.includes(k))].map(asPath);
const all=[...new Set([...A,...AES,...ordered])];
console.log(all.map(p=>B+p).join('\n'));
