/* Averis folder extension to Token Variant Art by Aedif.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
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
 return {folders,assignments};
}
function make(tag,cls,label){const e=document.createElement(tag);if(cls)e.className=cls;if(label!==undefined)e.textContent=label;return e;}
function report(e){console.error('TVA Folders',e);ui.notifications.error('Token folders: '+(e.message??e));}
function button(label,title,action){const b=make('button','avtf-button',label);b.type='button';b.title=title;b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();Promise.resolve().then(action).catch(report);});return b;}
function current(s){const id=selections.get(actorKey(s.actor))||ROOT;return [ROOT,ALL].includes(id)||s.data.folders.some(f=>f.id===id)?id:ROOT;}
function go(s,id){selections.set(actorKey(s.actor),id);s.picking=false;draw(s);}
async function mutate(s,fn){
 if(!allowed(s.actor))return;
 const id=actorKey(s.actor),old=pending.get(id)||Promise.resolve();
 const task=old.catch(()=>{}).then(async()=>{const d=read(s.actor);fn(d);await s.actor.setFlag(NS,FLAG,d);s.data=read(s.actor);if(s.palette.isConnected)draw(s);});
 pending.set(id,task);try{await task;}finally{if(pending.get(id)===task)pending.delete(id);}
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
 e.addEventListener('dragover',ev=>{if(!s.dragKey)return;ev.preventDefault();ev.dataTransfer.dropEffect='move';e.classList.add('avtf-drop');});
 e.addEventListener('dragleave',()=>e.classList.remove('avtf-drop'));
 e.addEventListener('drop',ev=>{if(!s.dragKey)return;ev.preventDefault();ev.stopPropagation();e.classList.remove('avtf-drop');const key=s.dragKey;s.dragKey=null;mutate(s,d=>assign(d,key,id)).catch(report);});
}
function draw(s){
 const {palette,bar,actor}=s,selected=current(s),canEdit=allowed(actor),map=new Map(s.data.assignments.map(a=>[a.key,a.folder]));
 const nodes=[...palette.querySelectorAll(':scope > .token-variants-button-select')];
 const matching=id=>nodes.filter(n=>id===ALL||(map.get(keyOf(n))||ROOT)===id).length;
 bar.replaceChildren();
 const top=make('div','avtf-row');top.append(make('strong','avtf-title','Token folders'));if(canEdit)top.append(button('+','Create folder',()=>addFolder(s)));bar.append(top);
 const folders=make('div','avtf-folders');
 for(const f of [{id:ROOT,name:'Unfiled'},{id:ALL,name:'All tokens'},...s.data.folders]){
  const b=button((f.id===ROOT?'▤':f.id===ALL?'▦':'▸')+' '+f.name+' ('+matching(f.id)+')',f.name,()=>go(s,f.id));
  b.classList.toggle('avtf-selected',selected===f.id);b.setAttribute('aria-pressed',String(selected===f.id));addDrop(s,b,f.id);folders.append(b);
 }
 bar.append(folders);
 const actions=make('div','avtf-row avtf-actions');
 if(canEdit){
  const move=button(s.picking?'Cancel move':'Move tokens','Click a token to choose a folder',()=>{s.picking=!s.picking;draw(s);});move.classList.toggle('avtf-selected',s.picking);actions.append(move);
  if(![ROOT,ALL].includes(selected))actions.append(button('Rename','Rename folder',()=>renameFolder(s)),button('Delete','Delete folder (keep images)',()=>deleteFolder(s)));
 }
 if(s.picking)actions.append(make('span','avtf-hint','Choose an image.'));if(actions.childNodes.length)bar.append(actions);
 if(!matching(selected))bar.append(make('div','avtf-hint','No tokens in this folder.'));
 for(const n of nodes){
  n.classList.toggle('avtf-filtered',selected!==ALL&&(map.get(keyOf(n))||ROOT)!==selected);
  if(canEdit){n.draggable=true;if(!s.wired.has(n)){s.wired.add(n);
   n.addEventListener('dragstart',ev=>{if(!allowed(s.actor))return;s.dragKey=keyOf(n);ev.dataTransfer.setData('text/plain',s.dragKey);ev.dataTransfer.effectAllowed='move';});
   n.addEventListener('dragend',()=>{s.dragKey=null;bar.querySelectorAll('.avtf-drop').forEach(x=>x.classList.remove('avtf-drop'));});
  }}
 }
}
async function chooseFolder(s,node){
 const content=make('div','avtf-dialog'),select=make('select'),key=keyOf(node),prev=s.data.assignments.find(a=>a.key===key)?.folder||ROOT;
 for(const f of [{id:ROOT,name:'Unfiled'},...s.data.folders]){const opt=make('option','',f.name);opt.value=f.id;select.append(opt);}
 select.value=prev;for(const opt of select.options)if(opt.value===prev)opt.setAttribute('selected','');content.append(select);
 const id=await foundry.applications.api.DialogV2.prompt({window:{title:'Move token to folder'},content:content.outerHTML,ok:{label:'Move',callback:(_e,btn)=>btn.form.querySelector('select').value},rejectClose:false});
 if(typeof id!=='string')return;await mutate(s,d=>assign(d,key,id));s.picking=false;draw(s);
}
function attach(palette,actor){
 if(states.has(palette))return;
 const bar=make('div','avtf-bar'),s={palette,bar,actor,data:read(actor),wired:new WeakSet(),picking:false,dragKey:null};states.set(palette,s);
 palette.prepend(bar);palette.classList.add('avtf-enabled');
 palette.addEventListener('click',ev=>{if(!s.picking||!allowed(actor))return;const n=ev.target.closest('.token-variants-button-select');if(!n||!palette.contains(n))return;ev.preventDefault();ev.stopImmediatePropagation();chooseFolder(s,n).catch(report);},true);
 bar.addEventListener('pointerdown',ev=>ev.stopPropagation());bar.addEventListener('contextmenu',ev=>{ev.preventDefault();ev.stopPropagation();});draw(s);
}
function installHUD(app,html,token){
 observer?.disconnect();const root=html instanceof HTMLElement?html:html?.[0]||app.element,doc=app.document||token,actor=game.actors.get(doc?.actorId??token?.actorId);
 if(!root||!actor)return;
 const scan=()=>{for(const p of root.querySelectorAll('.palette.token-variants-palette.images[data-palette="tva"]'))attach(p,actor);};
 observer=new MutationObserver(scan);observer.observe(root,{childList:true,subtree:true});scan();
}
Hooks.on('renderTokenHUD',installHUD);
Hooks.on('closeTokenHUD',()=>{observer?.disconnect();observer=null;});
Hooks.on('updateActor',(actor,changes)=>{if(!foundry.utils.hasProperty(changes,'flags.'+NS+'.'+FLAG))return;for(const p of document.querySelectorAll('#token-hud .avtf-enabled')){const s=states.get(p);if(s&&actorKey(s.actor)===actorKey(actor)){s.data=read(actor);draw(s);}}});
