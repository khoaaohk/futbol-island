// Shared helpers for pbverify-picture.cjs / pbverify-play.cjs (prebuilt-island verification harness). MEASUREMENT ONLY.
const {chromium}=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/.claude/worktrees/comicrail-wt/node_modules/playwright');
const PROFILES={
 phone:{viewport:{width:393,height:852},deviceScaleFactor:2,isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'},
 desktop:{viewport:{width:1280,height:800},deviceScaleFactor:1}};
const INIT=()=>{let s=0x9e3779b9;Math.random=()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};
 const raf=window.requestAnimationFrame.bind(window);window.__hold=false;window.requestAnimationFrame=cb=>raf(t=>{if(window.__hold){window.requestAnimationFrame(cb);return;}cb(t);});
 try{localStorage.setItem('fi-staff','1');sessionStorage.setItem('fi2-in-game','1');localStorage.setItem('fi2-welcome-v1','completed');}catch{}};
async function launch(){return chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=metal','--ignore-gpu-blocklist']});}
// Opens a fresh context + page on `${base}/play?time=..&prebuilt=..&from=arcade`, waits until the world hooks exist. Returns {ctx,page,log}.
async function open(browser,profile,base,{time='sunset',prebuilt,seed=true,extraQuery=''}={}){
 const ctx=await browser.newContext(PROFILES[profile]);if(seed)await ctx.addInitScript(INIT);
 const page=await ctx.newPage();const log={errors:[],warnings:[],pageerrors:[]};
 page.on('pageerror',e=>log.pageerrors.push(String(e.message||e).slice(0,200)));
 page.on('console',m=>{const t=m.type();if(t==='error')log.errors.push(m.text().slice(0,200));else if(t==='warning')log.warnings.push(m.text().slice(0,200));});
 await page.goto(`${base}/play?time=${time}&prebuilt=${prebuilt}&from=arcade${extraQuery}`,{timeout:600000,waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__fi2&&window.__fi2.teleport&&window.__fi2.rooftop&&window.__fi2.renderer&&!document.querySelector('[data-island-return-loading]'),null,{timeout:600000});
 await page.waitForTimeout(6000);return {ctx,page,log};}
const sh=async(browser)=>{await Promise.race([browser.close(),new Promise(r=>setTimeout(r,8000))]);};
module.exports={chromium,PROFILES,INIT,launch,open,closeBrowser:sh};
