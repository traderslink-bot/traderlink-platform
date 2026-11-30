import {act} from 'react';
import {MobileWorkspaceLayoutEditor} from './scanner-mobile-layout-editor';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {useMobileWorkspaceLayout} from '@/app/(dashboard)/screeners/workspace/use-mobile-workspace-layout';
import type {MobileOrientation} from '@/app/(dashboard)/screeners/workspace/scanner-mobile-layout';
Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});
function renderHook<P extends object=Record<string,never>>(run:(p:P)=>ReturnType<typeof useMobileWorkspaceLayout>,options:{initialProps:P}={initialProps:{} as P}){
 const result={} as {current:ReturnType<typeof useMobileWorkspaceLayout>};const root=createRoot(document.createElement('div'));
 function Probe(props:P){result.current=run(props);return null;}
 act(()=>root.render(<Probe {...options.initialProps}/>));
 return {result,rerender:(props:P)=>act(()=>root.render(<Probe {...props}/>)),unmount:()=>act(()=>root.unmount())};
}
async function waitFor(check:()=>void){for(let i=0;i<30;i++){try{check();return;}catch{await act(async()=>{await new Promise(r=>setTimeout(r,20));});}}check();}
beforeEach(()=>localStorage.clear());
afterEach(()=>vi.restoreAllMocks());
it('saves mobile only and isolates named layouts, both orientations and accounts',async()=>{
 localStorage.setItem('traderslink.scanner.desktop-layout.v3','desktop sentinel');
 const {result,rerender,unmount}=renderHook(({owner,orientation}:{owner:string;orientation:MobileOrientation})=>useMobileWorkspaceLayout(owner,orientation),{initialProps:{owner:'a',orientation:'portrait' as MobileOrientation}});
 await waitFor(()=>expect(result.current.ready).toBe(true));act(()=>result.current.start());act(()=>{result.current.setName('Phone');});act(()=>result.current.update({...result.current.layout,heights:{gainers:.6},mode:'stacked'}));act(()=>result.current.save());expect(result.current.layout.heights.gainers).toBe(.6);
 rerender({owner:'a',orientation:'landscape'});expect(result.current.layout.columns).toBe(2);expect(result.current.layout.heights.gainers).toBeUndefined();act(()=>result.current.update({...result.current.layout,columns:1}));
 rerender({owner:'a',orientation:'portrait'});expect(result.current.layout.heights.gainers).toBe(.6);expect(result.current.name).toBe('Phone');
 rerender({owner:'b',orientation:'portrait'});await waitFor(()=>expect(result.current.ready).toBe(true));expect(result.current.layout.heights.gainers).toBeUndefined();expect(localStorage.getItem('traderslink.scanner.desktop-layout.v3')).toBe('desktop sentinel');unmount();
 const reopened=renderHook(()=>useMobileWorkspaceLayout('a','portrait'));await waitFor(()=>expect(reopened.result.current.ready).toBe(true));expect(reopened.result.current.layout.heights.gainers).toBe(.6);reopened.unmount();
});
it('retains drafts across rotation, supports Undo and Cancel, and resets only edited lane',async()=>{
 const {result,rerender}=renderHook(({orientation}:{orientation:MobileOrientation})=>useMobileWorkspaceLayout('a',orientation),{initialProps:{orientation:'portrait' as MobileOrientation}});await waitFor(()=>expect(result.current.ready).toBe(true));
 act(()=>result.current.start());act(()=>result.current.update({...result.current.layout,heights:{gainers:.4}}));rerender({orientation:'landscape'});expect(result.current.editing).toBe(false);act(()=>result.current.update({...result.current.layout,columns:1}));rerender({orientation:'portrait'});expect(result.current.editing).toBe(true);expect(result.current.layout.heights.gainers).toBe(.4);act(()=>result.current.undo());expect(result.current.layout.heights.gainers).toBeUndefined();act(()=>result.current.update({...result.current.layout,heights:{momentum:.8}}));act(()=>result.current.cancel());expect(result.current.layout.heights.momentum).toBeUndefined();rerender({orientation:'landscape'});expect(result.current.layout.columns).toBe(1);act(()=>result.current.start());act(()=>result.current.reset());expect(result.current.layout.columns).toBe(2);act(()=>result.current.cancel());expect(result.current.layout.columns).toBe(1);
});

it('seeds existing mobile Tabs choice once without importing desktop geometry',async()=>{localStorage.setItem('traderslink.scanner.mobile-layout.v1','tabs');localStorage.setItem('traderslink.scanner.desktop-layout.v3','desktop sentinel');const {result,unmount}=renderHook(()=>useMobileWorkspaceLayout('a','portrait'));await waitFor(()=>expect(result.current.ready).toBe(true));expect(result.current.layout.mode).toBe('tabs');expect(result.current.layout.heights).toEqual({});act(()=>result.current.update({...result.current.layout,mode:'stacked'}));unmount();const reopened=renderHook(()=>useMobileWorkspaceLayout('a','portrait'));await waitFor(()=>expect(reopened.result.current.ready).toBe(true));expect(reopened.result.current.layout.mode).toBe('stacked');reopened.unmount();});

it('undo restores layout name and selected source as well as arrangement',async()=>{
 const {result,unmount}=renderHook(()=>useMobileWorkspaceLayout('a','portrait'));await waitFor(()=>expect(result.current.ready).toBe(true));
 act(()=>result.current.start());act(()=>result.current.setName('First'));act(()=>result.current.update({...result.current.layout,heights:{gainers:.5}}));act(()=>result.current.save());
 act(()=>result.current.start());act(()=>result.current.setName('Second'));act(()=>result.current.update({...result.current.layout,heights:{gainers:.8}}));act(()=>result.current.save());
 act(()=>result.current.start());act(()=>result.current.select('First'));expect(result.current.name).toBe('First');act(()=>result.current.undo());expect(result.current.name).toBe('Second');expect(result.current.selectedName).toBe('Second');expect(result.current.layout.heights.gainers).toBe(.8);act(()=>result.current.save('Second'));expect(result.current.lane.layouts.find(l=>l.name==='First')!.layout.heights.gainers).toBe(.5);unmount();
});
it('save failure keeps draft and original storage; retry commits once',async()=>{
 const {result,unmount}=renderHook(()=>useMobileWorkspaceLayout('a','portrait'));await waitFor(()=>expect(result.current.ready).toBe(true));act(()=>result.current.start());act(()=>result.current.setName('Retry'));act(()=>result.current.update({...result.current.layout,heights:{gainers:.6}}));const before=localStorage.getItem('traderslink.workspace.mobile.v1:a');const failed=vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('quota');});let saved:boolean|undefined;act(()=>{saved=result.current.save();});expect(saved).toBe(false);expect(result.current.editing).toBe(true);expect(result.current.layout.heights.gainers).toBe(.6);expect(result.current.lane.active).toBe('');expect(localStorage.getItem('traderslink.workspace.mobile.v1:a')).toBe(before);expect(result.current.error).not.toBe('');failed.mockRestore();act(()=>{saved=result.current.save();});expect(saved).toBe(true);expect(result.current.editing).toBe(false);expect(result.current.error).toBe('');expect(JSON.parse(localStorage.getItem('traderslink.workspace.mobile.v1:a')!).portrait.active).toBe('Retry');unmount();
});
it('ignores edits before account hydration without overwriting its stored layout',async()=>{
 const {result,rerender,unmount}=renderHook(({owner}:{owner:string})=>useMobileWorkspaceLayout(owner,'portrait'),{initialProps:{owner:'a'}});await waitFor(()=>expect(result.current.ready).toBe(true));const existing=JSON.stringify({portrait:{active:'Kept',layouts:[{name:'Kept',layout:{...result.current.layout,heights:{gainers:.9}}}]}});localStorage.setItem('traderslink.workspace.mobile.v1:b',existing);rerender({owner:'b'});expect(result.current.ready).toBe(false);act(()=>{result.current.update({...result.current.layout,heights:{gainers:.5}});result.current.start();});expect(localStorage.getItem('traderslink.workspace.mobile.v1:b')).toBe(existing);await waitFor(()=>expect(result.current.ready).toBe(true));expect(result.current.layout.heights.gainers).toBe(.9);unmount();
});

it('merges saves from separate tabs into different orientations and named layouts',async()=>{
 const p=renderHook(()=>useMobileWorkspaceLayout('a','portrait')),l=renderHook(()=>useMobileWorkspaceLayout('a','landscape'));await waitFor(()=>expect(p.result.current.ready&&l.result.current.ready).toBe(true));act(()=>p.result.current.start());act(()=>p.result.current.setName('Phone'));act(()=>p.result.current.update({...p.result.current.layout,heights:{gainers:.6}}));act(()=>p.result.current.save());act(()=>l.result.current.start());act(()=>l.result.current.setName('Wide'));act(()=>l.result.current.update({...l.result.current.layout,columns:1}));act(()=>l.result.current.save());const saved=JSON.parse(localStorage.getItem('traderslink.workspace.mobile.v1:a')!);expect(saved.portrait.layouts.find((x:{name:string})=>x.name==='Phone').layout.heights.gainers).toBe(.6);expect(saved.landscape.active).toBe('Wide');expect(saved.landscape.layouts.find((x:{name:string})=>x.name==='Wide').layout.columns).toBe(1);p.unmount();l.unmount();
});
it('protects a newer same-name layout from stale-tab overwrite, allowing Save as another name',async()=>{
 const seed=renderHook(()=>useMobileWorkspaceLayout('a','portrait'));await waitFor(()=>expect(seed.result.current.ready).toBe(true));act(()=>seed.result.current.start());act(()=>seed.result.current.setName('Phone'));act(()=>seed.result.current.save());seed.unmount();
 const a=renderHook(()=>useMobileWorkspaceLayout('a','portrait')),b=renderHook(()=>useMobileWorkspaceLayout('a','portrait'));await waitFor(()=>expect(a.result.current.ready&&b.result.current.ready).toBe(true));act(()=>a.result.current.start());act(()=>b.result.current.start());act(()=>a.result.current.update({...a.result.current.layout,heights:{gainers:.5}}));act(()=>b.result.current.update({...b.result.current.layout,heights:{gainers:.8}}));act(()=>a.result.current.save('Phone'));let ok:boolean|undefined;act(()=>{ok=b.result.current.save('Phone');});expect(ok).toBe(false);expect(b.result.current.editing).toBe(true);expect(b.result.current.error).toContain('another tab');expect(b.result.current.layout.heights.gainers).toBe(.8);act(()=>b.result.current.setName('Copy'));act(()=>{ok=b.result.current.save();});expect(ok).toBe(true);const saved=JSON.parse(localStorage.getItem('traderslink.workspace.mobile.v1:a')!);expect(saved.portrait.layouts.find((x:{name:string})=>x.name==='Phone').layout.heights.gainers).toBe(.5);expect(saved.portrait.layouts.find((x:{name:string})=>x.name==='Copy').layout.heights.gainers).toBe(.8);a.unmount();b.unmount();
});
it('keeps unrelated named layouts created from another stale tab',async()=>{
 const a=renderHook(()=>useMobileWorkspaceLayout('a','portrait')),b=renderHook(()=>useMobileWorkspaceLayout('a','portrait'));await waitFor(()=>expect(a.result.current.ready&&b.result.current.ready).toBe(true));act(()=>a.result.current.start());act(()=>a.result.current.setName('A'));act(()=>a.result.current.save());act(()=>b.result.current.start());act(()=>b.result.current.setName('B'));act(()=>b.result.current.save());const names=JSON.parse(localStorage.getItem('traderslink.workspace.mobile.v1:a')!).portrait.layouts.map((l:{name:string})=>l.name);expect(names).toContain('A');expect(names).toContain('B');a.unmount();b.unmount();
});

it('auto-names Default edits, confirms overwrites, and supports an explicit rename',async()=>{
 const {result,unmount}=renderHook(()=>useMobileWorkspaceLayout('a','portrait'));
 await waitFor(()=>expect(result.current.ready).toBe(true));
 act(()=>result.current.start());
 act(()=>result.current.update({...result.current.layout,heights:{gainers:.7}}));
 expect(result.current.saveName).toBe('Layout 1');
 act(()=>expect(result.current.save()).toBe(true));
 expect(result.current.lane.layouts.find(layout=>layout.name==='')?.layout.heights).toEqual({});
 act(()=>result.current.start());
 act(()=>result.current.update({...result.current.layout,heights:{gainers:.8}}));
 act(()=>expect(result.current.save()).toBe(false));
 expect(result.current.lane.layouts.find(layout=>layout.name==='Layout 1')?.layout.heights.gainers).toBe(.7);
 act(()=>expect(result.current.save('Layout 1')).toBe(true));
 act(()=>result.current.start());
 act(()=>result.current.setName('Opening Bell'));
 act(()=>expect(result.current.save(undefined,true)).toBe(true));
 expect(result.current.lane.active).toBe('Opening Bell');
 expect(result.current.lane.layouts.map(layout=>layout.name)).toEqual(['','Opening Bell']);
 expect(result.current.layout.heights.gainers).toBe(.8);
 unmount();
});

it('lets the top-nav check save Default and asks before replacing a saved layout',async()=>{
 const host=document.body.appendChild(document.createElement('div'));
 const root=createRoot(host);
 const addCard={available:false,onOpen:vi.fn(),onAdd:vi.fn()};
 function MobileEditor(){
  const editor=useMobileWorkspaceLayout('a','portrait');
  return <MobileWorkspaceLayoutEditor addCard={addCard} editor={editor} orientation="portrait"/>;
 }
 const button=(label:string)=>document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
 const click=(element:HTMLButtonElement)=>act(async()=>element.click());
 try{
  await act(async()=>root.render(<MobileEditor/>));
  await waitFor(()=>expect(button('Edit layout')?.disabled).toBe(false));
  expect(button('Edit layout')?.querySelector('[data-testid="DashboardCustomizeOutlinedIcon"]')).not.toBeNull();
  await click(button('Edit layout')!);
  expect(button('Layout settings')?.querySelector('[data-testid="ViewQuiltOutlinedIcon"]')).not.toBeNull();
  await click(button('Close layout settings')!);
  expect(button('Save')?.disabled).toBe(false);
  await click(button('Save')!);
  await waitFor(()=>expect(button('Edit layout')).not.toBeNull());
  expect(JSON.parse(localStorage.getItem('traderslink.workspace.mobile.v1:a')!).portrait.active).toBe('Layout 1');
  await click(button('Edit layout')!);
  await click(button('Close layout settings')!);
  await click(button('Save')!);
  const confirmation=document.querySelector('[role="dialog"][aria-labelledby="replace-mobile-layout-title"]');
  expect(confirmation?.textContent).toContain('Replace “Layout 1”');
  await click([...confirmation!.querySelectorAll('button')].find(element=>element.textContent==='Replace')!);
  await waitFor(()=>expect(button('Edit layout')).not.toBeNull());
 }finally{
  await act(async()=>root.unmount());
  host.remove();
 }
});
