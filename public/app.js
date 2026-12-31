const $=s=>document.querySelector(s);
const welcome=$("#welcome"),capture=$("#capture"),review=$("#review"),share=$("#share");
const video=$("#video"),statusEl=$("#status"),countdownEl=$("#countdown");
let stream=null,photos=[],timer=null,finalBlob=null,shareUrl="";
const show=el=>[welcome,capture,review,share].forEach(x=>x.classList.toggle("hidden",x!==el));
function status(t){statusEl.textContent=t}
function stopCamera(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}video.srcObject=null}
async function openCamera(){
  if(!navigator.mediaDevices?.getUserMedia) throw new Error("Este navegador não disponibiliza acesso à câmera.");
  stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:1280},height:{ideal:960}},audio:false});
  video.srcObject=stream; await video.play();
}
function wait(ms){return new Promise(r=>setTimeout(r,ms))}
async function countdown(n,index){
  $("#step").textContent=`FOTO ${index+1} DE 4`;
  for(let i=n;i>0;i--){countdownEl.textContent=i;$("#captureStatus").textContent="Prepare seu melhor sorriso!";await wait(1000)}
  countdownEl.textContent="Já!";
  await wait(250);
}
function snap(){
 // Captura no formato nativo do vídeo, sem deformar o rosto.
 // O recorte para a janela da montagem acontece depois, mantendo a proporção.
 const vw=video.videoWidth, vh=video.videoHeight;
 const c=document.createElement("canvas");
 c.width=vw; c.height=vh;
 const ctx=c.getContext("2d");
 ctx.save();
 ctx.translate(vw,0);
 ctx.scale(-1,1);
 ctx.drawImage(video,0,0,vw,vh);
 ctx.restore();
 return c.toDataURL("image/jpeg",.92);
}
async function runCapture(startIndex=0){
 show(capture);status("");
 try{
  if(!stream) await openCamera();
  for(let i=startIndex;i<4;i++){
   await countdown(5,i);photos[i]=snap();
   if(i<3) await wait(3000);
  }
  stopCamera();renderReview();show(review);
 }catch(e){stopCamera();show(welcome);status("Não foi possível iniciar a câmera: "+e.message)}
}
function drawCover(ctx,img,x,y,w,h){
 const s=Math.max(w/img.width,h/img.height),sw=w/s,sh=h/s,sx=(img.width-sw)/2,sy=(img.height-sh)/2;
 ctx.drawImage(img,sx,sy,sw,sh,x,y,w,h);
}
async function makeComposite(){
 const canvas=$("#resultCanvas"),ctx=canvas.getContext("2d");
 const bg=new Image();bg.src="/assets/template-2027.jpg";await bg.decode();ctx.drawImage(bg,0,0,1080,1920);
 // Inner photo windows, measured against the supplied 1024x1536 artwork and scaled to 1080x1920.
 const boxes=[[74,104,466,608],[554,104,466,608],[74,740,466,610],[554,740,466,610]];
 for(let i=0;i<4;i++){const img=new Image();img.src=photos[i];await img.decode();const [x,y,w,h]=boxes[i];ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,18);ctx.clip();drawCover(ctx,img,x,y,w,h);ctx.restore()}
 return new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.92));
}
function renderReview(){
 makeComposite().then(()=>{});
}
async function retake(index){
 try{await openCamera();show(capture);await countdown(5,index);photos[index]=snap();stopCamera();renderReview();show(review)}
 catch(e){stopCamera();show(review);status("Não foi possível abrir a câmera: "+e.message)}
}
$("#start").onclick=()=>{photos=[];runCapture(0)};
$("#cancel").onclick=()=>{stopCamera();clearTimeout(timer);show(welcome);status("Sessão cancelada.")};
$("#restart").onclick=()=>{photos=[];show(welcome);status("")};
$("#finish").onclick=async()=>{
 const btn=$("#finish");
 try{
  btn.disabled=true;
  $("#processingOverlay").classList.remove("hidden");
  $("#processingMessage").textContent="Estamos montando suas quatro fotos…";
  finalBlob=await makeComposite();
  $("#processingMessage").textContent="Estamos salvando sua lembrança e gerando o QR Code. Por favor, aguarde…";
  // Envia o JPEG binário diretamente: evita converter para Base64 e reduz o tráfego.
  const r=await fetch("/.netlify/functions/save-photo",{
   method:"POST",
   headers:{"Content-Type":"image/jpeg"},
   body:finalBlob
  });
  const d=await r.json();
  if(!r.ok)throw new Error(d.error||"Falha ao salvar");
  shareUrl=d.url;
  $("#openPhoto").href=shareUrl;
  if(!window.QRCode)throw new Error("Biblioteca de QR Code não carregou. Link: "+shareUrl);
  await QRCode.toCanvas($("#qrCanvas"),shareUrl,{width:280,margin:2,errorCorrectionLevel:"M"});
  show(share);status("");
 }catch(e){
  status("Não foi possível gerar o QR Code: "+e.message);
 }finally{
  $("#processingOverlay").classList.add("hidden");
  btn.disabled=false;
 }
};
$("#download").onclick=()=>{if(!finalBlob)return;const u=URL.createObjectURL(finalBlob),a=document.createElement("a");a.href=u;a.download="feliz-2027-fotos-meconi.jpg";a.click();setTimeout(()=>URL.revokeObjectURL(u),1500)};
$("#newSession").onclick=()=>{photos=[];finalBlob=null;show(welcome);status("")};

$("#resultCanvas").addEventListener("click",event=>{
 const rect=event.currentTarget.getBoundingClientRect();
 const x=(event.clientX-rect.left)/rect.width*1080;
 const y=(event.clientY-rect.top)/rect.height*1920;
 const col=x<540?0:1,row=y<700?0:1;
 retake(row*2+col);
});

const fullscreenBtn=$("#fullscreenBtn");
async function enterFullscreen(){
 try{
  const target=document.documentElement;
  if(!document.fullscreenElement){
   if(target.requestFullscreen) await target.requestFullscreen();
   else if(target.webkitRequestFullscreen) target.webkitRequestFullscreen();
   else {status("Este navegador não oferece fullscreen para páginas.");return}
  }
  status("");
 }catch(e){
  status("O navegador não autorizou tela cheia. Toque novamente e permita.");
 }
}
fullscreenBtn.addEventListener("click",enterFullscreen);
document.addEventListener("fullscreenchange",()=>{
 // Não oferecer um botão para sair do fullscreen durante o uso do photobooth.
 fullscreenBtn.classList.toggle("hidden",Boolean(document.fullscreenElement));
});
