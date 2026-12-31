import { getStore } from "@netlify/blobs";
import { randomBytes } from "node:crypto";
export default async (req) => {
 if(req.method!=="POST") return new Response("Method Not Allowed",{status:405});
 try {
  const mimeType=req.headers.get("content-type")||"";
  if(!["image/jpeg","image/png","image/webp"].includes(mimeType)) return Response.json({error:"Formato de imagem inválido."},{status:400});
  const bytes=Buffer.from(await req.arrayBuffer());
  if(!bytes.length) return Response.json({error:"Imagem vazia."},{status:400});
  if(bytes.length>5_500_000) return Response.json({error:"Imagem excede o limite."},{status:413});
  const id=randomBytes(18).toString("hex"),store=getStore("fotosmeconi-2027");
  await store.set(`photo:${id}`,bytes,{metadata:{mimeType,expiresAt:Date.now()+7*24*60*60*1000}});
  const origin = new URL(req.url).origin;
  return Response.json({id,url:`${origin}/foto.html?id=${id}`});
 } catch(e){return Response.json({error:e.message||"Erro ao salvar foto."},{status:500})}
};
