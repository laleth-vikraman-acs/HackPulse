import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
try {
  const pdf = await getDocument({
    data: new Uint8Array(Buffer.concat(chunks)),
    stopAtErrors: true,
    verbosity: 0,
    useSystemFonts: false,
    disableFontFace: true,
    enableXfa: false,
  }).promise;
  if (
    pdf.numPages > Number(process.argv[4] || 100) ||
    !pdf.numPages ||
    (await pdf.getJSActions()) ||
    (await pdf.getAttachments())
  )
    throw Error();
  if (process.argv[2] === "preview") {
    const page = await pdf.getPage(Number(process.argv[3] || 1));
    const first = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({
      scale: 1200 / Math.max(first.width, first.height),
    });
    const frame = pdf.canvasFactory.create(
      Math.ceil(viewport.width),
      Math.ceil(viewport.height),
    );
    frame.context.fillStyle = "white";
    frame.context.fillRect(0, 0, frame.canvas.width, frame.canvas.height);
    await page.render({ canvasContext: frame.context, viewport }).promise;
    process.stdout.write(
      JSON.stringify([
        frame.canvas.toBuffer("image/jpeg", 85).toString("base64"),
      ]),
    );
  } else {
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      if (await page.getJSActions()) throw Error();
      const text = (await page.getTextContent()).items
        .map((x) => x.str + (x.hasEOL ? "\n" : " "))
        .join("")
        .slice(0, 20000);
      pages.push(text);
      page.cleanup();
    }
    process.stdout.write(JSON.stringify(pages));
  }
} catch (e) {
  if (e.name === "PasswordException") process.exit(2);
  process.exitCode = 1;
}
