# 06: Modelos 3D

## Estratégia

1. **Agora (Fases 1–5):** formas simples criadas no código (cubos, cones, esferas low-poly). Rápido para testar.
2. **Depois:** trocar por modelos feitos no **Blender** ou baixados da internet.

Como a simulação é separada do visual, trocar os modelos **não quebra nada** do comportamento.

## Formato padrão: `.glb`

- É o "JPG dos modelos 3D": um arquivo só com forma, cores, texturas e animações.
- No Blender: `File → Export → glTF 2.0` → escolher **`.glb`**.
- Three.js lê `.glb` nativamente.

## Regras para os modelos

| Regra | Por quê |
|---|---|
| Low-poly (poucos polígonos) | milhares de pessoas na tela sem travar |
| Escala: 1 unidade = 1 metro | tudo fica proporcional |
| Pessoa ≈ 1,7 de altura, "frente" olhando para **-Z** | o código gira o modelo certo |
| Nome em minúsculas sem espaço: `casa_madeira.glb` | evita erro em caminhos |
| Animações com nomes padrão: `andar`, `parado`, `trabalhar`, `dormir` | o código encontra pelo nome |

## Organização

```
assets/modelos/
├── pessoas/
├── animais/
├── construcoes/
├── natureza/
└── LICENCAS.md   ← de onde veio cada modelo e qual a licença
```

## Modelos da internet: cuidado com licença

Usar só modelos com licença que permita uso no jogo. **Anotar sempre em `assets/modelos/LICENCAS.md`.**

| Licença | Pode usar? |
|---|---|
| CC0 (domínio público) | ✅ livre, sem precisar dar crédito |
| CC-BY | ✅ precisa dar crédito ao autor |
| CC-BY-NC | ⚠️ só se o jogo nunca for vendido |
| Sem licença clara | ❌ não usar |

Fontes conhecidas de modelos low-poly gratuitos: Kenney, Quaternius, Poly Pizza. **Sempre confirmar a licença na página de cada modelo.**
