# 02: Arquitetura

## A ideia principal: cérebro separado dos olhos

O código é dividido em duas partes que **não se misturam**:

| Parte | Pasta | O que faz | Analogia |
|---|---|---|---|
| **Simulação** | `src/simulacao/` | Regras, pessoas, decisões, sociedade. Só números e lógica. **Não sabe que existe gráfico.** | O jogo de futebol acontecendo |
| **Visual** | `src/visual/` | Lê o estado da simulação e desenha em 3D | A câmera da TV filmando o jogo |
| **Interface** | `src/interface/` | Painéis, botões, gráficos, poderes de deus | O placar e o controle remoto |

**Por que isso importa?**
- Podemos rodar a simulação **sem gráfico**, milhares de vezes mais rápido. Ideal para "fazer simulações" e comparar cenários (Fase 5).
- Podemos trocar o visual (formas simples → modelos do Blender) sem quebrar as regras.
- Fica mais fácil achar bugs: se uma pessoa faz algo estranho, o problema está na simulação; se ela aparece no lugar errado, está no visual.

## Como a simulação anda: "ticks"

A simulação avança em passos chamados **ticks** (como os quadros de um filme). Em cada tick:

1. Cada pessoa/animal **percebe** o mundo ao redor (comida perto? inimigo perto?)
2. **Decide** o que fazer (baseado em necessidades + personalidade + memória)
3. **Age** (anda, come, trabalha, conversa…)
4. O mundo **atualiza** (plantas crescem, tempo passa, eventos acontecem)
5. A **sociedade avalia** (houve muitos roubos? alguém propõe uma regra?)

Velocidade 5x = mais ticks por segundo. Pausa = zero ticks.

## Seed (semente)

Todo mundo é gerado a partir de um número chamado **seed**. Mesma seed + mesmas configurações = mesma história. Isso permite comparar cenários de forma justa: "mesmo mundo, só mudei a agressividade".

## Tecnologias

| Coisa | Escolha | Por quê |
|---|---|---|
| Linguagem | TypeScript | JavaScript com "verificação de erros" antes de rodar; menos bugs |
| 3D | Three.js | Leve, enorme comunidade, lê modelos `.glb` do Blender |
| Ferramenta de projeto | Vite | Abre o jogo no navegador em segundos enquanto desenvolvemos |
| App de desktop | Electron (ou Tauri) | Empacota tudo como programa do Windows. Decidir na Fase 1 |
| Versionamento | Git + GitHub | Histórico de tudo, backup, nunca perdemos código |

Detalhes e o porquê: [decisoes/0001-tecnologia.md](decisoes/0001-tecnologia.md) e [decisoes/0002-simulacao-separada-do-visual.md](decisoes/0002-simulacao-separada-do-visual.md).

## Estrutura prevista do código (vai crescer)

```
src/
├── simulacao/
│   ├── mundo.ts          ← terreno, recursos, tempo
│   ├── pessoa.ts         ← necessidades, personalidade, memória
│   ├── animal.ts
│   ├── decisao.ts        ← como alguém escolhe o que fazer
│   ├── sociedade/        ← normas, leis, instituições, profissões
│   └── configuracao.ts   ← todos os "botões" do jogador
├── visual/
│   ├── cena.ts           ← câmera, luz, terreno 3D
│   └── modelos.ts        ← carrega e posiciona modelos
└── interface/
    ├── painel.ts
    ├── graficos.ts
    └── poderes.ts        ← poderes de deus
```
