import type {QuizQuestion} from '@/lib/site/guideQuiz';
import type {PtPosition,PtRule,PtTerm} from './registry';
/**
 * The pt-BR end-of-guide quizzes (pt-BR pilot, Dec 21 2026): the Spanish recipe (lib/i18n/es/quiz.ts) and its hash, built only
 * from the page's own checked words, with pt-BR question words. `all` is the pilot's own family (the options come from pt pages).
 */
const hash=(s:string)=>{let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h;};
function place(seed:string,q:string,right:string,wrong:readonly string[],explain:string):QuizQuestion{
 const n=wrong.length+1,at=hash(seed+q)%n,options=[...wrong];options.splice(at,0,right);
 if(new Set(options).size!==n)throw new Error(`pt-BR quiz "${q}" (${seed}) has two equal options`);
 return {q,options,correct:at,explain};
}
const far=<T,>(list:readonly T[],i:number):[T,T]=>{const n=list.length,a=Math.round(n/3),b=Math.round(2*n/3);return [list[(i+a)%n],list[(i+b)%n]];};
const firstSentence=(s:string)=>(/^.*?[.!?](\s|$)/.exec(s)?.[0]??s).trim();
const lead=(s:string)=>{const a=firstSentence(s);return a.length>=15?a:(a+' '+firstSentence(s.slice(a.length).trim())).trim();};
const unquote=(s:string)=>s.replace(/^[“"]|[”"]$/g,'').trim();
const cap=(s:string)=>s[0].toUpperCase()+s.slice(1);
const low=(s:string)=>/^\d/.test(s)?s:s[0].toLowerCase()+s.slice(1);
const RULE_ASK=['qual destas é verdade?','qual destas está certa?','qual é a regra de verdade?'] as const;
export function ruleQuizPt(r:PtRule):QuizQuestion[]{
 if(r.mixups.length<3)throw new Error(`pt-BR rule ${r.slug} needs three mix-ups for its quiz`);
 return r.mixups.slice(0,3).map((m,k)=>place(r.slug+k,`${r.name}: ${RULE_ASK[k]}`,lead(m.truth),[unquote(m.said)],m.truth));
}
export function termQuizPt(t:PtTerm,all:readonly PtTerm[]):QuizQuestion[]{
 const i=all.findIndex(x=>x.slug===t.slug),[a,b]=far(all,i),name=low(t.name);
 const out=[place(t.slug,`O que é: ${name}?`,t.short,[a.short,b.short],t.short)];
 if(t.how.length&&t.mistakes.length>=2)out.push(place(t.slug,t.quizHow?.q??`Qual é um bom jeito de fazer (${name})?`,t.how[0],t.mistakes.slice(0,2),t.quizHow?.why??`${t.how[0]} As outras duas são erros comuns.`));
 const other=t.also?.split(', ')[0];
 if(other)out.push(place(t.slug,`Que outro nome tem: ${name}?`,cap(other),[a.name,b.name],`${cap(other)}. ${t.name} também se diz ${t.also}.`));
 else out.push(place(t.slug,`Qual é um erro comum (${name})?`,t.mistakes[t.mistakes.length-1],t.how.slice(1,3),'Essa está na lista de erros comuns. As outras duas são bons hábitos.'));
 return out;
}
export function positionQuizPt(p:PtPosition,all:readonly PtPosition[],suitsOpen:RegExp):QuizQuestion[]{
 const i=all.findIndex(x=>x.slug===p.slug),[a,b]=far(all,i),the=low(p.name),suits=(x:PtPosition)=>cap(x.suits.replace(suitsOpen,'').replace(/\.$/,''));
 return [
  place(p.slug,`Onde joga: ${the}?`,firstSentence(p.where),[firstSentence(a.where),firstSentence(b.where)],p.where),
  place(p.slug,`Para quem é boa a posição: ${the}?`,suits(p),[suits(a),suits(b)],suits(p)+'.'),
  place(p.slug,`Que letras tem na escalação: ${the}?`,p.short,[a.short,b.short],`${p.short} é a abreviação de ${the}.`),
 ];
}
