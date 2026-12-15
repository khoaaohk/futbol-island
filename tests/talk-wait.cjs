// night-E (Dec 2026): the first Talk on a slow link. The Talk prompt already warms the conversation chunk (hudFocus 'talk' ->
// prefetchWhenIdle(loadConversation), <= 1 s idle); a tap before it is in keeps the prompt on screen, pressed with a '…'
// (aria-busy), and opens the sheet when the shared import resolves (prefetchPart never rejects: a failed load still opens).
const fs=require('fs'),path=require('path'),assert=require('assert');const base=path.join(__dirname,'..');
const T=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8'),C=fs.readFileSync(path.join(base,'app/globals.css'),'utf8');
assert.match(T,/const openConversation=\(npc:NpcDefinition\)=>\{[^}]*setTalkWait\(true\);[^]*?prefetchPart\(loadConversation\)\.then\(\(\)=>\{setTalkWait\(false\);setConversationOpen\(true\);\}\);\};/,'open waits for the chunk');
assert.match(T,/className="npc-talk-prompt"[^>]*aria-busy=\{talkWait\}/,'the pill carries the wait');
assert.match(T,/hudFocus==='talk'\?loadConversation/,'the prompt still warms the chunk');
assert.match(T,/mountWhen\('conversation',conversationOpen\|\|talkWait/,'mounted (closed) during the wait: its CSS loads in parallel');
assert.match(C,/\.npc-talk-prompt\[aria-busy=true\]::after\{content:' \\2026'\}/,'the pressed pill shows …');
console.log('talk-wait: ok');
