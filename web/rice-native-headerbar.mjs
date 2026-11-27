import {nativeClientRect} from './rice-native-window-stack.mjs';

/** Bind the Files view surface token without changing native geometry, layout,
 * alpha, widget state or hit targets. Other surfaces keep their own colors. */
export function nativeFilesSurfaceCommand(command,theme){
    const target=theme?.bundle?.shellAppearance?.headerbar?.filesViewBackground;
    // The qualified document-font command retains the native label rectangle
    // but encodes editor-style start alignment. Bind the read-only empty-state
    // label's declared centered style and shell font to that same primitive.
    if(target&&command.type==='text'&&command.font?.family==='RiceWM Adwaita Sans'&&command.role==='label'&&!command.caret&&command.caretOffset==null&&!command.selection)
        return {...command,themeControlFont:true,align:'center'};
    if(command.type!=='fill'||!/^#[0-9a-f]{6}$/i.test(target||'')||command.color?.[3]!==255)return command;
    const source=theme.menu?.[0];
    if(!Number.isInteger(source)||command.color[0]!==((source>>16)&255)||command.color[1]!==((source>>8)&255)||command.color[2]!==(source&255))return command;
    return Object.freeze({...command,color:[...target.slice(1).match(/../g).map(n=>parseInt(n,16)),255]});
}
/** Presentation of an application-owned native header row in window chrome.
 * Layout, widgets and event targets remain in the retained native UI tree. */
export function nativeHeaderbarHeight(window, requested=0){
    return window.role!=='desktop'&&!window.fullscreen&&!window.dialogOnly&&
        Number.isInteger(requested)&&requested>=24&&requested<=96&&requested===window.frame.titleHeight
        ?requested:0;
}

export function nativeHeaderbarCommands(commands,height,filesLocation=false){
    if(!height)return [];
    return commands.filter(command=>command.type==='pop-clip'||command.type==='push-clip'||
        command.rect&&command.rect.y<height&&command.rect.y+command.rect.height>0)
        .map(command=>command.type==='theme-surface'&&command.surfaceRole==='button'
            ?{...command,surfaceRole:filesLocation&&command.rect.width>96?'input':'toolbarButton'}:command);
}

export function nativeHeaderbarControl(bridge,window,x,y){
    const height=window?.headerbarHeight||0,frame=window?.frame;
    if(!height||!frame||x<frame.x||x>=frame.x+frame.width||y<frame.y||y>=frame.y+height)return false;
    const target=bridge.hitTest?.(window.app,1n,x-frame.x-nativeClientRect(frame).x,y-frame.y);
    if(!target)return false;
    const actions=bridge.widgetActions?.(window.app,1n,target);
    // Focusable containers also cover their passive labels and whitespace.
    // They must not swallow the window drag region above the client area.
    return Boolean(actions?.activatable||actions?.editable);
}

export function nativeApplicationHeight(window){
    return window.frame.contentHeight+(window.menuPresentationHeight||0)+(window.headerbarHeight||0);
}

/** A recipe may bind native Settings cards to its palette, keeping their
 * native rectangles, clipping and event ownership. No controls are synthesized. */
export function nativeSettingsCommands(commands,chrome){
    const style=chrome?.shellAppearance?.headerbar;
    if(!/^#[0-9a-f]{6}$/i.test(style?.settingsCardBackground||'')||!chrome?.surfaceRaised||!chrome?.surfaceText)return commands;
    const color=[...style.settingsCardBackground.slice(1).match(/../g).map(n=>parseInt(n,16)),255];
    const face=chrome.surfaceRaised.map((value,index)=>index===3?255:Math.floor((value*15+chrome.surfaceText[index])/16));
    const sameRect=(a,b)=>a?.rect&&b?.rect&&['x','y','width','height'].every(key=>a.rect[key]===b.rect[key]);
    const nativeCard=c=>c?.type==='fill'&&c.color?.every((value,index)=>value===face[index]);
    return commands.map((command,index)=>{
        if(nativeCard(command)&&commands[index+1]?.type==='border'&&sameRect(command,commands[index+1]))
            return {...command,color,radius:Math.min(style.settingsCardRadius??command.radius,command.rect.width/2,command.rect.height/2)};
        if(command.type==='border'&&command.width===1&&nativeCard(commands[index-1])&&sameRect(command,commands[index-1]))
            return {...command,color:[...color.slice(0,3),0],radius:Math.min(style.settingsCardRadius??command.radius,command.rect.width/2,command.rect.height/2)};
        return command;
    });
}
