# Society Simulator

Um simulador 3D de sociedade no estilo *god simulator*: você configura o mundo, aperta play e assiste a uma sociedade nascer, crescer, criar regras, instituições e cidades sozinha.

> **Foco do projeto:** a **sociedade**. O visual 3D é a janela para ver a simulação; o coração é o comportamento das pessoas e das instituições que elas criam.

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
└── tools/               ← scripts de ajuda (rodar simulações em lote etc.)
```

## Status

🟡 **Fase 0: Fundação.** Documentação e estrutura prontas. Código ainda não começou.
