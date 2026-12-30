"use client";
import {useEffect,useState,type ReactNode} from "react";

export function AppInstall({ children }: { children: ReactNode }) {
  const [offline,setOffline]=useState(false);
  useEffect(()=>{
    if(process.env.NODE_ENV==="production" && "serviceWorker" in navigator){
      navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"}).catch(()=>console.warn("OpenBee offline support unavailable"));
    }
    const connectivity=()=>setOffline(!navigator.onLine);
    connectivity();
    window.addEventListener("online",connectivity);
    window.addEventListener("offline",connectivity);
    return ()=>{
      window.removeEventListener("online",connectivity);
      window.removeEventListener("offline",connectivity);
    };
  },[]);
  return <>{offline&&<p role="status" className="offline-banner">Offline · Reconnect to check availability and send requests.</p>}{children}</>;
}
