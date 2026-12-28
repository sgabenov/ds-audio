import catalog from "./station-genres.json";

// Audio Station 6.5.7-3384: Genre.list_default_genre order and Cover.getcover files.
export const defaultGenres = catalog.map(item => item.name);
const filters = new Map(defaultGenres.map(name => [name, name.toLowerCase().split("/")]));

// Song.list builds an OR of case-insensitive substring filters, one per
// slash-delimited part of the CATEGORY. The original tag stays intact.
export function stationGenreMatches(category: string, tag: string): boolean {
 const value = tag.toLowerCase();
 return filters.get(category)?.some(part => value.includes(part)) ?? false;
}

// Keep existing genre pins and recommendation URLs intact. The child path
// distinguishes an omitted level, "all" (null), and a missing artist tag ("").
export type GenreRoute={root:string;name:string;exact:boolean;artist?:string|null;album?:string|null};
export function genrePath(root:string,artist:string|null,album?:string|null){
 return "genre-path:"+JSON.stringify(album===undefined?[root,artist]:[root,artist,album]);
}
export function familyRoute(view:string):GenreRoute|undefined{
 const [root,artist,album]:[string,(string|null)?,(string|null)?]=view.startsWith("genre-path:")?JSON.parse(view.slice(11)):[view];
 if(root.startsWith("genre:"))return {root,name:root.slice(6).trim(),exact:true,artist,album};
 if(root.startsWith("family:"))return {root,name:decodeURIComponent(root.slice(7)),exact:false,artist,album};
}
