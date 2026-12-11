import {createSelection} from './averis-import-selection.mjs';
import {listDirectory,parentDirectory} from './averis-import-browser.mjs';
const {ApplicationV2,HandlebarsApplicationMixin}=foundry.applications.api;
let serial=0;
const pickerClass=()=>foundry.applications.apps.FilePicker.implementation??foundry.applications.apps.FilePicker;
const filename=path=>{try{return decodeURIComponent(path.split('/').filter(Boolean).pop()??path);}catch{return path.split('/').filter(Boolean).pop()??path;}};
export class AverisImportPicker extends HandlebarsApplicationMixin(ApplicationV2){
 static DEFAULT_OPTIONS={classes:['avtf-import-window'],window:{title:'Select token art — 6.1.12',icon:'fa-solid fa-images',resizable:true,minimizable:true},position:{width:780,height:690}};
 static PARTS={main:{template:'modules/token-variants/templates/averis-import-picker-6.1.12.hbs'}};
 constructor(resolve,options={}){
   super({id:'avtf-import-picker-'+(++serial)});
   this.selection=createSelection([]);this.source='data';this.directory=options.directory??'';this.bucket=null;this.dirs=[];this.query='';this.resolveChoice=resolve;this.finished=false;this.error='';this.loading=false;this.epoch=0;
 }
 static choose(options={}){
   return new Promise((resolve,reject)=>{
     const app=new this(resolve,options);
     void app.navigate(app.directory,'data',null,false).then(()=>app.render({force:true})).catch(reject);
   });
 }
 async navigate(directory,source=this.source,bucket=this.bucket,render=true){
   const epoch=++this.epoch;this.loading=true;this.error='';
   try{
     const listing=await listDirectory(pickerClass(),source,directory,bucket);
     if(epoch!==this.epoch||this.finished)return;
     this.source=source;this.bucket=bucket;this.directory=listing.target;
     this.dirs=listing.dirs;this.selection=createSelection(listing.files);this.query='';
   }catch(e){
     if(epoch!==this.epoch||this.finished)return;
     this.source=source;this.bucket=bucket;this.directory=directory;this.dirs=[];this.selection=createSelection([]);this.query='';
     this.error='Unable to browse this folder: '+(e.message??e)+'. Check File Browser permissions or enter another path.';
   }finally{
     if(epoch===this.epoch){this.loading=false;if(render&&!this.finished)await this.render({force:true});}
   }
 }
 async _prepareContext(options){
   return {...await super._prepareContext(options),directory:this.directory,source:this.source,isData:this.source==='data',isPublic:this.source==='public',canUp:!!this.directory,dirs:this.dirs.map(path=>({path,name:filename(path)})),files:this.selection.paths.map(path=>({path,name:filename(path),video:/\.(mp4|ogg|ogv|webm|m4v|mov)(?:[?#].*)?$/i.test(path)})),total:this.selection.paths.length,query:this.query,error:this.error};
 }
 _onRender(context,options){
   super._onRender(context,options);
   const root=this.element?.querySelector?this.element:this.element?.[0];if(!root)return;
   const search=root.querySelector('[data-avtf-search]'),count=root.querySelector('[data-avtf-count]'),add=root.querySelector('[data-avtf-add]'),empty=root.querySelector('[data-avtf-empty]'),pathInput=root.querySelector('[data-avtf-dir-input]');
   const cards=Array.from(root.querySelectorAll('[data-avtf-path]'));
   const sync=()=>{
     const visible=new Set(this.selection.matches(this.query));
     for(const card of cards){
       const path=card.dataset.avtfPath,checked=this.selection.has(path);
       card.hidden=!visible.has(path);card.classList.toggle('avtf-import-selected',checked);card.setAttribute('aria-pressed',String(checked));
     }
     count.textContent=this.selection.count+' selected / '+this.selection.paths.length+' files';
     add.textContent='Add selected ('+this.selection.count+')';add.disabled=this.selection.count===0||this.loading;
     if(empty){empty.hidden=visible.size!==0;empty.textContent=this.selection.paths.length?'No matching files.':'No supported images in this folder. Open a subfolder or change the path.';}
   };
   const go=(dir,source=this.source,bucket=this.bucket)=>{
     if(this.loading||this.finished)return;
     root.querySelectorAll('button,input,select').forEach(el=>{if(!el.hasAttribute('data-avtf-cancel'))el.disabled=true;});
     count.textContent='Loading folder…';
     void this.navigate(dir,source,bucket).catch(e=>{ui.notifications.error('Token art: '+e.message);});
   };
   for(const card of cards)card.onclick=event=>{event.preventDefault();event.stopPropagation();if(!this.loading){this.selection.toggle(card.dataset.avtfPath);sync();}};
   for(const b of root.querySelectorAll('[data-avtf-directory]'))b.onclick=event=>{event.preventDefault();event.stopPropagation();go(b.dataset.avtfDirectory);};
   search.oninput=()=>{this.query=search.value;sync();};
   search.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();event.stopPropagation();}};
   const bind=(selector,fn)=>{const b=root.querySelector(selector);if(b)b.onclick=event=>{event.preventDefault();event.stopPropagation();fn();};};
   bind('[data-avtf-up]',()=>go(parentDirectory(this.directory)));
   bind('[data-avtf-go]',()=>go(pathInput.value.trim()));
   pathInput.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();event.stopPropagation();go(pathInput.value.trim());}};
   const source=root.querySelector('[data-avtf-source]');
   source.onchange=()=>go('',source.value,null);
   bind('[data-avtf-select-visible]',()=>{this.selection.selectVisible(this.query);sync();});
   bind('[data-avtf-deselect-visible]',()=>{this.selection.deselectVisible(this.query);sync();});
   bind('[data-avtf-clear]',()=>{this.selection.clear();sync();});
   bind('[data-avtf-select-all]',()=>{this.selection.selectVisible('');sync();});
   bind('[data-avtf-add]',()=>{if(!this.loading&&this.selection.count)void this.finish({files:this.selection.result(),directory:this.directory});});
   bind('[data-avtf-cancel]',()=>void this.finish(null));
   // Native source picker remains available for S3 or another configured storage provider.
   bind('[data-avtf-native]',()=>{
     const Picker=pickerClass();
     new Picker({type:'imagevideo',activeSource:this.source,callback:(path,fp)=>{
       const dir=fp?.result?.target??parentDirectory(path);
       go(dir,fp?.activeSource??'data',fp?.result?.bucket??null);
     }}).render(true);
   });
   sync();
 }
 async finish(value){if(this.finished)return;this.finished=true;this.resolveChoice(value);await this.close();}
 _onClose(options){if(!this.finished){this.finished=true;this.resolveChoice(null);}return super._onClose(options);}
}
