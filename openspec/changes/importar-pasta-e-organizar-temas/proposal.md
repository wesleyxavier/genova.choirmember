# Proposal — Importação de Pasta com Modal de Hierarquia Padrão (Drag & Drop Interno)

## Padrões Suportados
1. **Pasta de Tema/Apresentação:**
```text
/nome da pasta/
├── Letras/ (obrigatório se não houver Partituras)
├── Partituras/ (obrigatório se não houver Letras)
└── Nome da Musica/
     ├── tenor_nome_musica
     ├── contralto_nome_musica
     └── ...
```
2. **Música em Avulso (sem pasta de Tema):**
```text
Nome da Musica/
├── tenor_nome_musica
├── contralto_nome_musica
├── pdf partitura (opcional)
└── pdf letra (opcional)
```
Caso uma música em avulso não possua letra nem partitura em PDF, a tela de visualização/ensaio da música exibe um alerta visível informando a falta.
