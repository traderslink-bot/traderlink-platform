'use client';
import {useEffect,useState,type RefObject} from 'react';

export function useMobileWorkspaceViewport(rootRef:RefObject<HTMLDivElement|null>,enabled:boolean,tabbed:boolean){
  const [height,setHeight]=useState(480);
  useEffect(()=>{
    if(!enabled)return;
    let frame=0;
    const viewport=document.createElement('div');
    // The small viewport stays stable as the mobile browser toolbar moves.
    Object.assign(viewport.style,{position:'fixed',visibility:'hidden',pointerEvents:'none',height:'100vh',width:'0'});
    if(globalThis.CSS?.supports?.('height','100svh'))viewport.style.height='100svh';
    viewport.style.boxSizing='border-box';
    viewport.style.paddingBottom='max(8px, env(safe-area-inset-bottom))';
    document.body.append(viewport);
    const measure=()=>{
      const grid=rootRef.current;
      if(!grid)return;
      const top=grid.getBoundingClientRect().top+window.scrollY;
      const bottomInset=parseFloat(getComputedStyle(viewport).paddingBottom)||8;
      const available=(viewport.getBoundingClientRect().height||window.innerHeight)-Math.max(0,top)-bottomInset;
      setHeight(Math.max(100,Math.floor(available)));
    };
    const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);};
    // Observe viewport geometry only. Live result rows cannot trigger a resize.
    const observer=new ResizeObserver(schedule);
    observer.observe(viewport);
    schedule();
    return()=>{cancelAnimationFrame(frame);observer.disconnect();viewport.remove();};
  },[enabled,tabbed,rootRef]);
  return height;
}
