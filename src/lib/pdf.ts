/** Reads the text of one PDF page. Used by the app and by the evaluation script. */
import type { PDFPageProxy } from 'pdfjs-dist';
import { buildLines, type BuiltLine, type Piece } from './lines';

export async function textOfPage(page: PDFPageProxy): Promise<{ lines: BuiltLine[]; fonts: string[] }> {
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const pieces: Piece[] = [];
  const fonts = new Set<string>();
  for (const item of content.items) {
    if (!('str' in item)) continue;
    const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]) as [number, number];
    pieces.push({ text: item.str, x, y, width: item.width, height: item.height });
    // Font names are only known once the page has been drawn.
    if (page.commonObjs.has(item.fontName)) fonts.add(page.commonObjs.get(item.fontName)?.name ?? '');
  }
  return { lines: buildLines(pieces, viewport.width, viewport.height), fonts: [...fonts] };
}
