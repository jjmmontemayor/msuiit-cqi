// Reads a PDF into positioned text pieces, page by page. The syllabus tables
// can only be read back from where each piece sits on the page.
export interface Piece {
  page: number;
  x: number;
  y: number; // grows downward from the top of the page
  w: number;
  h: number;
  pageHeight: number;
  text: string;
}

export async function extractPieces(data: Uint8Array): Promise<Piece[]> {
  // The CommonJS build: the API is compiled to CommonJS.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');
  const doc = await pdfjs.getDocument({
    data,
    useSystemFonts: true,
    verbosity: 0,
    disableFontFace: true,
  }).promise;
  const pieces: Piece[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const pageHeight: number = page.getViewport({ scale: 1 }).height;
    const content = await page.getTextContent();
    for (const item of content.items as any[]) {
      if (typeof item.str !== 'string' || !item.str.trim()) continue;
      pieces.push({
        page: p,
        x: item.transform[4],
        y: pageHeight - item.transform[5],
        w: item.width,
        h: item.height || Math.abs(item.transform[3]) || 10,
        pageHeight,
        text: item.str.trim(),
      });
    }
  }
  return pieces;
}
