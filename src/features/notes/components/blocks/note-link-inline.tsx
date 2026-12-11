"use client";

import Link from "next/link";
import { createReactInlineContentSpec } from "@blocknote/react";
import { FileText } from "lucide-react";

export const NoteLinkInline = createReactInlineContentSpec(
  {
    type: "noteLink",
    propSchema: {
      noteId: {
        default: "",
      },
      title: {
        default: "Ghi chú",
      },
    },
    content: "none",
  },
  {
    render: (props) => {
      const { noteId, title } = props.inlineContent.props;
      return (
        <Link
          href={`/notes/${noteId}`}
          contentEditable={false}
          className="mx-0.5 inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-0.5 text-sm font-medium text-primary underline-offset-2 hover:bg-primary/20 hover:underline"
        >
          <FileText className="h-3 w-3 shrink-0" />
          <span>{title}</span>
        </Link>
      );
    },
  },
);
