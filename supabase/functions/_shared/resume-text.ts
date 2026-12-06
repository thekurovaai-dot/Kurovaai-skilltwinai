// Text extraction for résumé files: PDF, DOCX and plain text.
import { extractText, getDocumentProxy } from 'npm:unpdf@2';
import { strFromU8, unzipSync } from 'npm:fflate@0.8';

export const MAX_RESUME_CHARS = 24_000;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeXml(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => ENTITIES[e] ?? _);
}

export function docxToText(bytes: Uint8Array): string {
  const files = unzipSync(bytes, { filter: (f) => f.name === 'word/document.xml' });
  const xml = files['word/document.xml'];
  if (!xml) throw new Error('This Word file has no document body.');
  const doc = strFromU8(xml);
  const text = doc
    .replace(/<w:tab\/>/g, '\t')
    .replace(/<w:br\/>|<w:cr\/>/g, '\n')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, '');
  return decodeXml(text);
}

export async function pdfToText(bytes: Uint8Array): Promise<string> {
  const pdf = await getDocumentProxy(bytes);
  const { text } = await extractText(pdf, { mergePages: true });
  return Array.isArray(text) ? text.join('\n') : text;
}

export function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export async function extractResumeText(bytes: Uint8Array, mimeType: string): Promise<string> {
  let raw: string;
  if (mimeType === 'application/pdf') raw = await pdfToText(bytes);
  else if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') raw = docxToText(bytes);
  else if (mimeType === 'text/plain') raw = new TextDecoder().decode(bytes);
  else throw new Error(`Unsupported file type: ${mimeType}`);
  return normalizeText(raw);
}
