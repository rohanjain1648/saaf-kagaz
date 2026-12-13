/** Makes an .ics file that every calendar app can open. */

export type CalendarEvent = {
  title: string;
  details: string;
  /** YYYY-MM-DD */
  date: string;
  repeats: 'none' | 'monthly' | 'yearly';
};

const escape = (text: string) => text.replace(/([\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');

/** Lines may hold at most 75 bytes; Indian scripts use three bytes a letter. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = '';
  let size = 0;
  for (const ch of line) {
    const bytes = encoder.encode(ch).length;
    if (size + bytes > 73) {
      out.push(current);
      current = ' ';
      size = 1;
    }
    current += ch;
    size += bytes;
  }
  return [...out, current].join('\r\n');
}

export function toIcs(event: CalendarEvent, now = new Date()): string {
  const day = event.date.replace(/-/g, '');
  const next = new Date(`${event.date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Saaf Kagaz//EN',
    'BEGIN:VEVENT',
    `UID:${day}-${now.getTime()}@saaf-kagaz`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART;VALUE=DATE:${day}`,
    `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, '')}`,
    `SUMMARY:${escape(event.title)}`,
    `DESCRIPTION:${escape(event.details)}`,
    ...(event.repeats === 'none' ? [] : [`RRULE:FREQ=${event.repeats.toUpperCase()}`]),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escape(event.title)}`,
    'TRIGGER:-P2D',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}
