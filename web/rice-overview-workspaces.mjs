import {themeColor,themeStateStyle} from './rice-theme-customization.mjs';
import {rgbaColor} from './rice-native-canvas-primitives.mjs';

const contains=(rect,point)=>rect&&Number.isFinite(point.x)&&Number.isFinite(point.y)&&point.x>=rect.x&&point.y>=rect.y&&point.x<rect.x+rect.width&&point.y<rect.y+rect.height;

// The strip follows GNOME's 5% work-area limit, six-pixel padding and spacing.
// It consumes compositor identities, including sparse workspace IDs.
export function overviewWorkspaceLayout(root,panelBottom,search,state){
    if(!root||!search||!state?.ids?.length||!state.ids.includes(state.active))return [];
    const workHeight=Math.max(1,root.height-panelBottom),gap=6;
    const height=Math.max(8,Math.round(workHeight*.05-12));
    const width=Math.max(8,Math.round(height*root.width/workHeight));
    const count=Math.min(state.ids.length,Math.max(1,Math.floor((root.width-48+gap)/(width+gap))));
    const active=state.ids.indexOf(state.active),start=Math.max(0,Math.min(state.ids.length-count,active-Math.floor(count/2)));
    const ids=state.ids.slice(start,start+count),x=(root.width-(count*width+(count-1)*gap))/2;
    const y=search.y+search.height+6+Math.round(Math.round(workHeight*.02)*.6)+6;
    return ids.map((workspace,index)=>({workspace,x:x+index*(width+gap),y,width,height}));
}

// GNOME 50's work-area allocation, followed by its background inset. Keep
// fractional allocation coordinates until painting; native window previews
// still use their own frame dimensions and command streams.
export function overviewWorkspaceFrames(root,panelBottom,search,state,{dashHeight=112,inset=12}={}){
    if(!root||!search||!state?.ids?.includes(state.active))return [];
    const workHeight=Math.max(1,root.height-panelBottom),spacing=Math.round(workHeight*.02);
    const searchHeight=search.y-panelBottom+search.height+5;
    const y=panelBottom+searchHeight+Math.round(spacing*.6)+workHeight*.05+Math.round(spacing*.4);
    const height=Math.max(1,Math.round(root.height-y-dashHeight-spacing));
    const preferredWidth=root.width*height/workHeight,width=Math.ceil(preferredWidth);
    const gap=Math.max(24,Math.min(80,(root.width-preferredWidth)/2-preferredWidth*.4));
    const start=(root.width-preferredWidth)/2,active=state.ids.indexOf(state.active);
    return state.ids.slice(Math.max(0,active-1),active+2).map(workspace=>{
        const index=state.ids.indexOf(workspace),scale=index===active?1:.94;
        const actor={x:Math.floor(start+(index-active)*(preferredWidth+gap)),y,width,height};
        const backgroundHeight=Math.max(1,height-2*inset),backgroundWidth=width*backgroundHeight/height;
        const background={x:actor.x+(width-backgroundWidth*scale)/2,y:y+(height-backgroundHeight*scale)/2,width:backgroundWidth*scale,height:backgroundHeight*scale};
        return {workspace,actor,background,scale,workHeight,monitorHeight:root.height,workWidth:root.width};
    });
}

// Proportional rows preserve original spatial order. Dimensions and spacing
// follow measured GNOME 50 allocations; only native preview rectangles change.
function proportionalWindows(items,frame){
    const {actor,workHeight,workWidth,monitorHeight}=frame,gap=32;
    const windows=items.map(item=>({item,w:item.source.width,h:item.source.height,
        cx:(item.source.x||0)+item.source.width/2,cy:(item.source.y||0)+item.source.height/2,
        boost:1.5-.5*item.source.height/monitorHeight})).sort((a,b)=>a.cy-b.cy);
    let chosen=null,previousColumns=-1;
    for(let count=1;count<=windows.length;count++){
        const columns=Math.ceil(windows.length/count);if(columns===previousColumns)break;
        const ideal=windows.reduce((n,w)=>n+w.w*w.boost,0)/count,rows=[];let cursor=0;
        for(let i=0;i<count;i++){
            const row={windows:[],width:0,height:0};
            while(cursor<windows.length){
                const w=windows[cursor],width=w.w*w.boost;row.height=Math.max(row.height,w.h*w.boost);
                if(i!==count-1&&row.width+width>ideal&&Math.abs(ideal-row.width-width)>=Math.abs(ideal-row.width))break;
                row.windows.push(w);row.width+=width;cursor++;
            }
            row.windows.sort((a,b)=>a.cx-b.cx);rows.push(row);
        }
        const widest=rows.reduce((a,b)=>a.width>=b.width?a:b),height=rows.reduce((n,r)=>n+r.height,0);
        const hgap=(widest.windows.length-1)*gap,vgap=(count-1)*gap;
        const scale=Math.min(.95,(workWidth-hgap)/widest.width,(workHeight-vgap)/height);
        const space=(widest.width*scale+hgap)*(height*scale+vgap)/(workWidth*workHeight);
        if(chosen){
            const ds=scale-chosen.scale,da=(space-chosen.space)*.1;
            if(!((ds>0&&da>0)||(ds>0&&da<=0&&ds>da)||(ds<=0&&da>0&&da>ds)))break;
        }
        chosen={rows,scale,space,height:height*scale};previousColumns=columns;
    }
    if(!chosen)return [];
    const {rows,scale,height}=chosen,vertical=Math.min(1,(actor.height-(rows.length-1)*gap)/height);
    let y=0,compensation=0;
    for(const row of rows){
        const horizontal=Math.min(1,(actor.width-(row.windows.length-1)*gap)/(row.width*scale));
        row.extra=Math.min(vertical,horizontal);compensation+=Math.max(0,vertical-horizontal)*row.height*scale;
        row.x=Math.max(0,actor.width-row.width*scale*row.extra-(row.windows.length-1)*gap)/2;
        row.y=Math.max(0,actor.height-height-(rows.length-1)*gap)/2+y;
        y+=row.height*scale*row.extra+gap;
    }
    return rows.flatMap(row=>{
        let x=row.x;
        return row.windows.map(w=>{
            const factor=scale*w.boost*row.extra,cellWidth=w.w*factor,cellHeight=w.h*factor;
            const width=w.w*Math.min(.95,factor),height=w.h*Math.min(.95,factor);
            const entry={item:w.item,preview:{x:actor.x+Math.floor(x+(cellWidth-width)/2),
                y:actor.y+Math.floor(row.y+compensation/2+row.height*scale*row.extra-(rows.length===1?(row.height*scale*row.extra+height)/2:cellHeight)),width,height}};
            x+=cellWidth+gap;return entry;
        });
    });
}

export function overviewWindowChrome(rect){
    return {badge:{x:rect.x+(rect.width-64)/2,y:rect.y+rect.height-44.8,width:64,height:64},
        close:{x:rect.x+rect.width-21,y:rect.y-21,width:42,height:42},labelY:rect.y+rect.height+41.2};
}

export function overviewWorkspaceWindows(items,frame,grid){
    const {actor,scale}=frame;
    let entries;
    if(items.length===1){
        const item=items[0],factor=Math.min(.95,actor.width/item.source.width,actor.height/item.source.height);
        const width=item.source.width*factor,height=item.source.height*factor;
        entries=[{item,preview:{x:actor.x+Math.floor((actor.width-width)/2),y:actor.y+Math.floor((actor.height-height)/2),width,height}}];
    }else entries=proportionalWindows(items,frame);
    return entries.map(entry=>{
        const rect=entry.preview,preview={x:actor.x+actor.width/2+(rect.x-actor.x-actor.width/2)*scale,
            y:actor.y+actor.height/2+(rect.y-actor.y-actor.height/2)*scale,width:rect.width*scale,height:rect.height*scale};
        return {...entry,preview,hit:{...preview},workspaceChrome:true,labelY:overviewWindowChrome(preview).labelY};
    });
}

/** Native preview presentation and shell input; no document or host UI renderer. */
export class RiceOverviewWorkspaces {
    constructor(renderer,activate){this.renderer=renderer;this.activate=activate;this.targets=[];this.frames=[];this.press=null;this.pending=false;}
    get enabled(){const r=this.renderer;return !this.closed&&r.overviewActive&&r.nativeCanvasWindow.snapshot?.chrome?.shellAppearance?.overview?.workspaceStrip===true&&!r.overviewSearchQuery;}
    layout(root){
        const panel=this.renderer.windows.get(0xe0000008),panelBottom=panel?.viewable?panel.y+panel.height:0;
        this.panelBottom=panelBottom;
        this.targets=this.enabled?overviewWorkspaceLayout(root,panelBottom,this.renderer.overviewSearchRect,this.renderer.nativeCanvasWindow.workspaceState):[];
        return this.targets;
    }
    layoutFrames(root){
        this.layout(root);
        this.frames=this.enabled&&!this.renderer.overviewCarousel?.enabled&&!this.renderer.overviewInteraction&&this.renderer.nativeCanvasWindow.snapshot.chrome.shellAppearance.overview.workspaceFrames===true
            ?overviewWorkspaceFrames(root,this.panelBottom,this.renderer.overviewSearchRect,this.renderer.nativeCanvasWindow.workspaceState):[];
        return this.frames;
    }
    paintFrames(context,root,progress,grid){
        if(!this.frames.length)return false;
        const r=this.renderer,desktop=r.nativeCanvasWindow.snapshots?.find(snapshot=>snapshot.role==='desktop');
        context.save();context.globalAlpha*=progress;
        for(const frame of this.frames){
            const rect=frame.background;
            context.save();context.beginPath();context.roundRect(rect.x,rect.y,rect.width,rect.height,30*rect.height/frame.workHeight);context.clip();
            if(desktop)r.nativeCanvasWindow.renderSnapshotPreview(desktop,context,rect);
            context.restore();
            if(frame.workspace===r.nativeCanvasWindow.workspaceState.active)continue;
            const items=(r.activitiesWindows||[]).filter(item=>item.workspace===frame.workspace&&!item.minimized&&item.source);
            for(const {item,preview} of overviewWorkspaceWindows(items,frame,grid)){
                if(item.kind==='native')r.nativeCanvasWindow.renderSnapshotPreview(item.snapshot,context,preview);
                else if(item.kind==='x11')r._renderX11TaskPreview(item.id,context,preview);
            }
        }
        context.restore();return true;
    }
    paint(context,root,progress){
        this.layout(root);if(!this.targets.length)return;
        const r=this.renderer,chrome=r.nativeCanvasWindow.snapshot.chrome,state=r.nativeCanvasWindow.workspaceState;
        const skin=themeStateStyle(chrome.surfaceSkins,'overviewWorkspace');
        const selected=themeStateStyle(chrome.surfaceSkins,'overviewWorkspace','selected');
        context.save();context.globalAlpha*=progress;
        for(const target of this.targets){
            const {x,y,width,height,workspace}=target;
            context.save();context.beginPath();context.roundRect(x,y,width,height,skin.radius??3);
            context.fillStyle=rgbaColor(themeColor(skin.background,[70,70,78,255]));context.fill();context.clip();
            const scale=width/root.width;
            for(const item of r.activitiesWindows||[]){
                if(item.workspace!==workspace||item.minimized||!item.source)continue;
                const source=item.source;
                const rect={x:x+source.x*scale,y:y+(source.y-this.panelBottom)*scale,width:source.width*scale,height:source.height*scale};
                if(item.kind==='native')r.nativeCanvasWindow.renderSnapshotPreview(item.snapshot,context,rect);
                else if(item.kind==='x11')r._renderX11TaskPreview(item.id,context,rect);
            }
            context.restore();
            if(workspace===state.active){
                context.beginPath();context.roundRect(x-1.5,y-1.5,width+3,height+3,selected.radius??6);
                context.strokeStyle=rgbaColor(themeColor(selected.border?.color,chrome.selection));context.lineWidth=3;context.stroke();
            }
        }
        context.restore();
    }
    redraw(){this.renderer.damaged=true;this.renderer.schedule();}
    handle(event){
        if(event.input==='pointer-leave'||event.input==='pointer-cancel'){this.press=null;return false;}
        const frameInput=this.renderer.nativeCanvasWindow.snapshot?.chrome?.shellAppearance?.overview?.workspaceFrames===true&&!this.renderer.overviewCarousel?.enabled&&!this.renderer.overviewInteraction;
        const target=this.enabled?(this.targets.find(rect=>contains(rect,event))||
            frameInput&&this.frames.find(frame=>frame.workspace!==this.renderer.nativeCanvasWindow.workspaceState.active&&contains(frame.background,event))):null;
        if(event.input==='pointer-motion')return Boolean(target);
        if(event.input!=='pointer-button'||Number(event.button)!==1)return false;
        if(event.pressed){if(!target)return false;this.press=target.workspace;return true;}
        const pressed=this.press;this.press=null;
        if(pressed===null)return false;
        if(target?.workspace===pressed&&!this.pending&&this.renderer.nativeCanvasWindow.workspaceState?.ids.includes(pressed)){
            this.pending=true;
            void Promise.resolve().then(()=>this.activate('@overview-workspace',{action:'overview-workspace',workspace:pressed}))
                .catch(error=>globalThis.console?.warn?.('Workspace switch failed',error?.message||String(error)))
                .finally(()=>{this.pending=false;if(!this.closed){this.renderer.overviewItems=null;this.redraw();}});
        }
        return true;
    }
    close(){this.closed=true;this.targets=[];this.frames=[];this.press=null;}
}
