# 0015 — Modo Cidade (Era Moderna)

**Data:** 2026-12-06
**Status:** decidido

## Contexto
Lucas quer simular situações dos dias de hoje em cidades: "pense em tudo e faça".

## Decisão
1. **Mesmo mundo, outro modo:** `Mundo` ganhou `cidade` (opcional). No modo Cidade:
   - não há arbustos nem animais;
   - o terreno tem um platô plano para a cidade;
   - cada pessoa ganha `cid`, com casa, trabalho, salário, escola, religião, carro, rota, doença, prisão, voto…
   - continuam iguais: emoções, personalidade, conversas, idiomas, família, nascimentos, mortes, registros e avisos.
2. **Cidade gerada pela seed:** malha de ruas, zonas (centro/anel/subúrbio/indústria), serviços e comércio na proporção da população. O tamanho é automático.
3. **Rotina por agenda:** primeiro as obrigações (doença, trabalho, escola, sono), depois o tempo livre por notas de personalidade e emoções.
4. **Andar pelas ruas:** rotas em "L/U" pela malha, calçada para quem anda e faixa para quem dirige. O desenho segue a rota entre os ticks, para ninguém atravessar prédios nas esquinas.
5. **Sistemas:**
   - economia (salário, aluguel, despejo, negócios, falência, abertura, gastos do dia a dia);
   - crime e polícia;
   - incêndio e bombeiros;
   - saúde, epidemia e hospital;
   - política (eleição, aprovação, corrupção, impeachment, protestos).
6. **Idiomas reais** (pt, en, es, fr) com tabelas de frases na mesma ordem das frases inventadas, assim a tradução sempre bate.
7. **Visual:** janelas desenhadas por shader (acendem à noite), tudo em InstancedMesh, carros = pessoas indo de carro, placas com os nomes dos lugares.
8. **Ritmo:** em 1x, 1 dia = 8 minutos no modo Cidade, porque o dia tem muito mais coisa acontecendo.

## Por quê
- Reaproveitar o "cérebro" das pessoas (emoções + personalidade) deixa a cidade coerente com a Gênese, e os mesmos experimentos podem ser comparados.
- Agenda com obrigações + notas é como as pessoas vivem de verdade: rotina com escolhas no tempo livre.

## Consequências
- **Novos arquivos:**
  - `simulacao/cidade.ts` (geração, população, rotas);
  - `simulacao/vidaCidade.ts` (rotina e sistemas);
  - `simulacao/idiomasReais.ts`;
  - `visual/cidadeVisual.ts`;
  - `visual/posicao.ts`.
- **Save versão 4**, agora com a cidade. O determinismo após carregar foi testado.
- Doc: [19-cidades.md](../19-cidades.md).
