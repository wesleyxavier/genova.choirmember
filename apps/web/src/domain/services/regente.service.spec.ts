import { describe, expect, it } from "vitest";
import type { Musica } from "@/domain/entities/coral";
import type { MembroCoral } from "@/domain/entities/membro";
import {
  LIMITE_ESPACO_CORAL_BYTES,
  calcularDiasRestantesLixeira,
  calcularUsoEspacoBytes,
  gerarMensagemConviteWhatsapp,
  parsearEmailsConvite,
  podeAlterarOuRemoverMembro,
  verificarCotaDisponivel,
} from "./regente.service";

function criarMusicaComArquivos(tamanhos: Array<{ bytes: number; ativo?: boolean }>): Musica {
  return {
    id: "m-1",
    coralId: "c-1",
    apresentacaoId: "ap-1",
    titulo: "Hino",
    observacao: null,
    publicada: true,
    atualizadaEm: "2026-12-10T00:00:00.000Z",
    criadoEm: "2026-12-10T00:00:00.000Z",
    arquivos: tamanhos.map((t, idx) => ({
      id: `arq-${idx}`,
      musicaId: "m-1",
      tipo: idx === 0 ? "pdf" : "audio",
      rotulo: idx === 0 ? "PDF" : "Completa",
      nomeArquivo: `arq-${idx}`,
      storageKey: `key-${idx}`,
      mimeType: "application/octet-stream",
      tamanhoBytes: t.bytes,
      ativo: t.ativo ?? true,
      enviadoEm: "2026-12-10T00:00:00.000Z",
    })),
  };
}

describe("regente.service", () => {
  describe("cota de espaço (300 MB)", () => {
    it("define limite padrão de 300 MB em bytes", () => {
      expect(LIMITE_ESPACO_CORAL_BYTES).toBe(300 * 1024 * 1024);
    });

    it("soma corretamente os bytes dos arquivos ativos das músicas", () => {
      const musicas = [
        criarMusicaComArquivos([
          { bytes: 1_000_000, ativo: true },
          { bytes: 500_000, ativo: false },
        ]),
        criarMusicaComArquivos([{ bytes: 2_500_000, ativo: true }]),
      ];

      expect(calcularUsoEspacoBytes(musicas)).toBe(3_500_000);
    });

    it("verifica se novo arquivo cabe dentro do limite do coral", () => {
      expect(verificarCotaDisponivel(100 * 1024 * 1024, 5 * 1024 * 1024)).toBe(true);
      expect(verificarCotaDisponivel(LIMITE_ESPACO_CORAL_BYTES, 1)).toBe(false);
      expect(verificarCotaDisponivel(295 * 1024 * 1024, 5 * 1024 * 1024)).toBe(true);
      expect(verificarCotaDisponivel(295 * 1024 * 1024, 5 * 1024 * 1024 + 1)).toBe(false);
      expect(verificarCotaDisponivel(800, 300, 1000)).toBe(false);
    });
  });

  describe("lixeira (retenção de 30 dias)", () => {
    it("calcula dias restantes até completar 30 dias após exclusão", () => {
      const excluidaEm = "2026-12-01T12:00:00.000Z";
      const baseMs = new Date(excluidaEm).getTime();
      const umDiaMs = 24 * 60 * 60 * 1000;

      expect(calcularDiasRestantesLixeira(excluidaEm, baseMs)).toBe(30);
      expect(calcularDiasRestantesLixeira(excluidaEm, baseMs + 5 * umDiaMs)).toBe(25);
      expect(calcularDiasRestantesLixeira(excluidaEm, baseMs + 29.5 * umDiaMs)).toBe(1);
      expect(calcularDiasRestantesLixeira(excluidaEm, baseMs + 30 * umDiaMs)).toBe(0);
      expect(calcularDiasRestantesLixeira(excluidaEm, baseMs + 35 * umDiaMs)).toBe(0);
    });
  });

  describe("parsearEmailsConvite", () => {
    it("separa por vírgula ou quebra de linha, normaliza, valida e remove duplicados", () => {
      const entrada = `
        Maria@Gmail.com, joao@ipb.org
        maria@gmail.com
        invalido-sem-arroba, @semusuario.com, teste@dominio
        ANA@outlook.com;
      `;

      expect(parsearEmailsConvite(entrada)).toEqual({
        validos: ["maria@gmail.com", "joao@ipb.org", "ana@outlook.com"],
        invalidos: ["invalido-sem-arroba", "@semusuario.com", "teste@dominio"],
      });
    });

    it("remove duplicados também nos e-mails inválidos", () => {
      expect(parsearEmailsConvite("errado, errado\nerrado")).toEqual({
        validos: [],
        invalidos: ["errado"],
      });
    });
  });

  describe("podeAlterarOuRemoverMembro", () => {
    const regente1: MembroCoral = {
      id: "m1",
      coralId: "c1",
      nome: "Maestro",
      email: "regente@ipbalvorada.org",
      papel: "regente",
      naipe: null,
      status: "ativo",
      convidadoEm: "2026-12-01T00:00:00.000Z",
    };
    const regente2: MembroCoral = {
      id: "m2",
      coralId: "c1",
      nome: "Vice",
      email: "vice@ipbalvorada.org",
      papel: "regente",
      naipe: null,
      status: "convidado",
      convidadoEm: "2026-12-02T00:00:00.000Z",
    };
    const coralista: MembroCoral = {
      id: "m3",
      coralId: "c1",
      nome: "Ana",
      email: "ana@ipbalvorada.org",
      papel: "coralista",
      naipe: "Soprano",
      status: "ativo",
      convidadoEm: "2026-12-03T00:00:00.000Z",
    };

    it("bloqueia alteração ou remoção quando o alvo é o único regente", () => {
      expect(podeAlterarOuRemoverMembro([regente1, coralista], "m1")).toBe(false);
    });

    it("permite alterar ou remover um regente quando existe outro regente ativo ou convidado", () => {
      expect(podeAlterarOuRemoverMembro([regente1, regente2, coralista], "m1")).toBe(true);
      expect(podeAlterarOuRemoverMembro([regente1, regente2, coralista], "m2")).toBe(true);
    });

    it("permite alterar ou remover qualquer coralista", () => {
      expect(podeAlterarOuRemoverMembro([regente1, coralista], "m3")).toBe(true);
    });
  });

  describe("gerarMensagemConviteWhatsapp", () => {
    it("gera mensagem amigável com nome do coral e link do app", () => {
      const msg = gerarMensagemConviteWhatsapp("Coral Jardim Alvorada", "https://coral.app");
      expect(msg).toContain("Coral Jardim Alvorada");
      expect(msg).toContain("https://coral.app");
    });
  });
});
