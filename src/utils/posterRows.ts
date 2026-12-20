import { rowValue } from './csvUtils';

type Row = Record<string, string>;
type Layer = { isTemplate?: boolean; templateId?: string };

const PLACE_VARIABLE = /^(name|team|grade|chest_number|marks|points)_\d+$/;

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
    }
    return poster;
  });
}
