/** Reads the text of a PDF in the browser. Call only from an event handler. */
export async function readPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const { default: workerUrl } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages: string[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    let text = "";
    for (const item of content.items) {
      if (!("str" in item)) continue;
      text += item.str + (item.hasEOL ? "\n" : " ");
    }
    pages.push(text);
  }
  return pages.join("\n").replace(/[ \t]+/g, " ").trim();
}

/** Draws the first pages of a PDF in the browser, one under the other, and returns them as one JPEG data URL. */
export async function pdfPagesToJpegDataUrl(file: File, maxPages = 2, pageWidth = 1200): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const { default: workerUrl } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const sheet = document.createElement("canvas");
  const pages: HTMLCanvasElement[] = [];
  for (let n = 1; n <= Math.min(maxPages, pdf.numPages); n++) {
    const page = await pdf.getPage(n);
    const viewport = page.getViewport({ scale: pageWidth / page.getViewport({ scale: 1 }).width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport, background: "#ffffff" }).promise;
    pages.push(canvas);
  }
  sheet.width = pageWidth;
  sheet.height = pages.reduce((sum, c) => sum + c.height, 0);
  const ctx = sheet.getContext("2d");
  if (!ctx) throw new Error("This PDF could not be opened.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  let y = 0;
  for (const c of pages) {
    ctx.drawImage(c, 0, y);
    y += c.height;
  }
  return sheet.toDataURL("image/jpeg", 0.8);
}
