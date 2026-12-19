## Princípio

Esta migração **não redesenha** nenhuma tela. As telas existentes mantêm o visual atual do código e do design de referência em `docs/design/`. Este documento registra só o que muda: estados novos, textos novos e uma sobreposição nova. Não há wireframe novo para tela existente, porque um wireframe novo poderia divergir do design atual.

Referências de visual (o código atual é a fonte):
- Login: `apps/web/src/app/entrar/page.tsx`
- Faixa offline: `apps/web/src/client/presentation/components/molecules/OfflineBanner.tsx`
- Modal base: `apps/web/src/client/presentation/components/molecules/ConfirmDialog.tsx`
- Ações de arquivo: `apps/web/src/client/presentation/components/molecules/SongFileActions.tsx`

Nota: `docs/design-system.md`, citado no `AGENTS.md`, não existe no repositório.

## Fluxo de Navegação

```mermaid
graph TD
    A([Abre o app]) --> B{Sessão válida?}
    B -->|Sim| H[Home /]
    B -->|Não| L[/entrar]
    L -->|Login ok| N{next seguro?}
    N -->|Sim| R[Rota pedida]
    N -->|Não| H
    L -->|Senha errada| L
    L -->|5 falhas| LB[/entrar bloqueado com contagem/]
    LB -->|Tempo acabou| L
    H --> U{Usuário age}
    R --> U
    U -->|Web: mais de 15 min inativo| SE[/entrar?expired=1: aviso de sessão expirada]
    U -->|Web: mais de 2 h sem rede| OL[Sobreposição: sem conexão há muito tempo]
    OL -->|Rede volta| LO[Chama logout] --> SE
    U -->|PWA: faltam 5 dias ou menos| RN[Renova em silêncio] --> U
    U -->|Corista em rota de regente| H
    U -->|Sem rede e arquivo sincronizado| M[Música offline: PDF e áudio]
    U -->|Sem rede e arquivo não sincronizado| MI[Aviso: arquivo indisponível offline]
    SE --> L
```

## Telas

### Login (tela existente, só deltas)

**Rota:** `/entrar` (aceita `?next=<rota>` e `?expired=1`)
**Ator:** Regente, Corista
**Use Cases atendidos:** UC-01, UC-03, UC-04, UC-05

#### Mudanças sobre a tela atual
- O rótulo do campo "PIN" passa a ser "Senha" (`pt-BR`), "Password" (`en-US`) e "Contraseña" (`es-ES`). O campo aceita qualquer texto. Variáveis, campo da API e specs continuam `pin`.
- Com `?expired=1`, aparece uma faixa informativa no topo do cartão com o texto `authPin.sessionExpiredWarning` (já existe no i18n). Sem o parâmetro, a faixa não aparece.
- O login envia `client_mode` e `device_id` no corpo. Não há elemento visual novo.
- O código troca `window.location.assign` e `next/*` por React Router, sem mudar o comportamento. O redirecionamento continua aceitando só caminho local.

#### Estados da Tela
- **Vazio, Loading, Erro de validação, Erro de credencial, Bloqueado e Erro de servidor:** sem mudança. Continuam como na tela atual (contagem de bloqueio por `retryAfterSeconds`, tentativas restantes por `remainingAttempts`).
- **Sessão expirada (novo):** faixa informativa visível, formulário normal abaixo.
- **Origem recusada (`403`) ou `device_id` inválido (`400`):** mostram `authPin.serverError`.

#### Componentes
- Tela e formulário existentes (`BrandLogo`, campos, botão).
- `SessionExpiredNotice` (molecule, novo): faixa com o texto de sessão expirada, no mesmo estilo de aviso do app.
- `device-id` e `client-mode` (infrastructure, sem UI).

#### Ações e Navegação
- **[Entrar]** → UC-01 → `next` (se seguro) ou `/`.
- **Sessão válida ao abrir `/entrar`** → redireciona para `next` ou `/`, como hoje.

---

### Sobreposição de bloqueio por tempo sem rede (nova, só web)

**Rota:** sobreposição sobre a rota atual. Não troca a URL.
**Ator:** Regente, Corista na web
**Use Cases atendidos:** UC-03

#### Base visual
Segue o `ConfirmDialog`: camada `fixed inset-0 z-50` com fundo `bg-black/45`, cartão centralizado, `role="dialog"` e `aria-modal="true"`. Usa o ícone `WifiOff` do `OfflineBanner`. Os tokens de cor e tipografia são os do código atual. A sobreposição **não fecha** com `Esc` nem por clique fora, ao contrário do `ConfirmDialog`.

#### Conteúdo
- Título: "Sem conexão há muito tempo".
- Mensagem: "Por segurança, sua sessão será encerrada assim que a internet voltar."
- Botão único: "Tentar novamente".
- Textos em `pt-BR`, `en-US` e `es-ES`.

#### Estados da Tela
- **Aguardando rede:** botão habilitado. A tela escuta `online` e `offline`.
- **Loading:** a rede voltou. O app chama `POST /api/auth/logout`, o botão fica desabilitado e mostra "Encerrando…".
- **Erro de servidor:** o logout falha. O app tenta de novo e mantém o bloqueio.
- **Sucesso:** o logout conclui e o app vai para `/entrar?expired=1`.
- **Vazio e Erro de validação:** não se aplicam.

#### Componentes
- `SessionLockOverlay` (organism, novo), construído sobre o mesmo padrão do `ConfirmDialog`.
- `Button` existente.
- `session.worker.ts` marca `pendingLogout` e dispara o logout.

#### Ações e Navegação
- **[Tentar novamente]** → confere a rede → se online, chama o logout (UC-03 e UC-05) → `/entrar?expired=1`.
- **Rede volta sozinha** → faz o mesmo sem clique.
- **Recarregar com `pendingLogout` gravado** → a sobreposição reaparece antes de qualquer outra tela.

---

### Repertório e arquivos do corista (tela existente, só deltas)

**Rota:** `/repertorio` e cartões do corista na home
**Ator:** Corista
**Use Cases atendidos:** UC-08

#### Mudanças sobre a tela atual
- Visual e componentes não mudam (`OfflineBanner`, `SongCard`, `HomeChoristerCards`, `SongFileActions`).
- O armazenamento offline de arquivos continua no **Cache Storage** (`SONG_FILES_CACHE`).
- Os caches de página e de payload RSC (`CHORISTER_PAGES_CACHE` e `CHORISTER_RSC_CACHE`) são removidos, pois só existiam por causa do Next. A casca da SPA vem do precache do service worker.
- As chamadas `/api/*` nunca vêm do cache do service worker. Só `GET /api/files/:key` completo (`200`) é guardado pelo código de sync, como hoje.

#### Estados da Tela
- **Offline com arquivo sincronizado:** o `OfflineBanner` aparece e o PDF e o áudio funcionam.
- **Offline com arquivo não sincronizado:** `library.fileUnavailable`.
- **Erro de arquivo:** `library.fileLoadError`.
- **Demais estados (vazio, loading, sucesso):** sem mudança.

#### Componentes
- Todos existentes. `ChoristerOfflineSync` passa a sincronizar só os arquivos.

#### Ações e Navegação
- Sem mudança de ação ou de navegação.
