import {execute} from "./engine";

self.onmessage=async({data})=>{
 try{self.postMessage(await execute(data.script,data.input))}
 catch{self.postMessage(null)}
};
