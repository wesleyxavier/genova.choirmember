# acesso-e-seguranca Specification

## Purpose

TBD - created by archiving change etapa-1-hub-repertorio. Update Purpose after archive.

## Requirements

### Requirement: Entrada Direta no App e Alternância de Papel por Variável de Ambiente
Na Fase Atual (validação funcional 100% no navegador na Netlify), o app SHALL permitir entrada **direta** sem login, sem código de acesso do coral e sem escolha de naipe. O papel ativo SHALL ser controlado pela variável de ambiente `NEXT_PUBLIC_USER_ROLE` (`regente` por padrão, ou `coralista` para validar a visão do coralista) e por botão de alternância rápida (`Modo coralista` / `Modo regente`) ao lado do avatar no cabeçalho. O controle real por login exclusivo Google (Supabase Auth + `REGENTE_EMAILS` + pré-cadastro em `membros`) fica atrás da interface `IAuthProvider` para a Próxima Fase.

#### Scenario: Acesso em modo regente (padrão)
- **WHEN** o usuário acessa `/` com `NEXT_PUBLIC_USER_ROLE=regente` (ou não definida)
- **THEN** o sistema exibe o `Início` do Regente (`Painel do Regente / Bem-vindo, Maestro!`) com acesso às abas ativas `Início`, `Repertório` e `Gerenciar`.

#### Scenario: Acesso em modo coralista via variável de ambiente
- **WHEN** `NEXT_PUBLIC_USER_ROLE=coralista` está definida e o usuário acessa `/`
- **THEN** o sistema exibe o `Início` do Coralista (`Olá, Coralista!`) e `Repertório`, ocultando os blocos administrativos e a aba `Gerenciar`.

### Requirement: Menus Futuros Visíveis e Desabilitados
O cabeçalho (desktop) e a barra inferior (mobile) SHALL manter a mesma estrutura visual do design aprovado, deixando os itens de fases ainda não implementadas (`Treinar`, `Desafios`, `Estatísticas`, `Convidar membros`, `Conquistas`, `Perfil`) visíveis porém **desabilitados**.

#### Scenario: Tentativa de clicar em tela futura desabilitada
- **WHEN** o usuário interage com `Treinar` ou `Desafios` no menu ou nos atalhos do `Início`
- **THEN** os elementos possuem estado visual/atributo `disabled` e não navegam para fora das telas ativas.
