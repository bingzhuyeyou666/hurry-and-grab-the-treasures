const fs=require('node:fs'),p=require('node:path'),vm=require('node:vm'),A=require('node:assert/strict');
const [input,output,three]=process.argv.slice(2);
const lib=p.join(three,'examples/jsm/libs/basis');
const ctx={require,module:{exports:{}},exports:{},__dirname:lib, __filename:p.join(lib,'basis_transcoder.js'),Buffer,console,ArrayBuffer,Uint8Array,Uint32Array,process,WebAssembly,setTimeout,clearTimeout,TextDecoder};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(ctx.__filename,'utf8'),ctx);
(async()=>{
 const B=await ctx.module.exports({wasmBinary:fs.readFileSync(p.join(lib,'basis_transcoder.wasm'))});
 B.initializeBasis();fs.mkdirSync(output,{recursive:true});
 for(const file of fs.readdirSync(input).filter(x=>x.endsWith('.glb'))){
  const bytes=fs.readFileSync(p.join(input,file));A.equal(bytes.subarray(0,4).toString(),'glTF');
  const jsonBytes=bytes.readUInt32LE(12),j=JSON.parse(bytes.subarray(20,20+jsonBytes)),at=28+jsonBytes;
  const stem=file.slice(0,-4);
  for(const [i,image] of j.images.entries()){
   A.equal(image.mimeType,'image/ktx2');const v=j.bufferViews[image.bufferView],raw=bytes.subarray(at+(v.byteOffset||0),at+(v.byteOffset||0)+v.byteLength);
   const ktx=new B.KTX2File(new Uint8Array(raw));A.ok(ktx.isValid()&&ktx.startTranscoding());
   const reference=ktx.getImageLevelInfo(0,0,0),rows=reference.origHeight,cols=reference.origWidth;
   A.equal(ktx.getLayers(),0);A.equal(ktx.getFaces(),1);
   const rgba=new Uint8Array(ktx.getImageTranscodedSizeInBytes(0,0,0,13));
   A.ok(ktx.transcodeImage(rgba,0,0,0,13,0,-1,-1));
   A.equal(rgba.length,rows*cols*4);
   const dst=p.join(output,stem+'.'+i+'.rgba');
   fs.writeFileSync(dst,rgba);fs.writeFileSync(dst+'.json',JSON.stringify({rows,cols}));
   ktx.close();ktx.delete();console.log(stem,i,cols,rows);
  }
 }
})().catch(e=>{console.error(e);process.exitCode=1});
