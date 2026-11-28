#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');process.chdir(ROOT);
const loaded=new Map();
function resolve(from,id){
 const base=id.startsWith('@/')?path.join(ROOT,id.slice(2)):path.resolve(path.dirname(from),id);
 for(const f of [base,base+'.ts',base+'.tsx'])if(fs.existsSync(f)&&fs.statSync(f).isFile())return f;
 throw Error('cannot resolve '+id+' from '+from);
}
const builtin=id=>{const r=require(id);return require('module').isBuiltin(id)?{...r,default:r}:r;};
function load(file){file=path.resolve(file);if(loaded.has(file))return loaded.get(file);
 if(file.endsWith('.json')){const v=JSON.parse(fs.readFileSync(file,'utf8'));const m={default:v};loaded.set(file,m);return m;}
 if(file.endsWith('.css')){const p=new Proxy({},{get:(_,k)=>k==='__esModule'?false:String(k)});const m={default:p};loaded.set(file,m);return m;}
 const m={exports:{}};loaded.set(file,m.exports);
 const ctx={module:m,exports:m.exports,Buffer,URL,URLSearchParams,TextDecoder,TextEncoder,Date,Math,JSON,Intl,process:{env:{},cwd:()=>ROOT},console,setTimeout,clearTimeout,
  require:id=>id.startsWith('.')||id.startsWith('@/')?load(resolve(file,id)):builtin(id)};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText,ctx);
 loaded.set(file,m.exports);return m.exports;}
const read=f=>fs.readFileSync(f,'utf8');
const J=x=>JSON.parse(JSON.stringify(x)),deq=(a,b,msg)=>assert.deepStrictEqual(J(a),J(b),msg);
// AI answers (Nov 27 2026, lib/analytics/aiReport.ts): AI assistants as their own source. Hosts and utm_source values map to the
// right assistant; a day's sessions per assistant are the largest of counters, tags and referrers (never summed twice); landing
// pages come from the se: counters; the share is of all sessions; search engines never count as AI; the daily CSV carries it.
const SI=load('lib/analytics/searchIds.ts'),A=load('lib/analytics/aiReport.ts'),C=load('lib/analytics/core.ts'),D=load('lib/analytics/daily.ts'),K=load('lib/analytics/countIds.ts');
// 1. engines: every asked-for assistant is an AI engine, and its ids fit the counter shape (allowlisted).
for(const [h,e] of [['chatgpt.com','chatgpt'],['claude.ai','claude'],['www.perplexity.ai','perplexity'],['gemini.google.com','gemini'],['copilot.microsoft.com','copilot'],
 ['edgeservices.bing.com','copilot'],['you.com','you'],['meta.ai','metaai'],['www.meta.ai','metaai']]){
 assert.equal(SI.engineOf(h),e,`engineOf(${h})`);assert.equal(SI.engineKind(e),'ai',e+' is an AI engine');assert(K.isCountId(SI.searchId('/learn/soccer-terms',e)),e+' id allowlisted');}
assert.equal(SI.engineOf('bing.com'),'bing');assert.equal(SI.engineKind('bing'),'search');assert.equal(SI.engineOf('google.com'),'google');
assert.equal(A.campaignEngine('(no campaign) · chatgpt.com / —'),'chatgpt');assert.equal(A.campaignEngine('spring · perplexity / referral'),'perplexity');
assert.equal(A.campaignEngine('(no campaign) · itch.io / referral'),null);assert.equal(A.campaignEngine('(no campaign) · google / cpc'),null);
// 2. one day: ChatGPT 3 counters, 5 tagged, 0 referred -> 5 (max, not 8); Claude 2 referred; Google never AI.
const day=C.rollupDay('2026-11-26',[]);
Object.assign(day,{sessions:40,counts:{[SI.searchId('/learn/soccer-terms','chatgpt')]:2,[SI.searchId('/tools/soccer-lineup-builder','chatgpt')]:1,[SI.searchId('/learn/soccer-rules','claude')]:1,[SI.searchId('/','google')]:9},
 dims:{...day.dims,campaign:{'(no campaign) · chatgpt.com / —':{s:5,v:5,pv:6},'(no campaign) · itch.io / referral':{s:2,v:2,pv:2}},referrer:{'claude.ai':{s:2,v:2,pv:3},'google.com':{s:9,v:9,pv:9}}}});
const d=A.aiDay(day);
deq(d.byEngine,{chatgpt:5,claude:2},'max per assistant');assert.equal(d.ai,7);assert.equal(d.share,7/40);
deq(d.landings,{'/learn/soccer-terms':2,'/tools/soccer-lineup-builder':1,'/learn/soccer-rules':1},'AI landing pages only (no Google)');
// 3. the report over two days, and an empty day.
const empty=C.rollupDay('2026-11-25',[]);Object.assign(empty,{sessions:10});
const r=A.buildAi([day,empty]);
assert.equal(r.ai,7);assert.equal(r.sessions,50);assert(r.hasData);deq(r.daily.map(x=>x.day),['2026-11-25','2026-11-26'],'days in order');
assert.equal(r.engines[0].id,'chatgpt');assert.equal(r.landings[0].path,'/learn/soccer-terms');assert.equal(A.buildAi([empty]).hasData,false);
// 4. the daily CSV: ai.sessions, ai.share_of_sessions, ai.sessions_by_source.<engine>, ai.sessions_by_landing.<path>.
const L=D.buildDailyLayer({rollups:[empty,day],from:'2026-11-25',to:'2026-11-26',today:'2026-11-27'});
const v=(k,i=1)=>{const s=D.seriesByKey(L,k);assert(s,k+' in the daily layer');return s.points[i].value;};
assert.equal(v('ai.sessions'),7);assert.equal(v('ai.sessions',0),0);assert.equal(v('ai.sessions_by_source.chatgpt'),5);assert.equal(v('ai.sessions_by_source.claude'),2);
assert(Math.abs(v('ai.share_of_sessions')-7/40)<1e-9,'share');assert.equal(v('ai.sessions_by_landing./learn/soccer-terms'),2);
// 5. privacy and wiring: no new stored field, the panel is on both tabs, the summary CSV lists the section.
const src=read('lib/analytics/aiReport.ts');assert(!/visitorHash|ip|userAgent/i.test(src.replace(/one-way daily hash/g,'').replace(/\/\*\*[\s\S]*?\*\//g,'')),'aiReport reads aggregates only');
assert(/<AiSection /.test(read('app/admin/MarketingSection.tsx'))&&/<AiSection /.test(read('app/admin/SeoSection.tsx')),'AI answers panel on Marketing and SEO');
assert(/'ai'\]/.test(read('lib/analytics/exportCsv.ts')),'summary CSV has the ai section');
assert(/report\.ai=buildAi\(rollups\)/.test(read('lib/analytics/report.ts')),'report.ai built');
console.log('admin-analytics-ai: ok (assistants, max-not-sum, landings, share, daily CSV)');
