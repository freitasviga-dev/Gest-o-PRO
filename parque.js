/* Parque Sorte Certa · núcleo compartilhado · v2.0.0
   Arquivo gerado; para mudar regras e taxas, edite só o ajustes.js. */
(function () {
'use strict';
/* Parque Sorte Certa · núcleo compartilhado.
   Os ajustes de funcionamento ficam em ajustes.js; aqui não precisa mexer. */
const G = typeof window !== 'undefined' ? window : globalThis;
const DOC = G.document;
const VERSAO = '2.0.0';

const PADRAO = {
  nomeSite: 'Parque Sorte Certa', whatsapp: '', mensagemWhatsapp: 'Olá! Preciso de ajuda no Parque Sorte Certa.',
  rtp: {
    mines: 95, goal: 95, plinko: 97, dice: 97, hilo: 97, roleta: 93.33, hotline: 96.97, raspadinha: 92, foguete: 96, bingo: 94,
    moeda: 97, mira: 97, torre: 96, balao: 96, fruteira: 94, joquempo: 96, corrida: 95, roda: 96, diamantes: 95,
    banqueiro: 96, portas: 96, vinte: 96, ponto: 96, duelodados: 96, caracara: 96, bingao: 96, tabuleiro: 96
  },
  banqueiro: { ofertas: [0.55, 0.75, 0.9] },
  /* salas ao vivo: false fecha a sala (o administrador também pode fechar pelo painel) */
  salas: { vfoguete: true, vroleta: true },
  /* false: ninguém desafia ninguém; os duelos e mesas passam a ser só contra os robôs 🤖 (o administrador também liga e desliga pelo painel) */
  duelosPessoas: true,
  mesas: {
    robos: true,
    categorias: [
      { id: 'iniciante', nome: 'Iniciante', emoji: '🥉', min: 40, max: 400, nivel: 1, passo: 10 },
      { id: 'intermediario', nome: 'Intermediário', emoji: '🥈', min: 400, max: 5000, nivel: 10, passo: 50 },
      { id: 'epico', nome: 'Épico', emoji: '🥇', min: 5000, max: 60000, nivel: 30, passo: 500 },
      { id: 'lendario', nome: 'Lendário', emoji: '👑', min: 60000, max: 150000, nivel: 50, passo: 1000 }
    ],
    taxaPessoas: 4, taxaAceite: 2, xpAceite: 15, selosBilhete: 5, bilhetesDia: 2, aceitesXpDia: 10, conviteSeg: 45
  },
  moedasIniciais: 1000, apostaMin: 1,
  /* limite de aposta por rodada, em moedas, conforme o nível: [nível, limite]. Entre um ponto e outro o limite sobe aos poucos. */
  apostaNivel: [[1, 500], [50, 5000], [100, 10000], [200, 25000], [400, 75000], [700, 250000], [1000, 1000000], [1400, 5000000]],
  /* a partir deste nível não há limite de aposta (0 = sempre há limite) */
  apostaSemLimite: 1500,
  /* taxa de mesa: sobre a parte da aposta acima de cada valor, [a partir de (moedas), taxa em %]. O prêmio dos jogos não muda; a taxa é cobrada à parte. */
  taxaMesa: [[1000, 1], [5000, 2], [20000, 3], [100000, 4], [500000, 5]],
  /* quando as moedas acabam: a cada 'minutos' dá para pegar 'valor' moedas. O tempo só volta a contar quando a pessoa pega. */
  recarga: { valor: 100, abaixoDe: 10, minutos: 15 },
  /* bilhete comprado com moedas virtuais */
  bilhete: { compra: true, preco: 500, limiteDia: 8 },
  presenteDiario: [{ moedas: 200 }, { moedas: 300 }, { moedas: 400, bilhetes: 1 }, { moedas: 500 }, { moedas: 700, bilhetes: 1 }, { moedas: 900 }, { moedas: 1500, bilhetes: 3 }],
  temporada: { id: 1, nome: 'Temporada de Réveillon' },
  temaPadrao: 'quermesse', lembreteMinutos: 30, aviso: '', manutencao: false,
  /* contas e placar: vazio = o parque funciona só neste aparelho */
  nuvem: { apiKey: '', databaseURL: '' },
  /* 'opcional': dá para jogar como visitante; 'obrigatoria': só entra quem tiver conta (vale quando a nuvem está ligada) */
  conta: 'opcional',
  xpFimDeSemana: 2,
  limiteDiarioMinutos: 0,
  /* cofrinho: junta moedas enquanto a pessoa está fora, até o máximo */
  cofre: { moedasPorMinuto: 0.5, maximo: 150, minimo: 20 },
  /* hora dourada: todo dia, neste intervalo (hora do aparelho), o XP é multiplicado */
  horaDourada: { inicio: 19, fim: 21, xp: 1.5 },
  /* eventos: { id, nome, inicio: 'AAAA-MM-DD', fim: 'AAAA-MM-DD', xp: 2, msg } */
  eventos: [],
  /* novidades que aparecem no início: { data: 'AAAA-MM-DD', titulo, texto } */
  novidades: [],
  /* conjuntos extras de figurinhas, sem mexer no código: { id, nome, e, temp: idDaTemporada, itens: [[id, emoji, nome, raridade]] } */
  conteudo: { conjuntos: [] },
  /* bônus da primeira abertura com o app instalado; coloque o link da Play Store em loja.url quando existir */
  instalar: { moedas: 1000, bilhetes: 3 },
  loja: { url: '' }
};
function mesclar(base, extra) {
  for (const k in extra) {
    const v = extra[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) mesclar(base[k], v);
    else base[k] = v;
  }
  return base;
}
const A = mesclar(JSON.parse(JSON.stringify(PADRAO)), G.AJUSTES || {});
const RTP_PADRAO = Object.assign({}, A.rtp);   /* os valores do ajustes.js, antes de qualquer mudança feita pelo painel */

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;
/* Rede de segurança: append, prepend, replaceChildren, before e after escrevem "null", "undefined" ou "false" na tela quando recebem esses valores.
   Aqui eles viram "nada". (Os testes desligam esta rede com window.__semRedeNulos, para achar a causa de verdade.) */
if (DOC && !G.__semRedeNulos) {
  const util = n => n !== null && n !== undefined && n !== false;
  [G.Element, G.DocumentFragment].forEach(C => {
    if (!C) return;
    ['append', 'prepend', 'replaceChildren', 'before', 'after'].forEach(m => {
      const o = C.prototype[m];
      if (typeof o === 'function') C.prototype[m] = function (...nos) { return o.apply(this, nos.filter(util)); };
    });
  });
}
const $ = (s, r) => (r || DOC).querySelector(s);
const $$ = (s, r) => Array.from((r || DOC).querySelectorAll(s));

function h(tag, attrs, ...kids) {
  const e = DOC.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') { for (const sk in v) { if (sk.slice(0, 2) === '--') e.style.setProperty(sk, v[sk]); else e.style[sk] = v[sk]; } }
    else if (k.slice(0, 2) === 'on' && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    e.append(c.nodeType ? c : DOC.createTextNode(String(c)));
  }
  return e;
}

const fmt = {
  moedas(c) { const v = c / 100; return v.toLocaleString('pt-BR', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }); },
  num(n, d = 0) { return Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }); },
  mult(x) { return (x >= 1000 ? Math.round(x).toLocaleString('pt-BR') : x.toFixed(2).replace('.', ',')) + '×'; },
  multT(x) { return (x >= 1000 ? Math.round(x).toLocaleString('pt-BR') : Number(x.toFixed(3)).toLocaleString('pt-BR', { maximumFractionDigits: 3, minimumFractionDigits: x < 100 && Number.isInteger(x * 100) ? 2 : 0 })) + '×'; },
  pctT(x) { return Number(x.toFixed(2)).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%'; },
  pct(x, d = 2) { return x.toFixed(d).replace('.', ',') + '%'; },
  tempo(ms) {
    const s = Math.max(0, Math.floor(ms / 1000)), hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    return hh > 0 ? `${hh}h ${String(mm).padStart(2, '0')}min` : mm > 0 ? `${mm}min ${String(ss).padStart(2, '0')}s` : `${ss}s`;
  },
  compacto(n) { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.', ',') + ' mi' : n >= 1e4 ? Math.round(n / 1e3) + ' mil' : n.toLocaleString('pt-BR'); }
};

/* Relógio do parque: quando a conta está ligada, "hoje" vem da hora do servidor, então mudar a hora do
   aparelho não libera presente, roda ou missão de novo. Sem internet vale a diferença medida da última vez. */
const Tempo = {
  desvio: 0,
  agora() { return Date.now() + Tempo.desvio; },
  /* recebe o cabeçalho Date de uma resposta do servidor */
  medir(cabecalho, t0, t1) {
    const s = cabecalho ? Date.parse(cabecalho) : NaN; if (!isFinite(s)) return;
    const meio = t0 && t1 ? (t0 + t1) / 2 : Date.now();
    const d = s + 500 - meio;   /* o cabeçalho tem precisão de 1 s: fica no meio do segundo */
    Tempo.desvio = Math.abs(d) < 2500 ? 0 : d;
    try { G.localStorage.setItem('psc_desvio', String(Tempo.desvio)); } catch (e) { /* sem armazenamento */ }
  }
};
try { const d = Number(G.localStorage && G.localStorage.getItem('psc_desvio')); if (isFinite(d) && Math.abs(d) < 400 * 24 * 3600000) Tempo.desvio = d; } catch (e) { /* ok */ }
const agoraD = () => new Date(Tempo.agora());

function dia(d) {
  d = d || agoraD();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function semanaId(d) {
  d = d || agoraD();
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn);
  const y = t.getUTCFullYear(), ys = new Date(Date.UTC(y, 0, 1));
  return y + '-S' + String(Math.ceil(((t - ys) / 86400000 + 1) / 7)).padStart(2, '0');
}
function diasEntre(a, b) {
  const pa = a.split('-').map(Number), pb = b.split('-').map(Number);
  return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
}
function msAteAmanha() {
  const n = agoraD(), a = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
  return a - n;
}
/* sábado e domingo: XP em dobro (valor em ajustes.js) */
function fimDeSemana() { const d = agoraD().getDay(); return d === 0 || d === 6; }

const ouvintes = {};
function on(ev, fn) { (ouvintes[ev] = ouvintes[ev] || []).push(fn); return () => { ouvintes[ev] = ouvintes[ev].filter(f => f !== fn); }; }
function emit(ev, d) { (ouvintes[ev] || []).slice().forEach(fn => { try { fn(d); } catch (e) { console.error(e); } }); }

/* RTP de um jogo (0,5 a 0,995), vindo de ajustes.js (ou do painel do administrador, quando a conta está ligada) */
const ALIAS_RTP = { vfoguete: 'foguete', vroleta: 'roleta' };
function rtpDe(jogo) {
  const v = Number(A.rtp[ALIAS_RTP[jogo] || jogo]);
  return clamp((isFinite(v) ? v : 95) / 100, 0.5, 0.995);
}

/* ---------- Limite de aposta por nível e taxa de mesa ---------- */
const LIM_ABS = 1e12;   /* teto técnico, em centavos, para os números nunca perderem precisão */
const PAG_MAX = 4e15;
function arredondar2(v) { if (v < 100) return Math.round(v); const p = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; }
/* limite de aposta (em moedas) de quem está no nível n; Infinity = sem limite */
function apostaMaxDoNivel(n) {
  n = Math.max(1, Math.floor(n) || 1);
  if (A.apostaSemLimite > 0 && n >= A.apostaSemLimite) return Infinity;
  const t = A.apostaNivel;
  if (n <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) {
    if (n <= t[i][0]) { const a = t[i - 1], b = t[i]; return arredondar2(a[1] + (b[1] - a[1]) * (n - a[0]) / (b[0] - a[0])); }
  }
  return t[t.length - 1][1];
}
/* taxa de mesa em centavos para uma aposta em centavos: cada faixa cobra só sobre a parte da aposta que cai dentro dela */
function taxaMesaDe(ap) {
  const t = A.taxaMesa || []; let f = 0;
  for (let i = 0; i < t.length; i++) {
    const de = t[i][0] * 100, ate = i + 1 < t.length ? t[i + 1][0] * 100 : Infinity;
    if (ap > de) f += (Math.min(ap, ate) - de) * t[i][1] / 100;
  }
  return Math.round(f);
}
/* maior aposta (centavos) que cabe no saldo já contando a taxa */
function maxApostaComSaldo(saldo) {
  let lo = 0, hi = Math.max(0, Math.floor(saldo));
  while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (m + taxaMesaDe(m) <= saldo) lo = m; else hi = m - 1; }
  return lo;
}

/* ---------- Sorteio ----------
   Tudo que é sorteado no parque usa crypto.getRandomValues (o gerador
   seguro do navegador). Nenhum resultado depende do saldo do jogador
   nem de qualquer outra coisa além do próprio sorteio. */
const CR = G.crypto || (G.msCrypto);
/* Os números vêm do gerador seguro do navegador, buscados em lotes para ficar rápido. */
const LOTE = new Uint32Array(1024); let posLote = LOTE.length;
function u32() { if (posLote >= LOTE.length) { CR.getRandomValues(LOTE); posLote = 0; } return LOTE[posLote++]; }
function rand() { return ((u32() >>> 5) * 67108864 + (u32() >>> 6)) / 9007199254740992; }
function randInt(n) {
  if (n <= 1) return 0;
  const lim = Math.floor(4294967296 / n) * n;
  let x; do { x = u32(); } while (x >= lim);
  return x % n;
}
const sorteia = arr => arr[randInt(arr.length)];
function embaralha(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function porPeso(itens, pesoDe) {
  let tot = 0; for (const it of itens) tot += pesoDe(it);
  let r = rand() * tot;
  for (const it of itens) { r -= pesoDe(it); if (r < 0) return it; }
  return itens[itens.length - 1];
}
/* Sorteio com semente (usado no Desafio do Dia: mesmo tabuleiro para todo mundo na data) */
function semente(str) {
  let hh = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { hh = Math.imul(hh ^ str.charCodeAt(i), 3432918353); hh = (hh << 13) | (hh >>> 19); }
  hh = Math.imul(hh ^ (hh >>> 16), 2246822507); hh = Math.imul(hh ^ (hh >>> 13), 3266489909); hh = (hh ^ (hh >>> 16)) >>> 0;
  let a = hh;
  const f = function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = n => Math.floor(f() * n);
  return f;
}

/* ---------- SHA-256 e sorteios derivados de uma fonte pública ----------
   Nas salas ao vivo, o resultado vem de uma rodada do drand (fonte pública de aleatoriedade que ninguém controla).
   Todos os jogadores calculam o mesmo número a partir dela, e qualquer pessoa pode conferir. */
const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
function sha256hex(texto) {
  const dados = new TextEncoder().encode(String(texto)), n = dados.length;
  const total = ((n + 9 + 63) >> 6) << 6, buf = new Uint8Array(total);
  buf.set(dados); buf[n] = 0x80;
  const dv = new DataView(buf.buffer); dv.setUint32(total - 8, Math.floor(n * 8 / 4294967296)); dv.setUint32(total - 4, (n * 8) >>> 0);
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), W = new Uint32Array(64);
  const rot = (x, k) => (x >>> k) | (x << (32 - k));
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) { const a = W[i - 15], b = W[i - 2]; W[i] = (W[i - 16] + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + W[i - 7] + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))) >>> 0; }
    let [a, b, c, d, e, f, g, hh] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K256[i] + W[i]) >>> 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += hh;
  }
  return Array.from(H, x => x.toString(16).padStart(8, '0')).join('');
}
/* número entre 0 (inclusive) e 1 (exclusive), com 52 bits, derivado de um texto */
function uDe(texto) { const x = sha256hex(texto); return (parseInt(x.slice(0, 8), 16) * 1048576 + (parseInt(x.slice(8, 16), 16) >>> 12)) / 4503599627370496; }

/* ---------- Matemática dos jogos ----------
   Cada multiplicador é calculado como RTP ÷ probabilidade de acertar,
   com o RTP vindo de ajustes.js. Os multiplicadores dos jogos de rodada contínua
   (Mines, Goal, Hilo, Dice) não são arredondados; só o valor pago é arredondado ao
   centavo mais próximo, o que não favorece nenhum lado. Nos jogos de tabela fixa
   (Plinko, Roleta, Hotline, Bingo) a tabela é arredondada em 2 casas e o retorno
   mostrado na tela é calculado a partir da própria tabela. */
function comb(n, k) { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; }

const PLINKO_BASE = {
  verde:    [18, 3.2, 1.6, 1.3, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.3, 1.6, 3.2, 18],
  amarelo:  [55, 12, 5.6, 3.2, 1.6, 1, 0.7, 0.2, 0.7, 1, 1.6, 3.2, 5.6, 12, 55],
  vermelho: [353, 49, 14, 5.3, 2.1, 0.5, 0.2, 0, 0.2, 0.5, 2.1, 5.3, 14, 49, 353]
};
/* Hotline: anel de 33 casas. A casa 0 é dourada; nas outras, as ímpares são vermelhas e as pares pretas (16 de cada). */
const HOTLINE_N = 33;
const HOTLINE_P = { vermelho: 16 / 33, preto: 16 / 33, dourado: 1 / 33 };
/* baú dourado: [multiplicador de base, chance]. A média de base é exatamente 32; cada valor é ajustado ao RTP configurado. */
const HOTLINE_BAU = [[10, 0.26], [20, 0.29], [30, 0.22], [50, 0.15], [100, 0.07], [250, 0.01]];
const RASPA_SIMBOLOS = [
  { id: 'trevo',    emoji: '🍀', nome: 'Trevo',      mult: 1.5, peso: 40 },
  { id: 'sino',     emoji: '🔔', nome: 'Sino',       mult: 2,   peso: 30 },
  { id: 'balao',    emoji: '🎈', nome: 'Balão',      mult: 3,   peso: 18 },
  { id: 'estrela',  emoji: '⭐', nome: 'Estrela',    mult: 5,   peso: 8 },
  { id: 'coroa',    emoji: '👑', nome: 'Coroa',      mult: 10,  peso: 3 },
  { id: 'diamante', emoji: '💎', nome: 'Diamante',   mult: 20,  peso: 1 },
  { id: 'carrossel',emoji: '🎠', nome: 'Carrossel',  mult: 100, peso: 0.12 },
  { id: 'trofeu',   emoji: '🏆', nome: 'Troféu',     mult: 500, peso: 0.01 }
];
const KENO_BASE = {
  1: [0, 3.76], 2: [0, 1.05, 9], 3: [0, 0, 3.77, 30], 4: [0, 0, 1.24, 9.97, 80], 5: [0, 0, 0, 5.07, 31.85, 200],
  6: [0, 0, 0, 2.04, 12.75, 79.85, 500], 7: [0, 0, 0, 1.08, 5.95, 32.84, 181, 1000],
  8: [0, 0, 0, 0, 3.57, 18.37, 94.51, 486, 2500], 9: [0, 0, 0, 0, 1.92, 9.25, 44.59, 215, 1037, 5000],
  10: [0, 0, 0, 0, 1.11, 5.07, 23.13, 105, 481, 2193, 10000]
};

/* ---------- Jogos da versão 2 ---------- */
const MOEDA_MAX = 10;
const TORRE_NIVEIS = {
  facil:   { nome: 'Fácil',   n: 4, k: 1, andares: 10 },
  medio:   { nome: 'Médio',   n: 3, k: 1, andares: 9 },
  dificil: { nome: 'Difícil', n: 2, k: 1, andares: 8 },
  extremo: { nome: 'Extremo', n: 3, k: 2, andares: 6 }
};
const BALAO_NIVEIS = { curto: { nome: 'Curto', N: 10 }, normal: { nome: 'Normal', N: 25 }, longo: { nome: 'Longo', N: 100 } };
const FRUTEIRA_SIMBOLOS = [
  { id: 'cereja',   emoji: '🍒', nome: 'Cereja',   mult: 1.5, peso: 50 },
  { id: 'limao',    emoji: '🍋', nome: 'Limão',    mult: 2,   peso: 38 },
  { id: 'laranja',  emoji: '🍊', nome: 'Laranja',  mult: 3,   peso: 26 },
  { id: 'uva',      emoji: '🍇', nome: 'Uva',      mult: 5,   peso: 16 },
  { id: 'sino',     emoji: '🔔', nome: 'Sino',     mult: 10,  peso: 8 },
  { id: 'estrela',  emoji: '⭐', nome: 'Estrela',  mult: 25,  peso: 3.5 },
  { id: 'sete',     emoji: '7️⃣', nome: 'Sete',     mult: 100, peso: 0.8 },
  { id: 'diamante', emoji: '💎', nome: 'Diamante', mult: 500, peso: 0.07 }
];
const CORRIDA = [
  { nome: 'Trovão',  cor: '#F0432F', p: 0.36 }, { nome: 'Faísca', cor: '#FFB81F', p: 0.24 }, { nome: 'Pipoca', cor: '#12B886', p: 0.16 },
  { nome: 'Cometa',  cor: '#3FB8E8', p: 0.11 }, { nome: 'Jabuti', cor: '#7B5CFF', p: 0.08 }, { nome: 'Sorvete', cor: '#FF7EB6', p: 0.05 }
];
/* Roda da Fortuna: [multiplicador, quantas fatias]. A soma de cada roda dá o retorno de 96%; o ajuste fino ao RTP configurado é feito na tabela. */
const RODA_BASE = {
  suave:   { nome: 'Suave',   seg: [[0, 8], [1.5, 10], [3, 1], [1.2, 1]] },
  normal:  { nome: 'Normal',  seg: [[0, 13], [1.5, 8], [2, 5], [1.2, 2], [1.4, 1], [3, 1]] },
  alto:    { nome: 'Alto',    seg: [[0, 37], [5, 1], [10.4, 1], [23, 1]] },
  extremo: { nome: 'Extremo', seg: [[0, 49], [48, 1]] }
};
/* Diamantes: 5 gemas de 7 cores. c = quantas das 16.807 combinações caem em cada categoria. */
const DIAM_CATS = [
  { id: 'nada',     nome: 'Todas diferentes', c: 2520, base: 0 },
  { id: 'par',      nome: 'Um par',           c: 8400, base: 0 },
  { id: 'doispares', nome: 'Dois pares',      c: 3150, base: 2 },
  { id: 'trinca',   nome: 'Trinca',           c: 2100, base: 3 },
  { id: 'full',     nome: 'Full house',       c: 420,  base: 4 },
  { id: 'quadra',   nome: 'Quadra',           c: 210,  base: 5 },
  { id: 'quinteto', nome: 'Cinco iguais',     c: 7,    base: 50 }
];
const FOGUETE_VIVO_MAX = 100;

const r3 = x => Math.round((x + Number.EPSILON) * 1000) / 1000;
/* Ajuste fino das tabelas fixas: depois de arredondar, mexe de centavo em centavo (em pares
   simétricos quando existe espelho) até o retorno da tabela chegar a 0,02 ponto do alvo. */
function afinar(t, p, alvo, espelho) {
  const calc = () => t.reduce((s, m, i) => s + m * p[i], 0);
  let eff = calc();
  for (let it = 0; it < 80 && Math.abs(alvo - eff) > 0.0002; it++) {
    let melhor = null, erro = Math.abs(alvo - eff);
    for (let i = 0; i < t.length; i++) {
      if (!t[i] || t[i] >= 100) continue;
      const j = espelho ? espelho(i) : i; if (j < i) continue;
      const peso = j === i ? p[i] : p[i] + p[j];
      for (const d of [-0.01, 0.01]) {
        const nv = r2(t[i] + d); if (nv <= 0) continue;
        const e2 = eff + (nv - t[i]) * peso;
        if (Math.abs(alvo - e2) < erro - 1e-12) { erro = Math.abs(alvo - e2); melhor = [i, j, nv, e2]; }
      }
    }
    if (!melhor) break;
    t[melhor[0]] = melhor[2]; t[melhor[1]] = melhor[2]; eff = melhor[3];
  }
  return t;
}

const MAT = {
  comb,
  /* Mines: 25 casas, M minas. Chance de abrir g gemas seguidas = Π (25-M-i)/(25-i) */
  minesMult(minas, gemas, rtp) {
    if (gemas <= 0) return 1;
    let p = 1; for (let i = 0; i < gemas; i++) p *= (25 - minas - i) / (25 - i);
    return rtp / p;
  },
  /* Goal: uma bomba por coluna; chance de passar uma coluna = (linhas-1)/linhas */
  goalMult(linhas, passos, rtp) {
    if (passos <= 0) return 1;
    return rtp / Math.pow((linhas - 1) / linhas, passos);
  },
  /* Hilo: 13 valores (2 a A=14). "Alta" vale para carta igual ou maior; "Baixa", igual ou menor. */
  hiloProb(rank) { return { alta: (15 - rank) / 13, baixa: (rank - 1) / 13 }; },
  hiloMult(p, rtp) { return p >= 0.9999 ? null : rtp / p; },
  /* multiplicador acumulado depois de uma sequência de acertos: o retorno é aplicado uma vez só,
     então a cadeia inteira devolve exatamente o RTP, não importa quantas cartas */
  hiloTotal(ps, rtp) { let q = 1; for (const p of ps) q *= p; return ps.length ? rtp / q : 1; },
  /* Dice: resultado de 0,00 a 99,99 (10 000 possibilidades) */
  diceMult(chance, rtp) { return rtp * 100 / chance; },
  diceChanceMax(rtp) { return Math.floor(rtp * 100 / 1.10 * 100) / 100; },
  diceVence(n, chance, tipo) {
    const c = Math.round(chance * 100);
    return tipo === 'abaixo' ? n < c : n >= 10000 - c;
  },
  diceLimite(chance, tipo) { return tipo === 'abaixo' ? chance : (10000 - Math.round(chance * 100) - 1) / 100; },
  /* Plinko: 14 fileiras, 15 casas, cada quique é 50% para cada lado */
  plinkoTabela(cor, rtp) {
    const t = PLINKO_BASE[cor].map(m => r2(m * rtp / 0.97));
    return afinar(t, t.map((_, k) => comb(14, k) / 16384), rtp, k => 14 - k);
  },
  plinkoRtp(tab) { let s = 0; for (let k = 0; k <= 14; k++) s += comb(14, k) / 16384 * tab[k]; return s; },
  plinkoProb(k) { return comb(14, k) / 16384; },
  /* Roleta Imperial: 15 casas (0 verde, 7 vermelhas, 7 pretas) */
  roletaPag(rtp) { const s = rtp / (14 / 15); return { vermelho: r3(2 * s), preto: r3(2 * s), verde: r3(14 * s) }; },
  roletaRtp(pag) { return { cor: pag.vermelho * 7 / 15, verde: pag.verde / 15 }; },
  /* Hotline */
  hotlineP: HOTLINE_P, hotlineN: HOTLINE_N, hotlineBauBase: HOTLINE_BAU,
  hotlineCor(i) { return i === 0 ? 'dourado' : (i % 2 === 1 ? 'vermelho' : 'preto'); },
  /* vermelho e preto pagam RTP ÷ chance; o dourado paga o que o baú sorteia (tabela abaixo) */
  hotlinePag(cor, rtp) { return cor === 'dourado' ? null : r3(rtp / HOTLINE_P[cor]); },
  hotlineBau(rtp) {
    const t = HOTLINE_BAU.map(b => r2(b[0] * rtp * HOTLINE_N / 32)), p = HOTLINE_BAU.map(b => b[1]);
    afinar(t, p, rtp * HOTLINE_N, null);
    return HOTLINE_BAU.map((b, i) => ({ mult: t[i], p: b[1] }));
  },
  hotlineBauRtp(tab) { return HOTLINE_P.dourado * tab.reduce((s, x) => s + x.p * x.mult, 0); },
  hotlineRtp(cor, rtp) { return cor === 'dourado' ? MAT.hotlineBauRtp(MAT.hotlineBau(rtp)) : HOTLINE_P[cor] * MAT.hotlinePag(cor, rtp); },
  /* Foguete: ponto de explosão. Com probabilidade (1 - RTP) explode já em 1,00×. */
  fogueteExplosao(u, rtp) {
    const x = rtp / (1 - u);
    return x < 1 ? 1 : Math.min(Math.floor(x * 100) / 100, 100000);
  },
  /* Raspadinha: 3 símbolos iguais ganham o prêmio do símbolo. A chance de ganhar
     é ajustada para o RTP configurado. */
  raspaSimbolos: RASPA_SIMBOLOS,
  raspaTabela(rtp) {
    let sp = 0, sm = 0;
    for (const s of RASPA_SIMBOLOS) { sp += s.peso; sm += s.peso * s.mult; }
    const pGanhar = rtp / (sm / sp);
    return { pGanhar, itens: RASPA_SIMBOLOS.map(s => ({ ...s, p: pGanhar * s.peso / sp })) };
  },
  raspaRtp(tab) { let s = 0; for (const i of tab.itens) s += i.p * i.mult; return s; },
  /* Bingo (60 bolas, 15 sorteadas, 1 a 10 números escolhidos: a mesma chance de 25% de cada número ser sorteado) */
  kenoProb(k, h) { return comb(15, h) * comb(45, k - h) / comb(60, k); },
  kenoTabela(k, rtp) {
    const base = KENO_BASE[k]; let b = 0;
    for (let h = 0; h <= k; h++) b += MAT.kenoProb(k, h) * base[h];
    const f = rtp / b;
    const t = base.map(m => (m ? (m * f < 100 ? r2(m * f) : Math.round(m * f)) : 0));
    return afinar(t, t.map((_, h) => MAT.kenoProb(k, h)), rtp, null);
  },
  kenoRtp(k, tab) { let s = 0; for (let h = 0; h <= k; h++) s += MAT.kenoProb(k, h) * tab[h]; return s; },
  /* retorno que aparece na tela: calculado a partir das tabelas que realmente pagam */
  rtpEfetivo(id, rtp) {
    switch (id) {
      case 'plinko': return ['verde', 'amarelo', 'vermelho'].reduce((s, c) => s + MAT.plinkoRtp(MAT.plinkoTabela(c, rtp)), 0) / 3;
      case 'roleta': { const p = MAT.roletaPag(rtp); return (p.vermelho * 7 / 15 + p.preto * 7 / 15 + p.verde / 15) / 3; }
      case 'hotline': return ['vermelho', 'preto', 'dourado'].reduce((s, c) => s + MAT.hotlineRtp(c, rtp), 0) / 3;
      case 'bingo': { let s = 0; for (let k = 1; k <= 10; k++) s += MAT.kenoRtp(k, MAT.kenoTabela(k, rtp)); return s / 10; }
      case 'joquempo': { const p = MAT.joquempoPag(rtp); return (p.vitoria + p.empate) / 3; }
      case 'corrida': return CORRIDA.reduce((t, c, i) => t + c.p * MAT.corridaPag(i, rtp), 0) / CORRIDA.length;
      case 'roda': return Object.keys(RODA_BASE).reduce((t, n) => t + MAT.rodaRtp(MAT.rodaTabela(n, rtp)), 0) / 4;
      case 'diamantes': return MAT.diamRtp(MAT.diamTabela(rtp));
      default: return rtp;
    }
  }
};

/* ----- métodos dos jogos novos ----- */
Object.assign(MAT, {
  MOEDA_MAX, TORRE_NIVEIS, BALAO_NIVEIS, FRUTEIRA_SIMBOLOS, CORRIDA, RODA_BASE, DIAM_CATS, FOGUETE_VIVO_MAX,
  /* Moeda: cada cara ou coroa é 50%. Depois de k acertos o multiplicador é RTP × 2^k, então sair em qualquer ponto devolve o RTP. */
  moedaMult(k, rtp) { return k <= 0 ? 1 : rtp * Math.pow(2, k); },
  /* Mira: o resultado segue a mesma distribuição do Foguete; ganha quem escolheu um alvo igual ou menor que o resultado. */
  miraProb(alvo, rtp) { return Math.min(1, rtp / alvo); },
  /* Torre: em cada andar há n casas e k armadilhas. */
  torreP(nivel) { const t = TORRE_NIVEIS[nivel]; return (t.n - t.k) / t.n; },
  torreMult(nivel, andares, rtp) { return andares <= 0 ? 1 : rtp / Math.pow(MAT.torreP(nivel), andares); },
  /* Balão: o balão estoura numa bombeada sorteada de 1 a N (todas com a mesma chance). Sobreviver a i bombeadas tem chance (N−i)/N. */
  balaoMult(N, i, rtp) { return i <= 0 ? 1 : rtp * N / (N - i); },
  /* Fruteira: igual à Raspadinha. A chance de ganhar é ajustada ao RTP, e cada símbolo tem seu peso. */
  fruteiraTabela(rtp) {
    let sp = 0, sm = 0;
    for (const s of FRUTEIRA_SIMBOLOS) { sp += s.peso; sm += s.peso * s.mult; }
    const pGanhar = rtp / (sm / sp);
    return { pGanhar, itens: FRUTEIRA_SIMBOLOS.map(s => ({ ...s, p: pGanhar * s.peso / sp })) };
  },
  fruteiraRtp(tab) { let t = 0; for (const i of tab.itens) t += i.p * i.mult; return t; },
  /* Joquempô: pedra, papel e tesoura contra o robô. Empate devolve a aposta (ou metade, se o RTP for menor que 2/3). */
  joquempoPag(rtp) { const D = rtp >= 2 / 3 ? 1 : 0.5; return { vitoria: r3(3 * rtp - D), empate: D }; },
  /* Corrida: seis competidores com chances diferentes; o prêmio é RTP ÷ chance. */
  corridaPag(i, rtp) { return r3(rtp / CORRIDA[i].p); },
  /* Roda da Fortuna */
  rodaTabela(nivel, rtp) {
    const base = RODA_BASE[nivel], n = base.seg.reduce((t, s) => t + s[1], 0);
    let eb = 0; base.seg.forEach(s => { eb += s[0] * s[1]; }); eb /= n;
    const f = rtp / eb, premios = [], zeros = [];
    base.seg.forEach(s => { for (let k = 0; k < s[1]; k++) (s[0] ? premios : zeros).push(s[0] ? r2(s[0] * f) : 0); });
    /* espalha os prêmios pela roda, sempre com fatias vazias entre eles */
    const t = new Array(n).fill(0), pass = n / premios.length;
    premios.forEach((m, k) => { t[Math.min(n - 1, Math.floor(k * pass + pass / 2))] = m; });
    afinar(t, t.map(() => 1 / n), rtp, null);
    return t;
  },
  rodaRtp(tab) { return tab.reduce((t, m) => t + m, 0) / tab.length; },
  /* Diamantes */
  diamTabela(rtp) {
    const tot = 16807, p = DIAM_CATS.map(c => c.c / tot);
    let eb = 0; DIAM_CATS.forEach((c, i) => { eb += p[i] * c.base; });
    const f = rtp / eb, t = DIAM_CATS.map(c => (c.base ? r2(c.base * f) : 0));
    afinar(t, p, rtp, null);
    return DIAM_CATS.map((c, i) => ({ ...c, p: p[i], mult: t[i] }));
  },
  diamRtp(tab) { return tab.reduce((t, c) => t + c.p * c.mult, 0); },
  diamClasse(gemas) {
    const cont = {}; gemas.forEach(g => { cont[g] = (cont[g] || 0) + 1; });
    const v = Object.values(cont).sort((a, b) => b - a).join('');
    return { 5: 'quinteto', 41: 'quadra', 32: 'full', 311: 'trinca', 221: 'doispares', 2111: 'par', 11111: 'nada' }[v];
  },
  /* Foguete ao vivo: o foguete sai sozinho no teto de 100× (quem não retirou antes recebe os 100×), o que não muda o retorno de ninguém. */
  fogueteVivo(u, rtp) { return Math.min(MAT.fogueteExplosao(u, rtp), FOGUETE_VIVO_MAX); }
});

/* ---------- Sorteios de cada jogo ----------
   Todos os jogos chamam estas funções. Nenhuma delas olha para o saldo,
   para o histórico ou para quem está jogando. */
const SORT = {
  mines(minas) {
    const pos = embaralha(Array.from({ length: 25 }, (_, i) => i)), m = new Array(25).fill(false);
    for (let i = 0; i < minas; i++) m[pos[i]] = true;
    return m;
  },
  goal(linhas, colunas) { return Array.from({ length: colunas }, () => randInt(linhas)); },
  plinko() { const caminho = []; let k = 0; for (let i = 0; i < 14; i++) { const d = randInt(2); caminho.push(d); k += d; } return { k, caminho }; },
  dice() { return randInt(10000); },
  hiloCarta() { return 2 + randInt(13); },
  roleta() { return randInt(15); },
  roletaCor(i) { return i === 0 ? 'verde' : (i % 2 === 1 ? 'vermelho' : 'preto'); },
  /* Hotline: a casa do anel onde a fita para (0 a 32). Cada casa tem a mesma chance. */
  hotline() { return randInt(33); },
  /* o que o baú dourado guarda: posição na tabela MAT.hotlineBau */
  hotlineBau(rtp) { const tab = MAT.hotlineBau(rtp); return porPeso(tab.map((x, i) => i), i => tab[i].p); },
  foguete(rtp) { return MAT.fogueteExplosao(rand(), rtp); },
  bingo() { return embaralha(Array.from({ length: 60 }, (_, i) => i + 1)).slice(0, 15); },
  raspa(rtp) {
    const tab = MAT.raspaTabela(rtp), u = rand(); let acc = 0, ganho = null;
    for (const it of tab.itens) { acc += it.p; if (u < acc) { ganho = it; break; } }
    const ids = RASPA_SIMBOLOS.map(s => s.id);
    for (;;) {
      const cels = new Array(9), cont = {};
      let ok = true, pos = embaralha([0, 1, 2, 3, 4, 5, 6, 7, 8]), resto = pos;
      if (ganho) { pos.slice(0, 3).forEach(p => { cels[p] = ganho.id; }); cont[ganho.id] = 3; resto = pos.slice(3); }
      for (const p of resto) {
        const s = sorteia(ids);
        if ((cont[s] || 0) >= 2) { ok = false; break; }
        cont[s] = (cont[s] || 0) + 1; cels[p] = s;
      }
      if (ok) return { ganho, cels };
    }
  },

  /* ----- jogos da versão 2 ----- */
  moeda() { return randInt(2); },
  mira(rtp) { return MAT.fogueteExplosao(rand(), rtp); },
  /* Torre: para cada andar, quais casas têm armadilha */
  torre(nivel) {
    const t = TORRE_NIVEIS[nivel];
    return Array.from({ length: t.andares }, () => { const pos = embaralha(Array.from({ length: t.n }, (_, i) => i)); return pos.slice(0, t.k).sort((a, b) => a - b); });
  },
  /* Balão: em qual bombeada ele estoura (1 a N) */
  balao(N) { return 1 + randInt(N); },
  fruteira(rtp) {
    const tab = MAT.fruteiraTabela(rtp), u = rand(); let acc = 0, ganho = null;
    for (const it of tab.itens) { acc += it.p; if (u < acc) { ganho = it; break; } }
    const ids = FRUTEIRA_SIMBOLOS.map(x => x.id);
    if (ganho) return { ganho, rolos: [ganho.id, ganho.id, ganho.id] };
    for (;;) { const r = [sorteia(ids), sorteia(ids), sorteia(ids)]; if (!(r[0] === r[1] && r[1] === r[2])) return { ganho: null, rolos: r }; }
  },
  joquempo() { return randInt(3); },
  /* Corrida: quem vence segue a chance de cada um; os outros chegam em ordem aleatória */
  corrida() {
    const venc = porPeso(CORRIDA.map((c, i) => i), i => CORRIDA[i].p);
    const resto = embaralha(CORRIDA.map((c, i) => i).filter(i => i !== venc));
    return { vencedor: venc, ordem: [venc].concat(resto) };
  },
  roda(nivel, rtp) { const tab = MAT.rodaTabela(nivel, rtp), i = randInt(tab.length); return { tab, i, mult: tab[i] }; },
  diamantes() { const g = Array.from({ length: 5 }, () => randInt(7)); return { gemas: g, classe: MAT.diamClasse(g) }; }
};

/* ---------- Matemática dos jogos de decisão, duelos e mesas ----------
   Tudo que aparece na tela (prêmios, chances, retorno) sai das contas abaixo, e tools/test_mesa.js confere cada uma
   por enumeração exata ou por milhões de simulações. As funções de mesa recebem "r", um gerador com r.f() (0 a 1) e r.int(n):
   contra robôs ele vem do gerador seguro do navegador; contra pessoas vem de uma fonte pública de aleatoriedade, igual para todos. */
const R_LOCAL = { f: rand, int: randInt };
const R_SEMENTE = texto => { const g = semente(String(texto)); return { f: g, int: g.int }; };
const media = a => { let s = 0; for (const v of a) s += v; return a.length ? s / a.length : 0; };
const c2 = x => Math.round(x * 100) / 100;

/* ----- Banqueiro: 10 caixas, a média dos valores é o retorno ----- */
const BANQ_BASE = [0, 0, 0, 0.1, 0.2, 0.5, 0.8, 1, 2];
const BANQ_ABRE = [3, 3, 2];   /* caixas abertas antes de cada oferta: sobram 7, 4 e 2 caixas em jogo */

/* ----- Vinte e Um: baralho sem fim (cada carta tem a mesma chance), a casa para em qualquer 17 ----- */
const CARTA_VAL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 10, 10];
const BJ_P = (() => { const p = new Array(11).fill(0); for (const v of CARTA_VAL) p[v] += 1 / 13; return p; })();
const bjSoma = (t, a) => (a && t + 10 <= 21 ? t + 10 : t);
const _bjCasaMemo = new Map();
function bjCasa(t, a, n) {   /* chance de a casa terminar em 17, 18, 19, 20, 21, blackjack (índice 5) ou estourar (índice 6) */
  const k = t * 1000 + (a ? 500 : 0) + n; let o = _bjCasaMemo.get(k); if (o) return o;
  const s = bjSoma(t, a);
  if (n === 2 && s === 21) o = [0, 0, 0, 0, 0, 1, 0];
  else if (s > 21) o = [0, 0, 0, 0, 0, 0, 1];
  else if (s >= 17) { o = [0, 0, 0, 0, 0, 0, 0]; o[s - 17] = 1; }
  else { o = [0, 0, 0, 0, 0, 0, 0]; for (let v = 1; v <= 10; v++) { const q = bjCasa(t + v, a || v === 1, n + 1); for (let i = 0; i < 7; i++) o[i] += BJ_P[v] * q[i]; } }
  _bjCasaMemo.set(k, o); return o;
}
function bjParar(s, D, g) { let ev = D[6] * g; for (let d = 17; d <= 21; d++) { const p = D[d - 17]; if (d < s) ev += p * g; else if (d === s) ev += p; } return ev; }
function bjValor(t, a, D, g, memo) {
  const k = t * 2 + (a ? 1 : 0); if (memo.has(k)) return memo.get(k);
  const s = bjSoma(t, a); let v;
  if (s > 21) v = 0;
  else { const parar = bjParar(s, D, g); if (s === 21) v = parar; else { let pedir = 0; for (let c = 1; c <= 10; c++) pedir += BJ_P[c] * bjValor(t + c, a || c === 1, D, g, memo); v = Math.max(parar, pedir); } }
  memo.set(k, v); return v;
}
const bjBlack = g => 1 + 1.5 * (g - 1);
function bjRtp(g) {
  let tot = 0;
  for (let u = 1; u <= 10; u++) {
    const D = bjCasa(u, u === 1, 1), memo = new Map();
    for (let c1 = 1; c1 <= 10; c1++) for (let c2_ = 1; c2_ <= 10; c2_++) {
      const t = c1 + c2_, a = c1 === 1 || c2_ === 1, natural = a && t === 11;
      tot += BJ_P[u] * BJ_P[c1] * BJ_P[c2_] * (natural ? D[5] + (1 - D[5]) * bjBlack(g) : bjValor(t, a, D, g, memo));
    }
  }
  return tot;
}
const _bjCache = new Map();
function bjTabela(rtp) {   /* g = quanto paga uma vitória (com a aposta); resolve g para que a melhor jogada devolva exatamente o RTP */
  const k = Math.round(rtp * 1e6); if (_bjCache.has(k)) return _bjCache.get(k);
  let lo = 0.5, hi = 2.6;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (bjRtp(m) < rtp) lo = m; else hi = m; }
  const g = (lo + hi) / 2, o = { g, bj: bjBlack(g), rtp: bjRtp(g) }; _bjCache.set(k, o); return o;
}
/* o que cada jogada vale agora (em múltiplos da aposta), para a dica; "t" soma com ás valendo 1, "a" diz se há ás */
function bjAnalise(t, a, up, g) {
  const D = bjCasa(up, up === 1, 1), s = bjSoma(t, a), memo = new Map(); let pedir = 0;
  for (let c = 1; c <= 10; c++) pedir += BJ_P[c] * bjValor(t + c, a || c === 1, D, g, memo);
  let estoura = 0; for (let c = 1; c <= 10; c++) if (bjSoma(t + c, a || c === 1) > 21) estoura += BJ_P[c];
  return { parar: bjParar(s, D, g), pedir, estoura };
}

/* ----- Dados do Ponto (passe e não passe) ----- */
const PONTO_P = { passe: { v: 244 / 495, e: 0 }, contra: { v: 949 / 1980, e: 1 / 36 } };
const PONTO_ODDS = [0, 0, 1 / 36, 2 / 36, 3 / 36, 4 / 36, 5 / 36, 6 / 36, 5 / 36, 4 / 36, 3 / 36, 2 / 36, 1 / 36];

/* ----- Mesas: cada assento tem a mesma chance, então cada um fica com 1/n do pote ----- */
const NAIPES_ORD = ['♣', '♦', '♥', '♠'];
const TAB = { fim: 19, saltos: { 2: 9, 5: 12, 8: 15, 11: 3, 14: 6, 17: 10 } };

Object.assign(MAT, {
  BANQ_ABRE, CARTA_VAL, NAIPES_ORD, TAB, R_LOCAL, R_SEMENTE,
  /* Banqueiro */
  banqueiroValores(rtp) {
    const k = rtp / 0.96, base = BANQ_BASE.map(v => c2(v * k)), topo = c2(10 * rtp - base.reduce((s, v) => s + v, 0));
    return base.concat(Math.max(topo, 2.5)).sort((a, b) => a - b);
  },
  banqueiroOferta(restantes, f) { return Math.floor(media(restantes) * clamp(f, 0.3, 1) * 100) / 100; },
  /* melhor retorno esperado de quem sempre escolhe certo entre aceitar e seguir (as caixas que sobram são sorteadas por igual) */
  banqueiroOtimo(valores, ofertas) {
    const n = valores.length, memo = new Map(), pop = m => { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; };
    const itens = m => { const o = []; for (let i = 0; i < n; i++) if (m & (1 << i)) o.push(valores[i]); return o; };
    const subs = (m, k) => { const bits = []; for (let i = 0; i < n; i++) if (m & (1 << i)) bits.push(i); const o = []; const rec = (de, esc, cnt) => { if (cnt === k) { o.push(esc); return; } for (let i = de; i < bits.length; i++) rec(i + 1, esc | (1 << bits[i]), cnt + 1); }; rec(0, 0, 0); return o; };
    const V = (m, r) => {
      const key = m * 4 + r; if (memo.has(key)) return memo.get(key);
      const lista = itens(m), oferta = MAT.banqueiroOferta(lista, ofertas[r]); let v;
      if (r === BANQ_ABRE.length - 1) v = Math.max(oferta, media(lista));
      else { const k = BANQ_ABRE[r + 1], cs = subs(m, pop(m) - k); let s = 0; for (const c of cs) s += V(c, r + 1); v = Math.max(oferta, s / cs.length); }
      memo.set(key, v); return v;
    };
    const todos = (1 << n) - 1, cs = subs(todos, n - BANQ_ABRE[0]); let s = 0; for (const c of cs) s += V(c, 0);
    return s / cs.length;
  },
  /* Três Portas: achar a porta premiada paga 1,5 × RTP; trocando acerta 2 de 3 (devolve o RTP), ficando acerta 1 de 3 */
  portasMult(rtp) { return 1.5 * rtp; },
  portasHost(premio, escolha, moeda) { const o = [0, 1, 2].filter(d => d !== escolha && d !== premio); return o.length === 1 ? o[0] : o[moeda]; },
  /* Vinte e Um */
  vinteTabela: bjTabela, vinteAnalise: bjAnalise, vinteRtpComG: bjRtp, vinteCasa: bjCasa, vinteSoma: bjSoma,
  /* Dados do Ponto: "lado" é 'passe' ou 'contra' */
  pontoMult(lado, rtp) { const p = PONTO_P[lado]; return (rtp - p.e) / p.v; },
  pontoProb(lado) { return PONTO_P[lado]; },
  pontoResolve(rolagens) {   /* rolagens: lista de [d1, d2]; devolve o ponto, quantas rolagens e o resultado de cada lado */
    const s0 = rolagens[0][0] + rolagens[0][1];
    if (s0 === 7 || s0 === 11) return { ponto: 0, n: 1, passe: true, contra: 'perde' };
    if (s0 === 2 || s0 === 3) return { ponto: 0, n: 1, passe: false, contra: 'ganha' };
    if (s0 === 12) return { ponto: 0, n: 1, passe: false, contra: 'empate' };
    for (let i = 1; i < rolagens.length; i++) { const s = rolagens[i][0] + rolagens[i][1]; if (s === s0) return { ponto: s0, n: i + 1, passe: true, contra: 'perde' }; if (s === 7) return { ponto: s0, n: i + 1, passe: false, contra: 'ganha' }; }
    return null;
  },
  pontoRolagens(r) {
    const o = []; r = r || R_LOCAL;
    for (let i = 0; i < 400; i++) { o.push([r.int(6) + 1, r.int(6) + 1]); if (MAT.pontoResolve(o)) return o; }
    return o;
  },
  /* Mesas */
  mesaTaxa(rtp) { return 1 - rtp; },
  mesaMult(n, taxa) { return n * (1 - taxa); },
  /* Duelo de Dados: cada um rola dois dados; a maior soma ganha, empate rola de novo */
  dueloDados(r) {
    r = r || R_LOCAL; const rod = [];
    for (let i = 0; i < 200; i++) {
      const a = [r.int(6) + 1, r.int(6) + 1], b = [r.int(6) + 1, r.int(6) + 1], sa = a[0] + a[1], sb = b[0] + b[1];
      rod.push({ a, b }); if (sa !== sb) return { rodadas: rod, vencedor: sa > sb ? 0 : 1 };
    }
    return { rodadas: rod, vencedor: 0 };
  },
  /* Cara a Cara: uma carta por assento; vale o valor e, empatado, o naipe (♣ < ♦ < ♥ < ♠); só cartas idênticas dividem o pote */
  caraCara(r, n) {
    r = r || R_LOCAL; const cartas = [];
    for (let i = 0; i < n; i++) cartas.push({ r: r.int(13) + 2, n: r.int(4) });
    const forca = c => c.r * 4 + c.n, top = Math.max(...cartas.map(forca));
    return { cartas, vencedores: cartas.map((c, i) => (forca(c) === top ? i : -1)).filter(i => i >= 0) };
  },
  /* Bingão: 30 bolas, cartela 3×3 por assento; vence quem fechar uma linha, coluna ou diagonal primeiro (a mesma bola divide) */
  BINGAO_LINHAS: [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]],
  bingao(r, n) {
    r = r || R_LOCAL;
    const emb = () => { const a = Array.from({ length: 30 }, (_, i) => i + 1); for (let i = 29; i > 0; i--) { const j = r.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const bolas = emb(), cartelas = Array.from({ length: n }, () => emb().slice(0, 9));
    const pos = new Map(bolas.map((b, i) => [b, i]));
    let melhor = 99, vencedores = [], linhas = [];
    cartelas.forEach((c, s) => {
      let t = 99, ln = null;
      for (const L of MAT.BINGAO_LINHAS) { const f = Math.max(...L.map(i => pos.get(c[i]))); if (f < t) { t = f; ln = L; } }
      if (t < melhor) { melhor = t; vencedores = [s]; linhas = [ln]; } else if (t === melhor) { vencedores.push(s); linhas.push(ln); }
    });
    return { bolas, cartelas, vencedores, linhas, k: melhor + 1 };
  },
  /* Tabuleiro da Sorte: todos jogam um dado por turno ao mesmo tempo; chega primeiro à casa final quem precisar de menos turnos (mesmo turno divide) */
  tabuleiro(r, n) {
    r = r || R_LOCAL; const pos = new Array(n).fill(0), turnos = []; let fim = [];
    for (let t = 1; t <= 200 && !fim.length; t++) {
      const lin = [];
      for (let s = 0; s < n; s++) {
        const d = r.int(6) + 1, de = pos[s]; let ate = Math.min(TAB.fim, de + d), salto = null;
        if (ate < TAB.fim && TAB.saltos[ate] !== undefined) { salto = TAB.saltos[ate]; }
        pos[s] = salto !== null ? salto : ate;
        lin.push({ d, de, ate, salto, pos: pos[s] }); if (ate >= TAB.fim) fim.push(s);
      }
      turnos.push(lin);
    }
    return { turnos, vencedores: fim, t: turnos.length };
  }
});
Object.assign(SORT, {
  banqueiro(rtp) { return embaralha(MAT.banqueiroValores(rtp)); },
  portas() { return { premio: randInt(3), moeda: randInt(2) }; },
  vinte() { const f = []; for (let i = 0; i < 40; i++) f.push(randInt(13) + 1); return f; },   /* postos de 1 (ás) a 13 (rei) */
  ponto() { return MAT.pontoRolagens(R_LOCAL); }
});

/* ---------- Estado do jogador ----------
   Fica no localStorage do navegador. Com a conta ligada, uma cópia segue para a nuvem (veja 11-nuvem.js).
   Os valores em moedas ficam em centavos inteiros (1 moeda = 100). */
let CHAVE = 'psc_v1';
const memoria = {};
let semArmazenamento = false;
const Arm = {
  ler(k) { try { return G.localStorage.getItem(k); } catch (e) { semArmazenamento = true; return memoria[k] == null ? null : memoria[k]; } },
  gravar(k, v) { try { G.localStorage.setItem(k, v); } catch (e) { semArmazenamento = true; memoria[k] = v; } },
  apagar(k) { try { G.localStorage.removeItem(k); } catch (e) { delete memoria[k]; } }
};
/* cada conta guarda o próprio progresso; sem conta (visitante) vale a chave antiga */
function usarConta(uid) { CHAVE = uid ? 'psc_v2_' + uid : 'psc_v1'; }

const AVATARES_INICIAIS = ['🎠', '🎡', '🎪', '🧸'];
const TEMAS = {
  quermesse: { nome: 'Quermesse', cor: '#3FB8E8', emoji: '🎪' },
  noite:     { nome: 'Noite no parque', cor: '#1B1F5C', emoji: '🌙' },
  junina:    { nome: 'Arraiá', cor: '#FFB81F', emoji: '🌽' },
  natal:     { nome: 'Natal', cor: '#1E8F5A', emoji: '🎄' }
};

function estadoNovo() {
  const t = Date.now();
  return {
    v: 2, criado: t,
    perfil: { nome: '', avatar: '🎠', tema: A.temaPadrao, som: true, vib: true, idadeOk: false, lembrete: A.lembreteMinutos, vitrine: [], ultAposta: {}, instalou: false, novidadeVista: '', limite: { valor: 0, pend: null }, limiteTempo: { valor: 0, pend: null }, pausaAte: 0 },
    saldo: Math.round(A.moedasIniciais * 100), bilhetes: 2, xp: 0, xpBilhete: 0,
    stats: { rodadas: 0, contadas: 0, apostado: 0, taxas: 0, pago: 0, vitorias: 0, seq: 0, maiorSeq: 0, maiorMult: 0, maiorGanho: 0, porJogo: {}, missoesFeitas: 0, gemasMax: 0, apostouMax: false, usouRecarga: 0,
      treino: 0, salas: 0, trocas: 0, marcos: 0, diasCompletos: 0, semanasCompletas: 0, selosMax: 0, compras: 0, conjuntos: 0, duelos: 0, selosDuelo: 0, duelosDia: { d: '', n: 0, bil: 0, xp: 0 }, mesasJogadas: 0 },
    hist: [], serie: [],
    sessao: { ini: t, ult: t, r: 0, ap: 0, tx: 0, pg: 0, ativo: 0, saldo0: Math.round(A.moedasIniciais * 100) },
    tempoDia: { dia: '', seg: 0 },
    pend: {}, rec: {},
    presente: { ultimo: '', seq: 0, melhor: 0, escudoSem: '', marcos: [] },
    cofre: { ultimo: 0 }, volta: { visto: '', pago: '' },
    roda: { ultimo: '', giros: 0, pend: null },
    missoes: { v: 2, dia: '', lista: [], jogos: [], trocou: false, trocas: 0, semana: '', sem: [], semJogos: [], semDias: [], semXp: 0, semMiss: 0, mes: '', meta: [], mesXp: 0, mesMiss: 0, bau: { dia: false, sem: false } },
    conquistas: {},
    prateleira: {}, caixas: 0,
    pity: { r: 0, e: 0, l: 0 }, pacotes: 0, conjuntos: {}, brilho: {}, maestria: {}, cadeia: { i: 0, prog: 0 },
    rep: { marcos: {}, troco: 0 },
    compra: { dia: '', n: 0 },
    ritmo: { dia: '', ult: 0, j: {}, tm: 0 },
    passaporte: { dia: '', j: [], pegos: [] },
    nivelPago: 1,
    desbloq: { avatares: AVATARES_INICIAIS.slice(), temas: ['quermesse'] },
    passe: { temporada: A.temporada.id, xp: 0, resgatados: [] },
    recarga: { ultimo: 0 },
    desafio: { dia: '', feito: false, gemas: 0, mult: 0, premio: 0, total: 0, seq: 0, ultimoFeito: '', abertas: [] }
  };
}
function completar(alvo, pad) {
  for (const k in pad) {
    if (alvo[k] === undefined) alvo[k] = JSON.parse(JSON.stringify(pad[k]));
    else if (pad[k] && typeof pad[k] === 'object' && !Array.isArray(pad[k]) && alvo[k] && typeof alvo[k] === 'object' && !Array.isArray(alvo[k])) completar(alvo[k], pad[k]);
  }
  return alvo;
}
/* traz progresso salvo por versões antigas para o formato atual (roda antes de completar os campos que faltam) */
function migrar(o) {
  if (!o.v || o.v < 2) {
    o.v = 2;
    o.nivelPago = nivelDeXp(o.xp || 0);
    delete o.missoes;   /* as missões da versão 1 não valem na 2: são geradas de novo */
    if (o.stats) o.stats.contadas = o.stats.rodadas || 0;
    o.desbloq = o.desbloq || { avatares: AVATARES_INICIAIS.slice(), temas: ['quermesse'] };
    if (typeof Prem !== 'undefined' && Prem.liberarAteNivel) Prem.liberarAteNivel(o, o.nivelPago);
  }
  /* figurinhas de antes guardavam só "tem"; agora guardam quantas cópias */
  for (const k of Object.keys(o.prateleira || {})) { const v = o.prateleira[k]; if (typeof v !== 'number' || !(v >= 1)) o.prateleira[k] = v ? 1 : 0; if (!o.prateleira[k]) delete o.prateleira[k]; }
  return o;
}
const preparar = o => completar(migrar(o), estadoNovo());
let S = null;
/* troca o conteúdo de S sem trocar o objeto, para as páginas que já guardaram a referência continuarem valendo */
function adotar(novo) {
  if (!S) { S = novo; return S; }
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, novo);
  return S;
}
function carregar() {
  const bruto = Arm.ler(CHAVE);
  if (bruto) {
    try {
      const o = JSON.parse(bruto);
      if (o && typeof o === 'object' && typeof o.saldo === 'number') { adotar(preparar(o)); return; }
    } catch (e) { /* cai no estado novo, guardando cópia do que estava lá */ }
    Arm.gravar(CHAVE + '_corrompido', bruto);
  }
  adotar(estadoNovo());
  salvar();
}
let aoSalvar = null;
function salvar() {
  S.ultimo = Date.now();
  Arm.gravar(CHAVE, JSON.stringify(S));
  if (aoSalvar) aoSalvar();
}

/* ---------- Código de backup (para levar o progresso para outro aparelho) ---------- */
function paraB64(str) {
  const b = new TextEncoder().encode(str); let bin = '';
  for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(bin);
}
function deB64(b64) {
  const bin = atob(b64), b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(b);
}
function soma(str) { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36); }
const Backup = {
  gerar() {
    Eco.fecharPendentes();
    const o = JSON.parse(JSON.stringify(S));
    o.hist = o.hist.slice(-40); o.serie = o.serie.slice(-120); o.pend = {};
    const json = JSON.stringify(o);
    return 'PSC1.' + paraB64(json) + '.' + soma(json);
  },
  ler(codigo) {
    const t = String(codigo || '').trim().replace(/\s+/g, '');
    const p = t.split('.');
    if (p.length !== 3 || p[0] !== 'PSC1') throw new Error('Esse código não parece ser do Parque Sorte Certa.');
    let json;
    try { json = deB64(p[1]); } catch (e) { throw new Error('O código está incompleto. Copie de novo, do começo ao fim.'); }
    if (soma(json) !== p[2]) throw new Error('O código está com algum caractere errado. Copie de novo, do começo ao fim.');
    const o = JSON.parse(json);
    if (!o || typeof o.saldo !== 'number' || !o.perfil || !o.stats) throw new Error('O código não tem um progresso válido.');
    return preparar(o);
  },
  aplicar(novo) {
    /* quem se declarou menor de 18 continua bloqueado, mesmo restaurando um código antigo */
    if (S && S.perfil && S.perfil.menor) novo.perfil.menor = true;
    adotar(novo); salvar();
  },
  zerar() {
    const n = estadoNovo();
    n.perfil.idadeOk = !!S.perfil.idadeOk; if (S.perfil.menor) n.perfil.menor = true;
    adotar(n); salvar();
  }
};

/* ---------- Economia das moedas virtuais ----------
   Fluxo de uma rodada:
     Eco.apostar  -> tira a aposta do saldo e abre uma rodada pendente
     Eco.decidir  -> registra quanto a rodada vai pagar (o sorteio já aconteceu)
     Eco.encerrar -> paga, atualiza estatísticas e dispara missões/conquistas
   A rodada pendente fica salva: se a página fechar no meio, o resultado
   é pago na próxima abertura, sem ganhar nem perder nada a mais. */
const JOGOS = {
  mines:      { nome: 'Mines',          emoji: '💎', cor: '#F0432F', desc: 'Abra casas e fuja das minas' },
  goal:       { nome: 'Goal',           emoji: '⚽', cor: '#12B886', desc: 'Dribles até o gol, sem cartão' },
  plinko:     { nome: 'Plinko',         emoji: '🔴', cor: '#7B5CFF', desc: 'Solte a bolinha e torça' },
  dice:       { nome: 'Dice',           emoji: '🎲', cor: '#FFB81F', desc: 'Escolha a chance, role o dado' },
  hilo:       { nome: 'Hilo',           emoji: '🃏', cor: '#FF7EB6', desc: 'Maior ou menor? Sequência de cartas' },
  roleta:     { nome: 'Roleta Imperial', emoji: '👑', cor: '#F0432F', desc: 'Vermelho, preto ou verde' },
  hotline:    { nome: 'Hotline',        emoji: '🔥', cor: '#FF7A1A', desc: 'Vermelho, preto ou o baú dourado' },
  raspadinha: { nome: 'Raspadinha',     emoji: '🎟️', cor: '#12B886', desc: 'Raspe com o dedo, ache 3 iguais' },
  foguete:    { nome: 'Foguete',        emoji: '🚀', cor: '#2D5BE3', desc: 'Suba e saia antes de explodir' },
  bingo:      { nome: 'Bingo',          emoji: '🎱', cor: '#7B5CFF', desc: 'Escolha números, 15 de 60 são sorteados' },
  moeda:      { nome: 'Moeda',          emoji: '🟡', cor: '#FFB81F', desc: 'Cara ou coroa em sequência' },
  mira:       { nome: 'Mira',           emoji: '🏹', cor: '#F0432F', desc: 'Escolha o alvo e acerte o multiplicador' },
  torre:      { nome: 'Torre',          emoji: '🗼', cor: '#7B5CFF', desc: 'Suba andar por andar sem pisar na armadilha' },
  balao:      { nome: 'Balão',          emoji: '🎈', cor: '#FF7EB6', desc: 'Encha o balão e pare antes de estourar' },
  fruteira:   { nome: 'Fruteira',       emoji: '🍒', cor: '#12B886', desc: 'Três rolos, três frutas iguais' },
  joquempo:   { nome: 'Joquempô',       emoji: '✊', cor: '#3FB8E8', desc: 'Pedra, papel e tesoura contra o robô' },
  corrida:    { nome: 'Corrida',        emoji: '🏇', cor: '#2D5BE3', desc: 'Aposte no corredor e torça na reta final' },
  roda:       { nome: 'Roda da Fortuna', emoji: '🎡', cor: '#FF7A1A', desc: 'Gire a roda e escolha o risco' },
  diamantes:  { nome: 'Diamantes',      emoji: '💠', cor: '#12B886', desc: 'Cinco gemas, combinações premiadas' },
  /* um jogador contra a banca, com decisões */
  banqueiro:  { nome: 'Banqueiro',      emoji: '💼', cor: '#FFB81F', desc: 'Aceite a oferta do robô ou abra mais caixas' },
  portas:     { nome: 'Três Portas',    emoji: '🚪', cor: '#7B5CFF', desc: 'O apresentador abre uma porta: trocar ou ficar?' },
  vinte:      { nome: 'Vinte e Um',     emoji: '♠️', cor: '#12B886', desc: 'Chegue perto de 21 sem estourar' },
  ponto:      { nome: 'Dados do Ponto', emoji: '🎲', cor: '#F0432F', desc: 'Faça o ponto antes de sair o 7' },
  /* duelos (2 jogadores) e mesas (2 a 4 jogadores), com pessoas ou robôs */
  duelodados: { nome: 'Duelo de Dados', emoji: '⚔️', cor: '#2D5BE3', desc: 'Dois dados cada: a maior soma leva o pote', mesa: { min: 2, max: 2 } },
  caracara:   { nome: 'Cara a Cara',    emoji: '🎴', cor: '#FF7EB6', desc: 'A carta mais alta da mesa leva o pote', mesa: { min: 2, max: 4 } },
  bingao:     { nome: 'Bingão',         emoji: '🔢', cor: '#7B5CFF', desc: 'Todos veem as mesmas bolas: quem fizer linha primeiro leva', mesa: { min: 2, max: 4 } },
  tabuleiro:  { nome: 'Tabuleiro da Sorte', emoji: '🏁', cor: '#FF7A1A', desc: 'Corrida de peões com escadas e cobras', mesa: { min: 2, max: 4 } },
  /* treino: sem aposta, rende XP e poucas moedas */
  reflexo:    { nome: 'Reflexo',        emoji: '⚡', cor: '#FFB81F', desc: 'Toque assim que a luz acender', treino: true },
  memoria:    { nome: 'Memória',        emoji: '🧠', cor: '#7B5CFF', desc: 'Ache os pares de figuras', treino: true },
  sequencia:  { nome: 'Sequência',      emoji: '🎵', cor: '#FF7EB6', desc: 'Repita luzes e sons na ordem', treino: true },
  alvo:       { nome: 'Tiro ao Alvo',   emoji: '🎯', cor: '#F0432F', desc: 'Acerte o alvo em movimento', treino: true },
  oeste:      { nome: 'Duelo do Oeste', emoji: '🤠', cor: '#FF7A1A', desc: 'Atire primeiro quando o sinal abrir', treino: true, mesa: { min: 2, max: 2 } },
  cabo:       { nome: 'Cabo de Guerra', emoji: '🪢', cor: '#12B886', desc: 'Toque rápido e puxe a corda para o seu lado', treino: true, mesa: { min: 2, max: 4 } },
  /* salas ao vivo: todo mundo vê o mesmo resultado ao mesmo tempo */
  vfoguete:   { nome: 'Foguete ao Vivo', emoji: '🚀', cor: '#2D5BE3', desc: 'Todos no mesmo foguete', sala: true },
  vroleta:    { nome: 'Roleta ao Vivo',  emoji: '👑', cor: '#F0432F', desc: 'Todos na mesma roleta', sala: true }
};
const ORDEM_JOGOS = ['mines', 'foguete', 'plinko', 'dice', 'moeda', 'roleta', 'goal', 'hilo', 'mira', 'torre', 'balao', 'fruteira', 'hotline', 'raspadinha', 'joquempo', 'corrida', 'roda', 'diamantes', 'bingo', 'banqueiro', 'portas', 'vinte', 'ponto'];
const ORDEM_MESAS = ['duelodados', 'caracara', 'bingao', 'tabuleiro'];
const ORDEM_TREINO = ['reflexo', 'memoria', 'sequencia', 'alvo', 'oeste', 'cabo'];
const ORDEM_SALAS = ['vfoguete', 'vroleta'];
const TODOS_SELOS = ORDEM_JOGOS.concat(ORDEM_MESAS, ORDEM_TREINO, ORDEM_SALAS);

const pagar = (ap, mult) => Math.min(PAG_MAX, Math.max(0, Math.round(ap * mult)));
function novoId() { return Date.now().toString(36) + randInt(46656).toString(36); }

/* ---------- Níveis sem fim ----------
   Do nível n para o n+1 custa 100 + 40·(n−1) de XP. O total para chegar ao nível n é 20·(n−1)·(n+3). */
function xpTotalNivel(n) { return n <= 1 ? 0 : 20 * (n - 1) * (n + 3); }
function nivelDeXp(xp) {
  xp = Math.max(0, xp || 0);
  let n = Math.max(1, Math.floor(Math.sqrt(4 + xp / 20)) - 1);
  while (xpTotalNivel(n + 1) <= xp) n++;
  while (n > 1 && xpTotalNivel(n) > xp) n--;
  return n;
}
const FAIXAS = [
  { id: 'visitante', nome: 'Visitante', min: 1,  cor: '#8FA3C7', e: '🎟️' },
  { id: 'bronze',    nome: 'Bronze',    min: 5,  cor: '#C77B3B', e: '🥉' },
  { id: 'prata',     nome: 'Prata',     min: 10, cor: '#B9C2D0', e: '🥈' },
  { id: 'ouro',      nome: 'Ouro',      min: 15, cor: '#E8A800', e: '🥇' },
  { id: 'platina',   nome: 'Platina',   min: 22, cor: '#3FD0C9', e: '💠' },
  { id: 'epico',     nome: 'Épico',     min: 30, cor: '#7C4DEB', e: '🔮' },
  { id: 'lendario',  nome: 'Lendário',  min: 50, cor: '#FF7A1A', e: '👑' },
  { id: 'mitico',    nome: 'Mítico',    min: 75, cor: '#FF4FA3', e: '🌌' }
];
function faixaDoNivel(n) { let f = FAIXAS[0]; for (const x of FAIXAS) if (n >= x.min) f = x; return f; }
function estrelasDoNivel(n) { return n >= 75 ? Math.floor((n - 75) / 25) : 0; }
function tituloDoNivel(n) { const e = estrelasDoNivel(n); return faixaDoNivel(n).nome + (e ? ' ' + '★'.repeat(Math.min(e, 5)) : ''); }

function iniciarSessao() {
  const t = Date.now(), s = S.sessao;
  if (t - s.ult > 20 * 60000) S.sessao = { ini: t, ult: t, r: 0, ap: 0, tx: 0, pg: 0, ativo: 0, saldo0: S.saldo };
}

/* ---------- Limite de aposta (por nível e pessoal) ---------- */
function limitePessoalMoedas() {
  const L = S.perfil.limite; if (!L) return 0;
  if (L.pend && Tempo.agora() >= L.pend.em) { L.valor = L.pend.valor; L.pend = null; salvar(); }
  return L.valor > 0 ? L.valor : 0;
}

const Eco = {
  get saldo() { return S.saldo; },
  pagar,
  taxa: taxaMesaDe,
  /* quanto o jogador pode apostar por rodada agora (centavos) */
  limite() {
    const nivel = nivelDeXp(S.xp), mn = apostaMaxDoNivel(nivel), porNivel = mn === Infinity ? LIM_ABS : Math.min(LIM_ABS, Math.round(mn * 100));
    const pes = limitePessoalMoedas(), pessoal = pes > 0 ? Math.round(pes * 100) : 0;
    const max = pessoal > 0 ? Math.min(porNivel, pessoal) : porNivel;
    return { nivel, porNivel, pessoal, max, semLimite: mn === Infinity, pessoalAtivo: pessoal > 0 && pessoal < porNivel, pend: S.perfil.limite ? S.perfil.limite.pend : null };
  },
  /* maior aposta que cabe no saldo (já com a taxa) e no limite */
  maxPossivel() { return Math.min(Eco.limite().max, maxApostaComSaldo(S.saldo)); },
  /* limite pessoal: baixar vale na hora; subir ou tirar só vale depois de 24 horas */
  definirLimite(moedas) {
    moedas = Math.max(0, Math.floor(Number(moedas) || 0));
    const L = S.perfil.limite, atual = limitePessoalMoedas();
    const ef = v => v > 0 ? v : Infinity;
    if (ef(moedas) <= ef(atual)) { L.valor = moedas; L.pend = null; salvar(); return { imediato: true }; }
    L.pend = { valor: moedas, em: Tempo.agora() + 24 * 3600000 }; salvar();
    return { imediato: false, em: L.pend.em };
  },
  aposta: { valida(ap) { return Number.isInteger(ap) && ap >= Math.round(A.apostaMin * 100) && ap <= Eco.limite().max; } },
  pendente(jogo) {
    for (const id in S.pend) if (S.pend[id].jogo === jogo) return Object.assign({ id }, S.pend[id]);
    return null;
  },
  pendentes(jogo) { return Object.keys(S.pend).filter(id => S.pend[id].jogo === jogo).map(id => Object.assign({ id }, S.pend[id])); },
  emCurso() { return Object.keys(S.pend).length > 0; },
  temAberta() { return Object.keys(S.pend).some(id => S.pend[id].est === 'aberta'); },
  /* opt (mesas e duelos): { teto } limite da categoria em centavos no lugar do limite por nível, { nivelMin }, { semTaxa } quando o pote já desconta a taxa da mesa.
     O limite pessoal e o saldo continuam valendo sempre. */
  apostar(jogo, ap, info, opt) {
    ap = Math.round(ap); opt = opt || {};
    if (A.manutencao) { UI.toast('O parque está fechado para manutenção.', 'erro'); return null; }
    const lim = Eco.limite(), min = Math.round(A.apostaMin * 100);
    if (opt.nivelMin && lim.nivel < opt.nivelMin) { UI.toast(`Esta categoria abre no nível ${opt.nivelMin}.`, 'erro'); return null; }
    if (opt.teto) { lim.max = lim.pessoal > 0 ? Math.min(opt.teto, lim.pessoal) : opt.teto; }
    if (!Number.isInteger(ap) || ap < min) { UI.toast(`A aposta mínima é ${fmt.moedas(min)} ${min === 100 ? 'moeda' : 'moedas'}.`, 'erro'); return null; }
    if (ap > lim.max) { UI.toast(lim.pessoalAtivo ? `Seu limite pessoal é ${fmt.moedas(lim.pessoal)} moedas por rodada.` : `No nível ${lim.nivel} o limite é ${fmt.moedas(lim.max)} moedas por rodada.`, 'erro'); return null; }
    const taxa = opt.semTaxa ? 0 : taxaMesaDe(ap);
    if (ap + taxa > S.saldo) { UI.toast(taxa ? `Faltam moedas: a aposta mais a taxa de mesa somam ${fmt.moedas(ap + taxa)}.` : 'Você não tem moedas suficientes para essa aposta.', 'erro'); emit('semsaldo'); return null; }
    iniciarSessao();
    const id = novoId();
    S.saldo -= ap + taxa;
    S.pend[id] = { jogo, ap, taxa, est: 'aberta', t: Date.now(), info: info || {}, pg: 0 };
    if (isFinite(lim.max) && lim.max < LIM_ABS && ap >= lim.max && ap >= 50000) S.stats.apostouMax = true;
    salvar(); emit('saldo', -(ap + taxa)); emit('aposta', { jogo, ap, taxa });
    return id;
  },
  info(id, info) { const p = S.pend[id]; if (p) { p.info = Object.assign(p.info || {}, info); salvar(); } },
  decidir(id, pg, info) {
    const p = S.pend[id]; if (!p) return;
    p.est = 'decidida'; p.pg = Math.min(PAG_MAX, Math.max(0, Math.round(pg)));
    if (info) p.info = Object.assign(p.info || {}, info);
    salvar();
  },
  cancelar(id) {
    const p = S.pend[id]; if (!p) return;
    const volta = p.ap + (p.taxa || 0);
    S.saldo += volta; delete S.pend[id]; salvar(); emit('saldo', volta);
  },
  encerrar(id) {
    const p = S.pend[id]; if (!p) return null;
    const pg = p.est === 'decidida' ? p.pg : 0, taxa = p.taxa || 0;
    S.saldo += pg;
    delete S.pend[id];
    /* ganhar de verdade é voltar mais do que saiu do bolso: aposta mais a taxa de mesa */
    const lucro = pg - p.ap - taxa, mult = p.ap ? pg / p.ap : 0, ganhou = lucro > 0;
    const st = S.stats;
    st.rodadas++; st.apostado += p.ap; st.taxas = (st.taxas || 0) + taxa; st.pago += pg;
    if (ganhou) { st.vitorias++; st.seq++; if (st.seq > st.maiorSeq) st.maiorSeq = st.seq; } else st.seq = 0;
    if (mult > st.maiorMult) st.maiorMult = mult;
    if (lucro > st.maiorGanho) st.maiorGanho = lucro;
    const j = st.porJogo[p.jogo] || (st.porJogo[p.jogo] = { r: 0, ap: 0, pg: 0, v: 0, mm: 0 });
    j.r++; j.ap += p.ap; j.pg += pg; j.tx = (j.tx || 0) + taxa; if (ganhou) j.v++; if (mult > j.mm) j.mm = mult;
    if (p.info && p.info.gemas > st.gemasMax && p.jogo === 'mines') st.gemasMax = p.info.gemas;
    if (JOGOS[p.jogo] && JOGOS[p.jogo].sala) st.salas++;
    S.hist.push({ t: Date.now(), j: p.jogo, ap: p.ap, tx: taxa, pg }); if (S.hist.length > 200) S.hist.splice(0, S.hist.length - 200);
    S.serie.push(S.saldo); if (S.serie.length > 300) S.serie.splice(0, S.serie.length - 300);
    iniciarSessao();
    const ss = S.sessao; ss.ult = Date.now(); ss.r++; ss.ap += p.ap; ss.tx = (ss.tx || 0) + taxa; ss.pg += pg;
    const res = { jogo: p.jogo, ap: p.ap, taxa, pg, lucro, mult, ganhou, info: p.info || {}, sala: !!(JOGOS[p.jogo] && JOGOS[p.jogo].sala) };
    /* XP, missões, bilhetes e selos: o XP é fixo por rodada e não depende do valor apostado */
    Object.assign(res, Prem.processarRodada(res));
    salvar();
    emit('saldo', pg);
    emit('rodada', res);
    return res;
  },
  /* rodada de treino: sem aposta. Quem chama diz se foi bem (ganhou) e quantas moedas pediu; o parque aplica os limites. */
  treino(jogo, o) { return Prem.treino(jogo, o || {}); },
  /* usado quando o jogo já tem tudo decidido na hora */
  fecharPendentes(exceto) {
    for (const id of Object.keys(S.pend)) {
      const p = S.pend[id];
      if (exceto && p.jogo === exceto) continue;
      if (p.est === 'decidida') Eco.encerrar(id);
      else if (p.info && p.info.fimEm && Date.now() >= p.info.fimEm) { Eco.decidir(id, p.info.pgFim || 0); Eco.encerrar(id); }
      else if (Date.now() - p.t > 24 * 3600000) Eco.encerrar(id);
    }
  },
  /* moedas que entram sem aposta (presentes, missões, níveis...) */
  creditar(moedas, motivo) {
    const c = Math.round(moedas * 100); if (c <= 0) return;
    S.saldo += c; S.serie.push(S.saldo); if (S.serie.length > 300) S.serie.splice(0, S.serie.length - 300);
    salvar(); emit('saldo', c); emit('credito', { moedas, motivo });
  },
  bilhetes(n) { if (n > 0) { S.bilhetes += n; salvar(); emit('bilhetes', n); } },
  /* recuperação quando as moedas acabam: a cada 'minutos' dá para pegar 'valor' moedas.
     O tempo só volta a contar depois que a pessoa pega (não enquanto o valor espera para ser pego). */
  recarga: {
    disponivel() {
      const r = A.recarga;
      return S.saldo < Math.round(r.abaixoDe * 100) && !Eco.temAberta() && Tempo.agora() - S.recarga.ultimo >= r.minutos * 60000;
    },
    aguardando() { return S.saldo < Math.round(A.recarga.abaixoDe * 100) && !Eco.temAberta() && !Eco.recarga.disponivel(); },
    restante() { return Math.max(0, S.recarga.ultimo + A.recarga.minutos * 60000 - Tempo.agora()); },
    pegar() {
      if (!Eco.recarga.disponivel()) return false;
      S.recarga.ultimo = Tempo.agora(); S.stats.usouRecarga++;
      Eco.creditar(A.recarga.valor, 'recarga');
      return true;
    }
  }
};

/* ---------- Dados da Barraca de Prêmios: avatares, roda, níveis, figurinhas e conquistas ---------- */
const AVATARES = ['🎠', '🎡', '🎪', '🧸', '🦊', '🐼', '🦄', '🐸', '🐙', '🦖', '🐯', '🦁', '👑', '🦅', '🐺', '🦋', '🐬', '🦈', '🐲', '🦉', '📱'];

const RODA = [
  { m: 50 }, { m: 100 }, { m: 50 }, { m: 150 }, { m: 100 }, { m: 200 }, { m: 50 }, { m: 300 },
  { m: 100 }, { m: 150 }, { m: 200 }, { b: 1 }, { m: 100 }, { m: 500 }, { m: 50 }, { m: 1000 }
];

/* ----- trilha de níveis: o que cada nível libera além das moedas ----- */
const LIBERA = {
  2: { av: '🦊' }, 5: { tema: 'noite' }, 7: { av: '🐼' }, 10: { av: '🦄' }, 13: { av: '🐸' }, 15: { tema: 'junina' }, 18: { av: '🐙' }, 20: { av: '🦖' },
  23: { av: '🐯' }, 25: { tema: 'natal' }, 28: { av: '🦁' }, 30: { av: '👑' }, 35: { av: '🦅' }, 40: { av: '🐺' }, 45: { av: '🦋' }, 55: { av: '🐬' },
  65: { av: '🦈' }, 80: { av: '🐲' }, 100: { av: '🦉' }
};
/* prêmio de cada nível: moedas crescem até o nível 60; a cada 5 níveis vem bilhete; nas mudanças de faixa vem pacote de figurinha rara ou melhor */
function recNivel(n) {
  const r = { m: 100 + 20 * Math.min(n, 60) };
  if (n % 5 === 0) r.b = n % 25 === 0 ? 3 : 1;
  if (LIBERA[n]) Object.assign(r, LIBERA[n]);
  const fx = n > 1 && FAIXAS.find(f => f.min === n);
  if (fx) { r.pacote = n >= 75 ? 5 : n >= 50 ? 3 : n >= 30 ? 2 : 1; r.faixa = fx.id; }
  return r;
}

/* ----- figurinhas ----- */
/* chance: de cada caixa. troca: em quartos de bilhete por repetida. f: peso dos marcos. valor: peso do conjunto. */
const RARIDADES = {
  /* chance = peso no sorteio; efetiva = o que sai de verdade a longo prazo, contando as garantias abaixo (conferido por simulação) */
  comum:    { nome: 'Comum',    chance: 71.85, efetiva: 71,   cor: '#8FA3C7', troca: 1,  f: 1,  valor: 1 },
  raro:     { nome: 'Raro',     chance: 22.09, efetiva: 22.5, cor: '#2E86F0', troca: 2,  f: 2,  valor: 3 },
  epico:    { nome: 'Épico',    chance: 5.56,  efetiva: 5.8,  cor: '#7C4DEB', troca: 8,  f: 8,  valor: 8 },
  lendario: { nome: 'Lendário', chance: 0.5,   efetiva: 0.7,  cor: '#FFB81F', troca: 24, f: 24, valor: 20 }
};
/* garantias: depois de tantas caixas sem esta raridade (ou melhor), a próxima vem com ela */
const PITY = { raro: 12, epico: 50, lendario: 250 };
const ORDEM_RARIDADES = ['comum', 'raro', 'epico', 'lendario'];

const CONJUNTOS = [
  { id: 'doces', nome: 'Doces da Quermesse', e: '🍬', itens: [['pirulito', '🍭', 'Pirulito gigante', 'comum'], ['maca', '🍎', 'Maçã do amor', 'comum'], ['cupcake', '🧁', 'Cupcake', 'comum'], ['rosquinha', '🍩', 'Rosquinha gigante', 'raro'], ['sorvete', '🍦', 'Sorvete de casquinha', 'epico'], ['bolo', '🎂', 'Bolo da festa gigante', 'lendario']] },
  { id: 'brinquedos', nome: 'Brinquedos Antigos', e: '🧸', itens: [['ursinho', '🧸', 'Ursinho de pelúcia', 'comum'], ['ioio', '🪀', 'Ioiô', 'comum'], ['quebracabeca', '🧩', 'Quebra-cabeça', 'raro'], ['pipa', '🪁', 'Pipa colorida', 'raro'], ['trenzinho', '🚂', 'Trenzinho de lata', 'epico'], ['robo', '🤖', 'Robô de corda', 'lendario']] },
  { id: 'festa', nome: 'Festa e Balões', e: '🎈', itens: [['balao', '🎈', 'Balão de gás', 'comum'], ['corneta', '🎺', 'Corneta de festa', 'comum'], ['presente', '🎁', 'Presente embrulhado', 'raro'], ['confete', '🎊', 'Bola de confete', 'raro'], ['estouro', '🎉', 'Estouro de festa', 'epico'], ['fogos', '🎆', 'Show de fogos', 'lendario']] },
  { id: 'parque', nome: 'Parque de Diversões', e: '🎡', itens: [['tenda', '🎪', 'Tenda do circo', 'comum'], ['ingresso', '🎫', 'Ingresso dourado', 'comum'], ['carrossel', '🎠', 'Cavalinho do carrossel', 'raro'], ['roda', '🎡', 'Roda-gigante', 'raro'], ['montanha', '🎢', 'Montanha-russa', 'epico'], ['palhaco', '🤡', 'Palhaço Pipoca', 'lendario']] },
  { id: 'noite', nome: 'Noite Estrelada', e: '🌙', itens: [['lua', '🌙', 'Lua crescente', 'comum'], ['estrela', '⭐', 'Estrela do parque', 'comum'], ['telescopio', '🔭', 'Telescópio', 'raro'], ['planeta', '🪐', 'Planeta anelado', 'raro'], ['foguete', '🚀', 'Foguete de festa', 'epico'], ['cadente', '🌠', 'Estrela cadente', 'lendario']] },
  { id: 'magia', nome: 'Magia e Mistério', e: '🎩', itens: [['coelho', '🐇', 'Coelho da cartola', 'comum'], ['curinga', '🃏', 'Curinga', 'comum'], ['cartola', '🎩', 'Cartola mágica', 'raro'], ['olho', '🧿', 'Olho grego', 'raro'], ['bola', '🔮', 'Bola de cristal', 'epico'], ['mago', '🧙', 'Mago do parque', 'lendario']] },
  { id: 'bichos', nome: 'Bichos de Pelúcia', e: '🦩', itens: [['elefante', '🐘', 'Elefante', 'comum'], ['girafa', '🦒', 'Girafa', 'comum'], ['flamingo', '🦩', 'Flamingo inflável', 'raro'], ['papagaio', '🦜', 'Papagaio', 'raro'], ['unicornio', '🦄', 'Unicórnio', 'epico'], ['dragao', '🐉', 'Dragão de papel', 'epico']] },
  { id: 'sorte', nome: 'Sorte e Fortuna', e: '🍀', itens: [['joaninha', '🐞', 'Joaninha', 'comum'], ['cofre', '💰', 'Saco de moedas', 'comum'], ['trevo', '🍀', 'Trevo de quatro folhas', 'raro'], ['gato', '🐈', 'Gato da sorte', 'raro'], ['sortuda', '🌟', 'Estrela da sorte', 'epico'], ['trofeu', '🏆', 'Troféu Sorte Certa', 'lendario']] },
  { id: 'orquestra', nome: 'Orquestra da Festa', e: '🎷', itens: [['guitarra', '🎸', 'Guitarra', 'comum'], ['tambor', '🥁', 'Tambor', 'comum'], ['sax', '🎷', 'Saxofone dourado', 'raro'], ['violino', '🎻', 'Violino', 'raro'], ['teclado', '🎹', 'Teclado de palco', 'epico'], ['microfone', '🎤', 'Microfone de ouro', 'lendario']] },
  { id: 'reino', nome: 'Reino dos Contos', e: '👑', itens: [['pergaminho', '📜', 'Pergaminho', 'comum'], ['escudo', '🛡️', 'Escudo de lata', 'comum'], ['fada', '🧚', 'Fada', 'raro'], ['sereia', '🧜', 'Sereia', 'raro'], ['genio', '🧞', 'Gênio da lâmpada', 'epico'], ['coroa', '👑', 'Coroa do parque', 'lendario']] },
  { id: 'praia', nome: 'Dia de Praia', e: '🏖️', itens: [['praia', '🏖️', 'Praia ensolarada', 'comum'], ['concha', '🐚', 'Concha', 'comum'], ['caranguejo', '🦀', 'Caranguejo', 'raro'], ['peixe', '🐠', 'Peixe tropical', 'raro'], ['golfinho', '🐬', 'Golfinho', 'epico'], ['castelo', '🏰', 'Castelo de areia', 'lendario']] },
  { id: 'clima', nome: 'Clima Maluco', e: '🌈', itens: [['sol', '☀️', 'Sol da tarde', 'comum'], ['girassol', '🌻', 'Girassol', 'comum'], ['neve', '⛄', 'Boneco de neve', 'raro'], ['vulcao', '🌋', 'Vulcão', 'raro'], ['arco', '🌈', 'Arco-íris', 'epico'], ['galaxia', '🌌', 'Via Láctea', 'lendario']] },
  { id: 'tiro', nome: 'Tiro ao Prêmio', e: '🎯', itens: [['pingue', '🏓', 'Pingue-pongue', 'comum'], ['boliche', '🎳', 'Boliche', 'comum'], ['alvo', '🎯', 'Alvo do tiro ao prêmio', 'raro'], ['flecha', '🏹', 'Arco e flecha', 'raro'], ['medalha', '🥇', 'Medalha de ouro', 'epico'], ['honra', '🎖️', 'Medalha de honra', 'lendario']] },
  { id: 'arraia', nome: 'Arraiá', e: '🌽', itens: [['milho', '🌽', 'Espiga de milho', 'comum'], ['pipoca', '🍿', 'Pipoca doce', 'comum'], ['chapeu', '👒', 'Chapéu de palha', 'raro'], ['fogueira', '🔥', 'Fogueira', 'raro'], ['galo', '🐓', 'Galo de festa', 'epico'], ['quadrilha', '💃', 'Dançarina de quadrilha', 'lendario']] },
  { id: 'natal', nome: 'Natal Brilhante', e: '🎄', itens: [['arvore', '🎄', 'Árvore de Natal', 'comum'], ['meia', '🧦', 'Meia de Natal', 'comum'], ['sino', '🔔', 'Sino de prata', 'raro'], ['floco', '❄️', 'Floco de neve', 'raro'], ['rena', '🦌', 'Rena', 'epico'], ['noel', '🎅', 'Papai Noel', 'lendario']] }
];
const ITENS = [];
CONJUNTOS.forEach(c => c.itens.forEach(([id, e, n, r]) => ITENS.push({ id, e, n, r, set: c.id })));
const ITEM_POR_ID = {}; ITENS.forEach(i => { ITEM_POR_ID[i.id] = i; });
const CONJ_POR_ID = {}; CONJUNTOS.forEach(c => { CONJ_POR_ID[c.id] = c; });
/* contagens do álbum de base: as conquistas olham para elas, para continuarem possíveis mesmo com conjuntos extras */
const N_BASE_ITENS = ITENS.length, N_BASE_CONJ = CONJUNTOS.length, N_BASE_LEND = ITENS.filter(i => i.r === 'lendario').length;
/* conjuntos novos, criados só no ajustes.js (A.conteudo.conjuntos): entram no álbum e no sorteio sem mexer no código */
(function () {
  const OK = { comum: 1, raro: 1, epico: 1, lendario: 1 };
  ((A.conteudo && A.conteudo.conjuntos) || []).forEach(c => {
    if (!c || !c.id || CONJ_POR_ID[c.id] || !Array.isArray(c.itens)) return;
    const itens = c.itens.filter(x => Array.isArray(x) && x[0] && x[1] && x[2] && OK[x[3]] && !ITEM_POR_ID[String(x[0])]);
    if (!itens.length) return;
    const conj = { id: String(c.id), nome: String(c.nome || c.id), e: String(c.e || '🎁'), itens: itens.map(x => [String(x[0]), String(x[1]), String(x[2]), x[3]]), temp: c.temp == null ? null : c.temp };
    CONJUNTOS.push(conj); CONJ_POR_ID[conj.id] = conj;
    conj.itens.forEach(([id, e, n, r]) => { const it = { id, e, n, r, set: conj.id }; ITENS.push(it); ITEM_POR_ID[id] = it; });
  });
})();
/* um conjunto de temporada só sai nas caixas enquanto a temporada dele estiver valendo */
const noSorteio = it => { const c = CONJ_POR_ID[it.set]; return !c || c.temp == null || c.temp === A.temporada.id; };
/* prêmio de completar um conjunto: cresce com a raridade das peças */
function recConjunto(c) {
  const v = ITENS.filter(i => i.set === c.id).reduce((s, i) => s + RARIDADES[i.r].valor, 0);
  return { m: 150 * v, b: 1 + Math.floor(v / 8), xp: 40 * v };
}

/* Marcos: guardar cópias da mesma figurinha rende XP e moedas. Os valores abaixo valem para a Comum e são multiplicados pelo peso (f) da raridade. */
const MARCOS = [
  { n: 3,  xp: 75,  m: 225 },
  { n: 6,  xp: 110, m: 340 },
  { n: 10, xp: 150, m: 450 },
  { n: 16, xp: 225, m: 680 },
  { n: 25, xp: 340, m: 1000 }
];
const recMarco = (raridade, i) => { const f = RARIDADES[raridade].f, t = MARCOS[i]; return { xp: t.xp * f, m: t.m * f }; };

/* ----- conquistas ----- */
const nJogosJogados = (s, min) => ORDEM_JOGOS.filter(j => s.stats.porJogo[j] && s.stats.porJogo[j].r >= (min || 1)).length;
const nItens = s => Object.keys(s.prateleira).length;
const nLend = s => ITENS.filter(i => i.r === 'lendario' && s.prateleira[i.id]).length;
const nBrilho = s => Object.keys(s.brilho || {}).filter(k => s.brilho[k] > 0).length;
const nConj = s => Object.keys(s.conjuntos || {}).length;
const nivelDe = s => nivelDeXp(s.xp);
const CONQUISTAS = [
  { id: 'primeira', e: '🎟️', n: 'Primeira rodada', d: 'Jogue uma rodada em qualquer barraca.', rec: { m: 50 }, ok: s => s.stats.contadas >= 1 },
  { id: 'r10', e: '🎯', n: 'Pegando o jeito', d: 'Jogue 10 rodadas.', rec: { m: 100 }, ok: s => s.stats.contadas >= 10 },
  { id: 'r100', e: '🎡', n: 'Frequentador', d: 'Jogue 100 rodadas.', rec: { m: 300, b: 1 }, ok: s => s.stats.contadas >= 100 },
  { id: 'r500', e: '🎪', n: 'Cliente de casa', d: 'Jogue 500 rodadas.', rec: { m: 800, b: 2 }, ok: s => s.stats.contadas >= 500 },
  { id: 'r2000', e: '🏟️', n: 'Mora no parque', d: 'Jogue 2.000 rodadas.', rec: { m: 2000, b: 3 }, ok: s => s.stats.contadas >= 2000 },
  { id: 'r10000', e: '🏛️', n: 'Dono da barraca', d: 'Jogue 10.000 rodadas.', rec: { m: 8000, b: 5, pacote: 1 }, ok: s => s.stats.contadas >= 10000 },
  { id: 'v1', e: '✨', n: 'Primeira vitória', d: 'Ganhe uma rodada.', rec: { m: 50 }, ok: s => s.stats.vitorias >= 1 },
  { id: 'v100', e: '🏅', n: 'Cem vitórias', d: 'Ganhe 100 rodadas.', rec: { m: 500, b: 1 }, ok: s => s.stats.vitorias >= 100 },
  { id: 'v1000', e: '🥇', n: 'Mil vitórias', d: 'Ganhe 1.000 rodadas.', rec: { m: 4000, b: 3, pacote: 1 }, ok: s => s.stats.vitorias >= 1000 },
  { id: 'seq5', e: '🔥', n: 'Mão quente', d: 'Ganhe 5 rodadas seguidas.', rec: { m: 200 }, ok: s => s.stats.maiorSeq >= 5 },
  { id: 'seq10', e: '☄️', n: 'Cometa', d: 'Ganhe 10 rodadas seguidas.', rec: { m: 1000, b: 2 }, ok: s => s.stats.maiorSeq >= 10 },
  { id: 'seq15', e: '🌟', n: 'Sem freio', d: 'Ganhe 15 rodadas seguidas.', rec: { m: 4000, b: 3, pacote: 1 }, ok: s => s.stats.maiorSeq >= 15 },
  { id: 'm10', e: '💥', n: 'Dez vezes mais', d: 'Chegue a um multiplicador de 10×.', rec: { m: 200 }, ok: s => s.stats.maiorMult >= 10 },
  { id: 'm100', e: '🌠', n: 'Chuva de estrelas', d: 'Chegue a um multiplicador de 100×.', rec: { m: 800, b: 1 }, ok: s => s.stats.maiorMult >= 100 },
  { id: 'm1000', e: '🌋', n: 'Erupção', d: 'Chegue a um multiplicador de 1.000×.', rec: { m: 3000, b: 3, pacote: 1 }, ok: s => s.stats.maiorMult >= 1000 },
  { id: 'jogos10', e: '🧭', n: 'Explorador', d: 'Jogue em 10 barracas diferentes.', rec: { m: 500, b: 1 }, ok: s => nJogosJogados(s) >= 10 },
  { id: 'todos', e: '🗺️', n: 'Volta completa', d: 'Jogue em todas as barracas de sorte.', rec: { m: 2000, b: 3, pacote: 1 }, ok: s => nJogosJogados(s) >= ORDEM_JOGOS.length },
  { id: 'mestre', e: '🎓', n: 'Sabe de tudo', d: 'Jogue 50 rodadas em 10 barracas diferentes.', rec: { m: 3000, b: 3 }, ok: s => nJogosJogados(s, 50) >= 10 },
  { id: 'treino4', e: '🏋️', n: 'Treino completo', d: 'Jogue todos os jogos de treino.', rec: { m: 500, b: 1 }, ok: s => ORDEM_TREINO.every(j => s.stats.porJogo[j] && s.stats.porJogo[j].r > 0) },
  { id: 'treino50', e: '💪', n: 'Aquecimento', d: 'Jogue 50 rodadas de treino.', rec: { m: 400 }, ok: s => s.stats.treino >= 50 },
  { id: 'treino300', e: '🧗', n: 'Ritmo de atleta', d: 'Jogue 300 rodadas de treino.', rec: { m: 1500, b: 1 }, ok: s => s.stats.treino >= 300 },
  { id: 'sala1', e: '📡', n: 'Ao vivo', d: 'Jogue uma rodada em uma Sala ao Vivo.', rec: { m: 200 }, ok: s => s.stats.salas >= 1 },
  { id: 'sala50', e: '🎙️', n: 'Fã de plateia', d: 'Jogue 50 rodadas nas Salas ao Vivo.', rec: { m: 1500, b: 2 }, ok: s => s.stats.salas >= 50 },
  { id: 'gemas10', e: '💎', n: 'Garimpeiro', d: 'Abra 10 gemas numa rodada do Mines.', rec: { m: 1500, b: 2 }, ok: s => s.stats.gemasMax >= 10 },
  { id: 'max', e: '🎰', n: 'Ousadia', d: 'Faça uma aposta no valor máximo.', rec: { m: 100 }, ok: s => s.stats.apostouMax },
  { id: 'n5', e: '⭐', n: 'Nível 5', d: 'Chegue ao nível 5 (Bronze).', rec: { m: 300 }, ok: s => nivelDe(s) >= 5 },
  { id: 'n10', e: '🌟', n: 'Nível 10', d: 'Chegue ao nível 10 (Prata).', rec: { m: 700, b: 2 }, ok: s => nivelDe(s) >= 10 },
  { id: 'n20', e: '🏅', n: 'Nível 20', d: 'Chegue ao nível 20.', rec: { m: 2000, b: 3 }, ok: s => nivelDe(s) >= 20 },
  { id: 'n30', e: '🔮', n: 'Épico', d: 'Chegue ao nível 30 e entre na faixa Épico.', rec: { m: 5000, b: 3, pacote: 1 }, ok: s => nivelDe(s) >= 30 },
  { id: 'n50', e: '👑', n: 'Lendário', d: 'Chegue ao nível 50 e entre na faixa Lendário.', rec: { m: 12000, b: 5, pacote: 2 }, ok: s => nivelDe(s) >= 50 },
  { id: 'n75', e: '🌌', n: 'Mítico', d: 'Chegue ao nível 75 e entre na faixa Mítico.', rec: { m: 30000, b: 8, pacote: 3 }, ok: s => nivelDe(s) >= 75 },
  { id: 'n100', e: '🪐', n: 'Nível 100', d: 'Chegue ao nível 100.', rec: { m: 60000, b: 10, pacote: 5 }, ok: s => nivelDe(s) >= 100 },
  { id: 'p3', e: '🎁', n: 'Três dias seguidos', d: 'Pegue o presente diário 3 dias seguidos.', rec: { m: 100 }, ok: s => s.presente.melhor >= 3 },
  { id: 'p7', e: '📅', n: 'Semana completa', d: 'Pegue o presente diário 7 dias seguidos.', rec: { m: 500, b: 1 }, ok: s => s.presente.melhor >= 7 },
  { id: 'p14', e: '🗓️', n: 'Duas semanas', d: 'Pegue o presente diário 14 dias seguidos.', rec: { m: 1500, b: 2 }, ok: s => s.presente.melhor >= 14 },
  { id: 'p30', e: '📆', n: 'Mês de parque', d: 'Pegue o presente diário 30 dias seguidos.', rec: { m: 5000, b: 5, pacote: 1 }, ok: s => s.presente.melhor >= 30 },
  { id: 'p100', e: '🏆', n: 'Cem dias', d: 'Pegue o presente diário 100 dias seguidos.', rec: { m: 20000, b: 10, pacote: 3 }, ok: s => s.presente.melhor >= 100 },
  { id: 'd1', e: '🧩', n: 'Desafiante', d: 'Complete um Desafio do Dia.', rec: { m: 200 }, ok: s => s.desafio.total >= 1 },
  { id: 'd7', e: '🏁', n: 'Maratona', d: 'Complete 7 Desafios do Dia.', rec: { m: 1500, b: 2 }, ok: s => s.desafio.total >= 7 },
  { id: 'd30', e: '🧠', n: 'Mente afiada', d: 'Complete 30 Desafios do Dia.', rec: { m: 5000, b: 4, pacote: 1 }, ok: s => s.desafio.total >= 30 },
  { id: 'roda', e: '🎡', n: 'Girou a sorte', d: 'Gire a roda do dia.', rec: { m: 50 }, ok: s => s.roda.giros >= 1 },
  { id: 'c10', e: '🧺', n: 'Colecionador', d: 'Tenha 10 figurinhas diferentes.', rec: { m: 500, b: 1 }, ok: s => nItens(s) >= 10 },
  { id: 'c30', e: '📚', n: 'Álbum a todo vapor', d: 'Tenha 30 figurinhas diferentes.', rec: { m: 2000, b: 2 }, ok: s => nItens(s) >= 30 },
  { id: 'c60', e: '🏛️', n: 'Museu do parque', d: 'Tenha 60 figurinhas diferentes.', rec: { m: 6000, b: 4, pacote: 1 }, ok: s => nItens(s) >= 60 },
  { id: 'c90', e: '🌈', n: 'Álbum completo', d: 'Complete as 90 figurinhas do álbum principal.', rec: { m: 30000, b: 10, pacote: 5 }, ok: s => ITENS.slice(0, N_BASE_ITENS).every(i => s.prateleira[i.id]) },
  { id: 'lend', e: '👑', n: 'Achado raro', d: 'Tire uma figurinha lendária.', rec: { m: 1000 }, ok: s => nLend(s) >= 1 },
  { id: 'lend5', e: '💫', n: 'Cinco lendas', d: 'Tenha 5 figurinhas lendárias diferentes.', rec: { m: 6000, b: 3, pacote: 1 }, ok: s => nLend(s) >= 5 },
  { id: 'lend14', e: '🌠', n: 'Todas as lendas', d: 'Tenha todas as figurinhas lendárias.', rec: { m: 25000, b: 8, pacote: 3 }, ok: s => nLend(s) >= N_BASE_LEND },
  { id: 'conj1', e: '🧷', n: 'Primeiro conjunto', d: 'Complete um conjunto de figurinhas.', rec: { m: 1000, b: 1 }, ok: s => nConj(s) >= 1 },
  { id: 'conj5', e: '🧵', n: 'Cinco conjuntos', d: 'Complete 5 conjuntos.', rec: { m: 6000, b: 3, pacote: 1 }, ok: s => nConj(s) >= 5 },
  { id: 'conj15', e: '🧶', n: 'Todos os conjuntos', d: 'Complete os 15 conjuntos.', rec: { m: 40000, b: 10, pacote: 4 }, ok: s => CONJUNTOS.slice(0, N_BASE_CONJ).every(c => s.conjuntos[c.id]) },
  { id: 'brilho1', e: '✨', n: 'Brilhou!', d: 'Tire uma figurinha brilhante.', rec: { m: 500, b: 1 }, ok: s => nBrilho(s) >= 1 },
  { id: 'brilho10', e: '🌟', n: 'Coleção brilhante', d: 'Tenha 10 figurinhas brilhantes diferentes.', rec: { m: 4000, b: 3, pacote: 1 }, ok: s => nBrilho(s) >= 10 },
  { id: 'brilho30', e: '💎', n: 'Tudo reluz', d: 'Tenha 30 figurinhas brilhantes diferentes.', rec: { m: 20000, b: 8, pacote: 3 }, ok: s => nBrilho(s) >= 30 },
  { id: 'troca1', e: '🔁', n: 'Primeira troca', d: 'Troque uma figurinha repetida por bilhete.', rec: { m: 100 }, ok: s => s.stats.trocas >= 1 },
  { id: 'troca50', e: '♻️', n: 'Mesa de trocas', d: 'Troque 50 repetidas por bilhetes.', rec: { m: 1500, b: 1 }, ok: s => s.stats.trocas >= 50 },
  { id: 'marco1', e: '🎖️', n: 'Primeiro marco', d: 'Resgate o marco de uma figurinha guardada.', rec: { m: 300 }, ok: s => s.stats.marcos >= 1 },
  { id: 'marco25', e: '🏵️', n: 'Guardião', d: 'Resgate 25 marcos de figurinhas.', rec: { m: 4000, b: 3 }, ok: s => s.stats.marcos >= 25 },
  { id: 'miss10', e: '📋', n: 'Tarefeiro', d: 'Conclua 10 missões.', rec: { m: 500, b: 1 }, ok: s => s.stats.missoesFeitas >= 10 },
  { id: 'miss50', e: '🗒️', n: 'Agenda cheia', d: 'Conclua 50 missões.', rec: { m: 2500, b: 2 }, ok: s => s.stats.missoesFeitas >= 50 },
  { id: 'miss200', e: '🗂️', n: 'Dono da agenda', d: 'Conclua 200 missões.', rec: { m: 10000, b: 6, pacote: 2 }, ok: s => s.stats.missoesFeitas >= 200 },
  { id: 'dia1', e: '☀️', n: 'Dia completo', d: 'Conclua todas as missões de um dia.', rec: { m: 400, b: 1 }, ok: s => s.stats.diasCompletos >= 1 },
  { id: 'dia7', e: '🌞', n: 'Sete dias completos', d: 'Conclua todas as missões de 7 dias.', rec: { m: 3000, b: 3 }, ok: s => s.stats.diasCompletos >= 7 },
  { id: 'dia30', e: '🌅', n: 'Trinta dias completos', d: 'Conclua todas as missões de 30 dias.', rec: { m: 15000, b: 6, pacote: 2 }, ok: s => s.stats.diasCompletos >= 30 },
  { id: 'sem1', e: '📈', n: 'Semana completa de missões', d: 'Conclua todas as missões de uma semana.', rec: { m: 2000, b: 2 }, ok: s => s.stats.semanasCompletas >= 1 },
  { id: 'sem4', e: '📊', n: 'Mês de missões', d: 'Conclua todas as missões de 4 semanas.', rec: { m: 8000, b: 4, pacote: 1 }, ok: s => s.stats.semanasCompletas >= 4 },
  { id: 'selo10', e: '📔', n: 'Passaporte cheio', d: 'Junte 10 selos do Passaporte em um dia.', rec: { m: 1000, b: 1 }, ok: s => s.stats.selosMax >= 10 },
  { id: 'selo20', e: '📕', n: 'Passaporte de ouro', d: 'Junte 20 selos do Passaporte em um dia.', rec: { m: 6000, b: 3, pacote: 1 }, ok: s => s.stats.selosMax >= 20 },
  { id: 'compra1', e: '🛒', n: 'Primeira compra', d: 'Compre um bilhete com moedas.', rec: { m: 100 }, ok: s => s.stats.compras >= 1 },
  { id: 'compra50', e: '🧾', n: 'Cliente fiel da bilheteria', d: 'Compre 50 bilhetes com moedas.', rec: { m: 2000, b: 2 }, ok: s => s.stats.compras >= 50 },
  { id: 'instalou', e: '📱', n: 'App no bolso', d: 'Abra o Parque instalado no aparelho.', rec: { m: 500 }, ok: s => !!s.perfil.instalou },
  { id: 'rico', e: '💰', n: 'Cofre cheio', d: 'Chegue a 10.000 moedas.', rec: { b: 1 }, ok: s => s.saldo >= 1000000 },
  { id: 'rico100', e: '🏦', n: 'Banco do parque', d: 'Chegue a 100.000 moedas.', rec: { b: 3, pacote: 1 }, ok: s => s.saldo >= 10000000 }
];

/* ---------- Barraca de Prêmios: XP, níveis, missões, presente, roda e desafio ---------- */
/* ritmo: o XP vale o mesmo em toda rodada (não depende da aposta). Rodada muito rápida ou além do limite do dia no mesmo jogo rende só uma parte. */
const GAP_MS = 2500, COTA_DIA = 40, XP_BASE = 8, XP_VITORIA = 4, XP_GRANDE = 8, XP_TREINO = 6, XP_SELO = 10, XP_REDUZIDO = 0.25;
const TREINO_LIM = { porRodada: 20, porDia: 300 };
const PASSAPORTE = [
  { n: 3,  rec: { m: 150 } }, { n: 6, rec: { m: 300, b: 1 } }, { n: 10, rec: { m: 600, pacote: 1 } }, { n: 15, rec: { m: 1000, b: 2 } }
];
const PRESENCA = [
  { n: 14, rec: { m: 1500, b: 2, pacote: 1 } }, { n: 30, rec: { m: 5000, b: 4, pacote: 2 } }, { n: 60, rec: { m: 10000, b: 6, pacote: 3 } },
  { n: 100, rec: { m: 20000, b: 10, pacote: 5 } }, { n: 200, rec: { m: 40000, b: 15, pacote: 8 } }, { n: 365, rec: { m: 100000, b: 30, pacote: 15 } }
];
const REC_DIA = [{ m: 100, xp: 40 }, { m: 180, xp: 70 }, { m: 300, xp: 110, b: 1 }];
const REC_SEM = [{ m: 1000, xp: 200, b: 1 }, { m: 1600, xp: 300, b: 2 }, { m: 2400, xp: 450, b: 3 }];
const REC_MES = [{ m: 5000, xp: 600, b: 3 }, { m: 8000, xp: 900, b: 4, pacote: 1 }, { m: 12000, xp: 1500, b: 5, pacote: 2 }];
const BAU_DIA = { m: 500, xp: 150, b: 1, pacote: 1 }, BAU_SEM = { m: 3000, xp: 500, b: 3, pacote: 2 };

/* roteiro: missões em sequência, uma de cada vez, que apresentam o parque e dão um prêmio grande no fim */
const CADEIA = [
  { k: 'rod', meta: 1, rec: { m: 100 } }, { k: 'rod', meta: 5, rec: { m: 150 } }, { k: 'vit', meta: 2, rec: { m: 150 } },
  { k: 'jog', meta: 3, rec: { m: 200, b: 1 } }, { k: 'cx', meta: 1, rec: { m: 200 } }, { k: 'pres', meta: 1, rec: { m: 200 } },
  { k: 'des', meta: 1, rec: { m: 300, b: 1 } }, { k: 'trn', meta: 3, rec: { m: 300 } }, { k: 'peq', meta: 10, rec: { m: 300 } },
  { k: 'mult', meta: 5, rec: { m: 400, b: 1 } }, { k: 'rep', meta: 1, rec: { m: 400 } }, { k: 'miss', meta: 3, rec: { m: 500, b: 1 } },
  { k: 'rod', meta: 30, rec: { m: 500 } }, { k: 'jogT', meta: 8, rec: { m: 800, b: 1 } }, { k: 'niv', meta: 10, rec: { m: 1000, b: 2 } },
  { k: 'conj', meta: 1, rec: { m: 2000, b: 3, pacote: 2 } }
];

function txtRec(r) {
  const t = [];
  if (r.m) t.push(`${fmt.num(r.m)} moedas`);
  if (r.b) t.push(`${r.b} ${r.b > 1 ? 'bilhetes' : 'bilhete'}`);
  if (r.pacote) t.push(`${r.pacote} ${r.pacote > 1 ? 'pacotes' : 'pacote'} de figurinha rara`);
  if (r.xp) t.push(`${fmt.num(r.xp)} XP`);
  if (r.av) t.push(`avatar ${r.av}`);
  if (r.tema && TEMAS[r.tema]) t.push(`tema ${TEMAS[r.tema].nome}`);
  return t.join(' + ');
}
/* entrega um prêmio (moedas, bilhetes, pacotes, XP, avatar, tema). O XP pode subir de nível e entregar o prêmio do nível. */
function pagarRec(r, o) {
  if (!r) return;
  if (r.m) S.saldo += Math.round(r.m * 100);
  if (r.b) S.bilhetes += r.b;
  if (r.pacote) S.pacotes += r.pacote;
  if (r.av && S.desbloq.avatares.indexOf(r.av) < 0) S.desbloq.avatares.push(r.av);
  if (r.tema && S.desbloq.temas.indexOf(r.tema) < 0) S.desbloq.temas.push(r.tema);
  if (r.xp && !(o && o.semXp)) darXp(r.xp);
}
function darXp(xp, reduzido) {
  xp = Math.max(0, Math.round(xp)); if (!xp) return [];
  S.xp += xp; S.passe.xp += xp; S.missoes.semXp += xp; S.missoes.mesXp += xp;
  const alvo = nivelDeXp(S.xp), subiu = [];
  while (S.nivelPago < alvo) { const n = ++S.nivelPago, r = recNivel(n); pagarRec(r); subiu.push({ n, rec: r }); }
  emit('xp', { xp, reduzido: !!reduzido });
  if (subiu.length) emit('nivel', { n: alvo, faixa: faixaDoNivel(alvo), subiu, faixaNova: subiu.some(s => s.rec.faixa), limite: apostaMaxDoNivel(alvo), limiteAntes: apostaMaxDoNivel(alvo - subiu.length) });
  return subiu;
}

/* ---------- multiplicadores de XP: fim de semana, hora dourada e eventos ---------- */
function eventoAgora() {
  const hoje = dia();
  return (A.eventos || []).find(e => e && e.inicio <= hoje && hoje <= e.fim) || null;
}
function multXp() {
  const m = []; let f = 1;
  if (fimDeSemana() && A.xpFimDeSemana > 1) { f *= A.xpFimDeSemana; m.push('Fim de semana'); }
  const hd = A.horaDourada;
  if (hd && hd.xp > 1) { const hr = agoraD().getHours(); if (hr >= hd.inicio && hr < hd.fim) { f *= hd.xp; m.push('Hora dourada'); } }
  const ev = eventoAgora(); if (ev && ev.xp > 1) { f *= ev.xp; m.push(ev.nome); }
  return { f: Math.min(f, 4), motivos: m };
}
function jogoDoDia() { return ORDEM_JOGOS[semente('jd' + dia()).int(ORDEM_JOGOS.length)]; }

/* ---------- missões ---------- */
function txtMissao(it) {
  const nome = it.j && JOGOS[it.j] ? JOGOS[it.j].nome : '', n = fmt.num(it.meta);
  switch (it.k) {
    case 'rod': return nome ? `Jogue ${n} rodadas no ${nome}` : `Jogue ${n} rodadas`;
    case 'vit': return nome ? `Ganhe ${n} rodadas no ${nome}` : `Ganhe ${n} rodadas`;
    case 'mult': return `Chegue a ${n}× em uma rodada`;
    case 'jog': return `Jogue em ${n} barracas diferentes`;
    case 'jogT': return `Jogue em ${n} barracas diferentes (no total)`;
    case 'peq': return `Jogue ${n} rodadas apostando até 20 moedas`;
    case 'seq': return `Ganhe ${n} rodadas seguidas`;
    case 'trn': return `Jogue ${n} rodadas de treino`;
    case 'sal': return `Jogue ${n} rodadas nas Salas ao Vivo`;
    case 'sel': return `Junte ${n} selos no Passaporte de hoje`;
    case 'cx': return it.meta === 1 ? 'Abra 1 caixa-surpresa' : `Abra ${n} caixas-surpresa`;
    case 'des': return it.meta > 1 ? `Complete ${n} Desafios do Dia` : 'Complete o Desafio do Dia';
    case 'pres': return 'Pegue o presente do dia';
    case 'roda': return 'Gire a roda do dia';
    case 'rep': return 'Troque uma repetida ou resgate um marco';
    case 'miss': return `Cumpra ${n} missões do dia`;
    case 'dias': return `Jogue em ${n} dias diferentes`;
    case 'xps': return `Ganhe ${n} XP`;
    case 'niv': return `Chegue ao nível ${n}`;
    case 'conj': return 'Complete um conjunto de figurinhas';
    default: return 'Missão';
  }
}
const mk = (k, meta, j, dif, tabela) => ({ k, j: j || null, meta, dif, rec: Object.assign({}, tabela[dif]), prog: 0, res: false });
const temNuvem = () => !!(A.nuvem && A.nuvem.apiKey);

function gerarDiarias(rnd, nivel) {
  const esc = 1 + Math.min(1, nivel / 60), esca = v => Math.max(1, Math.round(v * esc));
  const pick = a => a[rnd.int(a.length)], d3 = () => rnd.int(3), T = REC_DIA;
  const jd = jogoDoDia(), A1 = rnd.int(100) < 40 ? jd : pick(ORDEM_JOGOS);
  let B1; do { B1 = pick(ORDEM_JOGOS); } while (B1 === A1);
  const out = [];
  { const i = d3(); out.push(mk('rod', esca([12, 18, 25][i]), null, i, T)); }
  { const i = d3(); out.push(mk('rod', esca([6, 8, 10][i]), A1, i, T)); }
  { const o = pick(['jog', 'trn', 'sel']), i = d3();
    out.push(o === 'jog' ? mk('jog', [3, 4, 5][i], null, i, T) : o === 'trn' ? mk('trn', esca([3, 5, 8][i]), null, i, T) : mk('sel', [3, 4, 6][i], null, i, T)); }
  { const o = pick(['vit', 'mult', 'seq', 'peq', 'vitJ']), i = d3();
    out.push(o === 'vit' ? mk('vit', esca([4, 6, 9][i]), null, i, T) : o === 'mult' ? mk('mult', [3, 5, 10][i], null, i, T) : o === 'seq' ? mk('seq', [2, 3, 4][i], null, i, T)
      : o === 'peq' ? mk('peq', esca([8, 12, 18][i]), null, i, T) : mk('vit', [2, 3, 4][i], B1, i, T)); }
  { const o = pick(['cx', 'des', 'pres', 'roda', 'rep', temNuvem() ? 'sal' : 'cx']), i = d3();
    out.push(o === 'cx' ? mk('cx', [1, 1, 2][i], null, Math.min(i, 1), T) : o === 'des' ? mk('des', 1, null, 1, T) : o === 'pres' ? mk('pres', 1, null, 0, T)
      : o === 'roda' ? mk('roda', 1, null, 0, T) : o === 'rep' ? mk('rep', 1, null, 1, T) : mk('sal', [2, 3, 5][i], null, i, T)); }
  return out;
}
function gerarSemanais(rnd, nivel) {
  const esc = 1 + Math.min(1, nivel / 60), esca = v => Math.max(1, Math.round(v * esc));
  const pick = a => a[rnd.int(a.length)], d3 = () => rnd.int(3), T = REC_SEM, out = [];
  { const i = d3(); out.push(mk('rod', esca([120, 160, 200][i]), null, i, T)); }
  { const i = d3(); out.push(mk('jog', [8, 10, 12][i], null, i, T)); }
  { const o = pick(['vit', 'dias', 'xps', 'miss']), i = d3();
    out.push(o === 'vit' ? mk('vit', esca([50, 70, 90][i]), null, i, T) : o === 'dias' ? mk('dias', [4, 5, 6][i], null, i, T)
      : o === 'xps' ? mk('xps', esca([2500, 3500, 5000][i]), null, i, T) : mk('miss', [10, 14, 18][i], null, i, T)); }
  { const o = pick(['mult', 'seq', 'trn', 'cx', 'des']), i = d3();
    out.push(o === 'mult' ? mk('mult', [20, 35, 60][i], null, i, T) : o === 'seq' ? mk('seq', [5, 6, 7][i], null, i, T) : o === 'trn' ? mk('trn', esca([30, 45, 60][i]), null, i, T)
      : o === 'cx' ? mk('cx', [6, 9, 12][i], null, i, T) : mk('des', [4, 5, 6][i], null, i, T)); }
  return out;
}
function gerarMensais() {
  return [mk('miss', 40, null, 0, REC_MES), mk('rod', 1500, null, 1, REC_MES), mk('xps', 25000, null, 2, REC_MES)];
}
function mesId(d) { d = d || agoraD(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
function garantirMissoes() {
  const M = S.missoes, hoje = dia(), sem = semanaId(), mes = mesId(), nivel = nivelDeXp(S.xp);
  if (M.dia !== hoje) {
    M.dia = hoje; M.jogos = []; M.trocou = false; M.trocas = 0; M.bau.dia = false;
    M.lista = gerarDiarias(semente('m2' + hoje), nivel);
  }
  if (M.semana !== sem) {
    M.semana = sem; M.semJogos = []; M.semDias = []; M.semXp = 0; M.semMiss = 0; M.bau.sem = false;
    M.sem = gerarSemanais(semente('s2' + sem), nivel);
  }
  if (M.mes !== mes) { M.mes = mes; M.mesXp = 0; M.mesMiss = 0; M.meta = gerarMensais(); }
}
function viradaDoDia() {
  const hoje = dia();
  if (S.ritmo.dia !== hoje) S.ritmo = { dia: hoje, ult: S.ritmo.ult || 0, j: {}, tm: 0 };
  if (S.passaporte.dia !== hoje) S.passaporte = { dia: hoje, j: [], pegos: [] };
  if (S.compra.dia !== hoje) S.compra = { dia: hoje, n: 0 };
  garantirMissoes();
  if (!S.checouConjuntos) { S.checouConjuntos = true; Prem.verConjuntos(); }
}
function progMissao(it, res) {
  if (it.res) return;
  const jogoOk = !it.j || it.j === res.jogo;
  switch (it.k) {
    case 'rod': if (jogoOk && !res.treino) it.prog += 1; break;
    case 'vit': if (jogoOk && res.ganhou && !res.treino) it.prog += 1; break;
    case 'mult': if (jogoOk && !res.treino) it.prog = Math.max(it.prog, res.mult); break;
    case 'peq': if (!res.treino && res.ap > 0 && res.ap <= 2000) it.prog += 1; break;
    case 'seq': if (!res.treino) { if (res.ganhou) { it.cur = (it.cur || 0) + 1; it.prog = Math.max(it.prog, it.cur); } else it.cur = 0; } break;
    case 'trn': if (res.treino) it.prog += 1; break;
    case 'sal': if (res.sala) it.prog += 1; break;
    default: break;
  }
}
/* missões calculadas a partir do estado (não por evento) */
function progDerivado(it, escopo) {
  const M = S.missoes;
  switch (it.k) {
    case 'jog': return escopo === 'sem' ? M.semJogos.length : M.jogos.length;
    case 'sel': return S.passaporte.j.length;
    case 'dias': return M.semDias.length;
    case 'xps': return escopo === 'mes' ? M.mesXp : M.semXp;
    case 'miss': return escopo === 'mes' ? M.mesMiss : M.semMiss;
    default: return null;
  }
}
function itensDeMissao() { const M = S.missoes; return [].concat(M.lista.map(it => [it, 'dia']), M.sem.map(it => [it, 'sem']), M.meta.map(it => [it, 'mes'])); }
function atualizarDerivadas() { itensDeMissao().forEach(([it, e]) => { const v = progDerivado(it, e); if (v != null && !it.res) it.prog = Math.max(it.prog, v); }); }
function nJogosTotal() { return ORDEM_JOGOS.filter(j => S.stats.porJogo[j] && S.stats.porJogo[j].r > 0).length; }
function cadeiaProg(c, p) {
  switch (c.k) {
    case 'niv': return nivelDeXp(S.xp);
    case 'jogT': return nJogosTotal();
    case 'conj': return Object.keys(S.conjuntos).length;
    case 'miss': return S.stats.missoesFeitas;
    default: return p;
  }
}
function progCadeia(res) {
  const c = CADEIA[S.cadeia.i]; if (!c) return;
  const it = { k: c.k, j: null, prog: S.cadeia.prog, res: false, cur: S.cadeia.cur || 0 };
  progMissao(it, res);
  if (c.k === 'jog') it.prog = Math.max(it.prog, S.missoes.jogos.length);
  S.cadeia.prog = it.prog; S.cadeia.cur = it.cur;
}

/* ---------- passaporte do dia ---------- */
function passaporteVer() {
  const P = S.passaporte;
  PASSAPORTE.forEach((t, i) => {
    if (P.j.length >= t.n && P.pegos.indexOf(i) < 0) { P.pegos.push(i); pagarRec(t.rec); UI.toast(`Passaporte: ${t.n} selos! ${txtRec(t.rec)}.`, 'moeda'); emit('passaporte', { n: t.n, rec: t.rec }); }
  });
}

/* ---------- maestria por jogo ---------- */
const MAESTRIA_R = [25, 100, 500], MAESTRIA_V = [10, 50, 250], MAESTRIA_T = [30, 150, 600];
const MAESTRIA_M = { padrao: [5, 25, 100], roleta: [2, 5, 14], corrida: [3, 8, 19], hotline: [2, 10, 100], roda: [3, 10, 40], diamantes: [3, 10, 50], joquempo: null,
  /* jogos de pagamento limitado: o maior prêmio possível é pequeno, então a meta de multiplicador some ou fica alcançável */
  banqueiro: [2, 3, 5], portas: null, vinte: null, ponto: null, duelodados: null, caracara: null, bingao: null, tabuleiro: null };
const REC_MAESTRIA = [{ m: 300, xp: 60 }, { m: 900, xp: 150, b: 1 }, { m: 2500, xp: 400, b: 2, pacote: 1 }];
function maestriaDe(jogo) {
  const j = S.stats.porJogo[jogo] || { r: 0, v: 0, mm: 0 }, treino = !!(JOGOS[jogo] && JOGOS[jogo].treino);
  const lista = [{ k: 'r', nome: 'Rodadas', metas: treino ? MAESTRIA_T : MAESTRIA_R, valor: j.r }];
  if (!treino) {
    lista.push({ k: 'v', nome: 'Vitórias', metas: MAESTRIA_V, valor: j.v });
    const m = MAESTRIA_M[jogo] === undefined ? MAESTRIA_M.padrao : MAESTRIA_M[jogo];
    if (m) lista.push({ k: 'm', nome: 'Maior multiplicador', metas: m, valor: j.mm, mult: true });
  }
  return lista.map(l => Object.assign(l, { pegos: S.maestria[jogo + ':' + l.k] || 0 }));
}
function verMaestria(jogo) {
  const soma = { m: 0, xp: 0, b: 0, pacote: 0 }; let n = 0, ultimo = null;
  maestriaDe(jogo).forEach(l => {
    while (l.pegos < 3 && l.valor >= l.metas[l.pegos]) {
      const rec = REC_MAESTRIA[l.pegos]; l.pegos++; S.maestria[jogo + ':' + l.k] = l.pegos;
      pagarRec(rec); n++; ultimo = { l, rec }; emit('maestria', { jogo, k: l.k, nivel: l.pegos });
      soma.m += rec.m || 0; soma.xp += rec.xp || 0; soma.b += rec.b || 0; soma.pacote += rec.pacote || 0;
    }
  });
  /* várias estrelas na mesma rodada viram um aviso só */
  if (n === 1) UI.toast(`Maestria ${JOGOS[jogo].nome} (${ultimo.l.nome}), nível ${ultimo.l.pegos}: ${txtRec(ultimo.rec)}.`, 'conquista');
  else if (n > 1) UI.toast(`Maestria ${JOGOS[jogo].nome}: ${n} estrelas de uma vez! ${txtRec(soma)}.`, 'conquista');
}

/* ---------- conquistas ---------- */
function verConquistas() {
  let novas = 0;
  for (const c of CONQUISTAS) {
    if (S.conquistas[c.id]) continue;
    let ok = false; try { ok = c.ok(S); } catch (e) { ok = false; }
    if (!ok) continue;
    S.conquistas[c.id] = Date.now(); novas++;
    pagarRec(c.rec);
    UI.toast(`Conquista: ${c.n}. +${txtRec(c.rec)}.`, 'conquista');
  }
  if (novas) { salvar(); emit('saldo', 0); }
}

const Prem = {
  AVATARES, RODA, ITENS, ITEM_POR_ID, CONJUNTOS, CONJ_POR_ID, RARIDADES, ORDEM_RARIDADES, PITY, MARCOS, CONQUISTAS, CADEIA, PASSAPORTE, PRESENCA, FAIXAS, LIBERA,
  BAU_DIA, BAU_SEM, REC_MAESTRIA, GAP_MS, COTA_DIA, XP_BASE, XP_VITORIA, XP_GRANDE, XP_TREINO, XP_SELO, XP_REDUZIDO, TREINO_LIM,
  txtRec, txtMissao, pagarRec, darXp, recNivel, recMarco, recConjunto, eventoAgora, multXp, jogoDoDia, mesId, maestriaDe, verMaestria, verConquistas,
  dia: viradaDoDia, garantirMissoes,

  /* chamado pelo Eco.encerrar (e pelo treino) a cada rodada. Devolve o que a rodada rendeu. */
  processarRodada(res) {
    viradaDoDia();
    const R = S.ritmo, t = Date.now(), n = R.j[res.jogo] || 0, M = S.missoes;
    let conta = true, motivo = '';
    if (t - R.ult < GAP_MS) { conta = false; motivo = 'rapida'; }
    else if (n >= COTA_DIA) { conta = false; motivo = 'cota'; }
    const base = (res.treino ? XP_TREINO : XP_BASE) + (res.ganhou ? XP_VITORIA : 0) + (!res.treino && res.mult >= 10 ? XP_GRANDE : 0);
    let xp, selo = false, bonus = [];
    if (conta) {
      R.ult = t; R.j[res.jogo] = n + 1; if (!res.treino) S.stats.contadas++;
      const fx = multXp(); let f = fx.f; bonus = fx.motivos.slice();
      if (!res.treino && jogoDoDia() === res.jogo) { f *= 1.5; bonus.push('Jogo do dia'); }
      xp = Math.round(base * Math.min(f, 4.5));
      const P = S.passaporte;
      if (P.j.indexOf(res.jogo) < 0) { P.j.push(res.jogo); selo = true; xp += XP_SELO; S.stats.selosMax = Math.max(S.stats.selosMax, P.j.length); }
      if (!res.treino) { if (M.jogos.indexOf(res.jogo) < 0) M.jogos.push(res.jogo); if (M.semJogos.indexOf(res.jogo) < 0) M.semJogos.push(res.jogo); }
      const hoje = dia(); if (M.semDias.indexOf(hoje) < 0) M.semDias.push(hoje);
      itensDeMissao().forEach(([it]) => progMissao(it, res));
      progCadeia(res);
      if (!res.treino) { S.xpBilhete += 1; if (S.xpBilhete >= 25) { S.xpBilhete -= 25; S.bilhetes += 1; UI.toast('Você ganhou 1 bilhete: 25 rodadas jogadas.', 'bilhete'); } }
    } else xp = Math.max(1, Math.round(base * XP_REDUZIDO));
    darXp(xp, !conta);
    if (selo) passaporteVer();
    atualizarDerivadas();
    verMaestria(res.jogo); verConquistas();
    return { xp, conta, motivo, selo, bonusXp: bonus };
  },
  /* rodada de treino: sem aposta. As moedas pedidas seguem os limites por rodada e por dia e só valem se a rodada contou. */
  treino(jogo, o) {
    viradaDoDia();
    const ganhou = !!o.ganhou, R = S.ritmo;
    let moedas = Math.max(0, Math.min(TREINO_LIM.porRodada, Math.round(o.moedas || 0)));
    moedas = Math.min(moedas, Math.max(0, TREINO_LIM.porDia - R.tm));
    const res = { jogo, ap: 0, pg: 0, lucro: 0, mult: 0, ganhou, treino: true, info: o.info || {}, sala: false, moedas: 0 };
    const st = S.stats; st.treino++;
    const j = st.porJogo[jogo] || (st.porJogo[jogo] = { r: 0, ap: 0, pg: 0, v: 0, mm: 0 }); j.r++; if (ganhou) j.v++;
    Object.assign(res, Prem.processarRodada(res));
    if (res.conta && moedas) { R.tm += moedas; S.saldo += moedas * 100; res.moedas = moedas; emit('saldo', moedas * 100); }
    salvar(); emit('rodada', res);
    return res;
  },
  /* soma progresso a missões por evento (abrir caixa, presente, roda, desafio, troca...) */
  evento(k, n) {
    n = n || 1; viradaDoDia();
    itensDeMissao().forEach(([it]) => { if (it.k === k && !it.res) it.prog += n; });
    const c = CADEIA[S.cadeia.i]; if (c && c.k === k) S.cadeia.prog += n;
  },

  /* ----- nível ----- */
  liberarAteNivel(o, n) {
    for (let i = 2; i <= n; i++) {
      const l = LIBERA[i]; if (!l) continue;
      if (l.av && o.desbloq.avatares.indexOf(l.av) < 0) o.desbloq.avatares.push(l.av);
      if (l.tema && o.desbloq.temas.indexOf(l.tema) < 0) o.desbloq.temas.push(l.tema);
    }
  },
  nivelQueLibera(tipo, valor) { for (let n = 2; n <= 120; n++) { const l = LIBERA[n]; if (l && l[tipo] === valor) return n; } return 0; },
  trilha(de, ate) { const o = []; for (let n = de; n <= ate; n++) o.push({ n, rec: recNivel(n), faixa: faixaDoNivel(n), pago: n <= S.nivelPago }); return o; },

  /* ----- passaporte ----- */
  passaporte() { viradaDoDia(); const P = S.passaporte; return { selos: P.j.slice(), total: P.j.length, tiers: PASSAPORTE.map((t, i) => ({ n: t.n, rec: t.rec, pego: P.pegos.indexOf(i) >= 0 })) }; },

  /* ----- presente diário, com escudo e marcos de dias seguidos ----- */
  presente() {
    const hoje = dia(), p = S.presente, pegou = p.ultimo === hoje;
    let seq = p.seq, escudo = false;
    if (!pegou && p.ultimo) {
      const d = diasEntre(p.ultimo, hoje);
      if (d === 2 && p.escudoSem !== semanaId()) escudo = true;
      else if (d > 1) seq = 0;
    }
    const idx = pegou ? (seq - 1) % 7 : seq % 7, atual = pegou ? seq : seq + 1;
    return { pegou, seq, idx, escudo, escudoLivre: p.escudoSem !== semanaId(), premios: A.presenteDiario, proxMarco: PRESENCA.find(m => m.n >= atual) || null };
  },
  pegarPresente() {
    const st = Prem.presente(); if (st.pegou) return null;
    const pr = A.presenteDiario[st.idx] || A.presenteDiario[0];
    if (st.escudo) S.presente.escudoSem = semanaId();
    S.presente.seq = st.seq + 1; S.presente.ultimo = dia();
    if (S.presente.seq > S.presente.melhor) S.presente.melhor = S.presente.seq;
    if (pr.moedas) S.saldo += Math.round(pr.moedas * 100);
    if (pr.bilhetes) S.bilhetes += pr.bilhetes;
    const marco = PRESENCA.find(m => m.n === S.presente.seq && S.presente.marcos.indexOf(m.n) < 0) || null;
    if (marco) { S.presente.marcos.push(marco.n); pagarRec(marco.rec); }
    Prem.evento('pres'); darXp(30); verConquistas(); salvar(); emit('saldo', 0); emit('presente');
    return Object.assign({}, pr, { marco, usouEscudo: st.escudo });
  },

  /* ----- cofrinho: junta moedas enquanto a pessoa está fora ----- */
  cofre() {
    const c = A.cofre, t = Tempo.agora();
    if (!S.cofre.ultimo) { S.cofre.ultimo = t; salvar(); }
    const min = Math.max(0, (t - S.cofre.ultimo) / 60000), moedas = Math.min(c.maximo, Math.floor(min * c.moedasPorMinuto));
    return { moedas, maximo: c.maximo, cheio: moedas >= c.maximo, pronto: moedas >= c.minimo, minCheio: Math.max(0, Math.ceil((c.maximo / c.moedasPorMinuto) - min)) };
  },
  pegarCofre() {
    const c = Prem.cofre(); if (!c.pronto) return 0;
    S.cofre.ultimo = Tempo.agora(); S.saldo += c.moedas * 100; salvar(); emit('saldo', c.moedas * 100); emit('cofre');
    return c.moedas;
  },
  /* quem volta depois de 3 dias ou mais ganha um agrado */
  boasVindas() {
    const V = S.volta, hoje = dia(); let r = null;
    if (V.visto && V.visto !== hoje) {
      const d = diasEntre(V.visto, hoje);
      if (d >= 3 && V.pago !== hoje) { r = { dias: d, rec: { m: 300, b: 1 } }; V.pago = hoje; pagarRec(r.rec); }
    }
    V.visto = hoje; salvar();
    return r;
  },
  /* bônus único da primeira abertura com o app instalado */
  bonusInstalar() {
    if (S.perfil.instalou) return null;
    S.perfil.instalou = true;
    const r = { m: A.instalar.moedas, b: A.instalar.bilhetes, av: '📱' };
    pagarRec(r); verConquistas(); salvar(); emit('saldo', 0);
    return r;
  },

  /* ----- roda do dia ----- */
  rodaDisponivel() { return S.roda.ultimo !== dia(); },
  /* o giro fica guardado até o prêmio ser pago: se a página fechar durante a animação, o prêmio entra na próxima abertura */
  girarRoda() {
    if (!Prem.rodaDisponivel()) return null;
    const i = randInt(RODA.length), pr = RODA[i];
    S.roda.ultimo = dia(); S.roda.giros++; S.roda.pend = i; salvar();
    return { i, pr, pagar: () => Prem.pagarRodaPendente() };
  },
  pagarRodaPendente() {
    const i = S.roda.pend;
    if (i == null || !RODA[i]) { S.roda.pend = null; return null; }
    const pr = RODA[i]; S.roda.pend = null;
    if (pr.m) S.saldo += pr.m * 100;
    if (pr.b) S.bilhetes += pr.b;
    Prem.evento('roda'); darXp(20); verConquistas(); salvar(); emit('saldo', 0); emit('roda');
    return pr;
  },
  rodaChances() {
    const mapa = {};
    RODA.forEach(s => { const k = s.m ? s.m + ' moedas' : s.b + ' bilhete' + (s.b > 1 ? 's' : ''); mapa[k] = (mapa[k] || 0) + 1; });
    return Object.keys(mapa).map(k => ({ nome: k, chance: mapa[k] / RODA.length * 100 }));
  },

  /* ----- missões ----- */
  missoes() {
    viradaDoDia(); atualizarDerivadas();
    const M = S.missoes;
    const cartao = (it, escopo) => ({ item: it, escopo, texto: txtMissao(it), pronta: !it.res && it.prog >= it.meta, prog: Math.min(it.prog, it.meta), pct: Math.min(100, it.prog / it.meta * 100) });
    const diarias = M.lista.map(it => cartao(it, 'dia')), semanais = M.sem.map(it => cartao(it, 'sem')), mensais = M.meta.map(it => cartao(it, 'mes'));
    return { diarias, semanais, mensais, bauDia: { pronto: diarias.every(x => x.item.res) && !M.bau.dia, pego: M.bau.dia, rec: BAU_DIA }, bauSem: { pronto: semanais.every(x => x.item.res) && !M.bau.sem, pego: M.bau.sem, rec: BAU_SEM }, podeTrocar: !M.trocou };
  },
  resgatarMissao(it) {
    if (!it || it.res || it.prog < it.meta) return false;
    it.res = true; S.stats.missoesFeitas++;
    if (S.missoes.lista.indexOf(it) >= 0) { S.missoes.semMiss++; S.missoes.mesMiss++; }
    pagarRec(it.rec);
    Prem.evento('miss', 0);
    atualizarDerivadas(); verConquistas(); salvar(); emit('saldo', 0); emit('missao');
    return true;
  },
  pegarBau(escopo) {
    const m = Prem.missoes(), M = S.missoes, b = escopo === 'sem' ? m.bauSem : m.bauDia;
    if (!b.pronto) return null;
    M.bau[escopo === 'sem' ? 'sem' : 'dia'] = true;
    if (escopo === 'sem') S.stats.semanasCompletas++; else S.stats.diasCompletos++;
    pagarRec(b.rec); verConquistas(); salvar(); emit('saldo', 0); emit('missao');
    return b.rec;
  },
  /* uma troca de missão por dia, só para missão que ainda não foi cumprida */
  trocarMissao(i) {
    viradaDoDia(); const M = S.missoes, it = M.lista[i];
    if (!it || M.trocou || it.res || it.prog >= it.meta) return false;
    M.trocou = true; M.trocas++;
    const novas = gerarDiarias(semente('r2' + dia() + i + M.trocas), nivelDeXp(S.xp));
    let n = novas[i]; if (n.k === it.k && n.j === it.j) n = novas[(i + 1) % novas.length];
    M.lista[i] = n; salvar(); emit('missao');
    return true;
  },
  /* roteiro do parque */
  cadeia() {
    const i = S.cadeia.i, c = CADEIA[i];
    if (!c) return { feito: true, total: CADEIA.length, i };
    const prog = Math.min(cadeiaProg(c, S.cadeia.prog), c.meta);
    return { feito: false, i, total: CADEIA.length, passo: c, texto: txtMissao({ k: c.k, meta: c.meta, j: null }), prog, pronta: prog >= c.meta, pct: prog / c.meta * 100 };
  },
  resgatarCadeia() {
    const st = Prem.cadeia(); if (st.feito || !st.pronta) return null;
    const rec = st.passo.rec; S.cadeia.i++; S.cadeia.prog = 0; S.cadeia.cur = 0;
    pagarRec(rec); if (S.cadeia.i >= CADEIA.length) UI.toast('Roteiro do Parque completo!', 'conquista');
    verConquistas(); salvar(); emit('saldo', 0); emit('missao');
    return rec;
  },

  /* ----- Desafio do Dia (mesmo tabuleiro do Mines para todos) ----- */
  desafio() {
    const hoje = dia();
    if (S.desafio.dia !== hoje) { S.desafio.dia = hoje; S.desafio.feito = false; S.desafio.gemas = 0; S.desafio.mult = 0; S.desafio.premio = 0; S.desafio.abertas = []; salvar(); }
    return S.desafio;
  },
  concluirDesafio(gemas, mult, premio) {
    const d = Prem.desafio(); if (d.feito) return;
    d.feito = true; d.gemas = gemas; d.mult = mult; d.premio = premio; d.total++;
    d.seq = (d.ultimoFeito && diasEntre(d.ultimoFeito, dia()) === 1) ? d.seq + 1 : 1; d.ultimoFeito = dia();
    if (premio > 0) S.saldo += Math.round(premio * 100);
    Prem.evento('des'); darXp(25); verConquistas(); salvar(); emit('saldo', 0); emit('desafio');
  },
  desafioTabuleiro() {
    const rnd = semente('desafio' + dia());
    const minas = []; const livres = Array.from({ length: 25 }, (_, i) => i);
    for (let k = 0; k < 3; k++) { const j = rnd.int(livres.length); minas.push(livres.splice(j, 1)[0]); }
    return { minas, qtd: 3 };
  }
};

/* ---------- Figurinhas: caixas, repetidas (troca e marcos), brilhantes, conjuntos e compra de bilhete ---------- */
const rankR = r => ORDEM_RARIDADES.indexOf(r);
const BRILHO_CHANCE = { caixa: 0.02, pacote: 0.06 };
const qtdItem = id => { const v = S.prateleira[id]; return typeof v === 'number' ? v : v ? 1 : 0; };
const tamConj = c => c.itens.length;

function tirarRaridade(minimo) {
  const pesos = ORDEM_RARIDADES.filter(r => rankR(r) >= rankR(minimo)).map(r => [r, RARIDADES[r].chance]);
  let r = porPeso(pesos, x => x[1])[0];
  const P = S.pity;
  P.r++; P.e++; P.l++;
  let garantida = false;
  if (P.l >= PITY.lendario && rankR(r) < 3) { r = 'lendario'; garantida = true; }
  else if (P.e >= PITY.epico && rankR(r) < 2) { r = 'epico'; garantida = true; }
  else if (P.r >= PITY.raro && rankR(r) < 1) { r = 'raro'; garantida = true; }
  if (rankR(r) >= 1) P.r = 0; if (rankR(r) >= 2) P.e = 0; if (rankR(r) >= 3) P.l = 0;
  return { r, garantida };
}
/* o que ainda não tem pesa mais no sorteio, para a coleção andar */
function tirarItem(r) {
  const lista = ITENS.filter(i => i.r === r && noSorteio(i));
  return porPeso(lista, i => qtdItem(i.id) ? 1 : 3);
}
function conjuntoCompleto(c) { return c.itens.every(x => qtdItem(x[0]) > 0); }
function verConjuntos() {
  let n = 0;
  CONJUNTOS.forEach(c => {
    if (S.conjuntos[c.id] || !conjuntoCompleto(c)) return;
    S.conjuntos[c.id] = Date.now(); S.stats.conjuntos++; n++;
    const rec = recConjunto(c); pagarRec(rec); Prem.evento('conj', 1);
    UI.toast(`Conjunto completo: ${c.nome}! ${txtRec(rec)}.`, 'conquista'); emit('conjunto', { c, rec });
  });
  return n;
}

Object.assign(Prem, {
  noSorteio, qtdItem, conjuntoCompleto,
  /* abre uma caixa: com bilhete (qualquer raridade) ou com pacote (raro ou melhor garantido) */
  abrirCaixa(origem) {
    const pacote = origem === 'pacote';
    if (pacote ? S.pacotes < 1 : S.bilhetes < 1) return null;
    if (pacote) S.pacotes--; else S.bilhetes--;
    const { r, garantida } = tirarRaridade(pacote ? 'raro' : 'comum');
    const item = tirarItem(r), antes = qtdItem(item.id);
    S.prateleira[item.id] = antes + 1; S.caixas++;
    const brilho = rand() < (pacote ? BRILHO_CHANCE.pacote : BRILHO_CHANCE.caixa);
    if (brilho) S.brilho[item.id] = (S.brilho[item.id] || 0) + 1;
    Prem.evento('cx', 1); darXp(15);
    const conj = verConjuntos();
    verConquistas(); salvar(); emit('caixa'); emit('bilhetes', 0);
    return { item, r, novo: antes === 0, copias: antes + 1, brilho, garantida, conjuntos: conj };
  },
  /* chances mostradas na tela, com as garantias */
  chancesCaixa() { return ORDEM_RARIDADES.map(r => ({ r, nome: RARIDADES[r].nome, chance: RARIDADES[r].efetiva, itens: ITENS.filter(i => i.r === r && noSorteio(i)).length })); },
  garantias() { const P = S.pity; return { raro: Math.max(0, PITY.raro - P.r), epico: Math.max(0, PITY.epico - P.e), lendario: Math.max(0, PITY.lendario - P.l) }; },

  /* ----- repetidas: trocar por bilhete ou guardar para os marcos ----- */
  valorTroca(id, brilho) { const it = ITEM_POR_ID[id]; return it ? RARIDADES[it.r].troca * (brilho ? 4 : 1) : 0; },   /* em quartos de bilhete */
  repetidas(id, brilho) { const n = brilho ? (S.brilho[id] || 0) : qtdItem(id); return Math.max(0, n - 1); },
  trocar(id, qtd, brilho) {
    const it = ITEM_POR_ID[id]; if (!it) return null;
    qtd = Math.min(Math.floor(qtd) || 0, Prem.repetidas(id, brilho)); if (qtd <= 0) return null;
    if (brilho) S.brilho[id] -= qtd; else S.prateleira[id] = qtdItem(id) - qtd;
    S.rep.troco += Prem.valorTroca(id, brilho) * qtd;
    const bil = Math.floor(S.rep.troco / 4); S.rep.troco -= bil * 4; S.bilhetes += bil;
    S.stats.trocas += qtd; Prem.evento('rep', 1);
    verConquistas(); salvar(); emit('caixa'); emit('bilhetes', bil);
    return { qtd, bilhetes: bil, troco: S.rep.troco };
  },
  /* troca as sobras que estão longe do próximo marco; guarda as que estão a uma cópia de chegar lá */
  sobras() {
    const lista = [];
    ITENS.forEach(it => {
      const c = qtdItem(it.id); if (c < 2) return;
      const t = S.rep.marcos[it.id] || 0, prox = MARCOS[t];
      const guardar = prox && c >= prox.n - 1 ? c : 1, qtd = c - guardar;
      if (qtd > 0) lista.push({ it, qtd });
    });
    const quartos = lista.reduce((a, x) => a + x.qtd * RARIDADES[x.it.r].troca, 0);
    return { lista, total: lista.reduce((a, x) => a + x.qtd, 0), bilhetes: Math.floor((S.rep.troco + quartos) / 4) };
  },
  trocarSobras() {
    const sb = Prem.sobras(); if (!sb.total) return null;
    let bil = 0, qtd = 0;
    sb.lista.forEach(x => { const r = Prem.trocar(x.it.id, x.qtd); if (r) { bil += r.bilhetes; qtd += r.qtd; } });
    return { qtd, bilhetes: bil };
  },
  /* marcos: guardar cópias rende XP e moedas. Receber o marco não gasta as cópias, mas trocá-las diminui o que você tem. */
  marcos(id) {
    const it = ITEM_POR_ID[id], c = qtdItem(id), pegos = S.rep.marcos[id] || 0;
    return { copias: c, pegos, tiers: MARCOS.map((m, i) => ({ n: m.n, rec: recMarco(it.r, i), pego: i < pegos, pronto: i === pegos && c >= m.n, falta: Math.max(0, m.n - c) })) };
  },
  resgatarMarco(id) {
    const m = Prem.marcos(id), t = m.tiers[m.pegos]; if (!t || !t.pronto) return null;
    S.rep.marcos[id] = m.pegos + 1; S.stats.marcos++;
    pagarRec(t.rec); Prem.evento('rep', 1); verConquistas(); salvar(); emit('saldo', 0); emit('caixa');
    return t.rec;
  },
  marcosProntos() { return ITENS.filter(it => qtdItem(it.id) > 0 && Prem.marcos(it.id).tiers.some(t => t.pronto)); },
  resgatarTodosMarcos() { let n = 0, m = 0, xp = 0; Prem.marcosProntos().forEach(it => { for (let k = 0; k < 6; k++) { const r = Prem.resgatarMarco(it.id); if (!r) break; n++; m += r.m || 0; xp += r.xp || 0; } }); return n ? { n, m, xp } : null; },
  conjuntosFeitos() { return CONJUNTOS.filter(c => S.conjuntos[c.id]).length; },
  verConjuntos,

  /* ----- bilhete comprado com moedas virtuais ----- */
  bilheteInfo() {
    viradaDoDia(); const B = A.bilhete;
    const feitas = S.compra.n, resta = Math.max(0, B.limiteDia - feitas), preco = Math.round(B.preco * 100);
    return { liga: !!B.compra, preco, limiteDia: B.limiteDia, resta, maxPorSaldo: Math.floor(S.saldo / preco) };
  },
  comprarBilhete(qtd) {
    const i = Prem.bilheteInfo(); if (!i.liga) return null;
    qtd = Math.min(Math.floor(qtd) || 1, i.resta, i.maxPorSaldo); if (qtd <= 0) return null;
    S.saldo -= qtd * i.preco; S.bilhetes += qtd; S.compra.n += qtd; S.stats.compras += qtd;
    verConquistas(); salvar(); emit('saldo', -qtd * i.preco); emit('bilhetes', qtd);
    return { qtd, gasto: qtd * i.preco };
  }
});

/* ---------- Sons (sintetizados no aparelho, sem arquivos) e vibração ---------- */
const reduzMovimento = () => !!(G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches);
let coracaoIv = 0;
const Som = {
  ctx: null,
  _c() {
    if (!S.perfil.som) return null;
    if (!Som.ctx) { const C = G.AudioContext || G.webkitAudioContext; if (!C) return null; try { Som.ctx = new C(); } catch (e) { return null; } }
    if (Som.ctx.state === 'suspended') Som.ctx.resume();
    return Som.ctx;
  },
  nota(freq, dur, o) {
    o = o || {}; const c = Som._c(); if (!c) return;
    const t = c.currentTime + (o.atraso || 0), osc = c.createOscillator(), g = c.createGain();
    osc.type = o.tipo || 'sine'; osc.frequency.setValueAtTime(freq, t);
    if (o.fim) osc.frequency.exponentialRampToValueAtTime(o.fim, t + dur);
    const v = o.vol == null ? 0.13 : o.vol, ataque = o.ataque || 0.012;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(c.destination); osc.start(t); osc.stop(t + dur + 0.03);
  },
  /* ruído com filtro; fim = frequência final do filtro (varredura), tipo = lowpass, highpass ou bandpass */
  ruido(dur, o) {
    o = o || {}; const c = Som._c(); if (!c) return;
    const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    const sobe = !!o.sobe;
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (sobe ? Math.min(1, i / n * 2) * (1 - i / n) * 2 : (1 - i / n));
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + (o.atraso || 0);
    src.buffer = buf; f.type = o.tipoFiltro || 'lowpass'; f.frequency.setValueAtTime(o.filtro || 900, t); if (o.q) f.Q.value = o.q;
    if (o.fim) f.frequency.exponentialRampToValueAtTime(o.fim, t + dur);
    g.gain.value = o.vol == null ? 0.25 : o.vol;
    src.connect(f); f.connect(g); g.connect(c.destination); src.start(t);
  },
  /* sons compostos */
  subida(dur, de, para, vol) { Som.nota(de || 180, dur, { tipo: 'sawtooth', fim: para || 900, vol: vol == null ? 0.05 : vol, ataque: dur * 0.5 }); Som.ruido(dur, { tipoFiltro: 'bandpass', filtro: de || 400, fim: (para || 900) * 3, vol: 0.09, sobe: true, q: 1.5 }); },
  batida(vol) { vol = vol == null ? 0.35 : vol; Som.nota(150, 0.32, { tipo: 'sine', fim: 38, vol }); Som.ruido(0.25, { filtro: 1200, fim: 120, vol: vol * 0.7 }); },
  cristal(n, base) { n = n || 5; base = base || 1046; for (let i = 0; i < n; i++) Som.nota(base * Math.pow(1.122, i * 2), 0.35, { tipo: 'sine', vol: 0.07, atraso: i * 0.055 }); },
  tambor(dur, subindo) { const n = Math.max(6, Math.round(dur * 14)); for (let i = 0; i < n; i++) { const k = i / n, atraso = (subindo ? Math.pow(k, 0.7) : k) * dur; Som.ruido(0.07, { filtro: 500 + k * 900, vol: 0.05 + k * 0.1, atraso }); } },
  cascata(n, dur) { n = Math.min(40, n || 12); dur = dur || 1.2; for (let i = 0; i < n; i++) Som.nota(1500 + Math.random() * 1400, 0.12, { tipo: 'square', vol: 0.035, atraso: Math.pow(i / n, 0.9) * dur }); },
  tique(i, n) { const k = n > 1 ? i / (n - 1) : 0; Som.nota(520 + k * 1100, 0.045, { tipo: 'triangle', vol: 0.07 + k * 0.05 }); },
  fanfarra(nivel) {
    nivel = clamp(nivel || 1, 1, 5);
    const acordes = [[523, 659, 784], [523, 659, 784, 1047], [523, 659, 784, 1047, 1319], [392, 523, 659, 784, 1047, 1319, 1568], [392, 523, 659, 784, 1047, 1319, 1568, 2093, 2637]][nivel - 1];
    acordes.forEach((f, i) => Som.nota(f, 0.26 + nivel * 0.05, { tipo: 'triangle', vol: 0.1, atraso: i * (0.075 - nivel * 0.006) }));
    if (nivel >= 3) { Som.batida(0.22); Som.cristal(4 + nivel, 1318); }
    if (nivel >= 4) Som.cascata(10 + nivel * 4, 1.4 + nivel * 0.2);
    if (nivel >= 5) { Som.nota(98, 1.2, { tipo: 'sine', vol: 0.2 }); Som.nota(196, 1.2, { tipo: 'triangle', vol: 0.08 }); }
  },
  coracao(bpm) {
    Som.pararCoracao(); bpm = clamp(bpm || 70, 40, 190);
    const bate = () => { Som.nota(62, 0.14, { tipo: 'sine', fim: 40, vol: 0.2 }); Som.nota(55, 0.16, { tipo: 'sine', fim: 38, vol: 0.14, atraso: 0.17 }); };
    bate(); coracaoIv = setInterval(bate, 60000 / bpm);
  },
  pararCoracao() { if (coracaoIv) { clearInterval(coracaoIv); coracaoIv = 0; } },
  alarme(vol) { Som.nota(880, 0.1, { tipo: 'square', vol: vol == null ? 0.05 : vol }); Som.nota(660, 0.1, { tipo: 'square', vol: vol == null ? 0.05 : vol, atraso: 0.13 }); },
  chama(n) { n = clamp(n || 1, 1, 8); for (let i = 0; i < 2 + Math.min(n, 5); i++) Som.nota(392 * Math.pow(1.189, i + n * 0.6), 0.16, { tipo: 'sawtooth', vol: 0.045, atraso: i * 0.05 }); Som.ruido(0.3, { filtro: 1500, fim: 300, vol: 0.06 + n * 0.012 }); },
  bau() { Som.ruido(0.5, { tipoFiltro: 'bandpass', filtro: 300, fim: 900, vol: 0.12, q: 4 }); Som.nota(220, 0.5, { tipo: 'sawtooth', fim: 330, vol: 0.05 }); Som.cristal(7, 880); [262, 330, 392, 523].forEach((f, i) => Som.nota(f, 0.9, { tipo: 'triangle', vol: 0.07, atraso: 0.45 + i * 0.02 })); },
  carta() { Som.ruido(0.09, { tipoFiltro: 'highpass', filtro: 2500, vol: 0.09 }); },
  risca(v) { Som.ruido(0.06, { tipoFiltro: 'highpass', filtro: 1800 + clamp(v || 0, 0, 1) * 2500, vol: 0.05 + clamp(v || 0, 0, 1) * 0.05 }); },
  moedaGira(dur) { const n = Math.round((dur || 0.6) * 22); for (let i = 0; i < n; i++) Som.nota(2200 + (i % 2) * 400, 0.04, { tipo: 'triangle', vol: 0.03, atraso: i * (dur || 0.6) / n }); },
  clack(p) { Som.nota(210 + (p || 0) * 6, 0.05, { tipo: 'square', vol: 0.05 }); Som.ruido(0.04, { filtro: 3000, vol: 0.05 }); },
  tocar(nome, p) {
    switch (nome) {
      case 'clique': Som.nota(540, 0.05, { tipo: 'triangle', vol: 0.07 }); break;
      case 'tick': Som.nota(900 + (p || 0) * 60, 0.03, { tipo: 'square', vol: 0.035 }); break;
      case 'gema': Som.nota(660 + (p || 0) * 40, 0.12, { tipo: 'triangle', vol: 0.12 }); Som.nota(990 + (p || 0) * 50, 0.16, { tipo: 'triangle', vol: 0.1, atraso: 0.07 }); break;
      case 'bomba': Som.ruido(0.5, { filtro: 600, vol: 0.4 }); Som.nota(170, 0.45, { tipo: 'sawtooth', fim: 40, vol: 0.16 }); break;
      case 'explosao': Som.ruido(0.9, { filtro: 2500, fim: 80, vol: 0.5 }); Som.batida(0.45); Som.nota(110, 0.8, { tipo: 'sawtooth', fim: 30, vol: 0.14 }); break;
      case 'perda': Som.nota(320, 0.22, { tipo: 'triangle', fim: 200, vol: 0.1 }); Som.nota(220, 0.3, { tipo: 'triangle', fim: 140, vol: 0.08, atraso: 0.16 }); break;
      case 'volta': Som.nota(440, 0.14, { tipo: 'triangle', vol: 0.07 }); Som.nota(392, 0.2, { tipo: 'triangle', vol: 0.06, atraso: 0.1 }); break;
      case 'ganho': Som.fanfarra(1); break;
      case 'grande': Som.fanfarra(3); break;
      case 'moeda': Som.nota(1318, 0.08, { tipo: 'square', vol: 0.06 }); Som.nota(1760, 0.22, { tipo: 'square', vol: 0.06, atraso: 0.07 }); break;
      case 'pop': Som.nota(420, 0.09, { tipo: 'sine', fim: 880, vol: 0.14 }); break;
      case 'giro': Som.nota(300 + (p || 0) * 25, 0.04, { tipo: 'square', vol: 0.04 }); break;
      case 'queda': Som.nota(900, 0.35, { tipo: 'sawtooth', fim: 120, vol: 0.06 }); break;
      case 'nivel': [523, 659, 784, 1047].forEach((f, i) => Som.nota(f, 0.22, { tipo: 'square', vol: 0.05, atraso: i * 0.08 })); Som.cristal(5, 1568); break;
      case 'missao': Som.nota(784, 0.1, { tipo: 'triangle', vol: 0.09 }); Som.nota(1175, 0.2, { tipo: 'triangle', vol: 0.09, atraso: 0.09 }); break;
    }
  },
  vibrar(p) { if (S.perfil.vib && G.navigator && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) { try { navigator.vibrate(p); } catch (e) { /* sem vibração */ } } }
};

/* ---------- Interface compartilhada ---------- */
const ICONES = {
  casa: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  presente: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8S10.5 3.5 8 4.4C6 5.2 7.6 8 12 8zm0 0s1.5-4.5 4-3.6c2 .8.4 3.6-4 3.6z"/>',
  usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
  som: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>',
  mudo: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.4"/>',
  fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
  voltar: '<path d="M15 5l-7 7 7 7"/>',
  compartilhar: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
  bilhete: '<path d="M3 8a2 2 0 002-2h14a2 2 0 002 2v2a2 2 0 000 4v2a2 2 0 00-2 2H5a2 2 0 00-2-2v-2a2 2 0 000-4V8z"/><path d="M14 6v12" stroke-dasharray="2 2.5"/>',
  estrela: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8L12 3z"/>',
  fogo: '<path d="M12 3c1 3 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>',
  ajustes: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  menos: '<path d="M5 12h14"/>',
  ajuda: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.5M12 17v.3"/>',
  chat: '<path d="M4 20l1.3-4A8 8 0 1112 20c-1.4 0-2.6-.3-3.7-.9L4 20z"/>',
  baixar: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  trofeu: '<path d="M7 4h10v5a5 5 0 01-10 0V4zM7 6H4v1a3 3 0 003 3M17 6h3v1a3 3 0 01-3 3M12 14v4M8 21h8"/>',
  play: '<path d="M8 5l11 7-11 7V5z"/>',
  recarga: '<path d="M20 12a8 8 0 11-2.3-5.7M20 4v5h-5"/>',
  lista: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  placar: '<path d="M4 20v-8h5v8M9.5 20V5h5v15M15 20v-5h5v5"/>',
  aovivo: '<circle cx="12" cy="12" r="2.2"/><path d="M7.8 7.8a6 6 0 000 8.4M16.2 7.8a6 6 0 010 8.4M5 5a10 10 0 000 14M19 5a10 10 0 010 14"/>',
  escudo: '<path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3z"/>',
  cofre: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M4 11h16M10 14.5h4M8 6V4h8v2"/>',
  seta: '<path d="M9 5l7 7-7 7"/>'
};
const SPRITE = '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
  Object.keys(ICONES).map(k => `<symbol id="i-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICONES[k]}</symbol>`).join('') +
  '<symbol id="i-moeda" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.2" fill="#FFB81F" stroke="#121538" stroke-width="2"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#C97F00" stroke-width="1.5"/><path d="M12 7.2l1.5 3.1 3.4.4-2.5 2.3.7 3.3L12 14.6 8.9 16.3l.7-3.3-2.5-2.3 3.4-.4z" fill="#FFF4DA" stroke="#C97F00" stroke-width=".7" stroke-linejoin="round"/></symbol>' +
  '</defs></svg>';
const ic = (nome, cls) => `<svg class="ic ${cls || ''}" aria-hidden="true"><use href="#i-${nome}"/></svg>`;

let filaToast = [], toastsAtivos = 0, camadaToast = null;
const UI = {
  ic,
  h, $, $$,
  toast(msg, tipo) {
    if (!DOC || !DOC.body) return;
    filaToast.push({ msg, tipo: tipo || 'ok' }); UI._bombearToast();
  },
  _bombearToast() {
    if (!camadaToast) { camadaToast = h('div', { class: 'toasts', 'aria-live': 'polite', role: 'status' }); DOC.body.append(camadaToast); }
    while (toastsAtivos < 3 && filaToast.length) {
      const t = filaToast.shift(); toastsAtivos++;
      const icone = { erro: 'info', bilhete: 'bilhete', nivel: 'estrela', conquista: 'trofeu', passe: 'bilhete', moeda: 'moeda', ok: 'check' }[t.tipo] || 'check';
      const el = h('div', { class: 'toast toast--' + t.tipo, html: ic(icone) + '<span></span>' });
      el.querySelector('span').textContent = t.msg; camadaToast.append(el);
      if (t.tipo === 'conquista' || t.tipo === 'nivel') { Som.tocar('moeda'); }
      setTimeout(() => { el.classList.add('sai'); setTimeout(() => { el.remove(); toastsAtivos--; UI._bombearToast(); }, 260); }, t.tipo === 'erro' ? 3800 : 3200);
    }
  },

  janela(o) {
    const antes = DOC.activeElement;
    const veu = h('div', { class: 'veu' });
    const id = 'j' + randInt(1e6);
    const corpo = h('div', { class: 'janela-corpo' });
    if (typeof o.corpo === 'string') corpo.innerHTML = o.corpo; else if (o.corpo) corpo.append(o.corpo);
    const botoes = h('div', { class: 'janela-botoes' });
    const janela = h('div', { class: 'janela ' + (o.classe || ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id },
      h('div', { class: 'janela-topo' }, h('h2', { id }, o.titulo || ''), o.fechavel === false ? null : h('button', { class: 'icone', 'aria-label': 'Fechar', onclick: () => api.fechar() }, h('span', { html: ic('fechar') }))),
      corpo, botoes);
    const api = {
      el: janela, corpo,
      fechar(r) { if (api.fechada) return; api.fechada = true; veu.classList.add('sai'); DOC.documentElement.classList.remove('trava'); DOC.removeEventListener('keydown', tecla); setTimeout(() => veu.remove(), 180); if (antes && antes.focus) { try { antes.focus(); } catch (e) { /* ok */ } } if (o.aoFechar) o.aoFechar(r); }
    };
    (o.botoes || []).forEach(b => {
      botoes.append(h('button', { class: 'btn btn--' + (b.tipo || 'papel'), onclick: () => { if (b.fn) b.fn(api); if (b.fechar !== false) api.fechar(b.valor); } }, b.rotulo));
    });
    const tecla = e => { if (e.key === 'Escape' && o.fechavel !== false) api.fechar(); };
    DOC.addEventListener('keydown', tecla);
    if (o.fechavel !== false) veu.addEventListener('pointerdown', e => { if (e.target === veu) api.fechar(); });
    veu.append(janela); DOC.body.append(veu); DOC.documentElement.classList.add('trava');
    const primeiro = botoes.querySelector('button') || janela.querySelector('button');
    if (primeiro) primeiro.focus({ preventScroll: true });
    return api;
  },
  confirmar(titulo, texto, rotuloSim, rotuloNao) {
    return new Promise(res => {
      UI.janela({ titulo, corpo: h('p', null, texto), fechavel: true, aoFechar: r => res(r === true),
        botoes: [{ rotulo: rotuloNao || 'Cancelar', tipo: 'papel', valor: false }, { rotulo: rotuloSim || 'Confirmar', tipo: 'tomate', valor: true }] });
    });
  },

  /* painel de aposta compartilhado pelos jogos: limite pelo nível, taxa de mesa e valores rápidos */
  aposta(montar, o) {
    o = o || {};
    const jogo = o.jogo, min = Math.round(A.apostaMin * 100);
    let max = min, lista = [], valor = 1000, travado = false; const ouvintes = [];
    const campo = h('input', { id: 'ap-valor', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Valor da aposta em moedas' });
    const fichas = h('div', { class: 'fichas', role: 'group', 'aria-label': 'Valores rápidos' });
    const limEl = h('span', { class: 'aposta-lim' }), taxaEl = h('span', { class: 'aposta-taxa' });
    const info = h('p', { class: 'aposta-info', 'aria-live': 'polite' }, limEl, taxaEl);
    const listar = () => { const out = []; for (let e = 0; e < 12; e++) for (const b of [1, 2, 5]) { const v = b * Math.pow(10, e); if (v * 100 >= min && v * 100 <= max) out.push(v); } return out; };
    const refazer = () => {
      max = Math.max(min, Eco.limite().max); lista = listar();
      fichas.replaceChildren(...lista.map(v => h('button', { type: 'button', class: 'ficha', 'data-v': v, disabled: travado, onclick: () => def(v * 100) }, v >= 10000 ? fmt.compacto(v) : fmt.num(v))));
    };
    const mostrar = () => {
      const lim = Eco.limite(), taxa = Eco.taxa(valor);
      campo.value = fmt.moedas(valor);
      fichas.querySelectorAll('.ficha').forEach(b => b.classList.toggle('on', Number(b.dataset.v) * 100 === valor));
      limEl.textContent = lim.semLimite && !lim.pessoalAtivo ? 'Sem limite de aposta' : lim.pessoalAtivo ? `Seu limite pessoal: ${fmt.moedas(lim.max)}` : `Limite do nível ${lim.nivel}: ${fmt.moedas(lim.max)}`;
      taxaEl.textContent = taxa ? ` · taxa de mesa +${fmt.moedas(taxa)} (total ${fmt.moedas(valor + taxa)})` : '';
      raiz.classList.toggle('falta', valor + taxa > S.saldo);
    };
    const ajustar = () => { refazer(); valor = clamp(Math.round(valor), min, max); mostrar(); };
    const def = c => { if (travado) return; valor = clamp(Math.round(c), min, max); mostrar(); S.perfil.ultAposta = S.perfil.ultAposta || {}; S.perfil.ultAposta[jogo] = valor; salvar(); Som.tocar('clique'); ouvintes.forEach(f => f(valor)); };
    const passo = dir => { const v = valor / 100; let alvo; if (dir > 0) alvo = lista.find(x => x > v + 1e-9) || lista[lista.length - 1]; else alvo = [...lista].reverse().find(x => x < v - 1e-9) || lista[0]; if (alvo != null) def(alvo * 100); };
    campo.addEventListener('change', () => { const n = parseFloat(String(campo.value).replace(/\./g, '').replace(',', '.')); if (isFinite(n)) def(n * 100); else mostrar(); });
    campo.addEventListener('focus', () => campo.select());
    const raiz = h('section', { class: 'aposta bilhete', 'aria-label': 'Aposta' },
      h('div', { class: 'aposta-linha' },
        h('label', { for: 'ap-valor' }, 'Aposta'),
        h('div', { class: 'aposta-campo' },
          h('button', { type: 'button', class: 'mini', 'aria-label': 'Diminuir aposta', onclick: () => passo(-1), html: ic('menos') }),
          h('span', { class: 'campo-wrap' }, h('span', { class: 'campo-moeda', html: ic('moeda') }), campo),
          h('button', { type: 'button', class: 'mini', 'aria-label': 'Aumentar aposta', onclick: () => passo(1), html: ic('mais') }))),
      fichas,
      h('div', { class: 'aposta-atalhos' },
        h('button', { type: 'button', class: 'mini-texto', onclick: () => def(valor / 2) }, '½'),
        h('button', { type: 'button', class: 'mini-texto', onclick: () => def(valor * 2) }, '2×'),
        h('button', { type: 'button', class: 'mini-texto', onclick: () => def(Math.max(min, Eco.maxPossivel())) }, 'Máx')),
      info);
    refazer();
    valor = clamp(Number((S.perfil.ultAposta || {})[jogo]) || 1000, min, max);
    montar.append(raiz); mostrar();
    on('nivel', ajustar); on('saldo', mostrar);
    return {
      el: raiz,
      valor: () => valor,
      definir: c => { const t = travado; travado = false; def(c); travado = t; },
      travar(b) { travado = !!b; raiz.classList.toggle('travada', travado); campo.disabled = travado; raiz.querySelectorAll('button').forEach(x => { x.disabled = travado; }); },
      aoMudar: f => ouvintes.push(f)
    };
  },

  contar(el, de, para, ms) {
    if (!el) return;
    if (reduzMovimento() || de === para) { el.textContent = fmt.moedas(para); return; }
    const t0 = performance.now();
    const passo = t => { const k = Math.min(1, (t - t0) / (ms || 500)), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt.moedas(Math.round(de + (para - de) * e)); if (k < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  },

  /* confete e chuva de moedas */
  _cv: null, _parts: [], _anim: false,
  confete(o) {
    if (reduzMovimento() || !DOC) return;
    o = o || {};
    if (!UI._cv) { UI._cv = h('canvas', { class: 'confete', 'aria-hidden': 'true' }); DOC.body.append(UI._cv); }
    const cv = UI._cv, dpr = Math.min(2, G.devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    const cores = ['#F0432F', '#FFB81F', '#12B886', '#FF7EB6', '#3FB8E8', '#7B5CFF', '#FFF4DA'];
    const x0 = (o.x == null ? 0.5 : o.x) * cv.width, y0 = (o.y == null ? 0.4 : o.y) * cv.height, n = o.qtd || 70;
    for (let i = 0; i < n; i++) {
      const a = (o.cima ? -Math.PI / 2 : rand() * Math.PI * 2) + (rand() - 0.5) * (o.cima ? 1.6 : 0), v = (6 + rand() * 10) * dpr;
      UI._parts.push({ x: x0, y: y0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.cima ? 8 * dpr : 3 * dpr), g: 0.35 * dpr, r: (4 + rand() * 5) * dpr, rot: rand() * 6, vr: (rand() - 0.5) * 0.4, cor: sorteia(cores), moeda: o.moedas && rand() < 0.45, vida: 0 });
    }
    if (UI._anim) return; UI._anim = true;
    const ctx = cv.getContext('2d');
    const quadro = () => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      UI._parts = UI._parts.filter(p => p.y < cv.height + 40 && p.vida < 220);
      UI._parts.forEach(p => {
        p.vida++; p.vy += p.g; p.vx *= 0.992; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        if (p.moeda) { ctx.fillStyle = '#FFB81F'; ctx.strokeStyle = '#121538'; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.1, p.r * Math.abs(Math.cos(p.rot * 2)) + 1, 0, 0, 7); ctx.fill(); ctx.stroke(); }
        else { ctx.fillStyle = p.cor; ctx.fillRect(-p.r / 2, -p.r / 3, p.r, p.r * 0.66); }
        ctx.restore();
      });
      if (UI._parts.length) requestAnimationFrame(quadro); else { UI._anim = false; ctx.clearRect(0, 0, cv.width, cv.height); }
    };
    requestAnimationFrame(quadro);
  },

  /* inclinação 3D leve ao toque ou mouse */
  inclinar(el, o) {
    if (!el || reduzMovimento()) return;
    o = o || {}; const max = o.max || 7;
    el.classList.add('tilt');
    const mover = e => {
      const r = el.getBoundingClientRect(), px = clamp((e.clientX - r.left) / r.width, 0, 1), py = clamp((e.clientY - r.top) / r.height, 0, 1);
      el.style.setProperty('--rx', ((0.5 - py) * 2 * max).toFixed(2) + 'deg');
      el.style.setProperty('--ry', ((px - 0.5) * 2 * max).toFixed(2) + 'deg');
      el.style.setProperty('--gx', (px * 100).toFixed(1) + '%'); el.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
    };
    const fim = () => { el.classList.remove('ativo'); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); };
    el.addEventListener('pointerdown', e => { el.classList.add('ativo'); mover(e); });
    el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { el.classList.add('ativo'); mover(e); } else if (el.classList.contains('ativo')) mover(e); });
    ['pointerleave', 'pointerup', 'pointercancel'].forEach(ev => el.addEventListener(ev, fim));
  },

  /* lâmpadas do letreiro: posiciona uma fileira de bulbos que piscam em alternância */
  lampadas(caixa, o) {
    o = o || {}; const passo = o.passo || 19, m = o.margem || 9.5;
    const camada = h('span', { class: 'lampadas', 'aria-hidden': 'true' }); caixa.append(camada);
    const montar = () => {
      const w = caixa.clientWidth, hh = caixa.clientHeight; if (!w || !hh) return;
      camada.textContent = '';
      const pts = [], nx = Math.max(2, Math.round((w - 2 * m) / passo)), ny = Math.max(2, Math.round((hh - 2 * m) / passo));
      for (let i = 0; i < nx; i++) pts.push([m + i * (w - 2 * m) / nx, m]);
      for (let i = 0; i < ny; i++) pts.push([w - m, m + i * (hh - 2 * m) / ny]);
      for (let i = 0; i < nx; i++) pts.push([w - m - i * (w - 2 * m) / nx, hh - m]);
      for (let i = 0; i < ny; i++) pts.push([m, hh - m - i * (hh - 2 * m) / ny]);
      pts.forEach((p, i) => camada.append(h('i', { class: 'lamp ' + (i % 2 ? 'a' : 'b'), style: { left: p[0].toFixed(1) + 'px', top: p[1].toFixed(1) + 'px' } })));
    };
    montar();
    if (G.ResizeObserver) new ResizeObserver(montar).observe(caixa); else G.addEventListener('resize', montar);
    return camada;
  },
  carimbo(alvo, texto, tipo, sub, nivel) {
    alvo.querySelectorAll(':scope > .carimbo').forEach(x => x.remove()); /* só um carimbo por vez: o mais novo vale */
    const el = h('div', { class: 'carimbo carimbo--' + (tipo || 'ganho') + (nivel ? ' carimbo--' + nivel : ''), role: 'status' }, h('b', null, texto), sub ? h('span', null, sub) : null);
    alvo.append(el); setTimeout(() => { el.classList.add('sai'); setTimeout(() => el.remove(), 300); }, 2300);
    return el;
  },
  /* Faixa da vitória, só para quem ganhou de verdade (voltou mais do que apostou mais a taxa):
     1 = ganho pequeno, 2 = 2× ou mais, 3 = 8× ou mais, 4 = 25× ou mais, 5 = 100× ou mais. 0 = sem prêmio, -1 = voltou só uma parte. */
  faixaDe(res) { if (res.lucro > 0) { const m = res.mult; return m >= 100 ? 5 : m >= 25 ? 4 : m >= 8 ? 3 : m >= 2 ? 2 : 1; } return res.pg > 0 ? -1 : 0; },
  tremer(el, forca) {
    if (!el || reduzMovimento()) return;
    const c = 'tremer-' + clamp(forca || 1, 1, 3); el.classList.remove('tremer-1', 'tremer-2', 'tremer-3'); void el.offsetWidth; el.classList.add(c); setTimeout(() => el.classList.remove(c), 700);
  },
  clarao(cor, ms) {
    if (reduzMovimento() || !DOC || !DOC.body) return;
    const el = h('div', { class: 'clarao', 'aria-hidden': 'true', style: { background: cor || '#FFF4DA' } }); DOC.body.append(el); setTimeout(() => el.remove(), ms || 500);
  },
  /* tensão: 0 desliga; 1 a 3 escurece as bordas e liga o batimento, cada vez mais rápido */
  _tn: 0,
  tensao(n) {
    if (!DOC || !DOC.body) return;
    n = clamp(Math.round(n || 0), 0, 3);
    if (n === UI._tn) return; UI._tn = n;
    if (n) DOC.body.dataset.tensao = n; else delete DOC.body.dataset.tensao;
    if (!n || reduzMovimento()) { Som.pararCoracao(); return; }
    Som.coracao([0, 64, 88, 120][n]);
  },
  flutuar(alvo, texto, cls) {
    if (!DOC || !alvo || reduzMovimento()) return;
    const r = alvo.getBoundingClientRect(); if (!r.width && !r.height) return;
    const el = h('span', { class: 'flutua ' + (cls || ''), 'aria-hidden': 'true', style: { left: (r.left + r.width / 2).toFixed(0) + 'px', top: (r.top + r.height / 2).toFixed(0) + 'px' } }, texto);
    DOC.body.append(el); setTimeout(() => el.remove(), 1400);
  },
  contarMult(el, de, para, ms) {
    if (!el) return;
    if (reduzMovimento() || de === para) { el.textContent = fmt.mult(para); return; }
    const t0 = performance.now();
    const passo = t => { const k = Math.min(1, (t - t0) / (ms || 700)), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt.mult(de + (para - de) * e); if (k < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  },
  chuva(qtd) {
    if (reduzMovimento()) return;
    const n = clamp(qtd || 4, 2, 10);
    for (let i = 0; i < n; i++) setTimeout(() => UI.confete({ x: 0.1 + rand() * 0.8, y: 0.05, qtd: 18, moedas: true }), i * 220);
  },
  /* efeitos de fim de rodada, proporcionais ao que a pessoa ganhou. Só comemora ganho de verdade:
     voltar menos do que apostou nunca vira festa. */
  celebrar(res, alvoEl, o) {
    if (!res) return; o = o || {};
    const f = UI.faixaDe(res), auto = !!o.auto, alvo = alvoEl || null;
    if (f <= 0) { if (!o.mudo) Som.tocar(f < 0 ? 'volta' : 'perda'); return; }
    if (auto && f < 3) { if (!o.mudo) Som.nota(880 + f * 120, 0.12, { tipo: 'triangle', vol: 0.05 }); return; }
    if (!o.mudo) Som.fanfarra(f);
    Som.vibrar(f >= 4 ? [60, 30, 60, 30, 120] : f >= 3 ? [40, 30, 70] : f >= 2 ? 40 : 25);
    const r = alvo && alvo.getBoundingClientRect(), cx = r ? (r.left + r.width / 2) / innerWidth : 0.5, cy = r ? (r.top + r.height / 3) / innerHeight : 0.4;
    if (f >= 2) UI.confete({ x: cx, y: cy, qtd: [0, 0, 36, 90, 150, 200][f], moedas: f >= 3 });
    if (f >= 3) UI.tremer(alvo, f >= 5 ? 3 : f >= 4 ? 2 : 1);
    if (f >= 4) UI.clarao(f >= 5 ? '#FFD76A' : '#FFF4DA', f >= 5 ? 900 : 520);
    if (f >= 5) UI.chuva(7);
    if (f >= 3 && alvo) UI.carimbo(alvo, ['', '', '', 'Ótimo!', 'Enorme!', 'Lendário!'][f], 'ganho', fmt.mult(res.mult) + ' · +' + fmt.moedas(res.lucro), 'f' + f);
    else if (alvo) UI.flutuar(alvo, '+' + fmt.moedas(res.lucro), 'ganha');
  },
  /* aviso de subir de nível: faixa nova abre uma janela, os outros níveis aparecem num letreiro rápido */
  _nvAcc: null, _nvT: 0,
  nivelAcima(d) {
    if (!d || !DOC) return;
    /* níveis que chegam quase juntos (por exemplo, depois de uma maestria) viram um aviso só */
    const acc = UI._nvAcc;
    if (!acc) UI._nvAcc = { n: d.n, subiu: d.subiu.slice(), faixaNova: !!d.faixaNova, faixa: d.faixa, limite: d.limite, limiteAntes: d.limiteAntes };
    else { acc.n = Math.max(acc.n, d.n); acc.subiu = acc.subiu.concat(d.subiu); acc.faixaNova = acc.faixaNova || !!d.faixaNova; acc.faixa = d.faixa; acc.limite = d.limite; }
    clearTimeout(UI._nvT);
    UI._nvT = setTimeout(() => { const x = UI._nvAcc; UI._nvAcc = null; if (x) UI._nivelAviso(x); }, 700);
  },
  _nivelAviso(d) {
    const soma = { m: 0, b: 0, pacote: 0 }, extras = [];
    d.subiu.forEach(x => { soma.m += x.rec.m || 0; soma.b += x.rec.b || 0; soma.pacote += x.rec.pacote || 0; if (x.rec.av) extras.push('avatar ' + x.rec.av); if (x.rec.tema && TEMAS[x.rec.tema]) extras.push('tema ' + TEMAS[x.rec.tema].nome); });
    const txt = Prem.txtRec(soma) + (extras.length ? (soma.m || soma.b || soma.pacote ? ' + ' : '') + extras.join(' + ') : '');
    const lim = d.limite === Infinity ? 'sem limite' : fmt.num(d.limite);
    const aumentou = d.limite !== d.limiteAntes;
    Som.tocar('nivel'); Som.vibrar([50, 40, 90]);
    if (d.faixaNova) {
      UI.confete({ qtd: 140, moedas: true, cima: true }); UI.clarao(d.faixa.cor, 600);
      UI.janela({ titulo: 'Nova faixa: ' + d.faixa.nome + '!', corpo: h('div', { class: 'nivel-festa' },
        h('div', { class: 'nivel-grande', 'data-faixa': d.faixa.id }, h('b', null, d.n)),
        h('p', null, `Você chegou ao nível ${d.n}.`), h('p', { class: 'nivel-premio' }, 'Prêmio: ' + txt + '.'),
        aumentou ? h('p', null, `Seu limite de aposta agora é ${lim} moedas por rodada.`) : null),
        botoes: [{ rotulo: 'Continuar', tipo: 'verde' }] });
      return;
    }
    UI.confete({ qtd: 40, cima: true });
    const el = h('div', { class: 'letreiro-nivel', role: 'status', 'data-faixa': d.faixa.id },
      h('b', null, d.subiu.length > 1 ? `Nível ${d.n}! (+${d.subiu.length} níveis)` : `Nível ${d.n}!`), h('span', null, txt + (aumentou ? ` · limite de aposta ${lim}` : '')));
    DOC.body.append(el); setTimeout(() => { el.classList.add('sai'); setTimeout(() => el.remove(), 320); }, 4200);
  },
  compartilhar(o) {
    const url = o.url || (G.location ? G.location.href.split('#')[0].replace(/[^/]*$/, '') : '');
    if (G.navigator && navigator.share) { navigator.share({ title: o.titulo, text: o.texto, url }).catch(() => { /* cancelado */ }); return; }
    const alvo = 'https://wa.me/?text=' + encodeURIComponent(o.texto + ' ' + url);
    G.open(alvo, '_blank', 'noopener');
  },
  copiar(texto) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(texto).then(() => true).catch(() => UI._copiarAntigo(texto));
    return Promise.resolve(UI._copiarAntigo(texto));
  },
  _copiarAntigo(t) { const a = h('textarea', { style: { position: 'fixed', opacity: 0 } }); a.value = t; DOC.body.append(a); a.select(); let ok = false; try { ok = DOC.execCommand('copy'); } catch (e) { ok = false; } a.remove(); return ok; },
  whatsappSuporte() { return A.whatsapp ? 'https://wa.me/' + String(A.whatsapp).replace(/\D/g, '') + '?text=' + encodeURIComponent(A.mensagemWhatsapp) : ''; }
};

/* ---------- Estrutura comum das páginas: topo, menu, porta dos 18 anos, lembrete, instalação ---------- */
let instalarEvt = null, pagina = '', recarregando = false;
const ehIOS = () => /iphone|ipad|ipod/i.test((G.navigator && navigator.userAgent) || '');
const instalado = () => !!(G.matchMedia && matchMedia('(display-mode: standalone)').matches) || !!(G.navigator && navigator.standalone);

function aplicarTema() {
  const t = TEMAS[S.perfil.tema] ? S.perfil.tema : 'quermesse';
  DOC.documentElement.dataset.tema = t;
  const m = DOC.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', TEMAS[t].cor);
}

function nivelInfo() {
  const n = nivelDeXp(S.xp), a = xpTotalNivel(n), b = xpTotalNivel(n + 1), fx = faixaDoNivel(n);
  return { n, pct: Math.round((S.xp - a) / (b - a) * 100), falta: b - S.xp, xpNivel: S.xp - a, xpTotal: b - a, titulo: tituloDoNivel(n), faixa: fx };
}
function temNovidade() {
  const m = Prem.missoes(), c = Prem.cadeia(), cf = Prem.cofre();
  return !Prem.presente().pegou || Prem.rodaDisponivel() || [].concat(m.diarias, m.semanais, m.mensais).some(x => x.pronta) || m.bauDia.pronto || m.bauSem.pronto || (!c.feito && c.pronta) || cf.pronto || S.bilhetes > 0;
}

/* ---------- Cuidados: pausa, limite de tempo por dia ---------- */
function esperaComVolta(L, atual, novo) {
  const ef = v => v > 0 ? v : Infinity;
  if (ef(novo) <= ef(atual)) { L.valor = novo; L.pend = null; salvar(); return { imediato: true }; }
  L.pend = { valor: novo, em: Tempo.agora() + 24 * 3600000 }; salvar(); return { imediato: false, em: L.pend.em };
}
const Cuidado = {
  tempoMin() {
    const L = S.perfil.limiteTempo; if (!L) return 0;
    if (L.pend && Tempo.agora() >= L.pend.em) { L.valor = L.pend.valor; L.pend = null; salvar(); }
    return L.valor > 0 ? L.valor : 0;
  },
  definirTempo(min) { min = Math.max(0, Math.floor(Number(min) || 0)); if (!S.perfil.limiteTempo) S.perfil.limiteTempo = { valor: 0, pend: null }; return esperaComVolta(S.perfil.limiteTempo, Cuidado.tempoMin(), min); },
  tempoHoje() { return S.tempoDia.dia === dia() ? S.tempoDia.seg : 0; },
  atingido() { const m = Cuidado.tempoMin(); return m > 0 && Cuidado.tempoHoje() >= m * 60; },
  pausar(horas) { S.perfil.pausaAte = Tempo.agora() + horas * 3600000; salvar(); },
  pausaRestante() { return Math.max(0, (S.perfil.pausaAte || 0) - Tempo.agora()); }
};

function montarTopo() {
  const link = (href, n, icone, rotulo) => h('a', { href, 'data-n': n, 'aria-current': pagina === n ? 'page' : null }, h('span', { html: ic(icone) }), h('span', { class: 'rot' }, rotulo), n === 'premios' ? h('i', { class: 'ponto', hidden: true }) : null);
  const topo = h('header', { class: 'topo' },
    h('a', { class: 'logo', href: 'index.html', 'aria-label': A.nomeSite + ', início' }, h('span', { class: 'letreiro' }, 'Sorte Certa')),
    h('nav', { class: 'menu', 'aria-label': 'Principal' },
      link('index.html', 'inicio', 'casa', 'Início'), link('premios.html', 'premios', 'presente', 'Prêmios'),
      link('salas.html', 'salas', 'aovivo', 'Ao vivo'), link('placar.html', 'placar', 'placar', 'Placar'),
      link('perfil.html', 'perfil', 'usuario', 'Perfil')),
    h('div', { class: 'direita' },
      h('button', { class: 'recarga-btn', type: 'button', hidden: true, onclick: () => { if (Eco.recarga.pegar()) { Som.tocar('moeda'); UI.toast('Recarga grátis: +' + fmt.num(A.recarga.valor) + ' moedas.', 'moeda'); } } }),
      h('a', { class: 'carteira', href: 'perfil.html', 'aria-label': 'Suas moedas' }, h('span', { html: ic('moeda', 'moeda-ic') }), h('b', { 'data-saldo': true }), h('span', { class: 'delta', 'aria-hidden': 'true' })),
      h('a', { class: 'nivel', href: 'perfil.html', 'data-nivel': true }),
      h('button', { class: 'som-btn', type: 'button', 'aria-label': 'Som', onclick: () => { S.perfil.som = !S.perfil.som; salvar(); atualizarSom(); if (S.perfil.som) Som.tocar('clique'); } })));
  DOC.body.prepend(topo);
  atualizarSom(); atualizarTopo(0);
}
function atualizarSom() {
  const b = $('.som-btn'); if (!b) return;
  b.setAttribute('aria-pressed', S.perfil.som ? 'true' : 'false'); b.setAttribute('aria-label', S.perfil.som ? 'Desligar o som' : 'Ligar o som');
  b.innerHTML = ic(S.perfil.som ? 'som' : 'mudo');
}
let saldoMostrado = null, tDelta = 0, tAjuste = 0;
/* Topo em telas estreitas: se não couber, troca o nome do parque pela sigla e encurta o botão de recarga (a regra visual fica no CSS: .topo[data-aperto]). */
function ajustarTopo() {
  const t = $('.topo'); if (!t) return;
  t.removeAttribute('data-aperto');
  if (t.scrollWidth > t.clientWidth + 1) t.setAttribute('data-aperto', '1');
}
function atualizarTopo(delta) {
  $$('[data-saldo]').forEach(el => { if (saldoMostrado == null) el.textContent = fmt.moedas(S.saldo); else UI.contar(el, saldoMostrado, S.saldo, 450); });
  saldoMostrado = S.saldo;
  const d = $('.carteira .delta');
  if (d && delta) { d.textContent = (delta > 0 ? '+' : '−') + fmt.moedas(Math.abs(delta)); d.className = 'delta ' + (delta > 0 ? 'sobe' : 'desce') + ' mostra'; clearTimeout(tDelta); tDelta = setTimeout(() => { d.classList.remove('mostra'); }, 1300); }
  const ni = nivelInfo(), nv = $('[data-nivel]');
  if (nv) { nv.style.setProperty('--p', ni.pct + '%'); nv.dataset.faixa = ni.faixa.id; nv.setAttribute('aria-label', `Nível ${ni.n}, ${ni.titulo}. Faltam ${fmt.num(ni.falta)} de experiência para o próximo.`); nv.innerHTML = `<b>${ni.n}</b>`; }
  const pt = $('.menu .ponto'); if (pt) pt.hidden = !temNovidade();
  const rb = $('.recarga-btn');
  if (rb) {
    if (Eco.recarga.disponivel()) { rb.hidden = false; rb.disabled = false; rb.setAttribute('aria-label', 'Pegar recarga grátis de ' + fmt.num(A.recarga.valor) + ' moedas'); rb.innerHTML = ic('recarga') + '<span><span class="rot-longo">Recarga </span>+' + fmt.num(A.recarga.valor) + '</span>'; }
    else if (Eco.recarga.aguardando()) { rb.hidden = false; rb.disabled = true; rb.setAttribute('aria-label', 'Próxima recarga grátis em ' + fmt.tempo(Eco.recarga.restante())); rb.innerHTML = ic('relogio') + '<span>' + fmt.tempo(Eco.recarga.restante()) + '</span>'; }
    else rb.hidden = true;
  }
  ajustarTopo(); clearTimeout(tAjuste); tAjuste = setTimeout(ajustarTopo, 520);
}

function montarRodape() {
  const wa = UI.whatsappSuporte();
  const rod = h('footer', { class: 'rodape' },
    h('p', { class: 'rodape-aviso' }, 'As moedas do Sorte Certa são virtuais: não se compram, não saem do parque e não valem dinheiro. Só para maiores de 18 anos.'),
    h('p', { class: 'rodape-links' }, h('a', { href: 'regras.html' }, 'Regras e transparência'), h('a', { href: 'perfil.html' }, 'Seu perfil e cuidados'), wa ? h('a', { href: wa, target: '_blank', rel: 'noopener' }, 'Suporte no WhatsApp') : null));
  (DOC.querySelector('main') || DOC.body).after(rod);
}

function telaFechada(titulo, texto, emoji) {
  DOC.body.innerHTML = '';
  DOC.body.append(h('main', { class: 'fechado' }, h('div', { class: 'placa fechado-placa' }, h('div', { class: 'fechado-emoji', 'aria-hidden': 'true' }, emoji), h('h1', null, titulo), h('p', null, texto))));
}

function portao() {
  UI.janela({
    titulo: 'Bem-vindo ao parque!', fechavel: false,
    corpo: h('div', null,
      h('p', null, 'O Sorte Certa é um parque de jogos de brincadeira. Aqui todas as moedas são virtuais: você ganha de graça, não compra, não saca e não troca por dinheiro.'),
      h('p', null, 'Só pode entrar quem tem 18 anos ou mais.')),
    botoes: [
      { rotulo: 'Sou menor de 18', tipo: 'papel', fn: () => { S.perfil.menor = true; salvar(); telaFechada('Este parque é para maiores de 18 anos', 'Volte quando fizer 18. Até lá, aproveite jogos próprios para a sua idade.', '🎈'); } },
      { rotulo: 'Tenho 18 anos ou mais', tipo: 'verde', fn: () => { S.perfil.idadeOk = true; salvar(); UI.toast('Você começa com ' + fmt.num(A.moedasIniciais) + ' moedas e 1 bilhete. Boa diversão!', 'moeda'); } }
    ].map(b => Object.assign(b, { fechar: true }))
  });
}

function lembreteAtivo() {
  const lim = (S.perfil.lembrete || 0);
  if (lim <= 0) return;
  const s = S.sessao;
  const j = UI.janela({
    titulo: 'Hora de uma pausa?', fechavel: false,
    corpo: h('div', null,
      h('p', null, `Você está jogando há cerca de ${Math.max(1, Math.round((Date.now() - s.ini) / 60000))} minutos nesta sessão: ${s.r} rodadas e ${fmt.moedas(s.ap)} moedas apostadas.`),
      h('p', null, 'Levantar, beber água e olhar para longe faz bem. As moedas ficam guardadas.')),
    botoes: [
      { rotulo: 'Continuar jogando', tipo: 'papel', fn: () => { S.sessao.ativo = 0; salvar(); } },
      { rotulo: 'Pausa de 5 minutos', tipo: 'verde', fechar: false, fn: api => { api.fechar(); pausa(); } }
    ]
  });
  return j;
}
function pausa() {
  let resta = 300;
  const num = h('b', { class: 'pausa-tempo' }, '5:00');
  const volta = h('button', { class: 'btn btn--verde', disabled: true, onclick: () => { v.remove(); DOC.documentElement.classList.remove('trava'); S.sessao.ativo = 0; salvar(); } }, 'Voltar ao parque');
  const v = h('div', { class: 'veu pausa' }, h('div', { class: 'janela' }, h('div', { class: 'janela-topo' }, h('h2', null, 'Pausa')), h('div', { class: 'janela-corpo' }, h('p', null, 'Respire, estique o corpo e volte quando o tempo acabar.'), num), h('div', { class: 'janela-botoes' }, volta)));
  DOC.body.append(v); DOC.documentElement.classList.add('trava');
  const iv = setInterval(() => { resta--; num.textContent = Math.floor(resta / 60) + ':' + String(resta % 60).padStart(2, '0'); if (resta <= 0) { clearInterval(iv); volta.disabled = false; num.textContent = 'Pronto!'; } }, 1000);
}
function iniciarLembrete() {
  let ultima = Date.now();
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => G.addEventListener(ev, () => { ultima = Date.now(); }, { passive: true }));
  setInterval(() => {
    if (DOC.hidden || Date.now() - ultima > 120000) return;
    iniciarSessao();
    { const hoje = dia(); if (S.tempoDia.dia !== hoje) S.tempoDia = { dia: hoje, seg: 0 }; S.tempoDia.seg += 5;
      if (Cuidado.atingido()) { salvar(); telaFechada('Por hoje é só', 'Você chegou ao limite de tempo diário que escolheu. As moedas ficam guardadas e o parque abre de novo amanhã.', '🌙'); return; } }
    S.sessao.ativo = (S.sessao.ativo || 0) + 5;
    const lim = (S.perfil.lembrete || 0) * 60;
    if (lim > 0 && S.sessao.ativo >= lim && !DOC.querySelector('.veu')) { S.sessao.ativo = 0; lembreteAtivo(); }
    if (S.sessao.ativo % 30 === 0) salvar();
  }, 5000);
}

function registrarPWA() {
  /* tudo dentro de try: em alguns navegadores embutidos só de ler navigator.serviceWorker já dá erro */
  try {
    if (!G.navigator || !('serviceWorker' in navigator) || !/^https?:$/.test(G.location.protocol)) return;
    const tinha = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(() => { /* sem service worker: o site funciona do mesmo jeito */ });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!tinha || recarregando) return; recarregando = true;
      DOC.body.append(h('button', { class: 'faixa-atualizar', type: 'button', onclick: () => G.location.reload() }, 'Nova versão do parque pronta. Toque aqui para atualizar.'));
    });
  } catch (e) { /* sem service worker: o site funciona do mesmo jeito */ }
}
function instalar() {
  if (instalarEvt) { instalarEvt.prompt(); instalarEvt.userChoice.finally(() => { instalarEvt = null; emit('instalavel'); }); return; }
  if (ehIOS()) UI.janela({ titulo: 'Instalar no iPhone', corpo: h('div', null, h('p', null, 'No Safari, toque no botão de compartilhar (o quadrado com a seta para cima) e escolha “Adicionar à Tela de Início”.'), h('p', null, 'O parque abre em tela cheia e funciona mesmo sem internet.')), botoes: [{ rotulo: 'Entendi', tipo: 'verde' }] });
  else UI.janela({ titulo: 'Instalar o parque', corpo: h('div', null, h('p', null, 'Abra o menu do navegador (os três pontinhos) e escolha “Instalar app” ou “Adicionar à tela inicial”.'), h('p', null, 'O parque abre em tela cheia e funciona mesmo sem internet.')), botoes: [{ rotulo: 'Entendi', tipo: 'verde' }] });
}

/* tabela HTML simples para as janelas de regras */
function tabelaRegras(cab, linhas) {
  return '<table class="tabela-regras"><thead><tr>' + cab.map(c => '<th scope="col">' + c + '</th>').join('') + '</tr></thead><tbody>' +
    linhas.map(l => '<tr>' + l.map((c, i) => (i === 0 ? '<th scope="row">' + c + '</th>' : '<td>' + c + '</td>')).join('') + '</tr>').join('') + '</tbody></table>';
}
const esperar = ms => new Promise(r => setTimeout(r, reduzMovimento() ? Math.min(ms, 60) : ms));

function jogoTopo(montar, id, o) {
  const j = JOGOS[id];
  const treino = !!j.treino, rtpTxt = treino ? 'Grátis' : o && o.rtpTxt != null ? o.rtpTxt : fmt.pctT(MAT.rtpEfetivo(id, rtpDe(id)) * 100);
  const el = h('div', { class: 'jogo-topo' },
    h('a', { class: 'voltar', href: 'index.html', 'aria-label': 'Voltar ao parque', html: ic('voltar') }),
    h('div', { class: 'jogo-titulo' }, h('span', { class: 'jogo-emoji', 'aria-hidden': 'true' }, j.emoji), h('h1', null, j.nome)),
    h('div', { class: 'selo-rtp', title: treino ? 'Treino grátis: não existe aposta, e as moedas são um prêmio pequeno por jogar bem' : 'Parte das moedas apostadas que volta aos jogadores, em média' }, h('b', null, rtpTxt), h('span', null, treino ? 'treino' : 'retorno')),
    h('button', { class: 'icone', type: 'button', 'aria-label': 'Como funciona', html: ic('ajuda'), onclick: () => UI.janela({ titulo: 'Como funciona o ' + j.nome, classe: 'janela--larga', corpo: (o && o.regras) || '', botoes: [{ rotulo: 'Entendi', tipo: 'verde' }] }) }));
  montar.prepend(el);
  return el;
}
/* barra de sessão: retorno observado nesta sessão */
function barraSessao(montar) {
  const el = h('div', { class: 'sessao', 'aria-live': 'off' });
  const att = () => { const s = S.sessao, gasto = s.ap + (s.tx || 0); el.innerHTML = s.r ? `Nesta sessão: <b>${s.r}</b> ${s.r === 1 ? 'rodada' : 'rodadas'} · apostado <b>${fmt.moedas(s.ap)}</b>${s.tx ? ` + taxa <b>${fmt.moedas(s.tx)}</b>` : ''} · voltou <b>${fmt.moedas(s.pg)}</b> (${fmt.pct(gasto ? s.pg / gasto * 100 : 0, 1)})` : 'Nesta sessão: nenhuma rodada ainda.'; };
  att(); on('rodada', att); montar.append(el); return el;
}

/* ao abrir a página de um jogo: paga o que já estava decidido e devolve as rodadas ainda abertas */
function retomar(jogo) {
  const abertas = [];
  Eco.pendentes(jogo).forEach(p => {
    if (p.est === 'decidida') { const r = Eco.encerrar(p.id); if (r && r.pg > 0) UI.toast(`Sua rodada anterior terminou: voltaram ${fmt.moedas(r.pg)} moedas.`, 'moeda'); else if (r) UI.toast('Sua rodada anterior terminou sem prêmio.'); }
    else abertas.push(p);
  });
  return abertas;
}

function iniciar(o) {
  o = o || {}; pagina = o.pagina || o.jogo || '';
  carregar();
  Nuvem.iniciar(pagina);
  Prem.dia();
  Eco.fecharPendentes(o.jogo);
  setTimeout(() => Sala.acertar(), 800);
  DOC.body.insertAdjacentHTML('afterbegin', SPRITE);
  aplicarTema();
  { const rp = Prem.pagarRodaPendente(); if (rp) UI.toast(`Prêmio da roda do dia: ${rp.m ? fmt.num(rp.m) + ' moedas' : rp.b + (rp.b > 1 ? ' bilhetes' : ' bilhete')}.`, 'moeda'); }
  if (A.manutencao && ['painel', 'entrar'].indexOf(pagina) < 0) { telaFechada('Parque fechado para manutenção', 'Estamos arrumando as barracas. Volte daqui a pouco!', '🛠️'); return false; }
  if (S.perfil.menor) { telaFechada('Este parque é para maiores de 18 anos', 'Volte quando fizer 18. Até lá, aproveite jogos próprios para a sua idade.', '🎈'); return false; }
  if (Cuidado.pausaRestante() > 0) { telaFechada('Você está em pausa', `Você pediu uma pausa. O parque volta para você em ${fmt.tempo(Cuidado.pausaRestante())}. As moedas ficam guardadas.`, '🌙'); return false; }
  if (Cuidado.atingido()) { telaFechada('Por hoje é só', 'Você chegou ao limite de tempo diário que escolheu. As moedas ficam guardadas e o parque abre de novo amanhã.', '🌙'); return false; }
  montarTopo(); montarRodape();
  on('saldo', d => atualizarTopo(d || 0));
  on('nivel', d => { atualizarTopo(0); setTimeout(() => UI.nivelAcima(d), 350); }); on('bilhetes', () => atualizarTopo(0));
  ['presente', 'roda', 'missao', 'caixa', 'cofre', 'passaporte'].forEach(ev => on(ev, () => atualizarTopo(0)));
  let avisouRapido = false;
  on('xp', d => {
    atualizarTopo(0); const nv = $('[data-nivel]');
    if (nv && d.xp) UI.flutuar(nv, '+' + d.xp + ' XP', d.reduzido ? 'xp fraco' : 'xp');
    if (d.reduzido && !avisouRapido) { avisouRapido = true; UI.toast('Rodadas muito rápidas, ou muitas no mesmo jogo no dia, rendem menos XP. Experimente outra barraca!', 'ok'); }
  });
  on('rodada', () => UI.tensao(0));
  DOC.addEventListener('visibilitychange', () => { if (DOC.hidden) { UI.tensao(0); Som.pararCoracao(); } });
  on('semsaldo', () => {
    if (Eco.recarga.disponivel()) UI.janela({ titulo: 'Sem moedas?', corpo: h('p', null, `Pegue a recarga grátis de ${fmt.num(A.recarga.valor)} moedas e volte ao jogo.`), botoes: [{ rotulo: 'Agora não', tipo: 'papel' }, { rotulo: 'Pegar recarga', tipo: 'verde', fn: () => { if (Eco.recarga.pegar()) { Som.tocar('moeda'); } } }] });
    else if (Eco.recarga.aguardando()) UI.toast('A próxima recarga grátis sai em ' + fmt.tempo(Eco.recarga.restante()) + '.', 'moeda');
  });
  setInterval(() => atualizarTopo(0), 15000);
  G.addEventListener('resize', () => requestAnimationFrame(ajustarTopo));
  G.addEventListener('storage', e => { if (e.key === CHAVE && e.newValue) { try { carregar(); atualizarTopo(0); emit('externo'); } catch (err) { /* ignora */ } } });
  G.addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalarEvt = e; emit('instalavel'); });
  G.addEventListener('pointerdown', () => { if (Som.ctx && Som.ctx.state === 'suspended') Som.ctx.resume(); }, { passive: true });
  if (!S.perfil.idadeOk) portao();
  else {
    const bv = Prem.boasVindas(); if (bv) UI.toast(`Que bom te ver de novo! +${fmt.num(bv.rec.m)} moedas e ${bv.rec.b} bilhete.`, 'moeda');
    if (instalado() && !S.perfil.instalou) { const r = Prem.bonusInstalar(); if (r) UI.janela({ titulo: 'App instalado!', corpo: h('div', null, h('p', null, `Presente de quem instala: ${fmt.num(r.m)} moedas, ${r.b} bilhetes e o avatar 📱.`), h('p', null, 'O parque abre em tela cheia e funciona mesmo sem internet.')), botoes: [{ rotulo: 'Obrigado!', tipo: 'verde' }] }); }
  }
  if (semArmazenamento) UI.toast('Seu navegador não está guardando o progresso. Saia do modo privado para não perder suas moedas.', 'erro');
  registrarPWA(); iniciarLembrete();
  return true;
}

/* ---------- Estrutura comum das páginas de jogo novas ----------
   Monta palco + controles + topo na mesma ordem dos jogos antigos. */
function montarJogo(id, o) {
  o = o || {};
  const app = DOC.getElementById('app');
  const palco = h('section', { class: 'palco placa' + (o.mesa ? ' palco--mesa' : ''), 'aria-label': 'Jogo' }, ...(o.palco || []));
  const controles = h('aside', { class: 'controles' });
  const aposta = (o.treino || o.mesa) ? null : UI.aposta(controles, { jogo: id });
  const btn = h('button', { class: 'btn btn--verde btn--grande btn--cheio', type: 'button', onclick: o.acao });
  controles.append(h('section', { class: 'bilhete', 'aria-label': 'Opções da rodada' }, ...(o.opcoes || []), o.botoes && !o.botoes.length ? null : h('div', { class: 'acoes-jogo' + (o.botoes && o.botoes.length === 2 ? ' dupla' : o.botoes && o.botoes.length > 2 ? ' tripla' : '') }, ...(o.botoes || [btn]))));
  app.append(h('div', { class: 'jogo-layout' }, palco, controles));
  if (!o.treino) barraSessao(app);
  jogoTopo(app, id, { regras: o.regras, rtpTxt: o.rtpTxt });
  return { app, palco, controles, aposta, btn };
}
const numeroEl = (rot, el) => h('div', { class: 'numero' }, h('small', null, rot), el);
/* multiplicador sem casas quando é redondo (10× em vez de 10,00×) */
const multC = v => fmt.mult(v).replace(',00×', '×');

/* ---------- Treino grátis: pontos viram moedas pequenas, com os limites do parque ---------- */
function concluirTreino(jogo, pontos, info) {
  pontos = clamp(Math.round(pontos), 0, 100);
  if (pontos < 1) return { res: null, pedido: 0, texto: 'Sem pontos: esta partida não conta.', pontos: 0 };
  const pedido = Math.min(Prem.TREINO_LIM.porRodada, Math.round(pontos / 5));
  const res = Eco.treino(jogo, { ganhou: pontos >= 50, moedas: pedido, info: Object.assign({ pontos }, info || {}) });
  let texto;
  if (!res.conta) texto = res.motivo === 'cota' ? 'Você já fez muitas partidas deste treino hoje: só um pouco de XP. Amanhã volta ao normal.' : 'Partida colada na anterior: só um pouco de XP. Espere alguns segundos entre partidas.';
  else if (!res.moedas) texto = pedido ? 'O limite de moedas do treino de hoje já foi atingido, mas o XP contou.' : 'Sem moedas desta vez, mas o XP contou.';
  else texto = `+${res.moedas} ${res.moedas === 1 ? 'moeda' : 'moedas'} e +${res.xp} XP.`;
  Som.tocar(pontos >= 50 ? 'ganho' : 'volta'); if (res.moedas) setTimeout(() => Som.tocar('moeda'), 250);
  return { res, pedido, texto, pontos };
}
const cartaoTreino = (pontos, titulo, texto) => h('div', { class: 'treino-res ' + (pontos >= 50 ? 'bom' : ''), role: 'status' }, h('b', null, `${pontos} ${pontos === 1 ? 'ponto' : 'pontos'}`), h('span', null, titulo), h('p', null, texto));

/* ---------- Arte das barracas (SVG) ---------- */
const TINTA = '#121538', PAPEL = '#FFF4DA';
const so = (c, sw) => `stroke="${TINTA}" stroke-width="${sw || 3}" stroke-linejoin="round" stroke-linecap="round" fill="${c}"`;
const ARTE = {
  mines: `<g><rect x="14" y="40" width="26" height="26" rx="5" ${so('#2E3590')}/><rect x="80" y="14" width="26" height="26" rx="5" ${so('#2E3590')}/>
    <path d="M38 34l10-15h24l10 15-22 38z" ${so('#B5E8FB')}/><path d="M38 34h44M48 19l6 15 6 38 6-38 6-15M54 34l6-15 6 15" fill="none" stroke="${TINTA}" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="92" cy="66" r="12" ${so('#1E2030')}/><path d="M98 56l5-6" stroke="${PAPEL}" stroke-width="3" stroke-linecap="round"/><circle cx="105" cy="48" r="3.4" fill="#FFB81F" stroke="${TINTA}" stroke-width="2"/><circle cx="88" cy="63" r="3" fill="#ffffff90"/></g>`,
  foguete: `<g><path d="M14 74C34 74 46 62 56 44" fill="none" stroke="#B5E8FB" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round"/>
    <g transform="rotate(42 62 46)"><path d="M56 62q-8 10-2 14l6-8 6 8q6-4-2-14z" ${so('#FFB81F')}/><path d="M60 8c13 12 13 34 8 54H52C47 42 47 20 60 8z" ${so(PAPEL)}/><path d="M53 48L43 62l11-3zM67 48l10 14-11-3z" ${so('#F0432F')}/><circle cx="60" cy="30" r="7" ${so('#3FB8E8')}/></g>
    <circle cx="96" cy="18" r="2.6" fill="${PAPEL}"/><circle cx="20" cy="26" r="2" fill="${PAPEL}"/><circle cx="104" cy="56" r="2" fill="${PAPEL}"/></g>`,
  plinko: `<g>${[[60, 12], [46, 26], [74, 26], [32, 40], [60, 40], [88, 40]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.6" fill="${PAPEL}" stroke="${TINTA}" stroke-width="1.6"/>`).join('')}
    <circle cx="67" cy="30" r="9" ${so('#F0432F')}/><circle cx="64" cy="27" r="2.8" fill="#ffffffaa"/>
    ${['#F0432F', '#FFB81F', '#12B886', '#FFB81F', '#F0432F'].map((c, i) => `<rect x="${14 + i * 18.4}" y="66" width="16.4" height="18" rx="4" ${so(c, 2.6)}/>`).join('')}</g>`,
  dice: `<g><g transform="rotate(-12 44 48)"><rect x="22" y="26" width="42" height="42" rx="9" ${so(PAPEL)}/>${[[32, 36], [54, 36], [43, 47], [32, 58], [54, 58]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.6" fill="${TINTA}"/>`).join('')}</g>
    <g transform="rotate(14 80 54)"><rect x="62" y="38" width="38" height="38" rx="8" ${so('#F0432F')}/>${[[72, 48], [81, 57], [90, 66]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.4" fill="${PAPEL}"/>`).join('')}</g></g>`,
  roleta: `<g><circle cx="60" cy="48" r="38" ${so(PAPEL, 3)}/><g transform="rotate(-90 60 48)"><circle cx="60" cy="48" r="19" fill="none" stroke="#F0432F" stroke-width="38" stroke-dasharray="14.9 14.9"/><circle cx="60" cy="48" r="19" fill="none" stroke="#1E2030" stroke-width="38" stroke-dasharray="14.9 14.9" stroke-dashoffset="-14.9"/></g>
    <circle cx="60" cy="48" r="38" fill="none" stroke="${TINTA}" stroke-width="3"/><circle cx="60" cy="48" r="11" ${so('#12B886')}/><circle cx="60" cy="48" r="3.4" fill="${PAPEL}"/><path d="M60 3l-7 11h14z" ${so('#FFB81F', 2.6)}/><circle cx="82" cy="26" r="4" fill="${PAPEL}" stroke="${TINTA}" stroke-width="1.6"/></g>`,
  goal: `<g><path d="M10 74h100" stroke="#12B886" stroke-width="10" stroke-linecap="round"/><path d="M22 72V28h76v44" fill="#ffffff18" stroke="${PAPEL}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M22 40h76M22 52h76M22 64h76M38 28v44M54 28v44M70 28v44M86 28v44" stroke="${PAPEL}" stroke-width="1.2" opacity=".45"/>
    <circle cx="70" cy="58" r="16" ${so(PAPEL)}/><path d="M70 50l7 5-3 8h-8l-3-8z" fill="${TINTA}"/><path d="M70 50v-6M77 55l6-3M74 63l4 6M66 63l-4 6M63 55l-6-3" stroke="${TINTA}" stroke-width="2.4" stroke-linecap="round"/></g>`,
  hilo: `<g><g transform="rotate(-13 44 48)"><rect x="22" y="14" width="40" height="58" rx="7" ${so(PAPEL)}/><path d="M42 26l12 14H46v14h-8V40H30z" ${so('#12B886', 2.4)}/></g>
    <g transform="rotate(12 80 52)"><rect x="60" y="20" width="40" height="58" rx="7" ${so(PAPEL)}/><path d="M80 70L68 56h8V42h8v14h8z" ${so('#F0432F', 2.4)}/></g></g>`,
  hotline: `<g><path d="M60 8c6 16 28 24 28 48a28 28 0 0 1-56 0c0-12 8-18 12-26 2 8 8 10 10 8 3-10-1-18 6-30z" ${so('#FF7A1A')}/><path d="M60 38c4 10 15 15 15 27a15 15 0 0 1-30 0c0-8 6-12 9-18 2 4 4 4 6-9z" ${so('#FFB81F', 2.6)}/><ellipse cx="60" cy="68" rx="6" ry="8" fill="${PAPEL}"/></g>`,
  raspadinha: `<g><g transform="rotate(-8 60 48)"><rect x="16" y="20" width="88" height="54" rx="8" ${so('#12B886')}/><rect x="26" y="30" width="68" height="34" rx="4" ${so('#C9CED8', 2.6)}/>
    <path d="M30 60l12-26M42 60l12-26M54 60l12-26M66 60l12-26M78 60l12-26" stroke="#ffffff90" stroke-width="2.4"/><path d="M34 52q18-26 36-6" fill="none" stroke="#FFB81F" stroke-width="9" stroke-linecap="round"/><circle cx="62" cy="39" r="6.5" ${so('#FFB81F', 2.4)}/><path d="M58 48l22 4" stroke="#ffffff" stroke-width="2.2" opacity=".6"/></g><circle cx="98" cy="24" r="6" ${so('#FF7EB6', 2.4)}/></g>`,
  bingo: `<g>${[[40, 34, 15, '#F0432F', '7'], [78, 30, 15, '#FFB81F', '23'], [32, 68, 14, '#12B886', '50'], [68, 66, 16, '#7B5CFF', '68']].map(b => `<circle cx="${b[0]}" cy="${b[1]}" r="${b[2]}" ${so(b[3])}/><circle cx="${b[0]}" cy="${b[1]}" r="${b[2] - 6}" fill="${PAPEL}"/><text x="${b[0]}" y="${b[1] + 5}" text-anchor="middle" font-family="Bitter,serif" font-weight="900" font-size="${b[4].length > 1 ? 12 : 14}" fill="${TINTA}">${b[4]}</text>`).join('')}<circle cx="98" cy="60" r="9" ${so('#3FB8E8', 2.6)}/><circle cx="98" cy="60" r="4" fill="${PAPEL}"/></g>`
};
const arte = (id, extra) => `<svg viewBox="0 0 120 90" role="img" aria-label="${JOGOS[id].nome}" ${extra || ''}>${ARTE[id] || `<text x="60" y="64" text-anchor="middle" font-size="52">${JOGOS[id].emoji}</text>`}</svg>`;

/* ---------- Arte das barracas novas (SVG, no mesmo traço grosso das primeiras) ---------- */
const alvoArte = (a, b) => `<g><circle cx="58" cy="46" r="34" ${so(a)}/><circle cx="58" cy="46" r="24" ${so(PAPEL)}/><circle cx="58" cy="46" r="15" ${so(a)}/><circle cx="58" cy="46" r="6" ${so(b)}/>
  <path d="M58 46L98 12" stroke="${TINTA}" stroke-width="3.4" stroke-linecap="round"/><path d="M90 10l12-4-4 12-5-1z" ${so('#FFB81F', 2.6)}/><path d="M96 20l8-2" stroke="${TINTA}" stroke-width="2.4" stroke-linecap="round"/></g>`;
Object.assign(ARTE, {
  moeda: `<g><ellipse cx="74" cy="66" rx="30" ry="9" fill="#04051A55"/><circle cx="44" cy="50" r="22" ${so('#E8890C')}/><circle cx="44" cy="50" r="15" fill="none" stroke="${TINTA}" stroke-width="2" stroke-dasharray="2 4"/>
    <circle cx="74" cy="42" r="30" ${so('#FFC53D')}/><circle cx="74" cy="42" r="22" ${so('#FFD76A', 2.6)}/><path d="M74 28l4.4 9 9.8 1.4-7.1 6.9 1.7 9.8-8.8-4.6-8.8 4.6 1.7-9.8-7.1-6.9 9.8-1.4z" ${so('#FFF4DA', 2.4)}/><path d="M56 30a24 24 0 0 1 14-8" fill="none" stroke="#ffffffcc" stroke-width="3.4" stroke-linecap="round"/></g>`,
  mira: alvoArte('#F0432F', '#FFB81F'),
  torre: `<g><rect x="30" y="58" width="60" height="18" rx="4" ${so('#7B5CFF')}/><rect x="36" y="40" width="48" height="18" rx="4" ${so('#3FB8E8')}/><rect x="42" y="22" width="36" height="18" rx="4" ${so('#12B886')}/>
    <path d="M60 22V6" stroke="${TINTA}" stroke-width="3" stroke-linecap="round"/><path d="M60 6l18 6-18 6z" ${so('#F0432F', 2.6)}/>
    <circle cx="48" cy="67" r="3" fill="${PAPEL}"/><circle cx="72" cy="67" r="3" fill="${PAPEL}"/><circle cx="54" cy="49" r="3" fill="${PAPEL}"/><circle cx="66" cy="49" r="3" fill="${PAPEL}"/><path d="M52 31h16" stroke="${PAPEL}" stroke-width="3" stroke-linecap="round"/><path d="M20 76h80" stroke="${TINTA}" stroke-width="3" stroke-linecap="round"/></g>`,
  balao: `<g><path d="M60 62c-2 8 4 10 0 18" fill="none" stroke="${TINTA}" stroke-width="2.8" stroke-linecap="round"/><path d="M60 60l-6 8h12z" ${so('#E04B96', 2.4)}/>
    <path d="M60 6c-20 0-30 16-27 30 3 15 16 24 27 24s24-9 27-24C90 22 80 6 60 6z" ${so('#FF7EB6')}/><path d="M44 20c4-6 10-8 14-8" fill="none" stroke="#ffffffcc" stroke-width="4" stroke-linecap="round"/><circle cx="96" cy="22" r="3" fill="${PAPEL}"/><circle cx="22" cy="48" r="2.4" fill="${PAPEL}"/></g>`,
  fruteira: `<g>${[16, 44, 72].map(x => `<rect x="${x}" y="22" width="30" height="44" rx="6" ${so(PAPEL)}/>`).join('')}
    <path d="M31 36c0 6 2 10-3 14M31 36c4 4 4 8 6 12" fill="none" stroke="#0A8F66" stroke-width="2.6" stroke-linecap="round"/><circle cx="26" cy="55" r="6.5" ${so('#F0432F', 2.4)}/><circle cx="38" cy="53" r="6.5" ${so('#F0432F', 2.4)}/>
    <text x="59" y="55" text-anchor="middle" font-family="Bitter,serif" font-weight="900" font-size="30" fill="#F0432F" stroke="${TINTA}" stroke-width="1.6" paint-order="stroke">7</text>
    <path d="M87 38l4 8 9 1.3-6.5 6.3 1.5 9-8-4.3-8 4.3 1.5-9-6.5-6.3 9-1.3z" ${so('#FFB81F', 2.4)}/><path d="M10 74h100" stroke="${TINTA}" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="12" r="4" ${so('#F0432F', 2)}/></g>`,
  joquempo: `<g><path d="M34 40c0-8 4-12 10-12h28c8 0 14 6 14 14v18c0 12-8 20-20 20H52c-12 0-18-8-18-18z" ${so('#FFC9A0')}/><path d="M44 30v14M56 28v16M68 30v14" stroke="${TINTA}" stroke-width="2.4" stroke-linecap="round" fill="none"/>
    <path d="M86 52c8 0 10-4 10-8" fill="none" stroke="${TINTA}" stroke-width="3" stroke-linecap="round"/><path d="M36 58h-8c-4 0-6 4-4 8l6 8" fill="none" stroke="${TINTA}" stroke-width="3" stroke-linecap="round"/><circle cx="100" cy="20" r="9" ${so('#3FB8E8', 2.6)}/><path d="M96 20h8M100 16v8" stroke="${PAPEL}" stroke-width="2.4" stroke-linecap="round"/></g>`,
  corrida: `<g>${[['#F0432F', 22, 70], ['#FFB81F', 40, 56], ['#12B886', 58, 44]].map((c, i) => `<path d="M8 ${24 + i * 20}h104" stroke="#ffffff55" stroke-width="2" stroke-dasharray="3 5"/><circle cx="${c[2]}" cy="${24 + i * 20}" r="9" ${so(c[0])}/><path d="M${c[2] - 14} ${24 + i * 20}h-8M${c[2] - 14} ${20 + i * 20}h-5" stroke="${PAPEL}" stroke-width="2.4" stroke-linecap="round"/>`).join('')}
    <path d="M100 8v62" stroke="${TINTA}" stroke-width="3" stroke-linecap="round"/><path d="M100 8h14v14h-14z" fill="${PAPEL}" stroke="${TINTA}" stroke-width="2.4"/><path d="M100 8h7v7h-7zM107 15h7v7h-7z" fill="${TINTA}"/></g>`,
  roda: `<g><circle cx="60" cy="48" r="36" ${so(PAPEL)}/>${[0, 1, 2, 3, 4, 5].map(i => { const a1 = i * 60 - 90, a2 = a1 + 60, p = a => `${(60 + 34 * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(48 + 34 * Math.sin(a * Math.PI / 180)).toFixed(1)}`; return `<path d="M60 48L${p(a1)}A34 34 0 0 1 ${p(a2)}z" ${so(['#F0432F', '#FFB81F', '#12B886', '#3FB8E8', '#7B5CFF', '#FF7EB6'][i], 2.2)}/>`; }).join('')}
    <circle cx="60" cy="48" r="8" ${so(PAPEL)}/><path d="M52 6h16l-8 14z" ${so('#FFB81F', 2.6)}/></g>`,
  diamantes: `<g>${[[34, 52, 18, '#12B886'], [60, 40, 24, '#3FB8E8'], [86, 52, 18, '#F0432F'], [47, 70, 12, '#FFB81F'], [74, 70, 12, '#7B5CFF']].map(d => `<path d="M${d[0] - d[2]} ${d[1] - d[2] * 0.3}l${d[2] * 0.5} -${d[2] * 0.6}h${d[2] * 1} l${d[2] * 0.5} ${d[2] * 0.6}l-${d[2]} ${d[2] * 1.3}z" ${so(d[3], 2.6)}/>`).join('')}<path d="M52 24l3-6M70 24l-3-6M60 18v-8" stroke="${PAPEL}" stroke-width="2.4" stroke-linecap="round"/></g>`,
  reflexo: `<g><circle cx="60" cy="46" r="34" ${so('#2E3590')}/><circle cx="60" cy="46" r="24" ${so('#FFB81F')}/><path d="M66 22L48 50h10l-4 22 20-32H64z" ${so(PAPEL, 2.6)}/></g>`,
  memoria: `<g><rect x="16" y="22" width="40" height="52" rx="7" transform="rotate(-8 36 48)" ${so('#7B5CFF')}/><rect x="62" y="20" width="40" height="52" rx="7" transform="rotate(7 82 46)" ${so(PAPEL)}/><circle cx="82" cy="46" r="11" ${so('#F0432F', 2.6)}/><text x="36" y="56" text-anchor="middle" font-family="Bitter,serif" font-weight="900" font-size="26" fill="${PAPEL}" transform="rotate(-8 36 48)">?</text></g>`,
  sequencia: `<g>${[[34, 28, '#F0432F'], [76, 28, '#FFB81F'], [34, 62, '#12B886'], [76, 62, '#3FB8E8']].map(p => `<rect x="${p[0] - 22}" y="${p[1] - 17}" width="44" height="32" rx="9" ${so(p[2])}/>`).join('')}<path d="M26 22l4-3M70 20l-3-3" stroke="${PAPEL}" stroke-width="3" stroke-linecap="round"/></g>`,
  alvo: alvoArte('#7B5CFF', '#F0432F')
});
/* ---------- Arte dos 10 jogos de solo, duelo e mesa ---------- */
const pip = (x, y) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${TINTA}"/>`;
const dadoArte = (x, y, l, rot, cor, pips) => `<g transform="rotate(${rot} ${x + l / 2} ${y + l / 2})"><rect x="${x}" y="${y}" width="${l}" height="${l}" rx="${l * 0.2}" ${so(cor, 2.8)}/>${pips.map(q => pip(x + q[0] * l, y + q[1] * l)).join('')}</g>`;
const P6 = [[.27, .25], [.73, .25], [.27, .5], [.73, .5], [.27, .75], [.73, .75]], P5 = [[.27, .25], [.73, .25], [.5, .5], [.27, .75], [.73, .75]], P4 = [[.27, .27], [.73, .27], [.27, .73], [.73, .73]], P3 = [[.25, .25], [.5, .5], [.75, .75]], P1 = [[.5, .5]];
const estrela = (cx, cy, r, cor) => `<path d="M${cx} ${cy - r}l${r * .28} ${r * .6} ${r * .66} ${r * .1}-${r * .48} ${r * .46} ${r * .12} ${r * .66}-${r * .58}-${r * .32}-${r * .58} ${r * .32} ${r * .12}-${r * .66}-${r * .48}-${r * .46} ${r * .66}-${r * .1}z" ${so(cor, 2.4)}/>`;
const cartaArte = (x, y, rot, txt, naipe, cor) => `<g transform="rotate(${rot} ${x + 15} ${y + 21})"><rect x="${x}" y="${y}" width="30" height="42" rx="5" ${so(PAPEL, 2.8)}/><text x="${x + 15}" y="${y + 20}" text-anchor="middle" font-family="Bitter,serif" font-weight="900" font-size="17" fill="${cor}">${txt}</text><text x="${x + 15}" y="${y + 36}" text-anchor="middle" font-size="15" fill="${cor}">${naipe}</text></g>`;
Object.assign(ARTE, {
  banqueiro: `<g><ellipse cx="60" cy="82" rx="42" ry="5" fill="#04051A55"/><path d="M44 30v-8c0-4 3-7 7-7h18c4 0 7 3 7 7v8" fill="none" stroke="${TINTA}" stroke-width="5.4" stroke-linecap="round"/><path d="M44 30v-8c0-4 3-7 7-7h18c4 0 7 3 7 7v8" fill="none" stroke="#B87A00" stroke-width="2" stroke-linecap="round"/>
    <rect x="16" y="30" width="88" height="50" rx="9" ${so('#FFB81F')}/><path d="M16 54h88" stroke="${TINTA}" stroke-width="3"/><rect x="51" y="47" width="18" height="15" rx="3" ${so(PAPEL, 2.6)}/><circle cx="60" cy="55" r="2.4" fill="${TINTA}"/>
    <circle cx="97" cy="22" r="14" ${so('#FFD76A')}/>${estrela(97, 22, 9, '#FFF4DA')}</g>`,
  portas: `<g><rect x="6" y="76" width="108" height="5" rx="2.5" fill="#04051A55"/>
    <rect x="9" y="14" width="32" height="62" rx="5" ${so('#7B5CFF')}/><rect x="14" y="20" width="22" height="22" rx="3" fill="#ffffff2e"/><circle cx="35" cy="48" r="2.8" fill="#FFD76A" stroke="${TINTA}" stroke-width="1.6"/>
    <rect x="44" y="14" width="32" height="62" rx="5" ${so('#FFF4DA')}/><path d="M44 14l14 5v52l-14 5z" ${so('#5B3FD6', 2.6)}/>${estrela(64, 46, 11, '#FFB81F')}
    <rect x="79" y="14" width="32" height="62" rx="5" ${so('#12B886')}/><rect x="84" y="20" width="22" height="22" rx="3" fill="#ffffff2e"/><circle cx="105" cy="48" r="2.8" fill="#FFD76A" stroke="${TINTA}" stroke-width="1.6"/>
    <text x="25" y="68" text-anchor="middle" font-family="Bitter,serif" font-weight="900" font-size="14" fill="#fff">1</text><text x="95" y="68" text-anchor="middle" font-family="Bitter,serif" font-weight="900" font-size="14" fill="#fff">3</text></g>`,
  vinte: `<g><ellipse cx="60" cy="84" rx="40" ry="4" fill="#04051A55"/>${cartaArte(20, 8, -14, 'A', '♠', '#121538')}${cartaArte(62, 6, 12, 'K', '♥', '#E0261B')}
    <circle cx="60" cy="62" r="16" ${so('#FFB81F')}/><text x="60" y="69" text-anchor="middle" font-family="Bitter,serif" font-weight="900" font-size="19" fill="${TINTA}">21</text></g>`,
  ponto: `<g><rect x="6" y="28" width="108" height="50" rx="12" ${so('#C2281B')}/><rect x="12" y="34" width="96" height="38" rx="8" fill="none" stroke="#ffffff55" stroke-width="2" stroke-dasharray="4 5"/>
    ${dadoArte(24, 24, 30, -12, PAPEL, P4)}${dadoArte(60, 34, 30, 10, PAPEL, P3)}<circle cx="100" cy="30" r="12" ${so(PAPEL, 2.8)}/><text x="100" y="35" text-anchor="middle" font-family="Bitter,serif" font-weight="900" font-size="11" fill="${TINTA}">ON</text></g>`,
  duelodados: `<g><ellipse cx="60" cy="82" rx="44" ry="4.5" fill="#04051A55"/>${dadoArte(10, 28, 38, -10, '#6C8CFF', P6)}${dadoArte(72, 32, 38, 9, '#FF6A5A', P5)}
    <circle cx="60" cy="46" r="13" ${so('#FFB81F')}/><text x="60" y="51" text-anchor="middle" font-family="Bitter,serif" font-weight="900" font-size="13" fill="${TINTA}">VS</text>
    <path d="M42 12l-8-4M78 12l8-4M60 10V3" stroke="#FFD76A" stroke-width="3.4" stroke-linecap="round"/></g>`,
  caracara: `<g><ellipse cx="60" cy="84" rx="42" ry="4" fill="#04051A55"/>${cartaArte(14, 22, -10, 'A', '♦', '#E0261B')}
    <g transform="rotate(10 90 44)"><rect x="75" y="23" width="30" height="42" rx="5" ${so('#FF7EB6', 2.8)}/><rect x="80" y="28" width="20" height="32" rx="3" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/></g>
    <circle cx="60" cy="45" r="12" ${so('#FFB81F')}/><text x="60" y="50" text-anchor="middle" font-family="Bitter,serif" font-weight="900" font-size="12" fill="${TINTA}">VS</text></g>`,
  bingao: `<g><ellipse cx="60" cy="84" rx="42" ry="4" fill="#04051A55"/><rect x="8" y="30" width="52" height="52" rx="8" ${so(PAPEL)}/>${[0, 1, 2].map(r => [0, 1, 2].map(c => `<rect x="${13 + c * 16}" y="${35 + r * 16}" width="13" height="13" rx="3" ${so((r + c) % 2 ? '#BDEBD9' : '#FFD76A', 1.8)}/>`).join('')).join('')}
    <circle cx="86" cy="40" r="27" ${so('#7B5CFF')}/><circle cx="86" cy="40" r="17" ${so(PAPEL, 2.6)}/><text x="86" y="48" text-anchor="middle" font-family="Bitter,serif" font-weight="900" font-size="23" fill="${TINTA}">30</text><path d="M72 22c4-5 9-7 14-7" fill="none" stroke="#ffffffaa" stroke-width="4" stroke-linecap="round"/></g>`,
  tabuleiro: `<g><path d="M10 70h22v-20h22v20h22v-20h22v-20" fill="none" stroke="${TINTA}" stroke-width="22" stroke-linejoin="round"/><path d="M10 70h22v-20h22v20h22v-20h22v-20" fill="none" stroke="#FFF4DA" stroke-width="16" stroke-linejoin="round"/>
    <path d="M32 50v20M54 50v20M76 50v20M98 30v20" stroke="${TINTA}" stroke-width="2" opacity=".35"/>
    <path d="M22 74l22-34" stroke="${TINTA}" stroke-width="3.6" stroke-linecap="round"/><path d="M30 74l22-34" stroke="${TINTA}" stroke-width="3.6" stroke-linecap="round"/><path d="M28 62l10 5M34 52l10 5M40 42l8 4" stroke="${TINTA}" stroke-width="3" stroke-linecap="round"/>
    <circle cx="66" cy="42" r="9" ${so('#F0432F')}/><circle cx="66" cy="40" r="3" fill="${PAPEL}"/><path d="M98 8v18" stroke="${TINTA}" stroke-width="3" stroke-linecap="round"/><path d="M98 8l14 5-14 6z" ${so('#FFB81F', 2.4)}/></g>`,
  oeste: `<g><circle cx="60" cy="52" r="30" ${so('#FFB81F')}/><rect x="4" y="70" width="112" height="12" rx="6" ${so('#C2661F')}/>
    <path d="M12 72v-20M12 62c-6 0-6-8-6-10M12 58c6 0 6-6 6-8" fill="none" stroke="#0A8F66" stroke-width="4.5" stroke-linecap="round"/>
    <ellipse cx="60" cy="48" rx="38" ry="8" ${so('#8B4A1A')}/><path d="M38 46c0-18 8-26 22-26s22 8 22 26c-8 5-36 5-44 0z" ${so('#A85F26')}/><path d="M38 44c10 4 34 4 44 0" fill="none" stroke="${TINTA}" stroke-width="5"/><path d="M38 44c10 4 34 4 44 0" fill="none" stroke="#FFD76A" stroke-width="1.8" stroke-dasharray="3 3"/></g>`,
  cabo: `<g><ellipse cx="60" cy="82" rx="46" ry="4" fill="#04051A55"/><path d="M10 52h100" stroke="${TINTA}" stroke-width="14" stroke-linecap="round"/><path d="M10 52h100" stroke="#D5AE68" stroke-width="9" stroke-linecap="round"/><path d="M12 52h96" stroke="#9C7A3B" stroke-width="9" stroke-dasharray="3 7" stroke-linecap="butt"/>
    <path d="M60 20v32" stroke="${TINTA}" stroke-width="3.4" stroke-linecap="round"/><path d="M60 14l22 8-22 9z" ${so('#F0432F', 2.6)}/>
    <circle cx="16" cy="42" r="9" ${so('#6C8CFF')}/><path d="M16 51v18" stroke="${TINTA}" stroke-width="4" stroke-linecap="round"/><circle cx="104" cy="42" r="9" ${so('#12B886')}/><path d="M104 51v18" stroke="${TINTA}" stroke-width="4" stroke-linecap="round"/>
    <path d="M42 66v10M78 66v10" stroke="${TINTA}" stroke-width="3" stroke-linecap="round"/></g>`
});
ARTE.vfoguete = ARTE.foguete; ARTE.vroleta = ARTE.roleta;

/* ---------- Mesas e duelos ----------
   Categorias por nível com o valor escolhido na hora, robôs sempre marcados, assentos, cartas e dados.
   Contra robôs tudo roda neste aparelho. Contra pessoas, o resultado sai de uma semente igual para os dois lados (ver 12-nuvem.js). */
const NOMES_ROBO = ['Trovão', 'Faísca', 'Pipoca', 'Neblina', 'Cometa', 'Tatu', 'Mola', 'Gelatina', 'Pixel', 'Turbina', 'Bolinha', 'Sonata', 'Ferrugem', 'Bússola'];
const COR_ASSENTO = ['#F0432F', '#2E86F0', '#12B886', '#FFB81F'];
const ROTULO_CARTA = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const DADO_GIRO = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };

const Mesa = {
  cats() { return ((A.mesas && A.mesas.categorias) || []).filter(c => c && c.max >= c.min); },
  catPorId(id) { const l = Mesa.cats(); return l.find(c => c.id === id) || l[0]; },
  /* o que o jogador pode fazer em cada categoria agora: nível, saldo e limite pessoal */
  situacao(cat) {
    const lim = Eco.limite(), saldo = Math.floor(Eco.saldo / 100), pes = lim.pessoal > 0 ? Math.floor(lim.pessoal / 100) : Infinity;
    const liberada = lim.nivel >= (cat.nivel || 1), teto = Math.min(cat.max, saldo, pes);
    const motivo = !liberada ? 'Nível ' + cat.nivel : saldo < cat.min ? 'Saldo curto' : pes < cat.min ? 'Limite pessoal' : '';
    return { liberada, teto, ok: !motivo, motivo };
  },
  taxa(jogo, modo, papel) { return modo === 'pessoas' ? (papel === 'aceite' ? A.mesas.taxaAceite : A.mesas.taxaPessoas) / 100 : MAT.mesaTaxa(rtpDe(jogo)); },
  eu() { return { id: 'eu', nome: S.perfil.nome || 'Você', tipo: 'voce', emoji: S.perfil.avatar || '🎠', cor: COR_ASSENTO[0] }; },
  robos(n, r) {
    const pool = NOMES_ROBO.slice(), o = [];
    for (let i = 0; i < n; i++) { const k = r.int(pool.length); o.push({ id: 'r' + (i + 1), nome: 'Robô ' + pool.splice(k, 1)[0], tipo: 'robo', emoji: '🤖', cor: COR_ASSENTO[(i + 1) % 4] }); }
    return o;
  },
  pessoasOk() { return typeof Nuvem !== 'undefined' && Nuvem.logado && Nuvem.logado() && A.duelosPessoas !== false; },
  /* tudo que o jogo precisa para uma partida: mesa, taxa, prêmio, gerador de sorteio e opções da aposta */
  contexto(jogo, o) {
    const md = JOGOS[jogo].mesa || { min: 2, max: 2 }, n = clamp(o.n || md.max, md.min, md.max);
    const taxa = Mesa.taxa(jogo, o.modo, o.papel), humanos = o.modo === 'pessoas' ? (o.jogadores || []) : [];
    const outros = humanos.length ? humanos : Mesa.robos(n - 1, MAT.R_LOCAL);
    /* com pessoas, o sorteio sai na ordem de assentos da mesa (igual para todos); "vaga" é o seu lugar nela e "exibir" põe você em primeiro */
    const vaga = o.modo === 'pessoas' ? clamp(o.vaga || 0, 0, n - 1) : 0;
    return {
      jogo, n, taxa, modo: o.modo, papel: o.papel || 'desafiante', mult: MAT.mesaMult(n, taxa), cat: o.cat, ap: Math.round(o.valor * 100),
      rng: o.seed ? MAT.R_SEMENTE(o.seed) : MAT.R_LOCAL, seed: o.seed || '', assentos: [Mesa.eu()].concat(outros).slice(0, n), vaga,
      exibir: lista => lista.map((_, i) => lista[(vaga + i) % lista.length]),
      exibirIdx: idx => idx.map(c => (c - vaga + n) % n).sort((x, y) => x - y),
      opt: { teto: o.cat.max * 100, nivelMin: o.cat.nivel || 1, semTaxa: true }
    };
  },
  /* quanto volta para o assento 0 (você), com o pote dividido entre quem empatar */
  pagamento(ctx, vencedores) { return vencedores.indexOf(0) >= 0 ? pagar(ctx.ap, ctx.mult / vencedores.length) : 0; },
  infoRodada(ctx) { return { modo: ctx.modo, n: ctx.n, cat: ctx.cat.id, mesa: ctx.assentos.map(s => s.nome), taxa: ctx.taxa, papel: ctx.papel }; },

  /* painel: categoria (com trava por nível), valor escolhido pelo jogador, tamanho da mesa e prêmio */
  painel(o) {
    const jogo = o.jogo, md = JOGOS[jogo].mesa || { min: 2, max: 2 };
    let lembrado = {}; try { lembrado = (JSON.parse(G.localStorage.getItem('psc_mesa') || '{}') || {})[jogo] || {}; } catch (e) { lembrado = {}; }
    let cat = Mesa.catPorId(lembrado.cat), valor = Number(lembrado.valor) || 0, n = clamp(lembrado.n || md.max, md.min, md.max), travado = false;
    if (!Mesa.situacao(cat).ok) cat = Mesa.cats().find(c => Mesa.situacao(c).ok) || Mesa.cats()[0];
    const catsEl = h('div', { class: 'mesa-cats', role: 'radiogroup', 'aria-label': 'Categoria da mesa' });
    const valorEl = h('output', { class: 'mesa-valor num', 'aria-live': 'polite' });
    const slider = h('input', { type: 'range', class: 'mesa-slider', 'aria-label': 'Valor da aposta', oninput: () => { valor = Number(slider.value); Som.tocar('tick', Math.round(valor / cat.passo)); desenhar(true); } });
    const chips = h('div', { class: 'mesa-chips' });
    const nEl = md.max > md.min ? h('div', { class: 'seg', role: 'group', 'aria-label': 'Jogadores na mesa' }) : null;
    const premioEl = h('p', { class: 'mesa-premio', 'aria-live': 'polite' });
    const dicaEl = h('p', { class: 'mesa-dica' });
    const api = { el: null, cat: () => cat, valor: () => valor, n: () => n, travar(t) { travado = !!t; desenhar(false, true); }, ajustar: desenhar, aoMudar: null,
      /* o convidado não escolhe: a categoria, o valor e o tamanho da mesa vêm do desafio. Devolve false se este jogador não pode cobrir. */
      fixar(catId, v, nn) { cat = Mesa.catPorId(catId); valor = v; n = clamp(nn || n, md.min, md.max); desenhar(); return cat.id === catId && valor === v; } };

    function lim() { const s = Mesa.situacao(cat), passo = cat.passo || 1; const max = cat.min + Math.floor((Math.max(cat.min, s.teto) - cat.min) / passo) * passo; return { max, passo }; }
    function salvar() { try { const m = JSON.parse(G.localStorage.getItem('psc_mesa') || '{}') || {}; m[jogo] = { cat: cat.id, valor, n }; G.localStorage.setItem('psc_mesa', JSON.stringify(m)); } catch (e) { /* sem armazenamento: tudo bem */ } }
    function desenhar(leve, mudo) {
      const { max, passo } = lim();
      if (!leve) {
        catsEl.replaceChildren(...Mesa.cats().map(c => {
          const s = Mesa.situacao(c);
          return h('button', { type: 'button', role: 'radio', class: 'mesa-cat', 'aria-checked': String(c.id === cat.id), disabled: travado || !s.ok, title: s.ok ? '' : s.motivo,
            onclick: () => { cat = c; Som.tocar('clique'); valor = clamp(valor, c.min, lim().max); if (!valor || valor < c.min) valor = c.min; desenhar(); } },
          h('span', { class: 'mesa-cat-e', 'aria-hidden': 'true' }, c.emoji), h('b', null, c.nome), h('small', null, s.ok ? `${fmt.num(c.min)} a ${fmt.num(c.max)}` : '🔒 ' + s.motivo));
        }));
        chips.replaceChildren(...[['Mín', 0], ['¼', 0.25], ['½', 0.5], ['Máx', 1]].map(([r, f]) => h('button', { type: 'button', class: 'mesa-chip', disabled: travado,
          onclick: () => { valor = cat.min + Math.round(((max - cat.min) * f) / passo) * passo; Som.tocar('clique'); desenhar(); } }, r)));
        if (nEl) nEl.replaceChildren(...Array.from({ length: md.max - md.min + 1 }, (_, i) => md.min + i).map(k => h('button', { type: 'button', 'aria-pressed': String(k === n), disabled: travado, onclick: () => { n = k; Som.tocar('clique'); desenhar(); } }, k + ' jogadores')));
      }
      if (!Mesa.situacao(cat).ok) { const o2 = Mesa.cats().find(c => Mesa.situacao(c).ok); if (o2) { cat = o2; return desenhar(); } }
      slider.min = cat.min; slider.max = max; slider.step = passo; slider.disabled = travado || max <= cat.min;
      valor = clamp(valor || cat.min + Math.round((max - cat.min) / 4 / passo) * passo, cat.min, max); valor = cat.min + Math.round((valor - cat.min) / passo) * passo; slider.value = valor;
      valorEl.textContent = fmt.moedas(valor * 100) + ' moedas';
      const modoRobo = Mesa.taxa(jogo, 'robo'), mult = MAT.mesaMult(n, modoRobo);
      premioEl.textContent = `Se ganhar: ${multC(mult)} = ${fmt.moedas(pagar(valor * 100, mult))} moedas · taxa da mesa ${fmt.pctT(modoRobo * 100)}`;
      dicaEl.textContent = Mesa.pessoasOk() ? `Contra pessoas a taxa é ${fmt.pctT(A.mesas.taxaPessoas)}, e só ${fmt.pctT(A.mesas.taxaAceite)} para quem aceita o convite.` : 'Contra pessoas: entre na sua conta para receber e mandar convites.';
      salvar(); if (!mudo && api.aoMudar) api.aoMudar();
    }
    api.el = h('section', { class: 'mesa-painel', 'aria-label': 'Valor e mesa' },
      h('div', { class: 'rotulo-campo' }, 'Categoria'), catsEl,
      h('div', { class: 'mesa-linha' }, h('div', { class: 'rotulo-campo' }, 'Quanto você quer apostar'), valorEl), slider, chips,
      nEl ? h('div', null, h('div', { class: 'rotulo-campo' }, 'Mesa de'), nEl) : null, premioEl, dicaEl);
    desenhar();
    return api;
  },
  /* botões de começar: com robôs (sempre) e com pessoas (quando a conta está ligada). "fn" recebe 'robo' ou 'pessoas'. */
  botoes(fn) {
    const robo = h('button', { class: 'btn btn--verde btn--grande btn--cheio', type: 'button', onclick: () => fn('robo') }, h('span', { 'aria-hidden': 'true' }, '🤖'), 'Jogar com robôs');
    const pessoas = h('button', { class: 'btn btn--roxo btn--grande btn--cheio', type: 'button', onclick: () => fn('pessoas') }, h('span', { 'aria-hidden': 'true' }, '👥'), 'Procurar pessoas');
    pessoas.hidden = !Mesa.pessoasOk();
    return { robo, pessoas, lista: [robo, pessoas], travar(t) { robo.disabled = pessoas.disabled = !!t; pessoas.hidden = !Mesa.pessoasOk(); } };
  },
  /* procura pessoas; se não houver ninguém, pergunta se quer jogar com robôs. Devolve { modo } ou null (cancelou). */
  async buscar(jogo, cfg) {
    if (Mesa.pessoasOk() && Nuvem.procurarMesa) {
      const r = await Nuvem.procurarMesa(jogo, Object.assign({ alvo: Mesa.alvo || '' }, cfg)); Mesa.alvo = '';
      if (r && r.modo === 'pessoas') return r;
      if (r && r.modo === 'cancelado') return null;
      if (r && r.modo === 'robo') return r;
    }
    const sim = await UI.confirmar('Ninguém online agora', 'Não achei ninguém para este jogo neste momento. Quer jogar com robôs? Eles aparecem marcados com 🤖 e não mudam as suas chances.', 'Jogar com robôs', 'Esperar');
    return sim ? { modo: 'robo' } : null;
  },
  /* lista de jogadores da mesa */
  assentos(lista) {
    const lis = lista.map(s => h('li', { class: 'assento ' + s.tipo, style: { '--cor': s.cor } },
      h('span', { class: 'assento-av', 'aria-hidden': 'true' }, s.emoji),
      h('span', { class: 'assento-nome' }, s.nome, s.tipo === 'robo' ? h('small', { class: 'tag-robo' }, 'robô') : s.tipo === 'voce' ? h('small', { class: 'tag-voce' }, 'você') : null),
      h('span', { class: 'assento-info' })));
    const el = h('ul', { class: 'assentos assentos-' + lista.length, 'aria-label': 'Jogadores da mesa' }, ...lis);
    return {
      el, li: i => lis[i],
      /* espaço de cada assento para o jogo pôr dados, cartas ou fichas */
      corpo(i) { const li = lis[i]; let c = li.querySelector('.assento-corpo'); if (!c) { c = h('div', { class: 'assento-corpo' }); li.append(c); } return c; },
      info(i, texto, cls) { const li = lis[i]; if (!li) return; li.querySelector('.assento-info').textContent = texto == null ? '' : texto; if (cls !== undefined) li.dataset.estado = cls || ''; },
      vence(idx) { lis.forEach((li, i) => li.classList.toggle('venceu', idx.indexOf(i) >= 0)); lis.forEach((li, i) => li.classList.toggle('perdeu', idx.indexOf(i) < 0)); },
      limpar() { lis.forEach(li => { li.classList.remove('venceu', 'perdeu'); li.dataset.estado = ''; li.querySelector('.assento-info').textContent = ''; }); }
    };
  },
  /* carta de baralho: r de 1 a 14 (14 e 1 são ás), n de 0 a 3 (♣ ♦ ♥ ♠). "virada" mostra o verso. */
  carta(r, n, virada) {
    const cor = n === 1 || n === 2 ? 'v' : 'p', nome = (ROTULO_CARTA[r] || r) + ' de ' + ['paus', 'ouros', 'copas', 'espadas'][n];
    const el = h('div', { class: 'bx-carta ' + cor + (virada ? ' virada' : ''), role: 'img', 'aria-label': virada ? 'Carta virada' : nome },
      h('div', { class: 'bx-in' }, h('div', { class: 'bx-frente' }, h('b', null, ROTULO_CARTA[r] || String(r)), h('i', null, NAIPES_ORD[n])), h('div', { class: 'bx-verso' })));
    el.mostrar = (r2, n2) => { el.className = 'bx-carta ' + (n2 === 1 || n2 === 2 ? 'v' : 'p'); el.querySelector('.bx-frente b').textContent = ROTULO_CARTA[r2] || String(r2); el.querySelector('.bx-frente i').textContent = NAIPES_ORD[n2]; el.setAttribute('aria-label', (ROTULO_CARTA[r2] || r2) + ' de ' + ['paus', 'ouros', 'copas', 'espadas'][n2]); };
    el.virar = v => el.classList.toggle('virada', !!v);
    return el;
  },
  /* dado de seis faces em 3D; dado.para(valor, giros) gira e para na face certa */
  dado(valor) {
    const faces = [1, 2, 3, 4, 5, 6].map(v => h('div', { class: 'dado-face f' + v }, ...PIPS[v].map(p => h('i', { style: { gridArea: `${Math.floor(p / 3) + 1} / ${(p % 3) + 1}` } }))));
    const cubo = h('div', { class: 'dado-cubo' }, ...faces), el = h('div', { class: 'dado3d', role: 'img', 'aria-label': 'Dado' }, cubo);
    el.para = (v, giros, ms) => {
      const [x, y] = DADO_GIRO[v], g = (giros || 0) * 360;
      cubo.style.transition = ms ? `transform ${ms}ms cubic-bezier(.15,.7,.2,1)` : 'none'; cubo.style.transform = `rotateX(-20deg) rotateY(-26deg) rotateX(${x - g}deg) rotateY(${y + g}deg)`; el.setAttribute('aria-label', 'Dado: ' + v); el.valor = v;
    };
    el.para(valor || 1, 0, 0);
    return el;
  },

  /* parte das regras igual em todas as mesas: categorias, pote, taxa, robôs e pessoas */
  regras(jogo) {
    const md = JOGOS[jogo].mesa, tx = MAT.mesaTaxa(rtpDe(jogo)), M = A.mesas, linhas = [];
    for (let n = md.min; n <= md.max; n++) linhas.push([n + ' jogadores', '1 em ' + n, multC(MAT.mesaMult(n, tx))]);
    return `<h3>Categorias</h3><p>Antes de jogar você escolhe a categoria e o valor exato dentro dela. As categorias mais altas só abrem em níveis maiores e sempre respeitam o seu saldo e o seu limite pessoal.</p>` +
      tabelaRegras(['Categoria', 'Valor da aposta', 'Abre no nível'], Mesa.cats().map(c => [c.emoji + ' ' + c.nome, fmt.num(c.min) + ' a ' + fmt.num(c.max), String(c.nivel)])) +
      `<h3>Pote e taxa</h3><p>Todos põem o mesmo valor no pote. Quem ganha leva o pote menos a taxa da mesa. Contra robôs a taxa é ${fmt.pctT(tx * 100)}, a mesma de todo o parque para este jogo. Nesta mesa todos os lugares têm exatamente a mesma chance, então a conta é igual para qualquer um:</p>` +
      tabelaRegras(['Mesa', 'Sua chance', 'Prêmio de quem ganha'], linhas) +
      `<p>Se houver empate, quem empatou divide o prêmio. Os robôs aparecem sempre com o aviso 🤖 e jogam pelas mesmas regras: não sabem o que vai sair e não mudam as suas chances.</p>` +
      (Mesa.pessoasOk() ? `<h3>Contra pessoas</h3><p>Você pode chamar quem estiver com o app aberto. A taxa é ${fmt.pctT(M.taxaPessoas)} para quem desafia e só ${fmt.pctT(M.taxaAceite)} para quem aceita, que ainda ganha ${M.xpAceite} de XP e um selo de duelista. A cada ${M.selosBilhete} selos você ganha 1 bilhete (até ${M.bilhetesDia} por dia). Quem recebe o convite pode aceitar, baixar o valor ou recusar. O sorteio sai de uma semente igual para toda a mesa, que os dois lados conferem.</p>` : `<p>Jogar contra pessoas aparece aqui quando você entra na sua conta online.</p>`);
  },
  /* página aberta por um convite (?desafio=) ou por uma proposta de valor menor (?baixar=): começa sozinha */
  aoAbrir(painel, bt, fn) {
    const q = new URLSearchParams(G.location.search), des = q.get('desafio'), bx = q.get('baixar');
    if ((!des && !bx) || !Mesa.pessoasOk()) return;
    setTimeout(async () => {
      if (des) {
        const d = await Nuvem.verDesafio(des);
        if (!d) { UI.toast('Esse desafio já fechou.', 'erro'); return; }
        if (!painel.fixar(d.cat, d.valor, d.n)) { UI.toast('Você não consegue cobrir este valor agora.', 'erro'); return; }
        Mesa.desafioId = des; fn('aceite');
      } else {
        const [cat, valor, alvo] = bx.split('~');
        if (!painel.fixar(cat, Number(valor), 2)) { UI.toast('Você não consegue cobrir este valor agora.', 'erro'); return; }
        Mesa.alvo = alvo; fn('pessoas');
      }
    }, 700);
  },
  /* rodadas que ficaram abertas sem sorteio (o aparelho fechou entre apostar e sortear): a aposta volta inteira */
  abandonadas(jogo) {
    retomar(jogo).forEach(p => { Eco.decidir(p.id, p.ap, { abandonada: true }); Eco.encerrar(p.id); });
  },
  /* duelos contra pessoas: selos de duelista (cada N viram 1 bilhete, com limite por dia) e XP extra para quem aceita */
  recompensa(ctx) {
    if (ctx.modo !== 'pessoas') return null;
    const st = S.stats, hoje = dia(), M = A.mesas;
    if (!st.duelosDia || st.duelosDia.d !== hoje) st.duelosDia = { d: hoje, n: 0, bil: 0, xp: 0 };
    const dd = st.duelosDia, o = { xp: 0, bilhete: false, selos: 0 };
    st.duelos = (st.duelos || 0) + 1; dd.n++;
    if (ctx.papel === 'aceite' && dd.xp < M.aceitesXpDia) { dd.xp++; o.xp = M.xpAceite; Prem.darXp(o.xp); }
    st.selosDuelo = (st.selosDuelo || 0) + 1;
    if (st.selosDuelo >= M.selosBilhete) {
      st.selosDuelo = 0;
      if (dd.bil < M.bilhetesDia) { dd.bil++; S.bilhetes += 1; o.bilhete = true; UI.toast(`${M.selosBilhete} selos de duelista: você ganhou 1 bilhete.`, 'bilhete'); }
    }
    o.selos = st.selosDuelo; salvar(); emit('saldo', 0); return o;
  },
  /* uma partida inteira: aposta, sorteio, gravação, animação e acerto.
     c = { jogo, painel, botoes, modo, palco, status, calcular(ctx) → { venc: [assentos], info }, animar(ctx, r) } */
  async rodar(c) {
    const { jogo, painel, botoes } = c, cat = painel.cat(), valor = painel.valor(), n = painel.n();
    let modo = c.modo, ex = {};
    const soltar = () => { painel.travar(false); botoes.travar(false); };
    painel.travar(true); botoes.travar(true);
    try {
      if (modo === 'aceite') {
        const r0 = await Nuvem.entrarDesafio(Mesa.desafioId); Mesa.desafioId = '';
        if (!r0) return null;
        modo = r0.modo; ex = r0;
      } else if (modo === 'pessoas') {
        const r0 = await Mesa.buscar(jogo, { cat: cat.id, valor, n });
        if (!r0) return null;
        modo = r0.modo; ex = r0;
      }
      const ctx = Mesa.contexto(jogo, { modo, n: ex.n || n, valor, cat, papel: ex.papel, seed: ex.seed, jogadores: ex.jogadores, vaga: ex.vaga });
      const id = Eco.apostar(jogo, ctx.ap, Mesa.infoRodada(ctx), ctx.opt);
      if (!id) return null;
      const r = c.calcular(ctx);   /* tudo sai do sorteio da mesa, antes de qualquer animação */
      Eco.decidir(id, Mesa.pagamento(ctx, r.venc), Object.assign(Mesa.infoRodada(ctx), r.info || {}, { venc: r.venc }));   /* gravado antes de mostrar */
      await c.animar(ctx, r);
      const res = Eco.encerrar(id); S.stats.mesasJogadas = (S.stats.mesasJogadas || 0) + 1;
      const rec = Mesa.recompensa(ctx); salvar();
      Mesa.fechar(ctx, r, res, rec, c);
      return { ctx, r, res };
    } finally { soltar(); }
  },
  /* o que aparece quando a mesa termina: celebração, partilha do pote ou carimbo de perda */
  fechar(ctx, r, res, rec, c) {
    const venc = r.venc, nomes = venc.map(i => ctx.assentos[i].nome).join(' e '), eu = venc.indexOf(0) >= 0;
    let txt;
    if (res.ganhou) { txt = venc.length > 1 ? `Você dividiu o pote com ${venc.length - 1} ${venc.length > 2 ? 'jogadores' : 'jogador'} e levou ${fmt.moedas(res.pg)} moedas.` : `Você venceu! +${fmt.moedas(res.lucro)} moedas.`; UI.celebrar(res, c.palco); }
    else if (eu && res.pg > 0) { txt = `Empate: o pote foi dividido e voltaram ${fmt.moedas(res.pg)} moedas.`; Som.tocar('volta'); }
    else { txt = `${nomes} ${venc.length > 1 ? 'levaram' : 'levou'} o pote.`; Som.tocar('perda'); UI.carimbo(c.palco, '−' + fmt.moedas(res.ap), 'perda', 'Não foi desta vez'); }
    if (rec && rec.xp) txt += ` +${rec.xp} XP por aceitar o desafio.`;
    if (rec && !rec.bilhete) txt += ` Selos de duelista: ${rec.selos}/${A.mesas.selosBilhete}.`;
    c.status.textContent = txt;
  }
};

/* ---------- Contas, placar e mesas com pessoas ----------
   Fala com o Firebase só pelo REST (sem biblioteca): Authentication guarda nome e senha, Realtime Database guarda perfil, placar,
   convites e desafios. Sem apiKey/databaseURL em ajustes.js o parque funciona como visitante, só neste aparelho.
   Importante: o jogo roda no aparelho de cada pessoa. A nuvem guarda uma cópia do progresso e junta as pessoas, mas NÃO impede
   quem mexe no próprio aparelho. Antes de vender moedas é preciso validar tudo num servidor (veja o LEIA-ME). */
const Nuvem = (() => {
  const CONTA = 'psc_conta', CFG = 'psc_cfg', AVISO = 'psc_aviso';
  const DRAND = { cadeia: '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971', periodo: 3, genesis: 1692803367, hosts: ['https://api.drand.sh', 'https://drand.cloudflare.com', 'https://api2.drand.sh', 'https://api3.drand.sh'] };
  const cf = () => A.nuvem || {};
  const configurada = () => !!(cf().apiKey && cf().databaseURL);
  const dorme = ms => new Promise(r => setTimeout(r, ms));
  const semConta = () => { const e = new Error('SEM_CONTA'); e.codigo = 'SEM_CONTA'; return e; };
  let conta = null, tokenId = '', expira = 0, offset = 0, sujo = false, ultPush = 0, outroAparelho = false, bloqueada = false, iniciada = false;
  let desafioAberto = null, pagina = '';
  const vistos = new Set();

  try { conta = JSON.parse(Arm.ler(CONTA) || 'null'); } catch (e) { conta = null; }
  if (conta && conta.uid && configurada()) usarConta(conta.uid); else conta = null;
  const salvarConta = () => Arm.gravar(CONTA, JSON.stringify(conta));

  /* configuração que o administrador muda sem subir arquivo (guardada da última vez, para valer já na abertura) */
  function aplicarCfg(c) {
    if (!c || typeof c !== 'object') return;
    if (c.rtp && typeof c.rtp === 'object') for (const k in c.rtp) { const v = Number(c.rtp[k]); if (A.rtp && k in A.rtp && v >= 50 && v <= 99.5) A.rtp[k] = v; }
    if (c.salas && typeof c.salas === 'object' && A.salas) for (const k in c.salas) if (k in A.salas) A.salas[k] = c.salas[k] !== false;
    if (typeof c.manutencao === 'boolean') A.manutencao = c.manutencao;
    if (typeof c.duelos === 'boolean') A.duelosPessoas = c.duelos;
  }
  try { aplicarCfg(JSON.parse(Arm.ler(CFG) || 'null')); } catch (e) { /* sem configuração guardada */ }

  /* ---------- rede ---------- */
  async function http(url, o) {
    o = o || {}; const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), o.ms || 12000);
    try {
      const r = await fetch(url, { method: o.m || 'GET', headers: o.form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : o.corpo !== undefined ? { 'Content-Type': 'application/json' } : undefined, body: o.form ? o.form : o.corpo !== undefined ? JSON.stringify(o.corpo) : undefined, signal: ctl.signal, keepalive: !!o.keep });
      let j = null; try { j = await r.json(); } catch (e) { j = null; }
      if (!r.ok) { const msg = j && j.error ? (j.error.message || j.error) : 'HTTP ' + r.status; const e = new Error(String(msg)); e.status = r.status; e.codigo = String(msg).split(/[ :]/)[0]; throw e; }
      return j;
    } catch (e) {
      if (e.name === 'AbortError') { const x = new Error('TIMEOUT'); x.codigo = 'TIMEOUT'; throw x; }
      if (!e.status) e.codigo = e.codigo || 'REDE';
      throw e;
    } finally { clearTimeout(t); }
  }
  const auth = (op, corpo) => http(`https://identitytoolkit.googleapis.com/v1/accounts:${op}?key=${encodeURIComponent(cf().apiKey)}`, { m: 'POST', corpo });
  async function token() {
    if (!conta) throw semConta();
    if (tokenId && Date.now() < expira - 60000) return tokenId;
    const j = await http(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(cf().apiKey)}`, { m: 'POST', form: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(conta.refresh) });
    tokenId = j.id_token || j.idToken; expira = Date.now() + (Number(j.expires_in) || 3600) * 1000;
    if (j.refresh_token && j.refresh_token !== conta.refresh) { conta.refresh = j.refresh_token; salvarConta(); }
    return tokenId;
  }
  /* caminho é relativo à raiz do banco; "" com PATCH faz várias gravações de uma vez (tudo ou nada) */
  async function db(caminho, o) {
    o = o || {}; const q = Object.assign({}, o.q || {});
    if (!o.anon) q.auth = await token();
    const qs = Object.keys(q).map(k => k + '=' + encodeURIComponent(q[k])).join('&');
    return http(`${cf().databaseURL.replace(/\/+$/, '')}/${caminho}.json${qs ? '?' + qs : ''}`, { m: o.m, corpo: o.corpo, keep: o.keep, ms: o.ms });
  }
  const sv = { '.sv': 'timestamp' };
  const agoraServidor = () => Date.now() + offset;
  const idCurto = () => Date.now().toString(36).slice(-5) + randInt(36 ** 4).toString(36).padStart(4, '0');

  /* ---------- nome e senha ---------- */
  const NOME_RE = /^[A-Za-z0-9_]{3,16}$/;
  const emailDe = nome => nome.toLowerCase() + '@jogador.invalid';
  function validar(nome, senha) {
    if (!NOME_RE.test(nome || '')) return 'O nome precisa ter de 3 a 16 letras, números ou _ (sem espaço nem acento).';
    if (!senha || senha.length < 6) return 'A senha precisa ter pelo menos 6 caracteres.';
    return '';
  }
  const erroAmigavel = e => {
    const c = e && e.codigo;
    if (c === 'EMAIL_EXISTS') return 'Esse nome já está em uso. Escolha outro.';
    if (c === 'INVALID_LOGIN_CREDENTIALS' || c === 'INVALID_PASSWORD' || c === 'EMAIL_NOT_FOUND') return 'Nome ou senha incorretos.';
    if (c === 'USER_DISABLED') return 'Esta conta está desativada. Fale com o suporte e informe o seu ID.';
    if (c === 'TOO_MANY_ATTEMPTS_TRY_LATER') return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
    if (c === 'WEAK_PASSWORD') return 'A senha é fraca demais. Use pelo menos 6 caracteres.';
    if (c === 'REDE' || c === 'TIMEOUT') return 'Sem conexão com o servidor. Confira a internet e tente de novo.';
    if (c === 'OPERATION_NOT_ALLOWED' || c === 'CONFIGURATION_NOT_FOUND') return 'O login por nome e senha ainda não foi ligado no Firebase do parque. O dono do site precisa seguir o passo 2 do LEIA-ME.';
    if (c === 'API' || c === 'API_KEY_INVALID') return 'A chave (apiKey) do ajustes.js não foi aceita. O dono do site precisa conferir se copiou inteira.';
    if (e && e.status === 404) return 'O endereço do banco (databaseURL) do ajustes.js parece errado. O dono do site precisa conferir.';
    if (e && e.status === 401 || e && e.status === 403) return 'O servidor recusou. O dono do site precisa conferir as regras do banco (veja o LEIA-ME).';
    return 'Não deu certo agora. Tente de novo em instantes.';
  };
  const resumo = () => {
    const ni = nivelInfo(), st = S.stats, pj = {};
    for (const k in st.porJogo) { const j = st.porJogo[k]; pj[k] = [j.r | 0, j.ap | 0, j.pg | 0]; }
    return { nivel: ni.n, xp: Math.round(S.xp || 0), saldo: S.saldo, avatar: S.perfil.avatar, rod: st.rodadas || 0, ap: st.apostado || 0, pg: st.pago || 0, pj };
  };
  const dadosPerfil = nome => Object.assign(resumo(), { nome, nomeMin: nome.toLowerCase(), ult: sv });
  function ligar(j, nome, id) {
    conta = { uid: j.localId, nome, id, refresh: j.refreshToken, tok: idCurto() + idCurto() };
    tokenId = j.idToken; expira = Date.now() + (Number(j.expiresIn) || 3600) * 1000; salvarConta(); usarConta(conta.uid);
  }

  async function criar(nome, senha, o) {
    o = o || {}; const v = validar(nome, senha); if (v) throw Object.assign(new Error(v), { amigavel: v });
    if (!configurada()) throw Object.assign(new Error('NAO_CONFIGURADA'), { amigavel: 'As contas ainda não foram ligadas neste parque.' });
    let j;
    try { j = await auth('signUp', { email: emailDe(nome), password: senha, returnSecureToken: true }); } catch (e) { e.amigavel = erroAmigavel(e); throw e; }
    let id = '';
    for (let i = 0; i < 6 && !id; i++) {
      const cand = String(1000000 + randInt(9000000));
      ligar(j, nome, cand);
      try {
        await db('', { m: 'PATCH', corpo: { ['jogadores/' + j.localId]: Object.assign(o.levar ? dadosPerfil(nome) : { nome, nomeMin: nome.toLowerCase(), nivel: 1, xp: 0, saldo: Math.round(A.moedasIniciais * 100), avatar: '🎠', rod: 0, ap: 0, pg: 0, pj: {}, ult: sv }, { id: cand, criado: sv }), ['ids/' + cand]: j.localId, ['placar/' + j.localId]: { n: nome, a: S.perfil.avatar, l: 1, xp: 0, t: sv } } });
        id = cand;
      } catch (e) { if (i === 5) { conta = null; Arm.apagar(CONTA); usarConta(null); e.amigavel = erroAmigavel(e); throw e; } }
    }
    conta.id = id; salvarConta();
    /* leva o progresso de visitante para a conta, se a pessoa quiser */
    const visitante = Arm.ler('psc_v1');
    if (o.levar && visitante) Arm.gravar('psc_v2_' + conta.uid, visitante);
    /* a pessoa confirmou os 18 anos ao criar a conta: não pergunta de novo na primeira página */
    try { const k = 'psc_v2_' + conta.uid, bruto = Arm.ler(k), e = bruto ? JSON.parse(bruto) : estadoNovo(); e.perfil = e.perfil || {}; e.perfil.idadeOk = true; Arm.gravar(k, JSON.stringify(e)); } catch (e) { /* o portão pergunta */ }
    await reivindicar();
    return conta;
  }
  async function entrar(nome, senha) {
    if (!configurada()) throw Object.assign(new Error('NAO_CONFIGURADA'), { amigavel: 'As contas ainda não foram ligadas neste parque.' });
    const v = validar(nome, senha); if (v) throw Object.assign(new Error(v), { amigavel: 'Nome ou senha incorretos.' });
    let j; try { j = await auth('signInWithPassword', { email: emailDe(nome), password: senha, returnSecureToken: true }); } catch (e) { e.amigavel = erroAmigavel(e); throw e; }
    ligar(j, nome, '');
    try {
      let p = await db('jogadores/' + conta.uid);
      if (!p || !p.id) {   /* a conta foi criada mas o perfil não chegou a gravar: refaz agora */
        const id = String(1000000 + randInt(9000000));
        await db('', { m: 'PATCH', corpo: { ['jogadores/' + conta.uid]: Object.assign(dadosPerfil(nome), { id, criado: sv }), ['ids/' + id]: conta.uid } }); p = { id, nome };
      }
      conta.id = p.id; conta.nome = p.nome || nome; salvarConta();
    } catch (e) { e.amigavel = erroAmigavel(e); throw e; }
    await reivindicar();
    return conta;
  }
  /* pega esta conta para este aparelho: usa o progresso mais novo (nuvem ou aparelho) e derruba o outro aparelho */
  async function reivindicar() {
    let nuvem = null;
    try { nuvem = await db('estado/' + conta.uid); } catch (e) { nuvem = null; }
    const local = Arm.ler('psc_v2_' + conta.uid); let tl = 0;
    if (local) { try { tl = Number(JSON.parse(local).ultimo) || 0; } catch (e) { tl = 0; } }
    if (nuvem && nuvem.d && (!local || (Number(nuvem.t) || 0) > tl)) Arm.gravar('psc_v2_' + conta.uid, nuvem.d);
    conta.tok = idCurto() + idCurto(); salvarConta();
    try { await db('sessao/' + conta.uid, { m: 'PUT', corpo: { tok: conta.tok, t: sv } }); } catch (e) { /* sem lock: segue */ }
    outroAparelho = false;
  }
  async function sair(o) {
    try { await empurrar(true); } catch (e) { /* sai mesmo assim */ }
    conta = null; tokenId = ''; Arm.apagar(CONTA); usarConta(null);
    if (!(o && o.semRecarregar)) G.location.href = 'index.html';
  }
  async function excluir(senha) {
    if (!conta) throw semConta();
    if (!senha) throw Object.assign(new Error('SENHA'), { amigavel: 'Digite a sua senha para confirmar.' });
    /* o Firebase só apaga conta com login recente: entra de novo com a senha antes */
    try { const j = await auth('signInWithPassword', { email: emailDe(conta.nome), password: senha, returnSecureToken: true }); tokenId = j.idToken; expira = Date.now() + (Number(j.expiresIn) || 3600) * 1000; }
    catch (e) { e.amigavel = erroAmigavel(e); throw e; }
    const u = conta.uid, id = conta.id;
    const apagar = { ['jogadores/' + u]: null, ['estado/' + u]: null, ['placar/' + u]: null, ['sessao/' + u]: null, ['presenca/' + u]: null, ['convites/' + u]: null };
    if (id) apagar['ids/' + id] = null;
    await db('', { m: 'PATCH', corpo: apagar });
    await auth('delete', { idToken: await token() });
    Arm.apagar('psc_v2_' + u); conta = null; tokenId = ''; Arm.apagar(CONTA); usarConta(null);
  }

  /* ---------- cópia do progresso ---------- */
  function marcar() { sujo = true; }
  async function empurrar(forca) {
    if (!conta || bloqueada || outroAparelho) return false;
    const t = Date.now(); if (!forca && (!sujo || t - ultPush < 15000)) return false;
    sujo = false; ultPush = t;
    try {
      const r = resumo(), d = JSON.stringify(S);
      await db('', { m: 'PATCH', keep: forca && d.length < 55000, corpo: { ['estado/' + conta.uid]: { d, t: sv, v: 2 }, ['placar/' + conta.uid]: { n: conta.nome, a: r.avatar, l: r.nivel, xp: r.xp, t: sv }, ['jogadores/' + conta.uid + '/resumo']: Object.assign(r, { ult: sv }) } });
      return true;
    } catch (e) { sujo = true; return false; }
  }

  /* ---------- verificações periódicas ---------- */
  async function presenca() {
    if (!conta || bloqueada || outroAparelho || DOC.hidden) return;
    try {
      const ni = nivelInfo(), r = await db('presenca/' + conta.uid, { m: 'PUT', corpo: { t: sv, n: conta.nome, l: ni.n, e: S.perfil.avatar, p: pagina } });
      if (r && typeof r.t === 'number') offset = r.t - Date.now();
    } catch (e) { /* fica sem presença: ninguém convida */ }
  }
  async function conferirConta() {
    if (!conta) return;
    try {
      const [mod, ses] = await Promise.all([db('moderacao/' + conta.uid), db('sessao/' + conta.uid)]);
      if (mod && mod.banido) { bloqueada = true; telaFechada('Conta suspensa', 'Esta conta foi suspensa.' + (mod.motivo ? ' Motivo: ' + mod.motivo + '.' : '') + ' Se achar que é engano, fale com o suporte e informe o seu ID: ' + conta.id + '.', '⛔'); return; }
      if (ses && ses.tok && ses.tok !== conta.tok && !outroAparelho) { outroAparelho = true; avisoOutroAparelho(); }
    } catch (e) { /* sem conexão: tenta de novo depois */ }
  }
  function avisoOutroAparelho() {
    UI.janela({ titulo: 'Conta aberta em outro aparelho', fechavel: false, corpo: h('p', null, 'Sua conta foi aberta em outro aparelho. Para não misturar o progresso, só um aparelho joga por vez. Quer continuar por aqui? O outro aparelho vai parar.'),
      botoes: [{ rotulo: 'Sair desta conta', tipo: 'papel', fn: () => sair() }, { rotulo: 'Continuar aqui', tipo: 'verde', fechar: false, fn: async api => { api.corpo.textContent = 'Buscando o seu progresso mais novo…'; try { await reivindicar(); G.location.reload(); } catch (e) { api.corpo.textContent = 'Sem conexão. Tente de novo.'; } } }] });
  }
  async function buscarCfg() {
    if (!configurada()) return;
    try {
      const c = await db('config', { anon: true });
      if (c && typeof c === 'object') {
        const estavaFechado = A.manutencao; Arm.gravar(CFG, JSON.stringify(c)); aplicarCfg(c);
        /* o aviso de manutenção veio do que ficou guardado, mas o administrador já reabriu o parque: recarrega uma vez */
        if (estavaFechado && !A.manutencao) { try { const t = Number(G.sessionStorage.getItem('psc_rec') || 0); if (Date.now() - t > 60000) { G.sessionStorage.setItem('psc_rec', String(Date.now())); G.location.reload(); return; } } catch (e) { /* segue */ } }
        if (c.aviso && c.aviso.texto && String(c.aviso.id || c.aviso.texto) !== Arm.ler(AVISO)) { Arm.gravar(AVISO, String(c.aviso.id || c.aviso.texto)); UI.toast(c.aviso.texto, 'ok'); }
        if (c.manutencao === true && ['painel', 'entrar'].indexOf(pagina) < 0) telaFechada('Parque fechado para manutenção', (c.aviso && c.aviso.texto) || 'Estamos arrumando as barracas. Volte daqui a pouco!', '🛠️');
      }
    } catch (e) { /* sem configuração nova */ }
  }
  /* os 18 anos valem para a conta: o cadastro exige marcar a caixa */

  /* ---------- placar ---------- */
  async function placar(n) {
    const j = await db('placar', { anon: !conta, q: { orderBy: '"xp"', limitToLast: n || 50 } });
    return Object.keys(j || {}).map(u => Object.assign({ uid: u }, j[u])).sort((a, b) => (b.xp || 0) - (a.xp || 0));
  }

  /* ---------- sorteio público (drand) ---------- */
  const rodadaEm = ms => Math.floor((ms / 1000 - DRAND.genesis) / DRAND.periodo) + 1;
  const horaDa = r => (DRAND.genesis + (r - 1) * DRAND.periodo) * 1000;
  async function beacon(r, ms) {
    const fim = Date.now() + (ms || 25000);
    while (Date.now() < fim) {
      for (const hst of DRAND.hosts) { try { const j = await http(`${hst}/${DRAND.cadeia}/public/${r}`, { ms: 6000 }); if (j && j.randomness) return String(j.randomness); } catch (e) { /* tenta o próximo */ } }
      await dorme(700);
    }
    const e = new Error('BEACON'); e.codigo = 'BEACON'; throw e;
  }

  /* relógio de referência: a rodada mais recente do drand diz que horas são (erro de até 1,5 s). Só corrige se o relógio do aparelho estiver claramente errado. */
  let desvioRel = null;
  async function relogio() {
    if (desvioRel !== null) return desvioRel;
    for (const hst of DRAND.hosts) {
      try { const a = Date.now(), j = await http(`${hst}/${DRAND.cadeia}/public/latest`, { ms: 5000 }), b = Date.now(); if (j && j.round > 0) { const d = horaDa(j.round) + 1500 - (a + b) / 2; return (desvioRel = Math.abs(d) > 4000 ? Math.round(d) : 0); } } catch (e) { /* próximo */ }
    }
    return 0;
  }
  async function contarOnline(pg) {
    if (!conta) return null;
    try { const j = await db('presenca', { q: { orderBy: '"t"', startAt: Math.floor(agoraServidor() - 60000) } }); return Object.keys(j || {}).filter(u => (j[u] || {}).p === pg).length; } catch (e) { return null; }
  }

  /* ---------- convites e desafios ---------- */
  const infoJog = (d, uid, i) => { const x = uid === d.de ? d : (d.aceites && d.aceites[uid]) || {}; return { id: 'p' + i, nome: x.nome || 'Jogador', tipo: 'pessoa', emoji: x.emoji || '🙂', cor: ['#F0432F', '#2E86F0', '#12B886', '#FFB81F'][i % 4] }; };
  function montar(d, id, rand, papel) {
    const mesa = d.mesa, n = mesa.length, vaga = mesa.indexOf(conta.uid), jogadores = [];
    for (let i = 1; i < n; i++) jogadores.push(infoJog(d, mesa[(vaga + i) % n], i));
    return { modo: 'pessoas', papel, seed: [d.jogo, id, d.R, rand].join(':'), vaga, n, jogadores };
  }
  async function online(nivelMin) {
    const j = await db('presenca', { q: { orderBy: '"t"', startAt: Math.floor(agoraServidor() - 45000) } });
    return Object.keys(j || {}).filter(u => u !== conta.uid && (j[u].l || 1) >= nivelMin).map(u => Object.assign({ uid: u }, j[u]));
  }
  const espera = (titulo, corpo, botoes) => UI.janela({ titulo, corpo, fechavel: false, botoes });
  function cancelarMeu(keep) {
    const d = desafioAberto; if (!d) return; desafioAberto = null;
    const up = { ['desafios/' + d.id + '/estado']: 'cancelado' }; (d.convidados || []).forEach(u => { up['convites/' + u + '/' + d.id] = null; });
    db('', { m: 'PATCH', corpo: up, keep: !!keep }).catch(() => 0);
  }
  /* chama jogadores online e espera aceitarem. cfg = { cat, valor, n, alvo? }.
     Devolve { modo: 'pessoas', ... }, { modo: 'cancelado' } ou null (ninguém aceitou: o jogo oferece os robôs). */
  async function procurarMesa(jogo, cfg) {
    if (!conta || outroAparelho) return null;
    const M = A.mesas, cat = Mesa.catPorId(cfg.cat), n = cfg.n, id = idCurto();
    let lista;
    try { lista = await online(cat.nivel); } catch (e) { UI.toast('Não consegui ver quem está online agora.', 'erro'); return null; }
    if (cfg.alvo) lista = lista.filter(u => u.uid === cfg.alvo);
    lista = embaralha(lista).slice(0, Math.min(8, (n - 1) * 3));
    if (!lista.length) return null;
    const meu = { de: conta.uid, nome: conta.nome, emoji: S.perfil.avatar, jogo, cat: cat.id, valor: cfg.valor, n };
    const up = { ['desafios/' + id]: Object.assign({ estado: 'aberto', t: sv }, meu) };
    lista.forEach(u => { up['convites/' + u.uid + '/' + id] = Object.assign({ t: sv }, meu); });
    try { await db('', { m: 'PATCH', corpo: up }); } catch (e) { UI.toast('Não consegui chamar ninguém agora. Confira a internet.', 'erro'); return null; }
    desafioAberto = { id, convidados: lista.map(u => u.uid) };
    const corpo = h('div', { class: 'espera-mesa' }), t0 = Date.now(), limite = (M.conviteSeg || 45) * 1000; let parar = '';
    const dlg = espera('Chamando jogadores…', corpo, [{ rotulo: 'Cancelar', tipo: 'papel', valor: 'cancelar' }, { rotulo: 'Jogar com robôs', tipo: 'verde', valor: 'robos' }]);
    dlg.aoFechar = null; const fecharOrig = dlg.fechar; dlg.fechar = v => { parar = parar || String(v || 'cancelar'); fecharOrig(v); };
    const cochilo = async ms => { const t1 = Date.now(); while (!parar && Date.now() - t1 < ms) await dorme(150); };
    const desenhar = (aceitaram, preciso) => corpo.replaceChildren(h('p', null, `Convite enviado para ${lista.length} ${lista.length === 1 ? 'jogador' : 'jogadores'}. ${aceitaram} de ${preciso} já aceitaram.`), h('p', { class: 'espera-seg' }, `Esperando mais ${Math.max(0, Math.ceil((limite - (Date.now() - t0)) / 1000))} s`), h('p', { class: 'dica' }, `${cat.emoji} ${cat.nome} · ${fmt.num(cfg.valor)} moedas · mesa de ${n}`));
    let resultado = null;
    try {
      while (!parar && Date.now() - t0 < limite) {
        const d = await db('desafios/' + id).catch(() => null), ac = d && d.aceites ? Object.entries(d.aceites).sort((a, b) => (a[1].t || 0) - (b[1].t || 0)) : [];
        desenhar(ac.length, n - 1);
        if (ac.length >= n - 1) {
          const mesa = [conta.uid].concat(ac.slice(0, n - 1).map(x => x[0])), R = rodadaEm(agoraServidor() + 8000);
          await db('', { m: 'PATCH', corpo: { ['desafios/' + id + '/mesa']: mesa, ['desafios/' + id + '/R']: R, ['desafios/' + id + '/pronto']: sv, ['desafios/' + id + '/estado']: 'pronto' } });
          lista.filter(u => mesa.indexOf(u.uid) < 0).forEach(u => db('convites/' + u.uid + '/' + id, { m: 'DELETE' }).catch(() => 0));
          corpo.replaceChildren(h('p', null, 'Mesa completa! Sorteando com o sorteio público…'), h('p', { class: 'dica' }, 'O resultado sai de um número que ninguém conhecia antes de vocês aceitarem.'));
          const d2 = await db('desafios/' + id), rand = await beacon(R);
          resultado = montar(Object.assign({}, d2, { de: conta.uid, nome: conta.nome, emoji: S.perfil.avatar }), id, rand, 'desafiante');
          desafioAberto = null; setTimeout(() => db('desafios/' + id, { m: 'DELETE' }).catch(() => 0), 180000);
          break;
        }
        await cochilo(1800);
      }
    } catch (e) { resultado = null; if (e && e.codigo === 'BEACON') UI.toast('O sorteio público não respondeu. Tente de novo.', 'erro'); }
    fecharOrig(resultado ? 'ok' : parar || 'tempo');   /* tempo esgotado: parar continua vazio e o jogo oferece os robôs */
    if (!resultado) { cancelarMeu(); return parar === 'cancelar' ? { modo: 'cancelado' } : parar === 'robos' ? { modo: 'robo' } : null; }
    return resultado;
  }
  /* quem aceitou o convite: espera a mesa ficar pronta e pega o mesmo sorteio */
  async function entrarDesafio(id) {
    if (!conta) return null;
    const corpo = h('p', null, 'Esperando quem chamou começar a rodada…'); let parar = false;
    const dlg = espera('Entrando na mesa…', corpo, [{ rotulo: 'Sair', tipo: 'papel', valor: 'sair' }]); const fo = dlg.fechar; dlg.fechar = v => { parar = true; fo(v); };
    let d = null; const fim = Date.now() + 75000;
    try {
      while (!parar && Date.now() < fim) { d = await db('desafios/' + id).catch(() => null); if (!d || d.estado === 'cancelado' || d.estado === 'pronto') break; for (let k = 0; k < 10 && !parar; k++) await dorme(150); }
      if (parar) return null;
      if (!d || d.estado !== 'pronto' || !Array.isArray(d.mesa)) { dlg.fechar('x'); UI.toast(d && d.estado === 'cancelado' ? 'Quem chamou cancelou o desafio.' : 'O desafio não começou a tempo.', 'erro'); return null; }
      if (d.mesa.indexOf(conta.uid) < 0) { dlg.fechar('x'); UI.toast('A mesa já fechou com outros jogadores.', 'erro'); return null; }
      /* o sorteio precisa ser de uma rodada futura em relação ao "pronto": senão quem chamou poderia escolher um resultado já conhecido */
      if (!(d.R > 0) || horaDa(d.R) < (Number(d.pronto) || 0) + 1000) { dlg.fechar('x'); UI.toast('Desafio recusado: o sorteio não era confiável.', 'erro'); return null; }
      corpo.textContent = 'Sorteando com o sorteio público…';
      const rand = await beacon(d.R); dlg.fechar('ok');
      return montar(d, id, rand, 'aceite');
    } catch (e) { dlg.fechar('x'); UI.toast(e && e.codigo === 'BEACON' ? 'O sorteio público não respondeu. Tente de novo.' : 'Não consegui entrar na mesa.', 'erro'); return null; }
  }
  /* quem aceitou chega aqui depois de a mesa já ter fechado ("pronto"): vale se o meu nome está nela */
  async function verDesafio(id) {
    try {
      const d = await db('desafios/' + id); if (!d) return null;
      if (d.estado === 'aberto') return d;
      return d.estado === 'pronto' && conta && Array.isArray(d.mesa) && d.mesa.indexOf(conta.uid) >= 0 ? d : null;
    } catch (e) { return null; }
  }

  /* o convite aparece em qualquer página, enquanto o app estiver aberto */
  async function lerConvites() {
    if (!conta || bloqueada || outroAparelho || DOC.hidden || A.duelosPessoas === false) return;
    let j; try { j = await db('convites/' + conta.uid); } catch (e) { return; }
    const lim = ((A.mesas && A.mesas.conviteSeg) || 45) * 1000;
    for (const id of Object.keys(j || {})) {
      const c = j[id]; if (vistos.has(id)) continue; vistos.add(id);
      const idade = agoraServidor() - (Number(c && c.t) || 0);
      const cat = c && Mesa.catPorId(c.cat), ok = c && JOGOS[c.jogo] && Mesa.situacao(cat).ok && Eco.saldo >= c.valor * 100;
      if (!c || idade > lim + 10000 || !ok) { db('convites/' + conta.uid + '/' + id, { m: 'DELETE' }).catch(() => 0); continue; }
      mostrarConvite(id, c, Math.max(5000, lim - idade));
    }
  }
  function mostrarConvite(id, c, ms) {
    const cat = Mesa.catPorId(c.cat), jg = JOGOS[c.jogo], fim = Date.now() + ms; let tm = 0;
    const relogio = h('b', { class: 'convite-seg' }), vago = c.n > 2 ? ` · mesa de ${c.n}` : '';
    const remover = () => { clearInterval(tm); box.classList.add('sai'); setTimeout(() => box.remove(), 220); db('convites/' + conta.uid + '/' + id, { m: 'DELETE' }).catch(() => 0); };
    const aceitar = async () => {
      if (Eco.emCurso()) { UI.toast('Espere esta rodada terminar para aceitar.', 'erro'); return; }
      clearInterval(tm); const s = Mesa.situacao(cat);
      if (!s.ok || Eco.saldo < c.valor * 100) { UI.toast('Você não pode aceitar agora: ' + (s.motivo || 'saldo curto') + '.', 'erro'); remover(); return; }
      try { await db(`desafios/${id}/aceites/${conta.uid}`, { m: 'PUT', corpo: { nome: conta.nome, emoji: S.perfil.avatar, t: sv } }); } catch (e) { UI.toast('Esse desafio já fechou.', 'erro'); remover(); return; }
      db('convites/' + conta.uid + '/' + id, { m: 'DELETE' }).catch(() => 0);
      cancelarMeu(true); G.location.href = c.jogo + '.html?desafio=' + encodeURIComponent(id);
    };
    const baixar = () => {
      const alvoMax = Math.max(cat.min, c.valor - cat.passo), pode = Math.min(alvoMax, Math.floor(Eco.saldo / 100));
      if (c.n > 2 || pode < cat.min) { UI.toast(c.n > 2 ? 'Em mesas de 3 ou 4, só dá para aceitar ou recusar.' : 'Você não tem moedas para um valor menor.', 'erro'); return; }
      const sug = Math.max(cat.min, Math.round(c.valor / 2 / cat.passo) * cat.passo), val = h('input', { type: 'number', min: cat.min, max: pode, step: cat.passo, value: Math.min(sug, pode), class: 'campo', inputmode: 'numeric' });
      UI.janela({ titulo: 'Propor outro valor', corpo: h('div', null, h('p', null, `${c.nome} chamou por ${fmt.num(c.valor)} moedas. Escolha um valor menor (de ${fmt.num(cat.min)} a ${fmt.num(pode)}) e eu mando um desafio novo para ele ou ela.`), val),
        botoes: [{ rotulo: 'Voltar', tipo: 'papel' }, { rotulo: 'Propor', tipo: 'verde', fn: () => { const v = clamp(Math.round(Number(val.value) / cat.passo) * cat.passo, cat.min, pode); remover(); G.location.href = c.jogo + '.html?baixar=' + encodeURIComponent([cat.id, v, c.de].join('~')); } }] });
    };
    const box = h('div', { class: 'convite', role: 'alertdialog', 'aria-label': 'Convite de desafio' },
      h('div', { class: 'convite-topo' }, h('span', { class: 'convite-av', 'aria-hidden': 'true' }, c.emoji || '🙂'), h('div', null, h('b', null, `${c.nome} está chamando para um desafio`), h('small', null, `${jg.emoji} ${jg.nome} · ${cat.nome}${vago}`))),
      h('p', { class: 'convite-valor' }, h('b', { class: 'num' }, fmt.num(c.valor)), ' moedas cada. Quem aceita paga taxa menor (', fmt.pctT(A.mesas.taxaAceite), ') e ganha XP.'),
      h('div', { class: 'convite-acoes' }, h('button', { class: 'btn btn--verde', type: 'button', onclick: aceitar }, 'Aceitar'), c.n === 2 ? h('button', { class: 'btn btn--mostarda', type: 'button', onclick: baixar }, 'Baixar valor') : null, h('button', { class: 'btn btn--papel', type: 'button', onclick: remover }, 'Recusar')), relogio);
    const tic = () => { const s = Math.ceil((fim - Date.now()) / 1000); if (s <= 0) { remover(); return; } relogio.textContent = `Expira em ${s} s`; };
    tic(); tm = setInterval(tic, 500); DOC.body.append(box); Som.tocar('moeda'); Som.vibrar([40, 40, 40]);
  }

  /* ---------- administrador ---------- */
  const adm = {
    async souAdmin() { if (!conta) return false; try { return (await db('admins/' + conta.uid)) === true; } catch (e) { return false; } },
    async jogadores() { const j = await db('jogadores'); return Object.keys(j || {}).map(u => Object.assign({ uid: u }, j[u])); },
    async moderacao() { return (await db('moderacao')) || {}; },
    async online() { const j = await db('presenca', { q: { orderBy: '"t"', startAt: Math.floor(agoraServidor() - 60000) } }); return Object.keys(j || {}).map(u => Object.assign({ uid: u }, j[u])); },
    async banir(uid, banido, motivo) { await db('moderacao/' + uid, { m: 'PUT', corpo: { banido: !!banido, motivo: String(motivo || '').slice(0, 120), t: sv, por: conta.uid } }); },
    async config() { return (await db('config', { anon: true })) || {}; },
    async gravarConfig(parte, nota) {
      const up = {}; for (const k in parte) up['config/' + k] = parte[k];
      up['configHist/' + Date.now()] = { por: conta.nome, nota: String(nota || '').slice(0, 200), t: sv };
      await db('', { m: 'PATCH', corpo: up });
    },
    async historico() { const j = await db('configHist', { q: { orderBy: '"$key"', limitToLast: 30 } }); return Object.keys(j || {}).sort().reverse().map(k => Object.assign({ k }, j[k])); }
  };

  /* ---------- partida ---------- */
  function iniciar(pg) {
    if (iniciada) return; iniciada = true; pagina = pg || '';
    if (!configurada()) return;
    aoSalvar = marcar;
    buscarCfg();
    if (A.conta === 'obrigatoria' && !conta && ['entrar', 'regras', 'painel'].indexOf(pagina) < 0) { G.location.replace('entrar.html'); return; }
    if (!conta) return;
    conferirConta(); presenca();
    setInterval(() => { if (!DOC.hidden) { empurrar(false); } }, 5000);
    setInterval(presenca, 30000); setInterval(lerConvites, 5000); setInterval(conferirConta, 60000);
    setTimeout(lerConvites, 1500);
    DOC.addEventListener('visibilitychange', () => { if (DOC.hidden) empurrar(true); else { presenca(); lerConvites(); } });
    G.addEventListener('pagehide', () => { empurrar(true); cancelarMeu(true); });
  }

  return {
    configurada, logado: () => !!conta, conta: () => conta, ativa: () => !!conta && !bloqueada, iniciar, criar, entrar, sair, excluir, empurrar, marcar, placar, validar,
    procurarMesa, entrarDesafio, verDesafio, adm, beacon, rodadaEm, horaDa, relogio, contarOnline, DRAND, db, token, agoraServidor, erroAmigavel,
    /* ganchos para os testes */
    _t: { lerConvites, conferir: conferirConta, presenca, buscarCfg }
  };
})();

/* ---------- Salas ao vivo ----------
   Todo mundo na mesma rodada, ao mesmo tempo. A cada 30 segundos começa uma rodada nova, no mesmo relógio para todos.
   O resultado sai de uma rodada FUTURA do drand (sorteio público que ninguém controla): as apostas fecham antes de ela ser publicada,
   então nem o parque nem os outros jogadores sabem o resultado quando você aposta. Qualquer pessoa pode conferir o cálculo.
   Os "robôs" da sala são só enfeite, aparecem sempre marcados com 🤖 e nunca mudam o resultado nem as suas chances. */
const Sala = (() => {
  const EPOCA = Date.UTC(2026, 0, 1), CICLO = 30000, FECHA = 11000, SORTEIO = 12000, INICIO = 13500;
  const K = 0.3;   /* foguete: o multiplicador é e^(K × segundos) */
  const multEm = s => Math.exp(K * Math.max(0, s)), tempoDe = m => Math.log(Math.max(1, m)) / K;
  let desvio = 0;
  const agora = () => Date.now() + desvio;
  const calibrar = () => Nuvem.relogio().then(d => { desvio = d || 0; return desvio; }).catch(() => 0);
  const slotDe = t => Math.floor((t - EPOCA) / CICLO), ini = n => EPOCA + n * CICLO;
  const rodadaDe = n => Nuvem.rodadaEm(ini(n) + SORTEIO);   /* sai exatamente no segundo 12 da rodada */
  /* em que ponto da rodada n estamos: apostas → sorteio → jogo → fim */
  function fase(n, t) {
    const e = (t == null ? agora() : t) - ini(n);
    return { e, nome: e < 0 ? 'antes' : e < FECHA ? 'apostas' : e < INICIO ? 'sorteio' : e < CICLO ? 'jogo' : 'depois', faltaFecha: Math.max(0, FECHA - e), faltaFim: Math.max(0, CICLO - e) };
  }
  const aberta = jogo => !!(A.salas && A.salas[jogo] !== false) && !A.manutencao;

  const cache = {};
  const PONTOS = 15;
  /* resultado da rodada n: igual para todo mundo. Lança erro se o sorteio público não responder. */
  function resultado(jogo, n, espera) {
    const k = jogo + ':' + n; if (cache[k]) return cache[k];
    const R = rodadaDe(n);
    return (cache[k] = Nuvem.beacon(R, espera || 30000).then(rand => {
      const seed = [jogo, n, R, rand].join(':'), u = uDe(seed);
      if (jogo === 'vfoguete') { const bruto = MAT.fogueteExplosao(u, rtpDe('vfoguete')); return { n, R, rand, crash: Math.min(bruto, 100), teto: bruto >= 100 }; }
      return { n, R, rand, i: Math.min(PONTOS - 1, Math.floor(uDe(seed + ':casa') * PONTOS)) };
    }).catch(e => { delete cache[k]; throw e; }));
  }
  /* enfeite: quem "joga" ao lado, sorteado do mesmo número público. Não faz parte do jogo e vem sempre com o selo 🤖. */
  const NOMES = ['Zeca', 'Dona Nina', 'Tião', 'Lia', 'Biju', 'Mara', 'Nando', 'Cleo', 'Juca', 'Rita', 'Mingau', 'Vovô Dito'];
  function robos(jogo, res, qtd) {
    return Array.from({ length: qtd }, (_, i) => {
      const u = k => uDe(`robo:${jogo}:${res.n}:${res.rand}:${i}:${k}`);
      const nome = NOMES[Math.floor(u('n') * NOMES.length)], ap = [10, 20, 50, 100, 200, 500][Math.floor(u('a') * 6)];
      if (jogo === 'vfoguete') { const alvo = Math.min(30, Math.floor(100 * Math.max(1.1, 1 / Math.pow(1 - u('m'), 0.7))) / 100); return { nome, ap, alvo, saiu: alvo < res.crash }; }
      const cor = ['vermelho', 'preto', 'verde'][u('c') < 0.45 ? 0 : u('c') < 0.9 ? 1 : 2]; return { nome, ap, cor };
    });
  }
  /* rodadas que ficaram abertas porque a pessoa saiu da sala antes do fim: o resultado é público, então dá para acertar agora.
     Na Roleta vale a cor escolhida; no Foguete vale a retirada automática escolhida antes do sorteio. */
  const NOME_SALA = { vroleta: 'Roleta ao Vivo', vfoguete: 'Foguete ao Vivo' };
  let ocupado = false;
  async function acertar() {
    if (ocupado) return; ocupado = true;
    try {
      for (const jogo of ['vroleta', 'vfoguete']) {
        const pend = Eco.pendentes(jogo).filter(p => p.est === 'aberta' && p.info && p.info.sala && salaFim(p) <= agora());
        for (const p of pend) {
          try {
            const r = await resultado(jogo, p.info.n); let pg = 0, txt;
            if (jogo === 'vroleta') { const cor = SORT.roletaCor(r.i); pg = cor === p.info.escolha ? pagar(p.ap, MAT.roletaPag(rtpDe('vroleta'))[cor]) : 0; txt = `saiu ${r.i}, ${cor}`; Eco.decidir(p.id, pg, { i: r.i, cor }); }
            else { const alvo = p.info.alvo || 2; pg = r.crash >= alvo ? pagar(p.ap, alvo) : 0; txt = `explodiu em ${fmt.mult(r.crash)}`; Eco.decidir(p.id, pg, { crash: r.crash, alvo }); }
            const res = Eco.encerrar(p.id);
            if (res) UI.toast(res.pg > 0 ? `Sua rodada na ${NOME_SALA[jogo]} ${txt}: voltaram ${fmt.moedas(res.pg)} moedas.` : `Sua rodada na ${NOME_SALA[jogo]} ${txt}. Sem prêmio.`, res.pg > 0 ? 'moeda' : 'ok');
          } catch (e) { if (Date.now() - p.t > 6 * 3600000) { Eco.cancelar(p.id); UI.toast(`O sorteio público não respondeu a tempo: a aposta da ${NOME_SALA[jogo]} voltou inteira.`, 'ok'); } }
        }
      }
    } finally { ocupado = false; }
  }
  const salaFim = p => ini(p.info.n) + CICLO;
  return { EPOCA, CICLO, FECHA, SORTEIO, INICIO, K, multEm, tempoDe, agora, calibrar, slotDe, ini, rodadaDe, fase, aberta, resultado, robos, acertar };
})();

/* ---------- Exportação ---------- */
G.Parque = {
  versao: VERSAO, A, RTP_PADRAO, MAT, SORT, Eco, Prem, UI, Som, Backup, Cuidado, JOGOS, Mesa, Nuvem, Sala, ORDEM_JOGOS, ORDEM_MESAS, ORDEM_TREINO, ORDEM_SALAS, TODOS_SELOS, TEMAS, AVATARES, RARIDADES, FAIXAS,
  h, $, $$, ic, fmt, clamp, r2, dia, diasEntre, msAteAmanha, semanaId, on, emit,
  rand, randInt, sorteia, embaralha, porPeso, semente, u32, sha256hex, uDe,
  rtpDe, tabelaRegras, esperar, montarJogo, numeroEl, multC, concluirTreino, cartaoTreino, rtpTexto: id => fmt.pctT(MAT.rtpEfetivo(id, rtpDe(id)) * 100), arte, ARTE, pagar, iniciar, retomar, jogoTopo, barraSessao, instalar, instalado, ehIOS, reduzMovimento,
  estado: () => S, salvar, nivelInfo, nivelDeXp, xpTotalNivel, tituloDoNivel, faixaDoNivel, apostaMaxDoNivel, taxaMesaDe, maxApostaComSaldo, Tempo, fimDeSemana, agoraD,
  atualizarTopo, aplicarTema, atualizarSom, CHAVE: () => CHAVE, usarConta, adotar, carregar,
  _testar: { estadoNovo, completar, carregar, migrar }
};

})();
