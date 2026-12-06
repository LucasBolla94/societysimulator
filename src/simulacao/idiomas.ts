// ============================================================
// IDIOMAS: cada povo tem seu idioma, que muda com o tempo.
// Ver docs/11-idiomas-e-conversas.md
// ============================================================

import { Aleatorio } from './aleatorio';
import { FRASES_REAIS, type CodigoIdioma } from './idiomasReais';

/** Coisas que as pessoas precisam dizer. A lista cresce com as descobertas. */
export const CONCEITOS = [
  'oi', 'eu', 'voce', 'nos', 'comida', 'agua', 'perigo', 'vaca', 'ovelha', 'amigo', 'sim', 'nao', 'bom', 'ruim',
  'vem', 'ir', 'dar', 'obrigado', 'raiva', 'triste', 'feliz', 'amor', 'filho', 'dormir', 'ali', 'roubar', 'ajuda',
  'olha', 'novo', 'medo', 'povo', 'criar', 'leite', 'fome',
] as const;
export type Conceito = (typeof CONCEITOS)[number];

export interface Idioma {
  id: number;
  nome: string;
  paiId: number; // de qual idioma veio (0 = nenhum)
  palavras: Record<string, string>;
  consoantes: string[];
  vogais: string[];
  criadoNoMinuto: number;
  real?: CodigoIdioma; // idioma do mundo real (modo Cidade): frases de verdade, não muda com o tempo
}

const CONSOANTES = ['k', 't', 'p', 'm', 'n', 's', 'l', 'r', 'v', 'd', 'g', 'b', 'z', 'h', 'j'];
const VOGAIS = ['a', 'e', 'i', 'o', 'u'];

function silaba(rng: Aleatorio, c: string[], v: string[]): string {
  return rng.escolher(c) + rng.escolher(v) + (rng.chance(0.18) ? rng.escolher(['n', 'r', 's', 'l']) : '');
}

function palavraNova(rng: Aleatorio, c: string[], v: string[]): string {
  const n = rng.chance(0.55) ? 2 : rng.chance(0.6) ? 1 : 3;
  let w = '';
  for (let i = 0; i < n; i++) w += silaba(rng, c, v);
  return w;
}

/** Cria o "idioma-mãe" de onde todos os outros vieram. */
export function criarProtoIdioma(rng: Aleatorio, id: number): Idioma {
  const consoantes = CONSOANTES.filter(() => rng.chance(0.7));
  while (consoantes.length < 6) consoantes.push(rng.escolher(CONSOANTES));
  const vogais = VOGAIS.filter(() => rng.chance(0.85));
  while (vogais.length < 3) vogais.push(rng.escolher(VOGAIS));
  const palavras: Record<string, string> = {};
  for (const k of CONCEITOS) palavras[k] = palavraNova(rng, consoantes, vogais);
  const idi: Idioma = { id, nome: '', paiId: 0, palavras, consoantes, vogais, criadoNoMinuto: 0 };
  idi.nome = nomeDoIdioma(idi);
  return idi;
}

/** Um idioma "filho": parecido com o pai, mas com muitas palavras e sons mudados. */
export function derivarIdioma(rng: Aleatorio, pai: Idioma, id: number, quantoMuda: number, minuto: number, usados?: Set<string>): Idioma {
  const consoantes = [...pai.consoantes];
  // troca de alguns sons (como "p" virando "b")
  for (let i = 0; i < 2; i++) consoantes[rng.inteiro(0, consoantes.length - 1)] = rng.escolher(CONSOANTES);
  const filho: Idioma = { id, nome: '', paiId: pai.id, palavras: { ...pai.palavras }, consoantes, vogais: [...pai.vogais], criadoNoMinuto: minuto };
  for (const k of CONCEITOS) if (rng.chance(quantoMuda)) filho.palavras[k] = mudarPalavra(rng, filho.palavras[k], filho);
  // a palavra "povo" (que dá nome ao idioma) muda mais, para os nomes ficarem diferentes
  if (quantoMuda > 0.2) filho.palavras.povo = palavraNova(rng, consoantes, filho.vogais);
  filho.nome = nomeDoIdioma(filho, usados);
  return filho;
}

/** Pequena mudança de som numa palavra (é assim que os idiomas mudam com os séculos). */
export function mudarPalavra(rng: Aleatorio, w: string, idi: Idioma): string {
  const tipo = rng.inteiro(0, 3);
  const chars = w.split('');
  if (tipo === 0) {
    // troca uma consoante
    const idx = chars.findIndex((ch, i) => i >= rng.inteiro(0, chars.length - 1) && !VOGAIS.includes(ch));
    if (idx >= 0) chars[idx] = rng.escolher(idi.consoantes);
  } else if (tipo === 1) {
    // troca uma vogal
    const idx = chars.findIndex((ch, i) => i >= rng.inteiro(0, chars.length - 1) && VOGAIS.includes(ch));
    if (idx >= 0) chars[idx] = rng.escolher(idi.vogais);
  } else if (tipo === 2 && chars.length > 3) {
    chars.pop(); // som final cai
  } else {
    chars.push(rng.escolher(idi.vogais)); // ganha um som no fim
  }
  return chars.join('') || w;
}

/** Nome do idioma: a palavra "povo" nesse idioma + uma terminação (ex.: "Kamarês"). */
export function nomeDoIdioma(idi: Idioma, usados?: Set<string>): string {
  const w = idi.palavras.povo;
  const base = w.charAt(0).toUpperCase() + w.slice(1);
  for (const fim of ['ês', 'ani', 'ico', 'ense', 'ita', 'ol', 'aki', 'um']) {
    const nome = base + fim;
    if (!usados || !usados.has(nome)) { usados?.add(nome); return nome; }
  }
  return base + idi.id;
}

/** Quanto dois idiomas se parecem (0 = nada, 1 = iguais). */
export function semelhanca(a: Idioma, b: Idioma): number {
  if (a.id === b.id) return 1;
  let s = 0;
  for (const k of CONCEITOS) {
    const x = a.palavras[k], y = b.palavras[k];
    if (x === y) s += 1;
    else if (distancia(x, y) <= 1) s += 0.6;
  }
  return s / CONCEITOS.length;
}

function distancia(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 1) return 9;
  const m = a.length, n = b.length;
  const d: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= n; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return d[n];
}

// ------------------------------------------------------------
// FRASES: assunto da conversa → palavras inventadas + tradução
// ------------------------------------------------------------
export type Assunto =
  | 'cumprimento' | 'comida' | 'pedir' | 'agradecer' | 'reclamar' | 'consolar' | 'desabafar'
  | 'namorar' | 'ensinar' | 'curiosidade' | 'medo' | 'briga' | 'alegria' | 'filho' | 'leite'
  // assuntos da cidade
  | 'trabalho' | 'dinheiro' | 'cidade' | 'politica' | 'campanha' | 'protesto';

const FRASES: Record<Assunto, { conceitos: string[]; traducao: string }[]> = {
  cumprimento: [{ conceitos: ['oi', 'amigo'], traducao: 'Olá, amigo!' }, { conceitos: ['oi'], traducao: 'Oi!' }],
  comida: [{ conceitos: ['comida', 'ali'], traducao: 'Tem comida ali.' }, { conceitos: ['fome', 'eu'], traducao: 'Estou com fome.' }],
  pedir: [{ conceitos: ['dar', 'comida', 'eu'], traducao: 'Me dá comida?' }, { conceitos: ['ajuda', 'eu'], traducao: 'Me ajuda?' }],
  agradecer: [{ conceitos: ['obrigado', 'amigo'], traducao: 'Obrigado, amigo.' }],
  reclamar: [{ conceitos: ['{alvo}', 'roubar', 'eu'], traducao: '{alvo} me roubou!' }, { conceitos: ['{alvo}', 'ruim'], traducao: '{alvo} é ruim.' }],
  consolar: [{ conceitos: ['triste', 'nao', 'amigo'], traducao: 'Não fique triste, amigo.' }, { conceitos: ['eu', 'ajuda', 'voce'], traducao: 'Eu te ajudo.' }],
  desabafar: [{ conceitos: ['eu', 'triste'], traducao: 'Estou triste…' }],
  namorar: [{ conceitos: ['eu', 'amor', 'voce'], traducao: 'Eu gosto de você.' }, { conceitos: ['voce', 'bom'], traducao: 'Você é especial.' }],
  ensinar: [{ conceitos: ['olha', 'novo'], traducao: 'Olha, vou te ensinar!' }, { conceitos: ['eu', 'ajuda', 'voce', 'criar'], traducao: 'Eu te mostro como se faz.' }],
  curiosidade: [{ conceitos: ['olha', 'novo'], traducao: 'Olha isso! O que é?' }],
  medo: [{ conceitos: ['perigo', 'ir'], traducao: 'Perigo! Vamos embora!' }, { conceitos: ['medo', 'eu'], traducao: 'Estou com medo.' }],
  briga: [{ conceitos: ['voce', 'ruim'], traducao: 'Você é ruim!' }, { conceitos: ['ir', 'nao', 'vem'], traducao: 'Some daqui!' }],
  alegria: [{ conceitos: ['bom', 'feliz', 'nos'], traducao: 'Que dia bom!' }, { conceitos: ['feliz', 'eu'], traducao: 'Estou feliz!' }],
  filho: [{ conceitos: ['filho', 'bom'], traducao: 'Meu filho é lindo.' }],
  leite: [{ conceitos: ['leite', 'dar', 'voce'], traducao: 'Quer leite?' }],
  trabalho: [{ conceitos: ['eu', 'criar', 'ruim'], traducao: 'Hoje o trabalho foi puxado.' }, { conceitos: ['ruim', 'nao'], traducao: 'Meu chefe é chato.' }, { conceitos: ['bom', 'feliz', 'eu'], traducao: 'Ganhei um aumento!' }],
  dinheiro: [{ conceitos: ['nao', 'dar', 'fome'], traducao: 'O dinheiro não dá até o fim do mês.' }, { conceitos: ['ruim', 'ruim'], traducao: 'Está tudo caro demais!' }, { conceitos: ['eu', 'triste', 'nao', 'criar'], traducao: 'Perdi meu emprego…' }],
  cidade: [{ conceitos: ['perigo', 'ali'], traducao: 'Esta rua está perigosa.' }, { conceitos: ['olha', 'perigo'], traducao: 'Viu o incêndio?' }, { conceitos: ['novo', 'povo'], traducao: 'A cidade está mudando.' }],
  politica: [{ conceitos: ['eu', '{alvo}', 'sim'], traducao: 'Vou votar em {alvo}.' }, { conceitos: ['povo', 'ruim'], traducao: 'Político é tudo igual.' }],
  campanha: [{ conceitos: ['voce', 'eu', 'sim'], traducao: 'Vote em mim!' }, { conceitos: ['nos', 'criar', 'novo'], traducao: 'Juntos vamos mudar esta cidade!' }],
  protesto: [{ conceitos: ['ir', 'nao', 'vem'], traducao: 'Fora, prefeito!' }, { conceitos: ['nos', 'criar', 'sim'], traducao: 'Queremos emprego!' }],
};

export interface Frase {
  texto: string;
  traducao: string;
}

export function montarFrase(rng: Aleatorio, idi: Idioma, assunto: Assunto, alvo = ''): Frase {
  const i = rng.inteiro(0, FRASES[assunto].length - 1);
  const f = FRASES[assunto][i];
  const traducao = f.traducao.replace('{alvo}', alvo);
  if (idi.real === 'pt') return { texto: traducao, traducao: '' };
  if (idi.real) return { texto: (FRASES_REAIS[idi.real][assunto][i] ?? FRASES_REAIS[idi.real][assunto][0]).replace('{alvo}', alvo), traducao };
  const palavras = f.conceitos.map((c) => (c === '{alvo}' ? alvo : idi.palavras[c] ?? '…'));
  let texto = palavras.join(' ');
  texto = texto.charAt(0).toUpperCase() + texto.slice(1);
  texto += /pedir|namorar|leite/.test(assunto) ? '?' : assunto === 'medo' || assunto === 'briga' || assunto === 'reclamar' ? '!' : '.';
  return { texto, traducao: f.traducao.replace('{alvo}', alvo) };
}
