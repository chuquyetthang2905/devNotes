import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { type Attachment } from "@/db/schema";
import { env } from "@/lib/env";
import { notesRepository } from "@/features/notes/repository";
import { attachmentsRepository } from "./repository";

const ALLOWED_MIMES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const MAX_DIMENSION = 1920;

export function getAttachmentExtension(mime: string): string {
  return mime === "image/gif" ? "gif" : "webp";
}

export function getAttachmentDiskPath(id: string, mime: string): string {
  const ext = getAttachmentExtension(mime);
  return join(/*turbopackIgnore: true*/ env.UPLOAD_DIR, `${id}.${ext}`);
}

export const attachmentsService = {
  async saveUploadedImage(
    userId: string,
    noteId: string,
    file: File,
  ): Promise<{ ok: true; attachment: Attachment; url: string } | { ok: false; error: string }> {
    const note = notesRepository.findById(userId, noteId);
    if (!note) {
      return { ok: false, error: "Ghi chú không tồn tại hoặc bạn không có quyền truy cập." };
    }

    if (!ALLOWED_MIMES.has(file.type)) {
      return { ok: false, error: "Chỉ hỗ trợ ảnh PNG, JPEG, WebP hoặc GIF." };
    }

    if (file.size > MAX_FILE_SIZE) {
      return { ok: false, error: "Ảnh vượt quá giới hạn 10 MB." };
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer());
    const id = randomUUID();

    await mkdir(env.UPLOAD_DIR, { recursive: true });

    let outputBuffer: Buffer;
    let outputMime: string;
    let width: number | null = null;
    let height: number | null = null;

    try {
      if (file.type === "image/gif") {
        const meta = await sharp(inputBuffer, { animated: true }).metadata();
        outputBuffer = inputBuffer;
        outputMime = "image/gif";
        width = meta.width ?? null;
        height = meta.height ?? null;
      } else {
        const pipeline = sharp(inputBuffer)
          .rotate()
          .resize({
            width: MAX_DIMENSION,
            height: MAX_DIMENSION,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: 82 });

        const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
        outputBuffer = data;
        outputMime = "image/webp";
        width = info.width;
        height = info.height;
      }
    } catch {
      return { ok: false, error: "Không thể xử lý tệp ảnh này." };
    }

    const diskPath = getAttachmentDiskPath(id, outputMime);
    await writeFile(diskPath, outputBuffer);

    const attachment = attachmentsRepository.create({
      id,
      noteId,
      mime: outputMime,
      size: outputBuffer.byteLength,
      width,
      height,
      createdAt: Date.now(),
    });

    return {
      ok: true,
      attachment,
      url: `/api/files/${attachment.id}`,
    };
  },

  async readAttachmentFile(
    userId: string,
    id: string,
  ): Promise<{ buffer: Buffer; mime: string; etag: string } | null> {
    const record = attachmentsRepository.findByIdForUser(userId, id);
    if (!record) {
      return null;
    }

    try {
      const diskPath = getAttachmentDiskPath(record.id, record.mime);
      const buffer = await readFile(/*turbopackIgnore: true*/ diskPath);
      return { buffer, mime: record.mime, etag: `"${record.id}-${record.size}"` };
    } catch {
      return null;
    }
  },

  async deleteAttachmentFiles(items: Attachment[]): Promise<void> {
    await Promise.all(
      items.map(async (item) => {
        const diskPath = getAttachmentDiskPath(item.id, item.mime);
        try {
          await unlink(diskPath);
        } catch {
          // Ignore missing file on disk
        }
      }),
    );
  },
};
