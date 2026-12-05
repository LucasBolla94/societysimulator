# 01: Roadmap

Construímos em fases. **Cada fase termina com algo que roda e dá para brincar.** Não pulamos fase.

Legenda: ✅ feito · 🟡 em andamento · ⬜ não começou

---

## Fase 0: Fundação ✅
- [x] Pasta do projeto e estrutura organizada
- [x] Documentação da ideia (visão, pessoas, sociedade, modos, arquitetura)
- [x] Git iniciado
- [x] Conectar ao repositório remoto: github.com/LucasBolla94/societysimulator
- [x] Projeto de código criado (Vite + TypeScript + Three.js)

## Fase 1: Mundo vivo 🟡 (versão 0.1 entregue)
Objetivo: um mundo 3D onde pessoas e animais vivem e morrem sozinhos.
- [x] Ilha low-poly com terreno, água, árvores e arbustos com frutas
- [x] Animais: coelhos (se multiplicam) e lobos (caçam coelhos; com muita fome atacam pessoas sozinhas)
- [x] Pessoas com **necessidades** (fome, energia, saúde, social) e **personalidade** Big Five
- [x] Decisão por notas (Utility AI): comer, caçar, dormir, conversar, passear, fugir
- [x] Personalidade muda o comportamento: curiosos exploram mais, responsáveis guardam comida, amáveis dividem comida, extrovertidos socializam e formam casais, instáveis fogem antes
- [x] Casais, gravidez, nascimento, envelhecimento e morte; filhos herdam personalidade e velocidade dos pais com mutação
- [x] Memórias (eventos marcantes) e lembrança de onde achou comida
- [x] Painel: números, gráficos (população, animais, fome/felicidade, personalidade média, nascimentos/mortes) e história
- [x] Velocidades de 1x a 500x, pausa, ciclo de dia e noite
- [x] Poderes de deus: ☄️ meteoro e 🍎 chuva de comida
- [x] Clicar numa pessoa → ficha completa; seguir com a câmera
- [x] Cores por sexo, idade, fome, atividade ou traço de personalidade
- [x] Tela de configuração com presets + editor de TODAS as configurações
- [x] **Modo Laboratório** (terminal) e **⏩ Avançar** (dentro do jogo)
- [ ] Medir desempenho no PC do Lucas
- [ ] Empacotar como programa de Windows (Electron/Tauri)
- [ ] Simulação em vários núcleos (Web Worker)

## Mudanças pedidas para a próxima versão (decisão 0009) ⬜
- Trocar coelhos e lobos por **vacas e ovelhas selvagens**
- **Emoções:** felicidade, raiva, curiosidade (e outras a decidir)
- **Domesticação** como primeira grande descoberta
- Primeira versão de **conversas** e **idiomas**
- Primeiras ferramentas para **gravar** (modo limpo, câmeras)
- **Cenários** salvos em arquivo
- **Reações em cadeia** (emoção + personalidade → reação)
- **⭐ Acompanhar personagens e famílias**: biografia, árvore genealógica, avisos
- Gravação pelo jogo + modo limpo para o OBS, formatos 16:9 / 9:16 / 1:1, balões de fala
- Salvar e carregar mundos (para gravar em dias diferentes)
- Ordem aprovada (decisão 0011): 1) vacas e ovelhas + domesticação → 2) emoções + reações → 3) ⭐ personagens + biografia + árvore → 4) balões de conversa → 5) modo limpo + gravar + salvar mundo

## Depois da 0.2: épocas e experimentos ⬜
- Gerador de **cidades aleatórias por época** (pré-história → moderna) ([15](15-cidades-e-epocas.md))
- **Ferramentas de experimento**: controle × teste, repetições, medidores sociais, "injetar" pessoa ([14](14-psicologia-e-experimentos.md))
- Cenários prontos de teorias clássicas (Caverna dos Ladrões, Tragédia dos Comuns…)

## Fase 2: Vínculos e vilas ⬜
- Relações: amizade, inimizade, casal, família
- Memória: pessoas lembram quem as ajudou ou prejudicou
- Recursos: madeira, pedra, comida estocada, minérios reais
- Primeiras descobertas (fogo, ferramentas, cerâmica) com ciência real
- Família: casamento, separação
- Construção de casas → surgimento de vilas
- Primeiras profissões: coletor, caçador, lenhador, construtor

## Fase 3: Sociedade e regras ⬜ ← **coração do jogo**
- Conflitos: roubo, briga, disputa por território
- **Normas → leis**: a sociedade cria regras em resposta a problemas
- Liderança: surgimento de líderes (chefe → conselho → governo)
- Instituições emergentes: guarda/polícia, juiz, curandeiro/médico, bombeiros
- Religiões: católica, evangélica, budista e religiões novas criadas pelas pessoas
- Corrupção dentro das instituições
- Mudança de governo: por meios legais ou revolução
- Linha do tempo de eventos históricos

## Fase 4: Cidades e Era Moderna ⬜
- Vilas crescem e viram cidades (ruas, bairros, prédios)
- Economia: escambo → objeto de valor → moeda (inventados por eles); comércio, empregos, impostos
- **Modo Era Moderna**: começar numa cidade pronta com instituições já existentes
- Mais poderes de deus: seca, doença, incêndio, bênção, crise econômica
- Várias sociedades no mesmo mapa: comércio, alianças, guerras

## Fase 5: Laboratório de simulações ⬜
- Rodar simulações em lote sem gráfico (muito rápido)
- Comparar cenários lado a lado ("com polícia" vs "sem polícia")
- Exportar resultados (CSV/gráficos)
- Salvar e carregar mundos

## Fase 6: Visual de verdade ⬜
- Trocar formas simples por modelos do Blender ou da internet
- Animações (andar, trabalhar, dormir)
- Dia e noite, clima

> O visual melhora aos poucos em todas as fases, mas a Fase 6 é quando ele vira prioridade.
