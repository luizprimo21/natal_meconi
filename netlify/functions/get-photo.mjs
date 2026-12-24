import { getStore } from "@netlify/blobs";

const STORE_NAME = "natal-photobooth-photos";

export default async (request) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Método não permitido.", { status: 405 });
  }

  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[a-f0-9]{64}$/.test(id)) {
    return new Response("Link inválido.", { status: 400 });
  }

  try {
    const store = getStore(STORE_NAME);
    const metadata = await store.get(`meta:${id}`, { type: "json" });
    if (!metadata) return new Response("Esta fotografia não foi encontrada ou já expirou.", { status: 404 });

    if (!Number.isFinite(metadata.expiresAt) || metadata.expiresAt < Date.now()) {
      await Promise.all([store.delete(`photo:${id}`), store.delete(`meta:${id}`)]);
      return new Response("O prazo para acessar esta fotografia terminou.", { status: 410 });
    }

    const image = await store.get(`photo:${id}`, { type: "arrayBuffer" });
    if (!image) return new Response("Esta fotografia não está disponível.", { status: 404 });

    const headers = {
      "Content-Type": metadata.mimeType || "image/jpeg",
      "Content-Length": String(image.byteLength),
      "Cache-Control": "private, max-age=300",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "Content-Disposition": "inline; filename=lembranca-de-natal.jpg",
      "X-Content-Type-Options": "nosniff"
    };
    return new Response(request.method === "HEAD" ? null : image, { status: 200, headers });
  } catch (error) {
    console.error("Erro ao recuperar fotografia:", error);
    return new Response("Não foi possível carregar a fotografia.", { status: 500 });
  }
};
