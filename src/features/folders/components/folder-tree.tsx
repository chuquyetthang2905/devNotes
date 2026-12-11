"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  FilePlus2,
  FileText,
  Folder as FolderIcon,
  FolderOpen,
  FolderPlus,
  Pencil,
  Pin,
  Trash2,
} from "lucide-react";
import { type Folder } from "@/db/schema";
import {
  createFolderAction,
  deleteFolderAction,
  moveFolderAction,
  renameFolderAction,
} from "@/features/folders/actions";
import { createNoteAction, moveNoteAction } from "@/features/notes/actions";
import { type NoteSummary } from "@/features/notes/repository";

interface FolderTreeProps {
  folders: Folder[];
  notes: NoteSummary[];
  activeNoteId?: string;
  onSelectNote?: () => void;
}

const DRAG_NOTE_MIME = "application/x-devnotes-note";
const DRAG_FOLDER_MIME = "application/x-devnotes-folder";

function FolderNode({
  folder,
  depth,
  allFolders,
  allNotes,
  activeNoteId,
  onSelectNote,
}: {
  folder: Folder;
  depth: number;
  allFolders: Folder[];
  allNotes: NoteSummary[];
  activeNoteId?: string;
  onSelectNote?: () => void;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(true);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(folder.name);
  const [isDragOver, setIsDragOver] = useState(false);

  const childFolders = allFolders.filter((f) => f.parentId === folder.id);
  const folderNotes = allNotes.filter((n) => n.folderId === folder.id);

  async function handleRenameSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!renameValue.trim()) return;
    await renameFolderAction({ id: folder.id, name: renameValue.trim() });
    setIsRenaming(false);
    router.refresh();
  }

  async function handleCreateSubfolder() {
    const name = window.prompt("Tên thư mục con:");
    if (!name || !name.trim()) return;
    const res = await createFolderAction({ name: name.trim(), parentId: folder.id });
    if (res.ok) {
      setExpanded(true);
      router.refresh();
    } else {
      window.alert(res.error);
    }
  }

  async function handleCreateNoteInFolder() {
    const res = await createNoteAction({ folderId: folder.id });
    if (res.ok) {
      setExpanded(true);
      onSelectNote?.();
      router.push(`/notes/${res.data.id}`);
      router.refresh();
    }
  }

  async function handleDeleteFolder() {
    const res = await deleteFolderAction({ id: folder.id });
    if (!res.ok) {
      window.alert(res.error);
      return;
    }
    router.refresh();
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const draggedNoteId = e.dataTransfer.getData(DRAG_NOTE_MIME);
    if (draggedNoteId) {
      await moveNoteAction({ id: draggedNoteId, folderId: folder.id });
      setExpanded(true);
      router.refresh();
      return;
    }

    const draggedFolderId = e.dataTransfer.getData(DRAG_FOLDER_MIME);
    if (draggedFolderId && draggedFolderId !== folder.id) {
      const res = await moveFolderAction({ id: draggedFolderId, parentId: folder.id });
      if (!res.ok) {
        window.alert(res.error);
      } else {
        setExpanded(true);
        router.refresh();
      }
    }
  }

  return (
    <div>
      <div
        draggable={!isRenaming}
        onDragStart={(e) => {
          e.stopPropagation();
          e.dataTransfer.setData(DRAG_FOLDER_MIME, folder.id);
          e.dataTransfer.effectAllowed = "move";
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        style={{ paddingLeft: `${depth * 12 + 6}px` }}
        className={`group flex items-center justify-between rounded-md py-1 pr-1 text-sm ${
          isDragOver ? "bg-primary/15 ring-1 ring-primary" : "hover:bg-accent"
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded p-0.5 text-muted-foreground hover:text-foreground"
          >
            {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
          {expanded ? (
            <FolderOpen className="h-3.5 w-3.5 shrink-0 text-amber-500" />
          ) : (
            <FolderIcon className="h-3.5 w-3.5 shrink-0 text-amber-500" />
          )}

          {isRenaming ? (
            <form onSubmit={handleRenameSubmit} className="min-w-0 flex-1">
              <input
                autoFocus
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={() => setIsRenaming(false)}
                className="w-full rounded border border-input bg-background px-1.5 py-0.5 text-xs outline-none"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="truncate text-left font-medium text-foreground/90"
            >
              {folder.name}
            </button>
          )}
        </div>

        <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
          <button
            type="button"
            title="Tạo ghi chú trong thư mục"
            onClick={handleCreateNoteInFolder}
            className="rounded p-1 text-muted-foreground hover:bg-background hover:text-foreground"
          >
            <FilePlus2 className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Tạo thư mục con"
            onClick={handleCreateSubfolder}
            className="rounded p-1 text-muted-foreground hover:bg-background hover:text-foreground"
          >
            <FolderPlus className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Đổi tên thư mục"
            onClick={() => {
              setRenameValue(folder.name);
              setIsRenaming(true);
            }}
            className="rounded p-1 text-muted-foreground hover:bg-background hover:text-foreground"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Xóa thư mục rỗng"
            onClick={handleDeleteFolder}
            className="rounded p-1 text-muted-foreground hover:bg-background hover:text-destructive"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {expanded ? (
        <div>
          {childFolders.map((child) => (
            <FolderNode
              key={child.id}
              folder={child}
              depth={depth + 1}
              allFolders={allFolders}
              allNotes={allNotes}
              activeNoteId={activeNoteId}
              onSelectNote={onSelectNote}
            />
          ))}

          {folderNotes.map((note) => (
            <Link
              key={note.id}
              href={`/notes/${note.id}`}
              draggable
              onClick={onSelectNote}
              onDragStart={(e) => {
                e.stopPropagation();
                e.dataTransfer.setData(DRAG_NOTE_MIME, note.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              style={{ paddingLeft: `${(depth + 1) * 12 + 18}px` }}
              className={`flex items-center gap-1.5 rounded-md py-1 pr-2 text-sm ${
                activeNoteId === note.id
                  ? "bg-primary/10 font-medium text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{note.title}</span>
              {note.isPinned ? <Pin className="ml-auto h-3 w-3 shrink-0 text-primary" /> : null}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function FolderTree({ folders, notes, activeNoteId, onSelectNote }: FolderTreeProps) {
  const router = useRouter();
  const [rootDragOver, setRootDragOver] = useState(false);

  const rootFolders = folders.filter((f) => f.parentId === null);
  const uncategorizedNotes = notes.filter((n) => n.folderId === null);

  async function handleRootDrop(e: React.DragEvent) {
    e.preventDefault();
    setRootDragOver(false);

    const draggedNoteId = e.dataTransfer.getData(DRAG_NOTE_MIME);
    if (draggedNoteId) {
      await moveNoteAction({ id: draggedNoteId, folderId: null });
      router.refresh();
      return;
    }

    const draggedFolderId = e.dataTransfer.getData(DRAG_FOLDER_MIME);
    if (draggedFolderId) {
      await moveFolderAction({ id: draggedFolderId, parentId: null });
      router.refresh();
    }
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setRootDragOver(true);
      }}
      onDragLeave={() => setRootDragOver(false)}
      onDrop={handleRootDrop}
      className={`space-y-0.5 rounded-md transition-colors ${
        rootDragOver ? "bg-primary/5 ring-1 ring-primary/40" : ""
      }`}
    >
      {rootFolders.map((folder) => (
        <FolderNode
          key={folder.id}
          folder={folder}
          depth={0}
          allFolders={folders}
          allNotes={notes}
          activeNoteId={activeNoteId}
          onSelectNote={onSelectNote}
        />
      ))}

      {uncategorizedNotes.map((note) => (
        <Link
          key={note.id}
          href={`/notes/${note.id}`}
          draggable
          onClick={onSelectNote}
          onDragStart={(e) => {
            e.dataTransfer.setData(DRAG_NOTE_MIME, note.id);
            e.dataTransfer.effectAllowed = "move";
          }}
          className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-sm ${
            activeNoteId === note.id
              ? "bg-primary/10 font-medium text-primary"
              : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          <FileText className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{note.title}</span>
          {note.isPinned ? <Pin className="ml-auto h-3 w-3 shrink-0 text-primary" /> : null}
        </Link>
      ))}
    </div>
  );
}
