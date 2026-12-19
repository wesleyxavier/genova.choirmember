# Coral Jardim Alvorada — Hierarquia do app (estado atual, PRD v7)

17 de dezembro de 2026 · Referência: PRD v7, casos E2E da Etapa 1, desenho "nova proposta visual — Etapa 1".

Legenda: **[R]** só modo regente · **[C]** só modo coralista · **[R+C]** os dois modos, com conteúdo diferente · ✓ desenhado · ✎ a ajustar · ☐ a desenhar · ⏳ etapa futura (não aparece no menu).

**Regra de acesso:** login obrigatório. **Ninguém entra no app sem login**, nem para ler. Na fase de teste só o regente usa o app: entra com o e-mail e o PIN do `.env` (`REGENTE_EMAIL` e `REGENTE_PIN`). O "modo coralista" é a forma de o regente ver o app como o coral vai ver. Nenhum coralista usa o app nesta fase.

---

## 0. Login — `/entrar` (tela cheia; toda rota sem sessão cai aqui) · R16 ✎ / C0 ✎
- 0.1. Estado inicial: cadeado, título "Entrar", campo **E-mail**, campo **PIN** com "Mostrar", botão "Entrar", rodapé dos 7 dias
- 0.2. E-mail ou PIN errado: mensagem única "E-mail ou PIN incorretos. Restam N tentativas." (não diz qual dos dois errou)
- 0.3. Bloqueado (5 erros por IP, lido de `Fly-Client-IP`, nunca de `X-Forwarded-For` cru): campos desabilitados, contagem regressiva de 1 minuto
- 0.4. Celular: mesma tela, teclado abre no campo de e-mail
- 0.5. Depois de entrar: volta à página pedida (ou ao Início do regente)
- 0.6. `REGENTE_EMAIL` ou `REGENTE_PIN` ausente: nenhum login é aceito; erro claro no log
- Sem botão "Sou coralista" e sem nenhuma tela antes do login

---

## 1. Menu superior (todas as telas)

### 1.1. Logo e nome do app [R+C] ✓
- 1.1.1. Marca do coral (duas fileiras sob o telhado da igreja, verde), desenhada na página, texto alternativo "Coral Jardim Alvorada"
- 1.1.2. Nome: "CORAL" (Fredoka One, em paths SVG) com "JARDIM ALVORADA" pequeno embaixo
- 1.1.3. Toque → Início
- 1.1.4. Tela < 360 px: só a marca e "CORAL"

### 1.2. Itens de navegação
| # | Item | Regente | Coralista |
|---|---|---|---|
| 1.2.1 | Início | Dashboard do regente (seção 2.1) | Dashboard do coralista (seção 2.2) |
| 1.2.2 | Apresentações | Cadastro e liberação (seção 3) | — (vê pelo Repertório) |
| 1.2.3 | Biblioteca | Cadastro de músicas (seção 4) | — |
| 1.2.4 | Repertório | — | Seção 5 |
| 1.2.5 | Recados | Cria e edita (seção 6.1) | Só lê (seção 6.2) |
| 1.2.6 | Treinar ⏳ | Não aparece até a Etapa 3 | idem |
| 1.2.7 | Desafios ⏳ | Não aparece até a Etapa 5 | idem |

- Celular: os itens viram abas no topo com rolagem horizontal (coralista: Início, Repertório, Recados); o item atual fica destacado.

### 1.3. Perfil (menu do avatar, à direita)
- 1.3.1. **Menu do avatar do regente [R]** (R17 ✓), de cima para baixo:
  - 1.3.1.1. Nome e modo atual
  - 1.3.1.2. Modo: Regente / Coralista (controle do próprio modo; pergunta "Sair sem salvar?" se houver edição pendente)
  - 1.3.1.3. Idioma: Português (Brasil) · English · Español
  - 1.3.1.4. Configurações → seção 7
  - 1.3.1.5. Lixeira → seção 8
  - 1.3.1.6. Sair (encerra a sessão e volta ao login, seção 0)
- 1.3.2. **Menu do avatar no modo coralista [C]** (C6 ☐) — nesta fase, é o regente vendo como o coral:
  - 1.3.2.1. Nome e naipe atual, com troca rápida de naipe
  - 1.3.2.2. Modo: Regente / Coralista (volta ao modo regente). No modo coralista nada é gravado: rotas do regente respondem `403`
  - 1.3.2.3. Idioma: Português (Brasil) · English · Español
  - 1.3.2.4. Sair (volta ao login)

---

## 2. Início (dashboard)

### 2.1. Início do regente [R] — `/` · R1 ✓
- 2.1.1. Saudação pela hora: "Bom dia, Carlos" / "Bom dia, regente"
- 2.1.2. Ações rápidas
  - 2.1.2.1. Nova apresentação → modal R3 (3.2)
  - 2.1.2.2. Importar do Google Drive → fluxo de importação (4.4)
- 2.1.3. Card "Próxima apresentação" (a de próxima data mais cedo, de hoje em diante; datas são dias, sem hora)
  - 2.1.3.1. Título, essa data ("+N datas" se houver mais), situação (selo "Publicada" etc.)
  - 2.1.3.2. Barra "X de Y com material completo"
  - 2.1.3.3. Lista de músicas com selos (PDF, S, C, T, B, Todos, Playback) e duração
  - 2.1.3.4. Copiar link
- 2.1.4. "Falta material": cada música leva ao detalhe (4.2)
- 2.1.5. Recado atual com "Editar" → seção 6.1
- 2.1.6. Uso do Drive (barra usado / espaço da conta)
- 2.1.7. Estado vazio: "Criar a primeira apresentação" e chamada para importar

### 2.2. Início do coralista [C] — `/` · C2 ✓
- 2.2.1. Saudação: "Olá, Ana" / "Olá, coralista"
- 2.2.2. "Meu naipe" com troca rápida
- 2.2.3. Próxima apresentação (data, nº de músicas; toque → 5.2)
- 2.2.4. Recado do regente
- 2.2.5. Novidades (selos "Novo" e "Áudio atualizado")
- 2.2.6. "Continuar de onde parou" ⏳ (só com a Etapa 2)
- 2.2.7. Tocar/baixar: aviso de que chega na próxima etapa

---

## 3. Apresentações [R] — `/apresentacoes`

### 3.1. Lista de apresentações · R2 ✓
- 3.1.1. Filtros com contagem: Todas, Em preparação, Publicadas, Realizadas, Arquivadas
- 3.1.2. Cartão por apresentação: título, datas, situação ("Agendada para dd/mm" quando o início é futuro), nº de músicas
- 3.1.3. Botão "Nova apresentação" → 3.2

### 3.2. Nova / editar apresentação (modal) · R3 ✎
- 3.2.1. Título (obrigatório)
- 3.2.2. Datas: uma ou mais, só o dia, sem hora (pelo menos uma; repetida ignorada; ordenadas; passada com aviso)
- 3.2.3. Período ativo opcional: início e/ou fim (fim antes do início bloqueia; fim passado avisa)
- 3.2.4. Descrição / observação
- 3.2.5. Criar → status "Em preparação" e abre 3.4

### 3.3. Músicas liberadas (soltas) · R3b ☐
- 3.3.1. Lista de músicas da Biblioteca deixadas **ativas** fora de apresentação
- 3.3.2. Liberar música (escolher da Biblioteca)
- 3.3.3. Período ativo opcional por música
- 3.3.4. Situação: ativa agora / agendada / encerrada
- 3.3.5. Tirar de ativa

### 3.4. Montar apresentação — `/apresentacoes/[id]` · R4 ✓
- 3.4.1. Cabeçalho: título, datas, situação, editar (→ 3.2)
- 3.4.2. Lista de músicas ordenável
  - 3.4.2.1. Alça de arrastar e setas ↑/↓ (desabilitadas nas pontas)
  - 3.4.2.2. ✕ remove da apresentação (não apaga a música)
  - 3.4.2.3. Música na Lixeira aparece marcada "na Lixeira"
- 3.4.3. Adicionar músicas → gaveta R4b ✓
  - 3.4.3.1. Busca na Biblioteca
  - 3.4.3.2. Seleção múltipla; já adicionadas marcadas/desabilitadas; músicas sem material indicadas
- 3.4.4. PDF geral (Partituras / Letras)
- 3.4.5. Checklist "Antes de publicar" (o que falta por música; "nenhuma música")
- 3.4.6. Ações
  - 3.4.6.1. Publicar (permitido com pendências) / Despublicar (volta a "Em preparação")
  - 3.4.6.2. Marcar como realizada
  - 3.4.6.3. Arquivar / restaurar
  - 3.4.6.4. Copiar link
  - 3.4.6.5. Mover para a Lixeira (as músicas não são afetadas)
  - 3.4.6.6. Duplicar (opcional, P2)

---

## 4. Biblioteca [R] — `/biblioteca`

### 4.1. Lista · R5 ✓
- 4.1.1. Busca por título (ignora acentos e maiúsculas)
- 4.1.2. Filtros com contagem: Todas, Falta material, Convertendo, Arquivadas
- 4.1.3. Tabela (cartões no celular): Música, Material (selos), Apresentações, Origem, Duração
- 4.1.4. Selos de conversão: "Convertendo para Opus" / "Original (Opus pendente)"
- 4.1.5. Ações: Adicionar música (→ 4.3), Importar (→ 4.4)

### 4.2. Detalhe da música — `/biblioteca/[id]` · R6 ✓
- 4.2.1. Aba **Informações**: título e observação (≤ 200) editáveis, "Salvar alterações"
- 4.2.2. Aba **Arquivos**: um cartão por tipo (cada naipe, Todos, Playback, Partitura, Letra)
  - 4.2.2.1. Ouvir (prévia) · Trocar (muda a versão/md5) · Adicionar
  - 4.2.2.2. Estado: Convertendo / Opus pronto / Original (Opus pendente) / erro
- 4.2.3. Aba **Apresentações**: "Está em N apresentações", com data e links
- 4.2.4. Aba **Histórico**
- 4.2.5. Mover para a Lixeira (confirmação mostrando as dependências)

### 4.3. Adicionar música — `/biblioteca/nova` · R7 ✓
- 4.3.1. Título (obrigatório, único)
- 4.3.2. Observação (≤ 200)
- 4.3.3. Área de arrastar/escolher arquivos; tipo reconhecido pelo nome e corrigível por arquivo
- 4.3.4. Validações antes do envio: 10 MB, formatos MP3/M4A/WAV/FLAC/OGG e PDF
- 4.3.5. Salvar sem arquivos → rascunho

### 4.4. Importar
- 4.4.1. Escolher origem e conectar o Drive — `/importar` · R8 ✓
- 4.4.2. Navegar no Drive e escolher a pasta — `/importar/drive` · R9 ✓ (com dica de organização das pastas)
- 4.4.3. Revisão — `/importar/[jobId]` · R10 ✓
  - 4.4.3.1. Esquerda: estrutura encontrada (músicas, PDF geral, não reconhecidos)
  - 4.4.3.2. Direita: música selecionada, título editável, tabela de arquivos (tipo editável, tamanho, "depois de importar")
  - 4.4.3.3. Pasta raiz vira apresentação ou só biblioteca
  - 4.4.3.4. "Já está" (soma o que falta) / "Criar outra"; desmarcar músicas
  - 4.4.3.5. Barra fixa: contagens, Cancelar, Importar ("nada para importar" desabilita)
- 4.4.4. Progresso e resultado — `/importar/[jobId]/progresso` · R11 ✓
  - 4.4.4.1. Por música e por arquivo: baixar → converter → enviar
  - 4.4.4.2. Resumo: importadas / com avisos / com erro, "Tentar de novo", "Ver na Biblioteca"
- 4.4.5. Histórico de importações — `/importar/historico` · R12 ✓

---

## 5. Repertório [C] — `/repertorio`

### 5.1. Lista · C3 ✓
- 5.1.1. Busca por título
- 5.1.2. Apresentações ativas agora
- 5.1.3. Músicas soltas ativas
- 5.1.4. Todas as músicas (disponíveis, sem destaque) — *decisão em aberto*
- 5.1.5. Indicador de material completo / faltando

### 5.2. Detalhe da apresentação — `/apresentacoes/[id]` · C4 ✓
- 5.2.1. Músicas na ordem, com o estado do **meu naipe** ("Soprano pronto", "sem partitura")
- 5.2.2. Botões "Partituras" e "Letras" (só se existirem)
- 5.2.3. Inativa, fora do período ou apagada: "Esta apresentação não está disponível"
- 5.2.4. Toque numa música → tela de Estudo ⏳ (seção 11)

---

## 6. Recados

### 6.1. Recados do regente [R] — `/recados` · R13 ✓
- 6.1.1. Novo recado: texto ≤ 200 com contador
- 6.1.2. Editar / remover
- 6.1.3. Exibição segura (quebras de linha e links como texto)

### 6.2. Recados do coralista [C] — `/recados` · C5 ✓
- 6.2.1. Recado ativo
- 6.2.2. Estado vazio

---

## 7. Configurações [R] — `/configuracoes` · R14 ✓
- 7.1. **Naipes do coral**
  - 7.1.1. Lista ordenável: nome, sigla, aliases, nº de arquivos, interruptor ativo
  - 7.1.2. Novo naipe · editar · excluir (só sem arquivos; com arquivos só desativa)
  - 7.1.3. Tipos fixos (não editáveis): Todos, Playback, Partitura, Letra, Outros
- 7.2. **Perfil**: nome do regente, nome do coral
- 7.3. **Google Drive**: conta, pasta "Kit de Ensaio", uso, Reconectar, Desconectar
- 7.4. **Acesso**: explica que o e-mail e o PIN ficam no servidor (`REGENTE_EMAIL`, `REGENTE_PIN`) e o botão "Sair neste aparelho"
- 7.5. **Qualidade do áudio** (só leitura): estéreo até 96 kbps (se vier menor, mantém o kbps)
- 7.6. **Idioma**: Português (Brasil) · English · Español

---

## 8. Lixeira [R] — `/lixeira` · R15 ✓
- 8.1. Lista: tipo, nome, dias restantes (purga oportunista ao abrir)
- 8.2. Por item: Restaurar · Excluir definitivamente
- 8.3. Esvaziar agora (confirmação; desabilitado se vazia)
- 8.4. Estado vazio

---

## 9. (Removida) — a entrada agora é o login da seção 0

---

## 10. Escolha de naipe no modo coralista [C] — `/bem-vindo` · C1 ✎
- Aparece na primeira vez que o regente troca para o modo coralista naquele aparelho (depois do login, nunca antes)
- 10.1. Naipe (lista dos naipes ativos) ou "Ainda não sei"
- 10.2. Confirmar → Início do coralista (2.2)

---

## 11. Etapas futuras (fora do menu hoje)
- 11.1. **Estudo** ⏳ (Etapa 2) — `/musicas/[id]`
  - 11.1.1. S1 Música no celular: PDF + player fixo + seletor de áudio ☐
  - 11.1.2. S2 Música no desktop/tablet ☐
  - 11.1.3. S3 Estados da música ☐
  - 11.1.4. S4 Indicador de downloads no menu do avatar ☐ (*em aberto*)
- 11.2. **Treinar** ⏳ (Etapa 3): tela Treinar + app montador (desktop)
- 11.3. **Desafios** ⏳ (Etapa 5): trilha, XP, ofensiva, conquistas

---

## 12. Estados que valem em todas as listas (tela "Estados" ✓)
- 12.1. Carregando (cartões cinza, sem salto de layout)
- 12.2. Vazio
- 12.3. Busca sem resultado
- 12.4. Erro de servidor ("Tentar de novo", sem stack trace)
- 12.5. Sem internet (faixa de aviso + última lista salva)
- 12.6. 404 com caminho de volta

---

## Pendências de desenho que aparecem nesta árvore
- **R16 / C0** (seção 0): tela de login com e-mail + PIN, sem "Sou coralista".
- **C1** (seção 10): vira só escolha de naipe, sem nome (o nome vem do login).
- **R3** (3.2): incluir várias datas e período ativo.
- **R3b** (3.3): músicas soltas, inteira por desenhar.
- **C6** (1.3.2): menu do avatar do coralista.
- **5.1.4** "Todas as músicas" no Repertório depende da decisão sobre o status `disponivel`.
