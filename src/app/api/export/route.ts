import { createReadStream, existsSync } from "node:fs";
import { PassThrough } from "node:stream";
import { ZipArchive } from "archiver";
import { NextResponse } from "next/server";
import { type Folder } from "@/db/schema";
import { requireSession, UnauthorizedError } from "@/features/auth/service";
import { attachmentsRepository } from "@/features/attachments/repository";
import { getAttachmentDiskPath, getAttachmentExtension } from "@/features/attachments/service";
import { foldersRepository } from "@/features/folders/repository";
import { notesRepository } from "@/features/notes/repository";
import { tagsRepository } from "@/features/tags/repository";
import { sanitizeFilename, serializeNoteToMarkdown } from "@/features/export/markdown";

function buildFolderPath(folderId: string | null, folderMap: Map<string, Folder>): string[] {
  const segments: string[] = [];
  let current = folderId;
  const visited = new Set<string>();

  while (current) {
    if (visited.has(current)) break;
    visited.add(current);
    const folder = folderMap.get(current);
    if (!folder) break;
    segments.unshift(sanitizeFilename(folder.name));
    current = folder.parentId;
  }

  return segments;
}

export async function GET() {
  let session;
  try {
    session = await requireSession();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }

  const userId = session.userId;
  const allNotes = notesRepository.findAllActive(userId);
  const allFolders = foldersRepository.findAll(userId);
  const allTags = tagsRepository.findAll(userId);
  const allMappings = tagsRepository.findAllNoteTagMappings(userId);
  const allAttachments = attachmentsRepository.findAllForUser(userId);

  const folderMap = new Map(allFolders.map((f) => [f.id, f]));
  const tagMap = new Map(allTags.map((t) => [t.id, t]));
  const tagsByNoteId = new Map<string, typeof allTags>();
  for (const mapping of allMappings) {
    const tag = tagMap.get(mapping.tagId);
    if (!tag) continue;
    const list = tagsByNoteId.get(mapping.noteId) ?? [];
    list.push(tag);
    tagsByNoteId.set(mapping.noteId, list);
  }

  const activeNoteIds = new Set(allNotes.map((n) => n.id));
  const activeAttachments = allAttachments.filter((a) => activeNoteIds.has(a.noteId));
  const attachmentExtById = new Map(
    activeAttachments.map((a) => [a.id, getAttachmentExtension(a.mime)]),
  );

  const passThrough = new PassThrough();
  const archive = new ZipArchive({ zlib: { level: 6 } });
  archive.pipe(passThrough);

  const usedPaths = new Set<string>();

  for (const note of allNotes) {
    const folderSegments = buildFolderPath(note.folderId, folderMap);
    const depth = folderSegments.length;
    const assetPathPrefix = `${"../".repeat(depth)}assets/`;

    const baseName = sanitizeFilename(note.title);
    const folderPrefix = folderSegments.length > 0 ? `${folderSegments.join("/")}/` : "";
    let filePath = `${folderPrefix}${baseName}.md`;
    let counter = 2;
    while (usedPaths.has(filePath)) {
      filePath = `${folderPrefix}${baseName}-${counter}.md`;
      counter += 1;
    }
    usedPaths.add(filePath);

    const { markdown } = serializeNoteToMarkdown(note, {
      tags: tagsByNoteId.get(note.id) ?? [],
      assetPathPrefix,
      attachmentExtById,
      noteSlugPrefix: `${baseName}-${note.id.slice(0, 6)}`,
    });

    archive.append(markdown, { name: filePath });
  }

  for (const att of activeAttachments) {
    const diskPath = getAttachmentDiskPath(att.id, att.mime);
    if (existsSync(diskPath)) {
      const ext = getAttachmentExtension(att.mime);
      archive.append(createReadStream(diskPath), { name: `assets/${att.id}.${ext}` });
    }
  }

  void archive.finalize();

  const webStream = new ReadableStream<Uint8Array>({
    start(controller) {
      passThrough.on("data", (chunk: Buffer) => {
        controller.enqueue(new Uint8Array(chunk));
      });
      passThrough.on("end", () => {
        controller.close();
      });
      passThrough.on("error", (err) => {
        controller.error(err);
      });
    },
    cancel() {
      archive.abort();
      passThrough.destroy();
    },
  });

  const dateStamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="devnotes-export-${dateStamp}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
