const site="https://music.yandex.ru";
export function albumSearch(artist:string,title:string){
 return site+"/search?text="+encodeURIComponent(artist+" "+title);
}

export function albumURL(id:string){
 return /^[1-9]\d{0,17}$/.test(id)?site+"/album/"+id:"";
}

// Keep the album ID only. Share links can include tracking and account parameters.
export function albumNumber(link:string){
 try{
  const url=new URL(link);
  if(url.origin!==site||url.username||url.password)return "";
  return url.pathname.match(/^\/album\/([1-9]\d{0,17})\/?$/)?.[1]||"";
 }catch{return ""}
}

export function albumSetting(artist:string,title:string,kind:string){
 return "yandex.album."+JSON.stringify([artist.trim().normalize().toLowerCase(),kind,title.trim().normalize().toLowerCase()]);
}
