# 08: Configurações, tempo e desempenho

## Tudo é configurável

Decidido em 2026-12-05 ([decisão 0007](decisoes/0007-tempo-configuracao-desempenho.md)): **toda opção do jogo pode ser customizada**, para fazermos testes.

- Todos os números de regras (fome por dia, chance de roubo, taxa de mutação, velocidade das descobertas…) ficam em **arquivos de configuração**, não escondidos no código.
- **Presets** (configurações salvas) para testes rápidos, por exemplo: `padrao`, `povo-agressivo`, `mundo-sem-ferro`, `cidade-sem-policia`.
- Cada simulação salva junto a **seed + configuração usada**, para dar para repetir.

## Tempo

| Item | Valor |
|---|---|
| Velocidade normal (1x) | **1 dia do jogo = 30 segundos** |
| Velocidades | 1x, 2x, 3x, 4x, 5x, 10x, 15x, 20x, 25x (lista configurável) |
| Pausa | sim |

### ⚠️ Conta importante (em discussão)

Com 365 dias por ano:
- 1 ano em 1x = 365 × 30 s ≈ **3 horas**
- 1 ano em 25x ≈ **7 minutos**
- 100 anos em 25x ≈ **12 horas**

Do zero até a era moderna são milhares de anos. Opções em discussão:
1. Velocidades maiores (100x, 500x, "máximo")
2. Ano do jogo mais curto (ex.: 4 estações de 10 dias = 40 dias por ano)
3. Modo Laboratório sem gráfico (roda séculos em minutos)
4. Combinação dos anteriores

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

> Meta: medir de verdade na Fase 1 e atualizar esta tabela.
