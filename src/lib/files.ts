import { spawn } from "node:child_process";
import { join } from "node:path";
import sharp from "sharp";
import { extract } from "./read-record";
import { createHash } from "node:crypto";
export const maximum = 10 * 1024 * 1024;
export async function pdfPages(bytes: Buffer, preview = false, page = 1) {
  return new Promise<string[]>((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        "--max-old-space-size=192",
        join(process.cwd(), "scripts/read-pdf.mjs"),
        preview ? "preview" : "text",
        String(page),
        String(limit("PDF_PAGES", 100)),
      ],
      {
        windowsHide: true,
        stdio: ["pipe", "pipe", "ignore"],
        env: {
          NODE_ENV: process.env.NODE_ENV,
          SystemRoot: process.env.SystemRoot,
        },
        timeout: 15000,
      },
    );
    let out = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => {
      out += chunk;
      if (out.length > 2200000) child.kill();
    });
    child.on("error", reject);
    child.stdin.on("error", () => {});
    child.stdin.end(bytes);
    child.on("close", (code) => {
      try {
        if (code === 2) return reject(Error("password"));
        if (code !== 0) throw Error();
        resolve(JSON.parse(out));
      } catch {
        reject(Error("file"));
      }
    });
  });
}
export async function inspect(file: File, kind: string) {
  if (!file.size || file.size > maximum) throw Error("size");
  const bytes = Buffer.from(await file.arrayBuffer()),
    mime = file.type,
    hash = createHash("sha256").update(bytes).digest("hex");
  if (
    mime === "application/pdf" &&
    /\.pdf$/i.test(file.name) &&
    bytes.subarray(0, 5).toString() === "%PDF-" &&
    bytes.subarray(-1024).includes("%%EOF")
  ) {
    const pages = await pdfPages(bytes);
    const text = pages.join("").trim().length;
    return {
      bytes,
      mime,
      hash,
      records: extract(pages, kind),
      quality: {
        pages: pages.length,
        text,
        grade: text > 60 ? "good" : text ? "fair" : "unknown",
      },
    };
  }
  if (!(
    (mime === "image/webp" &&
      /\.webp$/i.test(file.name) &&
      bytes.subarray(0, 4).toString() === "RIFF" &&
      bytes.subarray(8, 12).toString() === "WEBP") ||
    (mime === "image/jpeg" &&
      /\.jpe?g$/i.test(file.name) &&
      bytes[0] === 255 &&
      bytes[1] === 216) ||
    (mime === "image/png" &&
      /\.png$/i.test(file.name) &&
      bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a")
  ))
    throw Error("file");
  const image = sharp(bytes, {
    limitInputPixels: limit("IMAGE_PIXELS", 36000000),
    failOn: "warning",
  });
  const { width, height, pages } = await image.metadata();
  if (!width || !height || (pages || 1) > 1) throw Error("file");
  // Compare exact decoded pixels of modest lossless PNGs. Different metadata may matter.
  let pixels: string | undefined;
  if (mime === "image/png" && width * height <= 12000000) {
    const normalized = await image
      .clone()
      .autoOrient()
      .toColourspace("srgb")
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    pixels = createHash("sha256")
      .update(normalized.info.width + "x" + normalized.info.height + ":")
      .update(normalized.data)
      .digest("hex");
  }
  const { data, info } = await image
    .resize(640, 640, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "white" })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let sum = 0,
    squares = 0,
    delta = 0;
  for (let i = 0; i < data.length; i++) {
    const n = data[i];
    sum += n;
    squares += n * n;
    if (i >= info.width) delta += Math.abs(n - data[i - info.width]);
    if (i % info.width) delta += Math.abs(n - data[i - 1]);
  }
  const mean = sum / data.length,
    brightness = Math.round(mean),
    contrast = Math.round(
      Math.sqrt(Math.max(0, squares / data.length - mean * mean)),
    ),
    edges = Math.round((delta / data.length) * 10) / 10;
  const grade =
    brightness < 30 ||
    brightness > 250 ||
    contrast < 10 ||
    Math.min(width, height) < 300
      ? "low"
      : brightness < 70 ||
          brightness > 240 ||
          edges < 5 ||
          contrast < 25 ||
          Math.min(width, height) < 700
        ? "fair"
        : "good";
  return {
    bytes,
    mime,
    hash,
    records: [],
    quality: {
      pixels,
      pages: 1,
      width,
      height,
      brightness,
      contrast,
      edges,
      grade,
    },
  };
}
export function limit(key: string, fallback: number) {
  const n = Number(process.env[key]);
  return Number.isSafeInteger(n) && n > 0 ? n : fallback;
}
