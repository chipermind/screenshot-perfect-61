import { describe, expect, it } from "vitest";
import { getConfig, turnoEm } from "@/config/formaggio";

describe("turno vigente", () => {
  const turnos = getConfig().turnos;
  it("08:20 cai no 1º turno", () => {
    expect(turnoEm(turnos, 8 * 60 + 20)?.id).toBe("T1");
  });
  it("21:47 cai no 2º turno e 03:24 no 3º (cruza a meia-noite)", () => {
    expect(turnoEm(turnos, 21 * 60 + 47)?.id).toBe("T2");
    expect(turnoEm(turnos, 3 * 60 + 24)?.id).toBe("T3");
  });
});
