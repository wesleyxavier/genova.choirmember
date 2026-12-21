## ADDED Requirements

### Requirement: Barra fina de atualização
Enquanto uma revalidação está em andamento, a tela SHALL mostrar uma barra fina indeterminada no topo, abaixo do `AppHeader`, na cor `#2F7D5B`. A barra SHALL desaparecer quando a revalidação termina, com sucesso ou com falha.

#### Scenario: Revalidação em andamento
- **WHEN** o app revalida uma lista na rede
- **THEN** a barra fina aparece abaixo do `AppHeader`

#### Scenario: Revalidação termina
- **WHEN** a revalidação termina com sucesso ou com falha
- **THEN** a barra desaparece

#### Scenario: Cache recente
- **WHEN** a tela abre com snapshot de 30 s ou menos
- **THEN** a barra não aparece

### Requirement: Atualização não bloqueia a tela
Durante a revalidação, a tela SHALL permanecer interativa: rolar, buscar, filtrar e abrir uma música continuam funcionando. A barra SHALL NOT mover o conteúdo da página (sem salto de layout).

#### Scenario: Interação durante a revalidação
- **WHEN** a barra está visível e o coralista digita na busca
- **THEN** a lista filtra sem esperar a rede

#### Scenario: Sem salto de layout
- **WHEN** a barra aparece ou desaparece
- **THEN** a posição do conteúdo abaixo dela não muda

### Requirement: Skeleton só sem cache
O skeleton SHALL aparecer apenas quando não há snapshot para a consulta. Com snapshot, a tela SHALL mostrar o conteúdo do cache e a barra, nunca o skeleton.

#### Scenario: Primeiro acesso
- **WHEN** a tela abre sem snapshot
- **THEN** o skeleton aparece até a primeira resposta

#### Scenario: Acesso com cache
- **WHEN** a tela abre com snapshot de mais de 30 s
- **THEN** o conteúdo do cache e a barra aparecem, e o skeleton não aparece

### Requirement: Textos acessíveis e internacionalizados
A barra SHALL expor um rótulo acessível (`role="progressbar"` com nome) traduzido em `pt-BR`, `en-US` e `es-ES` por `useI18n`, sem strings fixas no componente.

#### Scenario: Idioma da interface
- **WHEN** o idioma é `es-ES` e a barra aparece
- **THEN** o rótulo acessível da barra está em espanhol

#### Scenario: Leitor de tela
- **WHEN** a barra aparece
- **THEN** ela tem `role="progressbar"` e um nome acessível

### Requirement: Alerta de tela atualizada
Quando a resposta da rede chega, atualiza o cache e atualiza uma tela que mostrava o cache, o app SHALL mostrar um alerta curto, não modal, por 3 segundos, com o texto "Tela atualizada" traduzido em `pt-BR`, `en-US` e `es-ES`. O alerta SHALL NOT bloquear a interação e SHALL ter `role="status"`.

#### Scenario: Revalidação atualiza a tela
- **WHEN** a tela mostrava o cache e a resposta da rede chega e atualiza o cache e a tela
- **THEN** o alerta aparece e some depois de 3 segundos

#### Scenario: Primeiro acesso
- **WHEN** a tela mostrava o skeleton, sem cache, e a primeira resposta chega
- **THEN** o alerta não aparece

#### Scenario: Falha de revalidação
- **WHEN** a revalidação falha e a tela continua com o cache
- **THEN** o alerta não aparece
