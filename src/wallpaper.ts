const prefix="data:image/webp;base64,";
const limit=10000;
export function validWallpaper(value:unknown):value is string {
  return typeof value==="string" && value.length<=limit && /^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/.test(value);
}
export async function prepareWallpaper(file:File):Promise<string>{
  if(!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>8*1024*1024)
    throw new Error("Scegli un file JPEG, PNG o WebP fino a 8 MB.");
  const bitmap=await createImageBitmap(file);
  try {
    const canvas=document.createElement("canvas");
    for(const width of [1280,960,720,540,400,280,192]){
      const ratio=Math.min(1,width/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
      canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
      const ctx=canvas.getContext("2d");
      if(!ctx)break;
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const encoded=canvas.toDataURL("image/webp",0.72);
      if(encoded.startsWith(prefix) && validWallpaper(encoded))return encoded;
    }
    throw new Error("Impossibile comprimere lo sfondo entro il limite del workspace.");
  } finally {bitmap.close();}
}
