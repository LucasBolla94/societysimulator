// ============================================================
// SALVAR E CARREGAR MUNDOS
// Guarda tudo num arquivo .json, para continuar (e gravar) outro dia.
// ============================================================

import type { Config } from './config';
import { materiaisVazios, type Animal, type Construcao, type Pessoa } from './entidades';
import { novaEconomia } from './economia';
import { Mundo } from './mundo';

const VERSAO = 4;

export function salvarMundo(m: Mundo): string {
  const pessoas = m.pessoas.map((p) => ({
    ...p,
    alvoAnimal: p.alvoAnimal ? p.alvoAnimal.id : 0,
    relacoes: [...p.relacoes.entries()],
    conhece: [...p.conhece],
  }));
  return JSON.stringify({
    versao: VERSAO,
    cfg: m.cfg,
    rng: m.rng.estado,
    minuto: m.minuto, tick: m.tick, proximoId: m.proximoId,
    pessoas,
    animais: m.animais,
    rebanhos: m.rebanhos,
    registro: [...m.registro.values()],
    idiomas: [...m.idiomas.values()],
    arbustoFrutos: Array.from(m.arbustoFrutos),
    arbustoQueimadoAte: Array.from(m.arbustoQueimadoAte),
    pasto: Array.from(m.pasto),
    construcoes: [...m.construcoes.values()],
    economia: m.economia,
    cidade: m.cidade,
    arvoreMadeira: Array.from(m.recursos.arvoreMadeira),
    pedraQtd: Array.from(m.recursos.pedraQtd),
    historico: m.historico,
    eventos: m.eventos,
    acompanhados: [...m.acompanhados],
    diario: m.diario,
    contadores: {
      totalNascimentos: m.totalNascimentos, totalMortes: m.totalMortes, totalRoubos: m.totalRoubos, totalBrigas: m.totalBrigas,
      mortesPorCausa: m.mortesPorCausa, marcos: [...m.marcos], maiorGeracao: m.maiorGeracao,
    },
  });
}

export function carregarMundo(texto: string): Mundo {
  const d = JSON.parse(texto);
  if (!d.versao || d.versao < 3 || d.versao > VERSAO) throw new Error('Este arquivo é de outra versão do jogo (as regras mudaram). Comece um mundo novo.');
  const m = new Mundo(d.cfg as Config, false);
  m.rng.estado = d.rng;
  m.minuto = d.minuto; m.tick = d.tick; m.proximoId = d.proximoId;
  m.animais = d.animais as Animal[];
  m.rebanhos = d.rebanhos;
  const animalPorId = new Map(m.animais.map((a) => [a.id, a]));
  m.pessoas = d.pessoas.map((p: Pessoa & { alvoAnimal: number; relacoes: [number, number][]; conhece: string[] }) => ({
    ...p,
    alvoAnimal: animalPorId.get(p.alvoAnimal) ?? null,
    relacoes: new Map(p.relacoes),
    conhece: new Set(p.conhece),
    sobrenome: p.sobrenome ?? '',
    dinheiro: p.dinheiro ?? (p as { conchas?: number }).conchas ?? 0,
    troca: p.troca ?? null,
  }));
  m.porId = new Map(m.pessoas.map((p) => [p.id, p]));
  m.registro = new Map(d.registro.map((r: { id: number }) => [r.id, r]));
  m.idiomas = new Map(d.idiomas.map((i: { id: number }) => [i.id, i]));
  m.arbustoFrutos.set(d.arbustoFrutos);
  m.arbustoQueimadoAte.set(d.arbustoQueimadoAte);
  m.pasto.set(d.pasto);
  m.construcoes = new Map((d.construcoes ?? []).map((o: Construcao) => [o.id, { ...o, quartos: o.quartos ?? 0, guardado: o.guardado ?? materiaisVazios() }]));
  if (d.economia) m.economia = { ...novaEconomia(), ...d.economia };
  if (d.cidade) { m.cidade = d.cidade; m.cacheCidade = undefined; }
  if (d.arvoreMadeira) m.recursos.arvoreMadeira.set(d.arvoreMadeira);
  if (d.pedraQtd) m.recursos.pedraQtd.set(d.pedraQtd);
  m.historico = d.historico;
  m.eventos = d.eventos;
  m.acompanhados = new Set(d.acompanhados);
  m.diario = d.diario;
  const c = d.contadores;
  m.totalNascimentos = c.totalNascimentos; m.totalMortes = c.totalMortes; m.totalRoubos = c.totalRoubos; m.totalBrigas = c.totalBrigas;
  m.mortesPorCausa = c.mortesPorCausa; m.marcos = new Set(c.marcos); m.maiorGeracao = c.maiorGeracao;
  m.rebanhoDe.clear();
  for (const a of m.animais) if (a.vivo && a.donoId) m.rebanhoDe.set(a.donoId, (m.rebanhoDe.get(a.donoId) ?? 0) + 1);
  return m;
}
