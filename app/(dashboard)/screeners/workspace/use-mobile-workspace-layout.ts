'use client';
import {useEffect,useState} from 'react';
import {mergeMobileLayoutSave,defaultMobileLayout,defaultMobileLayouts,readMobileLayouts,type MobileLayout,type MobileLayouts,type MobileOrientation} from './scanner-mobile-layout';
import {workspaceLayoutSaveName} from './workspace-layout-name';
type DraftSnapshot={name:string;sourceName:string;layout:MobileLayout};
type Draft=DraftSnapshot&{history:DraftSnapshot[]};
const snapshot=({name,sourceName,layout}:DraftSnapshot):DraftSnapshot=>({name,sourceName,layout});
export function useMobileWorkspaceLayout(owner:string|null|undefined,orientation:MobileOrientation,watchlistDefault=false){
 const key=owner?`traderslink.workspace.mobile.v1:${owner}`:null;
 const [state,setState]=useState<{key:string|null;value:MobileLayouts}>(()=>({key:null,value:defaultMobileLayouts(watchlistDefault)}));
 const [drafts,setDrafts]=useState<Partial<Record<MobileOrientation,Draft>>>({});
 const [error,setError]=useState('');
 useEffect(()=>{const frame=requestAnimationFrame(()=>{let value=defaultMobileLayouts(watchlistDefault);try{if(key){const saved=localStorage.getItem(key);value=readMobileLayouts(JSON.parse(saved??'null'),watchlistDefault);if(saved===null){const mode=localStorage.getItem('traderslink.scanner.mobile-layout.v1')==='tabs'?'tabs':'stacked';for(const lane of ['portrait','landscape'] as const)value[lane].layouts[0].layout.mode=mode;}}}catch{/* Defaults remain usable. */}setState({key,value});setDrafts({});setError('');});return()=>cancelAnimationFrame(frame);},[key,watchlistDefault]);
 const ready=!!key&&state.key===key;
 const value=state.key===key?state.value:defaultMobileLayouts(watchlistDefault),lane=value[orientation];
 const draft=state.key===key?drafts[orientation]:undefined;
 const layout=draft?.layout??lane.layouts.find(l=>l.name===lane.active)?.layout??defaultMobileLayout(orientation,watchlistDefault);
 const persist=(next:MobileLayouts)=>{
  if(!ready)return false;
  try{
   const saved=localStorage.getItem(key!);const latest=saved===null?value:readMobileLayouts(JSON.parse(saved),watchlistDefault);
   let merged:MobileLayouts;
   try{merged=mergeMobileLayoutSave(value,next,latest,orientation);}catch{setState({key,value:latest});setError('This layout changed in another tab. Cancel and reopen it, or save with a different name.');return false;}
   localStorage.setItem(key!,JSON.stringify(merged));setState({key,value:merged});setError('');return true;
  }catch{setError('Changes could not be saved. Your saved layout is unchanged. Try again.');return false;}
 };
 const update=(next:MobileLayout)=>{
  if(!ready)return;
  if(draft)setDrafts(old=>({...old,[orientation]:{...draft,layout:next,history:[...draft.history.slice(-19),snapshot(draft)]}}));
  else persist({...value,[orientation]:{...lane,layouts:[...lane.layouts.filter(l=>l.name!==lane.active),{name:lane.active,layout:next}]}});
 };
 const saveName=draft?workspaceLayoutSaveName(draft.name,lane.layouts):lane.active;
 const replacing=!!draft&&lane.layouts.some(item=>item.name===saveName);
 const renaming=!!draft&&!!draft.sourceName&&saveName!==draft.sourceName&&!replacing;
 const cancel=()=>{setDrafts(old=>({...old,[orientation]:undefined}));setError('');};
 return {layout,lane,editing:!!draft,name:draft?.name??lane.active,selectedName:draft?.sourceName??lane.active,saveName,replacing,renaming,error,ready,
  clearError:()=>setError(''),
  update,start:()=>{if(!ready)return;setDrafts(old=>({...old,[orientation]:{name:lane.active,sourceName:lane.active,layout,history:[]}}));},cancel,
  setName:(name:string)=>{if(draft)setDrafts(old=>({...old,[orientation]:{...draft,name}}));},
  select:(name:string)=>{const selected=lane.layouts.find(l=>l.name===name);if(selected&&draft)setDrafts(old=>({...old,[orientation]:{name,sourceName:name,layout:selected.layout,history:[...draft.history.slice(-19),snapshot(draft)]}}));},
  save:(confirmedName?:string,rename=false)=>{
   if(!ready||!draft||(replacing&&confirmedName!==saveName))return false;
   const layouts=lane.layouts.filter(item=>item.name!==saveName&&(!(rename&&renaming)||item.name!==draft.sourceName));
   if(!persist({...value,[orientation]:{active:saveName,layouts:[...layouts,{name:saveName,layout:draft.layout}]}}))return false;
   cancel();return true;
  },
  reset:()=>update(defaultMobileLayout(orientation,watchlistDefault)),canUndo:!!draft?.history.length,
  undo:()=>{if(draft?.history.length)setDrafts(old=>({...old,[orientation]:{...draft,...draft.history.at(-1)!,history:draft.history.slice(0,-1)}}));},
 };
}
