#!/usr/bin/env node
// The sea's first piece is always one that exists, also while the player stands in the middle of the town (404 "sea piece 1_-1", Jan 1 2027).
'use strict';const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),L=require('./summit-harness.cjs').createLoader(),P=L('lib/under/seaPieces.ts'),{GRID}=L('lib/under/seaRegions.ts');
assert.equal(P.hasPiece(1,-1),false);let dry=0;
P.SEA_ROWS.forEach((r,b)=>{for(let a=0;a<r.length;a++){const i=a+GRID.i0,j=b+GRID.j0,q=P.nearPiece(i,j);assert(P.hasPiece(q.i,q.j),i+'_'+j);if(r[a]==='1')assert.deepEqual(q,{i,j});else{dry++;assert(Math.hypot(q.i-i,q.j-j)<5);}
 if(r[a]==='1')assert(['','cove/','west/'].some(d=>fs.existsSync(path.join(__dirname,'../public/under',d+i+'_'+j+'.bin'))),'no file '+i+'_'+j);}});
console.log('sea-first-piece ok: '+dry+' dry pieces lead to water');
