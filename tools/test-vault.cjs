const assert=require('node:assert/strict'),crypto=require('node:crypto'),{encrypt,decrypt,sha,safePath}=require('./vault.cjs');
const key=crypto.randomBytes(32),bytes=Buffer.from('Ensayo aislado: Perfil y Plan'),payload={files:[{path:'dist/index.html',sha256:sha(bytes),content:bytes.toString('base64')}]};
const a=encrypt(payload,key,'test'),b=encrypt(payload,key,'test');assert.deepEqual(decrypt(a,key),payload);assert.notEqual(a.iv,b.iv);assert.notEqual(a.ciphertext,b.ciphertext);
assert.throws(()=>decrypt(a,crypto.randomBytes(32)));
for(const field of ['tag','ciphertext']){const broken=structuredClone(a),buf=Buffer.from(broken[field],'base64');buf[0]^=1;broken[field]=buf.toString('base64');assert.throws(()=>decrypt(broken,key));}
const altered=structuredClone(a);altered.header.sourceCommit='changed';assert.throws(()=>decrypt(altered,key));
for(const p of ['../secret','/absolute','C:/secret','a/../b','a\\b','a//b'])assert.equal(safePath(p),false);
const dup={files:[payload.files[0],payload.files[0]]};assert.throws(()=>decrypt(encrypt(dup,key,'test'),key));
key.fill(0);console.log('PASS: retorno íntegro, nonce distinto, rechazo de clave incorrecta, alteración, rutas inseguras y duplicados.');
