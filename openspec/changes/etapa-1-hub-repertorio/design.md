# Design — Etapa 1: Hub de Repertório (`genova.choirmember`)

## Arquitetura Geral
- **Frontend PWA (`apps/web`)**: Next.js (App Router, modo SPA/client-heavy), Tailwind CSS com tokens do [design-system.md](../../../docs/design-system.md) ("Alvorada Arcade (tons suaves)" — `#D48E6A`, `#FAF3ED`, `#245940`, `#E3C35B`, fontes `Ranchers`, `Capriola`, `Reddit Mono`), Serwist para Service Worker e cache offline, PDF.js para renderização de partituras.
- **Backend 100% Offline em Dev (`supabase/`)**:
  - Rodado localmente em containers Docker via `supabase start` (ou `docker-compose` / Supabase CLI), sem dependência de cloud em desenvolvimento.
  - Tabelas com **RLS habilitado na mesma migration**: `corais`, `membros`, `acessos`, `pastas`, `musicas`, `arquivos`.
  - Storage privado: buckets `partituras` e `audios` com políticas RLS e geração de Signed URLs.
  - Edge Function `validar-codigo`: recebe `{ coralSlug, codigo }`, normaliza (remove espaços, uppercase/lowercase), compara hash SHA-256/bcrypt, aplica rate limit (5 falhas -> bloqueio 1 min) e cria sessão anônima no Supabase Auth com `acessos(usuario_id, coral_id)`.
  - `pg_cron`: job diário que remove definitivamente músicas e objetos do Storage com `removida_em < now() - interval '30 days'`.

## Decisões Técnicas
1. **Conversão de Áudio (AAC mono 64 kbps)**:
   - Usar WebCodecs / FFmpeg.wasm (`@ffmpeg/ffmpeg`) no browser do regente antes do upload para `audios`, garantindo tamanho reduzido (~2 MB / 4 min) e compatibilidade iOS/Android.
2. **Player Contínuo na Troca de Naipe (RF11)**:
   - Manter `HTMLAudioElement` único controlado por hook/store React (`currentTime`, `playbackRate`, `preservesPitch = true`, `loopRange = [a, b]`). Ao trocar naipe, salvar `currentTime` e `wasPlaying`, trocar `src` para a Signed URL do novo naipe, aguardar `loadedmetadata`, restaurar `currentTime` e `playbackRate`, e chamar `play()` se estava tocando.
3. **Estratégia de Testes E2E (>= 80% dos casos de uso)**:
   - Playwright rodando contra `apps/web` + Supabase local em Docker (ou seed determinístico).
   - Casos de uso cobertos:
     1. Primeiro acesso com código válido + escolha de naipe + redirecionamento.
     2. Código inválido + bloqueio após 5 tentativas.
     3. Link direto de música (`/m/[id]`) antes e depois de autenticar.
     4. Busca sem acentos e troca de abas de pasta (incluindo `Arquivo`).
     5. Troca de `Meu naipe` no Repertório persistida.
     6. Estudo: renderização PDF + zoom + observação expansível.
     7. Estudo: player tocar/pausar, -10s/+10s, velocidade, loop A-B e troca de naipe mantendo posição.
     8. Painel do regente: criar/arquivar pasta, cadastrar música, substituir áudio mantendo link, Lixeira (remover/restaurar) e troca de código invalidando sessão anterior.
