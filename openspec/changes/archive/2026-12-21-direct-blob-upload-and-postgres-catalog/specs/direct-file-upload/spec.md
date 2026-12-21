## ADDED Requirements

### Requirement: Autorização de upload pela API
A API SHALL autorizar o upload antes de o navegador enviar qualquer byte ao bucket. A autorização MUST exigir sessão válida (`coral_session`) com papel e modo `conductor`, e MUST validar `type` (`pdf` ou `audio`), `label`, nome do arquivo, tipo MIME permitido e tamanho declarado de no máximo 4,5 MB (4.718.592 bytes). A API SHALL devolver uma credencial temporária (60 a 300 s) restrita a um único objeto, ao tamanho máximo e ao tipo de conteúdo.

#### Scenario: Regente autoriza um PDF válido
- **WHEN** o regente chama a autorização com `type=pdf`, nome `cantata.pdf` e tamanho de 2 MB
- **THEN** a API responde 200 com a chave do objeto, a credencial temporária e o prazo de expiração

#### Scenario: Arquivo acima do limite
- **WHEN** a autorização declara um arquivo de 5 MB
- **THEN** a API responde 413 e não emite credencial

#### Scenario: Coralista tenta autorizar
- **WHEN** um coralista chama a autorização
- **THEN** a API responde 403 e não emite credencial

#### Scenario: Tipo não permitido
- **WHEN** a autorização declara `type=pdf` com MIME `image/png`
- **THEN** a API responde 415 e não emite credencial

### Requirement: Envio direto ao bucket sem passar pela API
O navegador SHALL enviar o arquivo diretamente ao Vercel Blob com a credencial temporária. A API MUST NOT receber os bytes do arquivo.

#### Scenario: Envio com credencial válida
- **WHEN** o navegador envia o arquivo ao bucket antes da expiração da credencial
- **THEN** o bucket aceita o objeto na chave autorizada

#### Scenario: Credencial expirada
- **WHEN** o navegador envia o arquivo depois da expiração
- **THEN** o bucket recusa o envio e o app pede nova autorização

### Requirement: Confirmação idempotente do upload
Após o envio, o navegador SHALL chamar a confirmação. A API SHALL conferir o objeto no bucket (`stat`: existência, tamanho real e MIME) e SÓ ENTÃO vincular o arquivo à música (`attach_file`), respeitando `replace` (`slot` ou `same-name`) e o cabeçalho `Idempotency-Key`. Se o tamanho real passar de 4,5 MB ou o MIME divergir, a API SHALL apagar o objeto e recusar.

#### Scenario: Confirmação válida
- **WHEN** o regente confirma um upload cujo objeto existe com tamanho e MIME conformes
- **THEN** a API grava o registro do arquivo na música e responde 200 com a música atualizada

#### Scenario: Objeto inexistente
- **WHEN** a confirmação cita uma chave que não existe no bucket
- **THEN** a API responde 404 e não grava registro

#### Scenario: Tamanho real acima do limite
- **WHEN** o objeto no bucket tem mais de 4,5 MB
- **THEN** a API apaga o objeto, responde 413 e não grava registro

#### Scenario: Repetição da confirmação
- **WHEN** a mesma confirmação chega duas vezes com o mesmo `Idempotency-Key`
- **THEN** a API devolve a resposta da primeira e não duplica o registro

#### Scenario: Música inexistente ou na lixeira
- **WHEN** a confirmação cita uma música que não existe ou está na lixeira
- **THEN** a API apaga o objeto, responde 404 e não grava registro

### Requirement: Limite único de 4,5 MB
O sistema SHALL aplicar o limite de 4,5 MB a PDF e a áudio, no navegador (antes da autorização), na autorização e na confirmação. O PDF acima do limite SHALL ser recusado com mensagem clara. A constante `MAX_FILE_BYTES` SHALL passar de 10 MiB para 4,5 MiB.

#### Scenario: PDF de 4,6 MB no navegador
- **WHEN** o regente escolhe um PDF de 4,6 MB
- **THEN** o app recusa o arquivo com mensagem traduzida (pt-BR, en-US, es-ES) e não chama a API

### Requirement: Limpeza de uploads órfãos
Um objeto autorizado e nunca confirmado SHALL ser removido do bucket pela rota B do cron depois de 24 horas.

#### Scenario: Objeto nunca confirmado
- **WHEN** a rota B roda e existe objeto autorizado há mais de 24 horas sem confirmação
- **THEN** o objeto é apagado do bucket e o registro pendente é removido
