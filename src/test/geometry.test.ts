import { describe, expect, it } from "vitest";
import { cruzamento, dentroDoPoligono } from "@/lib/geometry";

describe("linha virtual", () => {
  const a = { x: 0.1, y: 0.5 };
  const b = { x: 0.9, y: 0.5 };
  it("conta o cruzamento e distingue o sentido", () => {
    expect(cruzamento(a, b, { x: 0.5, y: 0.6 }, { x: 0.5, y: 0.4 })).toBe("entrada");
    expect(cruzamento(a, b, { x: 0.5, y: 0.4 }, { x: 0.5, y: 0.6 })).toBe("saida");
  });
  it("não conta movimento que não atravessa a linha", () => {
    expect(cruzamento(a, b, { x: 0.5, y: 0.6 }, { x: 0.6, y: 0.7 })).toBeNull();
    expect(cruzamento(a, b, { x: 0.95, y: 0.6 }, { x: 0.95, y: 0.4 })).toBeNull();
  });
});

describe("zona", () => {
  it("detecta ponto dentro e fora do polígono", () => {
    const zona = [{ x: 0.2, y: 0.2 }, { x: 0.8, y: 0.2 }, { x: 0.8, y: 0.8 }, { x: 0.2, y: 0.8 }];
    expect(dentroDoPoligono({ x: 0.5, y: 0.5 }, zona)).toBe(true);
    expect(dentroDoPoligono({ x: 0.9, y: 0.5 }, zona)).toBe(false);
  });
});
