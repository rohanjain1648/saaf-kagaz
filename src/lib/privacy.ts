/** Hides personal identifiers before text leaves the browser. */
import { toAsciiDigits } from './numbers';

const RULES: [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email hidden]'],
  [/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[PAN hidden]'],
  [/\b\d{4}[ -]\d{4}[ -]\d{4}\b/g, '[Aadhaar hidden]'],
  [/(?:\+91[ -]?|\b0)?\b[6-9]\d{4}[ -]?\d{5}\b/g, '[phone hidden]'],
  // Account numbers and an Aadhaar written without spaces. Money has commas.
  [/\b\d{9,18}\b/g, '[number hidden]'],
];

export function hidePersonal(text: string): string {
  const ascii = toAsciiDigits(text);
  const hidden = RULES.reduce((result, [pattern, label]) => result.replace(pattern, label), ascii);
  return hidden === ascii ? text : hidden;
}
