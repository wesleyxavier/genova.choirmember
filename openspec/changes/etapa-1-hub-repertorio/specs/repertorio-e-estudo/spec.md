# Spec — Repertório e Estudo da Música (Etapa 1)

## ADDED Requirements

### Requirement: Organização e Busca do Repertório (RF05, RF06, RF07, RF38)
O Repertório SHALL listar músicas agrupadas por pastas na ordem definida pelo regente, com abas de pasta (e aba `Arquivo` no fim para pastas arquivadas), busca instantânea por título em todas as pastas ignorando acentos e maiúsculas, seletor de `Meu naipe` e marcadores `Novo` ou `Atualizado`.

#### Scenario: Busca sem acento entre pastas
- **WHEN** o coralista digita `cancao` na busca
- **THEN** músicas com título `Canção da Alvorada` de qualquer pasta não arquivada aparecem filtradas; se não houver resultado, exibe `Nenhuma música encontrada` e botão para limpar busca.

#### Scenario: Marcador Novo ou Atualizado
- **WHEN** uma música tem `atualizada_em` posterior à última visita do coralista salva no aparelho
- **THEN** o cartão exibe o selo `Novo` ou `Atualizado`, que desaparece após o coralista abrir a música.

### Requirement: Estudo Integrado com PDF e Áudio Fixo (RF08, RF09, RF10, RF11, RF12, RF13, RF14, RF15)
A tela de Estudo SHALL exibir o PDF em PDF.js com rolagem vertical e zoom (+/− e pinça) acima de um rodapé fixo com player de áudio contínuo, troca rápida de naipe (`Todos`, `Soprano`, `Contralto`, `Tenor`, `Baixo`, `Playback`), controles (`-10s`, `Tocar/Pausar`, `+10s`, barra de posição, velocidade `0,75x / 1x / 1,25x` com `preservesPitch`, loop `A-B`), observação expansível do regente, compartilhamento de link permanente e download offline.

#### Scenario: Troca de naipe mantendo posição e reprodução
- **WHEN** o áudio de `Todos` está tocando em `01:15` com velocidade `0,75x` e o coralista toca em `Soprano`
- **THEN** o áudio de `Soprano` carrega e continua tocando a partir de `01:15` mantendo velocidade `0,75x` e trecho A-B.

#### Scenario: Loop A-B em três toques
- **WHEN** o coralista toca em `A-B` no ponto A, depois no ponto B, e por fim toca uma terceira vez
- **THEN** o 1º toque marca A, o 2º marca B e ativa o loop contínuo entre A e B (destacado na barra), e o 3º desliga o loop.

#### Scenario: Fallback de naipe ausente e música sem PDF
- **WHEN** a música não possui áudio para o naipe salvo (`Tenor`) ou não possui PDF publicado
- **THEN** o player abre em `Todos` com aviso `Ainda não há áudio de Tenor` e a área central exibe `Partitura ainda não publicada` sem impedir o áudio.

### Requirement: Cache Offline e PWA (RNF02, RNF04)
O app SHALL ser instalável como PWA via Serwist e manter em cache as músicas já abertas (PDF e áudios) para reprodução sem internet, indicando no Repertório quando estiver offline.

#### Scenario: Abertura sem internet de música já baixada/aberta
- **WHEN** o aparelho perde conexão e o coralista abre o Repertório
- **THEN** o app exibe aviso discreto de modo offline e permite abrir músicas já em cache normalmente.
