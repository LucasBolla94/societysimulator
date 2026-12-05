# 09: Modo Laboratório

## O problema que ele resolve

Os anos do jogo são **normais** (365 dias) e, em 1x, **1 dia = 2 minutos** (desde a v0.3; configurável). Então:

| Velocidade | 1 ano leva | 100 anos levam |
|---|---|---|
| 0.25x (câmera lenta) | ~49 horas | — |
| 1x | ~12 horas | ~51 dias |
| 25x | ~29 minutos | ~2 dias |
| 500x (máximo) | ~1,5 minuto | ~2,4 horas* |

\* se o computador aguentar (ver [08](08-configuracoes-e-desempenho.md)).

Para ver **séculos** de história, assistir com gráfico não basta. Aí entra o Laboratório.

## A ideia (exemplo do dia a dia)

Pense num **jogo de futebol**:
- **Assistir ao vivo** = modo normal. Você vê cada jogada, mas leva 90 minutos.
- **Ver só o placar e os melhores momentos** = Laboratório. O jogo acontece inteiro do mesmo jeito, mas você recebe o resultado em segundos.

No Laboratório a simulação roda **as mesmas regras**, só que **sem desenhar nada na tela**. Desenhar o 3D é o que mais gasta tempo, então sem ele tudo fica muito mais rápido.

## Os 3 jeitos de usar

### 1. ⏩ "Avançar" dentro do jogo (a mistura)
Na barra de baixo: escolha **"Avançar 10 anos"** → clique **Ir**.
- O jogo para de desenhar, roda os 10 anos o mais rápido possível e mostra uma barra de progresso.
- Quando termina, você volta a **assistir ao vivo** no ponto novo.
- O gráfico e a história mostram tudo o que aconteceu enquanto você "pulou".

**É a mistura:** pula as partes chatas e assiste às partes interessantes.

### 2. Laboratório pelo terminal (experimentos)
Roda sem abrir janela nenhuma e salva os resultados em planilha (CSV, abre no Excel):

```bash
npm run lab                                   # 20 anos, configuração padrão
npm run lab -- --anos 100 --seed 7            # 100 anos, mundo número 7
npm run lab -- --preset agressivo --anos 50   # povo agressivo
npm run lab -- --comparar padrao,agressivo --anos 30 --repeticoes 3
```

O último exemplo é um **experimento de verdade**: roda 3 mundos de cada tipo e compara. Responde perguntas como *"povo agressivo sobrevive menos?"*.

Os resultados vão para a pasta `resultados/`.

### 3. Comparação lado a lado (Fase 5, futuro)
Escolher dois cenários na interface e ver os gráficos sobrepostos.

## Por que funciona: seed

O mesmo **seed** + a mesma configuração = **exatamente a mesma história**. Então dá para:
1. Rodar o mundo 42 até o ano 200 no Laboratório.
2. Ver na história que "no ano 137 houve uma grande fome".
3. Rodar de novo, avançar até o ano 135 e **assistir** a grande fome acontecer ao vivo.

## Limites atuais (versão 0.1)
- O Laboratório usa 1 núcleo do processador. Usar vários núcleos está previsto ([backlog](ideias/backlog.md)).
- Ainda não salva/carrega um mundo no meio do caminho (Fase 5).
