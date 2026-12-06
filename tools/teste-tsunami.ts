// Teste do experimento tsunami: salvar/carregar mantém o determinismo e a onda acontece
//   npx tsx tools/teste-tsunami.ts
import { criarConfig, TICKS_POR_DIA } from '../src/simulacao/config';
import { Mundo } from '../src/simulacao/mundo';
import { salvarMundo, carregarMundo } from '../src/simulacao/salvar';

const m = new Mundo(criarConfig('cidade_tsunami', { seed: 5 }));
for (let d = 0; d < 70; d++) for (let t = 0; t < TICKS_POR_DIA; t++) m.passo();
const m2 = carregarMundo(salvarMundo(m));
for (let d = 0; d < 40; d++) for (let t = 0; t < TICKS_POR_DIA; t++) { m.passo(); m2.passo(); }
const a = m.cidade!.tsunami!, b = m2.cidade!.tsunami!;
const iguais = m.pessoas.length === m2.pessoas.length && m.minuto === m2.minuto &&
  JSON.stringify(m.pessoas.map((p) => Math.round(p.cid!.alerta! * 100))) === JSON.stringify(m2.pessoas.map((p) => Math.round(p.cid!.alerta! * 100))) &&
  a.muro === b.muro && a.preparo === b.preparo && m.cidade!.prefeitoId === m2.cidade!.prefeitoId;
console.log('determinismo após carregar:', iguais, m.pessoas.length, m2.pessoas.length);

// antecipa a onda para daqui a 2 horas e confere que ela acontece e gera relatório
a.chegada = m.minuto + 120;
for (let t = 0; t < TICKS_POR_DIA * 2; t++) m.passo();
console.log('fase:', a.fase, '| mortos', a.mortos, '| destruídos', a.destruidos, '| fugiram', a.fugiram);
console.log(a.relatorio.slice(0, 5).join('\n'));
if (!iguais || a.fase !== 'depois' || !a.relatorio.length) { console.error('FALHOU'); process.exit(1); }
console.log('OK');
