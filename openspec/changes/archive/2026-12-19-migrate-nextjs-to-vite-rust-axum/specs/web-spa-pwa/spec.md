## ADDED Requirements

### Requirement: SPA em Vite + React sem dependência de Next.js
O frontend em `apps/web` SHALL ser uma SPA em Vite + React que não importa `next`, `next/*` nem `@serwist/next`. O roteamento SHALL usar React Router e preservar os caminhos atuais: `/`, `/entrar`, `/bem-vindo`, `/repertorio`, `/biblioteca`, `/biblioteca/nova`, `/biblioteca/:id`, `/apresentacoes`, `/apresentacoes/:id`, `/gerenciar`, `/importar`, `/importar/historico`, `/importar/:jobId`, `/importar/:jobId/progresso`, `/configuracoes`, `/lixeira` e `/recados`.

#### Scenario: Build sem Next.js
- **WHEN** o build de produção do front roda
- **THEN** o build gera `dist/` com `index.html` e assets, e nenhum arquivo de `src/` importa `next` ou `next/*`.

#### Scenario: Caminho atual preservado
- **WHEN** o usuário autenticado abre `/repertorio` direto pela URL
- **THEN** o Axum devolve `dist/index.html` e o React Router renderiza a tela de repertório.

### Requirement: Arquitetura limpa no frontend
O código de `apps/web/src` SHALL seguir arquitetura limpa em `domain`, `application`, `infrastructure`, `presentation` e `di`, e Atomic Design em `presentation/components` (`atoms`, `molecules`, `organisms`). Camadas internas MUST NOT importar camadas externas. Todo identificador, nome de arquivo e DTO SHALL estar em inglês.

#### Scenario: Dependência apontando para dentro
- **WHEN** um arquivo em `domain/` ou `application/` importa de `infrastructure/` ou `presentation/`
- **THEN** a verificação de dependências falha.

### Requirement: Guard de rota por papel é apenas UX
O guard do React Router SHALL redirecionar o usuário sem sessão para `/entrar?next=<rota>` e o corista que abrir rota de regente (`/biblioteca`, `/importar`, `/configuracoes`, `/lixeira`, `/gerenciar`, `/apresentacoes`) para `/`. O bundle MUST NOT conter segredo, chave nem regra crítica de autorização.

#### Scenario: Visitante sem sessão
- **WHEN** o visitante abre `/gerenciar` sem sessão
- **THEN** o app redireciona para `/entrar?next=%2Fgerenciar`.

#### Scenario: Corista em rota de regente
- **WHEN** o corista autenticado abre `/lixeira`
- **THEN** o app redireciona para `/`.

#### Scenario: Sem segredo no bundle
- **WHEN** o `dist/` é inspecionado
- **THEN** nenhum valor de `SESSION_SECRET`, `REGENTE_PIN`, `CORALISTA_PIN` ou `MONGODB_URI` aparece nos arquivos.

### Requirement: PWA instalável com cache offline
O app SHALL gerar `manifest.webmanifest` estático com nome "Kit de Ensaio do Coral — IPB", `start_url` `/`, `display` `standalone`, `theme_color` `#1F6B4A` e os ícones atuais. O app SHALL registrar um service worker com `vite-plugin-pwa` que mantém o cache offline hoje atendido pelo Serwist. O app MUST NOT guardar páginas nem payloads RSC. A casca da SPA SHALL vir do precache do service worker. As chamadas `/api/*` MUST NOT ser servidas do cache de forma que contorne a validação de sessão.

#### Scenario: Instalação
- **WHEN** o navegador avalia o app em produção
- **THEN** o manifest é válido e o app é instalável.

#### Scenario: Estudo offline do corista
- **WHEN** o corista sincronizou uma música e perde a rede
- **THEN** o app abre a partitura e toca o áudio sincronizados a partir do Cache Storage.

### Requirement: Fontes e i18n preservados
O app SHALL carregar `Inter` e `Fredoka One` de arquivos locais por `@font-face` e SHALL manter i18n em `pt-BR`, `en-US` e `es-ES` com seletor `PT | EN | ES` no cabeçalho e zero string fixa na UI.

#### Scenario: Troca de idioma
- **WHEN** o usuário seleciona `EN` no cabeçalho
- **THEN** todos os textos da tela atual aparecem em `en-US`.

### Requirement: Web Workers consomem WebAssembly pronto
O encoder Opus SHALL rodar em Web Worker em `apps/web/src/infrastructure/workers/` e carregar `/wasm/opus_encoder.wasm` de `apps/web/public/wasm/`. O build do front MUST NOT compilar Rust.

#### Scenario: Codificação de áudio
- **WHEN** o regente anexa um áudio na tela de gerenciar
- **THEN** o worker codifica o arquivo em Opus sem bloquear a tela e envia o resultado à API.

#### Scenario: Binário ausente
- **WHEN** `public/wasm/opus_encoder.wasm` não existe no build
- **THEN** o build do container falha com mensagem que nomeia o arquivo.

### Requirement: Configuração de runtime por `/config.json`
O app SHALL ler `GET /config.json` na inicialização e usar `apiBaseUrl` (vazio significa mesma origem) como base das chamadas `/api/*`. O bundle MUST NOT embutir a URL da API em tempo de build.

#### Scenario: Mesma origem
- **WHEN** `/config.json` retorna `apiBaseUrl` vazio
- **THEN** o app chama `/api/*` na origem atual.

#### Scenario: Config indisponível
- **WHEN** `GET /config.json` falha
- **THEN** o app usa mesma origem e registra o aviso, sem quebrar a tela.
