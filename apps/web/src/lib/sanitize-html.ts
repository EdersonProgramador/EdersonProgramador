import DOMPurify from "dompurify";

/**
 * Sanitiza HTML vindo da API (aulas, bônus, páginas de lançamento, exportações)
 * antes de qualquer injeção no DOM.
 *
 * Mantém a formatação legítima (links, imagens, listas, tabelas, classes e
 * estilos inline) e remove scripts, handlers de evento, URLs `javascript:` e
 * elementos capazes de executar código ou capturar dados (formulários, iframes,
 * objetos embutidos). Links externos abertos em nova aba ganham
 * `rel="noopener noreferrer"`.
 */
let hookInstalled = false;

function installHook(): void {
  if (hookInstalled) return;
  hookInstalled = true;
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "A" && node.getAttribute("target") === "_blank") {
      node.setAttribute("rel", "noopener noreferrer");
    }
  });
}

export function sanitizeHtml(html: string | null | undefined): string {
  if (!html) return "";
  installHook();
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: [
      "script",
      "style",
      "iframe",
      "object",
      "embed",
      "form",
      "input",
      "button",
      "textarea",
      "select",
      "option",
      "link",
      "meta",
      "base",
      "title",
      "noscript",
      "template",
      "svg",
      "math"
    ],
    FORBID_ATTR: ["formaction", "xlink:href", "ping"],
    ALLOW_DATA_ATTR: false
  });
}
