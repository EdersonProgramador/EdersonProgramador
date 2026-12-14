import { createReadStream } from "node:fs";
import { extname } from "node:path";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { homePathAfterLogin } from "@ederson-agencia/shared";
import { getAuthUser, toAuthUser } from "../auth.js";
import { prisma } from "../prisma.js";
import { removeAvatarFilesForUser, resolveAvatarFile, saveAvatarUpload } from "../uploads/avatar-storage.js";
import { resolveBrandingFile } from "../uploads/project-branding-storage.js";

const avatarFileParam = z
  .string()
  .regex(/^[a-z0-9]{10,40}\.(jpg|jpeg|png|webp|gif)$/i, "Arquivo inválido.");

const CONTENT_TYPE_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".doc": "application/msword",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".zip": "application/zip"
};

function contentTypeForExt(filename: string): string {
  return CONTENT_TYPE_BY_EXT[extname(filename).toLowerCase()] ?? "application/octet-stream";
}

/** Arquivo enviado por usuário nunca executa script na origem da API. */
function setSafeFileHeaders(
  reply: { header: (name: string, value: string) => unknown; type: (value: string) => unknown },
  filename: string
) {
  const contentType = contentTypeForExt(filename);
  reply.type(contentType);
  reply.header("X-Content-Type-Options", "nosniff");
  reply.header("Content-Security-Policy", "default-src 'none'; sandbox");
  const inline =
    contentType.startsWith("image/") ||
    contentType.startsWith("audio/") ||
    contentType.startsWith("video/") ||
    contentType === "application/pdf";
  reply.header("Content-Disposition", inline ? "inline" : "attachment");
}

export async function registerUploadRoutes(app: FastifyInstance) {
  app.get("/uploads/branding/:projectId/:filename", async (request, reply) => {
    const params = z
      .object({
        projectId: z.string().regex(/^[a-z0-9]{10,40}$/i),
        filename: z.string().regex(/^[a-z0-9_-]{8,120}\.[a-z0-9]{2,5}$/i)
      })
      .parse(request.params);
    const full = resolveBrandingFile(params.projectId, params.filename);
    if (!full) {
      return reply.code(404).send({ message: "Arquivo não encontrado." });
    }
    reply.header("Cache-Control", "private, max-age=3600");
    setSafeFileHeaders(reply, params.filename);
    return reply.send(createReadStream(full));
  });

  app.get("/uploads/avatars/:filename", async (request, reply) => {
    const { filename } = z.object({ filename: avatarFileParam }).parse(request.params);
    const full = resolveAvatarFile(`/uploads/avatars/${filename}`);
    if (!full) {
      return reply.code(404).send({ message: "Imagem não encontrada." });
    }
    reply.header("Cache-Control", "public, max-age=3600");
    setSafeFileHeaders(reply, filename);
    return reply.send(createReadStream(full));
  });

  app.post("/auth/profile/avatar", async (request, reply) => {
    const tokenUser = await getAuthUser(request);
    if (!tokenUser) {
      return reply.code(401).send({ message: "Faça login para enviar a foto." });
    }

    const part = await request.file();
    if (!part) {
      return reply.code(400).send({ message: "Selecione uma imagem (campo avatar)." });
    }

    const dbUser = await prisma.user.findUnique({ where: { id: tokenUser.id } });
    if (!dbUser || dbUser.status !== "ACTIVE") {
      return reply.code(401).send({ message: "Sessão expirada." });
    }

    const context = tokenUser.authContext ?? "agency";

    try {
      const { avatarUrl } = await saveAvatarUpload(dbUser.id, part.mimetype, part.file);

      const updated = await prisma.user.update({
        where: { id: dbUser.id },
        data: { avatarUrl }
      });

      const authUser = toAuthUser(updated, context);
      const token = await reply.jwtSign(authUser);

      return {
        token,
        user: authUser,
        authContext: context,
        homePath: homePathAfterLogin(authUser.role, context),
        message: "Foto de perfil atualizada."
      };
    } catch (error) {
      const statusCode = (error as { statusCode?: number }).statusCode ?? 400;
      return reply.code(statusCode).send({ message: (error as Error).message });
    }
  });

  app.delete("/auth/profile/avatar", async (request, reply) => {
    const tokenUser = await getAuthUser(request);
    if (!tokenUser) {
      return reply.code(401).send({ message: "Faça login para remover a foto." });
    }

    const dbUser = await prisma.user.findUnique({ where: { id: tokenUser.id } });
    if (!dbUser || dbUser.status !== "ACTIVE") {
      return reply.code(401).send({ message: "Sessão expirada." });
    }

    const context = tokenUser.authContext ?? "agency";
    removeAvatarFilesForUser(dbUser.id);

    const updated = await prisma.user.update({
      where: { id: dbUser.id },
      data: { avatarUrl: null }
    });

    const authUser = toAuthUser(updated, context);
    const token = await reply.jwtSign(authUser);

    return {
      token,
      user: authUser,
      authContext: context,
      homePath: homePathAfterLogin(authUser.role, context),
      message: "Foto removida."
    };
  });
}
