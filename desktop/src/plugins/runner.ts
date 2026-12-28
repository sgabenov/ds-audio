import PluginWorker from "./worker?worker&inline";

export async function runScript(script:string,input:string):Promise<string>{
 const worker=new PluginWorker();
 try{
  return await new Promise<string>((resolve,reject)=>{
   const fail=()=>reject(Error("Plugin failed"));
   const limit=setTimeout(fail,4000);
   worker.onerror=()=>{clearTimeout(limit);fail()};
   worker.onmessage=({data})=>{clearTimeout(limit);typeof data==="string"?resolve(data):fail()};
   worker.postMessage({script,input});
  });
 }finally{worker.terminate()}
}
