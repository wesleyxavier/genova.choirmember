## REMOVED Requirements

### Requirement: Entrada Direta no App e Alternância de Papel por Variável de Ambiente
**Reason**: O app já exige login com e-mail e PIN e não usa `NEXT_PUBLIC_USER_ROLE`. A migração para Axum move a decisão de papel para a sessão criada no servidor.
**Migration**: Usar os requisitos "Login com E-mail e PIN" e "Autorização de Papel no Servidor" abaixo.

## ADDED Requirements

### Requirement: Login com E-mail e PIN
O app SHALL exigir login com e-mail e PIN para regente (`REGENTE_EMAIL`, `REGENTE_PIN`) e para corista (`CORALISTA_EMAIL`, `CORALISTA_PIN`). O papel SHALL vir da sessão criada pelo servidor.

#### Scenario: Login do regente
- **WHEN** o visitante informa `REGENTE_EMAIL` e `REGENTE_PIN` corretos em `/entrar`
- **THEN** a API cria a sessão com papel regente e o app exibe o `Início` do Regente com `Início`, `Repertório` e `Gerenciar`.

#### Scenario: Login do corista
- **WHEN** o visitante informa `CORALISTA_EMAIL` e `CORALISTA_PIN` corretos em `/entrar`
- **THEN** a API cria a sessão com papel corista e o app exibe o `Início` do Coralista, sem os blocos administrativos nem a aba `Gerenciar`.

### Requirement: Rate Limit de Tentativas de PIN
A API SHALL bloquear por 1 minuto o par (IP, e-mail) que errar o PIN 5 vezes seguidas. O contador SHALL ficar no MongoDB.

#### Scenario: PIN incorreto repetido
- **WHEN** o visitante erra o PIN 5 vezes seguidas
- **THEN** a API bloqueia novas tentativas desse par (IP, e-mail) por 1 minuto e informa o tempo de espera.

### Requirement: Autorização de Papel no Servidor
Todo endpoint de regente SHALL validar sessão e papel no servidor. A API SHALL responder `401` sem sessão válida e `403` para sessão de corista. O papel MUST NOT vir de variável pública do bundle nem de botão de alternância no cliente.

#### Scenario: Corista chama endpoint de regente
- **WHEN** o corista autenticado chama `POST /api/songs` direto, sem passar pela UI
- **THEN** a API responde `403` e não grava nada.

#### Scenario: Sem sessão em endpoint protegido
- **WHEN** um cliente sem cookie `coral_session` chama `GET /api/songs`
- **THEN** a API responde `401`.
