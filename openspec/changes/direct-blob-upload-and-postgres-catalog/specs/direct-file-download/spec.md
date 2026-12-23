## ADDED Requirements

### Requirement: URL temporária de download por sessão e papel
A API SHALL emitir uma URL temporária (60 a 300 s) de leitura de um objeto, mediante sessão válida. O regente em modo regente SHALL obter a URL de qualquer arquivo ativo. O coralista SHALL obter a URL somente se a música for legível por coralistas (regras atuais de `is_song_readable_by_choristers`). A API MUST NOT devolver URL para arquivo bloqueado e MUST responder igual para arquivo bloqueado e chave inexistente.

#### Scenario: Coralista pede arquivo de música liberada
- **WHEN** o coralista pede a URL de um PDF de música publicada
- **THEN** a API responde 200 com a URL temporária e o prazo de expiração

#### Scenario: Coralista pede arquivo bloqueado
- **WHEN** o coralista pede a URL de um arquivo de música em rascunho, arquivada, na lixeira ou não publicada
- **THEN** a API responde 401, igual à resposta de chave inexistente

#### Scenario: Chave malformada
- **WHEN** o regente pede a URL de uma chave malformada
- **THEN** a API responde 404

#### Scenario: Sem sessão
- **WHEN** a chamada chega sem cookie `coral_session` válido
- **THEN** a API responde 401

### Requirement: Download direto com Range 206
O navegador SHALL baixar PDF e áudio diretamente do bucket, com suporte a `Range` (resposta 206) para PDF.js e para o player. Os bytes MUST NOT passar pela API.

#### Scenario: Reprodução com busca no áudio
- **WHEN** o player pede um trecho com `Range: bytes=1000-`
- **THEN** o bucket responde 206 com `Content-Range` e o trecho pedido

#### Scenario: URL expira durante o uso
- **WHEN** a URL expira com o arquivo aberto
- **THEN** o app pede uma nova URL à API e retoma sem fechar a tela

### Requirement: Exclusão do objeto no bucket
Quando o regente exclui um arquivo ou uma música de forma permanente, a API SHALL apagar o objeto no bucket. A exclusão MUST ser idempotente.

#### Scenario: Exclusão permanente
- **WHEN** o regente exclui permanentemente uma música com arquivos
- **THEN** a API apaga os objetos no bucket e o registro no catálogo

#### Scenario: Objeto já ausente
- **WHEN** o objeto já não existe no bucket
- **THEN** a exclusão conclui com sucesso
