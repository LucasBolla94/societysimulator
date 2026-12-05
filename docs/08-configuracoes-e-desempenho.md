# 08: Configurações, tempo e desempenho

## Tudo é configurável

Decidido em 2026-12-05 ([decisão 0007](decisoes/0007-tempo-configuracao-desempenho.md)): **toda opção do jogo pode ser customizada**, para fazermos testes.

- Todos os números de regras (fome por dia, chance de roubo, taxa de mutação, velocidade das descobertas…) ficam em **arquivos de configuração**, não escondidos no código.
- **Presets** (configurações salvas) para testes rápidos, por exemplo: `padrao`, `povo-agressivo`, `mundo-sem-ferro`, `cidade-sem-policia`.
- Cada simulação salva junto a **seed + configuração usada**, para dar para repetir.

## Tempo

| Item | Valor |
|---|---|
| Velocidade normal (1x) | **1 dia do jogo = 2 minutos** (v0.3; configurável na tela inicial). Câmera lenta: 0.1x, 0.25x, 0.5x |
| Velocidades | 1x–5x, 10x, 15x, 20x, 25x, 50x, 75x, 100x e de 50 em 50 até **500x** (lista configurável) |
| Pausa | sim |

### Anos normais + Laboratório

Decidido: os anos têm **365 dias**. Para ver séculos, usamos o **Modo Laboratório** e o botão **⏩ Avançar** ([09-modo-laboratorio.md](09-modo-laboratorio.md)).

## Máquina de referência (PC do Lucas)

| Peça | Modelo |
|---|---|
| Notebook | ASUS TUF Gaming A15 (FA507NU) |
| Processador | AMD Ryzen 7 7735HS: 8 núcleos / 16 threads |
| Memória | 16 GB |
| Placa de vídeo | NVIDIA GeForce RTX 4050 Laptop (dedicada) + AMD Radeon integrada |
| Sistema | Windows 11 Home |

### Capacidade estimada (a confirmar com testes reais)

| Situação | Pessoas | Observação |
|---|---|---|
| ✅ Confortável | **até ~2.000–3.000** | IA completa (personalidade, memória, relações), 60 fps |
| 🟡 Possível | **~5.000–10.000** | com otimizações: pessoas longe da câmera "pensam" com menos frequência, simulação dividida em vários núcleos |
| 🧪 Laboratório (sem gráfico) | **10.000+** | o limite vira a memória e o tempo de espera |

**Por quê:** a placa de vídeo (RTX 4050) desenha dezenas de milhares de bonecos low-poly sem problema. O gargalo é o **processador**, porque cada pessoa pensa a cada tick. Por isso a arquitetura já separa a simulação do visual e vai usar vários núcleos.

### Cuidados nesse notebook
- Rodar **na tomada** (na bateria o notebook reduz a potência).
- Garantir que o jogo use a **RTX 4050** e não a placa integrada (o app vai pedir "alto desempenho").
- No momento da medição havia só ~2,6 GB de memória livre: fechar programas pesados ajuda.

### Primeira medição (versão 0.1, servidor de testes, 1 núcleo)

| Situação | Resultado |
|---|---|
| 2.000 pessoas + ~4.000 coelhos, sem gráfico | ~6 dias de jogo por segundo ≈ **185x** |
| 300 pessoas (preset Vila pequena) | bem mais rápido |

O PC do Lucas deve ser mais rápido que o servidor de testes. Se a velocidade escolhida passar do limite, o jogo mostra **⚠️ real: Nx**. Próximo passo de desempenho: simulação em vários núcleos (Web Worker).

### Versão 0.2 (mais coisas por pessoa: emoções, relações, idiomas, conversas)

| Situação (sem gráfico, servidor de testes) | Resultado |
|---|---|
| 2.000 pessoas + ~1.000 animais | ~3,8 dias de jogo por segundo ≈ **115x** |
| 300 pessoas (Vila pequena) | ~20 dias por segundo ≈ **600x** |

Com o gráfico ligado, a velocidade real depende também da placa de vídeo. Se passar do limite, o jogo mostra **⚠️ real: Nx**.

> Medir no PC do Lucas e atualizar esta tabela.
