import { createWriteStream } from "node:fs";
import { unlink } from "node:fs/promises";
import type { Readable } from "node:stream";

/**
 * Validação de upload por magic bytes (auditoria 14/12/2026).
 * A extensão gravada vem sempre do MIME validado — nunca do nome original —
 * e o conteúdo precisa bater com a assinatura do tipo declarado.
 */

function startsWithBytes(buf: Buffer, bytes: number[], offset = 0): boolean {
  if (buf.length < offset + bytes.length) return false;
  return bytes.every((b, i) => buf[offset + i] === b);
}

function asciiAt(buf: Buffer, offset: number, text: string): boolean {
  if (buf.length < offset + text.length) return false;
  return buf.subarray(offset, offset + text.length).toString("latin1") === text;
}

const ZIP_BASED = new Set([
  "application/zip",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
]);

/** Confere a assinatura do arquivo contra o MIME declarado. */
export function magicBytesMatch(mimeType: string, head: Buffer): boolean {
  switch (mimeType) {
    case "image/jpeg":
      return startsWithBytes(head, [0xff, 0xd8, 0xff]);
    case "image/png":
      return startsWithBytes(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/gif":
      return asciiAt(head, 0, "GIF87a") || asciiAt(head, 0, "GIF89a");
    case "image/webp":
      return asciiAt(head, 0, "RIFF") && asciiAt(head, 8, "WEBP");
    case "image/svg+xml": {
      const text = head.toString("utf8").trimStart().toLowerCase();
      if (!text.startsWith("<")) return false;
      if (!text.includes("<svg")) return false;
      // SVG com script/handler é XSS armazenado: rejeitar.
      return !/<script|javascript:|\son\w+\s*=|<foreignobject/.test(text);
    }
    case "application/pdf":
      return asciiAt(head, 0, "%PDF-");
    case "audio/mpeg":
      return asciiAt(head, 0, "ID3") || startsWithBytes(head, [0xff, 0xfb]) || startsWithBytes(head, [0xff, 0xf3]) || startsWithBytes(head, [0xff, 0xf2]);
    case "audio/mp4":
      return asciiAt(head, 4, "ftyp");
    case "audio/wav":
    case "audio/x-wav":
      return asciiAt(head, 0, "RIFF") && asciiAt(head, 8, "WAVE");
    case "audio/ogg":
      return asciiAt(head, 0, "OggS");
    case "video/mp4":
    case "video/quicktime":
      return asciiAt(head, 4, "ftyp");
    case "video/webm":
      return startsWithBytes(head, [0x1a, 0x45, 0xdf, 0xa3]);
    case "application/msword":
      return startsWithBytes(head, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    default:
      if (ZIP_BASED.has(mimeType)) {
        return (
          startsWithBytes(head, [0x50, 0x4b, 0x03, 0x04]) ||
          startsWithBytes(head, [0x50, 0x4b, 0x05, 0x06]) ||
          startsWithBytes(head, [0x50, 0x4b, 0x07, 0x08])
        );
      }
      return false;
  }
}

const HEAD_BYTES = 4096;

/**
 * Grava o stream em dest validando magic bytes contra mimeType e o teto de
 * tamanho durante a escrita. Em qualquer falha, remove o arquivo parcial.
 */
export async function writeValidatedUpload(
  stream: Readable,
  dest: string,
  mimeType: string,
  maxBytes: number
): Promise<{ bytes: number }> {
  const chunks: Buffer[] = [];
  let headLength = 0;
  let total = 0;
  let validated = false;
  const out = createWriteStream(dest);

  const fail = async (message: string): Promise<never> => {
    out.destroy();
    await unlink(dest).catch(() => undefined);
    throw Object.assign(new Error(message), { statusCode: 400 });
  };

  try {
    for await (const chunk of stream) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array);
      total += buf.length;
      if (total > maxBytes) {
        await fail("Arquivo maior que o limite permitido.");
      }
      if (!validated) {
        chunks.push(buf);
        headLength += buf.length;
        if (headLength >= HEAD_BYTES) {
          const head = Buffer.concat(chunks);
          if (!magicBytesMatch(mimeType, head)) {
            await fail("O conteúdo do arquivo não corresponde ao tipo declarado.");
          }
          validated = true;
          for (const c of chunks) out.write(c);
          chunks.length = 0;
        }
        continue;
      }
      if (!out.write(buf)) {
        await new Promise<void>((resolve) => out.once("drain", resolve));
      }
    }
    if (!validated) {
      const head = Buffer.concat(chunks);
      if (head.length === 0 || !magicBytesMatch(mimeType, head)) {
        await fail("O conteúdo do arquivo não corresponde ao tipo declarado.");
      }
      for (const c of chunks) out.write(c);
    }
  } catch (error) {
    out.destroy();
    await unlink(dest).catch(() => undefined);
    throw error;
  }

  await new Promise<void>((resolve, reject) => {
    out.end(() => resolve());
    out.once("error", reject);
  });
  return { bytes: total };
}
