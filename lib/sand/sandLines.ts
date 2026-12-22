/** The short football line that opens a building session (owner, Dec 22 2026): "building a good defense is the key to winning, each sand castle
 * will rotate through a few variations". Each beach has its own few, about the shape its castle stands for; every visit shows the next. PURE
 * but for the storage calls. */
export const SAND_LINES:Record<string,readonly string[]>={
 'north-west':['A good defense is the key to winning.','A back four moves together, like one wall.','Close the gaps and the ball stays out.'],
 'north-east':['Stay close together. That is a low block.','Patient defenders win the ball back.','A strong team defends with everyone.'],
 'palm-coast':['A high line keeps play far from your goal.','Defenders step up together, in one line.','Good defending starts far from your goal.'],
 'south-east':['Three at the back, and a sweeper to help.','A sweeper cleans up behind the defense.','Good defenders cover for each other.'],
 'coral-cay':['Your keeper is the last line of defense.','Great keepers talk to their defenders.','Protect your keeper and you protect the goal.'],
 'summit':['Stand tall together, like a free-kick wall.','The wall covers one side, the keeper the other.','Brave defenders win matches too.'],
 'pond-beach':['Two midfielders can shield the whole defense.','Win the middle and you guard the goal.','Good defending turns into a great attack.'],
 'sandbar':['Full-backs guard both sides of the pitch.','Watch the wings. Waves come from both sides.','Full-backs defend first, then join the attack.'],
};
const KEY='fi2-sand-line';
/** The line for this visit; the next visit to the same beach gets the next one. */
export function nextLine(spot:string):string{const l=SAND_LINES[spot]??SAND_LINES['north-west'];let n:Record<string,number>={};
 try{const v=JSON.parse(localStorage.getItem(KEY)??'{}');if(v&&typeof v==='object')n=v;}catch{/* private mode, or not ours: start again */}
 const i=(Number.isInteger(n[spot])&&n[spot]>=0?n[spot]:0)%l.length;
 try{localStorage.setItem(KEY,JSON.stringify({...n,[spot]:(i+1)%l.length}));}catch{/* private mode */}
 return l[i];}
