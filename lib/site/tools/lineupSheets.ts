import {formationsIn,type Formation} from '../formations';
import {place,PLAYERS_PER_TEAM} from '../pitch';
import {CREDIT,dotItems,fieldItems,INK,LETTER,LICENCE,wrapText,type Item,type Sheet} from './sheet';
import {DEFAULT_FORMATION} from './lineup';
/**
 * Printable lineup sheets (SEO set 2, Dec 1 2026, branch seo-tools; "Futbol SEO win-the-specific plan Dec 1.md"): one page per
 * game people search a lineup sheet for (9v9 lineup sheet, 7v7 lineup template, 11v11, futsal; Spanish "alineacion futbol 7
 * plantilla"). Each sheet is the formation drawn on its own field with a write-on line under every position, header lines for
 * team, opponent and date, a playing-time grid sized for the game (quarters for 7v7 and 9v9, halves with on/off minutes for
 * 11v11, halves with a shift tally for futsal), a goalkeeper-by-period row and note lines. Black on white for printers, with the
 * licence line and the small credit, like the field diagrams (lib/site/tools/printables.ts). The files are served by the field
 * diagrams' file route (printables.ts PRINT_FILES includes EXTRA_PRINT_FILES, lib/site/tools/printablesExtra.ts).
 * Facts on the pages come from lib/site/sizes.ts (U.S. Soccer small-sided standards, IFAB Law 1, US Youth Soccer) and the FIFA
 * Futsal Laws 2025-26 as already cited in lib/site/tools/fieldSizes.ts; nothing new was researched.
 * Does NOT import printables.ts (that file imports this one through printablesExtra.ts).
 */
export type SheetFormat='7v7'|'9v9'|'11v11'|'futsal';
export type LsLang='en'|'es';
export const LINEUP_SHEETS_PATH='/tools/soccer-lineup-sheets';
type Grid={cols:string[];extra:string;extraW:number;squad:number;caption:string;keeper:string[]};
const GRID:Record<SheetFormat,Record<LsLang,Grid>>={
 '7v7':{en:{cols:['1','2','3','4'],extra:'Min',extraW:44,squad:12,caption:'Tick each part of the game a player starts: 1 to 4 for quarters, 1 and 2 for halves.',keeper:['1','2','3','4']},
  es:{cols:['1','2','3','4'],extra:'Min',extraW:44,squad:12,caption:'Marca cada parte que juega cada jugador: 1 a 4 si son cuartos, 1 y 2 si son tiempos.',keeper:['1','2','3','4']}},
 '9v9':{en:{cols:['1','2','3','4'],extra:'Min',extraW:44,squad:14,caption:'Tick each part of the game a player starts: 1 to 4 for quarters, 1 and 2 for halves.',keeper:['1','2','3','4']},
  es:{cols:['1','2','3','4'],extra:'Min',extraW:44,squad:14,caption:'Marca cada parte que juega cada jugador: 1 a 4 si son cuartos, 1 y 2 si son tiempos.',keeper:['1','2','3','4']}},
 '11v11':{en:{cols:['1st','2nd'],extra:'On / off',extraW:84,squad:18,caption:'Tick the half a player starts, and write the minute a substitute comes on or goes off.',keeper:['1st half','2nd half']},
  es:{cols:['1.º','2.º'],extra:'Entra / sale',extraW:84,squad:18,caption:'Marca el tiempo en que empieza cada jugador y anota el minuto en que entra o sale un suplente.',keeper:['1.er tiempo','2.º tiempo']}},
 futsal:{en:{cols:['1st','2nd'],extra:'Shifts',extraW:84,squad:12,caption:'Futsal changes are rolling: tick the half a player starts, then add a mark for every shift on court.',keeper:['1st half','2nd half']},
  es:{cols:['1.º','2.º'],extra:'Turnos',extraW:84,squad:12,caption:'En futsal los cambios son volantes: marca el tiempo en que empieza y suma una raya por cada turno en la cancha.',keeper:['1.er tiempo','2.º tiempo']}},
};
const W={en:{lineup:'lineup',team:'Team',opp:'Opponent',date:'Date, kick-off',formation:'formation',players:'players',time:'Playing time',name:'Name',gk:'Goalkeeper',captain:'Captain',notes:'Notes'},
 es:{lineup:'alineación',team:'Equipo',opp:'Rival',date:'Fecha y hora',formation:'formación',players:'jugadores',time:'Minutos de juego',name:'Nombre',gk:'Portero',captain:'Capitán',notes:'Notas'}};
const LICENCE_ES='Gratis para imprimir y compartir en equipos, clubes y escuelas. Hecho por Futbol Island.';
export const gameWord=(f:SheetFormat,lang:LsLang)=>lang==='es'?(f==='futsal'?'Futsal':`Fútbol ${f.split('v')[0]}`):(f==='futsal'?'Futsal':`${f} soccer`);
const shapeWord=(s:string)=>s==='1-2-1'?'1-2-1 diamond':s;
/** The sheet: header lines, the formation on the field with a write-on line under every position, the playing-time grid, goalkeeper by period and notes. */
export function lineupSheetPrint(f:Formation,lang:LsLang='en',labelOf?:(label:string)=>string):Sheet{
 const fmt=f.format as SheetFormat,{w,h}=LETTER.portrait,T=INK,w_=W[lang],g=GRID[fmt][lang],items:Item[]=[],spots=place(f.lines);
 const head=`${gameWord(fmt,lang)} ${w_.lineup}`;
 items.push({t:'text',x:40,y:62,text:head[0].toUpperCase()+head.slice(1),size:30,fill:T.ink,weight:700},
  {t:'text',x:40,y:90,text:`${shapeWord(f.shape)} ${w_.formation} · ${PLAYERS_PER_TEAM[fmt]} ${w_.players}`,size:15,fill:T.soft});
 [w_.team,w_.opp,w_.date].forEach((lbl,i)=>{const y=44+i*30;items.push({t:'text',x:470,y,text:lbl,size:13,fill:T.soft,weight:700},{t:'line',x1:580,y1:y+3,x2:810,y2:y+3,stroke:T.soft,sw:1});});
 /* the field and the positions */
 const field=fieldItems(fmt,{x:40,y:124,w:420,h:680},{theme:T,sw:2.2});items.push(...field.items);
 const big=fmt==='11v11',r=big?15:18,half=big?34:44;
 spots.forEach((s,i)=>{const [x,y]=field.at(s.x,s.y),label=labelOf?labelOf(s.label):s.label;
  items.push(...dotItems(x,y,{n:s.n,label,keeper:i===0,r,theme:T,size:11}));
  const ly=Math.round(y+r+30);items.push({t:'line',x1:Math.round(x-half),y1:ly,x2:Math.round(x+half),y2:ly,stroke:T.ink,sw:1});});
 /* the playing-time grid */
 const gx=490,gr=810,gy=150;items.push({t:'text',x:gx,y:gy,text:w_.time,size:18,fill:T.ink,weight:700});
 const cap=wrapText(g.caption,48,3);cap.forEach((ln,i)=>items.push({t:'text',x:gx,y:gy+20+i*15,text:ln,size:11,fill:T.soft}));
 const top=gy+30+cap.length*15,colW=36,numW=26,nameW=gr-gx-numW-g.cols.length*colW-g.extraW,rowH=Math.min(34,Math.floor((800-top-22)/g.squad));
 const xs=[gx,gx+numW,gx+numW+nameW,...g.cols.map((_,i)=>gx+numW+nameW+(i+1)*colW)];/* left edges + right edges of each period column */
 const hy=top+16;items.push({t:'text',x:gx+numW/2,y:hy,text:'#',size:12,fill:T.ink,weight:700,anchor:'middle'},{t:'text',x:gx+numW+6,y:hy,text:w_.name,size:12,fill:T.ink,weight:700});
 g.cols.forEach((c,i)=>items.push({t:'text',x:xs[2]+i*colW+colW/2,y:hy,text:c,size:12,fill:T.ink,weight:700,anchor:'middle'}));
 items.push({t:'text',x:gr-g.extraW/2,y:hy,text:g.extra,size:12,fill:T.ink,weight:700,anchor:'middle'});
 const y0=top+22,y1=y0+g.squad*rowH;
 items.push({t:'rect',x:gx,y:y0,w:gr-gx,h:y1-y0,stroke:T.ink,sw:1.4});
 for(let i=1;i<g.squad;i++)items.push({t:'line',x1:gx,y1:y0+i*rowH,x2:gr,y2:y0+i*rowH,stroke:T.soft,sw:.8});
 for(const x of [...xs.slice(1),gr-g.extraW])items.push({t:'line',x1:x,y1:y0,x2:x,y2:y1,stroke:T.soft,sw:.8});
 /* goalkeeper by period, captain, notes */
 let y=840;items.push({t:'text',x:40,y,text:w_.gk,size:15,fill:T.ink,weight:700});
 const kw=Math.min(150,Math.floor(420/g.keeper.length));
 g.keeper.forEach((k,i)=>{const x=40+i*kw;items.push({t:'text',x,y:y+28,text:k,size:12,fill:T.soft},{t:'line',x1:x,y1:y+52,x2:x+kw-14,y2:y+52,stroke:T.soft,sw:1});});
 y+=92;items.push({t:'text',x:40,y,text:w_.captain,size:15,fill:T.ink,weight:700},{t:'line',x1:130,y1:y+3,x2:440,y2:y+3,stroke:T.soft,sw:1});
 items.push({t:'text',x:490,y:840,text:w_.notes,size:15,fill:T.ink,weight:700});
 for(let i=1;i<=6;i++)items.push({t:'line',x1:490,y1:840+i*28,x2:810,y2:840+i*28,stroke:T.soft,sw:1});
 items.push({t:'text',x:40,y:h-30,text:lang==='es'?LICENCE_ES:LICENCE,size:11,fill:T.soft},{t:'text',x:w-40,y:h-30,text:CREDIT,size:13,fill:T.ink,weight:700,anchor:'end'});
 const pos=spots.map(s=>labelOf?labelOf(s.label):s.label).join(', ');
 return {w,h,bg:T.page,title:lang==='es'?`Plantilla de alineación de ${gameWord(fmt,'es').toLowerCase()}: ${shapeWord(f.shape)}`:`${gameWord(fmt,'en')} lineup sheet: ${shapeWord(f.shape)}`,
  desc:lang==='es'?`Una hoja de alineación para imprimir: la ${shapeWord(f.shape)} en una cancha de ${gameWord(fmt,'es').toLowerCase()} con una línea para el nombre bajo cada posición (${pos}), casillas de equipo, rival y fecha, una tabla de minutos para ${g.squad} jugadores, el portero de cada parte y notas.`
   :`A printable lineup sheet: the ${shapeWord(f.shape)} on a ${fmt==='futsal'?'futsal court':`${fmt} field`} with a name line under every position (${pos}), lines for team, opponent and date, a playing-time grid for ${g.squad} players, the goalkeeper for each period and note lines.`,items};
}
export type LsFile={name:string;label:string;note:string;sheet:()=>Sheet};
export type LineupSheetPage={format:SheetFormat;slug:string;path:string;crumb:string;title:string;h1:string;description:string;lead:string;blurb:string;squad:number;
 ages:string;about:string[];subs:string;files:LsFile[]};
const fileName=(f:Formation,lang:LsLang)=>`${lang==='es'?'plantilla-alineacion':'lineup-sheet'}-${f.slug}`;
export const lineupSheetFiles=(fmt:SheetFormat,lang:LsLang='en',labelOf?:(l:string)=>string):LsFile[]=>{
 const def=DEFAULT_FORMATION[fmt],list=[...formationsIn(fmt)].sort((a,b)=>(a.slug===def?-1:b.slug===def?1:0));
 return list.map(f=>({name:fileName(f,lang),label:lang==='es'?`${shapeWord(f.shape)}`:`${shapeWord(f.shape)} formation`,note:f.best,sheet:()=>lineupSheetPrint(f,lang,labelOf)}));
};
const P=(fmt:SheetFormat)=>`${LINEUP_SHEETS_PATH}/${fmt}-lineup-sheet`;
export const LINEUP_SHEET_PAGES:readonly LineupSheetPage[]=[
 {format:'7v7',slug:'7v7-lineup-sheet',path:P('7v7'),crumb:'7v7 lineup sheet',squad:12,ages:'U9 and U10',
  title:'7v7 Soccer Lineup Sheet: Free Printable Lineup Template',h1:'7v7 soccer lineup sheet',
  description:'Free printable 7v7 soccer lineup sheet: the 2-3-1, 3-2-1, 2-2-2 or 3-1-2 on a 7v7 field, with name lines, a grid by quarter and goalkeeper boxes.',
  lead:'This 7v7 lineup sheet is a free one-page template: a 2-3-1 drawn on a 7v7 field with a name line under each of the seven positions, and a playing-time grid for up to 12 players by quarter. Print it, or fill it in online first.',
  blurb:'Seven positions on a 7v7 field, quarters grid for 12 players',
  about:['7v7 is the first game with a goalkeeper and real positions: in the U.S. Soccer small-sided standards, U9 and U10 teams play it. Six field players is enough for a back line, a midfield and a striker, but few enough that every child touches the ball. The sheet starts with the 2-3-1 because it gives two defenders, three midfielders and a striker with a clear job each.',
   'The grid has four columns because many 7v7 leagues play quarters, which makes fair minutes easier: with a squad of nine, every player can play at least three of the four quarters. Leagues that play two halves use the first two columns. The build-out line is drawn on the field, so you can also use the sheet to show where defenders stand at a goal kick.'],
  subs:'Most 7v7 leagues let you substitute as often as you like at stoppages, and players can come back on. That makes equal playing time possible: decide it before the game, write it in the grid, and you only read the sheet on the side line.',files:lineupSheetFiles('7v7')},
 {format:'9v9',slug:'9v9-lineup-sheet',path:P('9v9'),crumb:'9v9 lineup sheet',squad:14,ages:'U11 and U12',
  title:'9v9 Soccer Lineup Sheet: Free Printable Lineup Template',h1:'9v9 soccer lineup sheet',
  description:'Free printable 9v9 soccer lineup sheet: the 3-2-3, 3-3-2 or 2-3-2-1 on a 9v9 field, with name lines, a grid for 14 players and goalkeeper boxes.',
  lead:'This 9v9 lineup sheet is a free one-page template: a 3-2-3 drawn on a 9v9 field with a name line under each of the nine positions, and a playing-time grid for up to 14 players. The other four 9v9 shapes are below, ready to print.',
  blurb:'Nine positions on a 9v9 field, grid for a 14-player squad',
  about:['9v9 is the U11 and U12 game in the U.S. Soccer small-sided standards, and the bridge to the full game: eight field players make three real lines, and offside is called. Rosters get bigger at this age, so the grid has room for 14 names. The sheet starts with the 3-2-3, the shape most 9v9 coaches begin with: three at the back, two in the middle and three up front.',
   'Use one sheet per game and keep them in the kit bag. Over a season they become a record of who played where, which helps when a parent asks, and when you want every player to try more than one line. The other versions on this page draw the 3-3-2, 2-3-2-1, 3-1-3-1 and 4-3-1, so the sheet matches the shape you really play.'],
  subs:'9v9 games are usually two halves of 30 minutes, and most US youth leagues allow unlimited, return substitutions at stoppages. With 14 players and nine places, five sit out at any time: plan the rotation before kick-off so nobody sits twice in a row.',files:lineupSheetFiles('9v9')},
 {format:'11v11',slug:'11v11-lineup-sheet',path:P('11v11'),crumb:'11v11 lineup sheet',squad:18,ages:'U13 and older',
  title:'11v11 Soccer Lineup Sheet: Printable Starting 11 Template',h1:'11v11 soccer lineup sheet',
  description:'Free printable 11v11 lineup sheet: a 4-3-3, 4-4-2, 4-2-3-1 or 3-5-2 on a full field, with name lines and an 18-player grid with on and off minutes.',
  lead:'This 11v11 lineup sheet is a free one-page starting 11 template: a 4-3-3 on a full-size field with a name line under each of the eleven positions, and a squad grid for 18 players with on and off minutes for every substitution.',
  blurb:'Starting 11 on a full field, squad grid for 18 with on/off minutes',
  about:['From U13, teams in the US play 11v11 on a full-size field, with the Laws of the Game as written by IFAB. A bigger squad and longer halves mean more substitutions to track, so this sheet swaps the quarter boxes of the small-sided sheets for an on and off column: write the minute each change happens.',
   'The sheet starts with the 4-3-3, the shape where the numbers 1 to 11 each have an obvious home, and the other versions draw the 4-4-2, 4-2-3-1 and 3-5-2. Hand a copy to the assistant coach and one to the team manager, so the bench and the book agree.'],
  subs:'In the adult game a player who comes off cannot return, and the number of substitutes is limited by the competition. Youth and grassroots soccer may use return substitutions, and most US youth leagues do: check your league’s rules before you plan the minutes.',files:lineupSheetFiles('11v11')},
 {format:'futsal',slug:'futsal-lineup-sheet',path:P('futsal'),crumb:'Futsal lineup sheet',squad:12,ages:'every age',
  title:'Futsal Lineup Sheet: Free Printable Futsal Lineup Template',h1:'Futsal lineup sheet',
  description:'A free printable futsal lineup sheet: the 1-2-1 diamond, 2-2 or 3-1 on a futsal court with name lines, a shift tally for 12 players and goalkeeper boxes.',
  lead:'This futsal lineup sheet is a free one-page template: a 1-2-1 diamond drawn on a futsal court with a name line under the goalkeeper and the four court players, and a grid for 12 players with a tally box for every shift on court.',
  blurb:'Five on a futsal court, shift tally for 12 players',
  about:['Futsal has five players a side, a goalkeeper and four court players, and rolling substitutions: players come off and go back on while the game is running, as often as the coach likes (FIFA Futsal Laws, Law 3). So a futsal lineup is less a fixed eleven than a set of shifts. The grid’s last column is a tally: one mark for each time a player goes on.',
   'The sheet starts with the 1-2-1 diamond (a fixo at the back, two alas and a pivot), the shape most coaches teach first after the simple 2-2. The court is drawn with its rounded penalty areas and both penalty marks, so you can also sketch a kick-in or a corner on the back of the sheet.'],
  subs:'Futsal substitutions are unlimited and on the fly, through the team’s own substitution zone in front of its bench. A shift of a few minutes keeps legs fresh; the tally shows at a glance who has had fewer shifts.',files:lineupSheetFiles('futsal')},
];
export const lineupSheetPage=(slug:string)=>LINEUP_SHEET_PAGES.find(p=>p.slug===slug);
export const lineupSheetPathFor=(fmt:string)=>LINEUP_SHEET_PAGES.find(p=>p.format===fmt)?.path;
export const LINEUP_SHEETS_HUB={path:LINEUP_SHEETS_PATH,crumb:'Lineup sheets',title:'Printable Soccer Lineup Sheets: 7v7, 9v9, 11v11 and Futsal',h1:'Printable soccer lineup sheets',
 description:'Free printable soccer lineup sheets for 7v7, 9v9, 11v11 and futsal: every formation on its field, with name lines and a playing-time grid.',
 lead:'Free soccer lineup sheets to print, one for each game: the formation drawn on the right field, a name line under every position and a playing-time grid sized for the squad.',
 blurb:'Formation, name lines and playing-time grid for each game'};
