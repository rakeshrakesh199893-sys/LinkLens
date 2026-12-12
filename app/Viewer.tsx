'use client'
import {validate} from '../lib/address'
import {useState,useRef,useEffect} from 'react'
import {MonitorPlay,Maximize,Square,RefreshCw,LoaderCircle,Globe} from 'lucide-react'
export default function Viewer({url}:{url:string}){
 const [busy,run]=useState(false),[frame,draw]=useState(''),[message,say]=useState('')
 const control=useRef<AbortController|null>(null),secret=useRef<HTMLInputElement>(null),screen=useRef<HTMLDivElement>(null)
 useEffect(()=>{
 const timer=setTimeout(()=>start(),0)
 return ()=>{clearTimeout(timer);control.current?.abort()}
 },[url])
 useEffect(()=>()=>{if(frame.startsWith('blob:'))URL.revokeObjectURL(frame)},[frame])
 function stop(){control.current?.abort();say('Stopped');run(false)}
 async function start(cast=false){
 let address:URL
 try{address=validate(new URL(/^[\w+.-]+:/.test(url)?url:'https://'+url))}catch{say('Enter a public website address.');return}
 const key=cast?secret.current?.value.trim():undefined
 if(cast&&!key){secret.current?.focus();secret.current?.reportValidity();return}
 if(cast&&secret.current)secret.current.value=''
 const c=new AbortController()
 control.current=c
 draw('');run(true);say(cast?'Connecting to the remote browser…':'Loading website preview…')
 let seen=false
 try{
 const res=await fetch('/api/cast',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url,mode:cast?'live':'still',key}),signal:c.signal})
 if(c.signal.aborted)return
 if(!cast&&res.status===502){
 const image=new Image()
 image.referrerPolicy='no-referrer'
 const src='https://image.thum.io/get/width/1200/crop/850/noanimate/'+address.href
 say('Loading the screenshot directly from Thum.io…')
 image.src=src
 c.signal.addEventListener('abort',()=>image.removeAttribute('src'),{once:true})
 await image.decode()
 if(!c.signal.aborted){draw(src);say('Still image · may be cached')}
 return
 }
 if(!res.ok){const data=await res.json() as {error:string};say(data.error||'Preview unavailable.');return}
 if(!cast){const image=await res.blob();if(!c.signal.aborted){draw(URL.createObjectURL(image));say('Still image · may be cached')}return}
 const reader=res.body!.getReader(),decoder=new TextDecoder()
 let buffer=''
 while(!c.signal.aborted){
 const {done,value}=await reader.read()
 if(done)break
 buffer+=decoder.decode(value,{stream:true})
 const lines=buffer.split('\n')
 buffer=lines.pop()||''
 for(const line of lines){
 if(c.signal.aborted)return
 if(line==='error')throw Error()
 if(line==='done'){say(seen?'Cast ended · last frame':'No frames received.');return}
 if(line.startsWith('/9j/')){draw('data:image/jpeg;base64,'+line);say('Live · view only');seen=true}
 }
 }
 if(!c.signal.aborted)say(seen?'Cast ended · last frame':'No frames received.')
 }catch{if(!c.signal.aborted)say('Preview interrupted. Try again or check the page text below.')}
 finally{if(!c.signal.aborted)run(false)}
 }
 return <div className="visual">
 <div className="screen" ref={screen}>
 <div className="bar"><Globe/><b dir="ltr">{url}</b>
 {busy?<button onClick={stop} aria-label="Stop preview"><Square/>Stop</button>:<button onClick={()=>start()} title="Request another screenshot" aria-label="Refresh preview"><RefreshCw/></button>}
 {frame&&<button onClick={()=>document.fullscreenElement?document.exitFullscreen():screen.current?.requestFullscreen?.()} aria-label="Toggle fullscreen"><Maximize/></button>}</div>
 {frame?<img referrerPolicy="no-referrer" alt="Website preview of the submitted URL" src={frame} draggable={false} onError={()=>{say('Image unavailable. Check the page text below.');draw('')}}/>:
 <div className="waiting" role="status">{busy&&<LoaderCircle className="spin"/>}{message||'Preparing preview…'}{!busy&&message&&<button onClick={()=>start()}>Try again</button>}</div>}
 </div>
 <div className="caption"><small>{frame?message:'Website screenshot'}</small>
 <details><summary><MonitorPlay/>Live cast</summary>
 <p>Watch a remote browser for up to 60 seconds. Browserbase receives the URL and may record the session. Usage charges may apply.</p>
 <input ref={secret} type="password" required aria-label="Browserbase API key" placeholder="Browserbase API key" autoComplete="off" onKeyDown={e=>{if(e.key==='Enter'&&!busy)start(true)}}/>
 <small>LinkLens forwards the key for this request and keeps it out of history.</small>
 <div className="actions"><button disabled={busy} onClick={()=>start(true)}>Start live cast</button></div>
 </details></div>
 </div>
}
