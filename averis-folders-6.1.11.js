/* Averis folder extension to Token Variant Art by Aedif.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import {AverisImportPicker} from './averis-import-picker.mjs';
const NS='token-variants', FLAG='averisFoldersV1', ROOT='__root__', ALL='__all__';
const states=new WeakMap(), selections=new Map(), pending=new Map();
let observer;
const keyOf=n=>JSON.stringify([n.dataset.name,n.dataset.filename]);
const actorKey=a=>a.uuid||a.id;
const allowed=a=>game.user.isGM||a.isOwner;
function read(actor){
 const raw=actor.getFlag(NS,FLAG);
 const folders=Array.isArray(raw?.folders)?raw.folders.filter(f=>f&&typeof f.id==='string'&&![ROOT,ALL].includes(f.id)&&typeof f.name==='string').map(f=>({id:f.id,name:f.name})):[];
 const ids=new Set(folders.map(f=>f.id));
 const assignments=Array.isArray(raw?.assignments)?raw.assignments.filter(a=>a&&typeof a.key==='string'&&ids.has(a.folder)).map(a=>({key:a.key,folder:a.folder})):[];
 const imports=Array.isArray(raw?.imports)?raw.imports.filter(v=>v&&typeof v.path==='string'&&typeof v.name==='string').map(v=>({path:v.path,name:v.name})):[];
 const removed=Array.isArray(raw?.removed)?[...new Set(raw.removed.filter(p=>typeof p==='string').map(decoded))]:[];
 return {folders,assignments,imports,removed};
}
function make(tag,cls,label){const e=document.createElement(tag);if(cls)e.className=cls;if(label!==undefined)e.textContent=label;return e;}
function report(e){console.error('TVA Folders',e);ui.notifications.error('Token folders: '+(e.message??e));}
function button(label,title,action){const b=make('button','avtf-button',label);b.type='button';b.title=title;b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();Promise.resolve().then(action).catch(report);});return b;}
function current(s){const id=selections.get(actorKey(s.actor))||ROOT;return [ROOT,ALL].includes(id)||s.data.folders.some(f=>f.id===id)?id:ROOT;}
function go(s,id){selections.set(actorKey(s.actor),id);s.picking=false;s.deleting=false;s.query='';s.search.value='';s.grid.scrollTop=0;draw(s);}
async function mutate(s,fn){
 if(!allowed(s.actor))return;
 const id=actorKey(s.actor),old=pending.get(id)||Promise.resolve();
 const task=old.catch(()=>{}).then(async()=>{const d=read(s.actor);fn(d);await s.actor.setFlag(NS,FLAG,d);s.data=read(s.actor);if(s.palette.isConnected)draw(s);});
 pending.set(id,task);try{await task;}finally{if(pending.get(id)===task)pending.delete(id);}
}
// Keep the same HUD browser alive during a folder-only actor flag update.
let moving=null;
function snapshot(s){
 return {docId:s.doc.id,sceneId:canvas.scene?.id,actorId:actorKey(s.actor),query:s.query,scroll:s.grid.scrollTop,folderScroll:s.bar.querySelector('.avtf-folders')?.scrollTop||0,picking:s.picking,deleting:s.deleting,destination:s.destination,original:s,restoring:null};
}
function applySnapshot(s,keep){
 s.query=keep.query;s.search.value=keep.query;s.picking=keep.picking;s.deleting=keep.deleting;s.destination=keep.destination;draw(s);
 s.grid.scrollTop=keep.scroll;const list=s.bar.querySelector('.avtf-folders');if(list)list.scrollTop=keep.folderScroll;
}
async function restoreBrowser(keep){
 if(!keep||moving!==keep||canvas.scene?.id!==keep.sceneId)return;
 if(keep.restoring)return keep.restoring;
 keep.restoring=(async()=>{
  const token=canvas.tokens.get(keep.docId),hud=canvas.tokens.hud;
  if(!token?.controlled||!hud||hud.document&&hud.document.id!==keep.docId)return;
  if(!hud.rendered||!hud.element?.isConnected)await hud.bind(token);
  if(moving!==keep||hud.document?.id!==keep.docId)return;
  const root=hud.element,button=root?.querySelector('[data-action="tva"]');if(!button)return;
  let palette=root.querySelector('.palette.token-variants-palette.images[data-palette="tva"]');
  if(!palette){
   const api=game.modules.get(NS)?.api;
   const rendered=await api?.renderAverisPalette(hud.document);
   if(moving!==keep||hud.document?.id!==keep.docId||!root.isConnected)return;
   palette=root.querySelector('.palette.token-variants-palette.images[data-palette="tva"]');
   if(!palette&&rendered?.[0]){palette=rendered[0];root.querySelector('.col.right')?.append(palette);}
  }
  if(!palette?.isConnected)return;
  palette.classList.add('active');button.classList.add('active');
  attach(palette,keep.original.actor,hud.document);
  const s=states.get(palette);if(s){s.data=read(s.actor);applySnapshot(s,keep);}
 })();
 try{await keep.restoring;}finally{keep.restoring=null;}
}
async function moveToken(s,key,id){
 if(!allowed(s.actor)||id===ALL||moving)return;
 if(id!==ROOT&&!s.data.folders.some(f=>f.id===id))return;
 const keep=snapshot(s);moving=keep;
 try{
  await mutate(s,d=>assign(d,key,id));
  // Allow the actor-update HUD render to settle before restoring its palette.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  await restoreBrowser(keep);
 }finally{if(moving===keep)moving=null;}
}

// Deletion removes actor-local variants, never the source image or scene token.
function pathOfKey(key){try{return decoded(JSON.parse(key)[0]);}catch{return '';}}
function removeVariant(d,path){
 d.imports=d.imports.filter(v=>decoded(v.path)!==path);
 d.assignments=d.assignments.filter(a=>pathOfKey(a.key)!==path);
 if(!d.removed.includes(path))d.removed.push(path);
}
async function deleteToken(s,node){
 if(!allowed(s.actor)||moving||s.confirming)return;
 const path=decoded(node.dataset.name);if(!path||s.data.removed.includes(path))return;
 const keep=snapshot(s);
 const msg=make('p','','Remove "'+(node.dataset.filename||baseName(path))+'" from this actor\'s token variants? The image file and current token appearance will not be deleted.');
 s.confirming=true;
 try{
  const yes=await foundry.applications.api.DialogV2.confirm({window:{title:'Delete token variant?'},content:msg.outerHTML,rejectClose:false});
  if(!yes||!allowed(s.actor)||moving)return;
  moving=keep;
  try{
   await mutate(s,d=>removeVariant(d,path));
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   await restoreBrowser(keep);
  }finally{if(moving===keep)moving=null;}
 }finally{s.confirming=false;}
}
function assign(d,key,id){d.assignments=d.assignments.filter(a=>a.key!==key);if(id!==ROOT&&d.folders.some(f=>f.id===id))d.assignments.push({key,folder:id});}
async function askName(title,initial=''){
 const wrap=make('div','avtf-dialog'),input=make('input');input.type='text';input.maxLength=60;input.value=initial;input.setAttribute('value',initial);input.placeholder='Folder name';wrap.append(input);
 const val=await foundry.applications.api.DialogV2.prompt({window:{title},content:wrap.outerHTML,ok:{label:'Save',callback:(_e,btn)=>btn.form.querySelector('input').value.trim()},rejectClose:false});
 return typeof val==='string'?val.trim().slice(0,60):'';
}
async function addFolder(s){const name=await askName('Create token folder');if(!name)return;const id=foundry.utils.randomID();await mutate(s,d=>{if(d.folders.some(f=>f.name.toLowerCase()===name.toLowerCase()))throw Error('Folder already exists');d.folders.push({id,name});});go(s,id);}
async function renameFolder(s){const id=current(s),f=s.data.folders.find(f=>f.id===id);if(!f)return;const name=await askName('Rename token folder',f.name);if(!name)return;await mutate(s,d=>{if(d.folders.some(x=>x.id!==id&&x.name.toLowerCase()===name.toLowerCase()))throw Error('Folder already exists');const x=d.folders.find(x=>x.id===id);if(x)x.name=name;});}
async function deleteFolder(s){const id=current(s);if(!s.data.folders.some(f=>f.id===id))return;const yes=await foundry.applications.api.DialogV2.confirm({window:{title:'Delete token folder?'},content:'<p>Images will be returned to Unfiled. No image files will be deleted.</p>',rejectClose:false});if(!yes)return;await mutate(s,d=>{d.folders=d.folders.filter(f=>f.id!==id);d.assignments=d.assignments.filter(a=>a.folder!==id);});go(s,ROOT);}
function addDrop(s,e,id){
 if(!allowed(s.actor)||id===ALL)return;
 e.addEventListener('dragover',ev=>{if(!s.dragKey)return;ev.preventDefault();ev.stopPropagation();ev.dataTransfer.dropEffect='move';e.classList.add('avtf-drop');});
 e.addEventListener('dragleave',()=>e.classList.remove('avtf-drop'));
 e.addEventListener('drop',ev=>{if(!s.dragKey)return;ev.preventDefault();ev.stopPropagation();e.classList.remove('avtf-drop');const key=s.dragKey;s.dragKey=null;moveToken(s,key,id).catch(report);});
}
function canImport(actor){
 const api=game.modules.get(NS)?.api;
 return allowed(actor)&&(game.user.isGM||Boolean(api?.TVA_CONFIG?.permissions?.hudFullAccess?.[game.user.role]));
}
function decoded(path){try{return decodeURI(path);}catch{return path;}}
function baseName(path){return decoded(path).split(/[\\/]/).pop().split('.').slice(0,-1).join('.');}
function importFolder(s){
 if(!canImport(s.actor)){ui.notifications.warn('Token Variant Art: import requires HUD Full Access for your role.');return;}
 const target=current(s);
 const Picker=foundry.applications.apps.FilePicker.implementation??foundry.applications.apps.FilePicker;
 new Picker({type:'folder',activeSource:'data',callback:async(path,fp)=>{
  try{
   if(!canImport(s.actor))return;
   const source=fp.activeSource||'data',dir=fp.result?.target??path,bucket=fp.result?.bucket;
   if(typeof dir!=='string')throw Error('No directory selected.');
   const result=await Picker.browse(source,dir,{type:'imagevideo',...(bucket?{bucket}:{})});
   const available=[...new Set((result.files||[]).filter(f=>typeof f==='string'&&/\.(jpe?g|png|svg|webp|gif|mp4|ogg|webm|m4v)$/i.test(f)).map(decoded))];
   if(!available.length){ui.notifications.warn('No supported images or videos in this folder.');return;}
   const files=await AverisImportPicker.choose(available,decoded(dir));
   if(!files?.length||!canImport(s.actor))return;
   const name=decoded(dir).replace(/\/+$/,'').split('/').pop()||'Imported tokens';
   let folderId=target;
   if(target===ALL||target===ROOT){
    const chosen=await askName('Import into token folder',name.slice(0,60));if(!chosen)return;
    const existing=s.data.folders.find(f=>f.name.toLowerCase()===chosen.toLowerCase());
    folderId=existing?.id||foundry.utils.randomID();
    await mutate(s,d=>{
     const same=d.folders.find(f=>f.name.toLowerCase()===chosen.toLowerCase());if(same)folderId=same.id;
     if(!d.folders.some(f=>f.id===folderId))d.folders.push({id:folderId,name:chosen});
     addImported(d,files,folderId,s);
    });
   }else{
    await mutate(s,d=>{if(!d.folders.some(f=>f.id===folderId))throw Error('Destination folder no longer exists.');addImported(d,files,folderId,s);});
   }
   selections.set(actorKey(s.actor),folderId);
   if(s.palette.isConnected){
    const api=game.modules.get(NS)?.api;
    const replacement=await api.renderAverisPalette(s.doc);
    if(s.palette.isConnected&&replacement?.[0]){replacement.addClass('active');s.palette.replaceWith(replacement[0]);}
   }
   ui.notifications.info('Imported '+files.length+' token image(s).');
  }catch(e){report(e);}
 }}).render(true);
}
function addImported(d,files,folderId,s){
 const seen=new Set(d.imports.map(v=>JSON.stringify([v.path,v.name])));
 for(const path of files){
  d.removed=d.removed.filter(p=>p!==decoded(path));
  const name=baseName(path);if(!name)continue;
  const key=JSON.stringify([path,name]);
  if(!seen.has(key)){d.imports.push({path,name});seen.add(key);}
  // Assign any existing aliases of the same art as well.
  for(const node of s.grid.querySelectorAll('.token-variants-button-select')){
   if(decoded(node.dataset.name)===path)assign(d,keyOf(node),folderId);
  }
  assign(d,key,folderId);
 }
}

function icon(name){const i=make('i','fas fa-'+name);i.setAttribute('aria-hidden','true');return i;}
function iconButton(name,title,action){const b=button('',title,action);b.classList.add('avtf-icon-button');b.setAttribute('aria-label',title);b.append(icon(name));return b;}
function updateGrid(s){
 const selected=current(s),q=s.query.trim().toLowerCase(),map=new Map(s.data.assignments.map(a=>[a.key,a.folder]));
 let shown=0;const removed=new Set(s.data.removed);
 for(const n of s.grid.querySelectorAll('.token-variants-button-select')){
  const folder=map.get(keyOf(n))||ROOT;
  const match=!removed.has(decoded(n.dataset.name))&&(selected===ALL||folder===selected)&&(!q||[n.dataset.filename,n.dataset.name].some(v=>v?.toLowerCase().includes(q)));
  n.classList.toggle('avtf-filtered',!match);if(match)shown++;
 }
 s.empty.hidden=shown!==0;s.empty.textContent=q?'No matching tokens.':'No tokens in this folder.';
 s.count.textContent=shown+' '+(shown===1?'token':'tokens');
}
function draw(s){
 const {bar,actor}=s,selected=current(s),canEdit=allowed(actor),map=new Map(s.data.assignments.map(a=>[a.key,a.folder]));
 const nodes=[...s.grid.querySelectorAll('.token-variants-button-select')];
 const removed=new Set(s.data.removed);
 const matching=id=>nodes.filter(n=>!removed.has(decoded(n.dataset.name))&&(id===ALL||(map.get(keyOf(n))||ROOT)===id)).length;
 bar.replaceChildren();
 const top=make('div','avtf-sidebar-head');top.append(make('strong','avtf-title','Folders'));if(canEdit)top.append(iconButton('folder-plus','Create folder',()=>addFolder(s)));bar.append(top);
 const folders=make('div','avtf-folders');
 const sorted=[...s.data.folders].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:'base'}));
 for(const f of [{id:ALL,name:'All tokens'},{id:ROOT,name:'Unfiled'},...sorted]){
  const b=button('',f.name,()=>go(s,f.id));b.classList.add('avtf-folder');b.append(icon(f.id===ALL?'th-large':f.id===selected?'folder-open':'folder'),make('span','avtf-folder-name',f.name),make('span','avtf-folder-count',String(matching(f.id))));
  b.classList.toggle('avtf-selected',selected===f.id);b.setAttribute('aria-pressed',String(selected===f.id));addDrop(s,b,f.id);folders.append(b);
 }
 bar.append(folders);
 if(canEdit&&! [ROOT,ALL].includes(selected)){
  const actions=make('div','avtf-folder-actions');actions.append(iconButton('pen','Rename folder',()=>renameFolder(s)),iconButton('trash','Delete folder (keep images)',()=>deleteFolder(s)));bar.append(actions);
 }
 s.heading.textContent=selected===ALL?'All tokens':selected===ROOT?'Unfiled':s.data.folders.find(f=>f.id===selected)?.name||'Unfiled';
 s.controls.replaceChildren();
 if(canEdit){
  const move=iconButton(s.picking?'times':'arrows-alt',s.picking?'Cancel move':'Move tokens: select an image',()=>{s.picking=!s.picking;s.deleting=false;s.destination=ROOT;draw(s);});
  move.classList.toggle('avtf-selected',s.picking);s.controls.append(move);
  const del=iconButton(s.deleting?'times':'trash',s.deleting?'Cancel deletion':'Delete tokens: select an image',()=>{s.deleting=!s.deleting;s.picking=false;draw(s);});
  del.classList.add('avtf-delete-button');del.classList.toggle('avtf-selected',s.deleting);del.setAttribute('aria-pressed',String(s.deleting));s.controls.append(del);
  
 }
 s.importRow.replaceChildren();
 if(canEdit){
  const add=button('Add Selected Art','Browse a folder, then choose individual images',()=>importFolder(s));
  add.prepend(icon('images'));add.classList.add('avtf-add-art');
  add.disabled=!canImport(actor);
  if(add.disabled)add.title='Requires Token Variant Art HUD Full Access for your role (or GM).';
  s.importRow.append(add);
 }
 s.importRow.hidden=!canEdit;
 s.hint.hidden=!s.picking&&!s.deleting;s.hint.replaceChildren();if(s.picking){const label=make('span','','Move to: '),dest=make('select','avtf-move-destination');for(const f of [{id:ROOT,name:'Unfiled'},...sorted]){const opt=make('option','',f.name);opt.value=f.id;dest.append(opt);}if(![ROOT,...sorted.map(f=>f.id)].includes(s.destination))s.destination=ROOT;dest.value=s.destination;dest.addEventListener('change',ev=>{ev.stopPropagation();s.destination=dest.value;});label.append(dest);s.hint.append(label,make('div','','Click tokens to move them. Click × to finish.'));}
 if(s.deleting)s.hint.append(make('div','','Click a token to delete it from this actor. Click × to finish.'));
 s.grid.classList.toggle('avtf-picking',s.picking);
 s.grid.classList.toggle('avtf-deleting',s.deleting);
 for(const n of nodes){
  if(canEdit){n.draggable=!s.deleting;for(const img of n.querySelectorAll('img,video'))img.draggable=false;if(!s.wired.has(n)){s.wired.add(n);
   n.addEventListener('dragstart',ev=>{if(!allowed(s.actor)||s.deleting){ev.preventDefault();return;}ev.stopPropagation();s.dragKey=keyOf(n);ev.dataTransfer.setData('text/plain',s.dragKey);ev.dataTransfer.effectAllowed='move';});
   n.addEventListener('dragend',ev=>{ev.stopPropagation();s.dragKey=null;bar.querySelectorAll('.avtf-drop').forEach(x=>x.classList.remove('avtf-drop'));});
  }}
 }
 updateGrid(s);
}
async function chooseFolder(s,node){await moveToken(s,keyOf(node),s.destination||ROOT);}
function attach(palette,actor,doc){
 if(states.has(palette))return;
 const bar=make('aside','avtf-bar'),main=make('section','avtf-main'),header=make('div','avtf-main-head'),heading=make('strong','avtf-heading'),count=make('span','avtf-count'),controls=make('div','avtf-controls');
 header.append(heading,count,controls);
 const search=make('input','avtf-search');search.type='search';search.placeholder='Filter tokens...';search.setAttribute('aria-label','Filter tokens in folder');
 const importRow=make('div','avtf-import-row'),hint=make('div','avtf-hint'),grid=make('div','avtf-grid'),empty=make('div','avtf-empty');empty.hidden=true;
 const items=[...palette.querySelectorAll(':scope > .token-variants-button-select')];
 const s={palette,bar,main,heading,count,controls,search,importRow,hint,grid,empty,actor,doc,data:read(actor),wired:new WeakSet(),picking:false,deleting:false,confirming:false,destination:ROOT,dragKey:null,query:''};states.set(palette,s);
 grid.append(...items,empty);main.append(header,importRow,search,hint,grid);palette.append(bar,main);palette.classList.add('avtf-enabled');
 search.addEventListener('input',()=>{s.query=search.value;updateGrid(s);});
 search.addEventListener('keydown',ev=>ev.stopPropagation());
 palette.addEventListener('click',ev=>{if((!s.picking&&!s.deleting)||!allowed(actor))return;const n=ev.target.closest('.token-variants-button-select');if(!n||!palette.contains(n))return;ev.preventDefault();ev.stopImmediatePropagation();(s.deleting?deleteToken(s,n):chooseFolder(s,n)).catch(report);},true);
 for(const e of [bar,header,importRow,search,hint]){e.addEventListener('pointerdown',ev=>ev.stopPropagation());e.addEventListener('contextmenu',ev=>{ev.preventDefault();ev.stopPropagation();});}
 for(const type of ['pointerdown','pointerup','mousedown','mouseup','dragstart','dragend','dragover','drop'])palette.addEventListener(type,ev=>ev.stopPropagation());
 for(const e of [bar,main])e.addEventListener('wheel',ev=>ev.stopPropagation(),{passive:true});
 draw(s);
}
function installHUD(app,html,token){
 observer?.disconnect();const root=html instanceof HTMLElement?html:html?.[0]||app.element,doc=app.document||token,actor=game.actors.get(doc?.actorId??token?.actorId);
 if(!root||!actor)return;
 const scan=()=>{for(const p of root.querySelectorAll('.palette.token-variants-palette.images[data-palette="tva"]'))attach(p,actor,doc);};
 observer=new MutationObserver(scan);observer.observe(root,{childList:true,subtree:true});scan();
 if(moving?.docId===doc?.id)queueMicrotask(()=>restoreBrowser(moving).catch(report));
}
Hooks.on('renderTokenHUD',installHUD);
Hooks.on('closeTokenHUD',()=>{observer?.disconnect();observer=null;});
Hooks.on('updateActor',(actor,changes)=>{if(!foundry.utils.hasProperty(changes,'flags.'+NS+'.'+FLAG))return;for(const p of document.querySelectorAll('#token-hud .avtf-enabled')){const s=states.get(p);if(s&&actorKey(s.actor)===actorKey(actor)){s.data=read(actor);draw(s);}}});
