# Kit de Ensaio do Coral — Casos de uso para testes E2E (Etapa 1)

Escopo: dashboards (regente e coralista) e cadastros (músicas, importação do Drive, apresentações, recados, configurações, lixeira). **Fora de escopo nesta etapa:** player, PDF, download para uso offline (etapa Estudo).

Convenções:
- **P0** = bloqueia a entrega · **P1** = importante · **P2** = desejável.
- "Regente" = autenticado com o **PIN** (`REGENTE_PIN`, sessão `iron-session` em cookie). Só existe um regente humano. "Coralista" = sem login.
- Cada caso deve começar de um banco conhecido (seção 0) e ser independente dos demais.
- Ferramenta: Playwright (Chromium + WebKit/mobile). Casos marcados 📱 rodam também em viewport de celular (390×844).

---

## 0. Preparação do ambiente de teste

| Item | Valor |
|---|---|
| MongoDB | instância de teste (Docker), banco vazio recriado antes de cada arquivo de teste |
| Variáveis | `REGENTE_PIN=123456` (texto puro no `.env`), `SESSION_SECRET` fixo de teste (≥ 32 caracteres), `MONGODB_URI` do banco de teste |
| Google Drive | **dublê (mock)** das chamadas do Drive por padrão; 1–2 casos de fumaça contra um Drive real de teste (marcados 🔗) |
| Conversão Opus | arquivos MP3 pequenos (≈3 s) em `fixtures/` para a conversão no navegador não demorar |
| Relógio | permitir avançar a data (para o caso de lixeira de 30 dias) |

### Massa de dados padrão ("seed")
- Coral: `Coral Jardim Alvorada`, `regenteName` vazio.
- Naipes: Soprano (S), Contralto (C), Tenor (T), Baixo (B).
- Músicas:
  - **Hino Novo** — completa (PDF, S, C, T, B, Todos).
  - **Castelo Forte** — sem PDF.
  - **Grandioso És Tu** — sem Tenor e Baixo, com Playback.
- Apresentações: **Culto de Domingo** (Publicada, 3 músicas), **Cantata de Natal** (Em preparação).
- Um recado ativo: "Ensaio extra sábado às 16h."

---

## 1. Acesso do regente (`REGENTE_PIN`, sessão `iron-session`)

- `ACC-01` (P0): Entrar com PIN correto → Início do regente, cookie `iron-session` (`httpOnly`, `Secure`, `SameSite=Lax`, 7 dias).
- `ACC-02` (P0): PIN incorreto → "PIN incorreto. Restam N tentativas.", sem cookie.
- `ACC-03` (P0): Campo vazio → erro no cliente sem requisição.
- `ACC-04` (P0): 5 erros seguidos → "Bloqueado por 1 minuto" (campo desabilitado + contagem); 6ª tentativa recusada.
- `ACC-05` (P1): Após 1 min (ou avançar relógio) → entra normalmente.
- `ACC-06` (P2): Bloqueio por IP → outro IP não fica bloqueado.
- `ACC-07` (P1): Bloqueio persiste após reiniciar servidor (`rateLimits` com TTL no MongoDB).
- `ACC-08` (P0): Sessão persiste após recarregar/fechar/reabrir (até 7 dias).
- `ACC-09` (P0): "Sair do modo regente" → remove cookie, volta a coralista, bloqueia rotas.
- `ACC-10` (P0): Sessão expirada → tela cheia de PIN, nada do regente exibido.
- `ACC-11` (P0) / `ACC-12` (P1): Cookie adulterado ou selado com outro `SESSION_SECRET` → tratado como sem sessão (`401` nas rotas 🔒, sem `500`).
- `ACC-13` (P0): URL direta sem sessão → tela cheia "Entrar no modo regente", volta à página após entrar.
- `ACC-14` (P0 📱): Estado inicial mobile/desktop (foco no PIN, "Mostrar", "Entrar", "Sou coralista").
- `ACC-15` (P1): Mostrar/ocultar PIN e Enter sem envio duplo.
- `ACC-16` (P1): "Sou coralista" vai ao Início do coralista sem criar sessão.
- `ACC-17` (P1): PIN nunca no bundle; comparação server-side com `crypto.timingSafeEqual`.
- `ACC-18` (P0): `REGENTE_PIN` ausente → recusa qualquer PIN + log claro no servidor.
- `ACC-19` (P2): Troca de `REGENTE_PIN` → PIN novo funciona após reinício.
- `API-01`..`API-04` (P0/P1): Rotas 🔒 sem cookie → `401`; leitura do coralista → `200` só publicadas; filtro por `choirId`; payload inválido → `400`.

---

## 2–12. Suítes Funcionais e Jornadas

- **Dashboard Regente (`REG-01`..`REG-11`):** saudação dinâmica, próxima apresentação, progresso de material, "Falta material", atalhos, copiar link, recado, uso do Drive, estado vazio, menu superior 📱.
- **Biblioteca e Músicas (`LIB-01`..`LIB-18`):** listagem, busca, cadastro manual, validação de título, **título duplicado bloqueado (`LIB-05`)**, upload de naipe, conversão Opus (64 kbps mono / 96 kbps estéreo), estado pendente, prévia, troca mantendo contagem, PDF/Letra, tipo inválido, **limite 10 MB para áudio e PDF (`LIB-13`)**, edição (observação ≤200), apresentações vinculadas, Lixeira, erro de envio.
- **Importação Google Drive (`IMP-01`..`IMP-17`):** origem, pasta, remoção de prefixo numérico, reconhecimento de naipes/aliases, correção na revisão, soma em música existente, desmarcar, progresso, resultado, erro parcial, retomada, histórico, pasta vazia, negação OAuth, ignorar subpasta Apresentações, fumaça 🔗.
- **Apresentações (`APR-01`..`APR-20`):** filtros, criação, validação, adicionar músicas, busca lateral, reordenar (arrastar + ↑/↓), remover, checklist, publicar com pendências, publicar/despublicar, realizada, arquivar/restaurar, duplicar, PDF geral, editar, Lixeira, **referência mantida na Lixeira e restaurada na posição original (`APR-18`)**, ordem da próxima, link público.
- **Recados (`REC-01`..`REC-07`):** criar, editar, remover, validação vazio, **limite 200 caracteres (`REC-05`)**, estado vazio, quebras de linha seguras sem HTML injetado.
- **Configurações (`CFG-01`..`CFG-16`):** naipes (listar, criar, sigla/nome únicos, editar, reordenar, desativar com arquivos, bloquear exclusão com arquivos, excluir sem uso, fixos), nome do regente/coral, Drive conectado/reconectar/desconectar, acesso (`REGENTE_PIN`), qualidade de áudio, idioma.
- **Lixeira (`TRA-01`..`TRA-11`):** listagem com dias restantes, restaurar música/apresentação, excluir definitivamente (Drive + MongoDB), esvaziar agora, cancelar, expiração 30 dias (avançar relógio 31 dias → purga oportunista), sem cron em teste, `POST /api/trash/purge` exige cookie (`401`), falha parcial no Drive, estado vazio.
- **Coralista (`COR-01`..`COR-19` 📱):** boas-vindas sem login, escolher naipe, nome opcional local, "Ainda não sei", lista dinâmica de naipes, troca de naipe, persistência local, limpar storage, abas, próxima apresentação, apenas publicadas, recado, novidades, repertório, busca, detalhe da apresentação, material geral, mensagem de etapa futura (`COR-18`), atualização no próximo carregamento.
- **Transversal & PWA (`EST-01`..`EST-10`, `PWA-01`..`PWA-03`, `VIS-01`..`VIS-06`):** loading, vazio, erro 500, offline, reconexão, dupla submissão, **última gravação vence (`EST-07`)**, 404, acentos/emoji, XSS, instalável, app shell offline, atualização, responsivo (360..1920), alvos ≥ 44 px, contraste ≥ 4,5:1, teclado, leitor de tela, estilo único verde + Inter.
- **Jornadas Ponta a Ponta (`J-01`..`J-07`):** primeiro uso regente, coralista vê publicado, completar material, despublicar/corrigir, apagar e restaurar, dois aparelhos, sessão encerrada sem perder texto.

---

## 13. Verificações Técnicas do Arquivo no Aparelho (Etapa 0 / Estudo — `OFF-01`..`OFF-10`)

Devem rodar em aparelhos reais (Android Chrome + iPhone Safari / PWA instalado):
- `OFF-01`..`OFF-03`: Baixar `.opus` do Drive para IndexedDB como `Blob` (tamanho conferido), tocar em modo avião (`URL.createObjectURL(blob)`), abrir app shell via Serwist em modo avião.
- `OFF-04`: Reprodução nativa Opus em Chrome/Android e Safari/iOS (definir se decoder WASM entra como fallback).
- `OFF-05`..`OFF-06`: `navigator.storage.persist()` e cota para ~15 músicas.
- `OFF-07`..`OFF-10`: Retomada `Range: bytes=X-`, detecção de nova versão (`md5`), limpeza de dados do site, CORS + `206 Partial Content` direto do Drive (`files/{id}?alt=media`).
