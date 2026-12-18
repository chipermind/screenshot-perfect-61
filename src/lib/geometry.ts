export type Pt = { x: number; y: number };

/** Lado do ponto em relação à linha a→b (produto vetorial). */
export function lado(a: Pt, b: Pt, p: Pt): number {
  return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
}

function intersecta(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const d1 = lado(a, b, c);
  const d2 = lado(a, b, d);
  const d3 = lado(c, d, a);
  const d4 = lado(c, d, b);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Cruzamento da linha virtual a→b por um objeto que foi de `antes` para `depois`. */
export function cruzamento(a: Pt, b: Pt, antes: Pt, depois: Pt): "entrada" | "saida" | null {
  if (!intersecta(a, b, antes, depois)) return null;
  return lado(a, b, antes) > 0 ? "entrada" : "saida";
}

export function dentroDoPoligono(p: Pt, poly: Pt[]): boolean {
  let dentro = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const a = poly[i];
    const b = poly[j];
    if (!a || !b) continue;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}
