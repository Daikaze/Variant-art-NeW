// Selection is local until the user confirms; hidden selections are retained.
export function createSelection(files){
 const paths=[...new Set(files.filter(p=>typeof p==='string'&&p))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'}));
 const allowed=new Set(paths), selected=new Set();
 const matches=q=>{const query=String(q??'').trim().toLowerCase();return paths.filter(p=>!query||p.toLowerCase().includes(query));};
 return {
   paths,matches,
   toggle(path){if(!allowed.has(path))return false;if(selected.has(path)){selected.delete(path);return false;}selected.add(path);return true;},
   selectVisible(q){for(const p of matches(q))selected.add(p);},
   deselectVisible(q){for(const p of matches(q))selected.delete(p);},
   clear(){selected.clear();},
   has(path){return selected.has(path);},
   get count(){return selected.size;},
   result(){return paths.filter(p=>selected.has(p));}
 };
}
