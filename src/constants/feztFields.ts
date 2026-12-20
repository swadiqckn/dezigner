/**
 * What fezt.online can fill into a design, under its database column names.
 * Names from other tables carry the table: teams.name is `team_name`.
 * The Eduzee Admin app matches template variables against these.
 */
export const FEZT_FIELD_GROUPS: { label: string; fields: [key: string, label: string][] }[] = [
  {
    // One poster per item: the winner rows of an item are combined (utils/posterRows).
    label: 'Result poster',
    fields: [
      ['result_number', 'Result number'],
      ['category_name', 'Item category'],
      ['item_name', 'Item'],
      ...[1, 2, 3].flatMap((place): [string, string][] => {
        const nth = ['1st', '2nd', '3rd'][place - 1];
        return [
          [`name_${place}`, `${nth} name`],
          [`team_${place}`, `${nth} team`],
          [`grade_${place}`, `${nth} grade`],
        ];
      }),
    ],
  },
  {
    label: 'Participant',
    fields: [
      ['name', 'Name'],
      ['chest_number', 'Chest number'],
      ['team_name', 'Team'],
      ['category_name', 'Category'],
      ['class', 'Class'],
      ['age', 'Age'],
      ['gender', 'Gender'],
      ['photo_url', 'Photo (image layer)'],
    ],
  },
  {
    label: 'Result',
    fields: [
      ['item_name', 'Item'],
      ['place', 'Place'],
      ['grade', 'Grade'],
      ['final_marks', 'Marks'],
      ['point', 'Points'],
      ['type', 'Item type'],
      ['result_number', 'Result number'],
    ],
  },
  {
    label: 'Star title',
    fields: [
      ['star_title', 'Title'],
      ['total_points', 'Total points'],
    ],
  },
  {
    label: 'Staff',
    fields: [
      ['username', 'Username'],
      ['role', 'Role'],
    ],
  },
  {
    label: 'Event',
    fields: [
      ['event_name', 'Event name'],
      ['dates', 'Dates'],
      ['venue', 'Venue'],
      ['organiser', 'Organiser'],
      ['logo_url', 'Logo (image layer)'],
    ],
  },
];

export const FEZT_FIELD_KEYS = new Set(FEZT_FIELD_GROUPS.flatMap((g) => g.fields.map(([key]) => key)));
