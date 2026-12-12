'use client'
import {useRef,useState,useEffect} from 'react'
import {MonitorPlay,LockKeyhole,Image,Square} from 'lucide-react'

export default function LocalView(){
 const video=useRef<HTMLVideoElement>(null),capture=useRef<MediaStream|null>(null),file=useRef<HTMLInputElement>(null)
 const [active,setActive]=useState(false),[error,setError]=useState(''),[photo,setPhoto]=useState('')
 const generation=useRef(0)
 function release(){
 generation.current++
 capture.current?.getTracks().forEach(track=>track.stop())
 capture.current=null
 if(video.current)video.current.srcObject=null
 }
 function stop(){release();setActive(false);setPhoto('');setError('')}
 useEffect(()=>()=>release(),[])
 useEffect(()=>()=>{if(photo)URL.revokeObjectURL(photo)},[photo])
 async function start(){
 stop()
 const id=generation.current
 if(!navigator.mediaDevices?.getDisplayMedia){setError('Tab sharing is unavailable here. Choose a screenshot instead.');return}
 try{
 const stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser'},audio:false})
 if(id!==generation.current){stream.getTracks().forEach(t=>t.stop());return}
 capture.current=stream
 const track=stream.getVideoTracks()[0]
 if(track.getSettings().displaySurface&&track.getSettings().displaySurface!=='browser'){
 stop();setError('Choose a single browser tab instead of your entire screen or window.');return
 }
 track.onended=()=>{if(id===generation.current)stop()}
 video.current!.srcObject=stream
 setActive(true)
 await video.current!.play()
 }catch{if(id===generation.current){stop();setError('Tab sharing did not start. Choose a tab in a supported desktop browser or select a screenshot.')}}
 }
 return <article className="local">
 <h2><LockKeyhole/>Private ChatGPT conversation</h2>
 <p>This link needs your signed-in session. LinkLens kept it on this device and skipped the remote check.</p>
 <p>To see the conversation here, choose the ChatGPT tab you already have open. You can also view a screenshot from your device.</p>
 <div className="actions">
 {active||photo?<button onClick={stop}><Square/>Close preview</button>:<>
 <button onClick={start}><MonitorPlay/>Show my tab</button>
 <button onClick={()=>file.current?.click()}><Image/>Choose screenshot</button></>}
 </div>
 <input type="file" hidden ref={file} accept="image/png,image/jpeg,image/webp" onChange={e=>{
 const image=e.target.files?.[0];e.target.value=''
 if(!image)return
 stop()
 if(!['image/png','image/jpeg','image/webp'].includes(image.type)){setError('Choose a PNG, JPEG or WebP image.');return}
 setPhoto(URL.createObjectURL(image))
 }}/>
 {error&&<p role="alert">{error}</p>}
 <video hidden={!active} ref={video} autoPlay playsInline muted/>
 {photo&&<img src={photo} alt="Selected screenshot" onError={()=>{stop();setError('Could not display this file.')}}/>}
 <p className="notice">Only you can see this preview. LinkLens does not upload it or verify its contents.</p>
 </article>
}
