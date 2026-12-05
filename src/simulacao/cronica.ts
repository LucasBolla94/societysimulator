// ============================================================
// CRÔNICA: transforma os registros em HISTÓRIAS.
// - biografia de uma pessoa
// - exportação dos personagens acompanhados (texto para IA criar roteiro + JSON)
// ============================================================

import { EMOCOES, NOME_EMOCAO } from './emocoes';
import { NOME_TRACO, TRACOS, type Ocorrencia, type Pessoa } from './entidades';
import { textoCausa, type Mundo } from './mundo';
import { relacao } from './comportamento';

function nivel(v: number): string {
  return v >= 80 ? 'muito alta' : v >= 60 ? 'alta' : v >= 40 ? 'média' : v >= 20 ? 'baixa' : 'muito baixa';
}

/** Descreve a personalidade em palavras simples. */
export function descreverPersonalidade(p: Pessoa): string {
  const partes: string[] = [];
  if (p.p.abertura > 65) partes.push('curioso(a) e criativo(a)');
  if (p.p.abertura < 35) partes.push('tradicional');
  if (p.p.responsabilidade > 65) partes.push('responsável');
  if (p.p.responsabilidade < 35) partes.push('desleixado(a)');
  if (p.p.extroversao > 65) partes.push('sociável');
  if (p.p.extroversao < 35) partes.push('reservado(a)');
  if (p.p.amabilidade > 65) partes.push('gentil');
  if (p.p.amabilidade < 35) partes.push('frio(a) e competitivo(a)');
  if (p.p.instabilidade > 65) partes.push('explosivo(a) e ansioso(a)');
  if (p.p.instabilidade < 35) partes.push('calmo(a)');
  return partes.length ? partes.join(', ') : 'equilibrado(a)';
}

/** Biografia em texto corrido, a partir dos marcos da vida da pessoa. */
export function biografia(m: Mundo, id: number): string {
  const p = m.porId.get(id);
  const reg = m.registro.get(id);
  if (!reg) return 'Pessoa desconhecida.';
  const linhas: string[] = [];
  const anoNasc = Math.floor(Math.floor(reg.nascimento / 1440) / m.cfg.diasPorAno) + 1;
  const pais = [reg.maeId && `filho(a) de ${m.nomeDe(reg.maeId)}`, reg.paiId && `e ${m.nomeDe(reg.paiId)}`].filter(Boolean).join(' ');
  const idioma = p ? m.idiomas.get(p.idiomaNativo)?.nome : '';
  linhas.push(`${reg.nome} nasceu ${anoNasc <= 0 ? 'antes do início da simulação' : `no ano ${anoNasc}`}${pais ? `, ${pais}` : ''}${idioma ? `. Fala ${idioma}` : ''}.`);
  if (p) linhas.push(`Personalidade: ${descreverPersonalidade(p)}.`);
  const marcos = p ? p.marcos : m.diario.filter((o) => o.envolvidos.includes(id) && o.importancia >= 2);
  for (const o of marcos) linhas.push(`${m.textoData(o.minuto)}: ${o.texto}${o.motivo ? ` (motivo: ${o.motivo})` : ''}`);
  if (reg.morte >= 0) linhas.push(`Morreu em ${m.textoData(reg.morte)}, de ${textoCausa(reg.causa)}.`);
  return linhas.join('\n');
}

/** Ficha completa de uma pessoa viva, para exportar. */
function fichaTexto(m: Mundo, p: Pessoa): string {
  const idade = m.idadeAnos(p).toFixed(0);
  const pers = TRACOS.map((t) => `${NOME_TRACO[t]} ${Math.round(p.p[t])} (${nivel(p.p[t])})`).join('; ');
  const emo = EMOCOES.map((k) => `${NOME_EMOCAO[k]} ${Math.round(p.emocoes[k])}`).join('; ');
  const amigos = [...p.relacoes.entries()].filter(([oid]) => m.porId.has(oid)).sort((a, b) => b[1] - a[1]);
  const top = amigos.slice(0, 3).map(([oid, v]) => `${m.nomeDe(oid)} (${Math.round(v)})`).join(', ') || 'ninguém';
  const inimigos = amigos.filter(([, v]) => v < -20).slice(-3).map(([oid, v]) => `${m.nomeDe(oid)} (${Math.round(v)})`).join(', ') || 'nenhum';
  const idiomas = Object.entries(p.fluencia).filter(([, v]) => v > 20).map(([k, v]) => `${m.idiomas.get(Number(k))?.nome ?? '?'} ${Math.round(v)}%`).join(', ');
  return [
    `### ${p.nome} ${p.sobrenome ?? ""} (família ${p.sobrenome ?? "?"}, povo ${p.grupoId}, ${p.sexo === 'M' ? 'homem' : 'mulher'}, ${idade} anos, geração ${p.geracao})`,
    `- Personalidade: ${descreverPersonalidade(p)}. ${pers}`,
    `- Emoções agora: ${emo}`,
    `- Família: mãe ${m.nomeDe(p.maeId)}, pai ${m.nomeDe(p.paiId)}, parceiro(a) ${p.parceiroId ? m.nomeDe(p.parceiroId) : 'nenhum(a)'}, ${p.filhos} filho(s)`,
    `- Mais próximos: ${top}. Desafetos: ${inimigos}`,
    `- Idiomas: ${idiomas}. Sabe domesticar: ${p.conhece.has('domesticacao') ? 'sim' : 'não'}. Animais: ${m.rebanhoDe.get(p.id) ?? 0}`,
  ].join('\n');
}

/**
 * Exporta as histórias dos personagens escolhidos.
 * O texto já vem organizado para colar numa IA e pedir um roteiro de vídeo.
 */
export function exportarHistorias(m: Mundo, ids: number[]): { texto: string; json: string } {
  const set = new Set(ids);
  const ocorrencias: Ocorrencia[] = m.diario.filter((o) => o.envolvidos.some((id) => set.has(id)));
  const t: string[] = [];
  t.push(`# Society Simulator: histórias para roteiro`);
  t.push(`Mundo seed ${m.cfg.seed} · ${m.textoData()} · ${m.pessoas.length} pessoas vivas`);
  t.push('');
  t.push('> Instrução sugerida para a IA: "Com base nos fatos abaixo, escreva um roteiro de vídeo narrado em português, em tom de documentário, contando a história destes personagens. Use apenas os fatos listados; os motivos entre parênteses explicam as emoções e a personalidade de cada um."');
  t.push('');
  t.push('## Personagens');
  for (const id of ids) {
    const p = m.porId.get(id);
    if (p) t.push(fichaTexto(m, p));
    else { const r = m.registro.get(id); if (r) t.push(`### ${r.nome} ${r.sobrenome ?? ""} (falecido(a) em ${m.textoData(r.morte)}, ${textoCausa(r.causa)})`); }
    t.push('');
  }
  t.push('## Linha do tempo');
  for (const o of ocorrencias) t.push(`- ${m.textoData(o.minuto)}${o.importancia === 3 ? ' ⭐' : ''}: ${o.texto}${o.motivo ? ` (motivo: ${o.motivo})` : ''}`);
  t.push('');
  t.push('## Contexto do mundo');
  for (const e of m.eventos.filter((e) => e.tipo === 'marco' || e.tipo === 'poder')) t.push(`- ${m.textoData(e.minuto)}: ${e.texto}`);

  const json = JSON.stringify({
    seed: m.cfg.seed, data: m.textoData(), minuto: m.minuto,
    personagens: ids.map((id) => {
      const p = m.porId.get(id), r = m.registro.get(id);
      return {
        id, nome: r?.nome, vivo: !!p, nascimentoMinuto: r?.nascimento, morteMinuto: r?.morte, causaMorte: r?.causa,
        maeId: r?.maeId, paiId: r?.paiId,
        personalidade: p?.p, emocoes: p?.emocoes, parceiroId: p?.parceiroId,
        relacoes: p ? Object.fromEntries([...p.relacoes.entries()].filter(([, v]) => Math.abs(v) > 20).map(([k, v]) => [m.nomeDe(k), Math.round(v)])) : undefined,
      };
    }),
    linhaDoTempo: ocorrencias.map((o) => ({ data: m.textoData(o.minuto), ...o, envolvidos: o.envolvidos.map((i) => m.nomeDe(i)) })),
  }, null, 2);
  return { texto: t.join('\n'), json };
}

/** Árvore genealógica simples (avós, pais, irmãos, filhos, netos). */
export function familia(m: Mundo, id: number): Record<string, number[]> {
  const r = m.registro.get(id);
  if (!r) return {};
  const filhosDe = (pid: number) => { const f: number[] = []; for (const x of m.registro.values()) if (x.maeId === pid || x.paiId === pid) f.push(x.id); return f; };
  const avos: number[] = [];
  for (const pid of [r.maeId, r.paiId]) { const pr = m.registro.get(pid); if (pr) avos.push(...[pr.maeId, pr.paiId].filter(Boolean)); }
  const irmaos = new Set<number>();
  for (const pid of [r.maeId, r.paiId]) if (pid) for (const f of filhosDe(pid)) if (f !== id) irmaos.add(f);
  const filhos = filhosDe(id);
  const netos = filhos.flatMap(filhosDe);
  return { avos, pais: [r.maeId, r.paiId].filter(Boolean), irmaos: [...irmaos], filhos, netos };
}

export { relacao };
