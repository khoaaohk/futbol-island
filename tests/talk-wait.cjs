// night-E (Dec 2026): the first Talk on a slow link. The Talk prompt already warms the conversation chunk (hudFocus 'talk' ->
// prefetchWhenIdle(loadConversation), <= 1 s idle); a tap before it is in keeps the prompt on screen, pressed with a '…'
// (aria-busy), and opens the sheet when the shared import resolves (prefetchPart never rejects: a failed load still opens).
const fs=require('fs'),path=require('path'),assert=require('assert');const base=path.join(__dirname,'..');
const T=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8'),C=fs.readFileSync(path.join(base,'app/globals.css'),'utf8');
assert.match(T,/const openConversation=\(npc:NpcDefinition\)=>\{[^}]*setTalkWait\(true\);[^]*?prefetchPart\(loadConversation\)\.then\(\(\)=>\{setTalkWait\(false\);setConversationOpen\(true\);\}\);\};/,'open waits for the chunk');
assert.match(T,/className="npc-talk-prompt"[^>]*aria-busy=\{talkWait\}/,'the pill carries the wait');
assert.match(T,/hudFocus==='talk'\?loadConversation/,'the prompt still warms the chunk');
assert.match(T,/mountWhen\('conversation',conversationOpen\|\|talkWait\|\|hudFocus==='talk'/,'mounted (closed) during the wait: its CSS loads in parallel');
assert.match(C,/\.npc-talk-prompt\[aria-busy=true\]::after\{content:' \\2026'\}/,'the pressed pill shows …');
// Y1 talk split (Dec 15 2026): the sheet's chunk is a small shell; the fresh book (~950 KB) is one file per islander
// (lib/town/npcFreshLoad.ts, public/npc-fresh/; tests/npc-fresh-split.cjs). With a production build (arg or TALK_DIST): the chunk that
// holds components/NpcConversation.tsx carries no lib/town/npcFresh* module and stays <= 60 KB gzip.
const DIST=process.argv[2]||process.env.TALK_DIST;
if(DIST){const dist=path.resolve(base,DIST),mods=JSON.parse(fs.readFileSync(path.join(dist,'fi-chunk-modules.json'),'utf8')),zlib=require('zlib');
 const shell=Object.entries(mods).filter(([,m])=>m.includes('components/NpcConversation.tsx'));assert.equal(shell.length,1,'one chunk holds the sheet');
 const [file,list]=shell[0];assert(!list.some(m=>/^lib\/town\/npcFresh(\.ts|\/)/.test(m)),'the book is not in the shell: '+list.filter(m=>/npcFresh/.test(m)));
 assert(!Object.values(mods).some(m=>m.some(x=>/^lib\/town\/npcFresh(\.ts|\/)/.test(x))),'the book is in no client chunk');
 const gz=zlib.gzipSync(fs.readFileSync(path.join(dist,file)),{level:9}).length;assert(gz<=60*1024,'shell '+gz+' B gzip > 60 KB');
 console.log('talk-wait: shell '+path.basename(file)+' '+gz+' B gzip, '+list.length+' modules');}
console.log('talk-wait: ok');
