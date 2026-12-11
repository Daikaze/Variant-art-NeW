const MEDIA=/\.(jpe?g|png|svg|webp|gif|avif|bmp|mp4|ogg|ogv|webm|m4v|mov)(?:[?#].*)?$/i;
export const isMedia=path=>typeof path==='string'&&MEDIA.test(path);
export function parentDirectory(path){
 return String(path??'').replace(/\/+$/,'').split('/').slice(0,-1).join('/');
}
export function normalizeListing(results,requested=''){
 const dirs=new Set(),files=new Set();let target=requested;
 for(const r of results){
   if(!r)continue;
   if(typeof r.target==='string')target=r.target;
   for(const d of r.dirs??[])if(typeof d==='string'&&d&&d!==target)dirs.add(d);
   for(const file of r.files??[])if(isMedia(file))files.add(file);
 }
 const sort=(a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'});
 return {target,dirs:[...dirs].sort(sort),files:[...files].sort(sort)};
}
export async function listDirectory(Picker,source,dir,bucket){
 const options=bucket?{bucket}:{},results=[];
 // An unrestricted browse shows directories and supported media; avoid type:"folder".
 // Separate image/video requests also cover implementations that filter an untyped browse.
 let failure;
 for(const type of [null,'image','video']){
   try{
     const r=await Picker.browse(source,dir,type?{...options,type}:options);
     results.push(r);
     if(type===null&&normalizeListing(results,dir).files.length)break;
   }catch(e){failure=e;}
 }
 if(!results.length)throw failure??Error('Folder could not be opened.');
 return normalizeListing(results,dir);
}
