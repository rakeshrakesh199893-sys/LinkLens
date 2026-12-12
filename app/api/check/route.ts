import {reputation} from '../../../lib/reputation'
import {validate} from '../../../lib/address'
import { parse } from 'tldts'
const domainInfo=(host:string)=>parse(host,{allowPrivateDomains:true})
const brands:Record<string,string>={google:'google.com',github:'github.com',wikipedia:'wikipedia.org',microsoft:'microsoft.com',apple:'apple.com',amazon:'amazon.com',paypal:'paypal.com',instagram:'instagram.com',facebook:'facebook.com',netflix:'netflix.com',linkedin:'linkedin.com',openai:'openai.com',chatgpt:'chatgpt.com',youtube:'youtube.com'}
function reply(data:any,status=200){return Response.json(data,{status,headers:{'Cache-Control':'no-store'}})}
export async function POST(req:Request){
 let u:URL
 try{
 if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>5000)throw Error()
 const {url}=await req.json() as {url:string}
 if(!url||url.length>2048||/[\\\r\n]/.test(url))throw Error()
 u=validate(new URL(/^[\w+.-]+:/.test(url)?url:'https://'+url))
 }catch{return reply({error:'Enter a public web address like example.com, without login details or a custom port.'},400)}
 let filter:'clear'|'unknown'|'blocked'|'test'='clear'
 const hosts:string[]=[],warnings=new Set<string>()
 let title='',description='',excerpt='',issue='',status=0,match=''
 const control=new AbortController(), timer=setTimeout(()=>control.abort(),9000)
 try{
 for(let i=0;i<=5;i++){
 const h=u.hostname
 hosts.push(h)
 if(u.protocol==='http:')warnings.add('Part of the link uses unencrypted HTTP.')
 status=0
 const info=domainInfo(h)
 if(!info.isIcann&&!info.isPrivate)warnings.add('Unrecognized domain ending. Check the address carefully.')
 
 if((info.subdomain||'').split('.').length>=3)warnings.add('Several subdomains can make the actual domain harder to spot.')
 match=''
 for(const [name,domain] of Object.entries(brands)){
 if(h===domain||h==='www.'+domain)match=domain
 else if(!h.endsWith('.'+domain)&&info.domainWithoutSuffix!==name&&[info.subdomain,info.domainWithoutSuffix].join('.').split(/[.-]/).some(part=>part.replace(/0/g,'o').replace(/1/g,'l')===name))warnings.add(h+' resembles a brand name but is outside '+domain+'.')
 }
 const finding=await reputation(u,control.signal)
 if(finding==='blocked'||finding==='test'){
 filter=finding
 issue='The preview was skipped.'
 break
 }
 if(finding==='unknown')filter='unknown'
 const r=await fetch(u.toString(),{redirect:'manual',signal:control.signal,headers:{Accept:'text/html,application/xhtml+xml','User-Agent':'LinkLens/1.0 (public page preview)'}})
 status=r.status
 if([301,302,303,307,308].includes(status)&&r.headers.has('location')){
 await r.body?.cancel()
 if(i===5){issue='Too many redirects to reach a final page.';break}
 try{u=validate(new URL(r.headers.get('location')!,u))}catch{issue='The redirect points to an unsupported address.';break}
 continue
 }
 if(!r.ok||!r.headers.get('content-type')?.match(/text\/html|application\/xhtml/i)||!r.body){
 issue=!r.ok?'The site returned HTTP '+status+' and did not provide a preview.':'This link does not return a previewable HTML page.'
 await r.body?.cancel(); break
 }
 let skip=0,size=0
 const reader=new HTMLRewriter()
 .on('input',{element(e){
 if(e.getAttribute('type')?.toLowerCase()==='password'&&u.protocol==='http:')warnings.add('The page asks for a password over an unencrypted connection.')
 }})
 .on('form',{element(e){
 const action=e.getAttribute('action')
 if(!action)return
 try{
 const target=new URL(action,u)
 if(target.protocol==='http:')warnings.add('A form sends information over unencrypted HTTP.')
 if(target.hostname&&domainInfo(target.hostname).domain!==info.domain)warnings.add('A form sends information to another domain ('+target.hostname+'). Confirm this before submitting.')
 }catch{}
 }})
 .on('title',{text(t){if(title.length<300)title+=t.text}})
 .on('meta',{element(e){if(['description','og:description'].includes((e.getAttribute('name')||e.getAttribute('property')||'').toLowerCase())&&!description)description=(e.getAttribute('content')||'').slice(0,500)}})
 .on('script, style, noscript, template, svg, nav, footer, header',{element(e){skip++;e.onEndTag(()=>{skip--})}})
 .on('body',{text(t){if(!skip&&excerpt.length<1500)excerpt+=t.text+(t.lastInTextNode?' ':'')}})
 .transform(r as any).body!.getReader()
 while(size<800000&&excerpt.length<1500){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength}
 await reader.cancel()
 break
 }
 }catch{issue=control.signal.aborted?'The page took too long to respond.':'The page could not be retrieved. It may be offline or restrict automated previews.'}finally{clearTimeout(timer)}
 const clean=(s:string,n:number)=>s.replace(/[\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim().slice(0,n)
 if(hosts.some(h=>h.replace(/^www\./,'')!==hosts[0].replace(/^www\./,'')))warnings.add('The link redirects to another host. Check the destination carefully.')
 if(!issue&&!(title+description+excerpt).trim())issue='No readable text found. This page may require JavaScript.'
 const final=domainInfo(u.hostname)
 return reply({filter,domain:final.domain||u.hostname,suffix:final.publicSuffix,hosts,warnings:[...warnings],title:clean(title,180),description:clean(description,320),excerpt:clean(excerpt,650),issue,status,match,protocol:u.protocol})
}
