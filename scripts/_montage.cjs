const sharp=require("sharp");
(async()=>{const [out,H,...fs]=process.argv.slice(2);const h=Number(H);
const imgs=await Promise.all(fs.map(async spec=>{const [f,t="0"]=spec.split("@");const b=await sharp(f).resize({width:390}).toBuffer();const m=await sharp(b).metadata();const top=Number(t);return sharp(b).extract({left:0,top,width:390,height:Math.min(h,m.height-top)}).toBuffer();}));
await sharp({create:{width:397*fs.length,height:h,channels:3,background:"#fff"}}).composite(imgs.map((x,i)=>({input:x,left:i*397,top:0}))).png().toFile(out);})();
