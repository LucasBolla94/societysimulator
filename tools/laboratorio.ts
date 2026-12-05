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
import { Mundo } from '../src/simulacao/mundo';

function arg(nome: string, padrao: string): string {
  const i = process.argv.indexOf(`--${nome}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : padrao;
}

const anos = Number(arg('anos', '20'));
const seed = Number(arg('seed', '42'));
const populacao = arg('populacao', '');
const comparar = arg('comparar', '');
const repeticoes = Number(arg('repeticoes', '1'));
const silencioso = process.argv.includes('--silencioso');

interface Resultado {
  preset: string;
  seed: number;
  mundo: Mundo;
  segundos: number;
}

function rodar(preset: string, seedUsada: number): Resultado {
  const extras = populacao ? { populacaoInicial: Number(populacao) } : {};
  const cfg = criarConfig(preset, { ...extras, seed: seedUsada });
  const m = new Mundo(cfg);
  const inicio = performance.now();
  const totalDias = anos * cfg.diasPorAno;
  if (!silencioso) console.log(`\n▶ ${PRESETS[preset]?.nome ?? preset} | seed ${seedUsada} | ${cfg.populacaoInicial} pessoas | ${anos} anos`);
  for (let d = 0; d < totalDias; d++) {
    for (let t = 0; t < TICKS_POR_DIA; t++) m.passo();
    if (!silencioso && (d + 1) % cfg.diasPorAno === 0) {
      const r = m.historico[m.historico.length - 1];
      console.log(
        `  Ano ${String(m.ano - 1).padStart(3)} | pop ${String(r.populacao).padStart(6)} | coelhos ${String(r.coelhos).padStart(5)} | lobos ${String(r.lobos).padStart(4)} | fome ${r.fomeMedia.toFixed(0).padStart(3)} | feliz ${r.felicidadeMedia.toFixed(0)} | amab ${r.personalidade.amabilidade.toFixed(1)} | geração ${m.maiorGeracao}`,
      );
    }
    if (m.pessoas.length === 0) break;
  }
  return { preset, seed: seedUsada, mundo: m, segundos: (performance.now() - inicio) / 1000 };
}

function salvarCSV(r: Resultado): string {
  mkdirSync('resultados', { recursive: true });
  const nome = `resultados/${r.preset}-seed${r.seed}-${anos}anos.csv`;
  const linhas = ['dia,ano,populacao,coelhos,lobos,nascimentos,mortes,fome_media,felicidade_media,idade_media,casais,frutos,abertura,responsabilidade,extroversao,amabilidade,instabilidade'];
  for (const h of r.mundo.historico) {
    const p = h.personalidade;
    linhas.push([h.dia, Math.floor(h.dia / r.mundo.cfg.diasPorAno) + 1, h.populacao, h.coelhos, h.lobos, h.nascimentos, h.mortes, h.fomeMedia, h.felicidadeMedia, h.idadeMedia, h.casais, h.frutos, p.abertura, p.responsabilidade, p.extroversao, p.amabilidade, p.instabilidade].join(','));
  }
  writeFileSync(nome, linhas.join('\n'));
  return nome;
}

function resumo(r: Resultado): void {
  const m = r.mundo;
  const h = m.historico[m.historico.length - 1];
  console.log(`\n■ Resumo: ${PRESETS[r.preset]?.nome ?? r.preset} (seed ${r.seed})`);
  console.log(`  População final: ${h.populacao} | nascimentos ${m.totalNascimentos} | mortes ${m.totalMortes}`);
  console.log(`  Mortes por causa: ${Object.entries(m.mortesPorCausa).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`  Maior geração: ${m.maiorGeracao} | felicidade média ${h.felicidadeMedia}`);
  console.log(`  Personalidade média: ${Object.entries(h.personalidade).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`  Tempo real: ${r.segundos.toFixed(1)} s (${((anos * r.mundo.cfg.diasPorAno) / r.segundos).toFixed(1)} dias por segundo ≈ ${(((anos * r.mundo.cfg.diasPorAno) / r.segundos) * r.mundo.cfg.segundosPorDia).toFixed(0)}x)`);
  console.log('  Marcos:');
  for (const e of m.eventos.filter((e) => e.tipo === 'marco').slice(0, 12)) {
    const dia = Math.floor(e.minuto / 1440);
    console.log(`   - Ano ${Math.floor(dia / m.cfg.diasPorAno) + 1}, dia ${(dia % m.cfg.diasPorAno) + 1}: ${e.texto}`);
  }
  console.log(`  CSV: ${salvarCSV(r)}`);
}

if (comparar) {
  const presets = comparar.split(',');
  const tabela: string[] = ['preset,seed,populacao_final,nascimentos,mortes,felicidade,amabilidade_final'];
  for (const p of presets) {
    for (let i = 0; i < repeticoes; i++) {
      const r = rodar(p, seed + i);
      resumo(r);
      const h = r.mundo.historico[r.mundo.historico.length - 1];
      tabela.push([p, r.seed, h.populacao, r.mundo.totalNascimentos, r.mundo.totalMortes, h.felicidadeMedia, h.personalidade.amabilidade].join(','));
    }
  }
  mkdirSync('resultados', { recursive: true });
  writeFileSync(`resultados/comparacao-${presets.join('-vs-')}.csv`, tabela.join('\n'));
  console.log(`\nComparação salva em resultados/comparacao-${presets.join('-vs-')}.csv`);
} else {
  resumo(rodar(arg('preset', 'padrao'), seed));
}
