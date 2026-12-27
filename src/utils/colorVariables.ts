import type { ColorLinks, ColorVariable } from '@/types/editor';

/**
 * Colour variables. Each coloured place keeps its real colour, so drawing and
 * exporting need to know nothing about variables; `colorLinks` only records
 * which variable a place follows. A place follows its variable for as long as
 * it still holds the variable's colour.
 */

const PLAIN_KEYS = ['color', 'fill', 'stroke', 'backgroundColor', 'textColor', 'shadowColor'];

// Layers, looks and backgrounds are walked by field name.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Obj = Record<string, any>;

/** "#7c3aed" and "#7C3AED80" are the same colour; the second is see-through. */
const base = (color: string) => color.slice(0, 7).toUpperCase();
const isHex = (value: unknown): value is string =>
  typeof value === 'string' && /^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(value);

/** Every coloured place in a layer, a version's look or a background. */
export function colorSlots(target: object): Array<{ path: string; color: string }> {
  const t = target as Obj;
  const slots: Array<{ path: string; color: unknown }> = PLAIN_KEYS.map((k) => ({ path: k, color: t[k] }));
  for (const key of ['fillGradient', 'gradient']) {
    t[key]?.stops?.forEach((s: Obj, i: number) => slots.push({ path: `${key}.stops.${i}.color`, color: s.color }));
  }
  for (const [word, style] of Object.entries((t.wordStyles || {}) as Obj)) {
    slots.push({ path: `wordStyles.${word}.color`, color: (style as Obj)?.color });
  }
  return slots.filter((s): s is { path: string; color: string } => isHex(s.color));
}

/** A copy of `target` with one place changed. */
function setPath<T>(target: T, [key, ...rest]: string[], value: string): T {
  const copy = (Array.isArray(target) ? [...target] : { ...(target as Obj) }) as Obj;
  copy[key] = rest.length ? setPath(copy[key], rest, value) : value;
  return copy as T;
}

/**
 * Links the places just written to the variable that has their colour, and
 * unlinks those given some other colour. `written` names the fields that were set.
 */
export function relink<T extends { colorLinks?: ColorLinks }>(
  target: T,
  written: string[],
  variables: ColorVariable[]
): T {
  if (variables.length === 0 && !target.colorLinks) return target;
  const links: ColorLinks = { ...target.colorLinks };
  for (const { path, color } of colorSlots(target)) {
    if (!written.includes(path.split('.')[0])) continue;
    const current = variables.find((v) => v.id === links[path]);
    if (current && base(current.value) === base(color)) continue;
    const match = variables.find((v) => base(v.value) === base(color));
    if (match) links[path] = match.id;
    else delete links[path];
  }
  return { ...target, colorLinks: links };
}

/** Links every unlinked place that already has the variable's colour. */
export function adopt<T extends { colorLinks?: ColorLinks }>(target: T, variable: ColorVariable): T {
  const found = colorSlots(target).filter(
    (s) => !target.colorLinks?.[s.path] && base(s.color) === base(variable.value)
  );
  if (found.length === 0) return target;
  const colorLinks = { ...target.colorLinks };
  found.forEach((s) => (colorLinks[s.path] = variable.id));
  return { ...target, colorLinks };
}

/** Recolours the places that follow a variable. Transparency is kept. */
export function recolor<T extends { colorLinks?: ColorLinks }>(
  target: T,
  id: string,
  from: string,
  to: string
): T {
  if (!target.colorLinks) return target;
  let next = target;
  for (const { path, color } of colorSlots(target)) {
    if (target.colorLinks[path] !== id || base(color) !== base(from)) continue;
    next = setPath(next, path.split('.'), base(to) + color.slice(7));
  }
  return next;
}

/** The colours used in the design, most used first. */
export function countColors(targets: object[]): Array<{ color: string; count: number }> {
  const counts = new Map<string, number>();
  for (const target of targets) {
    for (const { color } of colorSlots(target)) counts.set(base(color), (counts.get(base(color)) || 0) + 1);
  }
  return [...counts].map(([color, count]) => ({ color, count })).sort((a, b) => b.count - a.count);
}
