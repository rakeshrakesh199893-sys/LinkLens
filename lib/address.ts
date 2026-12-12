export function validate(u:URL){
 u.hostname=u.hostname.replace(/\.$/, "")
 const h=u.hostname
 if(privateChat(u.href))throw Error()
 if(!['https:','http:'].includes(u.protocol)||u.port||u.username||u.password||!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,58}[a-z0-9])$/.test(h)||/\.(local|internal|localhost|lan|home|test|invalid|onion|arpa|localdomain|nip\.io|sslip\.io)$/.test(h)||h.length>253)throw Error()
 u.hash=''
 return u
}

export function privateChat(value:string){
 try{
 const u=new URL(/^[\w+.-]+:/.test(value)?value:'https://'+value)
 return /(^|\.)(chatgpt\.com|chat\.openai\.com)\.?$/i.test(u.hostname)&&/\/c\//i.test(decodeURIComponent(u.pathname.replace(/%2f/ig,'/').replace(/%63/ig,'c').replace(/%(?![0-9a-f]{2})/ig,'%25')))
 }catch{return /chatgpt\.com.*\/c\//i.test(value)}
}
