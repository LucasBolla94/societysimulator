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

## Versão 0.2 ✅ (decisões 0009–0012)
- [x] Vacas e ovelhas selvagens em rebanhos + pasto que acaba e cresce
- [x] **Domesticação** como descoberta (cercados, leite, abate, roubo de gado)
- [x] 6 **emoções** com base científica + **reações em cadeia**
- [x] **Relações** entre pessoas (afeto, rancor, fofoca, perdão, traição, separação, luto)
- [x] **Idiomas** por povo, que mudam com o tempo; conversas com balões; aprender idiomas
- [x] **⭐ Acompanhar** personagens e famílias: avisos com pausa de 30 s, diário, biografia, árvore, exportar para IA
- [x] Pessoas em 3D por partes com andar animado, aparência herdada
- [x] Gravar vídeo no jogo, formatos 16:9 / 9:16 / 1:1, modo limpo (H), salvar/carregar mundos
- [ ] Medir desempenho no PC do Lucas
- [ ] Simulação em vários núcleos (Web Worker)

## Versão 0.3 ✅ (decisão 0013)
- [x] Tempo mais lento: 1 dia = 2 min em 1x; câmera lenta 0.1x / 0.25x / 0.5x; pessoas andam mais devagar
- [x] Recursos: árvores (crescem de novo), pedreiras, barreiros, palha do pasto, couro
- [x] **Construções:** tenda, cabana, casa de barro, casa de pedra, fogueira, depósito, celeiro
- [x] Canteiro de obra único com andaime que sobe → vira a construção pronta
- [x] Famílias constroem a própria casa; o grupo constrói fogueira e celeiro; casas viram ruína quando abandonadas
- [x] Descobertas de técnicas: adobe (barro) e alvenaria (pedra)
- [x] Dormir em casa, estoque de comida da casa e do celeiro, reunião em volta da fogueira à noite
- [x] Interface nova: tela inicial em abas, menu ☰, painéis recolhíveis, botões com nome + dicas, mini-mapa, linha do tempo clicável, cursores, ajuda (?)
- [ ] Modelos do Blender para as construções

## Versão 0.4 ✅ (decisão 0014)
- [x] Câmera com W A S D, espaço pausa, 1–5 mudam a velocidade
- [x] Casas com limite de moradores e **ampliações** (quarto novo custa materiais)
- [x] Sobrenomes; lista ⭐ agrupada por povo e família, com o papel de cada um
- [x] Obras subindo de baixo para cima, casas mais detalhadas, animação de trabalho e cargas com formato
- [x] Economia: guardar materiais, comida que estraga, conservar, **troca** e **moeda (conchas)**, preços e inflação
- [x] Barras de rolagem bonitas

## Versão 0.5 ✅ — Modo Cidade (decisão 0015)
- [x] Cidade gerada pela seed: ruas com nome, casas, prédios, comércio, escritórios, fábricas, serviços, parques
- [x] Famílias com casa/apartamento, profissões, salários, escolaridade, religião, carro, idiomas reais e imigrantes
- [x] Rotina: trabalho por turnos, escola, almoço, compras, bar, parque, igreja, visitas, dormir
- [x] Economia: salário, aluguel, despejo, negócios que abrem e quebram, desemprego, serviço público
- [x] Crime e polícia (patrulha, viatura, prisão), incêndios e bombeiros (resgates), doenças, epidemia e hospital
- [x] Política: eleições com campanha, aprovação, corrupção, impeachment e protestos
- [x] Visual: prédios com janelas que acendem à noite, lojas com toldo, carros, viaturas, caminhões de bombeiro, fogo, placas
- [x] Ficha de prédio (dono, caixa, funcionários, moradores, quem está lá dentro)

## Versão 0.6 ✅ — Experimento: tsunami anunciado (decisão 0016)
- [x] Cidade na costa (praia a leste, morro a oeste) e preset de 500 pessoas com ano de 60 dias
- [x] "Alerta" de cada pessoa: confiança na ciência, desconto do futuro, esquecimento, notícias, céticos, conversas (Deffuant), escola e família
- [x] Decisões livres: mudar de bairro, ir embora, protestar, votar, fugir no alarme
- [x] Plataforma "Proteger do Tsunami", candidato ativista, verba e plano de obras do prefeito
- [x] Obras: sirenes, treinos de evacuação, muro de contenção, realocação (e verticalização)
- [x] A onda em 3D, área de risco no chão, relatório final, cor "medo do tsunami", gráfico
- [x] Correções: eleições com vários candidatos, bebês em anos curtos, empregos crescendo, ajuda após desastres

## Depois da 0.6: épocas e experimentos ⬜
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
