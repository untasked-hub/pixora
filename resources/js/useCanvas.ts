import {ref,computed,type Ref} from 'vue'
import {type Element,copy,platformSafeZone} from './design'
import {type Studio} from './useStudio'
export function useCanvas(studio:Studio){
 const {design,selected,selectedIds,selectOnly,toggleSelect,selectedElements,element,commit}=studio
 const stage=ref<HTMLElement>(),art=ref<SVGSVGElement>(),zoom=ref('fit'),fit=ref(.5),snapping=ref(true),safeZones=ref(true),guides=ref({x:false,y:false})
 const scale=computed(()=>zoom.value==='fit'?fit.value:Number(zoom.value)/100)
 let observer:ResizeObserver|undefined,gesture:{mode:string;point:{x:number;y:number};element:Element;group:{id:string;x:number;y:number}[];angle:number;handle:string}|null=null
 function observe(){observer?.disconnect();if(stage.value){observer=new ResizeObserver(()=>{if(stage.value)fit.value=Math.max(.08,Math.min((stage.value.clientWidth-72)/design.value.width,(stage.value.clientHeight-72)/design.value.height,1))});observer.observe(stage.value)}}
 function point(e:PointerEvent){const r=art.value!.getBoundingClientRect();return{x:(e.clientX-r.left)/scale.value,y:(e.clientY-r.top)/scale.value}}
 function begin(e:PointerEvent,id:string,mode='move',handle=''){
  if(e.button!==0)return;e.preventDefault();e.stopPropagation()
  if(e.shiftKey&&mode==='move'){toggleSelect(id);return}
  if(mode==='move'&&!selectedIds.value.includes(id))selectOnly(id)
  else if(mode!=='move')selectOnly(id)
  const item=element.value;if(!item||item.locked)return
  const p=point(e);gesture={mode,point:p,element:copy(item),group:selectedElements.value.filter(el=>!el.locked).map(el=>({id:el.id,x:el.x,y:el.y})),angle:Math.atan2(p.y-item.y-item.h/2,p.x-item.x-item.w/2),handle};(e.currentTarget as SVGElement).setPointerCapture(e.pointerId)
 }
 function move(e:PointerEvent){
  if(!gesture||!element.value)return
  const p=point(e),o=gesture.element,dx=p.x-gesture.point.x,dy=p.y-gesture.point.y,item=element.value
  guides.value={x:false,y:false}
  if(gesture.mode==='move'){
   if(gesture.group.length>1){
    for(const orig of gesture.group){
     const target=selectedElements.value.find(el=>el.id===orig.id)
     if(target){target.x=Math.max(-10000,Math.min(10000,orig.x+dx));target.y=Math.max(-10000,Math.min(10000,orig.y+dy))}
    }
    return
   }
   let x=o.x+dx,y=o.y+dy
   if(snapping.value&&!e.altKey){
    const limit=7/scale.value;let deltaX=0,deltaY=0,bestX=limit,bestY=limit,centerX=false,centerY=false
    const zone=safeZones.value?platformSafeZone(design.value.width,design.value.height):null
    const targetsX=zone?[0,design.value.width/2,design.value.width,zone.x,zone.x+zone.w]:[0,design.value.width/2,design.value.width]
    const targetsY=zone?[0,design.value.height/2,design.value.height,zone.y,zone.y+zone.h]:[0,design.value.height/2,design.value.height]
    for(const a of [0,o.w/2,o.w])for(const t of targetsX){const delta=t-(x+a);if(Math.abs(delta)<bestX){bestX=Math.abs(delta);deltaX=delta;centerX=t===design.value.width/2}}
    for(const a of [0,o.h/2,o.h])for(const t of targetsY){const delta=t-(y+a);if(Math.abs(delta)<bestY){bestY=Math.abs(delta);deltaY=delta;centerY=t===design.value.height/2}}
    x+=deltaX;y+=deltaY;guides.value={x:centerX,y:centerY}
   }
   item.x=Math.max(-10000,Math.min(10000,x));item.y=Math.max(-10000,Math.min(10000,y))
  }else if(gesture.mode==='rotate'){
   const a=Math.atan2(p.y-o.y-o.h/2,p.x-o.x-o.w/2);let angle=o.rotation+(a-gesture.angle)*180/Math.PI;if(e.shiftKey)angle=Math.round(angle/15)*15;item.rotation=((angle+540)%360)-180
  }else{
   const rad=o.rotation*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),lx=dx*c+dy*s,ly=-dx*s+dy*c,west=gesture.handle.includes('w'),north=gesture.handle.includes('n')
   let w=Math.max(12,o.w+(west?-lx:lx)),h=Math.max(12,o.h+(north?-ly:ly));if(e.shiftKey)h=w*o.h/o.w;w=Math.min(10000,w);h=Math.min(10000,h)
   const cx=(west?-(w-o.w):w-o.w)/2,cy=(north?-(h-o.h):h-o.h)/2
   item.x=o.x+o.w/2+cx*c-cy*s-w/2;item.y=o.y+o.h/2+cx*s+cy*c-h/2;item.w=w;item.h=h
   if(item.type==='text')item.size=Math.max(8,Math.min(500,(o.size||32)*w/o.w))
  }
 }
 function end(){if(gesture){gesture=null;guides.value={x:false,y:false};commit()}}
 function dispose(){observer?.disconnect()}
 const zoomLevels=[25,50,75,100,150]
 const currentPercent=()=>Math.round(scale.value*100)
 const canZoomIn=computed(()=>zoomLevels.some(l=>l>currentPercent()))
 const canZoomOut=computed(()=>zoomLevels.some(l=>l<currentPercent()))
 function zoomIn(){const target=zoomLevels.find(l=>l>currentPercent());if(target!==undefined)zoom.value=String(target)}
 function zoomOut(){const target=[...zoomLevels].reverse().find(l=>l<currentPercent());if(target!==undefined)zoom.value=String(target)}
 return {stage,art,zoom,scale,snapping,safeZones,guides,observe,begin,move,end,dispose,zoomIn,zoomOut,canZoomIn,canZoomOut}
}
