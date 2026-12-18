# Fontes do Coral Jardim Alvorada

Resumo das fontes usadas na identidade visual (Etapa 1) e como colocá-las no app Next.js.

## Resumo

| Fonte | Onde usa | Peso | Licença | Arquivo |
|---|---|---|---|---|
| Inter | Todo o texto das telas (títulos, corpo, botões, chips) | 400, 500, 600, 700 | SIL OFL (`inter/OFL.txt`) | No pacote em `inter/`; no app vem por `next/font/google` |
| Fredoka One | Palavra "CORAL" e "JARDIM ALVORADA" no logo (selo e lockup) | Único (já é pesado, equivale a Bold) | SIL OFL (`OFL-FredokaOne.txt`) | `FredokaOne-Regular.ttf` / `.otf` |
| Peace Sans | Testada no nome do menu; **hoje não está em uso** | Único (extra-bold) | SIL OFL (`FREE_FONT_LICENSE.txt`) | `Peace_Sans.otf` |

Resumindo: **Inter** no app inteiro e **Fredoka One** só dentro do logo.

## Inter

- Fonte padrão de toda a interface.
- Pesos usados: 400 (texto), 500 (rótulos), 600 (títulos de cards), 700 (títulos de tela).
- Tem minúsculas e todos os acentos do português.
- Nas telas do canvas ela é carregada da web. No app real, use `next/font/google`:

```tsx
// app/layout.tsx
import { Inter } from "next/font/google";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={inter.className}>
      <body>{children}</body>
    </html>
  );
}
```

- O Next baixa o Inter no build e serve junto com o app, sem chamada ao Google em tempo de execução. Isso ajuda no modo offline do PWA.
- Se quiser o arquivo para instalar no computador: rsms.me/inter ou Google Fonts (gratuita, OFL).

## Fredoka One (logo)

- É a fonte de "CORAL" e "JARDIM ALVORADA" no selo e no lockup do menu.
- Tem um único peso, e ele já é pesado (equivalente a Bold). Se quiser mais peso, dá para simular com um contorno (stroke) fino da mesma cor. Para outros pesos reais, seria preciso a família Fredoka completa.
- **No logo o texto está desenhado como caminhos (paths) SVG**, gerado a partir do `.ttf`. Por isso:
  - o logo não depende de a fonte estar instalada ou carregada;
  - o texto do logo não é selecionável nem editável como texto;
  - para mudar a palavra ou o tamanho, é preciso regenerar o SVG.
- Só use a fonte como fonte web se for escrever "CORAL" em outro lugar fora do logo. Aí, `next/font/local`:

```tsx
import localFont from "next/font/local";

export const fredoka = localFont({
  src: "./fonts/FredokaOne-Regular.ttf",
  display: "swap",
});
```

- Arquivos `Fredoka_dingbats` (enviados junto) não foram usados.

## Peace Sans (não usada hoje)

- Foi testada no nome da marca do menu e depois substituída pelo lockup com Fredoka One.
- Tem um único peso (extra-bold), minúsculas e todos os acentos do português.
- Se voltar a usar, mantenha o `FREE_FONT_LICENSE.txt` junto do arquivo.

## Licenças

- Inter e Fredoka One: SIL Open Font License (OFL). Podem ser usadas em projeto comercial e embutidas no app. Não podem ser vendidas isoladamente.
- Peace Sans: licença gratuita do autor, no arquivo `FREE_FONT_LICENSE.txt`. Leia o texto antes de usar em produção.
- Ao embutir qualquer fonte no app, guarde o texto da licença dela na pasta da fonte. No pacote: `inter/OFL.txt` (Inter), `OFL-FredokaOne.txt` (Fredoka One, com o copyright de Milena B. Brandão lido da própria fonte) e `FREE_FONT_LICENSE.txt` (Peace Sans).

## Cores do texto (referência)

- Texto principal: `#111827`
- Texto secundário: `#5F6672`
- Verde de texto/links: `#1F6B4A`
- Verde principal: `#2F7D5B`

## Pendências

- Decidir se o lockup do menu continua com todas as palavras no mesmo tamanho ou se "JARDIM ALVORADA" fica menor, como no selo.
- Fonte Forma: nunca foi testada (o arquivo não chegou). Provavelmente não é mais necessária.
