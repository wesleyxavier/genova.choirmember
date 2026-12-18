# UX design

Esta change aplica a identidade visual **Estilo B** (`docs/design/Coral Jardim Alvorada — nova proposta visual - Etapa 1.html`, `docs/PRD.md` seção 5 e `docs/hierarquia-coral-jardim-alvorada.md`), mantendo Google Drive e Dropbox desativados.

## Fluxo de Navegação

```mermaid
graph TD
    L[/entrar Login obrigatório] --> H[/ Início Regente ou Coralista]
    H --> AP[/apresentacoes + R3b Músicas soltas]
    H --> B[/biblioteca]
    B --> BS[/biblioteca/id]
    B --> BN[/biblioteca/nova]
    B --> I[/importar Pasta local]
    I --> IR[/importar/jobId]
    IR --> IP[/importar/jobId/progresso]
    H --> RC[/recados]
    H -->|modo coralista 1ª vez| BV[/bem-vindo Escolha de naipe C1]
    BV --> H
    H -->|modo coralista| RP[/repertorio]
```

## Regras Visuais (PRD v7 Seção 5)

- **Cores:** uma só cor de marca (`#2F7D5B` / `#1F6B4A` / `#EAF4EE`), fundo `#F6F7F6`, cartões `#FFFFFF` com borda `#E5E7E6`, erro `#9B2C2C`. Proibido laranja, dourado ou âmbar (ex.: badge `Em preparação` usa cinza neutro `#F1F2F1` / `#4B5563`).
- **Contraste sobre verde sólido:** texto sobre `#2F7D5B` é sempre branco `#FFFFFF` (ou `#D7E5DC` para apoio); nunca verde sobre verde.
- **Tipografia:** Inter em toda a UI; Fredoka One apenas nos paths SVG do logo. Licenças `OFL-Inter.txt` e `OFL-FredokaOne.txt` em `apps/web/src/app/fonts/`.
- **Alvos de toque:** ≥ 44 px.

## Telas Ajustadas / Novas

### `/entrar` (R16 / C0)
- Tela cheia sem barra de navegação (somente logo no cabeçalho).
- Cartão 440 px: ícone de cadeado, título `Entrar`, campo `E-mail` (foco automático), campo `PIN` com `Mostrar`/`Ocultar`, botão `Entrar`, aviso dos 7 dias. Sem botão `Sou coralista`.

### `/` Início (7C — Regente e Coralista)
- **Regente:** saudação, botões `Nova apresentação` e `Importar pasta`, card `Próxima apresentação` com barra de progresso e chips, coluna lateral com `Falta material`, `Recado aos coralistas` e `Armazenamento` (MongoDB + barra de uso sobre 300 MB).
- **Coralista:** saudação + pílula `Meu naipe`, card verde `Próxima apresentação` (título, subtítulo branco/claro, sem botão destacado `Ver as músicas`), `Recado do regente` e `Novidades`.

### `/bem-vindo` (C1) e Menu do Avatar (C6)
- `/bem-vindo`: apenas seleção de naipe ativo (ou "Ainda não sei") + confirmar, sem campo de nome.
- Menu do avatar (modo coralista): nome, naipe atual com link para trocar, controle `Modo` (só quando `role === "conductor"`), seletor de idioma (`Português (Brasil)`, `English`, `Español`) e `Sair`.

### `/apresentacoes` e Modal (R3 / R3b)
- Modal aceita uma ou mais datas (`dates[]`, mínimo 1, só dia), período ativo opcional (`activeFrom`, `activeUntil`) e descrição/link.
- Seção `Músicas liberadas (soltas)` em `/apresentacoes` para deixar músicas da Biblioteca ativas fora de apresentações com período opcional.

### `/configuracoes`
- Remove texto residual "provedor de armazenamento global".
- Exibe nomes completos dos idiomas: `Português (Brasil)`, `English`, `Español`.

Textos novos entram em `pt-BR`, `en-US` e `es-ES`.
