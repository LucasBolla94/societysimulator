// Tela inicial em abas: o jogador ajusta os botões antes de dar play.
// Cada campo tem data-cfg="chave da Config". Assim o mesmo código serve para
// qualquer campo novo: é só colocar no HTML. O editor avançado (JSON) fica sempre igual aos campos.

import { Config, criarConfig, PRESETS } from '../simulacao/config';
import { EMOJI_MATERIAL, MATERIAIS, NOME_TRACO, TRACOS } from '../simulacao/entidades';
import { CONHECIMENTOS, TIPOS } from '../simulacao/construcoes';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const fmt = (n: number) => Math.round(n).toLocaleString('pt-BR');

export function iniciarTelaConfig(aoComecar: (cfg: Config) => void, aoCarregar: (texto: string) => void): { mostrar: () => void } {
  const tela = $('telaInicial');
  const preset = $<HTMLSelectElement>('cfgPreset');
  const json = $<HTMLTextAreaElement>('cfgJson');
  const erro = $('cfgErro');
  let cfg = criarConfig('padrao');

  // ---------- abas ----------
  tela.querySelectorAll<HTMLButtonElement>('.abas button').forEach((b) =>
    b.addEventListener('click', () => {
      tela.querySelectorAll('.abas button').forEach((o) => o.classList.toggle('ativo', o === b));
      tela.querySelectorAll<HTMLElement>('.aba-conteudo').forEach((c) => c.classList.toggle('escondido', c.dataset.aba !== b.dataset.aba));
    }),
  );

  // ---------- presets ----------
  for (const [chave, p] of Object.entries(PRESETS)) {
    const o = document.createElement('option');
    o.value = chave;
    o.textContent = p.nome;
    preset.appendChild(o);
  }

  // ---------- personalidade (um controle por traço) ----------
  const caixaPers = $('cfgPersonalidade');
  for (const t of TRACOS) {
    const l = document.createElement('label');
    l.innerHTML = `${NOME_TRACO[t]} <output id="out_${t}"></output><input id="cfg_${t}" data-traco="${t}" type="range" min="0" max="100" />`;
    caixaPers.appendChild(l);
  }

  // ---------- tabela do que pode ser construído ----------
  $('tabelaConstrucoes').innerHTML = Object.values(TIPOS).map((t) => {
    const mats = MATERIAIS.filter((k) => t.materiais[k]).map((k) => `${EMOJI_MATERIAL[k]}${t.materiais[k]}`).join(' ');
    const extra = t.lar ? `até ${t.moradores} pessoas` : t.estoque ? `guarda ${t.estoque} de comida` : 'reúne o grupo à noite';
    const precisa = t.conhecimento ? `<span class="tag">precisa saber ${CONHECIMENTOS[t.conhecimento]}</span>` : '';
    return `<div class="linha-construcao"><span class="emoji">${t.emoji}</span><div><b>${t.nome}</b>${t.comunitaria ? ' <span class="tag">do grupo</span>' : ''} ${precisa}<div class="dica">${mats} · ${t.trabalho} h de trabalho · ${extra}</div></div></div>`;
  }).join('');

  const campos = () => tela.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-cfg]');
  // chaves com ponto: "religioes.catolica" → cfg.religioes.catolica
  const ler = (k: string): unknown => k.split('.').reduce<unknown>((o, p) => (o as Record<string, unknown> | undefined)?.[p], cfg);
  const gravar = (k: string, v: unknown) => {
    const partes = k.split('.');
    const dono = partes.slice(0, -1).reduce<Record<string, unknown>>((o, p) => o[p] as Record<string, unknown>, cfg as unknown as Record<string, unknown>);
    dono[partes[partes.length - 1]] = v;
  };
  const marcarModo = () => {
    document.body.classList.toggle('modo-cidade', cfg.modo === 'era-moderna');
    // se a aba aberta sumiu, volta para Início
    const aberta = tela.querySelector<HTMLButtonElement>('.abas button.ativo');
    if (aberta && getComputedStyle(aberta).display === 'none') tela.querySelector<HTMLButtonElement>('.abas button[data-aba="inicio"]')!.click();
  };
  const formatar = (v: number, f?: string) =>
    f === 'x' ? `${v}x` : f === '%' ? `${v}%` : f === 'pct' ? `${Math.round(v * 1000) / 10}%` : f === 'seg' ? (v >= 60 ? `${Math.round((v / 60) * 10) / 10} min` : `${v} s`) : String(v);

  function resumo(): void {
    const dur = formatar(cfg.segundosPorDia, 'seg');
    if (cfg.modo === 'era-moderna') {
      const N = cfg.quadras > 0 ? cfg.quadras : Math.max(5, Math.min(36, Math.round(Math.sqrt(cfg.populacaoInicial / 13))));
      $('cfgResumo').innerHTML = `
        <div>🏙️ Cidade${cfg.nomeCidade ? ` <b>${cfg.nomeCidade}</b>` : ''} com <b>${fmt(cfg.populacaoInicial)}</b> habitantes em ${N}×${N} quarteirões</div>
        <div>🏠 Casas, prédios, comércio, escritórios, fábricas, escola, hospital, polícia, bombeiros, prefeitura</div>
        <div>🗣️ ${cfg.idiomasEraModerna === 'reais' ? 'Idiomas reais' : 'Idiomas inventados'}${cfg.imigrantes > 0 ? ` · ${Math.round(cfg.imigrantes * 100)}% imigrantes` : ''}</div>
        <div>💵 Salário mínimo R$ ${fmt(cfg.salarioMinimo)} · aluguel médio R$ ${fmt(cfg.aluguelMedio)} · desemprego ${Math.round(cfg.desempregoInicial * 100)}%</div>
        <div>🗳️ Eleição a cada ${cfg.anosEntreEleicoes} ano(s) · ⏱️ em 1x, 1 dia = <b>${dur}</b></div>`;
      return;
    }
    $('cfgResumo').innerHTML = `
      <div>👥 <b>${fmt(cfg.populacaoInicial)}</b> pessoas em <b>${cfg.gruposIniciais}</b> povo(s)${cfg.idiomasDiferentesPorGrupo ? ', cada um com seu idioma' : ', todos com o mesmo idioma'}</div>
      <div>🗺️ Ilha de ${fmt(cfg.tamanhoMapa)} m · 🌳 ${fmt(cfg.arbustos)} arbustos · 🌲 ${fmt(cfg.arvores)} árvores · 🪨 ${fmt(cfg.pedreiras)} pedreiras</div>
      <div>🐄 ${fmt(cfg.vacasIniciais)} vacas e 🐑 ${fmt(cfg.ovelhasIniciais)} ovelhas selvagens</div>
      <div>⏱️ Em 1x, 1 dia = <b>${dur}</b> · 1 ano ≈ ${Math.round((cfg.segundosPorDia * cfg.diasPorAno) / 3600)} h reais</div>
      <div>${cfg.permitirRoubos ? '🦹 Podem roubar' : '🚫 Sem roubos'} · ${cfg.permitirBrigas ? '🥊 Podem brigar' : '🚫 Sem brigas'}</div>`;
  }

  function preencherCampos(): void {
    const ativo = document.activeElement;
    for (const el of campos()) {
      if (el === ativo) continue; // não atrapalha quem está digitando
      const v = ler(el.dataset.cfg!);
      if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = Boolean(v);
      else el.value = String(v);
    }
    tela.querySelectorAll<HTMLOutputElement>('[data-out]').forEach((o) => { o.textContent = formatar(Number(ler(o.dataset.out!)), o.dataset.fmt); });
    marcarModo();
    for (const t of TRACOS) {
      if ($(`cfg_${t}`) !== ativo) $<HTMLInputElement>(`cfg_${t}`).value = String(cfg.personalidadeMedia[t]);
      $(`out_${t}`).textContent = String(cfg.personalidadeMedia[t]);
    }
    $('cfgPresetDesc').textContent = PRESETS[preset.value]?.descricao ?? '';
    resumo();
  }

  function preencher(): void {
    preencherCampos();
    json.value = JSON.stringify(cfg, null, 2);
    erro.textContent = '';
  }

  function lerCampo(el: HTMLInputElement | HTMLSelectElement): void {
    const k = el.dataset.cfg!;
    if (el instanceof HTMLInputElement && el.type === 'checkbox') gravar(k, el.checked);
    else if (typeof ler(k) === 'number') { const v = Number(el.value); if (Number.isFinite(v)) gravar(k, v); }
    else gravar(k, el.value);
    // trocou para o modo Cidade: ajusta o que faz sentido (dia mais longo, população média)
    if (k === 'modo' && cfg.modo === 'era-moderna' && cfg.segundosPorDia < 300) { cfg.segundosPorDia = 480; cfg.idiomasEraModerna = 'reais'; cfg.gruposIniciais = 1; if (cfg.populacaoInicial > 2500) cfg.populacaoInicial = 1200; }
    if (k === 'modo' && cfg.modo === 'genese' && cfg.segundosPorDia > 300) cfg.segundosPorDia = 120;
    preencher();
  }

  for (const el of campos()) el.addEventListener('input', () => lerCampo(el));
  for (const t of TRACOS) $(`cfg_${t}`).addEventListener('input', (e) => { cfg.personalidadeMedia[t] = Number((e.target as HTMLInputElement).value); preencher(); });
  $('btnSeedAleatoria').addEventListener('click', () => { cfg.seed = 1 + Math.floor(Math.random() * 999999); preencher(); });

  json.addEventListener('input', () => {
    try {
      cfg = { ...criarConfig('padrao'), ...(JSON.parse(json.value) as Config) };
      preencherCampos();
      erro.textContent = '';
    } catch {
      erro.textContent = 'O texto avançado tem um erro de digitação (JSON inválido).';
    }
  });
  preset.addEventListener('change', () => { cfg = criarConfig(preset.value); preencher(); });

  $('btnComecar').addEventListener('click', () => {
    try {
      const final = { ...criarConfig('padrao'), ...(JSON.parse(json.value) as Config) };
      if (final.populacaoInicial > final.populacaoMaxima) throw new Error('A população inicial passa do máximo permitido.');
      if (final.populacaoInicial < 2) throw new Error('Coloque pelo menos 2 pessoas.');
      tela.classList.add('escondido');
      aoComecar(final);
    } catch (e) {
      erro.textContent = 'Configuração inválida: ' + (e as Error).message;
    }
  });

  $<HTMLInputElement>('arquivoMundo').addEventListener('change', async (e) => {
    const arq = (e.target as HTMLInputElement).files?.[0];
    if (!arq) return;
    try {
      aoCarregar(await arq.text());
      tela.classList.add('escondido');
    } catch (err) {
      erro.textContent = 'Não consegui abrir esse arquivo: ' + (err as Error).message;
    }
    (e.target as HTMLInputElement).value = '';
  });

  preset.value = 'padrao';
  preencher();
  return { mostrar: () => tela.classList.remove('escondido') };
}
