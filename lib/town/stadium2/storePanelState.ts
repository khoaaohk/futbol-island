/** Stadium stores (S2, DARK `&lag_stadium2=1`): which store's item panel is open (null = none). Lazy chunk only. */
type L=()=>void;
let open:string|null=null;const ls=new Set<L>();
export const storePanel={
 get:()=>open,
 open(id:string){if(open===id)return;open=id;ls.forEach(l=>l());},
 close(){if(open===null)return;open=null;ls.forEach(l=>l());},
 subscribe(l:L){ls.add(l);return()=>{ls.delete(l);};},
};
