import { rowValue } from './csvUtils';

type Row = Record<string, string>;
type Layer = { isTemplate?: boolean; templateId?: string };
type PlacedLayer = Layer & { id: string; x?: number; y?: number; height?: number };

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

/**
 * A design may show one place variable more than once, such as a second set of
 * third-place layers for a tie. Those copies take the tied winners one by one,
 * top to bottom then left to right; a copy with nobody left is blank, and the
 * last one takes everyone remaining. Copies stacked on each other (a shadow or
 * an outline) count as one. Returns the value for each affected layer id.
 */
export function tiedLayerValues(row: Row, layers: PlacedLayer[]): Map<string, string> {
  const values = new Map<string, string>();
  const byVariable = new Map<string, PlacedLayer[]>();
  for (const layer of layers) {
    const key = layer.templateId || '';
    if (layer.isTemplate && PLACE_VARIABLE.test(key) && key in row) {
      byVariable.set(key, [...(byVariable.get(key) ?? []), layer]);
    }
  }

  for (const [key, copies] of byVariable) {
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
    if (slots.length < 2) continue;

    const tied: string[] = [];
    for (let i = 1; `${key}#${i}` in row; i++) tied.push(row[`${key}#${i}`]);
    if (tied.length === 0) tied.push(row[key]);

    slots.forEach((slot, i) => {
      const value =
        i < slots.length - 1 ? tied[i] ?? '' : tied.slice(i).filter(Boolean).join(' & ');
      slot.forEach((layer) => values.set(layer.id, value));
    });
  }
  return values;
}
