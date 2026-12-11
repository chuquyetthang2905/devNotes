"use client";

import {
  BlockNoteSchema,
  defaultBlockSpecs,
  defaultInlineContentSpecs,
} from "@blocknote/core";
import { CalloutBlock } from "./blocks/callout-block";
import { MermaidBlock } from "./blocks/mermaid-block";
import { NoteLinkInline } from "./blocks/note-link-inline";
import { ShikiCodeBlock } from "./blocks/shiki-code-block";

export const devnotesSchema = BlockNoteSchema.create({
  blockSpecs: {
    ...defaultBlockSpecs,
    callout: CalloutBlock(),
    shikiCode: ShikiCodeBlock(),
    mermaid: MermaidBlock(),
  },
  inlineContentSpecs: {
    ...defaultInlineContentSpecs,
    noteLink: NoteLinkInline,
  },
});

export type DevNotesEditor = typeof devnotesSchema.BlockNoteEditor;
