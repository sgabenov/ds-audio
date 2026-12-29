
export const releaseTypes = [
 ["album","Studio albums","disc"], ["live","Live albums","mic-vocal"],
 ["compilation","Compilations","library"], ["ep","EPs","disc-3"],
 ["single","Singles","music-2"], ["remix","Remixes","sliders-horizontal"],
 ["archive","Archive & other releases","archive"]
] as const;
export function enabledTypes(settings:Record<string,string>) {
 const keys=settings.discographyTypes?.split(",");
 const selected=releaseTypes.filter(([id])=>keys?.includes(id));
 return selected.length?selected:releaseTypes;
}
