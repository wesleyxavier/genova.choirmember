## Visão

**Problema:** O acesso ao Kit de Ensaio do Coral depende de credenciais estáticas compartilhadas por e-mail e PIN em variáveis de ambiente, sem identidade individual nem gestão básica de membros autorizados. O envio próprio de e-mails de verificação também esbarra em limites operacionais de entrega.
**Solução:** Adicionar Login Social com Google via **Appwrite Auth** (plano Free), usando o Appwrite exclusivamente como provedor OAuth para emitir um JWT de curta duração. A API Rust (`apps/api`) valida o JWT no Appwrite, verifica o e-mail em uma allowlist básica de membros com papel (`conductor` ou `chorister`) e emite o cookie `coral_session` existente no MongoDB. Incluir guia passo a passo de configuração no Appwrite Cloud e Google Cloud Console.
**Usuários-alvo:** Regente (`conductor`), que gerencia membros autorizados e acessa todo o painel; Coralista (`chorister`), que entra com sua conta Google pessoal para estudar partituras e áudios.

## Mapa Funcional

```mermaid
mindmap
  root((Login Social Google via Appwrite))
    Autenticação Social
      Login com Google
        Botão Entrar com Google em /entrar
        Redirecionamento OAuth2 via Appwrite Web SDK
        Callback em /entrar/callback e criação de JWT
      Troca de Sessão
        POST /api/auth/social valida JWT no Appwrite
        Consulta allowlist por e-mail normalizado
        Emite cookie coral_session no MongoDB
      Coexistência e Feature Flag
        Manter login e-mail e PIN como fallback
        Ocultar botão Google se Appwrite não configurado
    Allowlist Básica de Membros
      Bootstrap Seguro
        REGENTE_EMAIL sempre autorizado como conductor
      Gestão pelo Regente
        Listar membros autorizados
        Adicionar e-mail com papel conductor ou chorister
        Alterar papel de membro existente
        Remover acesso com proteção do último regente
      Bloqueio de Acesso
        403 claro para e-mail Google sem convite
    Configuração e Infraestrutura
      Configuração Pública Runtime
        GET /config.json expõe socialAuth enabled endpoint projectId
      Keepalive (4 dias)
        POST /api/cron/heartbeat checa cron_runs (appwrite_keepalive)
        Faz GET no Appwrite só após 4+ dias sem ping OK
      Guia Appwrite e Google Console
        Passo a passo completo no design.md
        Checklist manual antes de validação real
```

## Jornadas de Usuário

### Coralista / Regente (Login Social Google)

```mermaid
flowchart TD
    A([Usuário em /entrar]) --> B{Login Google habilitado?}
    B -->|Não| C[Usa e-mail e PIN atual]
    B -->|Sim| D[Clica em Entrar com Google]
    D --> E[Appwrite OAuth2 redireciona para Google]
    E --> F[Usuário autoriza conta Google]
    F --> G[Retorna para /entrar/callback]
    G --> H[Frontend gera JWT Appwrite e envia POST /api/auth/social]
    H --> I{JWT válido no Appwrite?}
    I -->|Não| J[Exibe erro e volta para /entrar]
    I -->|Sim| K{E-mail na allowlist ou REGENTE_EMAIL?}
    K -->|Não| L[403: Acesso não liberado. Peça ao regente para convidar email]
    K -->|Sim| M[API cria coral_session com papel da allowlist]
    M --> N([Redireciona para rota segura next ou Início])
```

### Regente (Gestão Básica de Membros Autorizados)

```mermaid
flowchart TD
    A([Regente autenticado em modo conductor]) --> B[Acessa /gerenciar/membros]
    B --> C[Visualiza lista de membros e papel atual]
    C --> D{Qual ação?}
    D -->|Adicionar| E[Informa e-mail Google e papel]
    E --> F{E-mail válido e não duplicado?}
    F -->|Não| G[Exibe erro de validação]
    F -->|Sim| H[Salva membro na allowlist]
    D -->|Alterar papel| I{Rebaixar último regente?}
    I -->|Sim| J[Bloqueia com aviso]
    I -->|Não| K[Atualiza papel na allowlist]
    D -->|Remover| L[Confirma via ConfirmDialogHost]
    L --> M{É o último regente?}
    M -->|Sim| J
    M -->|Não| N[Remove membro da allowlist]
```

## Arquitetura Macro

```mermaid
graph LR
    U([Navegador / PWA<br/>apps/web]) -->|1. OAuth2 Google| AW[Appwrite Cloud<br/>Auth Free]
    AW -->|2. Consentimento| GG[Google OAuth2]
    U -->|3. POST /api/auth/social<br/>JWT + client_mode + device_id| API[API Rust/Axum<br/>apps/api]
    API -->|4. GET /v1/account<br/>X-Appwrite-JWT| AW
    API -->|5. Busca e-mail/papel| DB[(Catalog Store<br/>Postgres ou Mongo)]
    API -->|6. Grava coral_session| SESS[(MongoDB<br/>Sessions / Rate Limit)]
    API -->|7. Set-Cookie coral_session| U
```

## Funcionalidades por Área

| Área | Funcionalidade | Ator | Prioridade | Complexidade |
| --- | --- | --- | --- | --- |
| Auth Social | Botão Entrar com Google + callback OAuth Appwrite | Coralista / Regente | Alta | M |
| Auth Social | Endpoint `POST /api/auth/social` com validação JWT no Appwrite | Sistema (`apps/api`) | Alta | M |
| Auth Social | Exposição segura em `GET /config.json` (`socialAuth`) | Sistema (`apps/api`) | Alta | P |
| Auth Social | Fallback e-mail + PIN preservado e flag quando sem env | Coralista / Regente | Alta | P |
| Allowlist | Modelo `Member` + porta `MemberRepository` (Memory/Mongo/Postgres) | Sistema (`apps/api`) | Alta | M |
| Allowlist | Endpoints `GET/POST /api/members` e `PATCH/DELETE /api/members/{id}` | Regente | Alta | M |
| Allowlist | Tela `/gerenciar/membros` (listar, adicionar, trocar papel, remover) | Regente | Alta | M |
| Allowlist | Bloqueio `403` claro para conta Google não convidada | Coralista | Alta | P |
| Allowlist | Proteção contra remover/rebaixar o último `conductor` | Regente | Alta | P |
| Docs/Setup | Guia passo a passo de configuração no Appwrite Cloud e Google | Dono do projeto | Alta | P |

## Critérios de Viabilidade

- [x] Plano Free do Appwrite Cloud suporta Google OAuth e até 75.000 MAUs.
- [x] Fluxo JWT Appwrite + `coral_session` preserva `origin_guard`, cookies `HttpOnly; SameSite=Lax; Secure` e proxy `/api/:path*` na Vercel.
- [x] API Rust já possui padrão Ports & Adapters (`CATALOG_STORE=postgres|mongo`) e SQLx migrations com RLS.
- [x] Coexistência com login e-mail + PIN evita quebra de testes E2E e desenvolvimento offline.
- [ ] Configuração manual do projeto Appwrite Cloud e credenciais Google OAuth (pré-requisito externo para teste real em produção/staging).
- [x] Estratégia de prevenção de pausa por inatividade (1 semana) no plano Free do Appwrite: ping autenticado a cada 4 dias acionado dentro do `POST /api/cron/heartbeat` existente (controlado por `appwrite_keepalive` em `cron_runs` e `APPWRITE_KEEPALIVE_API_KEY` com escopo `users.read`).

## Riscos Iniciais

| Risco | Probabilidade | Impacto | Mitigação |
| --- | --- | --- | --- |
| Appwrite Cloud Free pausa projeto após 1 semana sem uso | Baixa | Alto | `POST /api/cron/heartbeat` (`pg_cron`) executa leitura autenticada a cada 4 dias (com retry automático no dia seguinte se falhar) via `APPWRITE_KEEPALIVE_API_KEY` (`users.read`); e-mail + PIN segue como fallback. |
| Terceiro serviço externo além de MongoDB e Supabase Postgres | Alta | Médio | Isolar Appwrite atrás do port `SocialAuthVerifier`; manter login e-mail + PIN funcional como fallback imediato. |
| Configuração incorreta de Redirect URI no Google/Appwrite ou plataforma Web ausente | Média | Médio | Documentar passo a passo exato no `design.md` com URIs para `localhost` e domínio Vercel. |
| Regente se trancar fora da allowlist ao remover o próprio acesso | Baixa | Alto | `REGENTE_EMAIL` atua sempre como `conductor` de bootstrap e backend impede remover/rebaixar o último `conductor`. |

## Fora de Escopo

- Múltiplos corais por usuário e seletor de troca de coral (`RF42`).
- Sincronização de naipe na nuvem entre dispositivos (`RF43`).
- Migração automática do naipe local ou desativação automática do login por código/PIN (`RF44`).
- Substituir `coral_session` no MongoDB pelas sessões do Appwrite.
- Mensagem pronta para WhatsApp e convite em lote com importação CSV/planilha (a tela básica aceita 1 e-mail por vez neste recorte).
- Outros provedores sociais além de Google (GitHub, Apple, Microsoft).
- Alterar o fluxo de upload/Blob ou catálogo de músicas.
