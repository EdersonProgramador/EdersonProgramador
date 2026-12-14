import xss from "xss";

/**
 * Sanitiza HTML vindo da API antes de injetar no DOM do CRM.
 * Usa a lib `xss` (já dependência do CRM) com allowlist explícita:
 * mantém formatação de aula (links, imagens, listas, tabelas, classes e
 * estilos inline) e remove scripts, handlers de evento e URLs perigosas
 * (`javascript:`, `data:text/html` etc. são filtradas pela lib).
 */
const WHITE_LIST: Record<string, string[]> = {
  a: ["href", "title", "target", "rel", "class"],
  abbr: ["title", "class"],
  b: ["class"],
  blockquote: ["cite", "class"],
  br: [],
  caption: ["class"],
  cite: ["class"],
  code: ["class"],
  dd: ["class"],
  del: ["class"],
  details: ["class"],
  div: ["class", "style"],
  dl: ["class"],
  dt: ["class"],
  em: ["class"],
  figcaption: ["class"],
  figure: ["class"],
  h1: ["class"],
  h2: ["class"],
  h3: ["class"],
  h4: ["class"],
  h5: ["class"],
  h6: ["class"],
  hr: ["class"],
  i: ["class"],
  img: ["src", "alt", "title", "width", "height", "class", "style", "loading"],
  ins: ["class"],
  kbd: ["class"],
  li: ["class"],
  mark: ["class"],
  ol: ["class", "start"],
  p: ["class", "style"],
  pre: ["class"],
  q: ["cite", "class"],
  s: ["class"],
  small: ["class"],
  span: ["class", "style"],
  strong: ["class"],
  sub: ["class"],
  summary: ["class"],
  sup: ["class"],
  table: ["class"],
  tbody: ["class"],
  td: ["class", "colspan", "rowspan"],
  tfoot: ["class"],
  th: ["class", "colspan", "rowspan"],
  thead: ["class"],
  tr: ["class"],
  u: ["class"],
  ul: ["class"]
};

export function sanitizeHtml(html: string | null | undefined): string {
  if (!html) return "";
  return xss(html, {
    whiteList: WHITE_LIST,
    stripIgnoreTag: true,
    stripIgnoreTagBody: ["script", "style", "iframe", "object", "embed", "form", "noscript", "template"],
    onTagAttr: (tag, name, value) => {
      // Link em nova aba sempre sem acesso ao window.opener.
      if (tag === "a" && name === "target" && value === "_blank") {
        return 'target="_blank" rel="noopener noreferrer"';
      }
      return undefined;
    }
  });
}
