"use client";

import { createHighlighter, type Highlighter } from "shiki";

export const SHIKI_LANGUAGES = [
  "bash",
  "shell",
  "yaml",
  "json",
  "dockerfile",
  "nginx",
  "ini",
  "toml",
  "sql",
  "javascript",
  "typescript",
  "python",
  "go",
  "php",
  "html",
  "css",
  "diff",
  "plaintext",
] as const;

export type ShikiLanguage = (typeof SHIKI_LANGUAGES)[number];

let highlighterPromise: Promise<Highlighter> | null = null;

export function getShikiHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: ["github-light", "github-dark"],
      langs: [...SHIKI_LANGUAGES.filter((l) => l !== "plaintext")],
    });
  }
  return highlighterPromise;
}

export async function highlightCode(
  code: string,
  lang: string,
  isDark: boolean,
): Promise<string> {
  const highlighter = await getShikiHighlighter();
  const normalized = SHIKI_LANGUAGES.includes(lang as ShikiLanguage) ? lang : "plaintext";
  return highlighter.codeToHtml(code, {
    lang: normalized === "plaintext" ? "text" : normalized,
    theme: isDark ? "github-dark" : "github-light",
  });
}
