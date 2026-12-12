// throwaway: side-by-side crop of two same-size PNGs: out x y w h a b [scale]
const sharp=require("sharp");
(async()=>{const [out,x,y,w,h,a,b,sc="1"]=process.argv.slice(2);const box={left:+x,top:+y,width:+w,height:+h};
const A=await sharp(a).extract(box).toBuffer(),B=await sharp(b).extract(box).toBuffer();
const W=+w,H=+h;await sharp({create:{width:W*2+10,height:H,channels:3,background:"#f0f"}}).composite([{input:A,left:0,top:0},{input:B,left:W+10,top:0}]).png().toBuffer().then(buf=>sharp(buf).resize({width:Math.round((W*2+10)*+sc)}).png().toFile(out));})();
