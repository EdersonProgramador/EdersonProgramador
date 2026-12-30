import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Espelha apps/web/dist → ./dist na raiz (outputDirectory da Vercel na raiz do repo). */
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const webDist = resolve(repoRoot, "apps/web/dist");
const rootDist = resolve(repoRoot, "dist");

if (!existsSync(webDist)) {
  console.error("vercel-postbuild: apps/web/dist não encontrado.");
  process.exit(1);
}

/**
 * Assets binários versionados como base64 (o push pelo conector GitHub só
 * aceita arquivos UTF-8, sem binário). Ficam fora de public/ para o .b64 não
 * ir ao dist público; aqui são decodificados para o dist após a cópia.
 * Qualquer falha de leitura/decode/validação quebra o build: nunca publicar
 * a página sem o vídeo.
 */
const BINARY_ASSETS = [
  {
    // Em partes porque o request do conector GitHub tem limite de tamanho
    // (um .b64 único de 5,3 MB retornou HTTP 413).
    partsDir: "apps/web/assets/ia-no-trabalho-vsl",
    partsPrefix: "vsl.mp4.b64.part",
    expectedParts: 2,
    dest: "ia-no-trabalho/vsl.mp4",
    // MP4: caixa "ftyp" nos bytes 4-8.
    isValid: (buf) => buf.length > 8 && buf.toString("ascii", 4, 8) === "ftyp"
  },
  {
    source: "apps/web/assets/ia-no-trabalho-vsl/vsl-poster.jpg.b64",
    dest: "ia-no-trabalho/vsl-poster.jpg",
    // JPEG: SOI FF D8 FF.
    isValid: (buf) => buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
  }
];

function assetSources({ source, partsDir, partsPrefix, expectedParts }) {
  if (source) return [source];
  let parts = [];
  try {
    parts = readdirSync(resolve(repoRoot, partsDir))
      .filter((name) => name.startsWith(partsPrefix))
      .sort();
  } catch {
    parts = [];
  }
  // Partes sequenciais part01..partNN, sem buraco: buraco = vídeo truncado.
  const expected = parts.map((_, i) => `${partsPrefix}${String(i + 1).padStart(2, "0")}`);
  if (parts.length !== expectedParts || parts.join() !== expected.join()) {
    console.error(`vercel-postbuild: partes base64 ausentes/fora de sequência em ${partsDir}`);
    process.exit(1);
  }
  return parts.map((name) => `${partsDir}/${name}`);
}

function decodeAsset(asset) {
  const sources = assetSources(asset);
  const source = sources.join(" + ");
  let raw = "";
  for (const part of sources) {
    try {
      raw += readFileSync(resolve(repoRoot, part), "utf8");
    } catch {
      console.error(`vercel-postbuild: asset base64 não encontrado: ${part}`);
      process.exit(1);
    }
  }
  const compact = raw.replace(/\s+/g, "");
  if (!compact || compact.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) {
    console.error(`vercel-postbuild: base64 inválido em ${source}`);
    process.exit(1);
  }
  const buf = Buffer.from(compact, "base64");
  // Round-trip: garante que o decode reproduz exatamente o base64 versionado.
  if (buf.toString("base64") !== compact || !asset.isValid(buf)) {
    console.error(`vercel-postbuild: decode/validação falhou para ${source}`);
    process.exit(1);
  }
  return buf;
}

// Decodifica e valida tudo ANTES de mexer no dist: falha aqui não apaga o
// dist anterior nem publica página sem vídeo.
const decoded = BINARY_ASSETS.map((asset) => ({ ...asset, buf: decodeAsset(asset) }));

rmSync(rootDist, { recursive: true, force: true });
cpSync(webDist, rootDist, { recursive: true });

for (const { dest, buf } of decoded) {
  for (const base of [rootDist, webDist]) {
    const target = resolve(base, dest);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, buf);
  }
  console.log(`vercel-postbuild: ${dest} decodificado (${buf.length} bytes).`);
}


/**
 * Blog (/blog, /blog/<slug>) e /sobre: páginas estáticas geradas a partir
 * de apps/web/src/pages/blog/articles.json, com title/description/canonical/
 * Open Graph/JSON-LD próprios e o texto do artigo no HTML — é o que o
 * crawler do Google/AdSense lê sem executar JavaScript. O React assume a
 * página no navegador (mesmo conteúdo, com o visual completo).
 * Novo artigo = novo objeto no JSON; nada mais precisa mudar aqui.
 * Também gera sitemap.xml e robots.txt.
 */
const SITE = "https://www.edersonprogramador.com.br";
const esc = (t) =>
  String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function staticPage(template, { title, description, path, type = "website", jsonLd, bodyHtml }) {
  const url = `${SITE}${path}`;
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${esc(description)}$2`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
    .replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, `$1${esc(description)}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<meta property="og:type" content=")[^"]*(")/, `$1${type}$2`)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
    .replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/, `$1${esc(description)}$2`);
  if (jsonLd) {
    html = html.replace(
      "</head>",
      `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>\n  </head>`
    );
  }
  return html.replace('<div id="root"></div>', `<div id="root">${bodyHtml}</div>`);
}

function articleBody(a) {
  const sections = a.sections
    .map((sec) => {
      const ps = sec.p.map((t) => `<p>${esc(t)}</p>`).join("");
      const list = sec.list
        ? `<ul>${sec.list.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`
        : "";
      return `<h2>${esc(sec.h)}</h2>${ps}${list}`;
    })
    .join("");
  return (
    `<main><nav><a href="/blog">Blog</a> · <a href="/sobre">Sobre</a> · ` +
    `<a href="/links">Produtos</a></nav><article><p>${esc(a.category)}</p>` +
    `<h1>${esc(a.title)}</h1><p>Por <a href="/sobre">Ederson Almeida</a> · ` +
    `<time datetime="${a.date}">${a.date}</time> · ${a.readingMinutes} min de leitura</p>` +
    a.intro.map((t) => `<p>${esc(t)}</p>`).join("") +
    (a.youtubeId
      ? `<figure><iframe src="https://www.youtube-nocookie.com/embed/${esc(a.youtubeId)}" ` +
        `title="Vídeo: ${esc(a.title)}" loading="lazy" allowfullscreen ` +
        `referrerpolicy="strict-origin-when-cross-origin"></iframe>` +
        `<figcaption>Prefere assistir? O mesmo tema em vídeo no canal ` +
        `<a href="https://youtu.be/${esc(a.youtubeId)}">@edersonalmeidaoficial</a>.</figcaption></figure>`
      : "") +
    sections +
    `<p>${esc(a.cta.text)} <a href="${esc(a.cta.href)}">${esc(a.cta.label)}</a></p></article>` +
    `<footer><a href="/privacidade">Política de Privacidade</a></footer></main>`
  );
}

function generateBlog() {
  const articles = JSON.parse(
    readFileSync(resolve(repoRoot, "apps/web/src/pages/blog/articles.json"), "utf8")
  );
  const template = readFileSync(resolve(webDist, "index.html"), "utf8");
  const pages = [
    {
      dest: "blog/index.html",
      title: "Blog — IA para pequenos negócios | Ederson Almeida",
      description:
        "Artigos práticos de inteligência artificial para pequenos comércios: Google, WhatsApp Business, prompts, lançamento de produtos e presença digital sem promessa milagrosa.",
      path: "/blog",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Blog",
        name: "Blog — IA para pequenos negócios",
        url: `${SITE}/blog`,
        author: { "@type": "Person", name: "Ederson Almeida" },
        publisher: { "@type": "Organization", name: "Ederson Almeida — Agência de IA" }
      },
      bodyHtml:
        `<main><h1>Blog — IA para pequenos negócios</h1><ul>` +
        articles
          .map(
            (a) =>
              `<li><a href="/blog/${a.slug}">${esc(a.title)}</a> — ${esc(a.description)}</li>`
          )
          .join("") +
        `</ul><footer><a href="/sobre">Sobre</a> · <a href="/links">Produtos</a> · ` +
        `<a href="/privacidade">Política de Privacidade</a></footer></main>`
    },
    {
      dest: "sobre/index.html",
      title: "Sobre — Ederson Almeida, Agência de IA",
      description:
        "Quem é Ederson Almeida: agência de IA para pequenos negócios em Ananindeua/Belém, autor de IA no Balcão. Google, WhatsApp Business, conteúdo e lançamento de produtos.",
      path: "/sobre",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Person",
        name: "Ederson Almeida",
        jobTitle: "Fundador da Ederson Almeida — Agência de IA",
        url: `${SITE}/sobre`
      },
      bodyHtml:
        `<main><h1>Ederson Almeida — Agência de IA</h1>` +
        `<p>Eu ajudo pequenos comércios a parar de perder cliente por falta de presença ` +
        `digital: perfil no Google organizado, WhatsApp Business com catálogo, página de ` +
        `link, conteúdo com inteligência artificial e lançamento de produtos.</p>` +
        `<p>Sou de Ananindeua, na região metropolitana de Belém (Pará), desenvolvedor e ` +
        `autor do livro IA no Balcão. Contato: WhatsApp (91) 98453-3302.</p>` +
        `<p><a href="/blog">Blog</a> · <a href="/links">Produtos</a> · ` +
        `<a href="/privacidade">Política de Privacidade</a></p></main>`
    },
    ...articles.map((a) => ({
      dest: `blog/${a.slug}/index.html`,
      title: `${a.title} | Blog Ederson Almeida`,
      description: a.description,
      path: `/blog/${a.slug}`,
      type: "article",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: a.title,
        description: a.description,
        datePublished: a.date,
        author: { "@type": "Person", name: "Ederson Almeida", url: `${SITE}/sobre` },
        publisher: { "@type": "Organization", name: "Ederson Almeida — Agência de IA" },
        mainEntityOfPage: `${SITE}/blog/${a.slug}`,
        ...(a.youtubeId
          ? {
              video: {
                "@type": "VideoObject",
                name: a.title,
                description: a.description,
                thumbnailUrl: `https://i.ytimg.com/vi/${a.youtubeId}/hqdefault.jpg`,
                uploadDate: a.date,
                embedUrl: `https://www.youtube-nocookie.com/embed/${a.youtubeId}`,
                contentUrl: `https://youtu.be/${a.youtubeId}`
              }
            }
          : {})
      },
      bodyHtml: articleBody(a)
    }))
  ];

  for (const page of pages) {
    const html = staticPage(template, page);
    for (const base of [rootDist, webDist]) {
      const target = resolve(base, page.dest);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, html);
    }
  }

  const urls = [
    "/",
    "/links",
    "/blog",
    "/sobre",
    "/lancamento",
    "/ia-no-trabalho",
    "/privacidade",
    ...articles.map((a) => `/blog/${a.slug}`)
  ];
  const sitemap =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join("\n") +
    `\n</urlset>\n`;
  const robots =
    `User-agent: *\nAllow: /\nDisallow: /agencia/admin\nDisallow: /academia\n\n` +
    `Sitemap: ${SITE}/sitemap.xml\n`;
  for (const base of [rootDist, webDist]) {
    writeFileSync(resolve(base, "sitemap.xml"), sitemap);
    writeFileSync(resolve(base, "robots.txt"), robots);
  }
  console.log(
    `vercel-postbuild: blog estático gerado (${articles.length} artigos) + sitemap.xml + robots.txt.`
  );
}

generateBlog();

console.log("vercel-postbuild: dist publicado em ./dist (cópia de apps/web/dist).");
