# Spec — Ações e Sincronização na Tela `/repertorio`

## ADDED Requirements

### Requirement: Botão `+ Mais músicas` Fiel ao Design Alvorada Arcade
A tela `/repertorio` SHALL exibir o botão `+ Mais músicas` (`bg-[#F6E0BF] text-[#2B2118] rounded-full`) abaixo da grade de músicas e no estado vazio, conforme `docs/design/coralista-repertorio-desktop.png` e `coralista-repertorio-mobile.png`.

#### Scenario: Repertório vazio em modo regente
- **WHEN** `/repertorio` não possui músicas e o usuário está em modo `conductor`
- **THEN** exibe o estado vazio com o botão `+ Mais músicas` direcionando para `/gerenciar` para cadastrar novas músicas.

### Requirement: Sincronização com Provedores de Storage no `/repertorio`
Quando houver provedor de storage configurado (`Dropbox` ou `Google Drive`), `/repertorio` SHALL permitir sincronizar as pastas da nuvem (`GET /api/storage/list`) classificando PDFs e naipes via `detectVoiceLabelFromPath`.

#### Scenario: Sincronizar músicas da nuvem
- **WHEN** usuário aciona sincronização no `/repertorio` com provedor ativo
- **THEN** o app lista as pastas/arquivos, cria/atualiza músicas no `IndexedDB` e exibe os cards na grade.
