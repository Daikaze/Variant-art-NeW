import {createSelection} from './averis-import-selection.mjs';
const {ApplicationV2,HandlebarsApplicationMixin}=foundry.applications.api;
let serial=0;
export class AverisImportPicker extends HandlebarsApplicationMixin(ApplicationV2){
 static DEFAULT_OPTIONS={classes:['avtf-import-window'],window:{title:'Select token art',icon:'fa-solid fa-images',resizable:true,minimizable:true},position:{width:720,height:640}};
 static PARTS={main:{template:'modules/token-variants/templates/averis-import-picker.hbs'}};
 constructor(files,directory,resolve){
   super({id:'avtf-import-picker-'+(++serial)});
   this.selection=createSelection(files);this.directory=directory;this.query='';this.resolveChoice=resolve;this.finished=false;
 }
 static choose(files,directory){
   return new Promise((resolve,reject)=>{
     const app=new this(files,directory,resolve);
     Promise.resolve(app.render({force:true})).catch(reject);
   });
 }
 async _prepareContext(options){
   return {...await super._prepareContext(options),directory:this.directory,files:this.selection.paths.map(path=>({path,name:path.split(/[\\/]/).pop(),video:/\.(mp4|ogg|webm|m4v)$/i.test(path)})),total:this.selection.paths.length,query:this.query};
 }
 _onRender(context,options){
   super._onRender(context,options);
   const root=this.element?.querySelector?this.element:this.element?.[0];
   if(!root)return;
   const search=root.querySelector('[data-avtf-search]'),count=root.querySelector('[data-avtf-count]'),add=root.querySelector('[data-avtf-add]'),empty=root.querySelector('[data-avtf-empty]');
   const cards=Array.from(root.querySelectorAll('[data-avtf-path]'));
   const sync=()=>{
     const visible=new Set(this.selection.matches(this.query));
     for(const card of cards){
       const path=card.dataset.avtfPath,checked=this.selection.has(path);
       card.hidden=!visible.has(path);card.classList.toggle('avtf-import-selected',checked);
       card.setAttribute('aria-pressed',String(checked));
     }
     count.textContent=this.selection.count+' selected / '+this.selection.paths.length+' files';
     add.textContent='Add selected ('+this.selection.count+')';add.disabled=this.selection.count===0;
     if(empty)empty.hidden=visible.size!==0;
   };
   for(const card of cards)card.onclick=event=>{event.preventDefault();event.stopPropagation();this.selection.toggle(card.dataset.avtfPath);sync();};
   search.oninput=()=>{this.query=search.value;sync();};
   search.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();event.stopPropagation();}};
   const bind=(selector,fn)=>{const b=root.querySelector(selector);if(b)b.onclick=event=>{event.preventDefault();event.stopPropagation();fn();};};
   bind('[data-avtf-select-visible]',()=>{this.selection.selectVisible(this.query);sync();});
   bind('[data-avtf-deselect-visible]',()=>{this.selection.deselectVisible(this.query);sync();});
   bind('[data-avtf-clear]',()=>{this.selection.clear();sync();});
   bind('[data-avtf-select-all]',()=>{this.selection.selectVisible('');sync();});
   bind('[data-avtf-add]',()=>{if(this.selection.count)void this.finish(this.selection.result());});
   bind('[data-avtf-cancel]',()=>void this.finish(null));
   sync();
 }
 async finish(value){
   if(this.finished)return;
   this.finished=true;this.resolveChoice(value);await this.close();
 }
 _onClose(options){
   if(!this.finished){this.finished=true;this.resolveChoice(null);}
   return super._onClose(options);
 }
}
