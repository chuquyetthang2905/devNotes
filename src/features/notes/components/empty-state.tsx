"use client";

import { useRouter } from "next/navigation";
import { BookOpen, FilePlus2, Network } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createNoteAction } from "@/features/notes/actions";

export function EmptyNotesHome({ totalNotes }: { totalNotes: number }) {
  const router = useRouter();

  async function handleCreate() {
    const res = await createNoteAction({});
    if (res.ok) {
      router.push(`/notes/${res.data.id}`);
      router.refresh();
    }
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <BookOpen className="h-6 w-6" />
      </div>
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Chào mừng đến với DevNotes</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          {totalNotes > 0
            ? `Bạn hiện có ${totalNotes} ghi chú. Chọn một ghi chú ở thanh bên, bấm Ctrl+K để tìm nhanh, hoặc tạo ghi chú mới.`
            : "Kho ghi chú của bạn đang trống. Bắt đầu bằng cách tạo ghi chú kỹ thuật đầu tiên."}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button onClick={handleCreate}>
          <FilePlus2 className="mr-1.5 h-4 w-4" />
          Tạo ghi chú mới
        </Button>
        <Button variant="outline" onClick={() => router.push("/graph")}>
          <Network className="mr-1.5 h-4 w-4" />
          Bản đồ kiến thức
        </Button>
      </div>
    </div>
  );
}
