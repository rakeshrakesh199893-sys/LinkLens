'use client'
import LocalView from './LocalView'
import {privateChat} from '../lib/address'
import Viewer from './Viewer'
import {useState,useRef,useEffect} from 'react'
import {Clipboard,Link2,ScanLine,History,CircleHelp,LockKeyhole,X,LoaderCircle,Globe,ShieldCheck,TriangleAlert,Info,Trash2} from 'lucide-react'
type Result={filter:"blocked"|"clear"|"unknown"|"test",domain:string,suffix:string,hosts:string[],warnings:string[],issue:string,title:string,description:string,excerpt:string,match:string,protocol:string,status:number}
type Entry={host:string,time:number}
function Verdict({r}:{r:Result}){
 const host=r.hosts.at(-1)
 let kind='unknown',title='Unable to verify',description=r.issue||'The domain safety check was unavailable. Treat this link as unverified.'
 if(r.filter==='test'){
 kind='test';title='Malware warning test'
 description='This address is a test page designed to trigger a malware warning. LinkLens recognized the test URL and skipped the preview.'
 }else if(r.filter==='blocked'){
 kind='danger';title='Potentially harmful'
 description='Cloudflare’s malware and phishing filter blocked '+host+'. Avoid opening this link or entering any information.'
 }else if(r.warnings.length){
 kind='caution';title='Use caution'
 description=r.warnings[0]+' Verify the destination before sharing personal information.'
 }else if(r.filter==='clear'&&!r.issue&&r.status>=200&&r.status<300){
 kind='clear';title='No warning signs found'
 description='Cloudflare’s filter did not flag the domain, and our link checks found no obvious risks. This does not guarantee the page is safe.'
 }
 return <div role="status" className={'verdict '+kind}>
 {kind==='clear'?<ShieldCheck/>:kind==='unknown'||kind==='test'?<Info/>:<TriangleAlert/>}
 <div><h2>{title}</h2><p>{description}</p>
 {kind==='caution'&&r.filter==='unknown'&&<p>The domain safety check was unavailable.</p>}
 </div></div>
}
function Compare({host}:{host:string}){
 const [ref,setRef]=useState('')
 let expected=''
 try{
 const v=ref.trim()
 const u=new URL(/^https?:\/\//i.test(v)?v:'https://'+v)
 if(!u.username&&!u.password&&!u.port&&u.hostname.includes('.'))expected=u.hostname.replace(/\.$/,'')
 }catch{}
 const same=host===expected
 return <div className="compare">
 <label htmlFor="official">Compare with an official address</label>
 <p>Enter a website address you trust from an independent source.</p>
 <input id="official" placeholder="Official domain or URL" value={ref} autoComplete="off" onChange={e=>setRef(e.target.value)}/>
 {ref.trim()&&<p role="status">{!expected?'Enter a valid website address.':same?'Exact hostname match. This does not verify the page content.':host.endsWith('.'+expected)?'The destination is a subdomain of '+expected+'. Confirm that you trust this specific subdomain.':'Different hostnames. The destination is '+host+' and you entered '+expected+'.'}</p>}
 </div>
}
export default function Home(){
 const [url,set]=useState(''),[busy,wait]=useState(false),[error,err]=useState(''),[result,show]=useState<Result|null>(null),[tab,open]=useState(''),[history,save]=useState<Entry[]>([])
 const [local,setLocal]=useState(false)
 const [attempt,increment]=useState(0)
 const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null)
 useEffect(()=>{try{save(JSON.parse(localStorage.getItem('lens-history')||'[]'))}catch{}},[])
 function update(list:Entry[]){save(list);try{localStorage.setItem('lens-history',JSON.stringify(list))}catch{}}
 function modal(name:string){open(name);dialog.current?.showModal()}
 async function check(value:string){
 if(busy)return
 value=value.trim();setLocal(false);set(value);err('');show(null)
 if(!value){input.current?.focus();err('Paste a URL to start your check.');return}
 increment(v=>v+1);if(privateChat(value)){setLocal(true);return}
 wait(true)
 try{
 const response=await fetch('/api/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:value})})
 const data=await response.json() as Result & {error?:string}
 if(data.error){err(data.error);return}
 if(!data.hosts?.length)throw Error()
 show(data)
 update([{host:data.hosts[0],time:Date.now()},...history.filter(e=>e.host!==data.hosts[0])].slice(0,12))
 }catch{err('Could not complete the check. Please try again.')}finally{wait(false)}
 }
 const r=result, viewing=local||busy||!!r
 return <><header><div className="brand"><img src="/favicon.svg" width="33" alt=""/>LinkLens</div><nav><button onClick={()=>modal('How it works')}><CircleHelp/>How it works</button><button onClick={()=>modal('History')}><History/>History</button></nav></header>
 <main className={viewing?'report':''}><section>
 {!viewing&&<img className="hero" src="/shield.svg" alt=""/>}
 <h1>{viewing?'Website preview':<>Check before you <span>click.</span></>}</h1>
 {!viewing&&<p className="lead">Check for signs of harm and preview a website before you open it.</p>}
 <form onSubmit={e=>{e.preventDefault();check(url)}}><div className="field"><Link2/><input disabled={busy} value={url} ref={input} onChange={e=>{setLocal(false);set(e.target.value);err('');show(null)}} placeholder="Paste or type a URL here" aria-label="Website URL" autoComplete="off" spellCheck={false} inputMode="url"/>
 {url?<button type="button" disabled={busy} aria-label="Clear URL" onClick={()=>{setLocal(false);set('');show(null);err('');input.current?.focus()}}><X/></button>:<button type="button" onClick={async()=>{try{const v=await navigator.clipboard.readText();if(!v)throw Error();set(v.trim());err('')}catch{err('Use Ctrl+V, ⌘V or your device’s Paste option.')}input.current?.focus()}}><Clipboard/>Paste</button>}</div>
 <button className="primary" disabled={busy}>{busy?<LoaderCircle className="spin"/>:<ScanLine/>}{busy?'Checking…':'Check URL'}</button></form>
 {!local&&<p className="notice">Use public links only. Thum.io may receive the URL and your IP address and cache the preview.</p>}
 {busy&&<p role="status">Checking the domain and looking for warning signs…</p>}
 {r&&<Verdict r={r}/>}
 {local?<LocalView key={attempt}/>:r&&r.filter!=='blocked'&&r.filter!=='test'&&<Viewer key={attempt} url={url}/>}
 {error&&<p role="alert">{error}</p>}
 {!viewing&&<div className="examples">Try an example
 {['google.com','github.com','wikipedia.org'].map((h,i)=><button key={h} disabled={busy} onClick={()=>check('https://'+h)}>{i===0?<b className="google">G</b>:i===1?<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 0a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.3c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.7-1.4-1.7-1.1-.8.1-.8.1-.8 1.2.1 1.8 1.2 1.8 1.2 1.1 1.9 2.8 1.4 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-6a4.7 4.7 0 0 1 1.3-3.2c-.1-.3-.6-1.6.1-3.3 0 0 1-.3 3.3 1.3a11.6 11.6 0 0 1 6 0c2.3-1.6 3.3-1.3 3.3-1.3.7 1.7.2 3 .1 3.3a4.7 4.7 0 0 1 1.3 3.2c0 4.7-2.8 5.7-5.5 6 .5.4.8 1.2.8 2.3v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 0"/></svg>:<b className="wiki">W</b>}{h}</button>)}</div>}
 {r&&<article><h2>Check details</h2>
 <strong>{r.hosts.at(-1)}</strong> · {r.protocol.slice(0,-1).toUpperCase()} {r.status?' · HTTP '+r.status:''}
 <p>Site domain · <strong>{r.domain}</strong></p>
 {r.hosts.some(h=>h.includes('xn--'))&&<p>International addresses are shown in their encoded form. Use the comparison below to check the original spelling.</p>}
 {r.hosts.length>1&&<p>Redirects · {r.hosts.join(' → ')}</p>}
 {r.warnings.slice(1).map(w=><p key={w}>{w}</p>)}
 <p>{r.match?'The hostname matches '+r.match+' in our reference list.':'We could not confirm the owner of this domain.'} These checks cannot guarantee safety.</p>
 <Compare host={r.hosts.at(-1)!}/><hr/><h3><Globe/>Page text</h3>{r.issue&&<p>{r.issue}</p>}<strong dir="auto">{r.title}</strong><p dir="auto">{r.description}</p><p dir="auto">{r.excerpt}</p></article>}
 </section></main>
 <footer><LockKeyhole/>Only check public links. <button onClick={()=>modal('Privacy')}>Privacy</button></footer>
 <dialog ref={dialog} onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}><div><button className="close" aria-label="Close" onClick={()=>dialog.current?.close()}><X/></button><h2>{tab}</h2>
 {tab==='History'?history.length?<><p>Select a domain to check its homepage again.</p>{history.map(e=><button className="entry" key={e.host} onClick={()=>{dialog.current?.close();check(e.host)}}>{e.host}<small>{new Date(e.time).toLocaleDateString()}</small></button>)}<button className="clear" onClick={()=>update([])}><Trash2/>Clear history</button></>:<p>No checks yet. Domains you check will appear here on this device.</p>:tab==='Privacy'?<p>LinkLens sends hostnames to Cloudflare for a malware and phishing check. For eligible links it requests the page from its host and sends the public URL to Thum.io for a screenshot. Thum.io may cache the image. Avoid private links, reset links and URLs containing tokens. Up to 12 recent domains and times are saved in this browser. Clear them from History.</p>:<><h3>Check the address</h3><p>We check the domain and redirect hosts with Cloudflare’s malware and phishing filter. This does not scan downloaded files or individual pages for malware. We also look for redirects, unencrypted connections and some misleading spellings. We identify the site domain using the Public Suffix List, including international domains. A few familiar brands have built-in comparisons. For any site, you can compare the destination with an official address you already trust.</p><h3>Preview the page</h3><p>We request the public page and extract text without running its scripts. Thum.io automatically provides a screenshot when available. For an optional live view, expand Live cast and enter a Browserbase key. Some sites block previews.</p><h3>Decide whether to trust it</h3><p>Page text can be misleading. This check cannot verify ownership or detect all scams or malware. Confirm the domain independently before sharing sensitive details.</p></>}
 </div></dialog></>
}
