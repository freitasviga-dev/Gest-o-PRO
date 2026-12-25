/* ============================================================
   AJUSTES DO PARQUE SORTE CERTA
   Este é o único arquivo que você precisa editar para mudar o
   funcionamento do parque. Depois de alterar, suba só este arquivo
   no GitHub. Os números abaixo aparecem na tela dos jogadores.

   Se você ligar a nuvem (lá embaixo), o painel Bastidores (painel.html)
   também consegue mudar, sem subir arquivo: o retorno dos jogos, as salas
   ao vivo, os duelos entre pessoas, o aviso e a manutenção. O que o painel
   grava vale POR CIMA deste arquivo. Para voltar a valer o que está aqui,
   use "Voltar tudo ao padrão" na aba Jogos do painel.
   ============================================================ */
window.AJUSTES = {

  nomeSite: "Parque Sorte Certa",

  /* Suporte por WhatsApp (só atendimento, o site não recebe pagamentos).
     Número com DDI e DDD, sem espaços. Deixe "" para esconder o botão. */
  whatsapp: "5583996469538",
  mensagemWhatsapp: "Olá! Preciso de ajuda no Parque Sorte Certa.",

  /* TAXA DE RETORNO (RTP) DE CADA JOGO, em %.
     É a parte das moedas apostadas que volta aos jogadores, em média,
     a longo prazo. 95 significa que de cada 100 moedas apostadas, 95
     voltam e 5 ficam com a casa. O valor é o mesmo que aparece na tela
     do jogo e fica entre 50 e 99,5. */
  rtp: {
    mines:      95,
    goal:       95,
    plinko:     97,
    dice:       97,
    hilo:       97,
    roleta:     93.33,
    hotline:    96.97,
    raspadinha: 92,
    foguete:    96,
    bingo:      94,
    moeda:      97,
    mira:       97,
    torre:      96,
    balao:      96,
    fruteira:   94,
    joquempo:   96,
    corrida:    95,
    roda:       96,
    diamantes:  95,
    banqueiro:  96,
    portas:     96,
    vinte:      96,
    ponto:      96,
    duelodados: 96,
    caracara:   96,
    bingao:     96,
    tabuleiro:  96
  },

  /* BANQUEIRO: quanto do valor médio das caixas que sobraram o banqueiro oferece em cada rodada (até 1 = a média).
     Ofertas abaixo de 1 fazem aceitar render menos, em média, do que seguir até o fim. */
  banqueiro: { ofertas: [0.55, 0.75, 0.9] },

  /* DESAFIOS, DUELOS E MESAS (2 a 4 jogadores): o pote é dividido por quem ganha, menos a taxa da mesa.
     Contra robôs vale a taxa de 100 − RTP do próprio jogo (acima). Contra pessoas valem as taxas abaixo.
     Cada categoria tem um valor mínimo e máximo (em moedas), o nível que libera e o passo do controle. Dá para criar outras. */
  mesas: {
    robos: true,
    categorias: [
      { id: "iniciante",     nome: "Iniciante",     emoji: "🥉", min: 40,    max: 400,    nivel: 1,  passo: 10 },
      { id: "intermediario", nome: "Intermediário", emoji: "🥈", min: 400,   max: 5000,   nivel: 10, passo: 50 },
      { id: "epico",         nome: "Épico",         emoji: "🥇", min: 5000,  max: 60000,  nivel: 30, passo: 500 },
      { id: "lendario",      nome: "Lendário",      emoji: "👑", min: 60000, max: 150000, nivel: 50, passo: 1000 }
    ],
    /* % do pote que a mesa fica quando ganha quem CHAMOU o desafio (contra pessoas) */
    taxaPessoas: 4,
    /* % do pote quando ganha quem ACEITOU: menor, para incentivar a aceitar */
    taxaAceite: 2,
    /* XP extra por aceitar um desafio e quantos selos de duelista valem 1 bilhete */
    xpAceite: 15,
    selosBilhete: 5,
    bilhetesDia: 2,
    aceitesXpDia: 10,
    /* quantos segundos o convite fica valendo */
    conviteSeg: 45
  },

  /* SALAS AO VIVO (rodada nova a cada 30 s, o mesmo resultado para todo mundo, tirado de um sorteio público).
     false fecha a sala. Funcionam com ou sem conta; só a contagem de quem está online precisa da nuvem.
     Com a nuvem ligada, o painel também liga e desliga. */
  salas: { vfoguete: true, vroleta: true },

  /* DESAFIOS ENTRE PESSOAS: false deixa só os duelos e mesas contra robôs. O painel também liga e desliga. */
  duelosPessoas: true,

  /* CONTA (só vale com a nuvem ligada):
     "opcional"     o jogador joga como visitante ou cria uma conta (nome e senha);
     "obrigatoria"  quem não tem conta é levado para a tela de entrar. */
  conta: "opcional",

  /* Moedas virtuais: não se compram, não saem e não valem dinheiro. */
  moedasIniciais: 1000,
  apostaMin: 1,

  /* LIMITE DE APOSTA POR RODADA conforme o nível do jogador, em moedas: [nível, limite].
     Entre um ponto e outro o limite sobe aos poucos. A partir de "apostaSemLimite" não há limite. */
  apostaNivel: [[1, 500], [50, 5000], [100, 10000], [200, 25000], [400, 75000], [700, 250000], [1000, 1000000], [1400, 5000000]],
  apostaSemLimite: 1500,

  /* TAXA DE MESA: quanto mais alta a aposta, mais difícil lucrar.
     Cobra uma porcentagem só sobre a parte da aposta que passa de cada valor: [a partir de (moedas), taxa em %].
     Ex.: [1000, 1] cobra 1% sobre o que passar de 1.000 moedas. O prêmio dos jogos não muda. A taxa aparece na tela. */
  taxaMesa: [[1000, 1], [5000, 2], [20000, 3], [100000, 4], [500000, 5]],

  /* Recuperação quando as moedas acabam: quem fica com menos de "abaixoDe" moedas
     pode pegar "valor" moedas a cada "minutos". O tempo só volta a contar quando a pessoa pega. */
  recarga: { valor: 100, abaixoDe: 10, minutos: 15 },

  /* Bilhete comprado com moedas virtuais (limite por dia para ninguém abrir caixa sem parar). */
  bilhete: { compra: true, preco: 500, limiteDia: 8 },

  /* Presente diário: 7 dias seguidos. Uma vez por semana o "escudo" perdoa 1 dia perdido. */
  presenteDiario: [
    { moedas: 200 },
    { moedas: 300 },
    { moedas: 400, bilhetes: 1 },
    { moedas: 500 },
    { moedas: 700, bilhetes: 1 },
    { moedas: 900 },
    { moedas: 1500, bilhetes: 3 }
  ],

  /* Cofrinho: junta moedas enquanto o jogador está fora do parque. */
  cofre: { moedasPorMinuto: 0.5, maximo: 150, minimo: 20 },

  /* Hora dourada: todo dia, entre "inicio" e "fim" (hora do aparelho), o XP é multiplicado. */
  horaDourada: { inicio: 19, fim: 21, xp: 1.5 },

  /* XP em sábado e domingo (2 = dobro). */
  xpFimDeSemana: 2,

  /* EVENTOS: dias de XP extra com nome. Exemplo (tire os /* e *\/ para ligar):
     { id: "natal", nome: "Semana de Natal", inicio: "2026-12-20", fim: "2026-12-27", xp: 2 } */
  eventos: [],

  /* NOVIDADES que aparecem na tela inicial. Exemplo:
     { data: "2026-12-24", titulo: "Jogos novos!", texto: "Chegaram a Torre e o Balão." } */
  novidades: [],

  /* FIGURINHAS NOVAS sem mexer no código. Cada conjunto tem id, nome, emoji e itens [id, emoji, nome, raridade]
     (raridade: comum, raro, epico ou lendario). Com "temp" igual ao id da temporada, o conjunto só sai nas caixas nela.
     Exemplo:
     { id: "verao", nome: "Verão", e: "🏝️", temp: 2, itens: [["coco", "🥥", "Coco gelado", "comum"], ["onda", "🌊", "Onda gigante", "lendario"]] } */
  conteudo: { conjuntos: [] },

  /* Temporada: serve para começar um conjunto de figurinhas de temporada. */
  temporada: { id: 1, nome: "Temporada de Réveillon" },

  /* Bônus de quem abre o parque instalado no celular (uma vez). Coloque o link da loja quando existir. */
  instalar: { moedas: 1000, bilhetes: 3 },
  loja: { url: "" },

  /* Tema que aparece para quem ainda não escolheu outro:
     quermesse, noite, junina ou natal */
  temaPadrao: "quermesse",

  /* Lembrete de pausa, em minutos (0 desliga). O jogador pode mudar. */
  lembreteMinutos: 30,

  /* Recado no topo do lobby. Deixe "" para esconder. */
  aviso: "",

  /* true fecha o parque para manutenção em todas as páginas. */
  manutencao: false,

  /* NUVEM (opcional): contas, ID de suporte, placar, desafios entre pessoas, salas ao vivo e painel.
     Cole aqui a apiKey e a databaseURL do SEU projeto novo no Firebase (passo a passo no LEIA-ME.txt).
     Vazio = o parque funciona normalmente, só neste aparelho, sem contas nem multiplayer entre pessoas.
     A apiKey do Firebase não é segredo (ela aparece no site de qualquer jeito); o que protege os dados
     são as regras de acesso do banco, que você publica pelo painel do Firebase. */
  nuvem: { apiKey: "AIzaSyCDdO11rvXl-wGczRmWPMSLTemssnwnQqQ", databaseURL: "https://sorte-certa-8248c-default-rtdb.firebaseio.com" }
};
