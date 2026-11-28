import 'server-only';

type Probe = { ok: boolean; status?: number; detail: string };
async function request(url: string, init: RequestInit): Promise<{status:number; data:any}> {
  const response = await fetch(url, {...init, cache:'no-store', signal:AbortSignal.timeout(15000)});
  return {status:response.status,data:await response.json()};
}
export async function probeGemini(): Promise<Probe> {
  const key=process.env.GEMINI_API_KEY;
  if(!key) return {ok:false,detail:'Missing credential'};
  try {
    const r=await request('https://generativelanguage.googleapis.com/v1beta/models',{headers:{'x-goog-api-key':key}});
    return {ok:r.status===200,status:r.status,detail:r.status===200?'Model discovery succeeded':'Model discovery failed'};
  } catch {return {ok:false,detail:'Network or response error'};}
}
export async function probeInstagram(): Promise<Probe> {
  const token=process.env.INSTAGRAM_ACCESS_TOKEN;
  if(!token) return {ok:false,detail:'Missing credential'};
  try {
    const r=await request('https://graph.facebook.com/v25.0/me?fields=id',{headers:{Authorization:'Bearer '+token}});
    return {ok:r.status===200 && Boolean(r.data.id),status:r.status,detail:r.status===200?'Token identity lookup succeeded; publishing permission not verified':'Token identity lookup failed'};
  } catch {return {ok:false,detail:'Network or response error'};}
}
