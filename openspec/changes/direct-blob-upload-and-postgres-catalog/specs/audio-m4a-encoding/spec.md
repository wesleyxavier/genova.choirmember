## ADDED Requirements

### Requirement: Conversão para AAC em .m4a no navegador
O app SHALL converter todo áudio enviado pelo regente para AAC (LC) em contêiner `.m4a` (`audio/mp4`), estéreo, no navegador. O áudio MUST NOT ser mono. O app SHALL tocar nos iPhones antigos sem depender de Opus.

#### Scenario: Conversão de MP3 estéreo
- **WHEN** o regente escolhe um MP3 estéreo de 128 kbps e 3 minutos
- **THEN** o app gera um `.m4a` estéreo de até 96 kbps e o envia

#### Scenario: Áudio já abaixo de 96 kbps
- **WHEN** o áudio original tem 64 kbps
- **THEN** o app mantém 64 kbps e não aumenta o bitrate

### Requirement: Redução de bitrate para caber em 4,5 MB
Se o arquivo convertido a 96 kbps passar de 4,5 MB, o app SHALL reduzir o bitrate-alvo para `min(96 kbps, 4,5 MB × 8 ÷ duração)` com margem para o contêiner, sem passar para mono. O piso mínimo de bitrate é **32 kbps** (estéreo). Se mesmo 32 kbps não couber em 4,5 MB, o app SHALL recusar o arquivo com mensagem clara.

#### Scenario: Música longa
- **WHEN** a música tem 8 minutos e a 96 kbps passaria de 4,5 MB
- **THEN** o app reduz o bitrate até o arquivo ficar com no máximo 4,5 MB

#### Scenario: Nem o piso cabe
- **WHEN** a duração é tal que o piso de bitrate ainda passa de 4,5 MB
- **THEN** o app recusa o arquivo e informa o tempo máximo suportado

### Requirement: Tipo MIME do áudio
O servidor SHALL aceitar `audio/mp4` (extensão `.m4a`) como único tipo de áudio gravado e SHALL tratar Opus como tipo não suportado para novos envios.

#### Scenario: Envio com MIME Opus
- **WHEN** a autorização declara `type=audio` com `audio/ogg`
- **THEN** a API responde 415
