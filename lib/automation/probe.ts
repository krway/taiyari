import 'server-only';
type Probe = {ok:boolean; status?:number; detail:string; model?:string};
async function request(url:string, init:RequestInit) {
 const response=await fetch(url,{...init,cache:'no-store',signal:AbortSignal.timeout(12000)});
 return {status:response.status,data:await response.json()};
}
export async function probeGemini():Promise<Probe>{
 const key=process.env.GEMINI_API_KEY;
 if(!key)return {ok:false,detail:'Missing credential'};
 const headers={'x-goog-api-key':key,'Content-Type':'application/json'};
 try{
 const r=await request('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100',{headers});
 if(r.status!==200)return {ok:false,status:r.status,detail:'Model discovery failed'};
 const models=(Array.isArray(r.data.models)?r.data.models:[]).filter((m:{name:string;supportedGenerationMethods?:string[]})=>/^models\/gemini-[\w.-]*flash[\w.-]*$/.test(m.name)&&!/(omni|image|audio|tts|live|robotics|preview|experimental)/i.test(m.name)&&m.supportedGenerationMethods?.includes('generateContent'));
 const names:string[]=models.map((m:{name:string})=>m.name);
 const candidates=[...new Set(names)].sort((a,b)=>Number(!a.includes('lite'))-Number(!b.includes('lite'))||b.localeCompare(a,undefined,{numeric:true})).slice(0,3);
 const attempts:string[]=[];
 for(const model of candidates){
 const g=await request('https://generativelanguage.googleapis.com/v1beta/'+model+':generateContent',{method:'POST',headers,body:JSON.stringify({contents:[{parts:[{text:'Reply with exactly the word READY.'}]}],generationConfig:{maxOutputTokens:256}})});
 const output=g.data.candidates?.[0]?.content?.parts?.filter((p:{thought?:boolean})=>!p.thought).map((p:{text?:string})=>p.text??'').join('').trim();
 if(g.status===200&&output==='READY')return {ok:true,status:200,model,detail:'Generation test passed'};
 attempts.push(model+':'+g.status);
 if(g.status===403||g.status===401)break;
 }
 return {ok:false,detail:'Generation attempts: '+(attempts.join(', ')||'No eligible Flash models')};
 }catch{return {ok:false,detail:'Network or response error'};}
}
export async function probeInstagram():Promise<Probe>{
 const token=process.env.INSTAGRAM_ACCESS_TOKEN;
 if(!token)return {ok:false,detail:'Missing credential'};
 const headers={Authorization:'Bearer '+token};
 try{
 const direct=await request('https://graph.instagram.com/v25.0/me?fields=user_id,username',{headers}).then(r=>{
 const id=String(r.data?.user_id??r.data?.id??'');
 const matches=r.data?.username?.toLowerCase()==='taiyaari.in';
 return {status:r.status,identity:/^[0-9]+$/.test(id),matches,accountId:matches&&/^[0-9]+$/.test(id)?id:undefined,errorCode:typeof r.data?.error?.code==='number'?r.data.error.code:undefined};
 }).catch(()=>({status:0,identity:false,matches:false,accountId:undefined,errorCode:undefined}));
 if(direct.status===200&&direct.identity&&direct.matches){
 const limit=await request('https://graph.instagram.com/v25.0/'+direct.accountId+'/content_publishing_limit?fields=config,quota_usage',{headers}).then(r=>({status:r.status,errorCode:typeof r.data?.error?.code==='number'?r.data.error.code:undefined})).catch(()=>({status:0}));
 return {ok:limit.status===200,status:direct.status,detail:JSON.stringify({direct,limit})};
 }
 const base='https://graph.facebook.com/v25.0/';
 const paths=['me?fields=id,username','me?fields=id','me/accounts?fields=id,instagram_business_account{id,username}','me/businesses?fields=id,owned_instagram_accounts{id,username}','me/permissions'];
 const results=await Promise.all(paths.map(async path=>{
 try{const r=await request(base+path,{headers});
 const rows: {instagram_business_account?:{id?:string};owned_instagram_accounts?:{data?:{id?:string}[]};permission?:string;status?:string}[]=Array.isArray(r.data?.data)?r.data.data:[];
 const assets=rows.flatMap((row:{instagram_business_account?:{id?:string};owned_instagram_accounts?:{data?:{id?:string}[]}})=>[row.instagram_business_account,...(row.owned_instagram_accounts?.data??[])]).filter(a=>a&&typeof a.id==='string');
 const granted=rows.some((row:{permission?:string;status?:string})=>row.permission==='instagram_content_publish'&&row.status==='granted');
 return {path:path.split('?')[0],status:r.status,identity:typeof r.data?.id==='string',assets:assets.length,granted,errorCode:typeof r.data?.error?.code==='number'?r.data.error.code:undefined};
 }catch{return {path:path.split('?')[0],status:0,identity:false,assets:0,granted:false};}
 }));
 return {ok:results.some(r=>r.assets>0)&&results.some(r=>r.granted),detail:JSON.stringify({direct,facebook:results})};
 }catch{return {ok:false,detail:'Network or response error'};}
}
