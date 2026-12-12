import type { Apresentacao, Coral, Musica } from "@/domain/entities/coral";
import type { MembroCoral } from "@/domain/entities/membro";
import { idbGet, idbGetAll, idbPut, STORES } from "./indexeddb-client";

const CORAL_PADRAO_ID = "coral-ipb-jardim-alvorada";

let seeded = false;

async function ensureMembrosSeeded(): Promise<void> {
  const existentes = await idbGetAll<MembroCoral>(STORES.MEMBROS);
  if (existentes.length > 0) return;

  const agora = new Date().toISOString();
  const membrosIniciais: MembroCoral[] = [
    {
      id: "mem-regente-1",
      coralId: CORAL_PADRAO_ID,
      nome: "Maestro",
      email: "regente@ipbalvorada.org",
      papel: "regente",
      naipe: null,
      status: "ativo",
      convidadoEm: agora,
    },
    {
      id: "mem-coralista-1",
      coralId: CORAL_PADRAO_ID,
      nome: "Ana Clara",
      email: "ana.soprano@ipbalvorada.org",
      papel: "coralista",
      naipe: "Soprano",
      status: "ativo",
      convidadoEm: agora,
    },
    {
      id: "mem-coralista-2",
      coralId: CORAL_PADRAO_ID,
      nome: "João Pedro",
      email: "joao.tenor@ipbalvorada.org",
      papel: "coralista",
      naipe: "Tenor",
      status: "convidado",
      convidadoEm: agora,
    },
  ];

  await Promise.all(membrosIniciais.map((m) => idbPut(STORES.MEMBROS, m)));
}

export async function ensureIndexedDbSeeded(): Promise<void> {
  if (seeded || typeof window === "undefined") return;
  const corais = await idbGetAll<Coral>(STORES.CORAIS);
  if (corais.length > 0) {
    await ensureMembrosSeeded();
    const aleluia = await idbGet<Musica>(STORES.MUSICAS, "mus-aleluia");
    if (aleluia && aleluia.possuiTreino === undefined) {
      await idbPut(STORES.MUSICAS, { ...aleluia, possuiTreino: true });
    }
    seeded = true;
    return;
  }

  const coralId = CORAL_PADRAO_ID;
  const coral: Coral = {
    id: coralId,
    slug: "ipb-jardim-alvorada",
    nome: "Coral Jardim Alvorada",
    igreja: "IPB do Jardim Alvorada",
    recadoRegente: 'Domingo vamos cantar "Aleluia" e "Firme nas Promessas". Atenção na virada do 2º refrão!',
    codigoAcesso: "ALVORADA",
  };

  const apresentacoes: Apresentacao[] = [
    {
      id: "apres-ensaio-atual",
      coralId,
      nome: "Ensaio Atual",
      status: "atual",
      ordem: 1,
      driveUrl: null,
    },
    {
      id: "apres-natal",
      coralId,
      nome: "Natal",
      status: "passado",
      ordem: 2,
      driveUrl: "https://drive.google.com/drive/folders/natal-exemplo",
    },
  ];

  const agora = new Date().toISOString();
  const musicas: Musica[] = [
    {
      id: "mus-aleluia",
      coralId,
      apresentacaoId: "apres-ensaio-atual",
      titulo: "Aleluia, Louvemos ao Senhor",
      observacao: "Com alegria e leveza.",
      publicada: true,
      possuiTreino: true,
      atualizadaEm: agora,
      criadoEm: agora,
      arquivos: [
        {
          id: "arq-aleluia-pdf",
          musicaId: "mus-aleluia",
          tipo: "pdf",
          rotulo: "PDF",
          nomeArquivo: "aleluia-partitura.pdf",
          storageKey: "seed/aleluia-partitura.pdf",
          mimeType: "application/pdf",
          tamanhoBytes: 1_800_000,
          ativo: true,
          enviadoEm: agora,
        },
        {
          id: "arq-aleluia-completa",
          musicaId: "mus-aleluia",
          tipo: "audio",
          rotulo: "Completa",
          nomeArquivo: "completa.mp3",
          storageKey: "seed/aleluia-completa.mp3",
          mimeType: "audio/mpeg",
          tamanhoBytes: 3_200_000,
          ativo: true,
          enviadoEm: agora,
        },
        {
          id: "arq-aleluia-sem-vocais",
          musicaId: "mus-aleluia",
          tipo: "audio",
          rotulo: "Sem vocais",
          nomeArquivo: "sem-vocais.mp3",
          storageKey: "seed/aleluia-sem-vocais.mp3",
          mimeType: "audio/mpeg",
          tamanhoBytes: 2_900_000,
          ativo: true,
          enviadoEm: agora,
        },
        {
          id: "arq-aleluia-soprano",
          musicaId: "mus-aleluia",
          tipo: "audio",
          rotulo: "Soprano",
          nomeArquivo: "soprano.mp3",
          storageKey: "seed/aleluia-soprano.mp3",
          mimeType: "audio/mpeg",
          tamanhoBytes: 2_300_000,
          ativo: true,
          enviadoEm: agora,
        },
      ],
    },
    {
      id: "mus-firme-promessas",
      coralId,
      apresentacaoId: "apres-ensaio-atual",
      titulo: "Firme nas Promessas",
      observacao: null,
      publicada: true,
      atualizadaEm: agora,
      criadoEm: agora,
      arquivos: [
        {
          id: "arq-firme-pdf",
          musicaId: "mus-firme-promessas",
          tipo: "pdf",
          rotulo: "PDF",
          nomeArquivo: "firme-promessas.pdf",
          storageKey: "seed/firme-promessas.pdf",
          mimeType: "application/pdf",
          tamanhoBytes: 1_200_000,
          ativo: true,
          enviadoEm: agora,
        },
        {
          id: "arq-firme-completa",
          musicaId: "mus-firme-promessas",
          tipo: "audio",
          rotulo: "Completa",
          nomeArquivo: "completa.mp3",
          storageKey: "seed/firme-completa.mp3",
          mimeType: "audio/mpeg",
          tamanhoBytes: 2_700_000,
          ativo: true,
          enviadoEm: agora,
        },
      ],
    },
    {
      id: "mus-castelo-forte",
      coralId,
      apresentacaoId: "apres-ensaio-atual",
      titulo: "Castelo Forte",
      observacao: "Atenção na respiração conjunta.",
      publicada: true,
      atualizadaEm: agora,
      criadoEm: agora,
      arquivos: [
        {
          id: "arq-castelo-pdf",
          musicaId: "mus-castelo-forte",
          tipo: "pdf",
          rotulo: "PDF",
          nomeArquivo: "castelo-forte.pdf",
          storageKey: "seed/castelo-forte.pdf",
          mimeType: "application/pdf",
          tamanhoBytes: 980_000,
          ativo: true,
          enviadoEm: agora,
        },
      ],
    },
    {
      id: "mus-cancao-alvorada",
      coralId,
      apresentacaoId: "apres-natal",
      titulo: "Canção da Alvorada",
      observacao: null,
      publicada: true,
      atualizadaEm: agora,
      criadoEm: agora,
      arquivos: [
        {
          id: "arq-cancao-completa",
          musicaId: "mus-cancao-alvorada",
          tipo: "audio",
          rotulo: "Completa",
          nomeArquivo: "cancao-completa.mp3",
          storageKey: "seed/cancao-completa.mp3",
          mimeType: "audio/mpeg",
          tamanhoBytes: 2_100_000,
          ativo: true,
          enviadoEm: agora,
        },
      ],
    },
  ];

  await idbPut(STORES.CORAIS, coral);
  await Promise.all(apresentacoes.map((a) => idbPut(STORES.APRESENTACOES, a)));
  await Promise.all(musicas.map((m) => idbPut(STORES.MUSICAS, m)));
  await ensureMembrosSeeded();
  seeded = true;
}
