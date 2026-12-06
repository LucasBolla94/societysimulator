# Society Simulator

Um simulador 3D de sociedade no estilo *god simulator*: você configura o mundo, aperta play e assiste a uma sociedade nascer, crescer, criar regras, instituições e cidades sozinha.

> **Foco do projeto:** a **sociedade**. O visual 3D é a janela para ver a simulação; o coração é o comportamento das pessoas e das instituições que elas criam.

## ▶ Jogar agora

Dois cliques em **`JOGAR`** (ou em `dist/index.html`). Detalhes em [docs/10-como-rodar.md](docs/10-como-rodar.md).

## Comece por aqui

Toda a ideia do projeto está documentada em [`docs/`](docs/README.md). **Leia antes de mudar qualquer coisa.** É ela que impede a gente de se perder.

| Quero saber… | Leia |
|---|---|
| O que é o projeto e onde queremos chegar | [docs/00-visao.md](docs/00-visao.md) |
| Em que ordem vamos construir | [docs/01-roadmap.md](docs/01-roadmap.md) |
| Como o código é organizado | [docs/02-arquitetura.md](docs/02-arquitetura.md) |
| Como cada pessoa pensa e sente | [docs/03-pessoas-e-personalidade.md](docs/03-pessoas-e-personalidade.md) |
| Como surgem regras, polícia, juízes… | [docs/04-sociedade-e-instituicoes.md](docs/04-sociedade-e-instituicoes.md) |
| Simular do zero ou uma cidade moderna | [docs/05-modos-de-simulacao.md](docs/05-modos-de-simulacao.md) |
| Como usar modelos do Blender ou da internet | [docs/06-modelos-3d.md](docs/06-modelos-3d.md) |
| Como eles descobrem e inventam (ciência real) | [docs/07-ciencia-e-tecnologia.md](docs/07-ciencia-e-tecnologia.md) |
| Configurações, tempo e capacidade do PC | [docs/08-configuracoes-e-desempenho.md](docs/08-configuracoes-e-desempenho.md) |
| Modo Laboratório (séculos em minutos) | [docs/09-modo-laboratorio.md](docs/09-modo-laboratorio.md) |
| Idiomas e conversas | [docs/11-idiomas-e-conversas.md](docs/11-idiomas-e-conversas.md) |
| Cenários e gravação de vídeos | [docs/12-cenarios-e-gravacao.md](docs/12-cenarios-e-gravacao.md) |
| Acompanhar personagens e famílias | [docs/13-personagens-e-historias.md](docs/13-personagens-e-historias.md) |
| Testar teorias de psicologia | [docs/14-psicologia-e-experimentos.md](docs/14-psicologia-e-experimentos.md) |
| Cidades aleatórias por época | [docs/15-cidades-e-epocas.md](docs/15-cidades-e-epocas.md) |
| Como as emoções funcionam (com fontes) | [docs/16-emocoes.md](docs/16-emocoes.md) |
| **Como abrir e jogar** | [docs/10-como-rodar.md](docs/10-como-rodar.md) |
| Por que escolhemos cada coisa | [docs/decisoes/](docs/decisoes/) |
| O que conversamos em cada sessão | [docs/sessoes/](docs/sessoes/) |
| Ideias guardadas para depois | [docs/ideias/backlog.md](docs/ideias/backlog.md) |

## Estrutura de pastas

```
society simulator/
├── README.md            ← você está aqui
├── docs/                ← a "memória" do projeto (ideias, regras, decisões)
│   ├── decisoes/        ← cada decisão importante, com o porquê
│   ├── sessoes/         ← diário: o que discutimos em cada conversa
│   └── ideias/          ← ideias boas que ficam para depois
├── src/                 ← o código
│   ├── simulacao/       ← o "cérebro": regras, pessoas, sociedade (sem gráfico)
│   ├── visual/          ← o 3D que desenha o mundo (Three.js)
│   └── interface/       ← painéis, botões, gráficos, poderes de deus
├── assets/              ← arquivos visuais
│   ├── modelos/         ← modelos 3D (.glb) do Blender ou da internet
│   └── texturas/
├── tools/               ← Modo Laboratório (npm run lab)
├── dist/                ← o jogo pronto em um arquivo só (index.html)
└── resultados/          ← planilhas geradas pelo Laboratório
```

## Status

🟢 **Versão 0.6** jogável — **🌊 Experimento: tsunami anunciado**:
- Preset de 500 pessoas numa cidade na costa: os cientistas avisam que em 50 anos um tsunami vai chegar
- Ninguém é controlado: o povo acredita (ou não), conversa, vota, protesta, muda de bairro ou vai embora
- O prefeito eleito decide se gasta com sirenes, treinos, muro de contenção e realocação
- No dia marcado a onda chega e o painel mostra o relatório do experimento
- Ver [docs/20-experimento-tsunami.md](docs/20-experimento-tsunami.md)

Da versão 0.5 — **🏙️ Modo Cidade (Era Moderna)**:
- Cidades de hoje geradas pela seed: ruas, casas, prédios, lojas, escritórios, fábricas, escola, hospital, polícia, bombeiros, prefeitura, igrejas, parques
- Rotina de verdade: trabalho, escola, compras, bar, igreja, visitas; a pé ou de carro
- Salário, aluguel, despejo, falências, desemprego, crime e polícia, incêndios e bombeiros, epidemias, eleições, corrupção e protestos
- Idiomas reais (português, inglês, espanhol, francês) e imigrantes
- Ver [docs/19-cidades.md](docs/19-cidades.md)

Da versão 0.4:
- **Teclado:** W A S D move a câmera, espaço pausa, 1–5 mudam a velocidade
- **Casas com limite** de moradores e **ampliações** que custam materiais
- **Famílias com sobrenome**, lista ⭐ agrupada por povo e família
- **Economia:** guardar, conservar comida, **troca** e **dinheiro de conchas** (com preços e inflação)
- Obras subindo de baixo para cima, casas mais bonitas, pessoas trabalhando com ferramentas

Da versão 0.3:
- **Tempo mais calmo:** 1 dia = 2 min em 1x, câmera lenta (0.1x, 0.25x, 0.5x) até 500x
- **Construções:** tendas, cabanas, casas de barro e de pedra, fogueiras, depósitos e celeiros. Cada família junta madeira, palha, barro, pedra e couro e constrói a própria casa; o grupo constrói junto
- **Interface nova:** abas, menu ☰, painéis recolhíveis, mini-mapa, linha do tempo, dicas em todos os botões

Da versão 0.2:
- 2.000 pessoas com **personalidade, 6 emoções e relações**; reações em cadeia (roubo, briga, fofoca, perdão, traição, luto, separação)
- **10 povos com idiomas próprios** que mudam com o tempo; conversas em **balões** com tradução; aprender idiomas convivendo
- **Vacas e ovelhas selvagens** que precisam ser **domesticadas** (cercados, leite, abate, roubo de gado)
- **⭐ Acompanhar personagens e famílias**: avisos com pausa, biografia, árvore, **exportar histórias para IA**
- **Gravar vídeo** (16:9, 9:16, 1:1), **salvar/carregar mundos**, Modo Laboratório
