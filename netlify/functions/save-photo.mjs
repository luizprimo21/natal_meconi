import { getStore } from "@netlify/blobs";
import { randomBytes } from "node:crypto";

const STORE_NAME = "natal-photobooth-photos";
const TTL_DAYS = 7;
const MAX_BASE64_LENGTH = 5_500_000;

export default async (request) => {
  if (request.method !== "POST") {
    return Response.json({ error: "Método não permitido." }, { status: 405 });
  }

  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: "Origem não autorizada." }, { status: 403 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Não foi possível ler a imagem." }, { status: 400 });
  }

  const { imageBase64, mimeType = "image/jpeg" } = body || {};
  if (typeof imageBase64 !== "string" || imageBase64.length < 100 || imageBase64.length > MAX_BASE64_LENGTH) {
    return Response.json({ error: "Imagem ausente ou maior que o limite permitido." }, { status: 413 });
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
    return Response.json({ error: "Formato de imagem não suportado." }, { status: 415 });
  }

  try {
    const bytes = Buffer.from(imageBase64, "base64");
    if (!bytes.length || bytes.length > 5_000_000) {
      return Response.json({ error: "A imagem precisa ter até 5 MB." }, { status: 413 });
    }

    const store = getStore(STORE_NAME);
    const id = randomBytes(32).toString("hex");
    const expiresAt = Date.now() + TTL_DAYS * 24 * 60 * 60 * 1000;

    await store.set(`photo:${id}`, new Blob([bytes], { type: mimeType }), { onlyIfNew: true });
    try {
      await store.set(`meta:${id}`, JSON.stringify({ mimeType, expiresAt, createdAt: Date.now() }), { onlyIfNew: true });
    } catch (error) {
      await store.delete(`photo:${id}`).catch(() => {});
      throw error;
    }

    const url = new URL(`/foto.html?id=${id}`, request.url).toString();
    return Response.json({ id, url, expiresAt, expiresInDays: TTL_DAYS }, {
      headers: { "Cache-Control": "no-store" }
    });
  } catch (error) {
    console.error("Erro ao armazenar fotografia:", error);
    return Response.json({ error: "Não foi possível guardar a fotografia. Tente novamente." }, { status: 500 });
  }
};
