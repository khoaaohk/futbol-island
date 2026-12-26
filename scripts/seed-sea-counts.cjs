/*
 * FAKE surf and underwater counts for the local preview of /admin (scripts/seed-analytics-local.cjs). Invented on this machine, never sent anywhere; the ids and
 * the places come from the game's own lists (lib/analytics/surfCountIds.ts, diveCountIds.ts), the likelihoods from nowhere: they only have to look like people.
 */
'use strict';
const {createLoader}=require('../tests/summit-harness.cjs');
const L=createLoader(),UW=L('lib/analytics/diveCountIds.ts'),WV=L('lib/analytics/surfCountIds.ts'),ST=L('lib/under/stretch.ts'),F=L('lib/under/seaFinds.ts'),N=L('lib/under/seaPlaces.ts').NOOKS;
const PLACES=[...ST.NAMES,...F.SEA_NAMES].map(p=>({id:UW.seaKey(p.id),x:p.x+ST.ORIGIN.x,z:p.z+ST.ORIGIN.z,r:p.r}));
/** Adds one island session's surf and sea to `k`; tells what of its time was which activity (ms). `day` before the first day: nothing. */
module.exports.SEA_SINCE=WV.SEA_SINCE;
module.exports.seaCounts=function(k,{rnd,pick,day,phone,engaged}){
 const add=(id,n=1)=>{n=Math.round(n);if(n>0)k[id]=(k[id]||0)+n;},p=x=>rnd()<x,out={surf:0,dive:0};if(day<WV.SEA_SINCE||engaged<20_000)return out;
 add('bk:i');const fresh=p(.4),band=s=>(WV.SEA_LEN.find(l=>s<l[2])??WV.SEA_LEN[4])[0],room=engaged/1000;let surfed=false,dived=false;
 if(p(.6))add('wa:swim_start',1+Math.floor(rnd()*3));
 // ---- surf
 if(p(.34)){add('wv:deck');if(p(.3)){add('wv:talk');add('wv:talk_'+pick([['keola',5],['vasco',3],['umi',2],['ziggy',4]]));if(p(.45))add('wv:talk_end');if(p(.3)){add('wv:drill');if(p(.5))add('wv:drill_ok');}}
  if(p(.62)){surfed=true;const visits=p(.3)?2:1;for(let v=0;v<visits;v++){add('wv:open');if(phone)add('wv:phone');if(!v)add('wv:d'+pick([[1,60],[2,18],[3,22]]));let s=15+rnd()*25,rides=0;
   if(p(.93)){add('wv:play');s+=20;if(p(.88)){add('wv:try');if(p(.4))add('wv:miss',1+Math.floor(rnd()*2));if(p(.72)){let fell=false;const n=1+Math.floor(rnd()*rnd()*9);for(let i=0;i<n;i++){rides++;const pts=Math.floor(Math.pow(rnd(),2.6)*1500),t=5+rnd()*22,end=pick([['ok',38+pts/20],['lip',34],['foam',20],['air',6]]);
     add('wv:up');if(phone)add('wv:phone_up');add('wv:ride');add('wv:end_'+end);add('wv:'+(WV.SURF_POINTS.find(q=>pts<q[2])??WV.SURF_POINTS[4])[0]);add('wv:w_'+(i<2?0:i<5?1:i<8?2:3));add('wv:r',t/5);s+=t+14;
     if(p(.4))add('wv:m_turn');if(p(.22))add('wv:m_cut');if(p(.12))add('wv:m_slide');if(p(.09))add('wv:m_air');if(p(.07))add('wv:m_tunnel');if(pts>1200)add('wv:m_giant');
     if(!i&&end!=='ok'){fell=true;add('wv:fall1');}if(i===1&&fell)add('wv:fall1_up');}add('wv:up1');if(rides>1)add('wv:up2');}}}
   if(p(.9))add('wv:left');add('wv:t',s/5);add('wv:'+band(s));out.surf+=s*1000;}}}
 // ---- under water
 if(k['wa:swim_start']&&p(.42)){dived=true;const dives=1+Math.floor(rnd()*rnd()*5),first=fresh||p(.35);for(let v=0;v<dives;v++){const one=first&&!v,s=Math.min(room,20+Math.pow(rnd(),1.7)*(one?200:620)),way=v||!one?pick([['swim',50],['manta',18],['sub',18],['sailfish',14]]):pick([['swim',84],['sub',16]]);
   add('uw:dive');if(phone)add('uw:phone');if(one)add('uw:first');if(!v)add('uw:d'+(first?1:pick([[2,5],[3,6]])));const end=pick([['up',72],['air',one?34:13],['',10]]);if(end){add('uw:end_'+end);if(one)add('uw:first_'+end);}
   add('uw:t',s/5);if(one)add('uw:first_t',s/5);if(phone)add('uw:phone_t',s/5);add('uw:'+band(s));add('uw:w_swim',s*(way==='swim'?1:.4)/5);if(way!=='swim'){add('uw:w_'+way,s*.6/5);add('uw:r_'+way);if(p(.5))add('uw:rb_'+way,1+Math.floor(rnd()*6));if(way!=='sub'&&p(.3))add('uw:rl_'+way,1+Math.floor(rnd()*3));}out.dive+=s*1000;
   // Where: from the reef outwards, further the longer it lasts.
   let x=349,z=222,left=s,deep=0,been=0;const speed={swim:2.2,manta:7,sub:10,sailfish:15}[way];while(left>8){const near=PLACES.map(q=>[q,q.id==='dunes'||q.id==='quiet_canyon'?0:Math.exp(-Math.hypot(q.x-x,q.z-z)/(speed*24))]),q=pick(near),d=Math.hypot(q.x-x,q.z-z),go=Math.min(left,d/speed),stay=Math.min(left-go,8+rnd()*46);
    for(let t=2.5;t<go;t+=5){const c=UW.squareOf(x+(q.x-x)*t/go,z+(q.z-z)*t/go);if(c)add('uw:'+c);}add('uw:p_open',go/5);if(go>=d/speed-1e-6&&stay>1){x=q.x;z=q.z;been++;add('uw:p_'+q.id,stay/5);add('uw:v_'+q.id);const c=UW.squareOf(x+(rnd()-.5)*50,z+(rnd()-.5)*50);if(c)add('uw:'+c,stay/5);if(p(.24)){add('uw:find');add('uw:f_'+q.id);if(p(.5))add('uw:ball');}}
    const y=Math.pow(rnd(),1.6)*(way==='swim'?24:52),i=UW.DIVE_DEPTHS.findIndex(b=>y<b[1]);deep=Math.max(deep,i);add('uw:z_'+UW.DIVE_DEPTHS[i][0],Math.max(1,(go+stay)/5));left-=go+Math.max(stay,4);}
   add('uw:m_'+UW.DIVE_DEPTHS[deep][0]);if(one)add('uw:first_place',been);if(p(.03)){const n=N[Math.floor(rnd()*4)];add('uw:v_'+UW.seaKey(n.id));add('uw:f_'+UW.seaKey(n.id));}
   if(!one&&p(.24)){const m=150+Math.pow(rnd(),2)*4200;add('uw:s_in');add('uw:s_m',m/100);add('uw:'+UW.DIVE_STREAM.find(b=>m<b[1])[0]);add('uw:w_stream',m/250);add('uw:o_'+pick([['captains_cup',5],['kelp_forest',4],['trench',3],['sand_waves',2],['turtle_pool',1]]));}
   for(const [id,c,most] of [['kick',.5,9],['ping',.42,4],['boost',.35,6],['roll',.16,4],['leap',.12,3],['fire',way==='sub'?.3:0,5],['grab',way==='sub'?.12:0,2],['goal',.05,1],['book',.12,1],['map',.2,2]])if(p(c))add('uw:'+id,1+Math.floor(rnd()*most));
   if(k['uw:map']&&p(.35)){const q=PLACES[4+Math.floor(rnd()*(PLACES.length-4))];add('uw:pick');add('uw:g_'+q.id);if(p(.4))add('uw:there');}
   if(one||p(.25))for(let i=0;i<2+rnd()*5;i++)add('uw:a_'+UW.DIVE_ANIMALS[Math.floor(Math.pow(rnd(),1.9)*(UW.DIVE_ANIMALS.length-5))]);}}
 // ---- who comes back
 if(fresh){add('bk:n');if(surfed||dived){add('bk:n_sea');if(dived)add('bk:n_dive');if(surfed)add('bk:n_surf');}}else if(p(.2)){const sea=p(.45);add('bk:b');if(sea){add('bk:b_sea');const d=p(.75);if(d)add('bk:b_dive');if(!d||p(.3))add('bk:b_surf');}}
 return out;
};
