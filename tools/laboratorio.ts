// ============================================================
// MODO LABORATÓRIO: roda a simulação SEM gráfico, muito rápido.
//
// Exemplos:
//   npm run lab                          → 20 anos, preset padrão
//   npm run lab -- --anos 100 --seed 7
//   npm run lab -- --preset agressivo --anos 50
//   npm run lab -- --comparar padrao,agressivo --anos 30 --repeticoes 3
//
// Os resultados vão para a pasta resultados/ (CSV, abre no Excel).
// ============================================================

import { mkdirSync, writeFileSync } from 'node:fs';
import { criarConfig, PRESETS, TICKS_POR_DIA } from '../src/simulacao/config';
import { EMOCOES } from '../src/simulacao/emocoes';
import { Mundo } from '../src/simulacao/mundo';

function arg(nome: string, padrao: string): string {
  const i = process.argv.indexOf(`--${nome}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : padrao;
}

const anos = Number(arg('anos', '20'));
const dias = Number(arg('dias', '0'));
const seed = Number(arg('seed', '42'));
const populacao = arg('populacao', '');
const comparar = arg('comparar', '');
const repeticoes = Number(arg('repeticoes', '1'));
const silencioso = process.argv.includes('--silencioso');

interface Resultado { preset: string; seed: number; mundo: Mundo; segundos: number; dias: number }

function linha(m: Mundo): string {
  const r = m.historico[m.historico.length - 1];
  const e = r.emocoes;
  if (r.cidade) {
    const k = r.cidade, c = m.cidade!;
    return `${m.textoData().padEnd(16)} | pop ${String(r.populacao).padStart(5)} | 😊${e.felicidade.toFixed(0)} 😠${e.raiva.toFixed(0)} 😨${e.medo.toFixed(0)} 😢${e.tristeza.toFixed(0)} | desemprego ${k.desemprego}% pobres ${k.pobres}% salário R$${k.rendaMedia} | negócios ${k.negocios} (faliram ${c.falenciasTotal}, abriram ${c.aberturasTotal}) | crimes ${m.totalRoubos} presos ${k.presos} brigas ${m.totalBrigas} | doentes ${k.doentes} sem casa ${k.semTeto} | prefeitura R$${k.caixa} aprovação ${k.aprovacao}% eleições ${c.eleicoes} | incêndios ${c.incendiosTotal}${c.tsunami ? ` | fome† ${m.mortesPorCausa.fome} | 🌊 alerta ${k.alerta} acreditam ${k.acreditam}% prefeito ${Math.round((c.politica.prevencao ?? 0) * 100)}% muro ${c.tsunami.muro.toFixed(1)}m sirenes ${c.tsunami.sirenes ? 'sim' : 'não'} treino ${Math.round(c.tsunami.preparo * 100)}% realocados ${c.tsunami.realocados} mudaram ${c.tsunami.mudaramSozinhos} foram embora ${c.tsunami.emigrados}` : ''}`;
  }
  return `${m.textoData().padEnd(16)} | pop ${String(r.populacao).padStart(5)} | vacas ${String(r.vacas).padStart(4)} ovelhas ${String(r.ovelhas).padStart(4)} dom ${String(r.domesticados).padStart(4)} | fome ${r.fomeMedia.toFixed(0).padStart(2)} | 😊${e.felicidade.toFixed(0)} 😠${e.raiva.toFixed(0)} 🤔${e.curiosidade.toFixed(0)} 😨${e.medo.toFixed(0)} 😢${e.tristeza.toFixed(0)} ❤️${e.amor.toFixed(0)} | roubos ${m.totalRoubos} brigas ${m.totalBrigas} | idiomas ${r.idiomasVivos} | domest. ${r.sabemDomesticar} | casas ${r.casas} obras ${r.obras} sem teto ${r.semTeto} | adobe ${r.sabemAdobe} pedra ${r.sabemAlvenaria}`;
}

function rodar(preset: string, seedUsada: number): Resultado {
  const extras = populacao ? { populacaoInicial: Number(populacao) } : {};
  const cfg = criarConfig(preset, { ...extras, seed: seedUsada });
  const m = new Mundo(cfg);
  const inicio = performance.now();
  const totalDias = dias || anos * cfg.diasPorAno;
  const passoRelatorio = dias ? Math.max(1, Math.round(dias / 10)) : cfg.diasPorAno;
  if (!silencioso) console.log(`\n▶ ${PRESETS[preset]?.nome ?? preset} | seed ${seedUsada} | ${cfg.populacaoInicial} pessoas | ${dias ? dias + ' dias' : anos + ' anos'}`);
  for (let d = 0; d < totalDias; d++) {
    for (let t = 0; t < TICKS_POR_DIA; t++) m.passo();
    if (!silencioso && (d + 1) % passoRelatorio === 0) console.log('  ' + linha(m));
    if (m.pessoas.length === 0) break;
  }
  return { preset, seed: seedUsada, mundo: m, segundos: (performance.now() - inicio) / 1000, dias: totalDias };
}

function salvarCSV(r: Resultado): string {
  mkdirSync('resultados', { recursive: true });
  const nome = `resultados/${r.preset}-seed${r.seed}-${dias ? dias + 'dias' : anos + 'anos'}.csv`;
  const cab = ['dia', 'ano', 'populacao', 'vacas', 'ovelhas', 'domesticados', 'donos', 'nascimentos', 'mortes', 'roubos', 'brigas', 'fome_media', 'bem_estar',
    ...EMOCOES.map((k) => 'emocao_' + k), 'idade_media', 'casais', 'idiomas_vivos', 'sabem_domesticar', 'desigualdade',
    'abertura', 'responsabilidade', 'extroversao', 'amabilidade', 'instabilidade'];
  const linhas = [cab.join(',')];
  for (const h of r.mundo.historico) {
    const p = h.personalidade;
    linhas.push([h.dia, Math.floor(h.dia / r.mundo.cfg.diasPorAno) + 1, h.populacao, h.vacas, h.ovelhas, h.domesticados, h.donos, h.nascimentos, h.mortes, h.roubos, h.brigas,
      h.fomeMedia, h.bemEstar, ...EMOCOES.map((k) => h.emocoes[k]), h.idadeMedia, h.casais, h.idiomasVivos, h.sabemDomesticar, h.desigualdade,
      p.abertura, p.responsabilidade, p.extroversao, p.amabilidade, p.instabilidade].join(','));
  }
  writeFileSync(nome, linhas.join('\n'));
  return nome;
}

function resumo(r: Resultado): void {
  const m = r.mundo;
  console.log(`\n■ Resumo: ${PRESETS[r.preset]?.nome ?? r.preset} (seed ${r.seed})`);
  console.log(`  ${linha(m)}`);
  console.log(`  Nascimentos ${m.totalNascimentos} | mortes ${m.totalMortes}: ${Object.entries(m.mortesPorCausa).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`  Maior geração: ${m.maiorGeracao} | desigualdade ${m.historico.at(-1)!.desigualdade}`);
  const dps = r.dias / r.segundos;
  console.log(`  Tempo real: ${r.segundos.toFixed(1)} s (${dps.toFixed(1)} dias por segundo ≈ ${(dps * m.cfg.segundosPorDia).toFixed(0)}x)`);
  const t = m.cidade?.tsunami;
  if (t) {
    console.log('  🌊 EXPERIMENTO TSUNAMI:');
    for (const l of t.relatorio.length ? t.relatorio : [`(a onda ainda não chegou: faltam ${((t.chegada - m.minuto) / 1440 / m.cfg.diasPorAno).toFixed(1)} anos)`]) console.log(`   ${l}`);
    console.log('  Acontecimentos do experimento:');
    for (const e of m.eventos.filter((e) => /🔬|🌊|🚨|😨|📋|🧱|🏛️|📢/.test(e.texto))) console.log(`   - ${m.textoData(e.minuto)}: ${e.texto}`);
  }
  console.log('  Marcos:');
  for (const e of m.eventos.filter((e) => e.tipo !== 'poder').slice(0, 25)) console.log(`   - ${m.textoData(e.minuto)}: ${e.texto}`);
  console.log(`  CSV: ${salvarCSV(r)}`);
}

if (comparar) {
  const presets = comparar.split(',');
  const tabela: string[] = ['preset,seed,populacao_final,nascimentos,mortes,roubos,brigas,bem_estar,raiva,felicidade'];
  for (const p of presets) {
    for (let i = 0; i < repeticoes; i++) {
      const r = rodar(p, seed + i);
      resumo(r);
      const h = r.mundo.historico.at(-1)!;
      tabela.push([p, r.seed, h.populacao, r.mundo.totalNascimentos, r.mundo.totalMortes, r.mundo.totalRoubos, r.mundo.totalBrigas, h.bemEstar, h.emocoes.raiva, h.emocoes.felicidade].join(','));
    }
  }
  mkdirSync('resultados', { recursive: true });
  writeFileSync(`resultados/comparacao-${presets.join('-vs-')}.csv`, tabela.join('\n'));
  console.log(`\nComparação salva em resultados/comparacao-${presets.join('-vs-')}.csv`);
} else {
  resumo(rodar(arg('preset', 'padrao'), seed));
}
