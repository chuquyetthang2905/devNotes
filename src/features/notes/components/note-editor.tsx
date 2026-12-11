"use client";

import "@blocknote/core/fonts/inter.css";
import "@blocknote/shadcn/style.css";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { filterSuggestionItems } from "@blocknote/core/extensions";
import {
  getDefaultReactSlashMenuItems,
  SuggestionMenuController,
  useCreateBlockNote,
  type DefaultReactSuggestionItem,
} from "@blocknote/react";
import { BlockNoteView } from "@blocknote/shadcn";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Code2,
  Download,
  FileText,
  Flame,
  GitBranch,
  Info,
  Lightbulb,
  Link2,
  Loader2,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Tag as TagIcon,
  Trash2,
  X,
} from "lucide-react";
import { type Note, type Tag } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { exportNoteMarkdownAction } from "@/features/export/actions";
import { type BacklinkItem } from "@/features/links/repository";
import {
  hardDeleteNoteAction,
  restoreNoteAction,
  softDeleteNoteAction,
  togglePinNoteAction,
  updateNoteAction,
} from "@/features/notes/actions";
import { type NoteSummary } from "@/features/notes/repository";
import {
  attachTagToNoteAction,
  createTagAction,
  detachTagFromNoteAction,
} from "@/features/tags/actions";
import { devnotesSchema } from "./editor-schema";

export interface NoteEditorProps {
  note: Note;
  noteTags: Tag[];
  allTags: Tag[];
  allNotes: NoteSummary[];
  backlinks: BacklinkItem[];
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

const TAG_COLOR_PRESETS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#64748b",
];

const VALID_BLOCK_TYPES = new Set(Object.keys(devnotesSchema.blockSpecs));

function sanitizeBlocks(rawBlocks: unknown[]): unknown[] {
  const result: unknown[] = [];
  for (const item of rawBlocks) {
    if (!item || typeof item !== "object") continue;
    const block = item as Record<string, unknown>;
    if (typeof block.type !== "string" || !VALID_BLOCK_TYPES.has(block.type)) {
      continue;
    }
    const next: Record<string, unknown> = { ...block };
    if (Array.isArray(block.children)) {
      next.children = sanitizeBlocks(block.children);
    }
    result.push(next);
  }
  return result;
}

function parseInitialContent(contentJson: string) {
  try {
    const parsed: unknown = JSON.parse(contentJson);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const sanitized = sanitizeBlocks(parsed);
      return sanitized.length > 0 ? sanitized : undefined;
    }
  } catch {
    // Fall back to empty document
  }
  return undefined;
}

export function NoteEditor({
  note,
  noteTags: initialNoteTags,
  allTags: initialAllTags,
  allNotes,
  backlinks,
}: NoteEditorProps) {
  const router = useRouter();
  const [title, setTitle] = useState(note.title);
  const [isPinned, setIsPinned] = useState(note.isPinned);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(false);

  const [assignedTags, setAssignedTags] = useState<Tag[]>(initialNoteTags);
  const [availableTags, setAvailableTags] = useState<Tag[]>(initialAllTags);
  const [showTagMenu, setShowTagMenu] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState(TAG_COLOR_PRESETS[0]);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestTitleRef = useRef(note.title);
  const latestContentRef = useRef(note.contentJson);
  const isDeleted = note.deletedAt !== null;

  useEffect(() => {
    const checkDark = () => setIsDark(document.documentElement.classList.contains("dark"));
    checkDark();
    const observer = new MutationObserver(checkDark);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const uploadFile = useCallback(
    async (file: File): Promise<string> => {
      const formData = new FormData();
      formData.append("noteId", note.id);
      formData.append("file", file);

      const response = await fetch("/api/files", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Tải ảnh lên thất bại.");
      }

      const data = (await response.json()) as { url: string };
      return data.url;
    },
    [note.id],
  );

  const initialContent = useMemo(
    () => parseInitialContent(note.contentJson),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [note.id],
  );

  const editor = useCreateBlockNote({
    schema: devnotesSchema,
    initialContent: initialContent as typeof devnotesSchema.PartialBlock[] | undefined,
    uploadFile,
  });

  const scheduleSave = useCallback(
    (nextTitle: string, nextContentJson: string) => {
      if (isDeleted) return;
      latestTitleRef.current = nextTitle;
      latestContentRef.current = nextContentJson;
      setSaveStatus("saving");
      setSaveError(null);

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }

      saveTimerRef.current = setTimeout(async () => {
        const result = await updateNoteAction({
          id: note.id,
          title: latestTitleRef.current,
          contentJson: latestContentRef.current,
        });
        if (!result.ok) {
          setSaveStatus("error");
          setSaveError(result.error);
        } else {
          setSaveStatus("saved");
        }
      }, 1000);
    },
    [isDeleted, note.id],
  );

  const customSlashMenuItems = useCallback(
    async (query: string): Promise<DefaultReactSuggestionItem[]> => {
      const defaults = getDefaultReactSlashMenuItems(editor);
      const insertBlock = (block: typeof devnotesSchema.PartialBlock) => {
        const currentBlock = editor.getTextCursorPosition().block;
        editor.insertBlocks([block], currentBlock, "after");
      };

      const extras: DefaultReactSuggestionItem[] = [
        {
          title: "Code Block (Shiki)",
          subtext: "Tô màu cú pháp nhiều ngôn ngữ + nút copy",
          group: "Kỹ thuật",
          icon: <Code2 className="h-4 w-4" />,
          aliases: ["code", "shiki", "snippet", "bash", "yaml", "docker"],
          onItemClick: () =>
            insertBlock({ type: "shikiCode", props: { language: "bash", code: "" } }),
        },
        {
          title: "Callout – Note",
          subtext: "Hộp ghi chú thông tin",
          group: "Callout",
          icon: <Info className="h-4 w-4 text-blue-500" />,
          aliases: ["callout", "note", "info"],
          onItemClick: () => insertBlock({ type: "callout", props: { variant: "note" } }),
        },
        {
          title: "Callout – Tip",
          subtext: "Mẹo hữu ích",
          group: "Callout",
          icon: <Lightbulb className="h-4 w-4 text-emerald-500" />,
          aliases: ["callout", "tip", "hint"],
          onItemClick: () => insertBlock({ type: "callout", props: { variant: "tip" } }),
        },
        {
          title: "Callout – Warning",
          subtext: "Cảnh báo quan trọng",
          group: "Callout",
          icon: <AlertTriangle className="h-4 w-4 text-amber-500" />,
          aliases: ["callout", "warning", "warn"],
          onItemClick: () => insertBlock({ type: "callout", props: { variant: "warning" } }),
        },
        {
          title: "Callout – Danger",
          subtext: "Nguy hiểm / Lưu ý nghiêm trọng",
          group: "Callout",
          icon: <Flame className="h-4 w-4 text-red-500" />,
          aliases: ["callout", "danger", "error"],
          onItemClick: () => insertBlock({ type: "callout", props: { variant: "danger" } }),
        },
        {
          title: "Mermaid Diagram",
          subtext: "Vẽ sơ đồ bằng code Mermaid",
          group: "Sơ đồ",
          icon: <GitBranch className="h-4 w-4" />,
          aliases: ["mermaid", "diagram", "flowchart", "sequence"],
          onItemClick: () => insertBlock({ type: "mermaid" }),
        },
      ];

      return filterSuggestionItems([...defaults, ...extras], query);
    },
    [editor],
  );

  const noteLinkMenuItems = useCallback(
    async (query: string): Promise<DefaultReactSuggestionItem[]> => {
      const normalized = query.trim().toLowerCase();
      return allNotes
        .filter(
          (item) =>
            item.id !== note.id &&
            (normalized.length === 0 || item.title.toLowerCase().includes(normalized)),
        )
        .slice(0, 12)
        .map((target) => ({
          title: target.title,
          subtext: "Liên kết tới ghi chú",
          group: "Liên kết ghi chú",
          icon: <FileText className="h-4 w-4" />,
          onItemClick: () => {
            editor.insertInlineContent([
              {
                type: "noteLink",
                props: {
                  noteId: target.id,
                  title: target.title,
                },
              },
              " ",
            ]);
          },
        }));
    },
    [allNotes, editor, note.id],
  );

  async function handleTogglePin() {
    const nextPinned = !isPinned;
    setIsPinned(nextPinned);
    const result = await togglePinNoteAction({ id: note.id, isPinned: nextPinned });
    if (!result.ok) {
      setIsPinned(!nextPinned);
    } else {
      router.refresh();
    }
  }

  async function handleSoftDelete() {
    const result = await softDeleteNoteAction({ id: note.id });
    if (result.ok) {
      router.push("/");
      router.refresh();
    }
  }

  async function handleRestore() {
    const result = await restoreNoteAction({ id: note.id });
    if (result.ok) {
      router.refresh();
    }
  }

  async function handleHardDelete() {
    if (!window.confirm("Xóa vĩnh viễn ghi chú này và toàn bộ ảnh đính kèm?")) {
      return;
    }
    const result = await hardDeleteNoteAction({ id: note.id });
    if (result.ok) {
      router.push("/");
      router.refresh();
    }
  }

  async function handleExportMarkdown() {
    const result = await exportNoteMarkdownAction({ noteId: note.id });
    if (!result.ok) return;
    const blob = new Blob([result.data.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = result.data.filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleAttachTag(tag: Tag) {
    if (assignedTags.some((t) => t.id === tag.id)) return;
    setAssignedTags((prev) => [...prev, tag]);
    await attachTagToNoteAction({ noteId: note.id, tagId: tag.id });
    router.refresh();
  }

  async function handleDetachTag(tagId: string) {
    setAssignedTags((prev) => prev.filter((t) => t.id !== tagId));
    await detachTagFromNoteAction({ noteId: note.id, tagId });
    router.refresh();
  }

  async function handleCreateAndAttachTag(e: React.FormEvent) {
    e.preventDefault();
    if (!newTagName.trim()) return;
    const res = await createTagAction({ name: newTagName.trim(), color: newTagColor });
    if (res.ok) {
      setAvailableTags((prev) => [...prev, res.data]);
      setAssignedTags((prev) => [...prev, res.data]);
      await attachTagToNoteAction({ noteId: note.id, tagId: res.data.id });
      setNewTagName("");
      router.refresh();
    }
  }

  const unassignedTags = availableTags.filter(
    (tag) => !assignedTags.some((assigned) => assigned.id === tag.id),
  );

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col px-4 py-6 sm:px-8">
      {isDeleted ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-900 dark:text-amber-200">
          <span>Ghi chú này đang nằm trong thùng rác.</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={handleRestore}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Khôi phục
            </Button>
            <Button size="sm" variant="destructive" onClick={handleHardDelete}>
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Xóa vĩnh viễn
            </Button>
          </div>
        </div>
      ) : null}

      {/* Top toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {saveStatus === "saving" ? (
            <span className="inline-flex items-center gap-1.5">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Đang lưu…
            </span>
          ) : saveStatus === "error" ? (
            <span className="inline-flex items-center gap-1.5 text-destructive">
              <AlertCircle className="h-3.5 w-3.5" />
              Lỗi: {saveError ?? "Không thể lưu"}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              Đã lưu
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {!isDeleted ? (
            <Button
              size="sm"
              variant={isPinned ? "secondary" : "ghost"}
              onClick={handleTogglePin}
              title={isPinned ? "Bỏ ghim" : "Ghim ghi chú"}
            >
              {isPinned ? (
                <PinOff className="h-4 w-4 text-primary" />
              ) : (
                <Pin className="h-4 w-4" />
              )}
            </Button>
          ) : null}

          <Button
            size="sm"
            variant="ghost"
            onClick={handleExportMarkdown}
            title="Xuất Markdown (.md)"
          >
            <Download className="h-4 w-4" />
          </Button>

          {!isDeleted ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={handleSoftDelete}
              title="Chuyển vào thùng rác"
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          ) : null}
        </div>
      </div>

      {/* Title input */}
      <input
        type="text"
        value={title}
        disabled={isDeleted}
        onChange={(e) => {
          const next = e.target.value;
          setTitle(next);
          scheduleSave(next, latestContentRef.current);
        }}
        placeholder="Tiêu đề ghi chú..."
        className="mb-3 w-full bg-transparent text-3xl font-bold tracking-tight text-foreground outline-none placeholder:text-muted-foreground/50 disabled:opacity-70"
      />

      {/* Tags bar */}
      <div className="relative mb-6 flex flex-wrap items-center gap-1.5">
        {assignedTags.map((tag) => (
          <span
            key={tag.id}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
            style={{ backgroundColor: tag.color }}
          >
            <span>#{tag.name}</span>
            {!isDeleted ? (
              <button
                type="button"
                aria-label={`Gỡ tag ${tag.name}`}
                onClick={() => handleDetachTag(tag.id)}
                className="rounded-full p-0.5 hover:bg-black/20"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            ) : null}
          </span>
        ))}

        {!isDeleted ? (
          <button
            type="button"
            onClick={() => setShowTagMenu((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-0.5 text-xs text-muted-foreground hover:border-foreground/40 hover:text-foreground"
          >
            <TagIcon className="h-3 w-3" />
            Thêm tag
          </button>
        ) : null}

        {showTagMenu ? (
          <div className="absolute left-0 top-8 z-30 w-64 rounded-lg border border-border bg-popover p-3 shadow-lg">
            <div className="mb-2 flex items-center justify-between text-xs font-medium">
              <span>Gắn tag</span>
              <button
                type="button"
                onClick={() => setShowTagMenu(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {unassignedTags.length > 0 ? (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {unassignedTags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => handleAttachTag(tag)}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-white opacity-90 hover:opacity-100"
                    style={{ backgroundColor: tag.color }}
                  >
                    <Plus className="h-2.5 w-2.5" />
                    {tag.name}
                  </button>
                ))}
              </div>
            ) : null}

            <form onSubmit={handleCreateAndAttachTag} className="space-y-2 border-t border-border pt-2">
              <input
                type="text"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="Tạo tag mới..."
                className="w-full rounded border border-input bg-background px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-ring"
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  {TAG_COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewTagColor(c)}
                      className={`h-4 w-4 rounded-full ${
                        newTagColor === c ? "ring-2 ring-foreground ring-offset-1" : ""
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <Button size="sm" type="submit" className="h-6 px-2 text-xs">
                  Tạo
                </Button>
              </div>
            </form>
          </div>
        ) : null}
      </div>

      {/* BlockNote Editor */}
      <div className="min-h-[420px] flex-1">
        <BlockNoteView
          editor={editor}
          editable={!isDeleted}
          theme={isDark ? "dark" : "light"}
          slashMenu={false}
          onChange={() => {
            const json = JSON.stringify(editor.document);
            scheduleSave(latestTitleRef.current, json);
          }}
        >
          <SuggestionMenuController
            triggerCharacter="/"
            getItems={customSlashMenuItems}
          />
          <SuggestionMenuController
            triggerCharacter="[["
            getItems={noteLinkMenuItems}
          />
        </BlockNoteView>
      </div>

      {/* Backlinks section */}
      <section className="mt-10 border-t border-border pt-6">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <Link2 className="h-4 w-4" />
          <span>Backlinks ({backlinks.length})</span>
        </div>
        {backlinks.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Chưa có ghi chú nào liên kết tới ghi chú này. Gõ <code className="rounded bg-muted px-1 py-0.5">[[</code> trong một ghi chú khác để tạo liên kết.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {backlinks.map((item) => (
              <Link
                key={item.id}
                href={`/notes/${item.id}`}
                className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm hover:border-primary/40 hover:bg-accent"
              >
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="truncate font-medium">{item.title}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
