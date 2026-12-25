/* Tombo Party – service worker (v135)
   Objetivo: o jogo abre mesmo se o site estiver fora do ar, se o link expirou
   ou se o servidor devolver uma página de erro (ex.: "ERRO INTERNO: Localização inválida").
   Regra: tenta a internet primeiro (assim as atualizações chegam). Se der erro, usa a cópia guardada no aparelho. */
const CACHE='tombo-offline';
const ARQUIVOS=['./','index.html','versoes.js','pagamento-config.js','manifest.webmanifest','icone-192.png','icone-512.png','fundo-lobby.jpg','musica-natal.mp3','musica.mp3'];

self.addEventListener('install',e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(CACHE);
    await Promise.allSettled(ARQUIVOS.map(async u=>{
      const r=await fetch(new Request(u,{cache:'reload'}));
      if(r&&r.ok)await c.put(u=='./'?'index.html':u,r)}));
    await self.skipWaiting()})())});

self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    for(const k of await caches.keys())if(k!==CACHE)await caches.delete(k);
    await self.clients.claim()})())});

/* resposta de verdade do jogo? (e não uma página de erro do servidor) */
async function boa(r,nav,rq){
  if(!r||!r.ok)return false;
  const t=(r.headers.get('content-type')||'').toLowerCase();
  if(nav){
    if(t&&!t.includes('text/html'))return false;
    try{const x=await r.clone().text();return x.includes('Tombo Party')&&x.includes('</html>')}catch(e){return false}}
  /* arquivos de apoio: o tipo tem que bater com o que foi pedido (senão é página de erro) */
  const d=rq.destination,esperado={script:/javascript|ecmascript/,style:/css/,image:/^image\//,audio:/audio|video|octet-stream/,video:/video|octet-stream/,manifest:/json|manifest/}[d];
  if(esperado&&t&&!esperado.test(t))return false;
  return true}

function comTempo(p,ms){return new Promise((ok,erro)=>{const t=setTimeout(()=>erro(new Error('tempo')),ms);p.then(v=>{clearTimeout(t);ok(v)},e=>{clearTimeout(t);erro(e)})})}

self.addEventListener('fetch',e=>{
  const rq=e.request;
  if(rq.method!=='GET')return;
  const u=new URL(rq.url);
  if(u.origin!==location.origin)return;               /* PeerJS e outros sites: não mexe */
  if(u.pathname.endsWith('/sw.js'))return;
  const nav=rq.mode==='navigate';
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    try{
      const r=await comTempo(fetch(rq),nav?6000:15000);
      if(await boa(r,nav,rq)){
        const chave=nav?'index.html':rq;
        c.put(chave,r.clone()).catch(()=>{});
        return r}
    }catch(x){}
    const salvo=nav?await c.match('index.html'):await c.match(rq,{ignoreSearch:true});
    if(salvo)return salvo;
    return new Response('Sem internet e o jogo ainda não foi guardado no aparelho. Abra o jogo uma vez com internet.',{status:503,headers:{'content-type':'text/plain; charset=utf-8'}})
  })())});
