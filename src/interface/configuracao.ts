// Tela inicial: o jogador ajusta os botões antes de dar play.
// Os campos simples e o editor avançado (JSON) ficam sempre sincronizados.

import { Config, criarConfig, PRESETS } from '../simulacao/config';
import { NOME_TRACO, TRACOS } from '../simulacao/entidades';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

type Chave = keyof Config;

export function iniciarTelaConfig(aoComecar: (cfg: Config) => void, aoCarregar: (texto: string) => void): { mostrar: () => void } {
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
  const caixaPers = $('cfgPersonalidade');
  for (const t of TRACOS) {
    const l = document.createElement('label');
    l.innerHTML = `${NOME_TRACO[t]} <output id="out_${t}"></output><input id="cfg_${t}" type="range" min="0" max="100" />`;
    caixaPers.appendChild(l);
  }

  const numeros: [string, Chave][] = [
    ['cfgSeed', 'seed'], ['cfgMapa', 'tamanhoMapa'], ['cfgPop', 'populacaoInicial'], ['cfgGrupos', 'gruposIniciais'],
    ['cfgArbustos', 'arbustos'], ['cfgFrutos', 'frutosPorDia'], ['cfgVacas', 'vacasIniciais'], ['cfgOvelhas', 'ovelhasIniciais'],
    ['cfgRebanhos', 'rebanhosIniciais'], ['cfgDomest', 'facilidadeDomesticacao'], ['cfgDifIdioma', 'diferencaEntreIdiomas'],
    ['cfgSegPausa', 'segundosPausaAviso'], ['cfgVariacao', 'personalidadeVariacao'], ['cfgMutacao', 'mutacao'],
  ];
  const caixas: [string, Chave][] = [
    ['cfgIdiomasGrupo', 'idiomasDiferentesPorGrupo'], ['cfgRoubos', 'permitirRoubos'], ['cfgBrigas', 'permitirBrigas'],
    ['cfgPausar', 'pausarNosAvisos'], ['cfgCorretas', 'descobertasSempreCorretas'],
  ];

  function saidas(): void {
    for (const t of TRACOS) $(`out_${t}`).textContent = String(cfg.personalidadeMedia[t]);
    $('outVariacao').textContent = String(cfg.personalidadeVariacao);
    $('outMutacao').textContent = cfg.mutacao + '%';
    $('outDomest').textContent = cfg.facilidadeDomesticacao + 'x';
    $('outDifIdioma').textContent = Math.round(cfg.diferencaEntreIdiomas * 100) + '%';
  }

  function preencherCampos(): void {
    for (const [id, k] of numeros) $<HTMLInputElement>(id).value = String(cfg[k]);
    for (const [id, k] of caixas) $<HTMLInputElement>(id).checked = Boolean(cfg[k]);
    $<HTMLSelectElement>('cfgModo').value = cfg.modo;
    for (const t of TRACOS) $<HTMLInputElement>(`cfg_${t}`).value = String(cfg.personalidadeMedia[t]);
    $('cfgPresetDesc').textContent = PRESETS[preset.value]?.descricao ?? '';
    saidas();
  }

  function preencher(): void {
    preencherCampos();
    json.value = JSON.stringify(cfg, null, 2);
    erro.textContent = '';
  }

  function lerCampos(): void {
    const c = cfg as unknown as Record<string, unknown>;
    for (const [id, k] of numeros) {
      const v = Number($<HTMLInputElement>(id).value);
      if (Number.isFinite(v)) c[k] = v;
    }
    for (const [id, k] of caixas) c[k] = $<HTMLInputElement>(id).checked;
    cfg.modo = $<HTMLSelectElement>('cfgModo').value as Config['modo'];
    for (const t of TRACOS) cfg.personalidadeMedia[t] = Number($<HTMLInputElement>(`cfg_${t}`).value);
    preencher();
  }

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
  document.querySelectorAll('#telaInicial .grade-config input, #telaInicial .grade-config select:not(#cfgPreset)').forEach((el) => el.addEventListener('input', lerCampos));

  $('btnComecar').addEventListener('click', () => {
    try {
      const final = { ...criarConfig('padrao'), ...(JSON.parse(json.value) as Config) };
      if (final.populacaoInicial > final.populacaoMaxima) throw new Error('A população inicial passa do máximo permitido.');
      if (final.populacaoInicial < 2) throw new Error('Coloque pelo menos 2 pessoas.');
      $('telaInicial').classList.add('escondido');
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
      $('telaInicial').classList.add('escondido');
    } catch (err) {
      erro.textContent = 'Não consegui abrir esse arquivo: ' + (err as Error).message;
    }
    (e.target as HTMLInputElement).value = '';
  });

  preset.value = 'padrao';
  preencher();
  return { mostrar: () => $('telaInicial').classList.remove('escondido') };
}
