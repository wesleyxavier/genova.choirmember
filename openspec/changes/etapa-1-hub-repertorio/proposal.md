# Proposal — Etapa 1: Hub de Repertório (`genova.choirmember`)

## Why
Hoje os coralistas da IPB do Jardim Alvorada recebem partituras (PDF) e áudios por naipe soltos no WhatsApp e Google Drive. É difícil encontrar a versão correta do naipe, arquivos atualizados se perdem e não é possível ouvir o áudio enquanto lê a partitura na mesma tela.

A Etapa 1 entrega o **Hub de Repertório** do **Kit de Ensaio do Coral — IPB**: um PWA instalável, com acesso por link + código do coral (sem criação de conta para o coralista) e painel administrativo para o regente (login Google), rodando em desenvolvimento 100% offline com Supabase em Docker.

## What Changes
1. **Infraestrutura e Backend Offline (Supabase + Docker)**:
   - Schema PostgreSQL com `corais`, `membros`, `acessos`, `pastas`, `musicas`, `arquivos` e RLS obrigatório por coral.
   - Edge Function `validar-codigo` (valida hash do código de acesso, rate limit de 5 erros/1 min e cria sessão anônima vinculada ao coral).
   - Buckets privados no Storage (`partituras`, `audios`) com URLs assinadas.
   - Job `pg_cron` para limpeza definitiva da Lixeira após 30 dias (`removida_em`).
   - Seed inicial com coral, pastas e músicas de exemplo para dev e testes.
2. **PWA Next.js (`apps/web`) — Design System "Alvorada Arcade (tons suaves)"**:
   - **Tela 0 — Primeiro acesso**: código do coral (case-insensitive, sem espaços) + escolha do naipe padrão (Soprano, Contralto, Tenor, Baixo) + redirecionamento para link direto da música se aplicável.
   - **Tela 1 — Repertório**: cabeçalho verde IPB, busca instantânea sem acentos, seletor de "Meu naipe", abas de pastas (incluindo "Arquivo" para arquivadas), cartões com selos "Novo"/"Atualizado", modo offline para músicas em cache e estados vazios/loading.
   - **Tela 2 — Estudo da música**: visualizador PDF.js com rolagem e zoom (+/− e pinça), player fixo no rodapé (`preservesPitch`), troca rápida de naipe mantendo posição/velocidade/A-B, velocidade `0,75x / 1x / 1,25x`, ±10 s, loop A-B, observação do regente expansível, compartilhamento de link permanente, download offline e Media Session API (controles na tela de bloqueio).
   - **Tela 3 — Painel do regente**: login Google, gestão de pastas (criar, renomear, ordenar, arquivar), cadastro/edição de música sem alterar o link permanente, conversão de áudio client-side/browser para AAC mono 64 kbps (ou fallback validado), upload de PDF (até 10 MB) com barra de progresso e controle de cota (300 MB/coral), troca de código de acesso (invalidando sessões anônimas anteriores) e Lixeira (restaurar/excluir).
3. **Qualidade & E2E**:
   - Suite Playwright cobrindo no mínimo **80% dos casos de uso** da Etapa 1 (acesso por código, troca de naipe, busca, estudo PDF+áudio, troca de naipe sem perder posição, painel do regente, lixeira e troca de código).

## Out of Scope (Etapas Futuras)
- Etapa 2: Tela Treinar (detecção de pitch / piano roll) e app montador desktop (.NET/Avalonia).
- Etapa 3: Login Google por convite para coralistas e múltiplos corais por pessoa.
- Etapa 4: Modo desafio (trilha, XP, ofensiva e conquistas).

## Impact
- **Novo código:** `apps/web/`, `supabase/migrations/`, `supabase/functions/validar-codigo/`, `supabase/seed.sql`.
- **Dependências:** Next.js, Tailwind CSS, Serwist, PDF.js, `@supabase/supabase-js`, Playwright, Vitest.
