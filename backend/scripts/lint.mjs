import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
function check(dir){
  for(const e of readdirSync(dir,{withFileTypes:true})){
    if(['node_modules','vendor','.git','assets','data'].includes(e.name)) continue;
    const path=join(dir,e.name);
    if(e.isDirectory())check(path);
    else if(/\.m?js$/.test(e.name)&&spawnSync(process.execPath,['--check',path],{stdio:'inherit'}).status!==0)process.exitCode=1;
  }
}
check('.');
