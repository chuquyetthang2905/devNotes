"use client";

import dynamic from "next/dynamic";
import { type NoteEditorProps } from "./note-editor";

const NoteEditorClient = dynamic(() => import("./note-editor").then((m) => m.NoteEditor), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center p-8 text-sm text-muted-foreground">
      Đang tải trình soạn thảo...
    </div>
  ),
});

export function NoteEditorLoader(props: NoteEditorProps) {
  return <NoteEditorClient {...props} />;
}
