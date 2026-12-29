import type {Profile, Song, State} from "./mygo";

// Local files belong to the desktop, independent of the selected remote session.
export function initialSource(state:Pick<State,"profiles"|"settings"|"signedOut">,station:boolean){
 const saved=state.settings.source;
 const available=state.profiles.filter(p=>!state.signedOut?.includes(p.id));
 if(available.some(p=>p.id===saved))return saved;
 if(!station&&saved==="local")return "local";
 // Older clients saved "local" after importing files, even with an active NAS.
 return available.find(p=>p.providerType==="synologyAudioStation")?.id
   ??(!saved?available[0]?.id:undefined)??"local";
}

export function librarySongs(remote:Song[],imports:Song[],source:string,station:boolean){
 if(source==="local")return imports;
 // Each snapshot belongs to exactly one source. Preserve IDs and alternate releases.
 return station&&imports.length?remote.concat(imports):remote;
}

export function serverName(profile:Profile){
 return profile.providerType==="synologyAudioStation"?"Synology":profile.name||profile.providerType;
}

export function recentTracks(server:Song[],imports:Song[]){
 // DSM supplies an ordered list, often without dates. Keep that order intact.
 const local=imports.filter(song=>song.addedAt).sort((a,b)=>b.addedAt!-a.addedAt!);
 return local.concat(server);
}

export const combinedSource="all-music";
export function includesSource(id:string,active:string){
 return id===active||id==="local"||id===combinedSource;
}
