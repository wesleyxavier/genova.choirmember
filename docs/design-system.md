---
name: "Kit de Ensaio IPB — Alvorada Arcade (Tons Suaves)"
description: "Design system arcade retrô em tons apagados para o Kit de Ensaio do Coral da IPB do Jardim Alvorada: fundo terracota fosco, cartões claros, verde IPB sálvia, dourado fosco e piano roll escuro."
---

## Overview

O **Kit de Ensaio IPB** une a identidade em **terracota fosco da IPB do Jardim Alvorada** à estética **arcade retrô**, em **cores apagadas e confortáveis aos olhos**. Nada de saturação neon, mas todo texto mantém contraste WCAG AA (4,5:1 ou mais).

## Colors

A paleta usa **tons dessaturados e foscos** derivados do laranja da logo, do verde institucional e de destaques retrô suaves. Os valores abaixo são os mesmos dos tokens e das telas.

- **Fundo principal (`#D48E6A` terracota fosco):** fundo de todas as telas (`background` / `surface`).
- **Cartões (`#FAF3ED` creme e `#FFFFFF` branco):** superfícies claras, com borda `#8C634D` (`crt-border`) e base reforçada.
- **Base institucional (`#245940` verde IPB sálvia):** cabeçalhos, botão de tocar e naipe ativo.
- **Destaque retrô (`#E3C35B` dourado fosco):** botões principais (Treinar, Bora estudar), cursor "Agora" e bordas do item ativo. A base do botão usa `#A88B2E` (`phosphor-lip`).
- **Acento (`#D98C5F` pêssego queimado / `burning-bush`):** dica do regente, trecho A-B, faixas de fase e "Abaixo" no treino.
- **Texto (`#241B17` carvão / `crt-black`):** texto sobre fundo e cartões. Texto secundário: `#614C40`.
- **Piano roll (`#241B17`):** única área escura, usada no treino de afinação.

```yaml
colors:
  crt-black: "#241B17"
  ipb-green: "#245940"
  phosphor-gold: "#E3C35B"
  phosphor-lip: "#A88B2E"
  burning-bush: "#D98C5F"
  retro-gray: "#FAF3ED"
  crt-border: "#8C634D"
  primary: "#245940"
  on-primary: "#FFFFFF"
  primary-container: "#183D2B"
  on-primary-container: "#AEE0C4"
  secondary: "#E3C35B"
  on-secondary: "#241B17"
  secondary-container: "#F5E7B8"
  on-secondary-container: "#241B17"
  tertiary: "#D98C5F"
  on-tertiary: "#241B17"
  tertiary-container: "#F5DFD0"
  on-tertiary-container: "#3B2214"
  error: "#B83B35"
  on-error: "#FFFFFF"
  error-container: "#F7D9D6"
  on-error-container: "#4A1210"
  background: "#D48E6A"
  on-background: "#241B17"
  surface: "#D48E6A"
  surface-dim: "#C27A56"
  surface-bright: "#E3A484"
  surface-container-lowest: "#FFFFFF"
  surface-container-low: "#FAF3ED"
  surface-container: "#F2E4D9"
  surface-container-high: "#E8D3C5"
  surface-container-highest: "#DFC5B4"
  on-surface: "#241B17"
  surface-variant: "#E8D3C5"
  on-surface-variant: "#614C40"
  outline: "#8C634D"
  outline-variant: "#C7A693"
  inverse-surface: "#241B17"
  inverse-on-surface: "#FAF3ED"
  inverse-primary: "#8FE0B2"
  streak: "#8C5A14"
  on-streak: "#FFFFFF"
  streak-container: "#F5E3CE"
  on-streak-container: "#3B2214"
  pitch-ok: "#1F7A4C"
  on-pitch-ok: "#FFFFFF"
  pitch-ok-container: "#CBEAD7"
  on-pitch-ok-container: "#0F3823"
  pitch-off: "#B3542B"
  on-pitch-off: "#FFFFFF"
  pitch-off-container: "#F5DFD0"
  on-pitch-off-container: "#3B2214"
  # Piano roll do treino (fundo escuro). Antes eram hex soltos no HTML.
  roll-bg: "#241B17"
  roll-bar: "#2E231E"
  roll-grid: "#5E473B"
  roll-text: "#EAE2DA"
  roll-text-muted: "#CBBFB5"
  roll-pitch-ok: "#45B87A"
  roll-pitch-high: "#E3C35B"
  roll-pitch-low: "#D98C5F"
```

### Regras de uso das cores

- **Texto sobre o fundo terracota** é sempre `on-background` (`#241B17`). Dourado, verde-claro ou branco sobre `#D48E6A` não passam no contraste (dourado dá cerca de 1,5:1).
- **Aba de pasta selecionada** usa texto `#241B17` com sublinhado verde `#245940` de 4 px. Não use texto dourado sobre o fundo.
- **Sobre o verde `#245940`**: texto branco ou `on-primary-container` (`#AEE0C4`); destaque com borda dourada.
- **Sobre o dourado `#E3C35B`**: texto `#241B17`.
- **Afinação no treino** usa os tokens `roll-*`: verde = no tom, dourado = acima, pêssego = abaixo. A cor nunca é o único sinal: a nota cantada e os cents aparecem em texto ("Sol4 · +4c").
- **Partitura (PDF)** é exibida como veio, sobre fundo `#FAF3ED`; não recolorir notas do PDF.

## Typography

**Ranchers** para títulos com energia arcade, **Capriola** para leitura amigável em botões e parágrafos, e **Reddit Mono** para tempos de áudio, velocidades, códigos de acesso e (no Modo desafio) XP e combos.

```yaml
typography:
  display-lg:
    fontFamily: "Ranchers"
    fontSize: 40px
    fontWeight: 400
    lineHeight: 48px
    letterSpacing: 0.5px
  display-lg-mobile:
    fontFamily: "Ranchers"
    fontSize: 30px
    fontWeight: 400
    lineHeight: 36px
    letterSpacing: 0.4px
  headline-lg:
    fontFamily: "Ranchers"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 38px
    letterSpacing: 0.4px
  headline-lg-mobile:
    fontFamily: "Ranchers"
    fontSize: 24px
    fontWeight: 400
    lineHeight: 30px
    letterSpacing: 0.3px
  headline-md:
    fontFamily: "Ranchers"
    fontSize: 22px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0.25px
  title-lg:
    fontFamily: "Capriola"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Capriola"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Capriola"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Capriola"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Capriola"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Capriola"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Reddit Mono"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Reddit Mono"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0px
```

Ranchers só em títulos curtos (até uma linha). Texto corrido, rótulos e botões são sempre Capriola.

## Layout & Spacing

Grade fluida no celular (margens de `16px`, `12px` a `16px` entre cartões) e grade de até `1280px` no painel do regente. Alvos de toque de no mínimo `44px` em todos os controles, inclusive botões de ícone e zoom.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

Sem sombras. A profundidade vem de camadas tonais e bordas nítidas (`2px`), com a borda de baixo reforçada (`4px`) nos cartões e botões principais, para lembrar botões táteis de arcade.

## Shapes

Cartões usam `lg` (`24px`), botões e caixas internas usam `md` (`18px`), pílulas de naipe e selos usam `full`.

```yaml
rounded:
  sm: 8px
  DEFAULT: 14px
  md: 18px
  lg: 24px
  xl: 32px
  full: 9999px
```

## Motion & Micro-interaction

Respostas rápidas ao trocar de naipe ou de pasta (`state-change`). A animação saltitante (`reward-pop`) fica para acertos no treino e, na etapa 4, para XP e conquistas. Respeitar `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  reward-pop:
    duration: 320ms
    delay: 0ms
    timingFunction: cubic-bezier(0.34, 1.56, 0.64, 1)
```

## Voice & Content Strategy

- **Tom de voz:** leve e bem-humorado ("Partiu ensaiar!", "Naipe afiado, zero susto no domingo"), sempre claro para quem tem pouca familiaridade com tecnologia.
- **Treinar, nunca Jogar:** o botão das músicas e a ação do treino dizem "Treinar".
- **Gamificação só no Modo desafio (etapa 4):** XP, ofensiva, combos e frases como "Combo insano!" não aparecem no modo lista nem no treino comum.
- **Capitalização:** sentence case em títulos, botões e abas.
- **Rótulos de ação:** verbos diretos ("Bora estudar", "Treinar", "Copiar link").
- **Números e unidades:** tempos em `MM:SS`, velocidades em `0,75x` / `1x` / `1,25x`, afinação em cents (`+4c`), pontuação em `%` e, no Modo desafio, `XP`.

## Components

Os componentes ficam em arquivos HTML em `components/`, cada um com marcadores `<!-- COMPONENT: nome -->`. Esses arquivos ainda não fazem parte deste pacote; até lá, as telas de referência são a fonte de verdade.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`

## Changelog

- Descrição e seção Colors alinhadas aos tokens: fundo `#D48E6A` e cartões claros (antes o texto dizia fundo `#8C4A2B` e cartões escuros `#211915`).
- Dourado documentado como `#E3C35B` e acento como `#D98C5F` (o texto citava `#D9B84E` e `#D48655`).
- Tokens `roll-*` criados para o piano roll, que usava hex soltos no HTML.
- Regra de contraste: nada de texto dourado sobre o fundo terracota (a aba de pasta selecionada fazia isso).
- Gamificação restrita ao Modo desafio (etapa 4).
