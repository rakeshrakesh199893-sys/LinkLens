import {validate} from '../../../lib/address'
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
function fail(error:string,status=400){return Response.json({error},{status,headers})}
export async function POST(req:Request){
 let u:URL,key:string,mode:string
 try{
 if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>6000)throw Error()
 const body=await req.json() as {url:string,key:string,mode:string}
 if(!body.url||body.url.length>2048)throw Error()
 u=validate(new URL(/^[\w+.-]+:/.test(body.url)?body.url:'https://'+body.url))
 key=body.key?.trim()
 mode=body.mode
 }catch{return fail('Enter a public web address.')}
 if(mode==='still'){
 try{
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),30000)
 const image=await fetch('https://image.thum.io/get/width/1200/crop/850/noanimate/'+u.href,{redirect:'manual',signal:controller.signal}).finally(()=>clearTimeout(timeout))
 const type=image.headers.get('content-type')?.split(';')[0]||''
 if(!image.ok||!['image/jpeg','image/png','image/webp','image/gif'].includes(type))throw Error()
 return new Response(image.body,{headers:{...headers,'Content-Type':type}})
 }catch{return fail('No snapshot available. The provider may be busy or the site may block previews.',502)}
 }
 if(mode!=='live'||!key||key.length>512)return fail('A Browserbase API key is required.')
 try{
 const session=await fetch('https://api.browserbase.com/v1/sessions',{method:'POST',headers:{'X-BB-API-Key':key,'Content-Type':'application/json'},body:JSON.stringify({timeout:90,keepAlive:false,browserSettings:{viewport:{width:1200,height:800},solveCaptchas:false,ignoreCertificateErrors:false}}),redirect:'manual',signal:AbortSignal.timeout(15000)})
 if(!session.ok)return fail('Browserbase declined the session. Check your key, project settings and available minutes.',502)
 const endpoint=new URL(((await session.json()) as {connectUrl:string}).connectUrl)
 if(endpoint.protocol!=='wss:'||!endpoint.hostname.endsWith('.browserbase.com'))throw Error()
 endpoint.protocol='https:'
 const remote=await fetch(endpoint.href,{headers:{Upgrade:'websocket'},redirect:'manual'})
 const ws=remote.webSocket
 if(!ws)throw Error()
 ws.accept()
 let stopped=false,shutdown=()=>{}
 const stream=new ReadableStream<Uint8Array>({
 start(controller){
 const encode=new TextEncoder()
 let id=0,sessionId='',timer:ReturnType<typeof setTimeout>,next:ReturnType<typeof setTimeout>
 function end(reason:string){
 if(stopped)return
 stopped=true;clearTimeout(timer);clearTimeout(next)
 try{ws!.close(1000,'finished')}catch{}
 try{controller.enqueue(encode.encode(reason+'\n'));controller.close()}catch{}
 }
 shutdown=()=>end('done')
 const send=(method:string,params:object={})=>{
 if(stopped)return
 try{ws!.send(JSON.stringify({id:++id,method,params,sessionId:sessionId||undefined}))}catch{end('error')}
 }
 req.signal.addEventListener('abort',()=>end('done'),{once:true})
 timer=setTimeout(()=>end('done'),60000)
 ws.addEventListener('close',()=>end('error'))
 ws.addEventListener('error',()=>end('error'))
 ws.addEventListener('message',e=>{
 if(stopped||typeof e.data!=='string')return
 try{
 const msg=JSON.parse(e.data)
 if(msg.id!==id)return
 if(msg.error||msg.result?.errorText)return end('error')
 if(id===1)return send('Target.attachToTarget',{targetId:msg.result.targetId,flatten:true})
 if(id===2){sessionId=msg.result.sessionId;return send('Page.navigate',{url:u.href})}
 if(id>3){
 if(!msg.result.data)return end('error')
 controller.enqueue(encode.encode(msg.result.data+'\n'))
 }
 next=setTimeout(()=>send('Page.captureScreenshot',{format:'jpeg',quality:68,fromSurface:true}),id===3?600:200)
 }catch{end('error')}
 })
 send('Target.createTarget',{url:'about:blank'})
 },
 cancel(){shutdown()}
 })
 return new Response(stream,{headers:{...headers,'Content-Type':'application/x-ndjson','Content-Encoding':'identity'}})
 }catch{return fail('Could not connect to the remote browser. Try again or use a snapshot.',502)}
}
