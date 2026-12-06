// Ficha da pessoa: aparece ao clicar em alguém.

import { biografia, descreverPersonalidade, familia } from '../simulacao/cronica';
import { EMOCOES, EMOJI, COR_EMOCAO, NOME_EMOCAO } from '../simulacao/emocoes';
import { EMOJI_MATERIAL, MATERIAIS, NOME_ESTADO, NOME_MATERIAL, NOME_TRACO, TRACOS, type Pessoa } from '../simulacao/entidades';
import { TIPOS, capacidade, moradoresDe, progresso } from '../simulacao/construcoes';
import { corPovo } from './acompanhados';
import { EMOJI_BEM } from '../simulacao/economia';
import { Mundo, bemEstar } from '../simulacao/mundo';
import { LUGARES, NOME_PLATAFORMA, NOME_RELIGIAO, PROFISSOES, endereco, predioDe } from '../simulacao/cidade';
import { intencaoDeVoto, turnoAgora } from '../simulacao/vidaCidade';

const fmtR = (n: number) => `R$ ${Math.round(n).toLocaleString('pt-BR')}`;

/** Parte da ficha que só existe na cidade: trabalho, casa, dinheiro, situação. */
function secaoCidade(m: Mundo, p: Pessoa): string {
  const d = p.cid;
  if (!d) return '';
  const c = m.cidade!;
  const casa = predioDe(m, d.casa);
  const trab = predioDe(m, d.trabalho);
  const esc = predioDe(m, d.escola);
  const aqui = predioDe(m, d.lugar);
  const destino = predioDe(m, d.destino);
  const prof = PROFISSOES[d.profissao];
  const situacao: string[] = [];
  if (d.presoAte > m.minuto) situacao.push(`🚔 Preso(a) por mais ${Math.ceil((d.presoAte - m.minuto) / 1440)} dia(s)`);
  if (d.doente > 0) situacao.push(`🤒 Doente (${Math.round(d.doente)})${d.contagioso ? ' · contagioso' : ''}`);
  if (!d.casa && m.idadeAnos(p) >= 16) situacao.push('🛏️ Sem casa');
  if (d.vitimaAte > m.minuto) situacao.push('😨 Foi assaltado(a) há pouco');
  if (d.ficha) situacao.push(`📁 Já foi preso(a) ${d.ficha} vez(es)`);
  if (c.tsunami && d.alerta !== undefined) {
    const a = Math.round(d.alerta);
    const txt = a >= 75 ? 'com muito medo do tsunami' : a >= 50 ? 'leva o aviso do tsunami a sério' : a >= 25 ? 'acha que o tsunami ainda está longe' : 'acha que o tsunami é bobagem';
    situacao.push(`🌊 ${txt} (${a}/100)${d.fugiu ? ' · <b>fugindo!</b>' : ''}`);
  }
  if (c.prefeitoId === p.id) situacao.push(`🏛️ Prefeito(a) · ${NOME_PLATAFORMA[c.plataforma]} · aprovação ${Math.round(c.aprovacao)}%`);
  const cand = c.candidatos.find((k) => k.id === p.id);
  if (cand && c.campanhaDesde >= 0) situacao.push(`🗳️ Candidato(a): ${NOME_PLATAFORMA[cand.plataforma]}`);
  const voto = c.campanhaDesde >= 0 && m.idadeAnos(p) >= 16 ? m.porId.get(intencaoDeVoto(m, p)) : undefined;
  const onde = d.rota ? `${d.deCarro ? '🚗' : '🚶'} Indo para ${destino ? destino.nome : 'a rua'}` : aqui ? `📍 ${LUGARES[aqui.tipo].emoji} ${aqui.nome}` : '📍 Na rua';
  return `
    <h4>Vida na cidade</h4>
    <div class="dica">${onde}</div>
    <div class="dica">${prof.emoji} ${prof.nome}${trab ? ` em <b>${trab.nome}</b>` : ''}${d.salario ? ` · ${fmtR(d.salario)}/mês` : ''}${trab && turnoAgora(m, p) > 0 ? ' · <b>no horário de trabalho</b>' : ''}</div>
    ${esc ? `<div class="dica">🎒 Estuda em ${esc.nome}</div>` : ''}
    <div class="dica">🏠 ${casa ? `${casa.tipo === 'casa' ? 'Casa' : casa.nome} · ${endereco(casa, d.apto)}${c.proprietarios[`${d.casa}:${d.apto}`] ? ' · própria' : ' · aluguel'}${(c.dividas[`${d.casa}:${d.apto}`] ?? 0) > 0 ? ` · <b style="color:#ef6b6b">${c.dividas[`${d.casa}:${d.apto}`]} mês(es) de aluguel atrasado</b>` : ''}` : 'Sem casa'}</div>
    <div class="dica">💵 ${fmtR(p.dinheiro)} guardado${d.carro ? ' · 🚗 tem carro' : ''} · 🍽️ despensa: ${Math.floor(c.despensa[`${d.casa}:${d.apto}`] ?? 0)} refeição(ões)</div>
    <div class="dica">🎓 ${['Fundamental', 'Ensino médio', 'Técnico', 'Superior'][d.escolaridade]} · 🙏 ${NOME_RELIGIAO[d.religiao]}${d.fe ? ` (fé ${Math.round(d.fe)})` : ''}</div>
    ${voto ? `<div class="dica">🗳️ Pretende votar em ${voto.nome}</div>` : ''}
    ${situacao.map((x) => `<div class="dica">${x}</div>`).join('')}`;
}

/** Ficha de um prédio: quem é o dono, quem trabalha, quem mora e quem está lá agora. */
export function desenharFichaPredio(m: Mundo, id: number, selecionar: (id: number) => void, fechar: () => void): void {
  const el = document.getElementById('ficha')!;
  const pr = predioDe(m, id);
  if (!pr) { el.classList.add('escondido'); return; }
  el.classList.remove('escondido');
  const dono = m.porId.get(pr.donoId);
  const chip = (p: Pessoa, extra = '') => `<a class="chip" data-id="${p.id}">${p.sexo === 'M' ? '👨' : '👩'} ${p.nome}${extra}</a>`;
  const dentro = m.pessoas.filter((p) => p.cid?.lugar === pr.id && !p.cid.rota);
  const trabalham = m.pessoas.filter((p) => p.cid?.trabalho === pr.id);
  const moram = m.pessoas.filter((p) => p.cid?.casa === pr.id);
  const vagas = Object.entries(pr.vagas).map(([k, n]) => `${PROFISSOES[k as keyof typeof PROFISSOES].emoji} ${trabalham.filter((p) => p.cid!.profissao === k).length}/${n}`).join(' · ');
  const estado = pr.destruidoAte >= 0 ? '💥 Destruído (esperando reconstrução)' : pr.fogo > 0 ? `🔥 PEGANDO FOGO (${Math.round(pr.fogo * 40)}%)` : !pr.aberto ? '🔒 Fechado — aluga-se' : '';
  el.innerHTML = `
    <button class="fechar" id="fichaFechar">✕</button>
    <h2>${LUGARES[pr.tipo].emoji} ${pr.nome}</h2>
    <div class="dica">${LUGARES[pr.tipo].nome} · ${endereco(pr)}${pr.andares > 1 ? ` · ${pr.andares} andares` : ''}</div>
    ${estado ? `<div class="dica"><b>${estado}</b></div>` : ''}
    ${dono ? `<div class="dica">💼 Dono(a): ${chip(dono)}</div>` : ''}
    ${!pr.publico && pr.donoId ? `<div class="dica">🏦 Caixa: ${fmtR(pr.caixa)} · vendas no mês ${fmtR(pr.receitaMes)}</div>` : ''}
    ${vagas ? `<div class="dica">Empregos: ${vagas}</div>` : ''}
    ${pr.leitos ? `<div class="dica">🛏️ ${pr.leitos} leitos</div>` : ''}
    <h4>Agora lá dentro (${dentro.length})</h4>
    <div class="chips">${dentro.slice(0, 40).map((p) => chip(p)).join('') || '<span class="dica">Ninguém.</span>'}${dentro.length > 40 ? ` +${dentro.length - 40}` : ''}</div>
    ${trabalham.length ? `<h4>Trabalham aqui (${trabalham.length})</h4><div class="chips">${trabalham.slice(0, 30).map((p) => chip(p)).join('')}</div>` : ''}
    ${moram.length ? `<h4>Moram aqui (${moram.length})</h4><div class="chips">${moram.slice(0, 40).map((p) => chip(p, p.cid!.apto ? ` · ${p.cid!.apto}` : '')).join('')}${moram.length > 40 ? ` +${moram.length - 40}` : ''}</div>` : ''}`;
  el.querySelectorAll<HTMLElement>('[data-id]').forEach((a) => a.addEventListener('click', () => selecionar(Number(a.dataset.id))));
  document.getElementById('fichaFechar')?.addEventListener('click', fechar);
}

function medidor(nome: string, v: number, cor: string, classe = ''): string {
  const val = Math.max(0, Math.min(100, v));
  return `<div class="medidor ${classe}"><span>${nome}</span><div class="trilho"><div style="width:${val}%;background:${cor}"></div></div><span class="v">${val.toFixed(0)}</span></div>`;
}

export interface AcoesFicha {
  selecionar: (id: number) => void;
  fechar: () => void;
  alternarSeguir: () => void;
  seguindo: () => boolean;
  acompanhar: (id: number, familia: boolean) => void;
  deixarDeAcompanhar: (id: number) => void;
  aproximar: () => void;
}

let bioAberta = false;

export function desenharFicha(m: Mundo, p: Pessoa | null, acoes: AcoesFicha): void {
  const el = document.getElementById('ficha')!;
  if (!p) { el.classList.add('escondido'); return; }
  el.classList.remove('escondido');
  const morta = p.saude === -999;
  const idade = m.idadeAnos(p);
  const chip = (id: number) => {
    const r = m.registro.get(id);
    if (!r) return '';
    return `<a class="chip${r.morte >= 0 ? ' morto' : ''}" data-id="${id}">${r.sexo === 'M' ? '👨' : '👩'} ${r.nome}</a>`;
  };
  const f = familia(m, p.id);
  const linhaFam = (titulo: string, ids: number[] | undefined) => (ids && ids.length ? `<div class="dica">${titulo}</div><div class="chips">${ids.slice(0, 14).map(chip).join('')}${ids.length > 14 ? ` +${ids.length - 14}` : ''}</div>` : '');
  const amigos = [...p.relacoes.entries()].filter(([id]) => m.porId.has(id)).sort((a, b) => b[1] - a[1]);
  const top = amigos.filter(([, v]) => v > 15).slice(0, 5);
  const desafetos = amigos.filter(([, v]) => v < -15).slice(-4).reverse();
  const idiomas = Object.entries(p.fluencia).filter(([, v]) => v >= 10).sort((a, b) => b[1] - a[1])
    .map(([id, v]) => `${m.idiomas.get(Number(id))?.nome ?? '?'} ${Math.round(v)}%`).join(' · ');
  const acompanhado = m.acompanhados.has(p.id);
  const grav = p.gravidaDesde >= 0 ? ` · 🤰 ${Math.floor((m.minuto - p.gravidaDesde) / 1440)} dias` : '';
  const lar = p.larId ? m.construcoes.get(p.larId) : undefined;
  const obra = p.obraId ? m.construcoes.get(p.obraId) : undefined;
  const carga = MATERIAIS.filter((k) => p.carga[k] >= 1).map((k) => `${EMOJI_MATERIAL[k]} ${Math.floor(p.carga[k])} ${NOME_MATERIAL[k]}`).join(' · ');
  const linhaLar = lar
    ? (() => {
      const n = moradoresDe(m, lar.id).length, cap = capacidade(lar);
      const guard = lar.guardado ? MATERIAIS.filter((k) => lar.guardado[k] >= 1).map((k) => `${EMOJI_BEM[k]}${Math.floor(lar.guardado[k])}`).join(' ') : '';
      return `${TIPOS[lar.tipo].emoji} ${TIPOS[lar.tipo].nome}${lar.quartos ? ` (+${lar.quartos} quarto${lar.quartos > 1 ? 's' : ''})` : ''} · <b style="color:${n > cap ? '#ef6b6b' : 'inherit'}">${n}/${cap} pessoas</b>${n > cap ? ' — apertada!' : ''}<br>🍖 ${Math.floor(lar.estoque)} de comida guardada${guard ? ` · ${guard}` : ''}`;
    })()
    : '🏚️ Ainda não tem casa';
  const linhaObra = obra
    ? `🔨 ${obra.comunitaria ? 'Ajudando na obra do grupo' : 'Construindo'}: ${TIPOS[obra.tipo].nome.toLowerCase()} (${Math.round(progresso(obra) * 100)}%)${p.tarefa ? ` — ${p.tarefa}` : ''}`
    : '';
  const fala = p.fala ? `<div class="dica">💬 "${p.fala.texto}"${p.fala.traducao ? ` → ${p.fala.traducao}` : ''}</div>` : '';

  el.innerHTML = `
    <button class="fechar" id="fichaFechar">✕</button>
    <h2>${p.sexo === 'M' ? '👨' : '👩'} ${p.nome} <span class="sobrenome">${p.sobrenome ?? ''}</span>${acompanhado ? ' ⭐' : ''}</h2>
    <div class="dica">${idade.toFixed(1)} anos · geração ${p.geracao} · <span style="color:${corPovo(p.grupoId)}">● povo ${p.grupoId}</span> · ${morta ? '<b>morreu</b>' : NOME_ESTADO[p.estado]}${grav}</div>
    ${fala}
    <div class="acoes">
      ${acompanhado ? '<button id="fichaDeixar">⭐ Deixar de acompanhar</button>' : '<button id="fichaAcomp">⭐ Acompanhar</button><button id="fichaAcompFam">⭐ + família</button>'}
    </div>
    <div class="acoes">
      <button id="fichaSeguir">${acoes.seguindo() ? '📷 Parar de seguir' : '📷 Seguir'}</button>
      <button id="fichaAproximar">🔎 Aproximar</button>
    </div>

    ${p.cid ? secaoCidade(m, p) : `<h4>Casa e trabalho</h4>
    <div class="dica">${linhaLar}</div>
    ${linhaObra ? `<div class="dica">${linhaObra}</div>` : ''}
    ${carga ? `<div class="dica">🎒 Carregando: ${carga}</div>` : ''}`}

    <h4>Emoções agora</h4>
    ${EMOCOES.map((k) => medidor(`${EMOJI[k]} ${NOME_EMOCAO[k]}`, p.emocoes[k], COR_EMOCAO[k], 'emo')).join('')}

    <h4>Necessidades</h4>
    ${medidor('🍖 Fome', p.fome, '#ef6b6b')}
    ${medidor('⚡ Energia', p.energia, '#f2d43a')}
    ${medidor('❤️‍🩹 Saúde', p.saude, '#6fcf7f')}
    ${medidor('👥 Social', p.social, '#7fb7ff')}
    ${medidor('🌤️ Bem-estar', bemEstar(p), '#ffb347')}

    <h4>Personalidade</h4>
    <div class="dica">${descreverPersonalidade(p)}</div>
    ${TRACOS.map((t) => medidor(NOME_TRACO[t], p.p[t], '#c59bff')).join('')}

    <h4>Família</h4>
    <div>Parceiro(a): ${p.parceiroId && m.registro.get(p.parceiroId) ? chip(p.parceiroId) : '<span class="dica">—</span>'}</div>
    ${linhaFam('Avós', f.avos)}${linhaFam('Pais', f.pais)}${linhaFam('Irmãos', f.irmaos)}${linhaFam('Filhos', f.filhos)}${linhaFam('Netos', f.netos)}

    <h4>Relações</h4>
    ${top.length ? `<div class="dica">💚 Gosta de</div><div class="chips">${top.map(([id, v]) => chip(id).replace('</a>', ` ${Math.round(v)}</a>`)).join('')}</div>` : ''}
    ${desafetos.length ? `<div class="dica">💢 Não suporta</div><div class="chips">${desafetos.map(([id, v]) => chip(id).replace('</a>', ` ${Math.round(v)}</a>`)).join('')}</div>` : ''}
    ${!top.length && !desafetos.length ? '<span class="dica">Ainda sem laços fortes.</span>' : ''}

    <h4>Idioma e conhecimento</h4>
    <div class="dica">🗣️ ${idiomas || '—'}</div>
    ${p.cid ? '' : `<div class="dica">🐚 ${Math.floor(p.dinheiro)} concha(s) · 🤝 ${p.conhece.has('troca') ? 'sabe trocar' : 'não sabe trocar'}${p.conhece.has('moeda') ? ' · usa dinheiro' : ''}${p.conhece.has('conservacao') ? ' · sabe conservar comida' : ''}</div>
    <div class="dica">🐄 ${p.conhece.has('domesticacao') ? `Sabe domesticar · ${m.rebanhoDe.get(p.id) ?? 0} animal(is)` : 'Não sabe domesticar'} · 🍖 ${Math.floor(p.comida)} de comida</div>
    <div class="dica">🟤 ${p.conhece.has('adobe') ? 'Sabe construir com barro' : 'Não sabe usar barro'} · 🪨 ${p.conhece.has('alvenaria') ? 'Sabe construir com pedra' : 'Não sabe usar pedra'}</div>`}

    <h4>Memórias recentes</h4>
    ${p.memorias.length ? `<ul>${p.memorias.slice().reverse().slice(0, 6).map((mm) => `<li><span class="dica">${m.textoData(mm.minuto)}:</span> ${mm.texto}</li>`).join('')}</ul>` : '<span class="dica">Nada marcante ainda.</span>'}

    <details id="fichaBio" ${bioAberta ? 'open' : ''}><summary>📖 Biografia</summary><div class="bio">${biografia(m, p.id)}</div></details>
  `;
  el.querySelectorAll<HTMLElement>('[data-id]').forEach((a) => a.addEventListener('click', () => acoes.selecionar(Number(a.dataset.id))));
  const on = (id: string, fn: () => void) => document.getElementById(id)?.addEventListener('click', fn);
  on('fichaFechar', acoes.fechar);
  on('fichaSeguir', acoes.alternarSeguir);
  on('fichaAproximar', acoes.aproximar);
  on('fichaAcomp', () => acoes.acompanhar(p.id, false));
  on('fichaAcompFam', () => acoes.acompanhar(p.id, true));
  on('fichaDeixar', () => acoes.deixarDeAcompanhar(p.id));
  document.getElementById('fichaBio')?.addEventListener('toggle', (e) => { bioAberta = (e.target as HTMLDetailsElement).open; });
}
