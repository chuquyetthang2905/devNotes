"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Download, FilePlus2, FileText, Loader2, Network, Search, X } from "lucide-react";
import { createNoteAction } from "@/features/notes/actions";
import { searchNotesAction } from "@/features/search/actions";
import { type SearchHit } from "@/features/search/repository";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function HighlightedSnippet({ text }: { text: string }) {
  const parts = text.split(/(\[\[HIGHLIGHT\]\].*?\[\[\/HIGHLIGHT\]\])/g);
  return (
    <span className="line-clamp-2 text-xs text-muted-foreground">
      {parts.map((part, idx) => {
        if (part.startsWith("[[HIGHLIGHT]]") && part.endsWith("[[/HIGHLIGHT]]")) {
          const inner = part.slice("[[HIGHLIGHT]]".length, -"[[/HIGHLIGHT]]".length);
          return (
            <mark
              key={idx}
              className="rounded bg-amber-300/60 px-0.5 text-foreground dark:bg-amber-500/40"
            >
              {inner}
            </mark>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </span>
  );
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function closePalette() {
    if (timerRef.current) clearTimeout(timerRef.current);
    setQuery("");
    setHits([]);
    setLoading(false);
    onOpenChange(false);
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) {
          if (timerRef.current) clearTimeout(timerRef.current);
          setQuery("");
          setHits([]);
          setLoading(false);
          onOpenChange(false);
        } else {
          onOpenChange(true);
        }
      } else if (e.key === "Escape" && open) {
        if (timerRef.current) clearTimeout(timerRef.current);
        setQuery("");
        setHits([]);
        setLoading(false);
        onOpenChange(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    if (timerRef.current) clearTimeout(timerRef.current);

    if (!nextQuery.trim()) {
      setHits([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    timerRef.current = setTimeout(async () => {
      const res = await searchNotesAction({ query: nextQuery.trim(), limit: 20 });
      if (res.ok) {
        setHits(res.data);
      } else {
        setHits([]);
      }
      setLoading(false);
    }, 200);
  }

  async function handleCreateNote() {
    const title = query.trim() || "Ghi chú mới";
    closePalette();
    const res = await createNoteAction({ title });
    if (res.ok) {
      router.push(`/notes/${res.data.id}`);
      router.refresh();
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[12vh] backdrop-blur-xs"
      onClick={closePalette}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Command shouldFilter={false} className="flex flex-col">
          <div className="flex items-center border-b border-border px-3">
            <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
            <Command.Input
              autoFocus
              value={query}
              onValueChange={handleQueryChange}
              placeholder="Tìm kiếm ghi chú theo tiêu đề, nội dung, code..."
              className="flex h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {loading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-muted-foreground" />
            ) : null}
            <button
              type="button"
              onClick={closePalette}
              className="rounded p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <Command.List className="max-h-[380px] overflow-y-auto p-2">
            {query.trim().length > 0 && !loading && hits.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">
                Không tìm thấy ghi chú nào khớp với &ldquo;{query}&rdquo;.
              </div>
            ) : null}

            {hits.length > 0 ? (
              <Command.Group
                heading="Kết quả tìm kiếm"
                className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground"
              >
                {hits.map((hit) => (
                  <Command.Item
                    key={hit.noteId}
                    value={hit.noteId}
                    onSelect={() => {
                      onOpenChange(false);
                      router.push(`/notes/${hit.noteId}`);
                    }}
                    className="flex cursor-pointer flex-col gap-1 rounded-md px-2.5 py-2 text-sm aria-selected:bg-accent"
                  >
                    <div className="flex items-center gap-2 font-medium">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-primary" />
                      <span className="truncate">{hit.title}</span>
                    </div>
                    {hit.snippet ? <HighlightedSnippet text={hit.snippet} /> : null}
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}

            <Command.Group
              heading="Lệnh nhanh"
              className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground"
            >
              <Command.Item
                value="create-note"
                onSelect={handleCreateNote}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm aria-selected:bg-accent"
              >
                <FilePlus2 className="h-4 w-4 text-primary" />
                <span>
                  Tạo ghi chú mới{query.trim() ? `: "${query.trim()}"` : ""}
                </span>
              </Command.Item>
              <Command.Item
                value="open-graph"
                onSelect={() => {
                  onOpenChange(false);
                  router.push("/graph");
                }}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm aria-selected:bg-accent"
              >
                <Network className="h-4 w-4 text-muted-foreground" />
                <span>Mở bản đồ kiến thức (/graph)</span>
              </Command.Item>
              <Command.Item
                value="export-zip"
                onSelect={() => {
                  closePalette();
                  const anchor = document.createElement("a");
                  anchor.href = "/api/export";
                  anchor.download = "";
                  anchor.click();
                }}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm aria-selected:bg-accent"
              >
                <Download className="h-4 w-4 text-muted-foreground" />
                <span>Xuất toàn bộ ghi chú (.zip)</span>
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
