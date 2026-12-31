import { getStore } from "@netlify/blobs";
export default async () => {
 const store=getStore("fotosmeconi-2027");let cursor;
 do {
  const page=await store.list({prefix:"photo:",cursor});
  for(const item of page.blobs||[]){const obj=await store.getWithMetadata(item.key,{type:"arrayBuffer"});if(obj?.metadata?.expiresAt && Date.now()>obj.metadata.expiresAt) await store.delete(item.key)}
  cursor=page.cursor;
 } while(cursor);
 return new Response("Cleanup complete");
};
export const config={schedule:"0 5 * * *"};
