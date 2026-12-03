#!/usr/bin/env node
// rc-lag6 (Dec 3 2026, phone list): Settings + the full travel map close on Escape on desktop keyboards. Escape reaches a modal <dialog>
// as `cancel` (handled: back a page / close) or, when Chrome's close watcher skips `cancel` (no user activation), as a bare native close:
// then onClose must put the React state back to closed (else the panel is gone but settingsOpen / map stay true and block the game keys).
'use strict';
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const s = read('components/IslandSettings.tsx'), m = read('components/IslandTravelMap.tsx');
assert.match(s, /if\(event\.key==='Escape'\)\{event\.preventDefault\(\);backPage\(\);return;\}/, 'settings: Escape key = back / close');
assert.match(s, /onCancel=\{e=>\{e\.preventDefault\(\);backPage\(\);\}\} onClose=\{\(\)=>\{if\(open\)onOpenChange\(false\);/, 'settings: cancel + native close sync');
assert.match(m, /onCancel=\{e=>\{e\.preventDefault\(\);if\(tip\)\{setTip\(null\);return;\}onOpenChange\(false\);\}\} onClose=\{\(\)=>\{if\(open\)onOpenChange\(false\);/, 'map: cancel + native close sync');
assert.match(read('components/Town.tsx'), /if\(e\.key==='Escape'\)setMap\(false\);/, 'Town: Escape closes the map');
console.log('ok   dialog-escape-close');
