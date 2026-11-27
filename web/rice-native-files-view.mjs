import {Button,Label,Menu,MenuItem,RadioButton,Row,Tooltip} from '../sdk/versions/1.0.0/runtime/sdk/js/controls.mjs';
import {State} from '../sdk/versions/1.0.0/runtime/sdk/js/control.mjs';
import {Icons} from '../sdk/versions/1.0.0/runtime/sdk/js/icons.mjs';
import {t} from './rice-i18n.mjs';

const MORE=962012n,ZOOM=962013n,SIZE=962014n,MINUS=962015n,PLUS=962016n,SORT=962017n,SEPARATOR=962018n,MORE_MENU=962019n;
const choices=[
    ['A-Z',20220n,20941n],['Z-A',20220n,20942n],
    ['Last Modified',20224n,20942n],['First Modified',20224n,20941n],
    ['Size',20222n,20942n],['Type',20221n,20941n],
];
const reserved=[MORE,ZOOM,SIZE,MINUS,PLUS,SORT,SEPARATOR,MORE_MENU,962022n,962023n,962024n,962025n,962026n,962027n,962040n,962041n,962042n,962043n,962044n,962045n,...choices.map((_,i)=>962030n+BigInt(i)),...choices.map((_,i)=>962140n+BigInt(i))];
const make=(id,parent,index,kind,text,state=State.ENABLED,icon=null)=>({type:'create',id,parent,index,kind,state,text,icon});

export function filesViewPopupChrome(chrome){
    if(!chrome?.surfaceSkins?.radioIndicator)return chrome;
    const radio={...chrome.surfaceSkins.radioIndicator};
    for(const state of ['normal','hover','checked','checkedHover'])radio[state]={...radio[state],background:state.endsWith('Hover')||state==='hover'?'#ffffff0d':'transparent',border:{color:'#ffffff40',width:1},foreground:'#ffffff',radius:10};
    return {...chrome,surfaceSkins:{...chrome.surfaceSkins,radioIndicator:radio}};
}

/** Compact native View controls over the actor's existing zoom and sort
 * actions. Original menu controls remain in More, with their original IDs. */
export function presentFilesView(tree,emit){
    const menu=tree.nodes.get(30n);
    if(menu?.kind!==Menu.kind||reserved.some(id=>tree.nodes.has(id)))return new Map();
    const originals=[20220n,20224n,20222n,20221n,20941n,20942n];
    if(!originals.every(id=>tree.nodes.get(id)?.kind===RadioButton.kind&&tree.nodes.get(id).parent===30n)||
        ![20226n,20227n].every(id=>tree.nodes.get(id)?.kind===MenuItem.kind&&tree.nodes.get(id).parent===30n&&!tree.nodes.get(id).children.length))return new Map();
    const children=[...menu.children];
    emit(make(MORE,30n,children.length,MenuItem.kind,t('More…'),State.ENABLED|State.TRAILING_ICON));
    emit(make(MORE_MENU,MORE,0,Menu.kind,''));
    for(const id of children)emit({type:'move',id,parent:MORE_MENU,index:tree.children(MORE_MENU).length});
    emit(make(ZOOM,30n,0,Row.kind,'panel:accessory-height=32:padding=0:gap=6',State.ENABLED|State.FLAT));
    emit(make(SIZE,ZOOM,0,Label.kind,t('Icon Size'),State.ENABLED|State.EXPANSIVE));
    for(const [id,labelId,tipId,label,tooltip] of [[20226n,MINUS,962024n,'−','Zoom Out'],[20227n,PLUS,962025n,'+','Zoom In']]){
        const original=tree.nodes.get(id);
        emit({type:'remove',id});
        emit(make(id,ZOOM,tree.children(ZOOM).length,Button.kind,'panel:accessory-width=28:accessory-height=28:padding=0',original.state|State.FLAT,label==='+'?Icons.ObjectAdd:Icons.ObjectRemove));
        emit(make(tipId,id,0,Tooltip.kind,t(tooltip)));
    }
    emit(make(SEPARATOR,30n,1,MenuItem.kind,'menu:separator',0));
    emit(make(962043n,30n,2,Row.kind,'panel:accessory-height=24:flush',State.ENABLED|State.FLAT));
    emit(make(SORT,962043n,0,Label.kind,t('Sort'),State.ENABLED|State.EMPHASIZED|State.MUTED));
    const actions=new Map();
    choices.forEach(([title,key,direction],index)=>{
        const id=962030n+BigInt(index),keyNode=tree.nodes.get(key),directionNode=tree.nodes.get(direction);
        const enabled=Boolean(keyNode.state&State.ENABLED)&&Boolean(directionNode.state&State.ENABLED);
        const selected=Boolean(keyNode.state&State.CHECKED)&&Boolean(directionNode.state&State.CHECKED);
        const row=962140n+BigInt(index);
        emit(make(row,30n,index+3,Row.kind,'panel:accessory-height=32:flush',State.ENABLED|State.FLAT));
        emit(make(id,row,0,RadioButton.kind,t(title),(enabled?State.ENABLED:0)|(selected?State.CHECKED:0)|State.EXPANSIVE));
        if(enabled)actions.set(id,[key,direction]);
    });
    const preferences=tree.nodes.get(20940n);
    if(preferences?.kind===MenuItem.kind&&(preferences.state&State.ENABLED)){
        emit(make(962041n,30n,9,Row.kind,'panel:accessory-height=12:flush',State.ENABLED|State.FLAT));
        emit(make(962044n,962041n,0,MenuItem.kind,'menu:separator',0));
        emit(make(962040n,30n,10,MenuItem.kind,t('Preferences…')));actions.set(962040n,[20940n]);
        emit(make(962042n,30n,11,Row.kind,'panel:accessory-height=12:flush',State.ENABLED|State.FLAT));
        emit(make(962045n,962042n,0,MenuItem.kind,'menu:separator',0));
    }
    const icons=tree.nodes.get(20210n),details=tree.nodes.get(20213n),search=tree.nodes.get(83n);
    if(icons?.kind===RadioButton.kind&&details?.kind===RadioButton.kind){
        const add=(id,target,icon,title,tip)=>{
            emit(make(id,menu.parent,tree.children(menu.parent).indexOf(30n),Button.kind,
                'panel:accessory-width=34:accessory-height=34:padding=0',State.ENABLED|State.FLAT,icon));
            emit(make(tip,id,0,Tooltip.kind,t(title)));actions.set(id,[target]);
        };
        if(search?.kind===Button.kind&&(search.state&State.ENABLED))add(962023n,83n,Icons.Search,'Search',962027n);
        const iconView=Boolean(icons.state&State.CHECKED),target=iconView?details:icons;
        if(target.state&State.ENABLED)add(962022n,target.id,iconView?Icons.ViewList:Icons.ViewGrid,iconView?'List View':'Icon View',962026n);
        emit({type:'update',id:30n,text:'panel:accessory-width=24:accessory-height=34',icon:Icons.ChevronDown});
    }
    return actions;
}

/** Give the retained menu its own bounded viewport, as desktop editor menus
 * already do. Both layout and hit testing use this native viewport; only the
 * completed popup is translated beside its original header button. */
export function renderFilesViewPopup(bridge,window,snapshot,width,area=null){
    if(!Number.isInteger(width)||width<200||width>400||window.entrypoint!=='rice-files'||!snapshot.popup)return null;
    const popupCommands=snapshot.commands.slice(snapshot.popup.commandStart);
    if(!popupCommands.some(c=>c.type==='text'&&c.text===t('Icon Size'))||
        !popupCommands.some(c=>c.type==='text'&&c.text===t('Last Modified')))return null;
    // The original options retain their ordinary native cascade. Give that
    // cascade the full application viewport so it can open beside the root.
    // The root keeps its right edge and vertical placement during expansion.
    const anchor=snapshot.commands.slice(0,snapshot.popup.commandStart).find(c=>c.type==='icon'&&c.icon===Icons.ChevronDown&&c.rect.y<window.headerbarHeight);
    const root=popupCommands.find(c=>c.type==='theme-surface'&&c.surfaceRole==='menu')?.rect||snapshot.popup.rect;
    let x=anchor?Math.round(anchor.rect.x+anchor.rect.width/2-width/2):root.x+root.width-width;
    if(area)x=Math.max(area.x+4,Math.min(x,area.x+area.width-width-4));
    if(popupCommands.filter(c=>c.type==='theme-surface'&&c.surfaceRole==='menu').length>1)
        return {size:null,translation:{x:x+width-root.x-root.width,y:13-window.headerbarHeight},snapshot};
    const size={width,height:window.frame.contentHeight+window.headerbarHeight};
    const compact=bridge.render(window.app,1n,size.width,size.height);
    if(!compact.popup)return null;
    const commands=snapshot.commands.slice(0,snapshot.popup.commandStart);
    const y=snapshot.popup.rect.y+13-window.headerbarHeight;
    return {size,translation:{x:x-compact.popup.rect.x,y:y-compact.popup.rect.y},
        snapshot:{...snapshot,popup:{...compact.popup,commandStart:commands.length},
            commands:[...commands,...compact.commands.slice(compact.popup.commandStart)]}};
}
