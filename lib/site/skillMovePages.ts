import {SKILL_MOVES,type SkillMove,type SkillStep} from '@/lib/graphics/skillMoves';
/**
 * The skill-moves library (prototype, Nov 26 2026: owner "teaching the moves with the bean character ... ties nicely to the game
 * and drives users to play"). One page per move at /learn/soccer-skill-moves/<slug>. The numbered steps come from the move's own
 * data (lib/graphics/skillMoves.ts `steps`), the same data the 3D viewer plays, so the words and the bean never disagree.
 * The prototype page is noindex and in no sitemap or list; the hub comes later (skill-moves/HANDOFF.md).
 */
export const MOVES_HUB_PATH='/learn/soccer-skill-moves';
export type MovePage={
 slug:string;move:SkillMove;path:string;name:string;title:string;h1:string;desc:string;answer:string;
 facts:{who:string;foot:string;best:string};
 when:{intro:string;items:string[]};mistakes:string[];
 drill:{name:string;setup:string;steps:string[];coach:string};
 history:string[];sources:{name:string;url:string}[];
 links:{path:string;name:string;line:string}[];
 play:{line:string;where:string};
 /** Stills captured from the viewer (public/moves/<slug>/): the poster and one per step. */
 poster:{src:string;width:number;height:number;alt:string};
};
const cruyff:MovePage={
 slug:'cruyff-turn',move:'cruyffTurn',path:`${MOVES_HUB_PATH}/cruyff-turn`,name:'Cruyff turn',
 title:'How to Do the Cruyff Turn: Soccer Skill Move for Kids, Step by Step in 3D',
 h1:'How to do the Cruyff turn',
 desc:'The Cruyff turn for kids: fake a pass, drag the ball behind your standing leg and turn away. Six steps, a 3D player you can slow down, mistakes and a drill.',
 answer:'To do a Cruyff turn, pretend you are going to pass or shoot, but instead of kicking the ball, drag it back behind your standing leg with the inside of your foot. Then spin on your standing foot and run away the other way, while the defender is still blocking the kick that never came.',
 facts:{who:'Johan Cruyff, 1974',foot:'Inside of the foot',best:'A defender blocks your pass'},
 when:{intro:'Use the Cruyff turn when a defender is in front of you, blocking the pass or cross you want to make, and you need to go back the way you came.',
  items:['You are on the wing, running at the goal line, and a defender jumps in front of your cross.','A defender is chasing you from the side and is about to block your kick. They will stretch to block it, so you turn away from them.','You are trapped near the touchline and need space to pass back to a teammate.','Do not use it with a defender right behind you: you turn straight into them. Then shield the ball or pass it.']},
 mistakes:['The fake is too small. If you do not really swing your leg as if to kick, the defender does not move and the turn does nothing.','Kicking the ball too far. Drag it a short way behind your standing leg, about one step, so you can reach it after the turn.','Standing foot too far from the ball. Plant it beside the ball, so your other foot can reach round it.','Turning slowly. As soon as the ball is behind you, spin and take your first step fast.','Looking down the whole time. Look up before the move, so you know where the defender is and where the space is.'],
 drill:{name:'Fake and turn gates',setup:'Two cone gates 10 yards apart. One cone in the middle is the defender. Each player has a ball.',
  steps:['Dribble from gate A toward the middle cone.','Two steps before the cone, swing your leg as if to pass to gate B.','Drag the ball behind your standing leg with the inside of your foot, turn, and dribble back through gate A fast.','Do five with your right foot and five with your left. Then add a partner as a real defender who tries to block the fake pass.'],
  coach:'Watch the first step after the turn. A good Cruyff turn ends with a quick burst, not a slow walk away.'},
 history:['The move is named after Johan Cruyff, the Dutch captain. At the 1974 World Cup in West Germany, the Netherlands played Sweden on 19 June in Dortmund. In the first half, with Swedish right back Jan Olsson guarding him closely, Cruyff shaped to cross, dragged the ball behind his standing leg and turned away the other way.','The game ended 0 to 0, but the turn was shown around the world and has carried his name ever since. Cruyff did not invent the idea: players had turned this way before, and nobody can say who was first. He made it famous, and it is still one of the moves coaches teach first.'],
 sources:[{name:'Wikipedia: Cruyff turn',url:'https://en.wikipedia.org/wiki/Cruyff_turn'},{name:'Wikipedia: 1974 FIFA World Cup Group 3',url:'https://en.wikipedia.org/wiki/1974_FIFA_World_Cup_Group_3'}],
 links:[
  {path:'/books/cruyff',name:'Johan Cruyff’s story (pop-up book)',line:'From Ajax to the pitches he built for children.'},
  {path:'/learn/soccer-terms/dribble',name:'What is a dribble?',line:'Running with the ball under control.'},
  {path:'/learn/soccer-terms/cutback',name:'What is a cutback?',line:'It also means a turn that pulls the ball behind your standing leg.'},
  {path:'/learn/soccer-terms/step-over',name:'What is a step-over?',line:'Another dribbling move that fools a defender.'},
  {path:'/learn/soccer-drills/turn-and-go',name:'Turn and go drill',line:'Practise sharp turns and the burst away.'},
  {path:'/learn/soccer-drills/receive-and-turn',name:'Receive and turn drill',line:'Turn with the ball when it comes to you.'},
 ],
 play:{line:'On Futbol Island your player does the Cruyff turn in island matches to get away from a defender, and a hidden ball teaches it too.',
  where:'Find the red buoy in the whale shark’s sea off the north-west coast of Summit Isle, open your parachute above it and glide down to collect the Cruyff turn ball.'},
 poster:{src:'/moves/cruyff-turn/poster.webp',width:1280,height:800,alt:'A bean player drags the ball behind the standing leg in a Cruyff turn'},
};
export const MOVE_PAGES:readonly MovePage[]=[cruyff];
export const movePageBySlug=(slug:string)=>MOVE_PAGES.find(m=>m.slug===slug);
/** The move's teaching steps (the viewer's step list) with their still pictures. */
export function moveSteps(page:MovePage):(SkillStep&{img:string})[]{
 const steps=SKILL_MOVES[page.move].steps??[];
 return steps.map((x,i)=>({...x,img:`/moves/${page.slug}/step-${i+1}.webp`}));
}
