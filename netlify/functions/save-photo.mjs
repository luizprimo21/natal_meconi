import { getStore } from "@netlify/blobs";
import { randomBytes } from "node:crypto";
export default async (req) => {
 if(req.method!=="POST") return new Response("Method Not Allowed",{status:405});
 try {
  const body=await req.json(); const {imageBase64,mimeType}=body||{};
  if(!imageBase64 || !["image/jpeg","image/png","image/webp"].includes(mimeType)) return Response.json({error:"Imagem inválida."},{status:400});
  if(imageBase64.length>8_000_000) return Response.json({error:"Imagem muito grande."},{status:413});
  const bytes=Buffer.from(imageBase64,"base64"); if(bytes.length>5_500_000) return Response.json({error:"Imagem excede o limite."},{status:413});
  const id=randomBytes(18).toString("hex"),store=getStore("fotosmeconi-2027");
  await store.set(`photo:${id}`,bytes,{metadata:{mimeType,expiresAt:Date.now()+7*24*60*60*1000}});
  const origin = new URL(req.url).origin;
  return Response.json({id,url:`${origin}/foto.html?id=${id}`});
 } catch(e){return Response.json({error:e.message||"Erro ao salvar foto."},{status:500})}
};
