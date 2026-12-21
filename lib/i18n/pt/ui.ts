/** The pt-BR site words shared by every /pt page (pt-BR pilot, Dec 21 2026; glossary: lib/i18n/pt-glossary.ts). */
const MONTHS=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
/** 2026-11-15 -> 15 de novembro de 2026 (no Date object, as lib/site/checked.ts longDate). */
export function longDatePt(iso:string):string{
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);if(!m)throw new Error(`not an ISO date: ${iso}`);
 return `${Number(m[3])} de ${MONTHS[Number(m[2])-1]} de ${m[1]}`;
}
export const PT_UI={
 home:'Início',playIsland:'Jogue isto na ilha',learnIsland:'Aprenda na ilha',
 guideNames:'Nos Estados Unidos o futebol se chama soccer. Este guia faz parte das lições grátis de futebol do Futbol Island para crianças de 7 a 12 anos.',
 guideFoot:'Futbol Island é um jogo grátis para aprender futebol, para crianças de 7 a 12 anos. Cada ideia desta página é ensinada num campo com jogadores que se movem e depois revisada com um quiz rápido. O jogo está em inglês por enquanto.',
 openPicture:'Abra este diagrama como imagem',lastChecked:'Última revisão',lastUpdated:'Última atualização',howWeCheck:'Como checamos os fatos (em inglês)',
 coachNotes:'Notas do técnico',coachPoint:'Ponto principal',inMatch:'Num jogo',mistakes:'Erros comuns',byAge:'Por idade',
 readNext:'Leia depois',previous:'Anterior',backTo:'Voltar para',
 print:'Imprimir / Salvar como PDF',printHint:(what:string,has='diagrama, passos e pontos principais')=>`Uma ${what} de uma página para levar ao campo: ${has}.`,
 printUrl:'Futbol Island · lições grátis de futebol para crianças',crumbNav:'Caminho de navegação',
 sceneDesc:(format:string,caption:string)=>`Diagrama de ${format==='futsal'?'uma quadra de futsal':`um campo de futebol ${format}`}, visto de cima. O time dourado ataca para cima e o outro time está de verde-escuro. ${caption}`,
} as const;
/** The pt-BR words of the guide quiz (components/site/GuideQuiz.tsx lang="pt"). Kept tiny: GuideQuiz is a client island. */
export const PT_QUIZ={title:'Quiz rápido',yes:'Isso!',notQuite:'Quase.',answerIs:'A resposta é:',again:'Tente de novo',
 cheer:(score:number,total:number)=>score===total?`${score}/${total}! Você já sabe.`:score>=total-1?`${score}/${total}. Quase! Leia a que você errou e tente de novo.`:`${score}/${total}. Leia a página de novo e tente outra vez.`};
