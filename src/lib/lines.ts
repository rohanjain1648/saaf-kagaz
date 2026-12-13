/** Rebuilds lines of text from the loose pieces a PDF page is made of. */
import type { Box } from './types';

/** A run of text. Coordinates are in page units, with y growing downwards. */
export type Piece = { text: string; x: number; y: number; width: number; height: number };
export type BuiltLine = { text: string; box: Box };

export function buildLines(pieces: Piece[], pageWidth: number, pageHeight: number): BuiltLine[] {
  const rows: Piece[][] = [];
  const visible = pieces.filter((p) => p.text.trim() && p.height > 0);
  for (const piece of [...visible].sort((a, b) => a.y - b.y)) {
    const row = rows.at(-1);
    // Same row if the baselines are closer than half a letter.
    if (row && Math.abs(piece.y - row[0].y) < Math.max(row[0].height, piece.height) * 0.5) row.push(piece);
    else rows.push([piece]);
  }

  return rows.map((row) => {
    row.sort((a, b) => a.x - b.x);
    let text = '';
    let end = row[0].x;
    for (const piece of row) {
      const gap = piece.x - end;
      // Wide gaps are table columns; keep them apart so cells don't run together.
      if (text && gap > piece.height * 2) text += ' | ';
      else if (text && gap > piece.height * 0.15 && !text.endsWith(' ')) text += ' ';
      text += piece.text;
      end = piece.x + piece.width;
    }
    const left = row[0].x;
    const height = Math.max(...row.map((p) => p.height));
    const baseline = row[0].y;
    return {
      text: text.replace(/\s+/g, ' ').trim(),
      box: {
        x: left / pageWidth,
        y: (baseline - height * 0.95) / pageHeight,
        w: (end - left) / pageWidth,
        h: (height * 1.3) / pageHeight,
      },
    };
  });
}

/**
 * Fonts from before Unicode, still common in Hindi, Marathi and Tamil offices,
 * store text as unrelated Latin letters. Such pages must be read as pictures.
 */
const LEGACY_FONT = /kruti|devlys|chanakya|shusha|shree-?dev|aps-?dv|dvb?-?tt|shivaji|bhasha|walkman|bamini|senthamil|nudi|baraha|akruti/i;

export function needsVision(lines: BuiltLine[], fontNames: string[]): boolean {
  const text = lines.map((l) => l.text).join('');
  if (text.length < 40) return true;
  if (fontNames.some((name) => LEGACY_FONT.test(name))) return true;
  const broken = text.match(/[\uFFFD\uE000-\uF8FF]/g)?.length ?? 0;
  return broken / text.length > 0.05;
}
