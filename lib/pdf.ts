import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFString } from "pdf-lib";
import { keyForUrl } from "./links";

// Every link annotation in the file that points at an address, with its action dictionary.
function* uriActions(doc: PDFDocument): Generator<{ action: PDFDict; uri: string }> {
  for (const page of doc.getPages()) {
    const annots = page.node.lookupMaybe(PDFName.of("Annots"), PDFArray);
    if (!annots) continue;
    for (let i = 0; i < annots.size(); i++) {
      const annot = annots.lookupMaybe(i, PDFDict);
      const action = annot?.lookupMaybe(PDFName.of("A"), PDFDict);
      const uri = action?.lookup(PDFName.of("URI"));
      if (action && (uri instanceof PDFString || uri instanceof PDFHexString)) {
        yield { action, uri: uri.decodeText() };
      }
    }
  }
}

// Rewrites only the targets of known web links. Text, fonts, layout and the
// phone and email links are not touched.
export async function buildTrackedPdf(source: Uint8Array, linkFor: (key: string) => string): Promise<Uint8Array> {
  const doc = await PDFDocument.load(source, { updateMetadata: false });
  for (const { action, uri } of uriActions(doc)) {
    const key = keyForUrl(uri);
    if (key) action.set(PDFName.of("URI"), PDFString.of(linkFor(key)));
  }
  return doc.save();
}

// What a candidate source file contains, checked before it replaces the current one.
export async function inspectSource(source: Uint8Array) {
  const doc = await PDFDocument.load(source, { updateMetadata: false });
  const known: string[] = [];
  let unknownWeb = 0;
  let alreadyTracked = false;
  for (const { uri } of uriActions(doc)) {
    const key = keyForUrl(uri);
    if (key) known.push(key);
    else if (/^https?:\/\/[^/]+\/r\/\d{4}-\d{2}-\d{2}-[0-9a-f]+\//i.test(uri)) alreadyTracked = true;
    else if (/^https?:/i.test(uri) && !/whatsapp\.com|wa\.me/i.test(uri)) unknownWeb++;
  }
  return { known, unknownWeb, alreadyTracked };
}
