export const iconSizes={min:112,max:224,step:8,standard:144};

export function libraryIconSize(settings:Record<string,string>){
 const size=Number(settings["station.iconSize"]);
 const {min,max,step,standard}=iconSizes;
 return size>=min&&size<=max&&(size-min)%step===0?size:standard;
}
