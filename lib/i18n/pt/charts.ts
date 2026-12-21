import {SIZES_SEASON} from '@/lib/site/sizes';
import {FAMILY_CHECKED} from '@/lib/site/checked';
import {longDatePt} from './ui';
import type {ChartEs} from '../es/types';
/**
 * The pt-BR size charts of the pilot (Dec 21 2026): the words of lib/site/sizes.ts CHARTS, keyed by slug, tables / rows / sections /
 * FAQ 1:1 with English (tests/pt-pages.cjs). Metric first: centimetres and grams, metres for the fields and goals, with the English
 * page's inches, ounces, yards and feet after. The full-size field uses the IFAB Law 1 metric figures (90-120 m by 45-90 m; 100-110 m
 * by 64-75 m for international matches), the other metric values are the English figures converted (1 yd = 0.9144 m, 1 ft =
 * 0.3048 m, 1 oz = 28.35 g) and rounded. The standards are the US ones the English page cites, and the pages say so.
 */
const LEAGUE=`Normas comuns do futebol de base nos EUA para a temporada ${SIZES_SEASON}; a sua liga pode ser diferente. Revisado em ${longDatePt(FAMILY_CHECKED.sizes)}.`;
export const CHARTS_PT:Readonly<Record<string,ChartEs>>={
 'soccer-ball-size-by-age':{crumb:'Tamanho da bola por idade',blurb:'Que bola comprar: tamanho 3, 4 ou 5 para cada categoria, numa tabela',
  title:'Tamanho da bola de futebol por idade: 3, 4 ou 5 (tabela)',h1:'Tamanho da bola de futebol por idade',
  description:'Que tamanho de bola o seu filho precisa: tamanho 3 até os 8 anos, tamanho 4 dos 9 aos 12 e tamanho 5 a partir dos 13. Tabela por idade, com fontes.',
  lead:'A bola de futebol vem em três tamanhos de jogo. No futebol de base dos EUA, as crianças de até 8 anos usam a bola tamanho 3, as de 9 a 12 anos usam a tamanho 4 e as de 13 anos ou mais usam a tamanho 5, a mesma bola dos adultos.',
  more:'Compre o tamanho com que a categoria do seu filho joga, e não o tamanho a que ele vai chegar. Uma bola grande e pesada demais é mais difícil de controlar e de chutar bem.',
  tables:[
   {title:'Tabela de tamanhos de bola por categoria de idade',head:['Categoria','Idades','Tamanho da bola','Jogo','Fonte'],
    rows:[['Sub-6, sub-7, sub-8','Até 8 anos','Tamanho 3','4v4','USSF, USYS'],['Sub-9, sub-10','9 e 10 anos','Tamanho 4','7v7','USSF, USYS'],['Sub-11, sub-12','11 e 12 anos','Tamanho 4','9v9','USSF, USYS'],['Sub-13 a sub-19','13 anos ou mais','Tamanho 5','11v11','USYS'],['Adultos','','Tamanho 5','11v11','IFAB']],
    note:`USSF = normas de jogos reduzidos da U.S. Soccer. USYS = regras de jogo da US Youth Soccer, dezembro de 2025. IFAB = Regras do Jogo, Regra 2. A AYSO usa os mesmos tamanhos nas divisões de 6U a 19U. ${LEAGUE}`},
   {title:'Qual é o tamanho de cada bola?',intro:'O número do tamanho vem impresso na bola. Se ele apagou, meça em volta da parte do meio com uma fita métrica.',head:['Bola','Circunferência','Peso','Fonte'],
    rows:[['Tamanho 3','58 a 61 cm (23 a 24 pol.)','310 a 340 g (11 a 12 oz)','USYS'],['Tamanho 4','64 a 66 cm (25 a 26 pol.)','310 a 370 g (11 a 13 oz)','USYS'],['Tamanho 5','68 a 70 cm (27 a 28 pol.)','410 a 450 g (14 a 16 oz)','USYS, IFAB'],['Bola de futsal','62 a 64 cm (umas 24,5 a 25 pol.)','400 a 440 g (umas 14 a 15,5 oz)','FIFA']],
    note:'As polegadas e as onças são da Regra 303 da US Youth Soccer; os centímetros e os gramas dos tamanhos 3 e 4 são esses números convertidos e arredondados. O tamanho 5 e a bola de futsal trazem os números das Regras. A AYSO dá pesos um pouco diferentes para os tamanhos 3 e 4.'}],
  sections:[
   {title:'Como escolher a bola certa',items:['Guie-se pela categoria em que o seu filho joga, como sub-10, e não pela altura nem pelo nível dele.','Se o seu filho joga numa categoria acima, use a bola que esse time usa nos jogos.',
    'Confira o número impresso perto da válvula: 3, 4 ou 5.','Para treinar em casa, o tamanho de jogo é a melhor opção. O primeiro toque e o passe mudam com cada tamanho.',
    'Uma bola de futsal não é uma bola de futebol pequena. Ela é mais pesada para o tamanho, feita para quicar pouco e serve só para o futsal.']},
   {title:'Por que as crianças usam uma bola menor',items:['Uma bola menor e mais leve combina com um pé menor, e assim a criança consegue acertar no meio da bola.','As Regras do Jogo permitem que o futebol de base mude o tamanho, o peso e o material da bola.',
    'As normas de jogos reduzidos da U.S. Soccer ajustam a bola ao campo e ao número de jogadores, para que cada criança toque mais na bola.','A FA da Inglaterra usa outras faixas: tamanho 3 até o sub-11, tamanho 4 no sub-12 e no sub-13, e tamanho 5 a partir do sub-14.']}],
  faq:[{q:'Que tamanho de bola uma criança de 7 anos precisa?',a:'Tamanho 3. Nas normas de base dos EUA, todas as categorias até o sub-8 jogam com a bola tamanho 3.'},
   {q:'Que tamanho de bola uma criança de 10 anos precisa?',a:'Tamanho 4. Os times do sub-9 ao sub-12, ou seja, crianças de 9 a 12 anos, usam a tamanho 4 nas normas da U.S. Soccer e da US Youth Soccer.'},
   {q:'Com que idade se usa a bola tamanho 5?',a:'A partir do sub-13 (U13 nos EUA). A tamanho 5 é a bola completa do futebol adulto: de 68 a 70 cm (27 a 28 polegadas) de circunferência.'},
   {q:'A bola tamanho 4 é muito menor que a tamanho 5?',a:'Ela tem uns 5 cm (umas 2 polegadas) a menos de circunferência: de 64 a 66 cm (25 a 26 polegadas) contra 68 a 70 cm (27 a 28). Também é mais leve: de 310 a 370 g (11 a 13 onças) contra 410 a 450 g (14 a 16).'},
   {q:'Qual é o tamanho da bola de futsal?',a:'As Regras do Futsal dão de 62 a 64 cm de circunferência e de 400 a 440 g. Ela é parecida com uma tamanho 4 na largura, mas é mais pesada e feita para quicar menos.'}],
  pictureTitle:'Tamanho da bola de futebol por idade'},

 'soccer-field-size-by-age':{crumb:'Medidas do campo por idade',blurb:'Campo, gol e duração do jogo para 4v4, 7v7, 9v9 e 11v11, numa tabela',
  title:'Medidas do campo de futebol por idade: tabela de base',h1:'Medidas do campo de futebol por idade',
  description:'Medidas do campo de futebol de base por idade: campos de 4v4, 7v7, 9v9 e 11v11 em metros e jardas, tamanho do gol, jogadores e duração, com fontes.',
  lead:'O campo de futebol de base cresce junto com as crianças. Nas normas da U.S. Soccer (EUA), as crianças até o sub-8 jogam 4v4 num campo de uns 27 m (30 jardas) de comprimento, as do sub-10 jogam 7v7 em uns 55 m (60 jardas), as do sub-12 jogam 9v9 em uns 69 m (75 jardas) e, a partir do sub-13, os times jogam 11v11 num campo oficial.',
  more:'As normas dão uma faixa, e não um número só, porque os parques e as escolas têm espaços diferentes. A sua liga escolhe uma medida dentro da faixa.',
  tables:[
   {title:'Tabela de medidas do campo de futebol de base',head:['Categoria','Jogo','Jogadores','Comprimento do campo','Largura do campo','Maior gol','Duração','Bola','Fonte'],
    rows:[['Sub-6, sub-7, sub-8','4v4','4, sem goleiro','23 a 32 m (25 a 35 yd)','14 a 23 m (15 a 25 yd)','1,22 m de altura, 1,83 m de largura (4 x 6 ft)','4 x 10 min','3','USSF'],
     ['Sub-9, sub-10','7v7','7, com goleiro','50 a 59 m (55 a 65 yd)','32 a 41 m (35 a 45 yd)','1,98 m de altura, 5,64 m de largura (6.5 x 18.5 ft)','2 x 25 min','4','USSF'],
     ['Sub-11, sub-12','9v9','9, com goleiro','64 a 73 m (70 a 80 yd)','41 a 50 m (45 a 55 yd)','2,13 m de altura, 6,40 m de largura (7 x 21 ft)','2 x 30 min','4','USSF'],
     ['Sub-13, sub-14','11v11','11, com goleiro','90 a 120 m (100 a 130 yd)','45 a 90 m (50 a 100 yd)','2,44 m de altura, 7,32 m de largura (8 x 24 ft)','2 x 35 min','5','IFAB, USYS'],
     ['Sub-15, sub-16','11v11','11, com goleiro','90 a 120 m (100 a 130 yd)','45 a 90 m (50 a 100 yd)','2,44 m de altura, 7,32 m de largura (8 x 24 ft)','2 x 40 min','5','IFAB, USYS'],
     ['Sub-17 a sub-19','11v11','11, com goleiro','90 a 120 m (100 a 130 yd)','45 a 90 m (50 a 100 yd)','2,44 m de altura, 7,32 m de largura (8 x 24 ft)','2 x 45 min','5','IFAB, USYS']],
    note:`USSF = normas de jogos reduzidos da U.S. Soccer (campo, gol, jogadores, duração). IFAB = Regras do Jogo, Regra 1 (o campo e o gol oficiais). USYS = regras de jogo da US Youth Soccer, dezembro de 2025 (duração e bola a partir do sub-13). A U.S. Soccer recomenda um gol menor que o máximo permitido: 1,98 x 3,66 m (6.5 x 12 ft) no 7v7 e 1,98 x 5,64 m (6.5 x 18.5 ft) no 9v9. ${LEAGUE}`},
   {title:'Marcas do campo oficial (11v11)',intro:'São iguais em todo campo oficial, seja qual for o comprimento ou a largura.',head:['Marca','Medida','Fonte'],
    rows:[['Gol','7,32 m de largura, 2,44 m de altura (8 yd x 8 ft)','IFAB'],['Grande área','16,5 m a partir de cada trave e 16,5 m para dentro do campo (18 yd)','IFAB'],['Pequena área','5,5 m a partir de cada trave e 5,5 m para dentro do campo (6 yd)','IFAB'],
     ['Marca do pênalti','11 m da linha de fundo (12 yd)','IFAB'],['Círculo central','9,15 m de raio (10 yd)','IFAB'],['Arco de canto','1 m de raio (1 yd)','IFAB'],['Jogos internacionais','100 a 110 m de comprimento, 64 a 75 m de largura (110 a 120 yd por 70 a 80 yd)','IFAB']],
    note:'Regras do Jogo, Regra 1. As linhas fazem parte das áreas que marcam, então uma falta em cima da linha da grande área é dentro da grande área.'}],
  sections:[
   {title:'O que muda num campo pequeno',items:['Um campo de 4v4 não tem goleiros nem impedimento.','Um campo de 7v7 tem uma linha de saída em cada metade, no meio do caminho entre a grande área e a linha do meio de campo.',
    'Um campo de 9v9 não tem linha de saída. É uma cópia menor do campo oficial, com impedimento a partir da linha do meio de campo.','A grande área, a pequena área e o círculo central são menores nos campos de 7v7 e 9v9. O diagrama do campo da sua liga tem as medidas exatas.',
    'A FA da Inglaterra usa outros formatos e medidas: 5v5 em uns 37 x 27 m (40 x 30 jardas), 7v7 em uns 55 x 37 m (60 x 40 jardas) e 9v9 em uns 73 x 46 m (80 x 50 jardas).']},
   {title:'Por que as crianças não jogam num campo oficial',items:['Menos jogadores num campo menor quer dizer que cada criança toca mais vezes na bola.','Gols do tamanho do goleiro tornam as defesas possíveis, e assim melhoram tanto o chute quanto o trabalho do goleiro.',
    'As distâncias curtas fazem o jogo ser de passar e se movimentar, e não do chutão mais longo.','As Regras do Jogo permitem que o futebol de base mude o tamanho do campo e dos gols, a duração do jogo e o número de jogadores.']}],
  faq:[{q:'Qual é o tamanho de um campo de 7v7?',a:'Nas normas da U.S. Soccer, de 50 a 59 m (55 a 65 jardas) de comprimento e de 32 a 41 m (35 a 45 jardas) de largura, para times sub-9 e sub-10. O maior gol permitido tem 1,98 m (6.5 pés) de altura e 5,64 m (18.5 pés) de largura.'},
   {q:'Qual é o tamanho de um campo de 9v9?',a:'Nas normas da U.S. Soccer, de 64 a 73 m (70 a 80 jardas) de comprimento e de 41 a 50 m (45 a 55 jardas) de largura, para times sub-11 e sub-12. O maior gol permitido tem 2,13 m (7 pés) de altura e 6,40 m (21 pés) de largura.'},
   {q:'Quais são as medidas de um campo de futebol oficial?',a:'As Regras do Jogo permitem de 90 a 120 m (100 a 130 jardas) de comprimento e de 45 a 90 m (50 a 100 jardas) de largura. Nos jogos internacionais, a faixa é de 100 a 110 m por 64 a 75 m (110 a 120 jardas por 70 a 80 jardas).'},
   {q:'Qual é o tamanho de um campo do sub-8?',a:'Nas normas da U.S. Soccer, os times do sub-6 ao sub-8 jogam 4v4 num campo de 23 a 32 m (25 a 35 jardas) de comprimento e de 14 a 23 m (15 a 25 jardas) de largura, com gols de no máximo 1,22 x 1,83 m (4 por 6 pés).'},
   {q:'Qual é o tamanho de um gol de futebol?',a:'Um gol oficial tem 7,32 m (8 jardas) de largura e 2,44 m (8 pés) de altura. Os gols de base são menores: no máximo 1,22 x 1,83 m (4 x 6 pés) no 4v4, 1,98 x 5,64 m (6.5 x 18.5 pés) no 7v7 e 2,13 x 6,40 m (7 x 21 pés) no 9v9.'}],
  pictureTitle:'Medidas do campo de futebol por idade'},
};
export const CHART_FIELDS_PT={title:'Um campo de 7v7 ao lado de um campo oficial',scenes:[
 {title:'Um campo de 7v7',caption:'Um campo de 7v7 vazio: de 50 a 59 m (55 a 65 jardas) de comprimento. As linhas tracejadas são as duas linhas de saída.'},
 {title:'Um campo oficial de 11v11',caption:'Um campo oficial vazio: de 90 a 120 m (100 a 130 jardas) de comprimento, com a grande área, a pequena área, o círculo central e as marcas do pênalti.'}]} as const;
