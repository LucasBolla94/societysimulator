import { criarConfig, TICKS_POR_DIA } from '../src/simulacao/config';
import { Mundo } from '../src/simulacao/mundo';
import { salvarMundo, carregarMundo } from '../src/simulacao/salvar';
import { exportarHistorias, biografia } from '../src/simulacao/cronica';
const m = new Mundo(criarConfig('pequeno'));
const alvo = m.pessoas.find(p => p.parceiroId)!;
m.acompanhar(alvo.id, true);
for (let d = 0; d < 200; d++) for (let t = 0; t < TICKS_POR_DIA; t++) m.passo();
const txt = salvarMundo(m);
const m2 = carregarMundo(txt);
for (let d = 0; d < 30; d++) for (let t = 0; t < TICKS_POR_DIA; t++) { m.passo(); m2.passo(); }
console.log('tamanho do arquivo', (txt.length / 1024).toFixed(0), 'KB');
console.log('determinismo apos carregar:', m.pessoas.length === m2.pessoas.length, m.pessoas.length, m2.pessoas.length, m.minuto === m2.minuto, JSON.stringify(m.pessoas[3].emocoes) === JSON.stringify(m2.pessoas[3].emocoes));
const ex = exportarHistorias(m, [...m.acompanhados]);
console.log(ex.texto.split('\n').slice(0, 40).join('\n'));
console.log('---BIO---\n' + biografia(m, alvo.id));
