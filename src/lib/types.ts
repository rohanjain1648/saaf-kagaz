/** Shapes shared by the browser and the server. */

/** Position on the page as fractions (0 to 1), so it survives any zoom level. */
export type Box = { x: number; y: number; w: number; h: number };

export type DocLine = {
  /** 1-based and unique in the document. This is what the model cites. */
  id: number;
  page: number;
  text: string;
  /** Only known for PDFs that carry their own text. */
  box?: Box;
};

export type DocPage = {
  number: number;
  /** Object URL of the rendered page or photo. Never sent anywhere or saved. */
  imageUrl?: string;
  /** How the text was obtained. */
  source: 'pdf-text' | 'vision';
  /** Set when the vision model could not read everything. */
  hardToRead?: boolean;
};

export type Doc = {
  name: string;
  pages: DocPage[];
  lines: DocLine[];
};

/** Outcome of checking an AI statement against the document. */
export type Check =
  /** Every number was found in the cited lines. */
  | 'confirmed'
  /** The numbers were elsewhere; the citation was corrected. */
  | 'moved'
  /** No usable citation, or a number that is not in the document. */
  | 'unconfirmed';

export type Checked<T> = T & { lines: number[]; check: Check };
