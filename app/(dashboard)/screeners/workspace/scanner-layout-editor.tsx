"use client";

import { Box, Button, Checkbox, ClickAwayListener, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, ListSubheader, Menu, MenuItem, IconButton, Paper, Popper, Stack, TextField, Tooltip, Typography } from "@mui/material";
import DashboardCustomizeOutlined from "@mui/icons-material/DashboardCustomizeOutlined";
import AddRounded from "@mui/icons-material/AddRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import DragIndicator from "@mui/icons-material/DragIndicator";
import ViewQuiltOutlined from "@mui/icons-material/ViewQuiltOutlined";
import { useRef, useState, type PointerEvent } from "react";
import { widgetNames, widgets } from "./scanner-desktop-layout";
import { minimum, presets, type Edge, type Rect, type Tile } from "./scanner-split-layout";
import { cardAtPoint, dropCard, cardEntries, cardFits, layoutSize, moveCard, type CardLayout } from "./scanner-free-layout";
import type { WorkspaceCardWidget as Widget } from "../scanner-workspace-layout";

import type { ScannerView } from "./scanner-stock-cards";
import type { CardSectionPreferences } from "./scanner-card-sections";
import { scannerTitles, type CardSavedScanIds, type CardScanners, type ScannerCardKind, type ScannerCardSlot } from "./workspace-scanner-title";
import type { SavedScanCatalogue } from "@/src/modules/scanner/custom/definition";

import type { CardVolumePreferences } from "./workspace-volume";

export type CardViews = Partial<Record<ScannerCardSlot, ScannerView>>;
import type { GainerSwitchPreferences } from "@/src/modules/scanner/live/gainer-card-policy";
export type NamedLayout = { name: string; rectangles: CardLayout; scanners?: CardScanners; savedScanIds?: CardSavedScanIds; views?: CardViews; sections?: CardSectionPreferences; volumeColumns?: CardVolumePreferences; gainerAutoSwitch?: GainerSwitchPreferences };
const edges: Edge[] = ["top", "right", "bottom", "left"];
const placement = (rect: Rect) => ({
  position:"absolute" as const, left:`${rect.x / 10}%`, top:`${rect.y / 10}%`,
  width:`${rect.w / 10}%`, height:`${rect.h / 10}%`,
});
const clamp = (value:number, minimum:number, maximum:number) => Math.max(minimum, Math.min(maximum,value));

export function ScannerLayoutHandles({rectangles,onChange,onMessage}:{
  rectangles:CardLayout; onChange:(next:CardLayout)=>void; onMessage:(message:string)=>void;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ widget:Widget; edge?:Edge; start:Rect; x:number; y:number; pointerId:number; next?:CardLayout|null } | null>(null);
  const [preview,setPreview] = useState<CardLayout|null>(null);
  const stop = (commit:boolean,pointerId?:number) => {
    const active=gesture.current;
    if(!active||(pointerId!==undefined&&active.pointerId!==pointerId))return;
    gesture.current=null;
    setPreview(null);
    if(commit&&active.next&&active.next!==rectangles)onChange(active.next);
  };
  const start = (event:PointerEvent<HTMLButtonElement>,widget:Widget,rect:Rect,edge?:Edge) => {
    if(event.button!==0||gesture.current)return;
    onMessage("");
    gesture.current={widget,start:rect,edge,x:event.clientX,y:event.clientY,pointerId:event.pointerId};
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const resize = (widget:Widget,r:Rect,dx:number,dy:number,edge:Edge,bounds:DOMRect) => {
    const size=minimum(widget);
    const minW=Math.min(r.w,size.w/bounds.width*layoutSize);
    const minH=Math.min(r.h,size.h/bounds.height*layoutSize);
    const next={...r};
    if(edge==="top"){next.y=clamp(r.y+dy,0,r.y+r.h-minH);next.h=r.h+r.y-next.y;}
    if(edge==="bottom")next.h=clamp(r.h+dy,minH,layoutSize-r.y);
    if(edge==="left"){next.x=clamp(r.x+dx,0,r.x+r.w-minW);next.w=r.w+r.x-next.x;}
    if(edge==="right")next.w=clamp(r.w+dx,minW,layoutSize-r.x);
    if(cardFits(rectangles,widget,next))return next;
    // Edge expansion is monotonic, so stop at the first neighbor.
    let lo=0,hi=1;
    const at=(ratio:number)=>({x:r.x+(next.x-r.x)*ratio,y:r.y+(next.y-r.y)*ratio,
      w:r.w+(next.w-r.w)*ratio,h:r.h+(next.h-r.h)*ratio});
    for(let i=0;i<24;i++){
      const mid=(lo+hi)/2;
      if(cardFits(rectangles,widget,at(mid)))lo=mid;
      else hi=mid;
    }
    return at(lo);
  };
  const update = (event:PointerEvent<HTMLButtonElement>) => {
    const active=gesture.current;
    const box=layer.current?.getBoundingClientRect();
    if(!active||active.pointerId!==event.pointerId||!box?.width||!box.height)return false;
    const dx=(event.clientX-active.x)/box.width*layoutSize;
    const dy=(event.clientY-active.y)/box.height*layoutSize;
    if(active.edge){
      const rect=resize(active.widget,active.start,dx,dy,active.edge,box);
      active.next=cardFits(rectangles,active.widget,rect)?{...rectangles,[active.widget]:rect}:null;
    }else{
      const point={x:(event.clientX-box.left)/box.width*layoutSize,y:(event.clientY-box.top)/box.height*layoutSize};
      active.next=dropCard(rectangles,active.widget,{x:active.start.x+dx,y:active.start.y+dy},point,{w:box.width,h:box.height});
    }
    setPreview(active.next);
    return true;
  };
  const pointer={onPointerMove:update,onPointerUp:(event:PointerEvent<HTMLButtonElement>)=>{
    if(!update(event))return;
    if(!gesture.current?.next)onMessage("The card doesn’t fit there. Try another space or resize it.");
    stop(true,event.pointerId);
  },onPointerCancel:(event:PointerEvent<HTMLButtonElement>)=>stop(false,event.pointerId),
  onLostPointerCapture:(event:PointerEvent<HTMLButtonElement>)=>stop(false,event.pointerId)};
  return <Box ref={layer} onKeyDown={event=>{if(event.key==="Escape")stop(false);}}
    sx={{position:"absolute",inset:0,zIndex:5,pointerEvents:"none",outline:"1px dashed",outlineColor:"divider"}}>
    {cardEntries(rectangles).map(([widget,rect])=><Box key={widget} sx={placement(rect)}>
      <Tooltip title={`Move ${widgetNames[widget]}`}>
        <IconButton aria-label={`Move ${widgetNames[widget]}`} {...pointer}
          onPointerDown={event=>start(event,widget,rect)}
          onKeyDown={event=>{
            const dx=Number(event.key==="ArrowRight")-Number(event.key==="ArrowLeft");
            const dy=Number(event.key==="ArrowDown")-Number(event.key==="ArrowUp");
            const box=layer.current?.getBoundingClientRect();
            if((!dx&&!dy)||!box?.width||!box.height)return;
            event.preventDefault();
            const bounds={w:box.width,h:box.height};
            const x=rect.x+dx*8,y=rect.y+dy*8;
            const target=cardAtPoint(rectangles,rect.x+(dx<0?-8:dx>0?rect.w+8:rect.w/2),
              rect.y+(dy<0?-8:dy>0?rect.h+8:rect.h/2));
            const next=moveCard(rectangles,widget,x,y,bounds)??moveCard(rectangles,widget,x,y,bounds,target);
            if(next&&next!==rectangles)onChange(next);
          }}
          sx={{position:"absolute",top:0,left:0,width:30,height:30,zIndex:1,cursor:"grab",
            pointerEvents:"auto",touchAction:"none",bgcolor:"background.paper",border:1,borderColor:"divider",borderRadius:0}}>
          <DragIndicator fontSize="small"/>
        </IconButton>
      </Tooltip>
      {edges.map(edge=>{
        const vertical=edge==="left"||edge==="right";
        return <Box component="button" type="button" key={edge}
          aria-label={`Resize ${widgetNames[widget]} ${edge} edge`} {...pointer}
          onPointerDown={event=>start(event,widget,rect,edge)}
          onKeyDown={event=>{
            const delta=vertical?Number(event.key==="ArrowRight")-Number(event.key==="ArrowLeft"):
              Number(event.key==="ArrowDown")-Number(event.key==="ArrowUp");
            const box=layer.current?.getBoundingClientRect();
            if(!delta||!box?.width||!box.height)return;
            event.preventDefault();
            const next=resize(widget,rect,vertical?delta*8:0,vertical?0:delta*8,edge,box);
            onChange({...rectangles,[widget]:next});
          }}
          sx={{position:"absolute",[edge]:0,...(vertical?{top:16,bottom:16,width:8}:{left:16,right:16,height:8}),
            pointerEvents:"auto",touchAction:"none",cursor:vertical?"col-resize":"row-resize",
            p:0,border:0,bgcolor:"transparent","&:hover,&:focus-visible":{bgcolor:"primary.main"}}}/>;
      })}
    </Box>)}
    {preview&&cardEntries(preview).filter(([widget,rect])=>rect!==rectangles[widget]).map(([widget,rect])=>
      <Box key={widget} sx={{...placement(rect),boxSizing:"border-box",border:"2px solid",borderColor:"primary.main"}}/>)}
  </Box>;
}

export type NewWorkspaceCard = { scanner: ScannerCardKind } | { savedScanId: string } | { watchlist: true };
export type AddWorkspaceCardOptions = {
  available: boolean;
  breakoutsAvailable?: boolean;
  watchlistAvailable?: boolean;
  scans?: SavedScanCatalogue["scans"];
  onOpen: () => void;
  onAdd: (card: NewWorkspaceCard) => void;
};

export function AddWorkspaceCardButton({available,breakoutsAvailable,watchlistAvailable,scans,onOpen,onAdd}:AddWorkspaceCardOptions) {
  const [anchor,setAnchor]=useState<HTMLButtonElement|null>(null);
  const canAdd=available||breakoutsAvailable||watchlistAvailable;
  const choose=(card:NewWorkspaceCard)=>{
    setAnchor(null);
    onAdd(card);
  };
  return <>
    <Button size="small" variant="outlined" startIcon={<AddRounded/>} disabled={!canAdd}
      aria-haspopup="menu" aria-expanded={Boolean(anchor)}
      onClick={event=>{setAnchor(event.currentTarget);if(available)onOpen();}} sx={{alignSelf:"flex-start"}}>
      Add card
    </Button>
    {!canAdd&&<Typography variant="caption" color="text.secondary">No additional card slots are available.</Typography>}
    <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={()=>setAnchor(null)}
      slotProps={{list:{"aria-label":"Add a card"},paper:{sx:{maxHeight:"60dvh",maxWidth:"calc(100vw - 16px)"}}}}>
      {watchlistAvailable&&<MenuItem onClick={()=>choose({watchlist:true})}>Watchlist</MenuItem>}
      {!available&&breakoutsAvailable&&<MenuItem onClick={()=>choose({scanner:"breakouts"})}>Breakouts</MenuItem>}
      {available&&Object.entries(scannerTitles).map(([scanner,label])=>
        <MenuItem key={scanner} onClick={()=>choose({scanner:scanner as ScannerCardKind})}>{label}</MenuItem>)}
      {available&&Boolean(scans?.length)&&<ListSubheader>My scans</ListSubheader>}
      {available&&scans?.map(scan=>
        <MenuItem key={scan.id} onClick={()=>choose({savedScanId:scan.id})} sx={{whiteSpace:"normal"}}>{scan.name}</MenuItem>)}
    </Menu>
  </>;
}

export function ScannerLayoutToolbar({addCard,editing,name,active,sourceName=active,setName,saved,visible,onToggle,message,onEdit,onSelect,onSave,onCancel,onReset,onPreset,onUndo,canUndo,mobile=false}:{
  addCard:AddWorkspaceCardOptions;mobile?:boolean;editing:boolean;name:string;active:string;sourceName?:string;setName:(name:string)=>void;saved:NamedLayout[];
  visible:Widget[];onToggle:(widget:Widget)=>void;message:string;
  onPreset:(tile:Tile)=>void;onUndo:()=>void;canUndo:boolean;
  onEdit:()=>void;onSelect:(name:string)=>void;onSave:()=>boolean|void;onCancel:()=>void;onReset:()=>void;
}) {
  const [anchor,setAnchor]=useState<HTMLButtonElement|null>(null);
  const [naming,setNaming]=useState(false);
  const close=()=>setAnchor(null);
  const cancelNaming=()=>{setNaming(false);setName("");};
  const [replaceName,setReplaceName]=useState<string|null>(null);
  const save=()=>{
    const trimmed=name.trim();
    if(!trimmed){
      close();
      setNaming(true);
      return;
    }
    setNaming(false);
    if(trimmed!==sourceName&&saved.some(item=>item.name===trimmed)){setReplaceName(trimmed);return;}
    if(onSave()!==false)close();
  };
  const actions=<Stack direction="row" spacing={0.5} sx={{alignItems:"center"}}>
      <Button data-layout-editor-action size="small" variant="outlined" color="inherit" onClick={()=>{onCancel();close();}}
        sx={theme=>({
          color:theme.palette.text.primary,
          borderColor:theme.palette.mode==="dark"?theme.palette.traderLink.chart.controlText:theme.palette.text.secondary,
          "&:hover":{bgcolor:theme.palette.action.hover,borderColor:theme.palette.text.primary},
        })}>Cancel</Button>
      <Button data-layout-editor-action size="small" variant="contained" onClick={save}
        sx={theme=>({
          border:"1px solid",
          borderColor:theme.palette.mode==="dark"?theme.palette.primary.light:theme.palette.primary.main,
          "&.Mui-disabled":{
            bgcolor:theme.palette.action.disabledBackground,
            color:theme.palette.traderLink.chart.controlText,
            borderColor:theme.palette.mode==="dark"?theme.palette.traderLink.chart.controlText:theme.palette.text.secondary,
          },
        })}>Save</Button>
    </Stack>;
  return <>
    <Tooltip title={editing?"Layout settings":"Edit layout"}>
      <IconButton aria-label={editing?"Layout settings":"Edit layout"} aria-expanded={Boolean(anchor)}
        sx={{"@media(max-width:359px)":{"&&":{minWidth:34,width:34,p:0}}}}
        onClick={event=>{if(!editing)onEdit();setAnchor(anchor?null:event.currentTarget);}}>
        {editing?<ViewQuiltOutlined fontSize="small"/>:<DashboardCustomizeOutlined fontSize="small"/>}
      </IconButton>
    </Tooltip>
    {editing&&!mobile&&actions}
    {editing&&message&&<Typography role="status" color="error.main" variant="caption" sx={{ml:1}}>{message}</Typography>}
    <Popper open={Boolean(anchor)} anchorEl={anchor} placement="bottom-start" sx={{zIndex:1299}}>
      <ClickAwayListener onClickAway={event=>{if(event.target instanceof Element&&event.target.closest('[data-layout-editor-action]'))return;close();}}>
        <Paper aria-label="Layout settings" role="region" onKeyDown={event=>{
          if(event.key==="Escape"){anchor?.focus();close();}
        }} sx={{p:1.5,mt:0.5,width:270,maxWidth:"calc(100vw - 16px)",maxHeight:"70dvh",overflowY:"auto",border:1,borderColor:"divider"}}>
          <Stack direction="row" sx={{alignItems:'center',justifyContent:'space-between',mb:1}}><Typography component="h2" sx={{fontSize:16,fontWeight:700}}>Desktop layout</Typography><IconButton aria-label="Close layout settings" onClick={()=>{anchor?.focus();close();}}><CloseRounded/></IconButton></Stack>
          <Stack spacing={1}>
            {saved.length>0&&<TextField select label="Layout" size="small" slotProps={{inputLabel:{shrink:true},select:{native:true}}} value={sourceName}
              onChange={event=>onSelect(event.target.value)}>
              <option value="">Default</option>
              {saved.map(item=><option key={item.name} value={item.name}>{item.name}</option>)}
            </TextField>}
            <TextField select label="Preset" size="small" slotProps={{inputLabel:{shrink:true},select:{native:true}}} value="" onChange={event=>{
              const preset=presets.find(item=>item.name===event.target.value);
              if(preset)onPreset(preset.tile);
            }}>
              <option value="" disabled>Choose a starting layout</option>
              {presets.map(item=><option key={item.name} value={item.name}>{item.name}</option>)}
            </TextField>
            {sourceName && <TextField label="Layout name" size="small" value={name} onChange={event=>setName(event.target.value)}
              slotProps={{htmlInput:{maxLength:40}}}/>}
            <AddWorkspaceCardButton {...addCard}/>
            <Stack role="group" aria-label="Visible cards">
              <Typography variant="caption" sx={{fontWeight:700}}>Visible cards</Typography>
              {[...widgets,...visible.filter(widget=>!widgets.some(base=>base===widget))].map(widget=><FormControlLabel key={widget} label={widgetNames[widget]} sx={{m:0}}
                control={<Checkbox size="small" checked={visible.includes(widget)} onChange={()=>onToggle(widget)}/>}/>)}
            </Stack>
            <Button size="small" disabled={!canUndo} color="inherit" onClick={onUndo} sx={{alignSelf:"flex-start"}}>Undo</Button>
            <Button size="small" variant="outlined" color="inherit" onClick={onReset} sx={{alignSelf:"flex-start"}}>Reset to default</Button>
            {editing&&mobile&&actions}
          </Stack>
        </Paper>
      </ClickAwayListener>
    </Popper>
    <Dialog open={naming} onClose={cancelNaming} aria-labelledby="name-desktop-layout-title">
      <Box component="form" onSubmit={event=>{event.preventDefault();if(name.trim())save();}}>
        <DialogTitle id="name-desktop-layout-title">Name this layout</DialogTitle>
        <DialogContent>
          <TextField label="Layout name" size="small" value={name} autoFocus fullWidth
            onChange={event=>setName(event.target.value)} slotProps={{htmlInput:{maxLength:40}}} sx={{mt:1}}/>
        </DialogContent>
        <DialogActions>
          <Button type="button" variant="outlined" color="inherit" onClick={cancelNaming}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!name.trim()}>Save</Button>
        </DialogActions>
      </Box>
    </Dialog>
    <Dialog open={replaceName!==null} onClose={()=>setReplaceName(null)} aria-labelledby="replace-desktop-layout-title">
      <DialogTitle id="replace-desktop-layout-title">Replace saved layout?</DialogTitle><DialogContent>Replace “{replaceName}” with this arrangement?</DialogContent>
      <DialogActions><Button data-layout-editor-action variant="outlined" color="inherit" onClick={()=>setReplaceName(null)}>Cancel</Button><Button data-layout-editor-action variant="outlined" color="error" onClick={()=>{setReplaceName(null);if(onSave()!==false)close();}}>Replace</Button></DialogActions>
    </Dialog>
  </>;
}
