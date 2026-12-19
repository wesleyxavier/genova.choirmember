## Visão

**Problema:** O app mistura front e back em Next.js 15. O deploy exige um runtime Node completo. O backend em TypeScript depende de `next/server`, `next/headers` e do `middleware.ts` do Edge. A sessão atual (`iron-session`) não distingue web de PWA instalada e não tem controle de inatividade.

**Solução:** Migrar para um único container com:
- **Front:** SPA/PWA em Vite + React, em `apps/web`.
- **Back:** crate Rust Axum, em `apps/api`, em um Cargo workspace.
- **Arquitetura limpa** nos dois projetos: `domain` → `application` → `infrastructure` → `presentation`, com `di` na composição.
- **Servidor único:** o Axum serve `/api/*` e o `dist/` estático, com fallback SPA, na mesma origem e sem CORS.
- **Dados:** MongoDB GridFS atrás de `IFileStore`. Google Drive e Dropbox continuam desativados.
- **Sessão nova no MongoDB:** campos `client_mode` (`web` ou `pwa_standalone`), `last_activity_at` e `expires_at`. Cookie novo `coral_session`.
  - **Web:** a sessão fica aberta enquanto o navegador estiver aberto. Passou de 15 min inativo, a sessão expira.
  - **PWA standalone (`display-mode: standalone`):** a sessão dura 30 dias. A ação do usuário com 5 dias ou menos para expirar renova por mais 30 dias.
  - **Validação:** `session.worker.ts` (Web Worker) valida sem bloquear a tela, acionado por ação do usuário. O Axum decide no servidor.
- **Segurança:** o Axum valida sessão e papel em todo endpoint de regente e responde 403 a corista. O guard do React Router é só UX.
- **Cutover limpo:** sem portar o formato `iron-session`. Todos fazem novo login uma vez. O cookie antigo expira no primeiro 401.
- **Build e execução:** Dockerfile multi-stage, publicado no Docker local na porta 3001. O deploy fica fora do escopo.
- **Código 100% em inglês.**

**Usuários-alvo:**
- **Regente:** gerencia repertório, importação, configurações e lixeira.
- **Corista:** estuda ouvindo e lendo a partitura na mesma tela, inclusive offline.
- **Dev:** sobe o ambiente completo com `docker compose up --build`.

## Mapa Funcional

```mermaid
mindmap
  root((Kit de Ensaio — migração Vite + Rust))
    Frontend Vite SPA/PWA
      Presentation
        Rotas React Router
        Guard de UX por papel
        Atomic Design atoms molecules organisms
        i18n pt-BR en-US es-ES
        Fontes locais e manifest
      Application
        Use cases de repertório
        Use cases de gerenciar e importar
        Hooks de sessão e papel
      Infrastructure
        Repositórios HTTP
        IndexedDB offline
        Service Worker PWA
        Workers
          session.worker.ts
          opus-encoder.worker.ts
        Opus WASM pronto em public/wasm
      DI
        Container do cliente
    API Rust Axum
      Presentation
        Handlers /api/*
        Extractor de sessão e papel
        Erros 401 e 403
        Range 206 e 416
      Application
        Auth e sessão
        Songs e presentations
        Files e storage
        Import jobs
        Notices e trash purge
      Domain
        Entidades e regras de acesso
        Interfaces de repositório e file store
      Infrastructure
        Repositórios MongoDB
        GridFS atrás de IFileStore
        Rate limit de PIN no Mongo
        Store de sessões no Mongo
      DI
        AppState via Axum State
      Estáticos
        ServeDir dist com fallback SPA
    Sessão
      Web: aberta, expira com 15 min inativo
      PWA standalone: 30 dias
      Renovação a 5 dias ou menos do fim
      Cookie coral_session
      Cookie antigo expira no 401
    Plataforma
      Cargo workspace apps/api
      Excluídos: crates/opus-wasm e worker
      Dockerfile multi-stage
      docker-compose na porta 3001
      Testes Vitest Playwright Rust
```

## Jornadas de Usuário

### Regente

```mermaid
flowchart TD
    A([Regente abre o app]) --> B{Sessão válida?}
    B -->|Não| C[/entrar: e-mail + PIN/]
    C --> D{PIN válido e sem bloqueio?}
    D -->|Não| E[Erro ou bloqueio de 1 min após 5 falhas] --> C
    D -->|Sim| F[API cria sessão no MongoDB e cookie coral_session]
    B -->|Sim| G
    F --> G[Repertório]
    G --> H[Cria ou edita música]
    H --> I[Anexa PDF e áudios por naipe]
    I --> J[Organiza em apresentações]
    J --> K{Importar pasta?}
    K -->|Sim| L[Importa pasta, acompanha progresso, vê histórico] --> M
    K -->|Não| M{Remover item?}
    M -->|Sim| N[Lixeira: restaurar ou excluir] --> O
    M -->|Não| O[Usa o app]
    O --> P{Cliente}
    P -->|Web| Q{Mais de 15 min inativo?}
    Q -->|Sim| R[session.worker valida, API revoga, volta a /entrar]
    Q -->|Não| O
    P -->|PWA standalone| S{Faltam 5 dias ou menos para expirar?}
    S -->|Sim| T[Renova por mais 30 dias] --> O
    S -->|Não| O
    R --> U([Fim])
```

### Corista

```mermaid
flowchart TD
    A([Corista abre o app]) --> B{Sessão válida?}
    B -->|Não| C[/entrar: CORALISTA e-mail + PIN/]
    C --> D{Credencial válida e sem bloqueio?}
    D -->|Não| E[Erro ou bloqueio de 1 min após 5 falhas] --> C
    D -->|Sim| F[API cria sessão role chorister, cookie coral_session]
    B -->|Sim| G
    F --> G[Home: músicas ativas e novidades]
    G --> H[Abre música do repertório]
    H --> I[Lê partitura PDF]
    I --> J[Toca áudio do naipe via /api/files com Range]
    J --> K[Sync offline baixa arquivos para estudo sem rede]
    K --> L{Tenta rota ou endpoint de regente?}
    L -->|Sim| M[UI redireciona para home; API responde 403] --> G
    L -->|Não| N{Cliente}
    N -->|Web| O{Mais de 15 min inativo?}
    O -->|Sim| P[session.worker valida, API revoga, volta a /entrar]
    O -->|Não| G
    N -->|PWA standalone| Q{Faltam 5 dias ou menos para expirar?}
    Q -->|Sim| R[Renova por mais 30 dias] --> G
    Q -->|Não| G
    P --> S([Fim])
```

### Dev

```mermaid
flowchart TD
    A([Dev clona o repositório]) --> B[Copia .env.example da raiz para .env]
    B --> C[Define REGENTE_*, CORALISTA_*, SESSION_SECRET, MONGODB_URI]
    C --> D[docker compose up --build]
    D --> E[Sobe mongo:7]
    D --> F[Build multi-stage: web Vite, api Rust, copia opus_encoder.wasm pronto]
    F --> G[Container único: Axum serve /api/* e dist/ com fallback SPA]
    E --> G
    G --> H[Abre http://localhost:3001]
    H --> I{Login funciona e SPA carrega?}
    I -->|Não| J[Lê logs do container e corrige] --> D
    I -->|Sim| K[Roda Vitest, cargo test e Playwright]
    K --> L{Tudo verde?}
    L -->|Não| J
    L -->|Sim| M([Fim])
```

## Arquitetura Macro

```mermaid
graph LR
    R([Regente]) --> BR
    C([Corista]) --> BR
    D([Dev]) --> DC

    subgraph BR[Navegador / PWA]
        SPA[SPA Vite + React<br/>presentation, application, infrastructure, di]
        SW[Service Worker PWA]
        IDB[(IndexedDB offline)]
        WK1[session.worker.ts<br/>valida inatividade e renovação]
        WK2[opus-encoder.worker.ts]
        WASM[opus_encoder.wasm pronto<br/>public/wasm]
        SPA --> SW
        SPA --> IDB
        SPA --> WK1
        SPA --> WK2
        WK2 --> WASM
    end

    subgraph DC[Docker local - porta 3001]
        subgraph CT[Container único]
            AX[Axum<br/>presentation, application, domain, infrastructure, di]
            ST[ServeDir dist/<br/>fallback SPA]
            AX --- ST
        end
        MG[(MongoDB 7<br/>coleções + sessões + rate limit)]
        GF[(GridFS<br/>PDF e áudio)]
        MG --- GF
    end

    SPA -- "mesma origem: /api/*, cookie coral_session" --> AX
    SPA -- "GET /, /assets/*, /wasm/*" --> ST
    AX -- "IFileStore, repositórios" --> MG
    AX -- "IFileStore" --> GF

    X1[Google Drive / Dropbox<br/>desativados]:::off
    AX -.-x X1
    classDef off stroke-dasharray: 5 5,color:#888

    subgraph FX[Fora do Cargo workspace]
        OW[crates/opus-wasm]
        WR[worker/]
    end
    OW -. "compila sob demanda" .-> WASM
    WR -. "compila sob demanda" .-> WASM
```

## Funcionalidades por Área

| Funcionalidade | Ator | Prioridade | Complexidade |
|---|---|---|---|
| Scaffold Vite + React + PWA (Serwist/`vite-plugin-pwa`, manifest, fontes locais) | Dev | Alta | M |
| Roteamento React Router no lugar de `next/link` e `next/navigation` (17 páginas) | Regente, Corista | Alta | G |
| Guard de rota por papel (UX) no cliente | Regente, Corista | Média | P |
| Cargo workspace e crate `apps/api` em arquitetura limpa | Dev | Alta | M |
| Config por variáveis de ambiente (`MONGODB_URI`, `REGENTE_*`, `CORALISTA_*`, `SESSION_SECRET`) | Dev | Alta | P |
| Sessão no MongoDB (`client_mode`, `last_activity_at`, `expires_at`) e cookie `coral_session` | Regente, Corista | Alta | G |
| Login por e-mail e PIN com rate limit no Mongo (5 tentativas, bloqueio de 1 min) | Regente, Corista | Alta | M |
| Extractor Axum de sessão e papel com 401 e 403 | Regente, Corista | Alta | M |
| `session.worker.ts` (inatividade de 15 min na web, renovação de 30 dias na PWA) | Regente, Corista | Alta | M |
| Expirar o cookie antigo `iron-session` no primeiro 401 | Regente, Corista | Média | P |
| Endpoints de songs, presentations, notices e choir | Regente, Corista | Alta | G |
| Endpoints de files com GridFS, `Range` 206 e 416 | Regente, Corista | Alta | G |
| Endpoints de import jobs e storage (folder, list, usage, providers) | Regente | Média | G |
| Lixeira e purge | Regente | Média | M |
| `ServeDir` com fallback SPA e headers de cache | Dev | Alta | P |
| Dockerfile multi-stage e `docker-compose` na porta 3001 | Dev | Alta | M |
| Web Workers de áudio consumindo `.wasm` pronto de `public/wasm` | Regente | Média | M |
| Sync offline do corista (IndexedDB e Service Worker) no Vite | Corista | Alta | M |
| i18n pt-BR, en-US e es-ES portado | Regente, Corista | Média | P |
| Migração dos testes: Vitest, `cargo test` e Playwright | Dev | Alta | G |
| Remover Next.js, `iron-session`, Fly.io e dependências sem uso | Dev | Média | P |

## Viabilidade

- [x] A solução resolve o problema declarado
- [x] Não duplica funcionalidade já existente no sistema
- [x] Stack tecnológica disponível ou definida
- [x] Escopo é delimitável (sem feature creep)
- [ ] Estimativa de esforço é aceitável para o valor entregue (a reescrita de 13 rotas ativas (23 arquivos `route.ts`) e 7 repositórios de TypeScript para Rust é grande; não estimada)
- [ ] Contrato `/api/*` atual mapeado por completo (li só login e `files/[key]`; o restante fica para a fase de specs)
- [ ] Rust adequado para os jobs de importação (não verifiquei como o `import` roda hoje)
- [x] Cutover de sessão definido (novo login único)

## Riscos Iniciais

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| Regressão de comportamento ao reescrever 13 rotas ativas (18 handlers) e 7 repositórios em Rust | Alta | Alto | Manter o contrato `/api/*` atual como especificação, portar rota a rota com teste de contrato e rodar os 12 specs Playwright como rede de segurança |
| Perda de proteção de rota no servidor (sem `middleware.ts`) e dado sensível no bundle público | Média | Alto | Segurança só na API (403 por papel); guard do React Router só como UX; revisar o bundle por segredos |
| Equívoco na detecção de PWA standalone e sessão curta demais ou longa demais | Média | Médio | Cliente envia `client_mode`; o servidor valida e limita o TTL; testes Playwright para web e standalone |
| O build do Docker falha por `build.rs`, `libopus` e `wasm32` do `opus-wasm` | Média | Médio | Excluir `crates/opus-wasm` e `worker/` do workspace; copiar só o `.wasm` pronto para `public/wasm` |
| Perda do SSR do `next/font` e do `manifest`, causando regressão visual e de PWA | Média | Médio | Fontes via `@font-face` local e manifest estático; testes de screenshot desktop e mobile |
| Cutover derruba todas as sessões ativas | Alta | Baixo | Aceito: novo login único, cookie antigo expira no primeiro 401 |

## Fora de Escopo

- Deploy em qualquer nuvem (Cloud Run, Fly.io). Só Docker local na porta 3001.
- Google Drive, Dropbox e o import a partir do Google Drive (`/api/import/google-drive`): continuam desativados. A decisão final sobre removê-los ou portá-los fica pendente.
- Trocar o banco ou o storage. Permanecem MongoDB e GridFS.
- Compatibilidade com o cookie `iron-session`.
- `vite dev` com proxy para o Axum local.
- Mudanças visuais, de design system ou de contrato funcional.
- Alterar o código-fonte de `crates/opus-wasm` e `worker/`.
