import type {BookPageSpec} from './types';
/* Van Dijk sources checked Nov 21 2026 against the sources the book lists. Every fact on this page is in the book. Joining
 * Willem II at eight was confirmed on Wikipedia; the hospital "will" and weight figures are left out, as in the book. */
const page:BookPageSpec={
  published:'2026-11-21',
  summary:'Van Dijk: Late, but not too late is a free six-chapter pop-up story for kids about Virgil van Dijk, who washed dishes as a teenager, was not offered a contract by his first club, grew about 18 centimetres at seventeen and was very ill at twenty. He came back, climbed step by step to Liverpool, won the Champions League and became captain. The story teaches that bodies grow at different times.',
  facts:[
   {icon:'tag',label:'Country',value:'Netherlands'},
   {icon:'clock',label:'Teenage job',value:'Washing dishes'},
   {icon:'steps',label:'FC Groningen',value:'Joined at nineteen, 2010'},
   {icon:'cards',label:'Champions League',value:'2019'},
   {icon:'shirt',label:'Liverpool captain',value:'2023'},
   {icon:'deck',label:'The book',value:'6 chapters, read aloud'},
  ],
  /* Dec 4 2026 (not-indexed pass b5): growth and the move from right-back to centre-back are in the book (chapter 2); the style comes
     from his player card (#188: aerial duels, composure under pressure, recovery pace). Heading: the site's heading rule page (U.S.
     Soccer / US Youth Soccer: no heading at 10 and under). */
  young:{id:'young-player',title:'Growing late, and defending like Van Dijk',
   paras:['The book’s lesson is that bodies grow at different times. Virgil van Dijk grew about 18 centimetres when he was seventeen, and he moved from right-back to centre-back, the middle of the defence. If you are one of the smallest in your team now, that is not the end of the story: keep learning more than one position, because the one that suits you may change as you grow.',
    'His player card names three strengths: winning headers, staying calm under pressure and recovery pace, the speed to get back when an attacker is past you. In U.S. youth soccer, players aged 10 and under do not head the ball at all, so start with the other two. When an attacker gets past you, do not chase the ball. Sprint back on the line between the attacker and your goal, get goal-side, then turn to face them and slow them down.',
    'Calm under pressure starts the same way: when a pass comes to you near your goal, look first, then choose the safe pass. A centre-back who stays calm lets the whole team breathe.'],
   links:[{path:'/learn/soccer-positions/center-back',name:'The centre-back’s job, for kids'},{path:'/learn/soccer-drills/recover-goal-side',name:'Recover goal side: a drill for getting back'},{path:'/learn/soccer-rules/heading-rules-for-kids',name:'Heading rules for kids by age'}]},
  faq:[
   {q:'Was Virgil van Dijk rejected as a young player?',a:'Yes. At Willem II, where he joined the youth academy at eight, he was not seen as good enough. One coach said he had too many limitations, and the club did not offer him a contract. At seventeen he grew about 18 centimetres and moved from right-back to centre-back.'},
   {q:'Did Virgil van Dijk have a job as a teenager?',a:'Yes. As a teenager he had a part-time job washing dishes in a restaurant in Breda, on the days when he did not have training or a match.'},
   {q:'Was Virgil van Dijk ill when he was young?',a:'Soon after his twentieth birthday, a problem with his appendix turned into a serious infection and he needed an emergency operation. He spent thirteen days in hospital. Getting better took months of rest and patience, and by the summer of 2012 he was back with his team at FC Groningen.'},
   {q:'Which clubs did Virgil van Dijk play for?',a:'FC Groningen from 2010, Celtic in Scotland from 2013, where he won the league twice, Southampton from 2015 and Liverpool from January 2018, when it was the biggest fee ever paid for a defender.'},
   {q:'What has Virgil van Dijk won?',a:'In 2019 he won the Champions League with Liverpool and was named UEFA’s Men’s Player of the Year, and he came second for the Ballon d’Or. After a bad knee injury in 2020 he worked for months to come back, and in 2023 he became Liverpool’s captain.'},
  ],
  sourceNotes:'Left out on purpose (docs/player-books/NEW-20-NOV21.md): the hospital details and weight figures. The illness is told gently, with no treatment detail.',
 };
export default page;
