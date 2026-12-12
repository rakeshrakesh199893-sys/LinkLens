type Finding='blocked'|'clear'|'unknown'|'test'
export async function reputation(u:URL,signal:AbortSignal):Promise<Finding>{
 const host=u.hostname
 if(host==='malware.testcategory.com'||(host==='testsafebrowsing.appspot.com'&&u.pathname==='/s/malware.html'))return 'test'
 const timeout=new AbortController()
 const abort=()=>timeout.abort()
 const timer=setTimeout(abort,2400)
 signal.addEventListener('abort',abort,{once:true})
 try{
 if(signal.aborted)return 'unknown'
 const res=await fetch('https://security.cloudflare-dns.com/dns-query?type=A&name='+encodeURIComponent(host),{headers:{accept:'application/dns-json'},redirect:'manual',signal:timeout.signal})
 if(!res.ok)return 'unknown'
 const data=await res.json() as {Status:number,Answer?:{type:number,data:string}[]}
 const addresses=data.Answer?.filter(a=>a.type===1).map(a=>a.data)
 if(data.Status!==0||!addresses?.length)return 'unknown'
 if(addresses.includes('0.0.0.0'))return 'blocked'
 return 'clear'
 }catch{return 'unknown'}finally{clearTimeout(timer);signal.removeEventListener('abort',abort)}
}
