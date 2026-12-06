# 10: Como rodar o jogo

## Jeito fácil: só jogar
Dois cliques no atalho **Society Simulator** na área de trabalho, ou em **`JOGAR`** dentro da pasta do projeto (os dois abrem `dist/index.html`). Ele abre no navegador (Chrome ou Edge) e roda direto, sem instalar nada.

> Dica: rode o notebook **na tomada** e, se possível, use o Chrome com a placa de vídeo dedicada (RTX).

## Jeito desenvolvedor (para mudar o código)

Precisa do **Node.js** instalado (versão 20 ou mais nova).

```bash
# 1. Na pasta do projeto, instalar as dependências (só a primeira vez)
npm install

# 2. Abrir em modo desenvolvimento (atualiza sozinho quando o código muda)
npm run dev
#    → abre http://localhost:5173 no navegador

# 3. Gerar a versão final em arquivo único (dist/index.html)
npm run build

# 4. Modo Laboratório (sem gráfico, ver docs/09)
npm run lab -- --anos 50

# 5. Experimento do tsunami sem gráfico (~8 min): relatório no fim
npm run lab -- --preset cidade_tsunami --anos 53 --seed 42
```

## Controles
| Ação | Como |
|---|---|
| Mover a câmera | **W A S D** (ou setas) · arrastar com o botão esquerdo |
| Girar | arrastar com o botão direito |
| Zoom | rodinha do mouse |
| Pausar / continuar | barra de **espaço** ou ⏸ |
| Velocidade | teclas **1** (1x) **2** (5x) **3** (25x) **4** (100x) **5** (500x); **🐢 −** / **+ 🐇** (ou **−** e **+**) passam por todas, inclusive a câmera lenta 0.1x–0.5x |
| Menu (novo mundo, salvar, carregar, exportar, ajuda) | **☰ Menu** ou tecla **M** |
| Ajuda e atalhos | tecla **?** |
| Ferramentas | teclas **6** (ver) **7** (meteoro) **8** (comida) **9** (emoção); **Esc** volta para ver |
| Ir para um lugar | clicar ou arrastar no **🗺️ mini-mapa** |
| Ir até um acontecimento | clicar num ponto da **linha do tempo** (embaixo) ou numa linha da **📜 História** |
| Esconder um painel | botão **◀ / ▶** do lado dele; clicar no título de uma caixa fecha só ela |
| Ver uma pessoa | ferramenta 🔍 e clicar nela |
| Ver um prédio (cidade) | ferramenta 🔍 e clicar no prédio: dono, caixa, funcionários, moradores, quem está lá dentro |
| Ferramentas da cidade | 🔥 Incêndio, 🦠 Vírus, 📉 Crise, 🗳️ Eleição (só aparecem no modo Cidade) |
| Meteoro / chuva de comida | escolher a ferramenta e clicar no mapa |
| Pular tempo | ⏩ Avançar N anos/dias → Ir |
| Esconder a interface (modo limpo para gravar no OBS) | tecla **H** |
| Seguir a pessoa selecionada com a câmera | tecla **F** |
| Acompanhar personagem / família | ficha → **⭐ Acompanhar** / **⭐ + família** |
| Exportar histórias para IA | lista ⭐ → **📤 Exportar histórias** |
| Formato do vídeo | seletor **Tela cheia / 16:9 / 9:16 / 1:1** |
| Gravar vídeo | **⏺ Gravar** (de novo para parar; o arquivo é baixado) |
| Onda de emoção (experimentos) | ferramenta **✨** + escolher a emoção + clicar no mapa |
| O que aparece na tela | **👁️** (balões, emoções, nomes, legenda) |
| Salvar mundo / carregar | **☰ Menu → Salvar / Carregar** · **📂 Carregar mundo salvo** na tela inicial |
| Mudar as cores | 🎨 Cores (sexo, idade, fome, o que está fazendo, cada traço de personalidade) |
