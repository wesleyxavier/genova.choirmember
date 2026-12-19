## ADDED Requirements

### Requirement: Identidade visual Estilo B e Dashboard 7C
As telas SHALL seguir o HTML de referência e `docs/PRD.md` seção 5: paleta verde/cinza sem âmbar/laranja (`Em preparação` em cinza), texto sobre verde sempre `#FFFFFF`/`#D7E5DC`, card verde do coralista sem botão destacado `Ver as músicas`, card `Armazenamento` com barra de 300 MB, `/configuracoes` sem texto de provedor e com nomes completos dos idiomas, e fontes com licenças `OFL-Inter.txt` e `OFL-FredokaOne.txt`.

#### Scenario: Card verde do coralista e Armazenamento do regente no Início
- **WHEN** o usuário visualiza `/` em modo coralista e em modo regente
- **THEN** o card verde do coralista tem contraste legível sem botão destacado `Ver as músicas`, e o card `Armazenamento` do regente exibe barra de progresso de 300 MB

### Requirement: Apresentações com múltiplas datas e período ativo opcional
Uma apresentação SHALL possuir `dates` (array ordenado e sem duplicatas de datas `YYYY-MM-DD`, mínimo 1 data, sem hora; remover a última bloqueia o salvamento). Opcionalmente possui `activeFrom` e `activeUntil` (`YYYY-MM-DD`, horário de Brasília até 23:59:59). `activeUntil < activeFrom` bloqueia o salvamento; `activeUntil` passado emite aviso não bloqueante. A "Próxima apresentação" é a de próxima data `>= today` mais cedo.

#### Scenario: Apresentação agendada para o futuro
- **WHEN** uma apresentação publicada tem `activeFrom` no futuro
- **THEN** o regente vê o selo `Agendada para dd/mm` e o coralista não a vê em `/api/presentations` nem no Repertório

#### Scenario: Fim do período expira sem cron
- **WHEN** `activeUntil` é anterior à data atual em Brasília
- **THEN** `GET /api/presentations` no modo coralista não a devolve na leitura seguinte

### Requirement: Músicas liberadas soltas (`R3b`) e músicas disponíveis
A tela `/apresentacoes` SHALL incluir a seção `Músicas liberadas (soltas)` para deixar músicas da Biblioteca com `status: "ativa"` e `activeFrom`/`activeUntil` opcionais fora de apresentações. Músicas com `status: "disponivel"` aparecem para o coralista em `Repertório > Todas as músicas`, sem download automático.

#### Scenario: Liberar música solta com período
- **WHEN** o regente libera uma música solta em `/apresentacoes`
- **THEN** ela passa a aparecer como ativa para o coralista dentro do período e entra no download automático sem duplicar com apresentações

### Requirement: Escolha de naipe pós-login (`C1`) e menu do avatar coralista (`C6`)
`/bem-vindo` (`C1`) SHALL aparecer somente após o login na primeira troca para o modo coralista no aparelho, exibindo apenas a escolha de naipe ativo (ou "Ainda não sei"), sem campo de nome (nome vem da conta/Configurações). O menu do avatar no modo coralista (`C6`) SHALL exibir nome, naipe com troca rápida, alternância `Modo` (somente quando `role === "conductor"`), idiomas (`Português (Brasil)`, `English`, `Español`) e `Sair`.

#### Scenario: Primeira troca para o modo coralista
- **WHEN** o regente logado troca para o modo coralista sem naipe salvo no aparelho
- **THEN** o app leva a `/bem-vindo` mostrando apenas os naipes ativos e salva a escolha localmente

### Requirement: Documentação da suíte E2E paralela com Testcontainers
`README.md` e `AGENTS.md` SHALL documentar o runner `apps/web/e2e/support/run-e2e.mjs` (MongoDB `mongo:7` via `@testcontainers/mongodb`, build `.next-e2e`, `E2E_WORKERS`, `E2E_BASE_PORT`, `E2E_SKIP_BUILD` e isolamento por `TEST_PARALLEL_INDEX`).

#### Scenario: Documentação atualizada
- **WHEN** um desenvolvedor consulta `README.md` ou `AGENTS.md` para rodar testes E2E
- **THEN** encontra os comandos e variáveis de `run-e2e.mjs` e as instruções de login com `REGENTE_EMAIL` e `REGENTE_PIN`

### Requirement: Separação estrutural em shared, client e server (7F)
O código em `apps/web/src/` SHALL ser organizado em três fronteiras claras: `src/shared/` (`domain/` e `types/`), `src/client/` (`presentation/`, `application/`, `di/`, `infrastructure/`, `i18n/` e `components/IconsSvg.tsx`) e `src/server/` (incluindo `auth/` vindo de `lib/auth/`), mantendo apenas `src/app/` (páginas, `api/` e assets Next.js) e `src/middleware.ts` nos caminhos exigidos pelo framework.

#### Scenario: Fronteiras de pastas e imports após reorganização
- **WHEN** um módulo do cliente ou do servidor importa entidades de domínio, hooks/UI ou autenticação
- **THEN** código compartilhado vem de `@/shared/*`, código exclusivo do navegador vem de `@/client/*` e autenticação/serviços de servidor vêm de `@/server/*`, sem pastas soltas (`src/domain/`, `src/types/`, `src/presentation/`, `src/application/`, `src/di/`, `src/infrastructure/`, `src/i18n/`, `src/components/`, `src/lib/`) na raiz de `src/`

### Requirement: Áudio Opus sempre estéreo em 96 kbps (7G)
A conversão de áudio no navegador (`opus-wasm`) e os textos do app e do PRD SHALL usar exclusivamente **Opus 96 kbps estéreo** (`channels: 2`) para todas as faixas (naipes, Todos e Playback), proibindo downmix ou encoding mono (`channels: 1`). Faixas de entrada mono devem ser duplicadas para 2 canais antes do encoding.

#### Scenario: Upload ou exibição de qualidade para faixa de naipe
- **WHEN** o regente converte uma faixa de naipe (ex.: Soprano) ou visualiza Configurações e detalhes da Biblioteca
- **THEN** o encoder gera Ogg/Opus com `bitrateKbps: 96` e `channels: 2` (`OpusHead` com 2 canais) e a UI exibe `96 kbps estéreo` sem mencionar `mono`
