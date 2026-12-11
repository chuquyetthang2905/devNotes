"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Download,
  FilePlus2,
  FileText,
  FolderPlus,
  LogOut,
  Menu,
  Moon,
  Network,
  Pin,
  RotateCcw,
  Search,
  Sun,
  Tag as TagIcon,
  Trash2,
  X,
} from "lucide-react";
import { type Folder, type Tag } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/features/auth/actions";
import { createFolderAction } from "@/features/folders/actions";
import { FolderTree } from "@/features/folders/components/folder-tree";
import {
  createNoteAction,
  hardDeleteNoteAction,
  restoreNoteAction,
} from "@/features/notes/actions";
import { type NoteSummary } from "@/features/notes/repository";
import { CommandPalette } from "@/features/search/components/command-palette";

interface AppShellProps {
  username: string;
  folders: Folder[];
  activeNotes: NoteSummary[];
  trashedNotes: NoteSummary[];
  tags: Tag[];
  noteTagMappings: Array<{ noteId: string; tagId: string }>;
  children: React.ReactNode;
}

export function AppShell({
  username,
  folders,
  activeNotes,
  trashedNotes,
  tags,
  noteTagMappings,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const [showTrash, setShowTrash] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const activeNoteId = pathname.startsWith("/notes/") ? pathname.split("/")[2] : undefined;

  useEffect(() => {
    const saved = localStorage.getItem("devnotes-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const nextDark = saved ? saved === "dark" : prefersDark;
    document.documentElement.classList.toggle("dark", nextDark);
    const frame = requestAnimationFrame(() => {
      setIsDark(nextDark);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  function toggleTheme() {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("devnotes-theme", next ? "dark" : "light");
  }

  async function handleCreateNote() {
    const res = await createNoteAction({});
    if (res.ok) {
      setDrawerOpen(false);
      router.push(`/notes/${res.data.id}`);
      router.refresh();
    }
  }

  async function handleCreateRootFolder() {
    const name = window.prompt("Tên thư mục mới:");
    if (!name || !name.trim()) return;
    const res = await createFolderAction({ name: name.trim(), parentId: null });
    if (res.ok) {
      router.refresh();
    } else {
      window.alert(res.error);
    }
  }

  async function handleRestore(id: string) {
    await restoreNoteAction({ id });
    router.refresh();
  }

  async function handleHardDelete(id: string) {
    if (!window.confirm("Xóa vĩnh viễn ghi chú này?")) return;
    await hardDeleteNoteAction({ id });
    if (activeNoteId === id) {
      router.push("/");
    }
    router.refresh();
  }

  const pinnedNotes = activeNotes.filter((n) => n.isPinned);

  const filteredNotes = selectedTagId
    ? activeNotes.filter((n) =>
        noteTagMappings.some((m) => m.noteId === n.id && m.tagId === selectedTagId),
      )
    : activeNotes;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-3 py-3">
        <Link
          href="/"
          onClick={() => setDrawerOpen(false)}
          className="flex items-center gap-2 font-semibold tracking-tight"
        >
          <BookOpen className="h-4 w-4 text-primary" />
          <span>DevNotes</span>
        </Link>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? "Chế độ sáng" : "Chế độ tối"}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Quick actions */}
      <div className="space-y-1.5 border-b border-border p-3">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex w-full items-center justify-between rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" />
            Tìm kiếm nhanh...
          </span>
          <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">Ctrl K</kbd>
        </button>
        <div className="flex gap-1.5">
          <Button size="sm" className="flex-1" onClick={handleCreateNote}>
            <FilePlus2 className="mr-1.5 h-3.5 w-3.5" />
            Ghi chú mới
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleCreateRootFolder}
            title="Tạo thư mục mới"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Scrollable tree & filters */}
      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        {pinnedNotes.length > 0 && !selectedTagId ? (
          <div>
            <div className="mb-1 flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Pin className="h-3 w-3" />
              Đã ghim
            </div>
            <div className="space-y-0.5">
              {pinnedNotes.map((note) => (
                <Link
                  key={note.id}
                  href={`/notes/${note.id}`}
                  onClick={() => setDrawerOpen(false)}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-sm ${
                    activeNoteId === note.id
                      ? "bg-primary/10 font-medium text-primary"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{note.title}</span>
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        <div>
          <div className="mb-1 flex items-center justify-between px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>{selectedTagId ? "Ghi chú theo tag" : "Thư mục & Ghi chú"}</span>
            {selectedTagId ? (
              <button
                type="button"
                onClick={() => setSelectedTagId(null)}
                className="text-[10px] font-normal normal-case text-primary hover:underline"
              >
                Bỏ lọc
              </button>
            ) : null}
          </div>

          {selectedTagId ? (
            <div className="space-y-0.5">
              {filteredNotes.length === 0 ? (
                <p className="px-2 py-1 text-xs text-muted-foreground">Không có ghi chú nào.</p>
              ) : (
                filteredNotes.map((note) => (
                  <Link
                    key={note.id}
                    href={`/notes/${note.id}`}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-sm ${
                      activeNoteId === note.id
                        ? "bg-primary/10 font-medium text-primary"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground"
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{note.title}</span>
                  </Link>
                ))
              )}
            </div>
          ) : (
            <FolderTree
              folders={folders}
              notes={activeNotes}
              activeNoteId={activeNoteId}
              onSelectNote={() => setDrawerOpen(false)}
            />
          )}
        </div>

        {/* Tags */}
        {tags.length > 0 ? (
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <TagIcon className="h-3 w-3" />
              Tags
            </div>
            <div className="flex flex-wrap gap-1 px-1">
              {tags.map((tag) => {
                const active = selectedTagId === tag.id;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => setSelectedTagId(active ? null : tag.id)}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium text-white transition-opacity ${
                      active ? "ring-2 ring-foreground ring-offset-1" : "opacity-85 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: tag.color }}
                  >
                    #{tag.name}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Trash */}
        <div>
          <button
            type="button"
            onClick={() => setShowTrash((v) => !v)}
            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <span className="flex items-center gap-1.5">
              <Trash2 className="h-3.5 w-3.5" />
              Thùng rác ({trashedNotes.length})
            </span>
          </button>

          {showTrash ? (
            <div className="mt-1 space-y-1 pl-2">
              {trashedNotes.length === 0 ? (
                <p className="px-2 py-1 text-xs text-muted-foreground">Thùng rác trống.</p>
              ) : (
                trashedNotes.map((note) => (
                  <div
                    key={note.id}
                    className="flex items-center justify-between gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent"
                  >
                    <Link
                      href={`/notes/${note.id}`}
                      onClick={() => setDrawerOpen(false)}
                      className="truncate hover:text-foreground"
                    >
                      {note.title}
                    </Link>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        title="Khôi phục"
                        onClick={() => handleRestore(note.id)}
                        className="rounded p-1 hover:bg-background hover:text-foreground"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        title="Xóa vĩnh viễn"
                        onClick={() => handleHardDelete(note.id)}
                        className="rounded p-1 hover:bg-background hover:text-destructive"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* Footer navigation */}
      <div className="space-y-1 border-t border-border p-3 text-xs">
        <Link
          href="/graph"
          onClick={() => setDrawerOpen(false)}
          className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${
            pathname === "/graph"
              ? "bg-primary/10 font-medium text-primary"
              : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          <Network className="h-4 w-4" />
          <span>Bản đồ kiến thức</span>
        </Link>
        <a
          href="/api/export"
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Download className="h-4 w-4" />
          <span>Xuất toàn bộ (.zip)</span>
        </a>
        <div className="flex items-center justify-between pt-1 text-muted-foreground">
          <span className="truncate px-2 font-medium">{username}</span>
          <form action={logoutAction}>
            <button
              type="submit"
              title="Đăng xuất"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-muted-foreground hover:bg-accent hover:text-destructive"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Thoát</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="hidden w-72 shrink-0 border-r border-border md:block">{sidebarContent}</aside>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-40 flex bg-black/40 md:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="h-full w-72 max-w-[85vw] border-r border-border shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Mobile top bar */}
        <header className="flex items-center justify-between border-b border-border px-3 py-2 md:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent"
            aria-label="Mở menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold">DevNotes</span>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent"
            aria-label="Tìm kiếm"
          >
            <Search className="h-5 w-5" />
          </button>
        </header>

        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>

      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
