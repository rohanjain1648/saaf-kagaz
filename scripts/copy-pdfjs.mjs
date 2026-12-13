// pdf.js loads these files at run time: fonts for PDFs that don't embed them,
// character maps, and image decoders.
import { cpSync } from 'node:fs';

for (const dir of ['standard_fonts', 'cmaps', 'wasm']) {
  cpSync(`node_modules/pdfjs-dist/${dir}`, `public/pdfjs/${dir}`, { recursive: true });
}
