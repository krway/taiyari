import 'server-only';
type Probe = {ok:boolean; status?:number; detail:string; model?:string};
async function request(url:string, init:RequestInit) {
 const response=await fetch(url,{...init,cache:'no-store',signal:AbortSignal.timeout(15000)});
 return {status:response.status,data:await response.json()};
}
export async function probeGemini():Promise<Probe>{
 const key=process.env.GEMINI_API_KEY;
 if(!key)return {ok:false,detail:'Missing credential'};
 const headers={'x-goog-api-key':key,'Content-Type':'application/json'};
 try{
 const r=await request('https://generativelanguage.googleapis.com/v1beta/models',{headers});
 if(r.status!==200)return {ok:false,status:r.status,detail:'Model discovery failed'};
 const models=Array.isArray(r.data.models)?r.data.models:[];
 const model=models.find((m:{name:string;supportedGenerationMethods?:string[]})=>/^models\/gemini-2\.5-flash$/.test(m.name)&&m.supportedGenerationMethods?.includes('generateContent'));
 if(!model)return {ok:false,detail:'Configured test model unavailable'};
 const g=await request('https://generativelanguage.googleapis.com/v1beta/'+model.name+':generateContent',{method:'POST',headers,body:JSON.stringify({contents:[{parts:[{text:'Reply with exactly the word READY.'}]}],generationConfig:{maxOutputTokens:128,thinkingConfig:{thinkingBudget:0}}})});
 const output=g.data.candidates?.[0]?.content?.parts?.map((p:{text?:string})=>p.text??'').join('').trim();
 return {ok:g.status===200&&output==='READY',status:g.status,model:model.name,detail:g.status===200&&output==='READY'?'Generation test passed':'Generation test failed'};
 }catch{return {ok:false,detail:'Network or response error'};}
}
export async function probeInstagram():Promise<Probe>{
 const token=process.env.INSTAGRAM_ACCESS_TOKEN;
 if(!token)return {ok:false,detail:'Missing credential'};
 try{
 const r=await request('https://graph.facebook.com/v25.0/me?fields=id',{headers:{Authorization:'Bearer '+token}});
 const ok=r.status===200&&typeof r.data.id==='string'&&r.data.id.length>0;
 return {ok,status:r.status,detail:ok?'Identity found; Instagram asset and publishing permission not verified': 'Identity missing or request failed; response keys: '+Object.keys(r.data??{}).filter(k=>/^(id|data|error|success|name)$/.test(k)).join(',')};
 }catch{return {ok:false,detail:'Network or response error'};}
}
