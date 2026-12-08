# PRD — Kit de Ensaio do Coral

8 de dezembro de 2026 · Wesley Xavier de Oliveira Monteiro

## Visão geral

O Kit de Ensaio reúne, por música, a partitura em PDF e os áudios de cada naipe num só lugar, aberto por link. Ele substitui os arquivos espalhados no WhatsApp e no Google Drive.

**Problema.** Hoje o coralista recebe áudios e PDFs soltos em conversas e pastas. Achar a versão certa do seu naipe leva tempo, arquivos corrigidos se perdem e não dá para ouvir o áudio e ler a partitura na mesma tela.

**Objetivo.** Cada coralista encontra a música, escolhe o naipe e estuda com o áudio tocando enquanto lê o PDF, em poucos toques e sem criar conta.

**Proposta de valor.**

- Tudo organizado por música e por pasta de repertório.
- Troca de naipe com um toque, partindo do naipe salvo do usuário.
- Áudio e PDF juntos, com recursos de estudo: voltar e avançar, velocidade e repetição de trecho.
- Na etapa 2: treino de afinação, com as notas do naipe em barras e a voz do coralista desenhada por cima em tempo real. Na etapa 4: Modo desafio opcional, com trilha de músicas, XP, ofensiva e conquistas.

## Usuários e papéis

| Papel | Quem é | O que faz | Onde usa | Etapa |
| --- | --- | --- | --- | --- |
| Coralista | Membro do coral; sem conta até a etapa 3 | Ouve, lê e estuda sua voz; treina afinação (etapa 2); joga o Modo desafio (etapa 4) | PWA no celular | 1 a 4 |
| Regente | Responsável por um coral; um coral pode ter mais de um regente. Entra com conta Google | Organiza pastas, sobe PDFs e áudios, controla o código de acesso; convida membros (etapa 3) | PWA no computador ou celular | 1 a 4 |
| Preparador de treino | Regente ou voluntário técnico com permissão | Monta o pacote de treino: notas, letra e sincronia | App de desktop (Windows e Linux) | 2 |

Nas etapas 1 e 2, o coralista não cria conta: entra pelo link do coral e um código de acesso. Na etapa 3, todos passam a entrar com conta Google, por convite. Cada coral é um grupo separado, com seus regentes, coralistas e repertório.

## Escopo por etapas

O produto sai em quatro etapas, e cada uma entrega valor sozinha. A etapa 2 só começa depois que um teste de latência nos celulares do coral for aprovado.

| Etapa | Entrega | Acesso do coralista | Critério para seguir |
| --- | --- | --- | --- |
| 1 — Hub de repertório | Repertório, estudo com PDF e áudio por naipe, painel do regente | Link do coral + código, sem conta | Coral usando o app no lugar do WhatsApp/Drive |
| 2 — Treino de afinação | Tela Treinar no PWA e app montador de treino | Link do coral + código, sem conta | Teste de latência aprovado (ver Requisitos não funcionais) |
| 3 — Login por convite | Login Google para coralistas, convites, tela Membros, vários corais por pessoa | Conta Google convidada | Todos os coralistas migrados para o login |
| 4 — Modo desafio | Trilha de músicas, XP, ofensiva e conquistas, opcional | Conta Google convidada | — |

Cada etapa acrescenta sem quebrar a anterior: o botão **Treinar** só aparece quando a música tem pacote de treino, e o Modo desafio só aparece para quem o aceitar. O regente entra com conta Google desde a etapa 1.

## Etapa 1 — Requisitos funcionais

### Acesso

- **RF01** Coralista entra pelo link do coral e digita o código de acesso do grupo, uma vez por aparelho. Não cria conta.
- **RF02** Na primeira visita, o coralista escolhe o naipe padrão (Soprano, Contralto, Tenor ou Baixo), salvo no aparelho e alterável a qualquer momento.
- **RF03** Regente entra com a conta Google; só e-mails cadastrados como regente de um coral acessam o painel. Um coral pode ter mais de um regente.
- **RF04** Regente pode trocar o código de acesso, desconectando os aparelhos que usavam o anterior.

### Repertório

- **RF05** Músicas agrupadas em pastas (ex.: Ensaio atual, Natal, Arquivo), na ordem definida pelo regente.
- **RF06** Busca por título em todas as pastas.
- **RF07** Pastas arquivadas ficam acessíveis, mas fora da lista principal.
- **RF38** Marcador Novo (música publicada) ou Atualizado (PDF ou áudio trocado) desde a última visita do coralista; some quando ele abre a música.

### Estudo da música

- **RF08** PDF ocupando a área principal, com rolagem e zoom.
- **RF09** Player fixo que continua tocando enquanto o PDF é rolado.
- **RF10** Troca rápida de áudio: Todos, Soprano, Contralto, Tenor, Baixo e Playback, começando no naipe salvo. Só aparecem os áudios que existem.
- **RF11** Ao trocar de naipe, o áudio continua do mesmo ponto.
- **RF12** Controles: tocar/pausar, voltar e avançar 10 s, barra de posição, velocidade 0,75x / 1x / 1,25x sem mudar o tom, repetição de trecho A-B.
- **RF13** Observação do regente visível no topo da música.
- **RF14** Botão de compartilhar que gera um link direto para a música.
- **RF15** Download do PDF e dos áudios.

### Painel do regente

- **RF16** Criar, renomear, ordenar e arquivar pastas.
- **RF17** Cadastrar música: título, pasta, observação opcional, um PDF e um áudio por rótulo (Todos, Soprano, Contralto, Tenor, Baixo, Playback).
- **RF18** Substituir PDF ou áudio mantendo o mesmo link da música.
- **RF19** Copiar o link de cada música.
- **RF37** Lixeira: música removida fica restaurável por 30 dias; depois, ela e seus arquivos são apagados de vez, automaticamente.

## Telas

A etapa 1 tem quatro telas: Primeiro acesso, Repertório, Estudo da música e Painel do regente. Treino (etapa 2), Membros (etapa 3) e Trilha (etapa 4) vêm depois.

### Tela 0 — Primeiro acesso

**Objetivo.** Liberar o app para o coralista em até dois passos, sem criar conta. Aparece só na primeira visita em cada aparelho.

| Elemento | Comportamento | Requisito |
| --- | --- | --- |
| Logomarca e nome do coral | Fixos no topo, na identidade visual do app | RNF06 |
| Campo "Código do coral" | Botão Entrar ativo só com o campo preenchido; ignora maiúsculas e espaços | RF01 |
| Escolha do naipe | Quatro botões grandes: Soprano, Contralto, Tenor, Baixo | RF02 |
| Botão Bora estudar | Salva naipe e acesso no aparelho e abre o Repertório | RF02 |

**Estados.** Código errado: mensagem abaixo do campo, sem apagar o que foi digitado; após 5 erros seguidos, espera de 1 minuto. Código trocado pelo regente: o app volta para esta tela na próxima abertura. Link direto de música: depois do acesso, abre a música do link, e não o Repertório. Na etapa 3, esta tela passa a ter só o botão Entrar com Google.

### Tela 1 — Repertório

**Objetivo.** Achar a música em poucos segundos e mostrar o naipe que será tocado.

| Elemento | Comportamento | Requisito |
| --- | --- | --- |
| Cabeçalho verde | Ícone, nome do coral e busca | RNF06 |
| Busca | Filtra por título em todas as pastas enquanto digita; ignora acentos e maiúsculas | RF06 |
| Meu naipe | Quatro botões; o selecionado fica verde com borda dourada. Muda o naipe salvo no aparelho | RF02 |
| Abas de pasta | Ensaio atual, Natal, Arquivo… na ordem do regente; a primeira abre selecionada | RF05 |
| Cartão de música | Botão de tocar, título, "PDF · N áudios · duração", marcador Novo ou Atualizado; toque abre o Estudo | RF05, RF38 |
| Botão Treinar no cartão | Dourado, só quando a música tem pacote de treino (etapa 2); sem pacote, mostra a duração no lugar | RF27 |
| Navegação inferior | Repertório e Meu naipe; ganha Conquistas no Modo desafio (etapa 4) | RF02, RF54 |
| Convite do desafio | Cartão "Quer ensaiar no modo desafio?" no fim da lista (etapa 4) | RF50 |
| Pastas arquivadas | Ficam numa aba "Arquivo" no fim, nunca somem | RF07 |

**Estados.**

- Carregando: cartões em cinza claro no lugar das músicas.
- Pasta vazia: "Nenhuma música nesta pasta."
- Busca sem resultado: "Nenhuma música encontrada" e botão para limpar a busca.
- Sem internet: mostra só as músicas já baixadas, com aviso discreto no topo.
- Música nova ou atualizada desde a última visita: marcador "Novo" ou "Atualizado" no cartão.

### Tela 2 — Estudo da música

**Objetivo.** Ouvir o áudio do naipe enquanto lê a partitura, com controles de estudo ao alcance do polegar.

| Área | Elemento | Comportamento | Requisito |
| --- | --- | --- | --- |
| Topo | Voltar | Volta ao Repertório na mesma pasta e posição de rolagem; o áudio para | — |
| Topo | Título | Nome da música, em uma linha com reticências se não couber | — |
| Topo | Compartilhar | Abre o compartilhamento do celular com o link direto da música; no desktop, copia o link e avisa | RF14 |
| Faixa de aviso | Observação do regente | Uma linha; toque expande o texto completo. Some quando não há observação | RF13 |
| Centro | Partitura (PDF) | Rolagem vertical e pinça para zoom; botões + e − para quem usa uma mão só. Mantém o zoom ao trocar de naipe | RF08 |
| Rodapé | Naipes | Todos, Soprano, Contralto, Tenor, Baixo, Playback; só os que têm áudio. Abre no naipe salvo | RF10 |
| Rodapé | Barra de posição | Arrastar move o áudio; mostra tempo atual e duração total | RF12 |
| Rodapé | Velocidade | Toque alterna 1x → 0,75x → 1,25x, sem mudar o tom | RF12 |
| Rodapé | −10 s / +10 s | Voltam ou avançam 10 segundos | RF12 |
| Rodapé | Tocar / Pausar | Botão central grande, verde | RF12 |
| Rodapé | A–B | 1º toque marca A, 2º marca B e começa a repetir, 3º desliga. O trecho aparece destacado na barra | RF12 |
| Menu | Baixar | Baixa o PDF e o áudio do naipe atual | RF15 |

**Regras.**

- Trocar de naipe mantém a posição, a velocidade e o trecho A-B, e continua tocando se já estava tocando (RF11).
- O rodapé fica fixo; só a partitura rola (RF09).
- O áudio continua com a tela bloqueada e mostra os controles na tela de bloqueio do celular.
- A música aberta fica em cache para uso offline (RNF04).

**Estados.**

- Música sem PDF: a área central mostra "Partitura ainda não publicada"; o player funciona normalmente.
- Música sem áudio do naipe salvo: abre no áudio Todos e avisa "Ainda não há áudio de Tenor".
- Erro ao carregar o áudio: mensagem no rodapé com botão Tentar de novo.
- Link de música removida: "Esta música não está mais disponível" e botão para o Repertório.

### Tela 3 — Painel do regente

**Objetivo.** Publicar ou corrigir uma música em menos de 2 minutos, sem quebrar os links já enviados ao coral. Tela pensada para computador, mas usável no celular (as colunas empilham).

| Área | Elemento | Comportamento | Requisito |
| --- | --- | --- | --- |
| Topo | Código do coral | Mostra o código atual; menu para trocar, com confirmação | RF04 |
| Topo | Copiar link do coral | Copia o link de entrada e avisa "Link copiado" | RF19 |
| Topo | Uso de espaço | Barra com o espaço usado pelo coral e o limite | RNF13 |
| Topo | Menu do regente | Lixeira, sair; Membros e trocar coral na etapa 3 | RF37 |
| Coluna esquerda | Pastas e músicas | Lista agrupada por pasta; a música aberta fica destacada; selo de situação: Pronta, Sem PDF, Falta Tenor… | RF16 |
| Coluna esquerda | Nova música / Nova pasta | Nova música abre o formulário vazio na pasta selecionada | RF16, RF17 |
| Coluna esquerda | Menu da pasta | Renomear, mover para cima ou para baixo, arquivar | RF16 |
| Formulário | Título e Pasta | Título obrigatório; trocar a pasta move a música | RF17 |
| Formulário | Observação | Texto opcional de até 200 caracteres, mostrado no topo do Estudo | RF13, RF17 |
| Formulário | Letra / partitura | Um PDF; botão Enviar ou Substituir; mostra nome e data do arquivo | RF17, RF18 |
| Formulário | Áudios por naipe | Grade com um cartão por rótulo (Todos, Soprano, Contralto, Tenor, Baixo, Playback), com Ouvir, Enviar ou Substituir e Remover | RF17, RF18 |
| Formulário | Copiar link da música | Copia o link direto da música | RF19 |
| Rodapé | Salvar e publicar | Publica as mudanças; o link da música não muda | RF18 |

**Regras.**

- Arquivos aceitos: PDF até 10 MB; áudio MP3, M4A, WAV ou OGG. O app converte o áudio para AAC mono de 64 kbps antes de enviar, o que dá cerca de 2 MB por 4 minutos.
- Um envio que passaria do limite de espaço do coral é recusado, com a mensagem de quanto falta (RNF13).
- Envio mostra barra de progresso por arquivo e pode continuar em segundo plano enquanto o regente edita o resto.
- Remover áudio, música ou pasta pede confirmação. Música removida some do coral na hora, fica na Lixeira por 30 dias e depois é apagada de vez, com seus arquivos.
- Sair com mudanças não salvas pede confirmação.

**Estados.**

- Música nova sem PDF nem áudio: pode ser salva como rascunho, invisível para o coral até ter ao menos um arquivo.
- Falha no envio: a linha do arquivo fica vermelha com Tentar de novo; o resto do formulário continua salvo.
- Publicado: mensagem "Publicado. O link da música continua o mesmo."

### Tela 4 — Membros do coral (etapa 3)

**Objetivo.** Controlar quem entra no coral: convidar, mudar papel e remover acesso. Só regentes veem esta tela.

| Elemento | Comportamento | Requisito |
| --- | --- | --- |
| Campo "E-mail Google" + papel | Regente digita um ou vários e-mails (separados por vírgula ou linha) e escolhe Coralista ou Regente | RF41 |
| Botão Convidar | Cria os convites e oferece uma mensagem pronta para mandar no WhatsApp com o link do app | RF41 |
| Lista de membros | Nome e foto (depois do 1º login), e-mail, papel, naipe e situação: Convidado ou Ativo | RF41 |
| Filtro | Todos, por naipe, só convites pendentes | — |
| Menu do membro | Tornar regente ou coralista, remover do coral | RF41 |

**Regras.**

- O último regente do coral não pode ser removido nem virar coralista.
- Remover um membro corta o acesso no próximo uso do app; os arquivos que ele baixou no aparelho continuam lá.
- E-mail repetido ou mal formatado é apontado antes de convidar.

### Tela 5 — Treino de afinação (etapa 2)

**Objetivo.** Cantar junto com o áudio do naipe e ver, na hora, se a voz está no tom, acima ou abaixo.

| Área | Elemento | Comportamento | Requisito |
| --- | --- | --- | --- |
| Topo | Título e naipe | "Castelo Forte · Treino · Soprano" e barra de progresso da música com % | RF30 |
| Faixa de áudio | Fone e latência | Mostra o tipo de fone e o atraso calibrado (ex.: "Fone com fio · 24 ms"); toque refaz a calibração | RF28, RF29 |
| Faixa de áudio | Ajustes | Gaveta fechada por padrão: dificuldade (Suave ±50c, Pro ±25c) e oitava (−1, 0, +1) | RF33, RF34 |
| Centro | Piano roll | Fundo escuro; barras das notas com a sílaba; cursor "Agora"; linha da voz por cima | RF30, RF31 |
| Centro | Nota atual | Nota cantada e desvio em cents (ex.: "Sol4 · +4c") | RF32 |
| Centro | Legenda | No tom (verde), Acima (dourado), Abaixo (pêssego) | RF32 |
| Rodapé | Controles | Velocidade, Pausar, A-B | RF35 |
| Fim de trecho | Resultado | % dentro da tolerância no trecho e botão Próximo trecho | RF36 |

Combo, XP e frases como "Na mosca!" só aparecem no Modo desafio (RF55).

### Tela 6 — Repertório em trilha (etapa 4)

**Objetivo.** Transformar o repertório da pasta numa trilha de fases, para quem aceitou o Modo desafio.

| Elemento | Comportamento | Requisito |
| --- | --- | --- |
| Topo | Nome do coral, ofensiva em dias e XP total | RF53 |
| Faixa da pasta | "Pasta 1 · Ensaio atual" e título; botão para trocar de pasta | RF05 |
| Meu naipe | Os mesmos quatro botões da lista | RF02 |
| Nós da trilha | Concluída (verde com check), Próxima (dourada, com selo), futura (clara) | RF51 |
| Balão da música | Título, resumo, XP possível, Treinar afinação e Ouvir áudio e ler PDF | RF51, RF52 |
| Navegação inferior | Repertório, Conquistas, Meu naipe | RF54 |

## Etapa 2 — Requisitos funcionais

### App montador de treino (desktop)

- **RF20** Rodar em Windows e Linux, com login de regente ou preparador.
- **RF21** Importar as notas de cada naipe de um arquivo MusicXML ou MIDI exportado da partitura (ex.: MuseScore).
- **RF22** Plano B: extrair a melodia de um áudio de naipe isolado, marcando o resultado como "precisa de revisão".
- **RF23** Mostrar as notas em piano roll sobre a forma de onda do áudio de referência, tocando os dois juntos.
- **RF24** Editar cada nota: início, duração, altura e sílaba da letra. Ajustar um deslocamento geral (offset) do áudio.
- **RF25** Validar o pacote antes de publicar: notas sobrepostas no mesmo naipe, sílabas vazias, notas fora da duração do áudio.
- **RF26** Publicar o pacote no Supabase, vinculado à música, e permitir nova versão sem mudar o link.

### Tela Treinar (PWA)

- **RF27** Botão Treinar na tela de estudo, visível só quando a música tem pacote publicado.
- **RF28** Pedir permissão do microfone e recomendar fone com fio antes de começar.
- **RF29** Calibração de atraso por aparelho (cantar ou bater palma no clique), salva no aparelho e repetível.
- **RF30** Barras das notas do naipe rolando no tempo do áudio, com a sílaba abaixo de cada barra e um cursor de "agora".
- **RF31** Linha da voz desenhada sobre as barras na posição do tempo em que foi cantada, com a latência compensada.
- **RF32** Cor da linha indica afinação: dentro da tolerância, acima ou abaixo da nota.
- **RF33** Tolerância ajustável: nível iniciante (±50 cents) e exigente (±25 cents).
- **RF34** Ajuste de oitava (±12 semitons), para quem canta a linha uma oitava abaixo ou acima.
- **RF35** Repetir trecho A-B e velocidade reduzida, como na tela de estudo.
- **RF36** Ao final, mostrar a porcentagem do tempo cantado dentro da tolerância, por trecho. Nas etapas 2 e 3 a pontuação fica só no aparelho; na etapa 4, só o XP ganho vai para a conta.

## Etapa 3 — Requisitos funcionais (login por convite)

- **RF40** Login só com conta Google, para coralistas e regentes. E-mail sem convite vê "Acesso não liberado. Peça ao regente para convidar [e-mail]".
- **RF41** Regente convida por e-mail Google, como coralista ou regente, muda o papel e remove o acesso de qualquer membro (Tela 4). O último regente não pode ser removido.
- **RF42** Quem participa de mais de um coral troca de coral pelo menu do cabeçalho.
- **RF43** Naipe salvo na conta, valendo em todos os aparelhos.
- **RF44** Migração: no primeiro login, o aparelho que entrava por código leva o naipe salvo para a conta. O regente desliga o acesso por código quando todos tiverem migrado.

## Etapa 4 — Requisitos funcionais (Modo desafio)

O Modo desafio é opcional e desligado por padrão. Quem não aceita continua vendo só a lista, sem XP, ofensiva ou conquistas.

- **RF50** Cartão "Quer ensaiar no modo desafio?" no fim do Repertório; Aceitar desafio liga o modo, que pode ser desligado no Meu naipe.
- **RF51** Trilha: as músicas da pasta viram uma sequência de nós (concluída, Próxima, futura). Tocar num nó abre um balão com Treinar afinação e Ouvir áudio e ler PDF.
- **RF52** XP: ganho ao estudar uma música até o fim e ao treinar, proporcional à porcentagem dentro da tolerância. Os valores ficam numa tabela ajustável.
- **RF53** Ofensiva: dias seguidos com ao menos uma atividade, mostrada no topo com o XP total.
- **RF54** Conquistas: aba própria na navegação inferior, com medalhas (ex.: primeira música treinada, 7 dias de ofensiva).
- **RF55** No treino, o Modo desafio acrescenta combo de notas seguidas no tom, frases de feedback ("Na mosca!") e XP por trecho.
- **RF56** XP, ofensiva e conquistas ficam na conta do coralista, no Supabase. O regente não vê esses dados.

## Requisitos não funcionais

| Código | Tema | Requisito | Etapa |
| --- | --- | --- | --- |
| RNF01 | Compatibilidade | Funcionar nas duas últimas versões do Chrome (Android) e do Safari (iOS), e em navegadores de desktop | 1 |
| RNF02 | Instalação | PWA instalável na tela inicial; abre por link sem loja | 1 |
| RNF03 | Desempenho | Lista de repertório em até 2 s em 4G; áudio começa a tocar em até 1 s após o toque | 1 |
| RNF04 | Offline | Músicas já abertas ficam disponíveis sem internet (PDF e áudios em cache) | 1 |
| RNF05 | Acessibilidade | Alvos de toque de 44 px ou mais, contraste 4,5:1, controles com rótulo para leitor de tela | 1 |
| RNF06 | Identidade visual | Design system "Alvorada Arcade (tons suaves)": fundo terracota fosco da IPB do Jardim Alvorada, cartões claros, verde IPB sálvia, dourado fosco; fontes Ranchers, Capriola e Reddit Mono; cantos arredondados e botões com base reforçada | 1 |
| RNF14 | Linguagem | Tom leve e bem-humorado, claro para quem tem pouca familiaridade com tecnologia; "Treinar", nunca "Jogar"; tempos em MM:SS, velocidades em 0,75x / 1x / 1,25x | 1 |
| RNF07 | Segurança | HTTPS; regente só com Google; coralista com código validado no servidor e sessão anônima vinculada ao coral (etapas 1 e 2) ou Google (etapa 3); regras de acesso no banco (Row Level Security); arquivos por links assinados com validade | 1 |
| RNF08 | Atualização | Trocar PDF ou áudio não muda o link da música; o app busca a versão nova | 1 |
| RNF13 | Espaço | Limite de armazenamento por coral, configurável; valor inicial de 300 MB (cerca de 20 músicas completas) | 1 |
| RNF09 | Latência | Erro de alinhamento da linha da voz com as barras abaixo de 50 ms após calibração, com variação (jitter) abaixo de 20 ms | 2 |
| RNF10 | Captura de voz | Microfone sem cancelamento de eco, redução de ruído e ganho automático | 2 |
| RNF11 | Fluidez | Tela Treinar a 60 quadros por segundo num Android intermediário | 2 |
| RNF12 | Privacidade | Áudio do microfone processado só no aparelho; nunca gravado nem enviado | 2 |

**Teste de latência (portão da etapa 2).** Antes de construir a tela Treinar, publicar uma página de teste (microfone + detecção de pitch + nota na tela) e medir RNF09 em pelo menos um iPhone e dois Androids de membros do coral. Se o jitter passar do limite nos aparelhos do grupo, a tela Treinar vai para app nativo.

## Arquitetura e stack

O Supabase faz o papel de backend: login, banco PostgreSQL com regras de acesso por linha, armazenamento dos arquivos e tarefas agendadas. Não há API própria; o PWA e o app montador falam direto com o Supabase. O áudio do microfone nunca sai do aparelho.

```mermaid
flowchart TB
    subgraph Clientes
        PWA["PWA Kit de Ensaio (Next.js)<br/>Coralista: repertório, estudo, Treinar<br/>Regente: painel<br/>Pitch e desenho no aparelho (etapa 2)"]
        MONT["App montador (desktop, etapa 2)<br/>Avalonia + SkiaSharp, Windows e Linux<br/>Importa MusicXML/MIDI e ajusta sincronia"]
    end
    subgraph Supabase
        AUTH["Auth<br/>Código ou Google<br/>Convite na etapa 3"]
        DB["PostgreSQL<br/>Corais, membros, músicas + RLS"]
        ST["Storage<br/>PDFs, áudios e pacotes de treino"]
        CRON["pg_cron<br/>Esvazia a Lixeira após 30 dias"]
    end
    PWA --> AUTH
    PWA --> DB
    PWA --> ST
    MONT --> DB
    MONT --> ST
```

Quem decide o que cada pessoa pode ler ou alterar são as regras de Row Level Security no banco e no armazenamento, e não o PWA: mesmo um cliente adulterado não enxerga outro coral.

| Camada | Tecnologia proposta | Etapa |
| --- | --- | --- |
| PWA | Next.js (React) com Serwist para service worker e cache offline. Alternativa: Analog (Angular) | 1 |
| Estilo | Tailwind CSS com os tokens do design system | 1 |
| Visualizador de PDF | PDF.js | 1 |
| Player | Elemento de áudio do navegador com `preservesPitch` para velocidade | 1 |
| Acesso do coralista | Edge Function valida o código e abre uma sessão anônima do Supabase Auth ligada ao coral | 1 |
| Login do regente | Supabase Auth com provedor Google | 1 |
| Banco | Supabase PostgreSQL com Row Level Security | 1 |
| Arquivos | Supabase Storage, um bucket privado por tipo (PDFs, áudios, pacotes) | 1 |
| Tarefas agendadas | `pg_cron` no Supabase: esvaziar a Lixeira após 30 dias | 1 |
| Detecção de pitch | Web Audio API + Pitchy (MIT) em AudioWorklet | 2 |
| Desenho do treino | Canvas 2D a 60 fps | 2 |
| App montador | Avalonia UI + SkiaSharp, falando com o Supabase pelo cliente C#; leitura de MusicXML/MIDI; extração de melodia por script Python (Basic Pitch) como plano B | 2 |
| Login do coralista | Supabase Auth com Google; a sessão anônima é ligada à conta Google no primeiro login | 3 |

**Next.js ou Analog.** Os dois geram um PWA. Next.js tem mais material, exemplos oficiais de Supabase com login e uma comunidade maior. Analog aproveita Angular, mas é mais novo e tem menos exemplos. A proposta é Next.js, usado como app de página única, sem depender de renderização no servidor.

**Plano gratuito do Supabase.** Ele inclui 1 GB de arquivos e 5 GB de tráfego por mês, e um projeto sem uso por uma semana é pausado ([preços do Supabase](https://supabase.com/docs/pricing)). Isso comporta cerca de três corais de 300 MB, mas a pausa por inatividade é um risco (ver Riscos).

### Modelo de dados

O coral é o centro: membros, pastas e músicas pertencem a um coral, e toda regra de acesso parte de "esta pessoa é membro deste coral?".

| Tabela | Campos principais | Etapa | Observação |
| --- | --- | --- | --- |
| `corais` | id, nome, igreja, codigo_acesso_hash, limite_mb, usado_mb | 1 | Um registro por coral; o código fica só como hash |
| `membros` | coral_id, email, usuario_id, papel (regente ou coralista), naipe, convidado_em, ativo | 1 | Na etapa 1, só regentes; coralistas entram na etapa 3. Convite = linha com e-mail e `usuario_id` vazio |
| `acessos` | usuario_id (anônimo), coral_id, criado_em | 1 | Sessão aberta por código; apagada quando o regente troca o código |
| `pastas` | id, coral_id, nome, ordem, arquivada | 1 | — |
| `musicas` | id, coral_id, pasta_id, titulo, observacao, atualizada_em, removida_em | 1 | `removida_em` preenchido = na Lixeira |
| `arquivos` | id, musica_id, tipo (pdf, áudio, pacote), rotulo (naipe), caminho, tamanho_bytes, enviado_em | 1 | Substituir = novo arquivo, mesma música |
| `progresso` | usuario_id, coral_id, xp, ofensiva_dias, ultimo_dia_ativo, desafio_ativo | 4 | Uma linha por pessoa e coral |
| `conquistas` | usuario_id, codigo, obtida_em | 4 | Catálogo de conquistas fica no código do app |

O e-mail do regente fica em `membros` com papel regente desde a etapa 1. Os marcadores Novo e Atualizado comparam `atualizada_em` com a última visita, guardada no aparelho nas etapas 1 e 2.

## Formato do pacote de treino

O pacote de treino é o único contrato entre o app montador e a tela Treinar: um JSON por música, versionado. Com ele definido, os dois apps podem ser feitos separadamente.

```json
{
  "versao": 1,
  "musicaId": "castelo-forte",
  "revisao": 3,
  "offsetMs": 0,
  "naipes": {
    "Soprano": {
      "audio": "soprano.mp3",
      "notas": [
        { "inicioMs": 1200, "duracaoMs": 450, "midi": 67, "silaba": "Cas-" },
        { "inicioMs": 1650, "duracaoMs": 600, "midi": 69, "silaba": "te-" }
      ]
    },
    "Tenor": { "audio": "tenor.mp3", "notas": [] }
  }
}
```

| Campo | Significado |
| --- | --- |
| `versao` | Versão do formato; a tela Treinar recusa versões que não conhece |
| `revisao` | Número da publicação do pacote; sobe a cada nova versão |
| `offsetMs` | Deslocamento do áudio, para corrigir silêncio no início |
| `audio` | Arquivo de referência do naipe, já cadastrado na música |
| `inicioMs`, `duracaoMs` | Posição e duração da nota, em milissegundos |
| `midi` | Altura da nota em número MIDI (69 = Lá 440 Hz) |
| `silaba` | Sílaba cantada na nota; hífen final indica que a palavra continua |

## Métricas, riscos e questões em aberto

### Métricas de sucesso

- Etapa 1: o regente para de enviar áudios e PDFs pelo WhatsApp e passa a mandar só links do app.
- Etapa 1: a maioria dos coralistas abre ao menos uma música por semana de ensaio.
- Etapa 2: coralistas que treinam mostram aumento da porcentagem dentro da tolerância entre a primeira e a terceira sessão da mesma música.

### Riscos

| Risco | Impacto | Mitigação |
| --- | --- | --- |
| Código do coral vaza (etapas 1 e 2) | Pessoas de fora acessam o repertório | Regente troca o código (RF04); limite de tentativas; etapa 3 substitui o código por convite |
| Coralista sem conta Google (etapa 3) | Não consegue entrar | Criar conta Google com o e-mail que já usa; manter o código ligado durante a migração |
| Projeto gratuito do Supabase pausado após 1 semana sem uso | App fora do ar nas férias do coral | Tarefa agendada externa que acessa o projeto toda semana, ou plano Pro (US$ 25/mês) |
| Cota de 1 GB e 5 GB de tráfego do plano gratuito | Envios recusados ou serviço limitado | Áudio em AAC mono 64 kbps, cache no aparelho, limite por coral (RNF13) |
| Gamificação vira competição ou cobrança (etapa 4) | Coralistas desconfortáveis | Modo desafio opcional, sem ranking e sem dados visíveis ao regente |
| iOS baixa o volume ou troca a saída de som quando o microfone liga | Treino ruim em iPhone | Testar no teste de latência; orientar uso de fone |
| Jitter alto em Androids simples | Linha da voz desalinhada | Portão de latência; plano B nativo (Kotlin + Oboe) |
| Fone Bluetooth com 150–300 ms de atraso | Desalinhamento | Calibração por aparelho; recomendar fone com fio |
| Regente sem partitura em MusicXML | Pacote de treino lento de montar | Extração do áudio isolado como plano B, com revisão manual |

### Questões em aberto

- [ ] Quem cria um coral novo: qualquer pessoa, ou só o administrador do sistema?
- [ ] Limite de 300 MB por coral serve, ou o limite deve contar músicas em vez de MB?
- [ ] Plano gratuito do Supabase ou Pro (US$ 25/mês)? Quem paga?
- [ ] O regente consegue exportar MusicXML das partituras atuais?
- [ ] Quais naipes o coral usa de fato (ex.: Soprano 1 e 2)? Os rótulos devem ser livres?
- [ ] A pontuação do treino deve ser vista pelo regente no futuro?

## Fora de escopo

- Retorno da voz do coralista no fone (monitoramento): exigiria latência abaixo de 20–30 ms, só viável em app nativo.
- Avaliação de várias vozes ao mesmo tempo ou do coral inteiro.
- Gravação e envio da voz do coralista ao regente.
- Separar naipes a partir de uma gravação do coral inteiro.
- Editor de partitura dentro do app.
- Agenda de ensaios, chamada e mensagens.
- Ranking entre coralistas no Modo desafio.
