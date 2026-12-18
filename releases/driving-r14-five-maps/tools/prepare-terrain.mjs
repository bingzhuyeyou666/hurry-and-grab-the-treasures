import {copyFileSync,createReadStream,existsSync,mkdirSync,mkdtempSync,rmSync,constants} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const tool=dirname(fileURLToPath(import.meta.url)),pkg=resolve(tool,'..');
const original=resolve(process.argv[2]||join(pkg,'../../island-map/assets'));
const out=join(pkg,'island-map/assets/valley.json');
const wanted='288b522449362074dfdc1d875db143e668a1320b15ec2c87baaa5da82ea6e3a4';
async function sha(path){const h=createHash('sha256');for await(const chunk of createReadStream(path))h.update(chunk);return h.digest('hex')}
if(existsSync(out)){
 if(await sha(out)!==wanted)throw new Error('现有 valley.json 不匹配 Driving R14；保留原件，不自动覆盖。');
 console.log('既有地形与 Driving R14 校验一致');process.exit(0);
}
if(!existsSync(original))throw new Error('找不到原料。传入原项目 island-map/assets 的目录作为参数。');
const tmp=mkdtempSync(join(tmpdir(),'archipelago-terrain-'));
try{
 const candidate=join(tmp,'valley.json');const supplied=join(original,'valley.json');
 if(existsSync(supplied)&&await sha(supplied)===wanted)copyFileSync(supplied,candidate);
 else{
  const build=spawnSync(process.execPath,[join(tool,'pack-terrain.mjs'),original,candidate],{stdio:'inherit'});
  if(build.status!==0)throw new Error('原始扫描素材不完整或地形构建失败。');
 }
 if(await sha(candidate)!==wanted)throw new Error('原料生成地形 SHA256 与经实机验证的 Driving R14 不同；未安装，也未改原件。');
 mkdirSync(dirname(out),{recursive:true});
 copyFileSync(candidate,out,constants.COPYFILE_EXCL);
 console.log('生成 Driving R14 地形，SHA256 '+wanted);
}finally{rmSync(tmp,{recursive:true,force:true})}
