# Kit de Ensaio do Coral — Casos de uso para testes E2E (Etapa 1)

Revisado para o **PRD v7** (17/12/2026): login obrigatório, ninguém entra sem login; na fase de teste só o regente usa o app, com e-mail + PIN do `.env`.

Escopo: dashboards (regente e coralista) e cadastros (músicas, importação do Drive, apresentações, recados, configurações, lixeira). **Fora de escopo nesta etapa:** player, PDF, download para uso offline (etapa Estudo).

Convenções:
- **P0** = bloqueia a entrega · **P1** = importante · **P2** = desejável.
- **Login obrigatório.** Ninguém entra no app sem login: nenhuma tela, nem de leitura, aparece sem sessão, e toda rota da API responde `401` sem sessão.
- **Fase de teste: só o regente usa o app.** Entra com **e-mail + PIN** (`REGENTE_EMAIL`, `REGENTE_PIN`, sessão `iron-session` em cookie). Nenhum coralista usa o app nesta fase.
- **Dois modos no mesmo app.** Depois do login o regente está no modo regente e pode trocar para o **modo coralista** (para ver o app como o coral verá) e voltar, pelo menu do avatar. Os casos da seção 9 rodam com o regente logado no modo coralista.
- **O login do `.env` é temporário.** Depois entra autenticação de verdade (contas para regente e coralistas), trocando apenas `regente.ts` e a tela de login. Os casos `ACC-*` descrevem o login de teste; os casos `API-*`, de modos e de proteção de rotas devem continuar valendo depois da troca.
- Cada caso deve começar de um banco conhecido (ver seção 0) e ser independente dos demais.
- Sugestão de ferramenta: Playwright (Chromium + WebKit/mobile). Casos marcados 📱 rodam também em viewport de celular (390×844).

---

## 0. Preparação do ambiente de teste

| Item | Valor |
|---|---|
| MongoDB | instância de teste (Docker), banco vazio recriado antes de cada arquivo de teste |
| Variáveis | `REGENTE_EMAIL=regente@teste.local`, `REGENTE_PIN=123456` (texto puro no `.env`), `SESSION_SECRET` fixo de teste (≥ 32 caracteres), `MONGODB_URI` do banco de teste |
| Google Drive | **dublê (mock)** das chamadas do Drive por padrão; 1–2 casos de fumaça contra um Drive real de teste (marcados 🔗) |
| Conversão Opus | arquivos MP3 pequenos (≈3 s) em `fixtures/` para a conversão no navegador não demorar |
| Relógio | permitir avançar a data (para o caso de lixeira de 30 dias) |

### Massa de dados padrão ("seed")
- Coral: `Coral Jardim Alvorada`, `regenteName` vazio.
- Naipes: Soprano (S), Contralto (C), Tenor (T), Baixo (B).
- Músicas:
  - **Hino Novo** — completa (PDF, S, C, T, B, Todos).
  - **Castelo Forte** — sem PDF.
  - **Grandioso És Tu** — sem Tenor e Baixo, com Playback.
- Apresentações: **Culto de Domingo** (Publicada, 3 músicas), **Cantata de Natal** (Em preparação).
- Um recado ativo: "Ensaio extra sábado às 16h."

---

## 1. Login (e-mail + PIN do `.env`, sessão `iron-session`; temporário, só no teste)

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| ACC-01 | Entrar com e-mail e PIN corretos | Abrir o app → tela de login → digitar e-mail e PIN → Entrar | Vai ao Início do regente; avatar mostra "Modo regente"; cookie `iron-session` com `httpOnly`, `Secure`, `SameSite=Lax`, validade de 7 dias | P0 |
| ACC-02 | PIN incorreto | E-mail certo, PIN errado | "E-mail ou PIN incorretos. Restam N tentativas."; continua na tela de login; nenhum cookie de sessão criado | P0 |
| ACC-03 | E-mail incorreto | E-mail errado, PIN certo | **Mesma mensagem** do ACC-02 (não revela qual campo errou); nenhum cookie | P0 |
| ACC-04 | E-mail com maiúsculas e espaços | `  Regente@Teste.Local ` + PIN certo | Entra (e-mail comparado sem diferença de maiúsculas e sem espaços nas pontas) | P1 |
| ACC-05 | Campos vazios | Enviar sem e-mail, sem PIN ou sem os dois | Erro no campo, no cliente; nenhuma chamada ao servidor | P0 |
| ACC-06 | E-mail mal formado | Digitar `regente@` | Erro de formato no cliente; nenhuma chamada ao servidor | P1 |
| ACC-07 | Bloqueio por tentativas | Errar 5 vezes seguidas (e-mail ou PIN) | "Muitas tentativas" com campos desabilitados e contagem regressiva de 1 minuto; a 6ª tentativa, mesmo com as credenciais certas, é recusada | P0 |
| ACC-08 | Fim do bloqueio | Aguardar 1 min (ou avançar o relógio) e entrar certo | Entra normalmente | P1 |
| ACC-09 | Bloqueio é por IP | Bloquear um IP e tentar de outro | O segundo IP não está bloqueado | P2 |
| ACC-10 | Bloqueio persiste | Bloquear e reiniciar o servidor (`rateLimits` com TTL no MongoDB) | Continua bloqueado até expirar | P1 |
| ACC-11 | Sessão persiste | Entrar, recarregar, fechar e reabrir | Continua logado (até 7 dias) | P0 |
| ACC-12 | Sair | Menu do avatar → "Sair" (nos dois modos) | Cookie removido; volta à tela de login; nenhuma página abre | P0 |
| ACC-13 | Sessão expirada | Expirar/apagar o cookie e abrir qualquer página | Mostra a tela de login; nada do app é exibido | P0 |
| ACC-14 | Cookie adulterado | Alterar o valor do cookie de sessão | Tratado como sem sessão (`401` em toda rota); sem erro 500 | P0 |
| ACC-15 | Cookie com outro segredo | Cookie selado com `SESSION_SECRET` diferente | Tratado como sem sessão | P1 |
| ACC-16 | Qualquer URL sem sessão 📱 | Colar o endereço do Início, Biblioteca, Repertório, Recados, Configurações ou de uma apresentação sem sessão | Mostra a tela de login; após entrar, volta à página pedida | P0 |
| ACC-17 | Tela de login (estado inicial) 📱 | Abrir o app sem sessão | Campo de e-mail com foco, campo de PIN com "Mostrar", botão "Entrar"; **sem** "Sou coralista"; no celular abre o teclado de e-mail | P0 |
| ACC-18 | Mostrar/ocultar PIN e Enter | Digitar, alternar "Mostrar", enviar com Enter | Alterna entre pontos e texto; Enter envia; botão em "verificando" e sem envio duplo | P1 |
| ACC-19 | Credenciais nunca no cliente | Inspecionar bundle e rede | Nenhum e-mail ou PIN do `.env` no JS; só trafegam no `POST /api/auth/login` (HTTPS); comparação no servidor (`timingSafeEqual` no PIN) | P1 |
| ACC-20 | Variável ausente | Subir o servidor sem `REGENTE_EMAIL` e, depois, sem `REGENTE_PIN` | Login recusado para qualquer combinação (nunca "vazio aceito"); erro claro no log do servidor | P0 |
| ACC-21 | Troca das credenciais | Mudar `REGENTE_EMAIL` ou `REGENTE_PIN` e reiniciar | As novas funcionam; sessões já abertas continuam até expirar (comportamento documentado) | P2 |
| ACC-22 | Credenciais isoladas em um módulo (revisão de código) | Procurar no código por `REGENTE_EMAIL`, `REGENTE_PIN` e `/api/auth/login` | Só aparecem em `regente.ts` e na rota de login; as demais rotas passam por `requireSession()`/`requireConductorSession()` | P1 |
| ACC-23 | Trocar de modo e voltar | Logado, menu do avatar → Modo: Coralista → depois Modo: Regente | Vai ao Início do coralista e volta ao Início do regente sem pedir login de novo; o naipe escolhido continua no aparelho | P0 |
| ACC-24 | Modo coralista não dá acesso de escrita | No modo coralista, chamar cada rota 🔒 direto (sem a tela) | `403` em todas; nada é gravado. Voltar ao modo regente e repetir: a gravação funciona | P0 |
| ACC-25 | IP forjado não escapa do bloqueio | Errar 5 vezes; na 6ª, mandar `X-Forwarded-For` com outro IP | Continua bloqueado: o IP vem só de `Fly-Client-IP` (no ambiente de teste, do cabeçalho equivalente do proxy simulado) | P1 |

### 1.1 Proteção das rotas de escrita (nível de API)

| ID | Caso | Resultado esperado | Prio |
|---|---|---|---|
| API-01 | Chamar cada rota 🔒 (`POST/PUT/DELETE` de músicas, apresentações, recados, choir, importação, lixeira) **sem cookie de sessão** | `401` em todas, sem alterar dados | P0 |
| API-02 | Chamar as rotas de **leitura** (`GET` de songs, presentations, notices, choir) **sem cookie de sessão** | `401` em todas; nenhum dado devolvido | P0 |
| API-02b | Rotas de leitura **no modo coralista**, com sessão | `200`, com apenas o que está **ativo agora** (sem rascunhos, em preparação, arquivadas ou Lixeira) | P0 |
| API-02c | Única rota aberta | `POST /api/auth/login` sem cookie | Responde (sucesso ou erro de credencial); nenhuma outra rota responde sem sessão | P0 |
| API-03 | Toda leitura/gravação filtra por `choirId` | Dados de outro `choirId` nunca aparecem | P1 |
| API-04 | Corpo inválido (campos faltando, tipos errados) | `400` com mensagem; nada gravado | P1 |
| API-05 | Rotas 🔒 com sessão **no modo coralista** | `403` em todas, sem alterar dados (ver ACC-24) | P0 |

---

### 1.2 Menu e perfil (etapa 0)

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| MEN-01 | Logo e nome | Abrir qualquer tela | Marca do coral e "CORAL" com "JARDIM ALVORADA" pequeno embaixo, à esquerda; tocar leva ao Início | P1 📱 |
| MEN-02 | Perfil no modo regente | Entrar | O avatar mostra nome e **modo atual**; controle Regente/Coralista, Idioma, Configurações, Lixeira, Sair | P0 |
| MEN-03 | Perfil no modo coralista | Trocar para o modo coralista | O avatar mostra nome, naipe com troca, **controle de modo para voltar**, Idioma e Sair; **não existe** "Sou o regente" | P0 📱 |
| MEN-04 | Regente vê como coralista | Alternar para Coralista | Menu e telas do coralista; itens do regente (Biblioteca, Configurações, Lixeira) somem | P0 |
| MEN-05 | Troca de modo com edição não salva | Editar um texto, não salvar e alternar o modo | Pergunta "Sair sem salvar?"; cancelar mantém o texto | P0 |
| MEN-06 | Rota do regente no modo coralista | Como regente em modo coralista, abrir `/biblioteca` | Vai ao Início do coralista, sem erro e sem dado do regente | P0 |
| MEN-07 | Rota aberta sem sessão | Sem sessão, abrir `/biblioteca` ou `/repertorio` por URL | Tela de login; nenhum conteúdo aparece | P0 📱 |
| MEN-08 | Sessão expira com o app aberto | Apagar o cookie com o app aberto | A próxima ação (leitura ou gravação) leva ao login sem perder o texto digitado | P0 |
| MEN-09 | Sem nome / nome longo | Nome vazio nas Configurações; depois um nome de 60 letras | Ícone genérico e saudação genérica; nome longo cortado com reticências e inteiro ao tocar | P2 📱 |
| MEN-10 | Idiomas na lista | Abrir Idioma no menu do avatar (nos dois modos) e em Configurações | Português (Brasil), English e Español, **sem "em breve"**; escolher EN ou ES não quebra a tela (comportamento final depende da decisão de tradução) | P1 |
| MEN-11 | Tela estreita | Abrir em 320 px | Só a marca e "CORAL" no menu; itens em abas com rolagem; item atual destacado | P1 📱 |
| MEN-12 | Sem internet | Logado, modo avião | Casca e menu abrem; listas mostram "sem conexão"; nenhum item vira tela em branco. Sem sessão: login com aviso "sem conexão" | P1 📱 |

## 2. Início do regente (dashboard)

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| REG-01 | Saudação com nome | Em Configurações, salvar nome "Carlos"; abrir o Início | "Bom dia/Boa tarde/Boa noite, Carlos" conforme a hora | P0 |
| REG-02 | Saudação sem nome | Nome vazio | "Bom dia, regente" (ou equivalente da hora) | P0 |
| REG-03 | Próxima apresentação | Abrir Início com seed | Card "Próxima apresentação" mostra Culto de Domingo, a próxima data dela, nº de músicas, selo "Publicada" | P0 |
| REG-04 | Progresso de material | Seed | "1 de 3 com material completo" e barra proporcional; chips PDF/S/C/T/B/Todos refletem o que existe | P0 |
| REG-05 | "Falta material" | Seed | Lista Castelo Forte (sem PDF) e Grandioso És Tu (sem Tenor e Baixo); clicar abre o detalhe da música | P1 |
| REG-06 | Atalhos | Clicar "Nova apresentação" e "Importar do Google Drive" | Abrem a janela de nova apresentação / o fluxo de importação | P0 |
| REG-07 | Copiar link | Clicar "Copiar link" na apresentação publicada | Link vai para a área de transferência e aparece confirmação | P1 |
| REG-08 | Recado no painel | Seed | Mostra o recado ativo; "Editar" leva à tela de Recados | P1 |
| REG-09 | Armazenamento | Conta do Drive conectada | Mostra uso do Drive (ex.: "1,2 GB de 15 GB") | P2 |
| REG-10 | Início sem dados | Banco vazio | Estado vazio com chamada para importar/adicionar a primeira música; sem erros | P1 |
| REG-11 | Menu superior | Navegar por Início / Apresentações / Biblioteca / Recados | Item ativo destacado em cada tela; títulos corretos 📱 | P0 |

---

## 3. Biblioteca e músicas

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| LIB-01 | Listar a biblioteca | Abrir Biblioteca | Todas as músicas, com chips de material e duração | P0 |
| LIB-02 | Buscar por título | Digitar parte do título | Lista filtra em tempo real; sem resultado mostra estado vazio da busca | P1 |
| LIB-03 | Adicionar música manualmente | "Adicionar música" → título + observação → salvar | Música criada, aparece na Biblioteca; vai para o detalhe | P0 |
| LIB-04 | Validação do título | Salvar sem título | Erro no campo; nada é criado | P0 |
| LIB-05 | Título duplicado | Criar música com título já existente | **Bloqueia**: erro no campo "Já existe uma música com esse título"; nada é criado | P0 |
| LIB-06 | Enviar arquivo de naipe | Detalhe → aba Arquivos → "Adicionar" em Soprano → escolher MP3 | Arquivo enviado ao Drive, estado "Convertendo…" e depois "Opus pronto" | P0 |
| LIB-07 | Conversão para Opus | Mesmo caso | O arquivo final tem formato Opus estéreo com no máximo 96 kbps (se o original tiver menos que 96 kbps, mantém o kbps; nunca mono) | P0 |
| LIB-08 | Enquanto o Opus não termina | Interromper a conversão (fechar aba) | Estado "Original (Opus pendente)"; o arquivo original continua disponível | P1 |
| LIB-09 | Ouvir | Clicar "Ouvir" em um arquivo pronto | Reproduz uma prévia no próprio detalhe | P2 |
| LIB-10 | Trocar arquivo | "Trocar" em Tenor por outro MP3 | Versão nova substitui a antiga; contagem de arquivos não muda; versão (md5) atualizada | P0 |
| LIB-11 | Enviar PDF/Letra | Adicionar Partitura e Letra | Aceita PDF; recusa outros formatos com mensagem | P0 |
| LIB-12 | Tipo de arquivo inválido | Enviar `.exe`/imagem como áudio | Recusa com mensagem; nada enviado | P0 |
| LIB-13 | Arquivo grande demais | Enviar áudio ou PDF acima de **10 MB** | Aviso claro do limite ("máximo 10 MB"); nada é enviado ao Drive | P0 |
| LIB-14 | Editar título/observação | Alterar e "Salvar alterações" | Persistem após recarregar; limite de 200 caracteres na observação | P1 |
| LIB-15 | "Está em N apresentações" | Abrir detalhe de uma música usada | Lista as apresentações com data; links funcionam | P1 |
| LIB-16 | Mover para a Lixeira | "Mover para a Lixeira" → confirmar | Some da Biblioteca e das apresentações; aparece na Lixeira | P0 |
| LIB-17 | Cancelar a confirmação | Clicar em mover e cancelar | Nada muda | P1 |
| LIB-18 | Falha no envio | Simular erro do Drive/rede durante o envio | Mensagem de erro, opção de tentar de novo; nada fica "meio criado" | P0 |

---

## 4. Importação do Google Drive

> Estrutura de origem esperada: uma pasta por música; o naipe é reconhecido pelo nome do arquivo.
> Ex.: `Biblioteca/001 - Hino Novo/{Partitura.pdf, Soprano.mp3, Contralto.mp3, Tenor.mp3, Baixo.mp3, Playback.mp3}`.

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| IMP-01 | Escolher a origem | Importar → "Google Drive" | Pede autorização do Google (🔗) ou usa a conta já conectada | P0 |
| IMP-02 | Escolher a pasta | Navegar e selecionar a pasta de origem | Avança à revisão | P0 |
| IMP-03 | Revisão: nomes das músicas | Pasta `001 - Hino Novo` | Título proposto "Hino Novo" (prefixo numérico ignorado, nunca usado como ID) | P0 |
| IMP-04 | Reconhecimento de naipes | Arquivos `Soprano.mp3`, `Contralto.mp3`… | Cada arquivo é associado ao naipe certo; `Todos/Completa.mp3`→Todos; `Playback.mp3`→Playback; `Letra.pdf`→Letra | P0 |
| IMP-05 | Aliases de naipe | Arquivo `sop2.mp3`/`tenor.mp3` com aliases cadastrados | Associa pelo alias; arquivo sem correspondência aparece como "não reconhecido" para o regente escolher o naipe | P1 |
| IMP-06 | Corrigir associação | Na revisão, trocar o naipe de um arquivo | A mudança vale na importação | P1 |
| IMP-07 | Música já existe | Importar pasta cuja música já está na Biblioteca | Marca "Já está"; por padrão adiciona só o que falta, sem duplicar | P0 |
| IMP-08 | Desmarcar músicas | Desmarcar uma música na revisão | Ela não é importada | P1 |
| IMP-09 | Importar com progresso | Confirmar importação | Tela de progresso por música e por arquivo (baixar → converter → enviar) | P0 |
| IMP-10 | Resultado final | Aguardar o fim | Resumo: importadas / com avisos / com erro; link "Ver na Biblioteca" habilitado só ao terminar | P0 |
| IMP-11 | Erro em um arquivo | Forçar falha em um arquivo | As demais músicas seguem; o erro aparece no resultado com "tentar de novo" | P0 |
| IMP-12 | Retomar após cair a conexão | Derrubar a rede no meio | Importação pausa com aviso; ao voltar, retoma sem duplicar | P1 |
| IMP-13 | Histórico | Abrir Histórico de importações | Lista as importações com data, origem, contagens e status | P1 |
| IMP-14 | Pasta vazia / sem áudio | Selecionar pasta sem arquivos reconhecíveis | Aviso claro ("nada para importar"); botão de importar desabilitado | P0 |
| IMP-15 | Autorização negada | Negar o acesso no Google | Volta à origem com mensagem; nada é importado | P0 |
| IMP-16 | Pasta "Apresentações" no Drive | Origem contém subpasta de apresentações | É ignorada (apresentações são montadas no app) | P2 |
| IMP-17 | Fumaça real 🔗 | Importar uma pasta pequena no Drive real de teste | Música aparece completa na Biblioteca e o arquivo toca | P1 |

---

## 5. Apresentações

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| APR-01 | Listar e filtrar | Abrir Apresentações; usar os filtros (Todas, Em preparação, Publicadas, Realizadas, Arquivadas) | Contagens e listas corretas; filtro ativo destacado | P0 |
| APR-02 | Criar apresentação | "Nova apresentação" → nome + uma data (só o dia) + observação → criar | Cria como "Em preparação" e abre a tela de montar | P0 |
| APR-03 | Validação | Criar sem nome | Erro no campo; não cria | P0 |
| APR-04 | Adicionar músicas | "Adicionar músicas" → marcar várias → confirmar | Entram na ordem escolhida; as já adicionadas aparecem marcadas/desabilitadas | P0 |
| APR-05 | Buscar ao adicionar | Buscar no painel lateral | Filtra a Biblioteca; músicas sem material são indicadas | P1 |
| APR-06 | Reordenar | Arrastar pela alça e usar setas ↑/↓ | Ordem muda e persiste; setas nas pontas ficam desabilitadas | P0 |
| APR-07 | Remover música | Clicar no ✕ | Sai só da apresentação; continua na Biblioteca | P0 |
| APR-08 | Checklist "Antes de publicar" | Apresentação com músicas incompletas | Lista o que falta por música (ex.: "sem PDF", "sem Tenor e Baixo") | P0 |
| APR-09 | Publicar com pendências | Publicar mesmo assim | Permitido; o coralista vê o que existe e o que falta | P0 |
| APR-10 | Publicar | Publicar uma apresentação pronta | Status "Publicada"; aparece para o coralista; botão vira "Despublicar"/equivalente | P0 |
| APR-11 | Despublicar | Despublicar | Some do lado do coralista; volta a "Em preparação" | P0 |
| APR-12 | Marcar como realizada | Ação "Marcar como realizada" | Status "Realizada"; sai de "próxima apresentação" | P1 |
| APR-13 | Arquivar / restaurar | Arquivar e depois restaurar | Vai para "Arquivadas" e volta | P1 |
| APR-14 | Duplicar (se existir) | Duplicar uma apresentação | Cópia como "Em preparação" com as mesmas músicas | P2 |
| APR-15 | PDF geral | Enviar PDF geral (Partituras/Letras) | Anexo aparece na apresentação e para o coralista | P2 |
| APR-16 | Editar nome/data | Editar e salvar | Persistem; Início do regente reflete a próxima apresentação | P1 |
| APR-17 | Excluir apresentação | Enviar para a Lixeira | Some da lista; vai para a Lixeira; as músicas **não** são afetadas | P0 |
| APR-18 | Música na Lixeira dentro de apresentação | Mandar uma música usada à Lixeira | A apresentação **mantém a referência** na mesma posição; o coralista não vê a música; o regente a vê marcada "na Lixeira". Restaurar a devolve à mesma posição sem refazer nada. Excluir definitivamente remove a referência | P0 |
| APR-19 | Ordem da "próxima" | A com datas 10/01 e 05/02; B com data 20/01; hoje 15/01 | Aparece B (próxima data 20/01 vem antes de 05/02); com hoje em 10/01, aparece A (hoje conta); apresentação com todas as datas passadas nunca é "próxima" | P1 |
| APR-20 | Link copiado | Abrir o link copiado sem sessão; depois logado no modo coralista | Sem sessão: tela de login e, depois de entrar, a apresentação. No modo coralista: mostra se estiver ativa; despublicada → "indisponível" | P0 |

---

### 5.1 Datas e período ativo (casos de borda)

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| PER-01 | Uma ou mais datas | Criar apresentação com 3 datas | Salva; datas ordenadas; data repetida é ignorada | P0 |
| PER-02 | Sem data | Remover a última data e salvar | Bloqueia com "Informe ao menos uma data" | P0 |
| PER-03 | Data no passado | Criar com data de ontem | Salva com aviso | P2 |
| PER-04 | Fim antes do início | Início 20/12, fim 10/12 | Bloqueia o salvamento com mensagem clara | P0 |
| PER-05 | Fim já passado | Fim de ontem | Aviso "já terminou"; permite salvar; o coralista não vê | P1 |
| PER-06 | Início no futuro | Publicar com início em 7 dias | Regente vê "Agendada para dd/mm"; coralista não vê nem baixa; passada a data, aparece | P0 |
| PER-07 | Fim vale até o fim do dia | Fim = hoje | O coralista ainda vê às 23:50; some depois da meia-noite | P1 |
| PER-08 | Relógio do aparelho errado | Modo coralista com a data do celular adiantada em 1 mês | Continua vendo e baixando só o que está ativo pela hora do servidor | P1 📱 |
| PER-09 | Em preparação com período | Apresentação em preparação com período vigente | O coralista **não** vê; período não ativa nada | P0 |
| PER-10 | Fim chega com o app aberto | Fim passa enquanto o coralista usa o app | Na próxima carga a lista some; a música em reprodução termina; o que está no aparelho não é apagado | P1 📱 |
| PER-11 | Música solta e apresentação ao mesmo tempo | A mesma música está numa apresentação ativa e liberada solta | Aparece uma vez só; arquivos baixam uma vez; vale se qualquer regra valer | P1 📱 |
| PER-12 | Música solta na Lixeira | Mover para a Lixeira e restaurar | Some do coral e do download; ao restaurar volta ativa com o mesmo período | P0 |
| PER-13 | Apresentação ativa com todas as músicas na Lixeira | Mover todas | Coralista vê "Nenhuma música disponível por enquanto"; sem erro | P1 📱 |
| PER-14 | Música ativa sem arquivos | Liberar música sem arquivos | Aparece com "sem material ainda"; o download automático segue sem quebrar | P1 📱 |
| PER-15 | URL de apresentação inativa | Coralista abre por URL uma apresentação fora do período, inativa ou apagada | "Esta apresentação não está disponível", sem revelar o título | P0 📱 |
| PER-16 | Mudar período de algo baixado | Encerrar o período de uma apresentação já baixada | O aparelho não apaga os arquivos; deixa de listar e de baixar | P2 📱 |
| PER-17 | Publicar sem músicas | Publicar apresentação vazia | Permitido, com aviso "nenhuma música" no checklist | P2 |
| PER-18 | Duas abas | Duas abas editam as datas da mesma apresentação | Vale a última gravação; as datas não ficam corrompidas | P1 |
| PER-19 | Sem cron | Passar o fim do período sem nenhum agendador rodando | A lista do coralista já reflete o fim (calculado na leitura) | P0 |

## 6. Recados

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| REC-01 | Criar recado | Recados → novo → texto → publicar | Aparece no Início do regente e na aba Recados do coralista | P0 |
| REC-02 | Editar recado | Alterar o texto | Atualiza nos dois lados | P0 |
| REC-03 | Remover/arquivar recado | Remover | Some do coralista | P0 |
| REC-04 | Validação | Publicar vazio | Erro; nada publicado | P1 |
| REC-05 | Limite de 200 caracteres | Digitar 201 caracteres | Contador "200/200"; o 201º é impedido/erro; não grava texto maior | P1 |
| REC-06 | Sem recado | Nenhum recado ativo | Estado vazio no coralista, sem erro | P1 |
| REC-07 | Quebras de linha e links | Texto multilinha com URL | Renderiza com segurança (sem HTML injetado) | P1 |

---

## 7. Configurações

### 7.1 Naipes

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| CFG-01 | Listar naipes | Abrir Configurações | Soprano/Contralto/Tenor/Baixo com sigla, aliases, nº de arquivos e ativo | P0 |
| CFG-02 | Novo naipe | "Novo naipe" → nome + sigla + aliases | Cria; aparece na Biblioteca (coluna de arquivos), na importação e na escolha de naipe do modo coralista (C1) | P0 |
| CFG-03 | Sigla/nome únicos | Criar com sigla já usada | Erro de duplicidade | P0 |
| CFG-04 | Editar nome/sigla/aliases | Alterar "Soprano 2" → aliases | Persistem; a próxima importação usa os novos aliases | P1 |
| CFG-05 | Reordenar naipes | Arrastar a alça | Ordem muda nas telas que listam naipes | P1 |
| CFG-06 | Desativar naipe com arquivos | Desligar o toggle de um naipe em uso | Some das escolhas novas; arquivos existentes preservados | P0 |
| CFG-07 | Excluir naipe com arquivos | Tentar apagar | Lixeira desabilitada/recusa; orienta a desativar | P0 |
| CFG-08 | Excluir naipe sem uso | Apagar "Soprano 2" sem arquivos | Remove | P1 |
| CFG-09 | Fixos | Procurar "Todos", "Playback", "Partitura", "Letra" | Existem sempre, não são editáveis nem excluíveis | P1 |

### 7.2 Perfil, Drive, acesso, áudio e idioma

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| CFG-10 | Nome do regente | Salvar "Carlos" | Saudação do Início muda; texto de apoio mostra "Bom dia, Carlos" | P0 |
| CFG-11 | Nome do coral | Alterar e salvar | Cabeçalho e telas do coralista refletem | P1 |
| CFG-12 | Drive conectado | Ver seção Google Drive | Mostra e-mail da conta, pasta do app ("Kit de Ensaio") e uso | P1 |
| CFG-13 | Reconectar / desconectar | Usar os botões | Desconectar pede confirmação; sem conexão, importar/enviar mostram aviso para reconectar | P0 |
| CFG-14 | Acesso | Ver seção de acesso | Explica que e-mail e PIN ficam no servidor (`REGENTE_EMAIL`, `REGENTE_PIN`); "Sair neste aparelho" funciona (ver ACC-12) | P1 |
| CFG-15 | Qualidade do áudio | Ver valores | Mostra Opus estéreo até 96 kbps (mantendo kbps original quando menor que 96 kbps; nunca mono) | P2 |
| CFG-16 | Idioma | Trocar PT-BR/EN/ES no menu e em Configurações | A escolha persiste ao recarregar; lista sem "em breve"; tradução de EN/ES conforme decisão em aberto | P2 |

---

## 8. Lixeira

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| TRA-01 | Itens aparecem | Mover música e apresentação para a Lixeira | Listados com tipo, nome e "dias restantes" | P0 |
| TRA-02 | Restaurar música | "Restaurar" | Volta à Biblioteca com arquivos intactos | P0 |
| TRA-03 | Restaurar apresentação | "Restaurar" | Volta como estava (inclusive status) | P0 |
| TRA-04 | Excluir definitivamente um item | Confirmar a exclusão | Some; os arquivos correspondentes no Drive são removidos | P0 |
| TRA-05 | Esvaziar agora | "Esvaziar agora" → confirmar | Tudo removido de forma definitiva; mensagem de resultado | P0 |
| TRA-06 | Cancelar esvaziar | Cancelar a confirmação | Nada muda | P1 |
| TRA-07 | Expiração de 30 dias | Avançar o relógio 31 dias; abrir a Lixeira (com sessão) | O que passou de 30 dias é purgado ao abrir (purga oportunista), incluindo os arquivos no Drive | P0 |
| TRA-08 | Sem cron em teste | Verificar que nenhuma rotina agendada é necessária | Nada roda sozinho; itens vencidos só somem ao abrir a Lixeira ou ao esvaziar | P1 |
| TRA-09 | Purga exige sessão | `POST /api/trash/purge` sem cookie | `401` | P0 |
| TRA-10 | Falha parcial no Drive | Forçar falha ao apagar um arquivo | O item permanece para nova tentativa; erro visível; sem "órfãos" silenciosos | P1 |
| TRA-11 | Lixeira vazia | Abrir sem itens | Estado vazio, botão "Esvaziar" desabilitado | P1 |

---

## 9. Modo coralista (regente logado, no modo coralista)

### 9.1 Primeira troca para o modo coralista e naipe

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| COR-01 | Escolha de naipe | Logado, trocar para o modo coralista pela primeira vez no aparelho | Tela de escolha de naipe (C1), **depois do login**; sem campo de nome; nada aparece antes do login | P0 📱 |
| COR-02 | Escolher naipe e confirmar | Selecionar Soprano → confirmar | Vai ao Início do coralista com "Meu naipe: Soprano" | P0 📱 |
| COR-03 | Saudação com o nome da conta | Nome configurado "Carlos"; depois nome vazio | "Olá, Carlos"; sem nome: "Olá, coralista" | P1 📱 |
| COR-04 | "Ainda não sei" | Escolher essa opção | Entra sem naipe; telas mostram todos os naipes com convite a escolher depois | P1 📱 |
| COR-05 | Lista de naipes vem do cadastro | Desativar um naipe e abrir a escolha de naipe (C1) | Naipe desativado não aparece; naipe novo aparece | P1 📱 |
| COR-06 | Trocar naipe depois | Menu do perfil → mudar naipe | Início e Repertório passam a destacar o novo naipe | P0 📱 |
| COR-07 | Persistência local | Recarregar/fechar e reabrir no modo coralista | Mantém o naipe; não volta à escolha de naipe | P0 📱 |
| COR-08 | Limpar dados do navegador | Apagar o storage e os cookies | Volta ao login; depois de entrar e trocar de modo, pede o naipe de novo; nada quebra | P1 📱 |

### 9.2 Navegação e conteúdo

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| COR-09 | Abas Início/Repertório/Recados | Alternar entre as abas | Aba ativa destacada; sem recarregar tudo | P0 📱 |
| COR-10 | Início: próxima apresentação | Seed | Card "Próxima apresentação" com data e nº de músicas; toque abre a apresentação | P0 📱 |
| COR-11 | Apenas o que está ativo agora | Existem uma apresentação "Em preparação", uma publicada com início no futuro e uma publicada vigente | No modo coralista só a vigente aparece (nenhuma das outras, nem por URL direta) | P0 📱 |
| COR-12 | Recado em destaque | Recado ativo | Aparece no Início e na aba Recados | P1 📱 |
| COR-13 | Novidades | Música nova / áudio atualizado | Lista com selo "Novo" / "Áudio atualizado" | P1 📱 |
| COR-14 | Repertório | Abrir Repertório | Apresentações + "Todas as músicas"; indicador de material completo vs. faltando | P0 📱 |
| COR-15 | Busca no repertório | Buscar por título | Filtra; sem resultado mostra estado vazio | P1 📱 |
| COR-16 | Detalhe da apresentação | Abrir "Culto de Domingo" | Lista as músicas na ordem; para cada uma, status do **meu naipe** ("Soprano pronto", "sem partitura") | P0 📱 |
| COR-17 | Material geral | Apresentação com PDFs gerais | Botões "Partituras"/"Letras" habilitados só se existirem | P1 📱 |
| COR-18 | Mensagem de etapa futura | Tocar numa música (play/baixar) | Aviso de que tocar/baixar chega na próxima etapa; sem erro | P1 📱 |
| COR-19 | Atualização em tempo razoável | Regente publica/edita no modo regente; troca para o modo coralista | Vê a mudança no próximo carregamento (sem exigir limpar cache) | P0 |

---

### 9.3 Download dos arquivos (ativos baixam sozinhos; o resto ao tocar; sem restrição de naipe)

**Não é critério da Etapa 1**: estes casos verificam os critérios de saída da Etapa 2 (PRD v7, seção 13.4) e só rodam depois dela. "Ativo" = apresentação publicada ou música avulsa com status ativa.

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| DWN-01 | Ativos baixam sozinhos | Regente publica uma apresentação com 3 músicas; coralista abre o app | Todos os arquivos das 3 músicas (todos os naipes, Todos, Playback e PDFs) são baixados em segundo plano, sem ação do coralista | P0 📱 |
| DWN-02 | Offline depois do download automático | Aguardar o fim do download; ligar modo avião; tocar | As músicas ativas tocam e os PDFs abrem sem internet | P0 📱 |
| DWN-03 | Música avulsa ativa | Regente deixa uma música avulsa como ativa | Ela entra no download automático, mesmo fora de uma apresentação | P1 📱 |
| DWN-04 | Música não ativa baixa ao tocar | Abrir e tocar uma música que não está ativa | Começa a tocar **enquanto baixa**, sem esperar o arquivo inteiro | P0 📱 |
| DWN-05 | Fica salva depois de tocar | Terminar o download da música do caso anterior; modo avião; tocar de novo | Toca offline a partir do aparelho | P0 📱 |
| DWN-06 | Sem restrição por naipe | Coralista com naipe Soprano toca e baixa o arquivo do Baixo, em música ativa e em não ativa | Funciona nos dois casos; nenhum arquivo é escondido nem recusado por naipe | P0 📱 |
| DWN-07 | "Meu naipe" só destaca | Trocar o naipe de Soprano para Tenor | A ordem e o destaque mudam; a lista de arquivos e os downloads continuam os mesmos | P1 📱 |
| DWN-08 | Rota sem filtro por naipe | Requisição direta ao arquivo de qualquer naipe, **com sessão no modo coralista** (e, separadamente, sem sessão) | Com sessão: resposta normal para música disponível, nunca `403` por naipe. Sem sessão: `401` se os arquivos estiverem no GridFS (no Drive público, o download fica fora do login — decisão em aberto) | P0 |
| DWN-09 | Conexão cai no meio | Cortar a rede durante o download automático e religar | Retoma de onde parou; só marca "baixada" com o arquivo inteiro | P1 📱 |
| DWN-10 | Arquivo trocado pelo regente | Regente substitui um áudio de música ativa | O app baixa a versão nova na próxima abertura e só então apaga a antiga | P1 📱 |
| DWN-11 | Música tirada de ativa | Regente despublica a apresentação | O download automático para; o que já está no aparelho continua tocando | P2 📱 |

### 9.4 Ausência de Supabase

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| SUP-01 | Nenhuma referência no código | `grep -ri supabase` no repositório (sem o histórico do Git), no `package.json` e no `.env.example` | Nenhuma ocorrência | P0 |
| SUP-02 | Cache do Service Worker | Abrir o Service Worker gerado e as regras do Serwist/Workbox | Nenhuma regra, domínio ou `connect-src` apontando para Supabase; o cache cobre só a casca do app e as rotas do próprio app | P0 |
| SUP-03 | Nenhuma chamada de rede ao Supabase | Navegar pelo app com a aba Rede aberta (regente e coralista) | Zero requisições a domínios `supabase.*` | P0 |

---

## 10. Estados transversais e robustez

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| EST-01 | Carregando | Atrasar a API | Skeletons/indicadores nas telas principais, sem "salto" de layout | P1 📱 |
| EST-02 | Vazio | Banco sem dados | Cada lista tem estado vazio com orientação | P1 📱 |
| EST-03 | Erro de servidor | API retorna 500 | Mensagem amigável + "tentar de novo"; sem stack trace | P0 📱 |
| EST-04 | Sem conexão | Colocar o navegador offline | Aviso de "sem conexão" nas ações que dependem da rede; telas já carregadas continuam legíveis | P0 📱 |
| EST-05 | Voltar online | Reconectar | Ações pendentes podem ser repetidas; sem duplicações | P1 |
| EST-06 | Dupla submissão | Clicar duas vezes em "Salvar"/"Criar"/"Publicar" | Apenas um registro criado | P0 |
| EST-07 | Edição concorrente (mesmo regente em duas abas) | Duas abas editam a mesma música | **A última gravação vence**; sem corromper dados nem duplicar registros (só há um regente humano) | P2 |
| EST-08 | 404 | Abrir uma rota/ID inexistente | Página de "não encontrado" com caminho de volta | P1 |
| EST-09 | Textos longos / acentos / emoji | Títulos com 120+ caracteres, "Ação & Reação", 🎵 | Quebram bem no layout; persistem corretamente; sem HTML injetado | P1 📱 |
| EST-10 | XSS básico | Título `<script>alert(1)</script>` | Exibido como texto, não executa | P0 |

---

## 11. PWA e visual

| ID | Caso | Passos | Resultado esperado | Prio |
|---|---|---|---|---|
| PWA-01 | Instalável | Abrir no Chrome/Android | Critérios de instalação atendidos (manifest, ícones, service worker) | P1 📱 |
| PWA-02 | Abre sem rede | Instalar, ir offline, reabrir | Mostra o "casco" do app e o aviso de offline (conteúdo de dados pode não carregar nesta etapa) | P1 📱 |
| PWA-03 | Atualização do app | Publicar nova versão | O app avisa/atualiza sem ficar preso numa versão antiga | P1 |
| VIS-01 | Responsivo | Larguras 360, 390, 768, 1280, 1920 | Sem rolagem horizontal; menu superior se adapta; modais cabem na tela | P0 📱 |
| VIS-02 | Alvos de toque | Botões e itens no celular | Alvos ≥ 44 px | P1 📱 |
| VIS-03 | Contraste | Texto cinza, chips cinza ("falta") e botões verdes | Contraste AA (≥ 4,5:1 para texto normal) | P1 |
| VIS-04 | Teclado e foco | Navegar com Tab/Enter/Esc | Foco visível; modais prendem o foco e fecham com Esc; ordem lógica | P1 |
| VIS-05 | Leitor de tela | Rótulos de ícones e botões | Menu do perfil, voltar, copiar, alças e ✕ têm `aria-label` | P2 |
| VIS-06 | Estilo único | Percorrer todas as telas | Mesmo cabeçalho, uma cor de marca (verde), só fonte Inter, sem laranja/dourado | P2 |

---

## 12. Fluxos completos (jornadas de ponta a ponta)

Sugestão: estes são os testes "de fumaça" mais valiosos; rodam em sequência e usam a massa de dados do zero.

| ID | Jornada | Etapas | Resultado esperado | Prio |
|---|---|---|---|---|
| J-01 | **Primeiro uso do regente** | Login (e-mail + PIN) → Configurações (nome "Carlos", naipes) → importar 3 músicas do Drive → criar apresentação → adicionar as 3 → publicar | Início mostra "Bom dia, Carlos", próxima apresentação publicada e "falta material" coerente | P0 |
| J-02 | **Ver como o coral vê** | (continua J-01) Menu do avatar → Modo: Coralista → escolher Soprano → Início | Vê a apresentação publicada, o recado e o status do seu naipe por música; voltar ao modo regente pelo avatar | P0 |
| J-02b | **Ninguém entra sem login** | Aba anônima → abrir o Início, `/repertorio` e o link de uma apresentação | Sempre a tela de login; nenhum dado aparece | P0 |
| J-03 | **Completar material faltante** | Regente abre "Castelo Forte" → adiciona PDF → volta ao Início | Progresso passa de 1/3 para 2/3; "Falta material" perde um item; coralista (recarregando) vê "partitura pronta" | P0 |
| J-04 | **Despublicar e corrigir** | Regente despublica → remove uma música → publica de novo | Coralista deixa de ver, depois vê a versão corrigida | P1 |
| J-05 | **Apagar por engano e restaurar** | Mandar música à Lixeira → conferir apresentação → restaurar | Tudo volta ao estado anterior | P0 |
| J-06 | **Dois aparelhos** | Regente entra no computador (modo regente) e no celular (troca para o modo coralista) | Cada aparelho mantém seu modo e seu naipe; sair num não derruba o outro | P1 |
| J-07 | **Sessão encerrada no meio** | Expirar/apagar o cookie enquanto edita | Próxima gravação retorna 401 → app mostra o login e **não** perde o texto digitado | P1 |

---

## 13. Matriz de execução sugerida

| Suíte | Inclui | Quando rodar |
|---|---|---|
| Fumaça | J-01, J-02, J-02b, J-05, ACC-01, ACC-16, ACC-24, API-01, API-02, COR-01/02, IMP-09/10 | A cada commit |
| Regressão | Todos os P0 e P1 | A cada merge na branch principal |
| Completa | Todos (inclui P2, 🔗 e visual) | Antes de cada publicação de teste para o regente |

Navegadores: Chromium (desktop e Android emulado) e WebKit (iPhone emulado).

## 14. Decisões que definem os resultados esperados

| # | Tema | Decisão |
|---|---|---|
| 1 | Título duplicado (`LIB-05`) | **Bloquear** |
| 2 | Música na Lixeira dentro de apresentação (`APR-18`) | A apresentação mantém a referência; restaurar devolve à mesma posição; excluir definitivamente remove |
| 3 | Limites (`LIB-13`, `REC-05`) | Áudio e PDF: **10 MB**; recado: **200 caracteres** |
| 4 | Edição simultânea (`EST-07`) | **Última gravação vence** (só há um regente humano) |
| 5 | Login (`ACC-*`) | **Login obrigatório, ninguém entra sem login.** No teste, só o regente, com **e-mail + PIN** em `REGENTE_EMAIL`/`REGENTE_PIN` no `.env`, sem criptografia. **Temporário**; depois, autenticação de verdade para regente e coralistas |
| 6 | Sessão (`ACC-11`, `ACC-14`, `ACC-15`) | **`iron-session`** em cookie `httpOnly`, 7 dias; o modo (regente/coralista) fica na sessão |
| 7a | Gravação no modo coralista (`ACC-24`, `API-05`) | **`403`**: rota 🔒 exige papel de regente e modo regente |
| 7b | IP do bloqueio (`ACC-25`) | Só do cabeçalho do proxy (`Fly-Client-IP`) |
| 7c | Próxima apresentação (`REG-03`, `APR-19`) | Próxima data de hoje em diante; datas são dias, sem hora |
| 7 | Offline antes do Estudo (`PWA-02`) | Em aberto (ver seção 15) |

## 15. Verificações técnicas do arquivo no aparelho (Etapa 0 / Estudo)

Não fazem parte da Etapa 1, mas definem se a etapa Estudo é viável. Devem rodar em aparelhos reais: Android (Chrome) e iPhone (Safari e app instalado na tela inicial).

| ID | Verificação | Resultado esperado | Prio |
|---|---|---|---|
| OFF-01 | Baixar um `.opus` do Drive e gravar no IndexedDB como `Blob` | O arquivo completo fica salvo no armazenamento do app (não aparece em Arquivos/Música); tamanho confere com o do Drive | P0 |
| OFF-02 | Tocar em modo avião a partir do IndexedDB | `<audio>` toca usando `URL.createObjectURL(blob)` sem rede, incluindo avançar/voltar | P0 |
| OFF-03 | Abrir o app em modo avião (app shell via Serwist) | Abre e mostra a lista de músicas baixadas | P0 |
| OFF-04 | Reprodução nativa de Opus | Toca em Chrome/Android e em Safari/iOS; se algum aparelho não tocar, medir o custo do decodificador Opus em WASM como alternativa | P0 |
| OFF-05 | `navigator.storage.persist()` | Retorna `true` (ou o comportamento é documentado por aparelho); app instalado na tela inicial do iPhone mantém os arquivos após 7+ dias sem uso | P0 |
| OFF-06 | Cota de armazenamento | Baixar o repertório inteiro de uma apresentação (≈ 15 músicas, 5 arquivos cada) sem erro de cota; `navigator.storage.estimate()` exibido corretamente | P1 |
| OFF-07 | Retomar download com `Range` | Cortar a rede no meio, religar, e o download continua dos bytes já recebidos; só marca "baixada" com o arquivo inteiro | P0 |
| OFF-08 | Arquivo trocado pelo regente | O app detecta a versão nova (md5), baixa de novo e apaga a antiga | P1 |
| OFF-09 | Limpeza pelo navegador/usuário | Apagar os dados do site: o app volta a mostrar "não baixada" e não trava | P1 |
| OFF-10 | Download direto do Drive pelo navegador (CORS + `Range`) | `files/{id}?alt=media` com a chave pública responde com CORS e `206 Partial Content` nos aparelhos testados | P0 |
| OFF-11 | Dados gastos ao tocar enquanto baixa | Bytes recebidos na primeira escuta documentados (perto de 1× ou de 2× o tamanho do arquivo) | P1 |
