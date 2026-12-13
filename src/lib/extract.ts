/**
 * Browser only. Turns a PDF or photos into numbered lines.
 *
 * A PDF with its own text never leaves the device; only pages without readable
 * text are sent, as pictures, to be copied out by the vision model.
 */
import type { PDFPageProxy } from 'pdfjs-dist';
import { readPage } from './api';
import { buildLines, needsVision, type BuiltLine, type Piece } from './lines';
import type { Doc, DocLine, DocPage } from './types';

export type ReadError = 'bad_file' | 'password' | 'too_many_pages' | 'no_text';
export class FileError extends Error {
  constructor(readonly reason: ReadError) {
    super(reason);
  }
}

const MAX_PAGES = 20;
/** Big enough for small print, small enough for the 4.5 MB request limit. */
const MAX_SIDE = 2200;
const MAX_DATA_URL = 4_000_000;

type RawPage = { source: DocPage['source']; image: Blob; lines: BuiltLine[] };
export type Progress = { done: number; total: number };

async function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  for (const quality of [0.86, 0.7, 0.5]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob && blob.size * 1.37 < MAX_DATA_URL) return blob;
  }
  throw new FileError('bad_file');
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

async function photoToPage(file: File): Promise<RawPage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new FileError('bad_file');
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { source: 'vision', image: await toJpeg(canvas), lines: [] };
}

async function pdfPage(page: PDFPageProxy): Promise<RawPage> {
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(3, MAX_SIDE / Math.max(base.width, base.height)) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvas, viewport }).promise;

  const content = await page.getTextContent();
  const pieces: Piece[] = [];
  const fonts = new Set<string>();
  for (const item of content.items) {
    if (!('str' in item)) continue;
    const [x, y] = base.convertToViewportPoint(item.transform[4], item.transform[5]) as [number, number];
    pieces.push({ text: item.str, x, y, width: item.width, height: item.height });
    if (page.commonObjs.has(item.fontName)) fonts.add(page.commonObjs.get(item.fontName)?.name ?? '');
  }
  const lines = buildLines(pieces, base.width, base.height);
  const vision = needsVision(lines, [...fonts]);
  return { source: vision ? 'vision' : 'pdf-text', image: await toJpeg(canvas), lines: vision ? [] : lines };
}

async function pdfToPages(file: File): Promise<RawPage[]> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const task = pdfjs.getDocument({
    data: await file.arrayBuffer(),
    standardFontDataUrl: '/pdfjs/standard_fonts/',
    cMapUrl: '/pdfjs/cmaps/',
    wasmUrl: '/pdfjs/wasm/',
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > MAX_PAGES) throw new FileError('too_many_pages');
    const pages: RawPage[] = [];
    for (let n = 1; n <= pdf.numPages; n++) pages.push(await pdfPage(await pdf.getPage(n)));
    return pages;
  } catch (error) {
    if (error instanceof FileError) throw error;
    throw new FileError((error as Error)?.name === 'PasswordException' ? 'password' : 'bad_file');
  } finally {
    await task.destroy();
  }
}

const isPdf = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

export async function openFiles(
  files: File[],
  onProgress: (progress: Progress) => void,
  signal: AbortSignal,
): Promise<Doc> {
  const raw: RawPage[] = [];
  for (const file of files) raw.push(...(isPdf(file) ? await pdfToPages(file) : [await photoToPage(file)]));
  if (raw.length > MAX_PAGES) throw new FileError('too_many_pages');

  let done = raw.filter((page) => page.source === 'pdf-text').length;
  onProgress({ done, total: raw.length });

  const pages: DocPage[] = [];
  const texts: { text: string; box?: DocLine['box'] }[][] = [];
  const queue = raw.map((page, i) => ({ page, i }));
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { page, i } = next;
      let hardToRead = false;
      let lines: (typeof texts)[number] = page.lines;
      if (page.source === 'vision') {
        const result = await readPage(await toDataUrl(page.image), signal);
        lines = result.isDocument ? result.lines.filter((t) => t.trim()).map((text) => ({ text: text.trim() })) : [];
        hardToRead = result.hardToRead;
        onProgress({ done: ++done, total: raw.length });
      }
      texts[i] = lines;
      pages[i] = { number: i + 1, source: page.source, hardToRead, imageUrl: URL.createObjectURL(page.image) };
    }
  };
  await Promise.all([worker(), worker(), worker()]);

  let id = 0;
  const lines = texts.flatMap((list, i) => list.map((line) => ({ id: ++id, page: i + 1, ...line })));
  if (lines.reduce((n, l) => n + l.text.length, 0) < 40) throw new FileError('no_text');
  return { name: files[0].name, pages, lines };
}
