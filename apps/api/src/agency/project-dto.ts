import type { ProjectWorkspaceDocument } from "@ederson-agencia/shared";

/**
 * Sanitização de projeto/workspace por papel (auditoria 14/12/2026).
 *
 * Admin recebe tudo. Cliente dono e freelancer NUNCA recebem:
 * - webhookIngressToken (segredo de ingresso de webhooks);
 * - campos de workspace `integration:*` (segredos HMAC, tokens de API e
 *   tokens OAuth do Canva) nem qualquer campo com cara de segredo;
 * - contractPartyJson para freelancer (CPF/RG/endereço do contratante);
 *   o cliente dono pode ver os próprios dados contratuais.
 */

type ViewerRole = string | undefined | null;

const SECRET_FIELD_PATTERN = /(secret|token|password|passwd|api[-_]?key|pkce|credential|private[-_]?key)/i;

export function isSecretWorkspaceField(fieldId: string): boolean {
  return fieldId.startsWith("integration:") || SECRET_FIELD_PATTERN.test(fieldId);
}

export function sanitizeWorkspaceFields<T extends Record<string, unknown>>(
  fields: T,
  role: ViewerRole
): T {
  if (role === "ADMIN") return fields;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields ?? {})) {
    if (isSecretWorkspaceField(key)) continue;
    out[key] = value;
  }
  return out as T;
}

export function sanitizeWorkspaceDocument(
  doc: ProjectWorkspaceDocument,
  role: ViewerRole
): ProjectWorkspaceDocument {
  if (role === "ADMIN") return doc;
  return {
    ...doc,
    fields: sanitizeWorkspaceFields(doc.fields as Record<string, unknown>, role) as ProjectWorkspaceDocument["fields"]
  };
}

function sanitizeWorkspaceJsonColumn(value: unknown, role: ViewerRole): unknown {
  if (role === "ADMIN" || value == null || typeof value !== "object") return value;
  const obj = value as Record<string, unknown>;
  // projectWorkspaceJson: documento { version, fields, checklist, updatedAt }
  if (obj.fields && typeof obj.fields === "object") {
    return {
      ...obj,
      fields: sanitizeWorkspaceFields(obj.fields as Record<string, unknown>, role)
    };
  }
  // brandingWorkspaceJson: mapa direto fieldId -> valor
  return sanitizeWorkspaceFields(obj, role);
}

/**
 * Remove segredos de um projeto (com ou sem relações incluídas) conforme o
 * papel de quem pede. Não altera o objeto original.
 */
export function sanitizeProjectForViewer<T extends Record<string, unknown>>(
  project: T,
  viewer: { role: ViewerRole; id?: string }
): T {
  if (!project || viewer.role === "ADMIN") return project;
  const out: Record<string, unknown> = { ...project };

  delete out.webhookIngressToken;

  const isOwnerClient = viewer.role === "CLIENT" && viewer.id != null && project.clientId === viewer.id;
  if (!isOwnerClient) {
    delete out.contractPartyJson;
  }

  if ("projectWorkspaceJson" in out) {
    out.projectWorkspaceJson = sanitizeWorkspaceJsonColumn(out.projectWorkspaceJson, viewer.role);
  }
  if ("brandingWorkspaceJson" in out) {
    out.brandingWorkspaceJson = sanitizeWorkspaceJsonColumn(out.brandingWorkspaceJson, viewer.role);
  }

  return out as T;
}

export function sanitizeProjectsForViewer<T extends Record<string, unknown>>(
  projects: T[],
  viewer: { role: ViewerRole; id?: string }
): T[] {
  if (viewer.role === "ADMIN") return projects;
  return projects.map((project) => sanitizeProjectForViewer(project, viewer));
}
