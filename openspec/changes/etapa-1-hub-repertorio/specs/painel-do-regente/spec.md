# Spec — Painel do Regente (Etapa 1)

## ADDED Requirements

### Requirement: Gestão de Pastas (RF16)
O regente SHALL poder criar, renomear, reordenar (cima/baixo) e arquivar/desarquivar pastas de repertório.

#### Scenario: Arquivar pasta
- **WHEN** o regente arquiva uma pasta no painel
- **THEN** ela deixa a lista principal e passa a aparecer na aba `Arquivo` do Repertório.

### Requirement: Cadastro, Substituição de Arquivos e Link Permanente (RF17, RF18, RF19, RNF08, RNF13)
O regente SHALL poder cadastrar músicas (título obrigatório, pasta, observação opcional até 200 caracteres, 1 PDF até 10 MB e 1 áudio por rótulo), substituir PDF ou áudio criando novo registro em `arquivos` sem alterar o link permanente da música, e copiar o link direto da música. O painel SHALL validar o limite de armazenamento do coral (padrão 300 MB) e converter áudios enviados para AAC mono 64 kbps.

#### Scenario: Substituir áudio sem quebrar link
- **WHEN** o regente substitui o áudio de `Soprano` e publica a música
- **THEN** um novo registro é salvo em `arquivos`, o `usado_mb` do coral é recalculado, `musicas.atualizada_em` é atualizado (disparando selo `Atualizado`) e a URL `/m/[id]` permanece idêntica.

#### Scenario: Bloqueio por limite de espaço do coral
- **WHEN** um upload ultrapassar `corais.limite_mb`
- **THEN** o envio é recusado exibindo quanto espaço falta.

### Requirement: Lixeira com Retenção de 30 Dias (RF37)
Músicas removidas pelo regente SHALL receber `removida_em = now()`, sumir imediatamente do Repertório e permanecer restauráveis na Lixeira por 30 dias até exclusão definitiva automática via `pg_cron`.

#### Scenario: Remover e restaurar música na Lixeira
- **WHEN** o regente remove uma música com confirmação e depois a restaura pela Lixeira antes de 30 dias
- **THEN** `removida_em` volta para `NULL` e a música reaparece na pasta original com o mesmo link permanente.
