import { getStore } from "@netlify/blobs";
export default async (req) => {
 const id=new URL(req.url).searchParams.get("id");
 if(!id || !/^[a-f0-9]{36}$/.test(id)) return new Response("Not found",{status:404});
 try{
  const store=getStore("fotosmeconi-2027"),obj=await store.getWithMetadata(`photo:${id}`,{type:"arrayBuffer"});
  if(!obj?.data) return new Response("Foto não encontrada ou expirada.",{status:404});
  const exp=obj.metadata?.expiresAt;if(exp && Date.now()>exp){await store.delete(`photo:${id}`);return new Response("Foto expirada.",{status:410})}
  return new Response(obj.data,{headers:{"Content-Type":obj.metadata?.mimeType||"image/jpeg","Cache-Control":"public, max-age=3600"}});
 }catch(e){return new Response("Erro ao recuperar foto.",{status:500})}
};
