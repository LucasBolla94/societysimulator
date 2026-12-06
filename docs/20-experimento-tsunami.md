# 20 · Experimento: tsunami anunciado

> **A pergunta:** se uma cidade souber, com 50 anos de antecedência, que um tsunami vai chegar, ela se prepara?
> Ninguém controla o povo: eles acreditam (ou não), votam em quem quiserem, mudam de bairro ou vão embora.
> O prefeito eleito decide se gasta (ou não) com proteção.

Como rodar: na tela inicial escolha o preset **🌊 Experimento: tsunami em 50 anos** e clique em Começar.
No laboratório (sem gráfico):

```bash
npx tsx tools/laboratorio.ts --preset cidade_tsunami --anos 53 --seed 42
```

## O cenário

| Item | Valor padrão | Onde muda |
|---|---|---|
| População | 500 pessoas | aba Início |
| Anos até a onda | 50 | aba 🏙️ Cidade → "Daqui a quantos anos" |
| Altura prevista | 12 m (a real varia de −22% a +25%: ninguém sabe o valor exato) | "Altura prevista da onda" |
| Certeza dos cientistas | 70% | "Certeza dos cientistas" |
| Duração do ano | **60 dias** (para 50 anos caberem em poucos minutos) | aba Mundo → "Dias por ano" |
| Nome da cidade | Porto Esperança | aba Cidade |

A cidade fica **na costa**: mar e praia a leste, **morro** a oeste (o lugar seguro).
A **faixa vermelha** no chão mostra até onde os cientistas acham que a água pode chegar.

## O que cada pessoa pensa: o "alerta" (0–100)

Cada pessoa tem um número de **alerta**: quanto acredita no aviso e se preocupa. Ele depende de:

1. **Confiança na ciência:** escolaridade, abertura a ideias novas, responsabilidade, a certeza dos cientistas e o "jeito" de cada um (história de vida).
2. **Desconto do futuro:** perigo distante parece pequeno. Quem é responsável e confia na ciência pensa mais longe (horizonte maior).
3. **Esquecimento:** sem notícias, o medo volta devagar ao "normal" da pessoa.
4. **Notícias:**
   - relatórios científicos a cada 10 anos (e a cada 2 no final), cada vez mais precisos;
   - pequenos tremores;
   - tsunamis em outros países;
   - **céticos** que viralizam dizendo que "é invenção para cobrar imposto".
5. **Conversas:** a opinião passa de pessoa para pessoa, com o **modelo de confiança limitada (Deffuant)**: a gente só se deixa influenciar por quem não pensa tão diferente. Por isso a cidade forma *grupos de opinião* em vez de todo mundo concordar.
6. **Escola e família:** crianças aprendem na escola (mais se a prefeitura investe em treinos), e bebês herdam o jeito de pensar da casa.
7. **Proteção sentida:** ver o muro pronto e as sirenes acalma (o medo diminui).

**Cor "Medo do tsunami"** (menu Cores): azul = acha bobagem, verde = um pouco preocupado, vermelho = com muito medo.

## O que as pessoas podem fazer (livremente)

| Decisão | Quem faz | Quando |
|---|---|---|
| Mudar para longe do mar | família com alerta > 62, morando na área de risco, com dinheiro para a mudança | de vez em quando; mais perto da data, mais vezes |
| Ir embora da cidade | família com alerta > 82 e mais de R$ 25 mil (o prefeito não sai) | raro; menos se a cidade já se protegeu |
| Protestar | o povo, se o medo médio passa de 58 e o prefeito gasta menos de 25% | aos sábados, na Praça Central |
| Votar | todo mundo com 16 anos ou mais | a cada 4 anos |
| Fugir na hora do alarme | cada um decide na hora (alerta, treino, sirene, se está dormindo) | quando o alarme toca |

## A política

- A cada eleição, os candidatos aparecem naturalmente: a pessoa mais preocupada pode se candidatar pela plataforma **"Proteger do Tsunami"** como ativista. Assim o eleitor sempre tem uma escolha real.
- O voto mistura tudo: dinheiro, emprego, segurança, simpatia e o medo do tsunami. Quem tem medo vota em quem também tem.
- O prefeito eleito define **quanto da verba livre vai para a proteção (0–95%)**. Isso depende:
  - do medo dele próprio;
  - da opinião do povo (quem é mais amável escuta mais);
  - da plataforma: quem prometeu "Menos Impostos" corta gastos.
- Ele também define a ordem das obras pelo seu jeito: quem é responsável prioriza o muro, e quem é amável prioriza mudar as famílias.
- Uma vez por ano ele revisa a verba, e o povo cobra com protestos e com a aprovação.

## As obras

| Obra | Custo (500 pessoas) | Efeito |
|---|---|---|
| 🚨 Sirenes | R$ 30 mil | alarme 60 minutos antes (sem sirene: só 20, quando o mar recua) |
| 🏃 Treinos de evacuação | R$ 4 mil por mês | até 100% de preparo; sem verba vai sendo esquecido |
| 🧱 Muro de contenção | R$ 750 mil por metro (no máximo 1,5 m por ano) + manutenção | a água só passa se a onda for mais alta que o muro |
| 🏠 Realocação | R$ 22 mil por família (+R$ 40 mil se precisar aumentar um prédio do lado seguro) | ninguém morando onde a água chega |

O dinheiro das obras vai para as empresas da cidade (gera emprego).

## A hora H

1. **Alarme:** cada pessoa decide se foge.
   - A chance cresce com a sirene, o treino e o medo dela; diminui se está dormindo e não há sirene.
   - Pais levam os filhos pequenos.
   - Quem não chegaria ao morro a tempo sobe num **prédio alto** (evacuação vertical), mas só se teve treino ou é muito responsável.
2. **A onda:**
   - A altura que passa = altura real − muro.
   - Quanto mais alta, mais longe ela entra (até ~70% da cidade numa onda de 14 m sem muro).
   - Ela avança em 30 minutos, em três faixas.
3. **Quem sobrevive:**

   | Onde a pessoa está | Chance de sobreviver |
   |---|---|
   | Prédio de 5+ andares | 95% |
   | Prédio de 3–4 andares | 45–80% |
   | Casa | 20–65% |
   | Na rua | 10–70% (depende da profundidade) |

   De carro, a chance cai pela metade. Crianças e idosos têm menos chance.
4. **Prédios:** casas caem com 2 m de água, prédios médios com 5 m, altos com 10 m.
5. **Depois:**
   - ajuda de fora (dinheiro e comida por 4 meses);
   - mercados, padarias e hospital reconstruídos primeiro;
   - a cidade continua.

O **relatório** aparece no painel 🌊 e no fim do laboratório:
- a onda real;
- o muro;
- quem fugiu, quem se mudou e quem foi embora;
- mortos e prédios destruídos;
- o gasto total;
- a lista de prefeitos e o quanto cada um investiu;
- o medo médio ano a ano.

## Resultados de referência (seeds 42 e 7)

Veja a seção "Resultados" no diário da sessão [2026-12-06](sessoes/2026-12-06.md). Os números mudam com a seed: é exatamente isso que o experimento mede.

## Limites (honestidade)

- É um modelo simplificado: escalas de custo, alcance da água e chances de sobreviver foram escolhidas para serem **plausíveis**, não medidas de uma cidade real.
- A física da onda é simplificada: ela não contorna prédios e não há ondas secundárias.
- O ano de 60 dias acelera o tempo: as pessoas envelhecem e têm filhos no ritmo de anos, mas a rotina diária é a mesma.
- Use o experimento para comparar **cenários** (mais certeza, menos anos, outra seed…), não para prever o mundo real.
