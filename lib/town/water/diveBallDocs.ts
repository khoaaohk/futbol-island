/** What only the docs and the tests need of the seven dive footballs (Dec 24 2026: taken out of diveBalls.ts, which every first visit downloads):
 *  where it hides, the checked source, and the lesson's own topic words (none may appear in any other content: tests/explore-balls.cjs). */
export const DIVE_BALL_DOCS:Readonly<Record<string,{hide:string;source:string;topic:readonly string[]}>>={
 'captains-cup':{hide:'In the treasure chest past the old galleon’s stern, the lid propped open',source:'https://www.smithmuseum.scot/?p=648',topic:['Stirling','oldest football ever found']},
 'pauls-grotto':{hide:'In the treasure chest behind the old pitch, the lid propped open',source:'https://www.thefa.com/football-rules-governance/lawsandrules/laws/football-11-11/law-1---the-field-of-play',topic:['crossbar breaks','rope is not allowed','must be white']},
 'kelp-trawler':{hide:'In the treasure chest on the reef slope past the trawler, the lid propped open',source:'https://www.theifab.com/laws/latest/the-other-match-officials/',topic:['fourth official']},
 'ray-meadow':{hide:'In the treasure chest at the far edge of the seagrass, the lid propped open',source:'https://pitchcare.com/blogs/news/lights-keep-grass-pitches-in-summer-condition-in-depths-of-winter',topic:['lamp rig','stadium’s roof and stands shade']},
 'moon-arch':{hide:'In the treasure chest past the rock arch, the lid propped open',source:'https://editorial.fifamuseum.com/en/read/origins-cuju-in-china/',topic:['cuju','net hung high']},
 'ball-crate':{hide:'In the treasure chest beyond the spilled crates, the lid propped open',source:'https://lce.lums.edu.pk/stitching-the-worlds-game-inside-sialkots-football-industry/',topic:['Sialkot']},
 'turtle-pool':{hide:'In the treasure chest on the turtles’ pool rim, the lid propped open',source:'https://en.wikipedia.org/wiki/Tifo',topic:['tifo']},
};
