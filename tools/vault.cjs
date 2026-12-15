'use strict';
/* Herramienta local. Nunca publicar la clave, las fuentes descifradas o los cuadernos. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),{execFileSync}=require('node:child_process');
const SCHEMA='compas-encrypted-package/1',MAX=128*1024*1024;
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function safePath(p){return typeof p==='string'&&p.length>0&&p.length<512&&!p.includes('\\')&&!p.includes(':')&&!p.startsWith('/')&&p.split('/').every(s=>s&&s!=='.'&&s!=='..');}
function dpapi(buffer,protect){
 if(process.platform!=='win32')throw Error('Esta clave está vinculada a la cuenta de Windows del administrador.');
 const method=protect?'Protect':'Unprotect';
 const script='Add-Type -AssemblyName System.Security; $taskBytes=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()); $taskResult=[Security.Cryptography.ProtectedData]::'+method+'($taskBytes,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Out.Write([Convert]::ToBase64String($taskResult))';
 return Buffer.from(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{input:buffer.toString('base64'),encoding:'utf8',windowsHide:true,stdio:['pipe','pipe','pipe']}).trim(),'base64');
}
function localKey(file,init=false){
 if(!file)throw Error('Falta --key-file=ruta-local. No se busca ninguna clave en Internet.');
 if(!fs.existsSync(file)){
  if(!init)throw Error('No existe la clave local. No se genera otra para sustituirla.');
  const key=crypto.randomBytes(32);fs.mkdirSync(path.dirname(path.resolve(file)),{recursive:true});fs.writeFileSync(file,dpapi(key,true),{flag:'wx'});key.fill(0);
 }
 const result=dpapi(fs.readFileSync(file),false);if(result.length!==32)throw Error('Clave no válida');return result;
}
function collect(root){const files=[];function visit(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){if(e.isSymbolicLink())throw Error('No se admiten enlaces simbólicos');const file=path.join(dir,e.name);if(e.isDirectory())visit(file);else if(e.isFile()){const rel=path.relative(root,file).split(path.sep).join('/');if(!safePath(rel)||/(^|\/)(private|node_modules|\.git|\.openai)(\/|$)|(^|\/)\.env(?:\.|$)|vault-key|workbooks\.json|\.dpapi$|\.pid$|\.log$/i.test(rel))throw Error('Archivo privado o de ejecución rechazado: '+rel);const bytes=fs.readFileSync(file);files.push({path:rel,sha256:sha(bytes),content:bytes.toString('base64')});}}}visit(root);return files;}
function encrypt(payload,key,sourceCommit){const plain=Buffer.from(JSON.stringify(payload));if(plain.length>MAX)throw Error('Paquete demasiado grande');const header={schema:SCHEMA,algorithm:'aes-256-gcm',compression:'gzip',createdAt:new Date().toISOString(),sourceCommit:sourceCommit||null,files:payload.files.length,plainSha256:sha(plain)};const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(JSON.stringify(header)));const ciphertext=Buffer.concat([cipher.update(zlib.gzipSync(plain)),cipher.final()]);return {header,iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:ciphertext.toString('base64')};}
function decrypt(envelope,key){
 const {header,iv,tag,ciphertext}=envelope;if(header?.schema!==SCHEMA||header.algorithm!=='aes-256-gcm'||header.compression!=='gzip')throw Error('Formato cifrado no reconocido');
 const nonce=Buffer.from(iv,'base64'),auth=Buffer.from(tag,'base64'),encrypted=Buffer.from(ciphertext,'base64');if(nonce.length!==12||auth.length!==16||encrypted.length>MAX)throw Error('Tamaños no válidos');
 const decipher=crypto.createDecipheriv('aes-256-gcm',key,nonce);decipher.setAAD(Buffer.from(JSON.stringify(header)));decipher.setAuthTag(auth);const plain=zlib.gunzipSync(Buffer.concat([decipher.update(encrypted),decipher.final()]),{maxOutputLength:MAX});if(sha(plain)!==header.plainSha256)throw Error('Integridad del paquete incorrecta');const payload=JSON.parse(plain.toString('utf8'));if(!Array.isArray(payload.files)||payload.files.length!==header.files)throw Error('Inventario no válido');const seen=new Set();for(const f of payload.files){if(!safePath(f.path)||seen.has(f.path))throw Error('Ruta insegura o duplicada');seen.add(f.path);if(sha(Buffer.from(f.content,'base64'))!==f.sha256)throw Error('Contenido no íntegro: '+f.path);}return payload;
}
function main(){const args=process.argv.slice(2),[mode,input,output]=args,opts=Object.fromEntries(args.filter(x=>x.startsWith('--')&&x.includes('=')).map(x=>{const i=x.indexOf('=');return [x.slice(2,i),x.slice(i+1)];}));const key=localKey(opts['key-file'],mode==='pack'&&args.includes('--init'));
 try{
  if(mode==='pack'){
   if(!input||!output)throw Error('Uso: pack carpeta archivo --key-file=ruta [--init]');const payload={schema:'compas-source-snapshot/1',files:collect(path.resolve(input))};const envelope=encrypt(payload,key,opts['source-commit']);const tested=decrypt(envelope,key);if(tested.files.length!==payload.files.length)throw Error('Verificación de retorno fallida');fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});fs.writeFileSync(output,JSON.stringify(envelope)+'\n');console.log(JSON.stringify({ok:true,files:payload.files.length,cipherSha256:sha(fs.readFileSync(output)),bytes:fs.statSync(output).size}));
  }else if(mode==='verify'||mode==='restore'){
   if(fs.statSync(input).size>MAX*2)throw Error('Paquete demasiado grande');const envelope=JSON.parse(fs.readFileSync(input,'utf8')),payload=decrypt(envelope,key);
   if(mode==='restore'){if(!output)throw Error('Falta la carpeta de destino');const target=path.resolve(output);if(fs.existsSync(target))throw Error('La carpeta de destino ya existe; no se sobrescribe');fs.mkdirSync(target,{recursive:true});for(const f of payload.files){const file=path.resolve(target,...f.path.split('/'));if(!file.startsWith(target+path.sep))throw Error('Ruta fuera de destino');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,Buffer.from(f.content,'base64'),{flag:'wx'});}}
   console.log(JSON.stringify({ok:true,files:payload.files.length,sourceCommit:envelope.header.sourceCommit}));
  }else throw Error('Modos: pack, verify, restore');
 }finally{key.fill(0);}
}
module.exports={sha,safePath,encrypt,decrypt,collect};
if(require.main===module)try{main();}catch(e){console.error('Operación detenida: '+e.message);process.exitCode=1;}
