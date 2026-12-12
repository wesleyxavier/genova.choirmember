import { describe, expect, it } from "vitest";
import {
  BLOQUEIO_CODIGO_MS,
  calcularProximoEstadoAB,
  formatarTempoMMSS,
  normalizarCodigoCoral,
  obterSegundosRestantesBloqueio,
  registrarTentativaCodigo,
  validarCodigoCoral,
} from "./acesso.service";

describe("acesso.service", () => {
  it("normaliza código do coral removendo espaços e convertendo para maiúsculas", () => {
    expect(normalizarCodigoCoral("  alvorada  ")).toBe("ALVORADA");
    expect(normalizarCodigoCoral("al vo ra da")).toBe("ALVORADA");
    expect(normalizarCodigoCoral("   ")).toBe("");
  });

  it("valida código do coral ignorando caixa e espaços", () => {
    expect(validarCodigoCoral(" alvorada ", "ALVORADA")).toBe(true);
    expect(validarCodigoCoral("AlVo RaDa", "alvorada")).toBe(true);
    expect(validarCodigoCoral("ERRADO", "ALVORADA")).toBe(false);
    expect(validarCodigoCoral("", "")).toBe(false);
  });

  it("formata segundos no padrão MM:SS", () => {
    expect(formatarTempoMMSS(0)).toBe("00:00");
    expect(formatarTempoMMSS(7)).toBe("00:07");
    expect(formatarTempoMMSS(65)).toBe("01:05");
    expect(formatarTempoMMSS(125.9)).toBe("02:05");
    expect(formatarTempoMMSS(-10)).toBe("00:00");
    expect(formatarTempoMMSS(Number.NaN)).toBe("00:00");
  });

  it("calcula ciclo de repetição A-B (marca A, marca B, desliga)", () => {
    const passo1 = calcularProximoEstadoAB({ a: null, b: null }, 15);
    expect(passo1).toEqual({ a: 15, b: null });

    const passo2 = calcularProximoEstadoAB(passo1, 42);
    expect(passo2).toEqual({ a: 15, b: 42 });

    const passo3 = calcularProximoEstadoAB(passo2, 20);
    expect(passo3).toEqual({ a: null, b: null });

    expect(calcularProximoEstadoAB({ a: 40, b: null }, 10)).toEqual({ a: 10, b: 40 });
  });

  it("bloqueia por 60 segundos após 5 tentativas consecutivas inválidas", () => {
    let estado = { falhasConsecutivas: 0, bloqueadoAteMs: null as number | null };
    const agora = 1_000_000;

    for (let i = 0; i < 4; i++) {
      estado = registrarTentativaCodigo(estado, false, agora + i * 1000);
      expect(estado.bloqueadoAteMs).toBeNull();
    }

    estado = registrarTentativaCodigo(estado, false, agora + 4000);
    expect(estado.bloqueadoAteMs).toBe(agora + 4000 + BLOQUEIO_CODIGO_MS);
    expect(obterSegundosRestantesBloqueio(estado.bloqueadoAteMs, agora + 4000)).toBe(60);
    expect(obterSegundosRestantesBloqueio(estado.bloqueadoAteMs, agora + 64_000)).toBe(0);

    const aposAcerto = registrarTentativaCodigo(
      { falhasConsecutivas: 3, bloqueadoAteMs: null },
      true,
      agora
    );
    expect(aposAcerto).toEqual({ falhasConsecutivas: 0, bloqueadoAteMs: null });
  });
});
