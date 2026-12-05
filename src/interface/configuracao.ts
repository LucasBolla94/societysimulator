// Tela inicial: o jogador ajusta os botões antes de dar play.
// Os campos simples e o editor avançado (JSON) ficam sempre sincronizados.

import { Config, criarConfig, PRESETS } from '../simulacao/config';
import { NOME_TRACO, TRACOS } from '../simulacao/entidades';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function iniciarTelaConfig(aoComecar: (cfg: Config) => void): { mostrar: () => void } {
  const preset = $<HTMLSelectElement>('cfgPreset');
  const json = $<HTMLTextAreaElement>('cfgJson');
  const erro = $('cfgErro');
  let cfg = criarConfig('padrao');

  for (const [chave, p] of Object.entries(PRESETS)) {
    const o = document.createElement('option');
    o.value = chave;
    o.textContent = p.nome;
    preset.appendChild(o);
  }

  // sliders de personalidade
  const caixaPers = $('cfgPersonalidade');
  for (const t of TRACOS) {
    const l = document.createElement('label');
    l.innerHTML = `${NOME_TRACO[t]} <output id="out_${t}"></output><input id="cfg_${t}" type="range" min="0" max="100" />`;
    caixaPers.appendChild(l);
  }

  // ligação campo ⇄ config
  const numeros: [string, keyof Config][] = [
    ['cfgSeed', 'seed'], ['cfgMapa', 'tamanhoMapa'], ['cfgPop', 'populacaoInicial'], ['cfgGrupos', 'gruposIniciais'],
    ['cfgArbustos', 'arbustos'], ['cfgFrutos', 'frutosPorDia'], ['cfgCoelhos', 'coelhosIniciais'], ['cfgLobos', 'lobosIniciais'],
    ['cfgVariacao', 'personalidadeVariacao'], ['cfgMutacao', 'mutacao'],
  ];

  function preencher(): void {
    for (const [id, k] of numeros) $<HTMLInputElement>(id).value = String(cfg[k]);
    $<HTMLSelectElement>('cfgModo').value = cfg.modo;
    $<HTMLInputElement>('cfgLobosAtacam').checked = cfg.lobosAtacamPessoas;
    $<HTMLInputElement>('cfgCorretas').checked = cfg.descobertasSempreCorretas;
    for (const t of TRACOS) {
      $<HTMLInputElement>(`cfg_${t}`).value = String(cfg.personalidadeMedia[t]);
      $(`out_${t}`).textContent = String(cfg.personalidadeMedia[t]);
    }
    $('outVariacao').textContent = String(cfg.personalidadeVariacao);
    $('outMutacao').textContent = cfg.mutacao + '%';
    $('cfgPresetDesc').textContent = PRESETS[preset.value]?.descricao ?? '';
    json.value = JSON.stringify(cfg, null, 2);
    erro.textContent = '';
  }

  function lerCampos(): void {
    for (const [id, k] of numeros) {
      const v = Number($<HTMLInputElement>(id).value);
      if (Number.isFinite(v)) (cfg as unknown as Record<string, number>)[k] = v;
    }
    cfg.modo = $<HTMLSelectElement>('cfgModo').value as Config['modo'];
    cfg.lobosAtacamPessoas = $<HTMLInputElement>('cfgLobosAtacam').checked;
    cfg.descobertasSempreCorretas = $<HTMLInputElement>('cfgCorretas').checked;
    for (const t of TRACOS) cfg.personalidadeMedia[t] = Number($<HTMLInputElement>(`cfg_${t}`).value);
    preencher();
  }

  // editar o texto avançado também atualiza os campos simples (antes, mexer num campo apagava a edição)
  json.addEventListener('input', () => {
    try {
      cfg = { ...criarConfig('padrao'), ...(JSON.parse(json.value) as Config) };
      for (const [id, k] of numeros) $<HTMLInputElement>(id).value = String(cfg[k]);
      erro.textContent = '';
    } catch {
      erro.textContent = 'O texto avançado tem um erro de digitação (JSON inválido).';
    }
  });

  preset.addEventListener('change', () => { cfg = criarConfig(preset.value); preencher(); });
  document.querySelectorAll('#telaInicial .grade-config input, #telaInicial .grade-config select:not(#cfgPreset)').forEach((el) =>
    el.addEventListener('input', lerCampos),
  );

  $('btnComecar').addEventListener('click', () => {
    try {
      const lido = JSON.parse(json.value) as Config;
      const final = { ...criarConfig('padrao'), ...lido };
      if (final.populacaoInicial > final.populacaoMaxima) throw new Error('A população inicial passa do máximo permitido.');
      if (final.populacaoInicial < 2) throw new Error('Coloque pelo menos 2 pessoas.');
      $('telaInicial').classList.add('escondido');
      aoComecar(final);
    } catch (e) {
      erro.textContent = 'Configuração inválida: ' + (e as Error).message;
    }
  });

  preset.value = 'padrao';
  preencher();
  return { mostrar: () => $('telaInicial').classList.remove('escondido') };
}
