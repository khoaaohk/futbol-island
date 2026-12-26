/**
 * What every kind in the sea does with a ball (owner, Dec 26 2026: "add ability to shoot the ball at fish and have them react while swimming", "make sure it's smart for each type of creature").
 * One line a kind: how the ball leaves it. What the animal itself does is in its own mind (life/*.ts: `news` is 2 for a ball) and in its second act (act.ts): who likes to play goes on playing, the small ones
 * dart off and come back to look, sharks turn aside in no hurry. A ball is a pass, nobody is hurt and nobody counts: everybody gives it back.
 * Some take the ball for a moment (`at`, `hold`): the dolphin on its nose, the octopus in its arms, the clam in its shell. From the others it springs off where it met them. ballGame.ts plays it.
 * Pure numbers, no three.js: the minds read `hold` here, so that hand and ball move together.
 */
export type Toss={/** In a word. */how:string;
 /** There on its skin it takes the ball: its left, up, nose, in its own metres (as bump.ts BODY). */at?:readonly [number,number,number];/** So many seconds. */hold?:number;/** The ball lies ON that place; without it, before it. */top?:true;/** So deep in it: 1 = the ball's middle is at the place, 2 = all of it is inside. */into?:number;/** One that would go by so close (m from its skin) it still gets, and it takes it again at once, while it rests from the last: a pass at the first touch. */grab?:number;/** Meanwhile it plays it up: how often, how high (m). */hops?:readonly [number,number];
 /** How it comes off: up (m/s), aside (m/s), how springy (0..1). */up:number;side?:number;e?:number;
 /** So long the ball goes its own way before it turns to you (s), and then so fast (m/s). */wait?:number;v:number;/** Over the sand in little hops. */skip?:true};
/** By the names of the cast, the great ones, the reef's friend and the two shoals. */
export const TOSS:Readonly<Record<string,Toss>>={
 // they play: the ball on the nose, up once more, and back to you
 dolphin:{how:'heads',at:[0,-.03,1.24],hold:.85,grab:.6,hops:[1,.42],up:3.4,v:10},
 'sea-lion':{how:'juggles',at:[0,.05,.95],hold:1.55,grab:.6,hops:[3,.38],up:3,v:9},
 orca:{how:'nudges',at:[0,-.02,1.00],hold:.75,grab:.8,up:2.4,v:12},
 // curious: each in its own way
 turtle:{how:'header off the shell',up:3.8,e:.9,wait:.28,v:8},
 octopus:{how:'catches and throws',at:[0,.26,.24],hold:1.3,up:3.2,v:8.5},
 puffer:{how:'puffs, up it goes',up:6.6,e:1,wait:.55,v:7.5},friend:{how:'puffs, up it goes',up:6,e:1,wait:.5,v:7.5},
 manatee:{how:'soft first touch',at:[0,-.12,.99],hold:1.05,up:1.5,v:6.5},
 cuttlefish:{how:'takes it, blows it back',at:[0,-.05,.50],hold:.8,up:1.2,v:9.5},
 // shy: off it springs, off they go, and back they come
 barracuda:{how:'glances off',up:.9,side:1.6,e:.5,wait:.6,v:9},sailfish:{how:'flicks it with the bill',at:[0,.02,1.12],hold:.16,up:3,side:3,v:11},tuna:{how:'springs off the pack',up:1.3,e:.7,wait:.5,v:10},
 'flying-fish':{how:'takes off with it',up:4.6,e:.5,wait:.6,v:8.5},grouper:{how:'mouth open, out it pops',at:[0,-.07,.56],hold:.95,into:1.15,up:1.5,v:8.5},
 angel:{how:'dances round it',up:1.1,side:-1,e:.45,wait:.7,v:7},parrot:{how:'pecks it back',at:[0,0,.50],hold:.24,up:1.7,v:7.5},'blue-tang':{how:'plays still, then darts',up:.7,e:.45,wait:.95,v:7},lantern:{how:'lights up',up:.6,e:.35,wait:.8,v:6.5},
 boxfish:{how:'like off a box',up:.8,e:1,wait:.34,v:8},trumpetfish:{how:'slides along it',up:.4,side:1.2,e:.3,wait:.7,v:7},'sea-dragon':{how:'drifts along',up:.7,e:.15,wait:1,v:5.5},
 angler:{how:'lamp on, chin up',at:[0,-.06,.27],hold:.7,up:2,v:7},sunfish:{how:'like off a wall',up:.6,e:.85,wait:.5,v:7},oarfish:{how:'runs along it',at:[0,.02,2.50],hold:1.3,up:1.4,v:7.5},
 eagle:{how:'flips it with a wing',at:[0,.10,-.05],hold:.36,top:true,up:6,v:8.5},stingray:{how:'flips it with a wing',at:[0,.09,0],hold:.30,top:true,up:5.4,v:7.5},
 'giant-squid':{how:'ten arms, a long throw',at:[0,-.02,-.86],hold:1.15,into:1,up:3.6,v:14},nautilus:{how:'rocks it off the shell',up:2.4,e:.8,wait:.5,v:7},dumbo:{how:'bounces it on its ears',at:[0,.45,0],hold:.95,top:true,hops:[2,.34],up:3.2,v:6.5},jelly:{how:'like off a trampoline',at:[0,.35,0],hold:.42,top:true,into:.7,up:5.4,v:6.5},
 // calm: aside, in no hurry
 'reef-shark':{how:'turns, it rolls off',up:.5,e:.45,wait:.7,v:7.5},hammerhead:{how:'flat header',at:[0,.02,.87],hold:.18,up:1.1,v:11.5},'tiger-shark':{how:'leans it aside',up:.4,side:-1.4,e:.35,wait:.8,v:7.5},sawfish:{how:'bats it with the saw',at:[.14,.02,.92],hold:.22,up:1.4,side:3.6,v:12},
 'whale-shark':{how:'soft and slow, an eye on you',up:.9,e:.1,wait:.9,v:6.5},humpback:{how:'soft and slow, an eye on you',up:1.2,e:.1,wait:1,v:6.5},manta:{how:'lifts it on a great wing',at:[0,.22,0],hold:.55,top:true,up:6.2,v:9},
 // they stay where they are
 lionfish:{how:'fans out, off it slips',up:1.5,e:.3,wait:.6,v:6.5},seahorse:{how:'sways and lets it by',up:1.5,side:1,e:.25,wait:.65,v:6},clown:{how:'the soft arms toss it back',up:2.2,e:.3,wait:.5,v:6.5},moray:{how:'pulls in, noses it out',at:[0,.28,.74],hold:.8,up:1.7,v:8.5},eel:{how:'all down, all up',up:1.6,e:.2,wait:.8,v:6.5},
 crab:{how:'kicks it with a claw',at:[.10,.14,.27],hold:.34,up:1.5,v:8,skip:true},lobster:{how:'kicks it on',at:[-.08,.14,.34],hold:.26,up:1.5,v:9.5,skip:true},'hermit-crab':{how:'into its house, then a push',at:[0,.22,.40],hold:.9,up:1.4,v:7,skip:true},'mantis-shrimp':{how:'the hardest shot of all',at:[0,.33,.36],hold:.74,up:.9,v:16},
 'sea-slug':{how:'lets it roll over',at:[0,.13,-.10],hold:.8,top:true,up:1.5,v:5.5,skip:true},starfish:{how:'an arm up, off it rolls',at:[0,.06,0],hold:.75,top:true,up:2.6,v:6},'sea-urchin':{how:'bounces anywhere',up:3.2,side:2.2,e:.95,wait:.5,v:7},'giant-clam':{how:'snaps shut, spits it out',at:[0,.45,0],hold:1.2,top:true,into:1,up:5.8,v:8},
 // the big shoals: through it goes, they open round it and close
 snapper:{how:'opens like a gate',up:.6,wait:.75,v:8.5},fusilier:{how:'opens like a gate',up:.6,wait:.75,v:8.5},
};
/** For who has no line here (nobody, the test says so), and for a ball that comes to somebody who rests. */
export const PLAIN:Toss={how:'springs off',up:.5,e:.45,wait:.6,v:7.5};
