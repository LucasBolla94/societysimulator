// Ficha da pessoa: aparece ao clicar em alguém.

import { NOME_TRACO, TRACOS, type Pessoa } from '../simulacao/entidades';
import { Mundo, felicidade } from '../simulacao/mundo';
import { textoData } from './painel';

const NOME_ESTADO: Record<string, string> = {
  vagando: 'Passeando', 'indo-comer': 'Indo comer', comendo: 'Comendo', cacando: 'Caçando',
  dormindo: 'Dormindo', fugindo: 'Fugindo de um lobo!', socializando: 'Conversando', 'seguindo-mae': 'Seguindo a mãe',
};

function medidor(nome: string, v: number, cor: string): string {
  const val = Math.max(0, Math.min(100, v));
  return `<div class="medidor"><span>${nome}</span><div class="trilho"><div style="width:${val}%;background:${cor}"></div></div><span class="v">${val.toFixed(0)}</span></div>`;
}

export interface AcoesFicha {
  selecionar: (p: Pessoa) => void;
  fechar: () => void;
  alternarSeguir: () => void;
  seguindo: () => boolean;
}

export function desenharFicha(m: Mundo, p: Pessoa | null, acoes: AcoesFicha): void {
  const el = document.getElementById('ficha')!;
  if (!p) { el.classList.add('escondido'); return; }
  el.classList.remove('escondido');
  const morta = p.saude === -999;
  const idade = m.idadeAnos(p);
  const pai = m.pessoa(p.paiId), mae = m.pessoa(p.maeId), par = m.pessoa(p.parceiroId);
  const link = (o: Pessoa | undefined, id: number) =>
    o ? `<a data-id="${o.id}">${o.nome}</a>` : id ? '<span class="dica">falecido(a)</span>' : '<span class="dica">—</span>';
  const grav = p.gravidaDesde >= 0 ? ` · 🤰 grávida há ${Math.floor((m.minuto - p.gravidaDesde) / 1440)} dias` : '';

  el.innerHTML = `
    <button class="fechar" id="fichaFechar">✕</button>
    <h2>${p.sexo === 'M' ? '👨' : '👩'} ${p.nome}</h2>
    <div class="dica">${idade.toFixed(1)} anos · geração ${p.geracao} · ${morta ? '<b>morreu</b>' : NOME_ESTADO[p.estado]}${grav}</div>

    <h4>Necessidades</h4>
    ${medidor('🍖 Fome', p.fome, '#ef6b6b')}
    ${medidor('⚡ Energia', p.energia, '#f2d43a')}
    ${medidor('❤️ Saúde', p.saude, '#6fcf7f')}
    ${medidor('👥 Social', p.social, '#7fb7ff')}
    ${medidor('😊 Felicidade', felicidade(p), '#ffb347')}
    <div class="dica">🎒 Carregando ${p.comida} fruta(s) · 🏃 velocidade ${(p.genVelocidade * 100).toFixed(0)}%</div>

    <h4>Personalidade</h4>
    ${TRACOS.map((t) => medidor(NOME_TRACO[t], p.p[t], '#c59bff')).join('')}

    <h4>Família</h4>
    <div>Pai: ${link(pai, p.paiId)} · Mãe: ${link(mae, p.maeId)}</div>
    <div>Parceiro(a): ${link(par, 0)} · Filhos: ${p.filhos}</div>

    <h4>Memórias</h4>
    ${p.memorias.length ? `<ul>${p.memorias.slice().reverse().map((mm) => `<li><span class="dica">${textoData(m, mm.minuto)}:</span> ${mm.texto}</li>`).join('')}</ul>` : '<span class="dica">Nada marcante ainda.</span>'}

    <div class="acoes"><button id="fichaSeguir">${acoes.seguindo() ? '📷 Parar de seguir' : '📷 Seguir com a câmera'}</button></div>
  `;
  el.querySelectorAll('a[data-id]').forEach((a) =>
    a.addEventListener('click', () => {
      const o = m.pessoa(Number((a as HTMLElement).dataset.id));
      if (o) acoes.selecionar(o);
    }),
  );
  document.getElementById('fichaFechar')!.addEventListener('click', acoes.fechar);
  document.getElementById('fichaSeguir')!.addEventListener('click', acoes.alternarSeguir);
}
