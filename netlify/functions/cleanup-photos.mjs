import { getStore } from "@netlify/blobs";

const STORE_NAME = "natal-photobooth-photos";

export default async () => {
  const store = getStore(STORE_NAME);
  const { blobs } = await store.list({ prefix: "meta:" });
  let deleted = 0;

  for (const blob of blobs) {
    const id = blob.key.slice("meta:".length);
    try {
      const metadata = await store.get(blob.key, { type: "json" });
      if (!metadata || !Number.isFinite(metadata.expiresAt) || metadata.expiresAt <= Date.now()) {
        await Promise.all([store.delete(`photo:${id}`), store.delete(blob.key)]);
        deleted += 1;
      }
    } catch (error) {
      console.error(`Falha ao limpar ${blob.key}:`, error);
    }
  }

  console.log(`Limpeza concluída. Fotografias removidas: ${deleted}.`);
  return new Response(`OK: ${deleted} fotografias removidas.`);
};

export const config = { schedule: "0 5 * * *" };
