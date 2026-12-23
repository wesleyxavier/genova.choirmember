## Fluxo de Navegação

```mermaid
graph TD
    A([Usuário sem sessão]) --> B["/entrar (LoginPage)"]
    B -->|Entrar com e-mail e PIN| C["/ (Início)"]
    B -->|Clica em Entrar com Google| D["Google OAuth via Appwrite"]
    D -->|Sucesso| E["/entrar/callback (SocialCallbackPage)"]
    D -->|Cancelado ou erro OAuth| B
    E -->|200 coral_session criada| C
    E -->|403 não convidado ou erro| B
    C -->|Regente em modo conductor| F["/gerenciar (ManagePage)"]
    F -->|Aba / Card Membros| G["/gerenciar/membros (MembersPage)"]
    G -->|ConfirmDialogHost| G
```

## Telas

### Tela de Login (`/entrar`)

**Rota:** `/entrar`
**Ator:** Coralista, Regente
**Use Cases atendidos:** UC-01, UC-02, UC-03, UC-04

#### Wireframe

```text
+--------------------------------------------------+
|  [Logo Kit de Ensaio do Coral]                   |
+--------------------------------------------------+
|                                                  |
|        +----------------------------------+      |
|        | [Aviso: Acesso não liberado...]  |      |
|        |  (quando voltar de 403/erro)     |      |
|        |                                  |      |
|        | [Icon] Entrar                    |      |
|        |        Coral IPB Jardim Alvorada |      |
|        |                                  |      |
|        | [  G  Entrar com Google       ]  |      |  <- só se socialAuth.enabled
|        |                                  |      |
|        | ------------- ou --------------  |      |  <- só se socialAuth.enabled
|        |                                  |      |
|        | E-mail                           |      |
|        | [______________________________] |      |
|        | PIN                              |      |
|        | [__________________________ O ] |      |
|        |                                  |      |
|        | [          Entrar              ] |      |
|        +----------------------------------+      |
|                                                  |
+--------------------------------------------------+
```

#### Estados da Tela
- **Padrão (Appwrite habilitado):** botão `"Entrar com Google"` visível acima do divisor `"ou"` e formulário e-mail + PIN abaixo.
- **Padrão (Appwrite desabilitado):** apenas formulário e-mail + PIN, sem divisor nem botão Google.
- **Loading (redirect OAuth):** botão Google desabilitado com indicador de carregamento.
- **Erro OAuth / não convidado:** alerta visual acima do título (ex.: `"Acesso não liberado. Peça ao regente para convidar <email>"`).
- **Erro PIN / bloqueio 429:** mantém comportamento atual intacto.

#### Componentes
- `SocialLoginButton` (molecule) — botão branco com borda `#E5E7E6`, ícone Google e texto via `useI18n`.
- `SocialAccessNotice` (molecule) — banner de erro de acesso não liberado/OAuth/provedor indisponível.
- `LoginPage` (page) — compõe `SocialLoginButton` e o formulário existente.

#### Ações e Navegação
- **[Entrar com Google]** → inicia OAuth2 no Appwrite (`createOAuth2Token`) → redireciona para Google e depois `/entrar/callback?userId=...&secret=...`.
- **[Entrar]** → fluxo existente `POST /api/auth/login` → navega para `next` ou `/`.

---

### Callback de Login Social (`/entrar/callback`)

**Rota:** `/entrar/callback`
**Ator:** Coralista, Regente
**Use Cases atendidos:** UC-01, UC-02, UC-03

#### Wireframe

```text
+--------------------------------------------------+
|  [Logo Kit de Ensaio do Coral]                   |
+--------------------------------------------------+
|                                                  |
|        +----------------------------------+      |
|        |                                  |      |
|        |       (o) Validando acesso...    |      |
|        |   Aguarde um instante.           |      |
|        |                                  |      |
|        |   [Quando erro / 403:]           |      |
|        |   Acesso não liberado.           |      |
|        |   Peça ao regente para convidar  |      |
|        |   visitante@gmail.com            |      |
|        |                                  |      |
|        |   [ Voltar para entrar ]         |      |
|        +----------------------------------+      |
|                                                  |
+--------------------------------------------------+
```

#### Estados da Tela
- **Loading:** spinner verde `#1F6B4A` com texto `"Validando acesso..."` enquanto cria JWT e chama `POST /api/auth/social`.
- **Erro `403 MEMBER_NOT_ALLOWED`:** mensagem clara com o e-mail Google normalizado e botão `"Voltar para entrar"`.
- **Erro `403 EMAIL_NOT_VERIFIED`:** mensagem orientando usar conta Google verificada.
- **Erro `401` / `502` / `503` / rede:** mensagem amigável de indisponibilidade com ação para voltar a `/entrar` (onde e-mail/PIN segue disponível).
- **Sucesso:** redireciona imediatamente para rota segura `next` ou `/`.

#### Componentes
- `SocialCallbackPage` (page) — orquestra troca de JWT via `AppwriteSocialAuthClient` e `postSocialLogin`.

#### Ações e Navegação
- **[Load]** → executa UC-01 uma única vez (protegido contra StrictMode double-invoke via ref).
- **[Voltar para entrar]** → navega para `/entrar`.

---

### Gestão Básica de Membros (`/gerenciar/membros`)

**Rota:** `/gerenciar/membros`
**Ator:** Regente (`mode == conductor`)
**Use Cases atendidos:** UC-05

#### Wireframe

```text
+--------------------------------------------------+
|  [Header: Início | Repertório | Gerenciar | AV]  |
+--------------------------------------------------+
|  < Voltar para Gerenciar                         |
|  Membros autorizados                             |
|  Gerencie quem pode entrar com conta Google.     |
|                                                  |
|  +--------------------------------------------+  |
|  | Adicionar membro                           |  |
|  | E-mail Google                              |  |
|  | [maria@gmail.com___________] [Coralista v] |  |
|  |                            [+ Adicionar ]  |  |
|  +--------------------------------------------+  |
|                                                  |
|  +--------------------------------------------+  |
|  | regente@ipb.org.br   [Principal] [Regente] |  |
|  |                      (protegido)           |  |
|  |--------------------------------------------|  |
|  | maria@gmail.com      Maria Silva           |  |
|  |                      [Coralista v] [Remover]  |
|  +--------------------------------------------+  |
+--------------------------------------------------+
```

#### Estados da Tela
- **Vazio:** exibe apenas o card de adição e estado vazio `"Nenhum membro cadastrado ainda"` (além do regente de bootstrap quando aplicável).
- **Loading:** skeleton/indicador enquanto carrega `GET /api/members` (sempre `cache: "no-store"`, sem snapshot no IndexedDB) ou mutação está pendente.
- **Erro de validação:** borda vermelha e mensagem abaixo do campo de e-mail (formato inválido ou duplicado `409`).
- **Erro de servidor / `LAST_CONDUCTOR`:** banner de erro amigável via i18n sem perder o estado real da lista.
- **Sucesso:** feedback visual discreto e lista atualizada.

#### Componentes
- `MemberInviteForm` (molecule) — input de e-mail + select de papel (`Coralista`/`Regente`) + botão `"Adicionar"` (verde `#2F7D5B`).
- `MemberRow` (molecule) — exibe e-mail, `display_name` (se disponível), badge `"Principal"` quando `isBootstrap: true`, seletor de papel e botão `"Remover"`.
- `MemberList` (organism) — agrupa linhas e estado vazio.
- `MembersPage` (page) — compõe formulário, lista e chama `openConfirmDialog` (`ConfirmDialogHost`) antes de remover.

#### Ações e Navegação
- **[Voltar para Gerenciar]** → navega para `/gerenciar`.
- **[Adicionar]** → `POST /api/members` → recarrega/atualiza lista.
- **[Trocar papel]** → `PATCH /api/members/{id}` → desabilitado para registro bootstrap ou último regente.
- **[Remover]** → `openConfirmDialog` → se confirmado, `DELETE /api/members/{id}`.
