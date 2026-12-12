import {authenticate,challenge,encode,decode,random,requireIt} from './identity.mjs';

const scope='https://www.googleapis.com/auth/drive.appdata';
const drive='https://www.googleapis.com/drive/v3/files';
const name='merchant-preprod-v1.json';

export async function authorize(client,redirect,backup=false,direct=false){
 requireIt(!direct||!backup,'Drive requires a code exchange');
 const flow=await challenge(client,redirect);
 const verifier=encode(random(48));
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
 const params=new URLSearchParams({
  client_id:client,redirect_uri:redirect,response_type:'code',
  scope:backup?'openid email profile '+scope:'openid email profile',nonce:flow.nonce,state:flow.state,
  code_challenge_method:'S256',code_challenge:encode(new Uint8Array(digest)),
  prompt:'select_account'
 });
 if(direct){
  params.set('response_type','id_token');
  params.delete('code_challenge_method');
  params.delete('code_challenge');
 }
 return {flow,verifier,backup,direct,url:'https://accounts.google.com/o/oauth2/v2/auth?'+params};
}

async function request(url,options){
 const response=await fetch(url,{...options,redirect:'error',cache:'no-store',
  credentials:'omit',signal:AbortSignal.timeout(25000)});
 requireIt(response.ok,'HTTP '+response.status);
 return response.json();
}

export async function recover(token,id,api=request){
 const headers={Authorization:'Bearer '+token};
 const query=new URLSearchParams({spaces:'appDataFolder',fields:'nextPageToken,files(id)',
  q:"trashed=false and name='"+name+"'"});
 async function find(){
  const list=await api(drive+'?'+query,{headers});
  requireIt(!list.nextPageToken&&list.files.length<=1,'Drive conflict');
  return list.files[0]?.id;
 }
 let file=await find();
 const pin='ms:drive:'+id;
 if(!file){
  requireIt(!localStorage.getItem(pin),'Missing backup');
  const boundary=encode(random(24));
  const metadata={name,parents:['appDataFolder']};
  const record={version:1,id,secret:encode(random(32))};
  const parts=[metadata,record].map(item=>'--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+JSON.stringify(item)+'\r\n');
  const created=await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',{
   method:'POST',headers:{...headers,'Content-Type':'multipart/related; boundary='+boundary},
   body:parts.join('')+'--'+boundary+'--\r\n'
  });
  file=await find();
  requireIt(file&&file===created.id,'Check Drive');
 }
 requireIt(/^[a-zA-Z0-9_-]+$/.test(file));
 const record=await api(drive+'/'+file+'?alt=media',{headers});
 requireIt(record.version===1&&record.id===id&&decode(record.secret).length===32);
 return decode(record.secret);
}

export async function exchange(auth,reply,secret){
 const {flow,verifier}=auth;
 if(auth.direct){
  requireIt(!auth.backup&&reply?.state===flow.state&&!reply.code&&typeof reply.idToken==='string');
  return authenticate(reply.idToken,flow,flow.client,flow.redirect);
 }
 requireIt(!reply?.idToken&&reply?.state===flow.state&&typeof reply.code==='string'&&reply.code.length>0);
 const body=new URLSearchParams({client_id:flow.client,client_secret:secret,
  grant_type:'authorization_code',code:reply.code,code_verifier:verifier,redirect_uri:flow.redirect});
 const tokens=await request('https://oauth2.googleapis.com/token',{method:'POST',body});
 const login=await authenticate(tokens.id_token,flow,flow.client,flow.redirect);
 if(!auth.backup)return login;
 requireIt(tokens.access_token&&tokens.scope.split(' ').includes(scope),'Drive permission');
 return {...login,secret:await recover(tokens.access_token,login.id)};
}
