/** URLs de arquivos que o navegador pode reproduzir com o elemento video. */
export function isDirectVideoUrl(value: string | null | undefined): boolean {
  if (!value?.trim()) return false;
  try {
    const url = new URL(value.trim(), "https://local.invalid");
    return (url.protocol === "https:" || url.protocol === "http:") && /\.(mp4|webm|ogv)$/i.test(url.pathname);
  } catch {
    return false;
  }
}

/** Evita links com protocolos ativos em URLs cadastradas por operadores. */
export function safeExternalVideoUrl(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}
