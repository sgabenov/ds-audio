import variant from "@jitl/quickjs-singlefile-cjs-release-sync";
import {newQuickJSWASMModuleFromVariant,shouldInterruptAfterDeadline} from "quickjs-emscripten-core";

// Only the guest VM parses plugin code. No host functions or module loader.
export async function execute(script:string,input:string){
 const mod=await newQuickJSWASMModuleFromVariant(variant);
 const vm=mod.newContext();
 try{
  vm.runtime.setMemoryLimit(12*1024*1024);
  vm.runtime.setMaxStackSize(256*1024);
  vm.runtime.setInterruptHandler(shouldInterruptAfterDeadline(Date.now()+150));
  const result=vm.evalCode('"use strict";\n'+script+'\n;JSON.stringify(run('+input+'))',"main.js",{type:"global"});
  if(result.error){result.error.dispose();throw Error("Plugin failed")}
  try{
   if(vm.typeof(result.value)!=="string")throw Error("Plugin failed");
   const value=vm.getString(result.value);
   if(value.length>32768)throw Error("Plugin failed");
   return value;
  }finally{result.value.dispose()}
 }finally{vm.dispose()}
}
