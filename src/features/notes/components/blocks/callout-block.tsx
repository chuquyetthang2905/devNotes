"use client";

import { createReactBlockSpec } from "@blocknote/react";
import { AlertTriangle, Flame, Info, Lightbulb } from "lucide-react";

const CALLOUT_STYLES = {
  note: {
    label: "Note",
    icon: Info,
    container:
      "border-blue-500/40 bg-blue-50/70 text-blue-950 dark:border-blue-400/40 dark:bg-blue-950/40 dark:text-blue-100",
    iconColor: "text-blue-600 dark:text-blue-400",
  },
  tip: {
    label: "Tip",
    icon: Lightbulb,
    container:
      "border-emerald-500/40 bg-emerald-50/70 text-emerald-950 dark:border-emerald-400/40 dark:bg-emerald-950/40 dark:text-emerald-100",
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
  warning: {
    label: "Warning",
    icon: AlertTriangle,
    container:
      "border-amber-500/40 bg-amber-50/70 text-amber-950 dark:border-amber-400/40 dark:bg-amber-950/40 dark:text-amber-100",
    iconColor: "text-amber-600 dark:text-amber-400",
  },
  danger: {
    label: "Danger",
    icon: Flame,
    container:
      "border-red-500/40 bg-red-50/70 text-red-950 dark:border-red-400/40 dark:bg-red-950/40 dark:text-red-100",
    iconColor: "text-red-600 dark:text-red-400",
  },
} as const;

type CalloutVariant = keyof typeof CALLOUT_STYLES;

export const CalloutBlock = createReactBlockSpec(
  {
    type: "callout",
    propSchema: {
      variant: {
        default: "note",
        values: ["note", "tip", "warning", "danger"] as const,
      },
    },
    content: "inline",
  },
  {
    render: (props) => {
      const variant = (props.block.props.variant as CalloutVariant) || "note";
      const style = CALLOUT_STYLES[variant] ?? CALLOUT_STYLES.note;
      const Icon = style.icon;

      return (
        <div
          className={`my-1 flex w-full items-start gap-3 rounded-lg border-l-4 px-3.5 py-2.5 ${style.container}`}
          data-callout-variant={variant}
        >
          <div className="mt-0.5 flex flex-col items-center gap-1 select-none" contentEditable={false}>
            <Icon className={`h-4 w-4 shrink-0 ${style.iconColor}`} />
            <select
              aria-label="Callout type"
              value={variant}
              onChange={(e) => {
                props.editor.updateBlock(props.block, {
                  type: "callout",
                  props: { variant: e.target.value as CalloutVariant },
                });
              }}
              className="cursor-pointer rounded bg-transparent text-[10px] font-semibold uppercase tracking-wide opacity-75 outline-none hover:opacity-100"
            >
              <option value="note">Note</option>
              <option value="tip">Tip</option>
              <option value="warning">Warn</option>
              <option value="danger">Danger</option>
            </select>
          </div>
          <div className="min-w-0 flex-1 leading-relaxed" ref={props.contentRef} />
        </div>
      );
    },
  },
);
