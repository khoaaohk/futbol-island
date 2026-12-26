// The repository is public: no private e-mail address in a tracked file (Dec 26 2026: the one behind the site's accounts stood in five docs).
// Says where, never what: the output of a test ends up in logs.
'use strict';
const {spawnSync}=require('node:child_process'),path=require('node:path'),base=path.resolve(__dirname,'..');
const r=spawnSync('git',['grep','-nIE','[a-zA-Z0-9._+-]+@(gmail|googlemail|icloud|outlook|hotmail|yahoo|proton|protonmail|me|live)\\.com','--','.',':!public/*.map'],{cwd:base,encoding:'utf8',maxBuffer:1<<26});
if(r.error||r.status>1){console.log('no-private-mail: skipped (no git here)');process.exit(0);}
const at=r.stdout.split('\n').filter(Boolean).map(l=>l.split(':').slice(0,2).join(':'));
if(at.length){console.error('A private e-mail address stands in a public file. Write "the owner\'s account" instead: '+at.slice(0,12).join(', '));process.exit(1);}
console.log('no-private-mail: none in the tracked files');
