// No máximo 9 <video> tocando ao mesmo tempo (regra de performance da demo).
const MAX_ACTIVE = 9;
const active = new Set<string>();

export function acquireSlot(id: string, priority = false): boolean {
  if (active.has(id)) return true;
  if (active.size >= MAX_ACTIVE && !priority) return false;
  active.add(id);
  return true;
}

export function releaseSlot(id: string): void {
  active.delete(id);
}
