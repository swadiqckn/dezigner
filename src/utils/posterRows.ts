import { rowValue } from './csvUtils';

type Row = Record<string, string>;
type Layer = { isTemplate?: boolean; templateId?: string };
type PlacedLayer = Layer & { id: string; type?: string; x?: number; y?: number; height?: number };

const PLACE_VARIABLE = /^(name|team|grade|chest_number|marks|points)_\d+$/;

const TIE_COLUMNS: Record<string, string[]> = {
  name: ['name', 'Participant'],
  team: ['team_name', 'Team'],
  grade: ['grade'],
  chest_number: ['chest_number'],
  marks: ['final_marks', 'Marks'],
  points: ['point', 'Points'],
};

/**
 * Fezt exports one row per winner. A result poster names all the winners of an
 * item, so when the design uses numbered variables (name_1, team_2, ...) the
 * rows of each item become one row. Otherwise the same array comes back.
 */
export function toPosterRows(rows: Row[], layers: Layer[]): Row[] {
  if (!layers.some((l) => l.isTemplate && PLACE_VARIABLE.test(l.templateId || ''))) return rows;

  // The app sends database column names; Fezt's CSV export and "Copy CSV" use readable headings.
  const read = (row: Row, ...columns: string[]) => {
    for (const column of columns) {
      const value = rowValue(row, column);
      if (value !== undefined) return value === '-' ? '' : value;
    }
    return '';
  };
  const placeOf = (row: Row) => parseInt(read(row, 'place', 'Rank'), 10);
  if (!rows.some((row) => placeOf(row) > 0 && read(row, 'item_name', 'Competition') !== '')) return rows;

  const items = new Map<string, Row[]>();
  for (const row of rows) {
    const key = JSON.stringify([
      read(row, 'result_number', 'Result #'),
      read(row, 'category_name', 'Category'),
      read(row, 'item_name', 'Competition'),
    ]);
    items.set(key, [...(items.get(key) ?? []), row]);
  }

  return [...items.values()].map((winners) => {
    const first = winners[0];
    const number = read(first, 'result_number', 'Result #');
    const poster: Row = {
      ...Object.fromEntries(
        ['event_name', 'dates', 'venue', 'organiser', 'logo_url']
          .filter((column) => column in first)
          .map((column) => [column, first[column]])
      ),
      result_number: number && number.padStart(2, '0'),
      category_name: read(first, 'category_name', 'Category'),
      item_name: read(first, 'item_name', 'Competition'),
      type: read(first, 'type'),
    };
    const last = Math.max(3, ...winners.map(placeOf).filter((place) => place > 0));
    for (let place = 1; place <= last; place++) {
      const tied = winners.filter((row) => placeOf(row) === place);
      const join = (...columns: string[]) =>
        tied.map((row) => read(row, ...columns)).filter(Boolean).join(' & ');
      poster[`name_${place}`] = join('name', 'Participant');
      poster[`team_${place}`] = [...new Set(tied.map((row) => read(row, 'team_name', 'Team')).filter(Boolean))].join(' & ');
      poster[`grade_${place}`] = join('grade');
      poster[`chest_number_${place}`] = join('chest_number');
      poster[`marks_${place}`] = join('final_marks', 'Marks');
      poster[`points_${place}`] = join('point', 'Points');
      // A tie also keeps each winner apart, for designs that repeat a variable
      if (tied.length > 1) {
        for (const [variable, columns] of Object.entries(TIE_COLUMNS)) {
          tied.forEach((row, i) => {
            poster[`${variable}_${place}#${i + 1}`] = read(row, ...columns);
          });
        }
      }
    }
    return poster;
  });
}

/** Layers of one variable, top to bottom then left to right. Stacked ones share a slot. */
function slotsOf(copies: PlacedLayer[]): PlacedLayer[][] {
  const sorted = [...copies].sort((a, b) => (a.y ?? 0) - (b.y ?? 0) || (a.x ?? 0) - (b.x ?? 0));
  const slots: PlacedLayer[][] = [];
  for (const layer of sorted) {
    const slot = slots.find(([other]) => {
      const near = Math.max(8, (other.height ?? 0) / 2);
      return Math.abs((other.x ?? 0) - (layer.x ?? 0)) < near && Math.abs((other.y ?? 0) - (layer.y ?? 0)) < near;
    });
    if (slot) slot.push(layer);
    else slots.push([layer]);
  }
  return slots;
}

/**
 * A design may show one place variable more than once, such as a second set of
 * third-place layers for a tie. Those copies take the tied winners one by one,
 * top to bottom then left to right; a copy with nobody left is blank, and the
 * last one takes everyone remaining. Copies stacked on each other (a shadow or
 * an outline) count as one.
 *
 * With `splitCommas`, a cell such as "A, B" is shared out the same way, for any
 * text variable. When its own copies run out, the parts go on to the layers of
 * a higher number (name_3 to name_4) whose cell is empty.
 *
 * Returns the value for each affected layer id.
 */
export function tiedLayerValues(row: Row, layers: PlacedLayer[], splitCommas = false): Map<string, string> {
  const values = new Map<string, string>();
  const byVariable = new Map<string, PlacedLayer[]>();
  for (const layer of layers) {
    const key = layer.templateId || '';
    const wanted = PLACE_VARIABLE.test(key) || (splitCommas && layer.type === 'text');
    if (layer.isTemplate && key && wanted && rowValue(row, key) !== undefined) {
      byVariable.set(key, [...(byVariable.get(key) ?? []), layer]);
    }
  }

  const numbered = (key: string) => key.match(/^(.*)_(\d+)$/);
  const keys = [...byVariable.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const taken = new Set<string>(); // empty variables that received another's parts

  for (const key of keys) {
    if (taken.has(key)) continue;
    const slots = slotsOf(byVariable.get(key)!);
    let tied: string[] = [];
    for (let i = 1; `${key}#${i}` in row; i++) tied.push(row[`${key}#${i}`]);

    let glue = ' & ';
    if (tied.length === 0) {
      const value = rowValue(row, key)!;
      const isText = byVariable.get(key)!.every((l) => l.type === undefined || l.type === 'text');
      const parts = splitCommas && isText ? value.split(',').map((v) => v.trim()).filter(Boolean) : [];
      if (parts.length > 1) {
        tied = parts;
        glue = ', ';
        const own = numbered(key);
        for (const other of keys) {
          if (slots.length >= tied.length) break;
          const next = numbered(other);
          if (!own || !next || next[1] !== own[1] || Number(next[2]) <= Number(own[2])) continue;
          if (taken.has(other) || rowValue(row, other)) continue;
          taken.add(other);
          slots.push(...slotsOf(byVariable.get(other)!));
        }
      } else if (PLACE_VARIABLE.test(key)) {
        tied = [value];
      } else {
        continue; // an ordinary variable shown twice keeps the same text in both
      }
    }
    if (slots.length < 2) continue;

    slots.forEach((slot, i) => {
      const value = i < slots.length - 1 ? tied[i] ?? '' : tied.slice(i).filter(Boolean).join(glue);
      slot.forEach((layer) => values.set(layer.id, value));
    });
  }
  return values;
}
