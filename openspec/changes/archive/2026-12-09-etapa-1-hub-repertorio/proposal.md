# Proposal — Etapa 1: Hub de Repertório (`genova.choirmember`)

## Why
Hoje os coralistas da IPB do Jardim Alvorada recebem partituras (PDF) e áudios por naipe soltos no WhatsApp e Google Drive. É difícil organizar o repertório por apresentação e manter tudo acessível no celular.

Esta mudança entrega a **Fase Atual (Validação Inicial — 100% Browser na Netlify)** fiel aos layouts de referência (**Início**, **Repertório** e **Gerenciar**), com alternância de visão via `NEXT_PUBLIC_USER_ROLE=regente|coralista`, sem login, sem backend remoto e persistindo dados e binários no **`IndexedDB`** atrás de interfaces desacopladas para plugar **PostgreSQL (Kysely + `pg` + Testcontainers)**, **Supabase Auth Google (`REGENTE_EMAILS` + `membros`)**, **Tela de Estudo** e **Storage Híbrido (Telegram + Backblaze B2)** na Próxima Fase.

## What Changes
1. **Remoção do modelo anterior:**
   - Remover `supabase/`, `@supabase/supabase-js`, código de acesso do coral (`codigo_acesso_hash`, `acessos`, `tentativas_codigo`, `TelaPrimeiroAcesso`), seletor `Meu naipe`, Lixeira (`removida_em`, `pg_cron`) e tela de Estudo `/m/[id]` (adiada para a Próxima Fase).
2. **Entrada Direta & Alternância de Visão (`NEXT_PUBLIC_USER_ROLE`):**
   - Sem login nesta fase: entra direto no app.
   - `NEXT_PUBLIC_USER_ROLE=regente` (padrão) exibe visão do Regente; `NEXT_PUBLIC_USER_ROLE=coralista` exibe visão do Coralista.
   - Menu (top nav no desktop, bottom nav no mobile) mantém layout completo das imagens de referência com telas futuras (`Treinar`, `Desafios`, `Estatísticas`, `Conquistas`, `Convidar membros`, `Perfil`) visíveis porém **desabilitadas**.
3. **Telas Ativas Fiéis ao Design ("Alvorada Arcade"):**
   - **Início (`/`):**
     - Modo Regente: cabeçalho verde (`Painel do Regente` / `Bem-vindo, Maestro!`), `Seu coral` (link copiável, métricas locais, `Precisa de atenção`, atalhos) e `Seu ensaio` (`Continue de onde parou`, atalhos).
     - Modo Coralista: cabeçalho (`Olá, Coralista!`), `Continue de onde parou`, `Recado do regente`, `Novidades` (`Novo`/`Atualizado`) e atalhos.
   - **Repertório (`/repertorio`):** busca (`Buscar música...`), abas por Apresentações (`atual` com cache offline em lote vs `passado` com link do Google Drive e acesso 1 a 1 sob demanda), cards em 2 colunas (desktop) / 1 coluna (mobile) listando faixas (`Completa`, `Sem vocais`, `Soprano`, `Contralto`, `Tenor`, `Baixo`).
   - **Gerenciar (`/gerenciar`):** layout mestre-detalhe (acordeão de apresentações à esquerda + `+ Nova música` / `+ Nova apresentação` + formulário `Editar música` à direita com PDF `Visualizar`/`Substituir`/`⬇`, áudios com `▶`/`Substituir`/`⬇` salvos no `IndexedDB`, e `Excluir` permanente sem Lixeira).
4. **Qualidade Obrigatória:**
   - Testes unitários (Vitest).
   - Testes E2E (Playwright) com captura de screenshots (desktop e mobile) e comparação visual fiel ao design de referência.

## Out of Scope
- **Próxima Fase:** Tela de Estudo (`/m/[id]`), Gestão de Membros + Login Google (Supabase Auth + `REGENTE_EMAILS`), PostgreSQL (`choirmember`) + Kysely + `pg` + Testcontainers, Telegram Bot/Webhook (`< 20 MB`) e Backblaze B2 (`>= 20 MB`).
- **Removido definitivamente:** código de acesso do coral, escolha de `Meu naipe`, Deno/Edge Functions e Lixeira.
- **Etapas futuras:** `Treinar`, `Desafios`, `Estatísticas`, `Conquistas`.

## Impact
- **Removido:** `supabase/`, `apps/web/src/lib/supabase.ts`, componentes de código do coral, seletor de naipe, Estudo `/m/[id]` (temporariamente) e Lixeira.
- **Novo / Atualizado:** `apps/web/src/lib/` (interfaces + `IndexedDB`), `apps/web/src/components/`, `apps/web/src/app/`, `apps/web/e2e/`, `openspec/config.yaml`, `README.md`, `docs/PRD.md`, `AGENTS.md`.
