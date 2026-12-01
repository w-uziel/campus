import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";
import { createRequire } from "node:module";
const nativeRequire=createRequire(import.meta.url),cache=new Map();
export function loadModule(file){
  const absolute=path.resolve(file);if(cache.has(absolute))return cache.get(absolute).exports;
  const module={exports:{}};cache.set(absolute,module);
  const compiled=ts.transpileModule(fs.readFileSync(absolute,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  const localRequire=name=>{if(!name.startsWith(".")&&!name.startsWith("@/"))return nativeRequire(name);let resolved=name.startsWith("@/")?path.resolve(name.slice(2)):path.resolve(path.dirname(absolute),name);if(!path.extname(resolved))resolved+=".ts";return loadModule(resolved);};
  vm.runInNewContext(compiled,{module,exports:module.exports,require:localRequire},{filename:absolute});return module.exports;
}
export const plain=value=>JSON.parse(JSON.stringify(value));
export const near=(actual,expected)=>{if(actual===null||Math.abs(actual-expected)>1e-8)throw new Error(`${actual} != ${expected}`);};
export function fixture(){const {gradebooks}=loadModule("lib/mock-data.ts");const book=plain(gradebooks.find(b=>b.courseId==="us-history"));return {...book,courseId:"test",snapshotId:"test-v1",recordedGrade:80,categories:[{...book.categories[0],id:"work",title:"Work",weight:100,zeroPointExtraCredit:false}],periods:[{id:"p",title:"Period",weight:100}],finals:[],entries:[{id:"a",title:"A",categoryId:"work",periodId:"p",possible:100,earned:80,exception:"none",itemWeight:1},{id:"b",title:"B",categoryId:"work",periodId:"p",possible:100,earned:null,exception:"none",itemWeight:1}]};}
