# storage-google-drive Specification

## Purpose

TBD - created by archiving change integrar-google-drive. Update Purpose after archive.

## Requirements

### Requirement: Provedor Google Drive via Service Account
O backend BFF SHALL implementar `GoogleDriveApiGateway` (`IStorageGateway`) usando `GOOGLE_DRIVE_CLIENT_EMAIL`, `GOOGLE_DRIVE_PRIVATE_KEY` e `GOOGLE_DRIVE_FOLDER_ID`, suportando `isConfigured()`, `upload()`, `list()` e `download()`.

#### Scenario: Dropbox e Google Drive ativos simultaneamente
- **WHEN** `DropboxApiGateway.isConfigured()` e `GoogleDriveApiGateway.isConfigured()` retornam `true`
- **THEN** `GET /api/storage/providers` retorna ambos com `configured: true` e `StorageProviderSelector` permite ao regente escolher entre Dropbox e Google Drive.

### Requirement: Pastas Humanas por Música (Padrão) ou Apresentação (Opcional)
Ambos os provedores (**Dropbox** e **Google Drive**) SHALL organizar e ler pastas com nomes humanos reais (sem UUID e sem kebab-case):
- **Pasta da Música direta (padrão):** `<Raiz>/<Título da Música>/` (pasta opcional no cadastro; se omitida, usa `<Título da Música>` ou pasta vinculada).
- **Pasta de Apresentação específica (opcional):** `<Raiz>/<Nome da Apresentação>/<Título da Música>/` ou pasta compartilhada da apresentação contendo subpastas por naipe.
O regente SHALL poder vincular uma pasta já existente no Dropbox/Google Drive ou deixar o app criá-la automaticamente.

#### Scenario: Música cadastrada diretamente sem pasta de apresentação
- **WHEN** o regente cadastra a música `"Aquarela do Brasil"` sem vincular pasta de apresentação
- **THEN** o sistema aponta para `<Raiz>/Aquarela do Brasil` (reutilizando se existir ou criando no upload).

#### Scenario: Apresentação especial com pasta própria
- **WHEN** o regente vincula a pasta `"KIT UM NATAL PARA RECORDAR"` à apresentação
- **THEN** o sistema lista e lê arquivos diretamente dessa pasta (incluindo subpastas por música ou por naipe).

### Requirement: Reconhecimento Automático de Naipe e Tipo pelo Nome
Ao listar ou importar arquivos de uma pasta no Dropbox ou Google Drive, o sistema SHALL inferir automaticamente o tipo (`pdf` | `audio`) e o naipe (`Soprano`, `Contralto`, `Tenor`, `Baixo`/Barítono, `Completa`/Tutti, `Instrumental`/Playback) a partir do nome do arquivo ou da subpasta pai.

#### Scenario: Detecção automática pelo nome do arquivo/pasta
- **WHEN** a pasta contém `Medley Latino-americano - TUTTI.m4a`, `Tenor - Um Natal Pra Recordar/...` ou `partitura-um-natal-pra-recordar.pdf`
- **THEN** o sistema classifica respectivamente como `Completa` (`Full`), `Tenor` (`Tenor`) e `PDF` (`pdf`).
