## Visão

**Problema:** Coralistas recebem partituras (PDF) e áudios por naipe soltos no WhatsApp e Google Drive, dificultando encontrar a versão atual e organizar apresentações por período.
**Solução:** PWA **Kit de Ensaio do Coral — IPB** (Next.js) publicado na Netlify em fases: na **Fase Atual (Validação Inicial — 100% Browser, Sem Login)**, entrega as telas **Início**, **Repertório** (por Apresentações `atual` vs `passado` + link Drive) e **Gerenciar** (`Gerenciar repertório` do regente) fiéis aos layouts de referência, alternáveis via `NEXT_PUBLIC_USER_ROLE=regente|coralista`, persistindo em `IndexedDB` por trás de interfaces desacopladas, com itens de etapas futuras (`Treinar`, `Desafios`, `Estatísticas`, `Conquistas`, `Membros/Perfil`, `Estudar`) visíveis porém desabilitados; na **Próxima Fase**, conectam-se tela de Estudo (`/m/[id]`), PostgreSQL (Kysely + `pg` + Testcontainers), Supabase Auth (somente Google + `REGENTE_EMAILS` + `membros`) e Storage Híbrido (Telegram `< 20 MB` + Webhook + Backblaze B2 `>= 20 MB`).
**Usuários-alvo:** Regentes e Coralistas do coral da IPB do Jardim Alvorada.

## Mapa Funcional

```mermaid
mindmap
  root((Kit de Ensaio do Coral))
    Navegação e Visão
      Entrada Direta sem Login
        Alternância de visão via NEXT_PUBLIC_USER_ROLE (regente / coralista)
        Menu fiel ao design com itens futuros desabilitados (Treinar, Desafios, Perfil)
    Tela Início
      Modo Regente
        Seu coral (Copiar link, métricas locais, Precisa de atenção, atalhos)
        Seu ensaio (Continue de onde parou, atalhos)
      Modo Coralista
        Continue de onde parou e Recado do regente
        Novidades (Novo / Atualizado) e atalhos
    Tela Repertório
      Apresentações
        Próxima Apresentação (atual) com sincronização offline em lote
        Apresentações Passadas (passado) com link Google Drive e sob demanda
        Busca instantânea sem acento por título
    Tela Gerenciar (Regente)
      Gestão de Apresentações
        Criar, editar, ordenar e alternar status (atual / passado) + link Drive
      Músicas e Arquivos
        Acordeão de apresentações + formulário Editar/Nova música
        Upload PDF e faixas de áudio (Completa, Sem vocais, Soprano, Contralto, Tenor, Baixo) no IndexedDB
        Player inline (▶), Visualizar PDF, Download e Exclusão permanente sem Lixeira
```

## Jornadas de Usuário

```mermaid
flowchart TD
    A(["Coralista abre app (NEXT_PUBLIC_USER_ROLE=coralista)"]) --> B["Entra direto no Início (Continue de onde parou, Recado do regente, Novidades)"]
    B --> C["Acessa aba Repertório"]
    C --> D{"Qual Apresentação?"}
    D -->|Próxima Apresentação - atual| E["Lista músicas + cache offline em lote"]
    D -->|Apresentações Passadas| F["Exibe link Google Drive + músicas 1 a 1 sob demanda"]
    E --> G["Busca música por título sem acento"]
    F --> G
    G --> H(["Visualiza lista e disponibilidade das faixas (Estudo /m/[id] na próxima fase)"])
```

```mermaid
flowchart TD
    R1(["Regente abre app (NEXT_PUBLIC_USER_ROLE=regente)"]) --> R2["Entra direto no Início (Seu coral, Precisa de atenção, Continue de onde parou)"]
    R2 --> R3["Acessa Gerenciar (ou atalho + Nova música / item com pendência)"]
    R3 --> R4{"Ação?"}
    R4 -->|Apresentações| R5["Cria/edita Apresentação (atual ou passado + link Drive)"]
    R4 -->|Músicas e Arquivos| R6["Cadastra/edita música, sobe PDF e áudios (Completa, Sem vocais, naipes) no IndexedDB, ou exclui permanentemente"]
    R5 --> R7["Troca para modo coralista / Repertório para validar visualização"]
    R6 --> R7
    R7 --> R8(["Fim da validação"])
```

## Arquitetura Macro

```mermaid
graph LR
    U(["Regente / Coralista"]) --> PWA["PWA Next.js (Netlify)"]
    PWA --> UI["Telas Fáceis/Fiéis ao Design: Início, Repertório, Gerenciar (+ menus futuros desabilitados)"]
    UI --> CORE["Interfaces Desacopladas (Repository / Storage)"]

    subgraph F1["Fase Atual (100% Browser, Sem Login)"]
        CORE --> IDB[("IndexedDB (Dados + PDF + Áudios)")]
        UI --> ENV["NEXT_PUBLIC_USER_ROLE (regente | coralista)"]
        UI --> CACHE["Cache API / Serwist (Offline)"]
    end

    subgraph F2["Próxima Fase (Plug-in sem quebrar UI)"]
        CORE -.-> EST["Tela de Estudo (/m/[id]: PDF.js + Player A-B)"]
        CORE -.-> API["Next.js API + Kysely + pg (PostgreSQL / Testcontainers)"]
        CORE -.-> AUTH["Supabase Auth (Somente Google + REGENTE_EMAILS + Membros)"]
        CORE -.-> TG["Telegram Bot + Webhook (< 20 MB)"]
        CORE -.-> B2["Backblaze B2 (>= 20 MB)"]
    end
```

## Funcionalidades por Área

| Funcionalidade | Ator | Prioridade | Complexidade |
|---|---|---|---|
| Tela `Início` fiel ao design (`regente` e `coralista` via `NEXT_PUBLIC_USER_ROLE`) | Regente / Coralista | Alta | M |
| Menu desktop/mobile fiel ao design com telas futuras desabilitadas | Regente / Coralista | Alta | P |
| Tela `Repertório` por Apresentações (`atual` em lote vs `passado` + Drive) e busca sem acento | Coralista / Regente | Alta | M |
| Tela `Gerenciar` (acordeão + formulário `Editar música` / `+ Nova música` / `+ Nova apresentação`) | Regente | Alta | G |
| Upload PDF/áudios (`Completa`, `Sem vocais`, naipes) no `IndexedDB` + exclusão permanente | Regente | Alta | M |
| Testes Unitários (Vitest) + E2E Playwright com screenshots e comparação fiel ao design | Engenharia | Alta | M |

## Viabilidade

- [x] A solução entrega validação rápida na Netlify fiel ao design aprovado
- [x] Não duplica funcionalidade nem cria telas fora do escopo pedido agora
- [x] Stack definida para Fase Atual (Next.js, Tailwind, IndexedDB, Serwist, Vitest, Playwright) e Próxima Fase (Kysely, pg, Testcontainers, Supabase Auth Google, Telegram + B2)
- [x] Escopo estritamente delimitado (`Início`, `Repertório`, `Gerenciar`)
- [x] Interfaces desacopladas permitem evolução sem retrabalho

## Riscos Iniciais

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| Divergência visual entre implementação e os 6 prints de referência | Média | Alto | Obrigatório testes E2E Playwright (desktop e mobile) com captura de screenshot e comparação visual com o design |
| Dados/arquivos no `IndexedDB` ficarem restritos ao navegador local nesta fase | Alta | Médio | Escopo explícito de validação pelo regente com `NEXT_PUBLIC_USER_ROLE`; Próxima Fase pluga Postgres + Telegram/B2 |

## Fora de Escopo

- **Nesta Fase Atual (Fica para Próxima Fase):** Tela de Estudo (`/m/[id]`), Gestão de Membros (`Membros` / `Convidar membros`), PostgreSQL (`choirmember`) + Kysely + `pg` + Testcontainers, Supabase Auth Google (`REGENTE_EMAILS`), Telegram Bot/Webhook (`< 20 MB`) e Backblaze B2 (`>= 20 MB`).
- **Removido definitivamente:** código de acesso do coral (`ALVORADA-26`), sessão anônima, escolha/seletor de `Meu naipe`, Edge Functions Deno e Lixeira (`removida_em` / 30 dias / `pg_cron`).
- **Etapas futuras do produto:** `Treinar`, `Desafios`, `Estatísticas`, `Conquistas`, app montador desktop.
