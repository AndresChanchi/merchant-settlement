export function origin(raw){
 const u=new URL(raw);
 if(u.protocol!=='https:'||u.origin!==raw||u.username||u.password)throw Error('Expected exact HTTPS origin');
 return u.origin;
}

import {scryptSync,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {openSync,writeFileSync,fsyncSync,closeSync,readFileSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
import {MeshWallet} from '@meshsdk/core';
const derive=(password,salt)=>scryptSync(password,salt,32,{N:131072,r:8,p:1,maxmem:256*1024*1024});
export function dedicated(dir,password,create){
 if(password.length<16)throw Error('Use at least 16 characters');
 const file=join(dir,'operator.aes');
 const stat=lstatSync(dir);
 if(!stat.isDirectory()||(stat.mode&0o077))throw Error('Expected private state directory');
 if(create){
  const salt=randomBytes(16),iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',derive(password,salt),iv);
  const body=Buffer.concat([cipher.update(MeshWallet.brew().join(' '),'utf8'),cipher.final()]);
  const fd=openSync(file,'wx',0o600);
  try{writeFileSync(fd,Buffer.concat([salt,iv,cipher.getAuthTag(),body]));fsyncSync(fd)}finally{closeSync(fd)}
 }
 const meta=lstatSync(file);
 if(!meta.isFile()||(meta.mode&0o077)||meta.size>512)throw Error('Bad operator file');
 const raw=readFileSync(file);
 const decipher=createDecipheriv('aes-256-gcm',derive(password,raw.subarray(0,16)),raw.subarray(16,28));
 decipher.setAuthTag(raw.subarray(28,44));
 return Buffer.concat([decipher.update(raw.subarray(44)),decipher.final()]).toString().split(' ');
}
