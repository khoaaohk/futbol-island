/**
 * The Brazilian Portuguese glossary (pt-BR pilot, Dec 21 2026; owner brief: natural Brazilian Portuguese, Brazilian football
 * vocabulary, English stays the source of truth: a pt page says exactly what its English page says, rules per the IFAB Laws of the
 * Game, never more). Register: “você”, short sentences for kids 7 to 12, their parents and coaches. Every /pt page uses these words.
 *
 * CHOICES (and why):
 *  - "futebol" for soccer AND football; the US name appears once (“Nos Estados Unidos o futebol se chama soccer”).
 *  - "goleiro" (never "guarda-redes"), "gol" for a goal AND the goal frame (never "golo", never "baliza"), "trave" (post),
 *    "travessão" (crossbar), "campo" / "gramado" (never "relvado"), "time" or "equipe" (never "equipa"), "técnico" / "treinador".
 *  - "lateral" has TWO meanings in Brazil: the fullback (o lateral, lateral-direito / lateral-esquerdo) and the throw-in. Pages say
 *    "arremesso lateral" for the throw-in so the two never clash; "linha lateral" is the touchline.
 *  - Positions: goleiro, zagueiro (center back), lateral, ala (wingback), volante / primeiro volante (defensive midfielder, the 6),
 *    meio-campista central (the 8; "meia" in speech), meia ofensivo (the 10), ponta (winger), centroavante (the 9), atacante (forward).
 *    Team-sheet letters on diagrams: GOL, ZAG, LD / LE, VOL, MC, MEI, PD / PE, CA, AD / AE (lib/i18n/pt/registry.ts).
 *  - Rules: impedimento (offside; "em condição" = onside, "impedido" = offside), pênalti, grande área (penalty area; also "área
 *    penal"), pequena área (goal area), marca do pênalti, meia-lua, escanteio, tiro de meta, tiro livre direto / indireto,
 *    mão na bola, cartão amarelo / vermelho, expulsão, regra do recuo (back-pass rule), acréscimos (stoppage time), prorrogação
 *    (extra time), disputa de pênaltis (shoot-out), saída de bola (kick-off), substituição / reserva, intervalo (half-time).
 *  - Play: drible / driblar, passe em profundidade / enfiada de bola (through ball), tabela (give-and-go), ultrapassagem (overlap),
 *    cruzamento, finalizar, desarme / dar o bote, marcação, gol contra (own goal), 2 contra 1.
 *  - Age groups: Brazil says "sub-10"; the English data keys stay "U10" and are shown as "Sub-10" (components/pt/PtParts.tsx).
 *    Formats stay "7v7", "9v9", "11v11" (the US league names the pages explain), with US rule bodies named as such: "U.S. Soccer (EUA)".
 *  - Units: metric first, the English page's yards after: "9,15 m (10 jardas)"; decimal comma.
 * NEVER (tests/pt-pages.cjs PT_BANNED): European-Portuguese-only words where Brazil uses another, and the Spanish forms a
 * translation from the Spanish pages could leave behind.
 */
export const PT_GLOSSARY={
 'soccer / football':'futebol','ball':'bola','field / pitch':'campo (gramado)','goal (frame and score)':'gol','post':'trave','crossbar':'travessão',
 'goal line':'linha de fundo (linha do gol, between the posts)','touchline':'linha lateral','halfway line':'linha do meio de campo','center circle':'círculo central',
 'penalty area':'grande área','goal area':'pequena área','penalty mark':'marca do pênalti','penalty arc':'meia-lua',
 'referee':'árbitro','assistant referee':'árbitro assistente','Laws of the Game':'Regras do Jogo (IFAB)','team':'time / equipe','coach':'técnico',
 'offside':'impedimento','onside':'em condição','throw-in':'arremesso lateral','goal kick':'tiro de meta','corner kick':'escanteio',
 'free kick':'tiro livre','penalty kick':'pênalti','penalty shoot-out':'disputa de pênaltis','handball':'mão na bola','foul':'falta',
 'yellow card':'cartão amarelo','red card / sending-off':'cartão vermelho / expulsão','back-pass rule':'regra do recuo','substitute':'reserva',
 'stoppage time':'acréscimos','extra time':'prorrogação','half-time':'intervalo','kick-off':'saída de bola',
 'goalkeeper':'goleiro','center back':'zagueiro','fullback':'lateral','wingback':'ala','defensive midfielder':'volante','central midfielder':'meio-campista central',
 'attacking midfielder':'meia ofensivo','winger':'ponta','striker':'centroavante','forward':'atacante',
 'dribble':'drible / driblar','through ball':'passe em profundidade','own goal':'gol contra','two-v-one':'2 contra 1','cross':'cruzamento','overlap':'ultrapassagem',
 'Quick quiz':'Quiz rápido','Coach’s notes':'Notas do técnico','Common mistakes':'Erros comuns','Keep reading':'Continue lendo','Read next':'Leia depois',
} as const;
/** Words a pt-BR page must never contain (tests/pt-pages.cjs): European-Portuguese-only football words, and Spanish leftovers. */
export const PT_BANNED=[/\bguarda-redes\b/i,/\bgolos?\b/i,/\brelvado\b/i,/\bequipas?\b/i,/\bbaliza\b/i,/\bpontap[ée] de canto\b/i,/\bfora de jogo\b/i,
 /\bgrande penalidade\b/i,/\bpenálti\b/i,/\btreinador principal\b/i,/\bfutebolista\b/i,/\bmarcador\b/i,
 /* Spanish leftovers */ /\barquero\b/i,/\bportero\b/i,/\bcancha\b/i,/\bbalón\b/i,/\btarjeta\b/i,/\bpunto penal\b/i,/\bpartido\b/i,/\bjugador\b/i,/\bentrenador\b/i,/\busted\b/i,
 /* register: Brazil says "você"; "tu" forms of Portugal are left out */ /\bvós\b/i] as const;
