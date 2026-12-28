// Count consecutive guest failures separately for each installed package.
export function failureGuard(){
 const attempts=new Map<string,number>();
 return {
  reset(digest:string){attempts.delete(digest)},
  failed(digest:string){
   const count=(attempts.get(digest)??0)+1;
   attempts.set(digest,count);
   return count>=3;
  }
 };
}
