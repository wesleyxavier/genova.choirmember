# Spec — Acesso e Segurança (Etapa 1)

## ADDED Requirements

### Requirement: Acesso do Coralista por Link e Código (RF01, RF02, RNF07)
O coralista SHALL acessar o app via link do coral (ou link direto de música) informando apenas o código do coral (case-insensitive, ignorando espaços) e escolhendo seu naipe padrão (`Soprano`, `Contralto`, `Tenor`, `Baixo`), sem criar conta.

#### Scenario: Primeiro acesso com código válido
- **WHEN** o coralista informa um código válido e seleciona o naipe `Tenor` e clica em `Bora estudar`
- **THEN** a Edge Function `validar-codigo` valida o hash do código, cria uma sessão anônima no Supabase Auth vinculada ao coral em `acessos`, salva o naipe localmente e redireciona para o Repertório (ou para a música do link direto).

#### Scenario: Código inválido e bloqueio após 5 tentativas
- **WHEN** o coralista envia código incorreto
- **THEN** o sistema exibe mensagem de erro abaixo do campo sem apagar o texto digitado; após 5 erros consecutivos, bloqueia novas tentativas por 1 minuto.

### Requirement: Troca de Código do Coral e Invalidação de Sessões (RF04)
O regente SHALL poder alterar o código de acesso do coral no Painel do regente, invalidando imediatamente todas as sessões anônimas anteriores em `acessos`.

#### Scenario: Regente troca o código de acesso
- **WHEN** o regente confirma a troca de código do coral
- **THEN** o hash em `corais.codigo_acesso_hash` é atualizado, os registros correspondentes em `acessos` são removidos e os aparelhos que usavam o código anterior voltam à Tela 0 na próxima abertura.

### Requirement: Login do Regente com Google (RF03)
Apenas usuários autenticados via Google cujo e-mail conste em `membros` com `papel = 'regente'` e `ativo = true` SHALL acessar o Painel do regente e executar mutações administrativas via RLS.

#### Scenario: Usuário sem permissão de regente tenta acessar o painel
- **WHEN** um usuário autenticado com e-mail não cadastrado como regente tenta acessar `/regente`
- **THEN** o sistema nega acesso ao painel e bloqueia qualquer operação de escrita nas políticas RLS.
