import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
/** Registra todas as linguagens built-in (Python, Go, Rust, C#, PHP, etc.). */
/** Use o subpath export do pacote (não `esm/vs/...` — quebra o build com exports do monaco-editor ≥0.57). */
import "monaco-editor/basic-languages/monaco.contribution.js";
import { defineDraculaTheme } from "./draculaTheme";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import JsonWorker from "monaco-editor/language/json/json.worker?worker";
import CssWorker from "monaco-editor/language/css/css.worker?worker";
import HtmlWorker from "monaco-editor/language/html/html.worker?worker";
import TsWorker from "monaco-editor/language/typescript/ts.worker?worker";

let configured = false;

/** Usa o pacote local em vez do CDN padrão (evita editor preso em “Carregando…”). */
export function setupMonaco(): void {
  if (configured || typeof window === "undefined") return;
  configured = true;
  (globalThis as typeof globalThis & { MonacoEnvironment?: { getWorker: (moduleId: string, label: string) => Worker } }).MonacoEnvironment = {
    getWorker(_moduleId, label) {
      if (label === "json") return new JsonWorker();
      if (["css", "scss", "less"].includes(label)) return new CssWorker();
      if (["html", "handlebars", "razor"].includes(label)) return new HtmlWorker();
      if (label === "typescript" || label === "javascript") return new TsWorker();
      return new EditorWorker();
    }
  };
  loader.config({ monaco });
  defineDraculaTheme();
}
