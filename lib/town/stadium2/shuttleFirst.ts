// stadium-fix7 (Dec 11 2026, first-load JS): the ONLY shuttle numbers the island reads before the bowl's lazy chunk lands (stadium2Land.ts
// re-exports these; it used to export * the whole line: the dense track, its search functions and the stops rode in first-load JS).
// GENERATED from stadium2/shuttleLine.ts (the lazy chunk keeps the line itself); tests/stadium2-shuttle-first.cjs pins every value equal.
type Curve=[[number,number],[number,number],[number,number],[number,number]];
export const SHUTTLE_NAME="Stadium Shuttle";
export const S2_SHUTTLE_ON=false;/* ROUND4-Q10: shuttleLine.ts S2_SHUTTLE_ON (the bus service off; the road joined to the town) */
export const SHUTTLE_LINK_MAP=["-103.3,-159 -45,-159","-104.6,74 -45,74 -45,65"] as const;
export const SHUTTLE_FOOT_N:Curve=[[-99.08,-75],[-97.698,-115.914],[-93.339,-156.921],[-92.5,-193]];
export const SHUTTLE_FOOT_S:Curve=[[-99.5,-32],[-99.5,38],[-97.994,29.796],[-94.174,89.674]];
export const SHUTTLE_FOOT_BEACH:Curve=[[-94.174,89.674],[-94.3,99],[-99.6,100],[-99,128]];
export const SHUTTLE_POND_SPUR:[number,number]=[-94.174,89.674];
export const SHUTTLE_ARRIVAL={"x":-109.88148503465914,"z":-70.11524097915694,"yaw":-1.5707963267948966} as const;
export const SHUTTLE_MAP={points:"-99.1,-190 -99.2,-186 -99.4,-182 -99.5,-178 -99.7,-174 -99.9,-170 -100.1,-166 -100.4,-162 -100.6,-158 -100.9,-154 -101.1,-150 -101.4,-146 -101.7,-142 -101.9,-138 -102.2,-134 -102.5,-130 -102.8,-126 -103,-122 -103.3,-118 -103.6,-114 -103.8,-110 -104.1,-106 -104.3,-102 -104.5,-98.1 -104.7,-94.1 -104.9,-90.1 -105.1,-86.1 -105.3,-82 -105.5,-78 -105.6,-74 -105.7,-70 -105.8,-66 -105.9,-62 -106,-58 -106,-54 -106,-50 -106,-46 -106,-42 -106,-38 -106,-34 -106,-30 -106,-26 -106,-22 -106,-18 -106,-14 -106,-10 -106,-6 -106,-2 -105.9,2 -105.8,6.1 -105.7,10.1 -105.6,14.1 -105.4,18.1 -105.3,22.1 -105.1,26.1 -104.8,30.1 -104.6,34.1 -104.4,38.1 -104.1,42.1 -103.8,46 -103.5,50 -103.3,54 -103,58 -102.7,62 -102.4,66 -102.1,70 -101.8,74 -101.5,78 -101.3,80",colour:"#2f9a5a",pins:[{"id":"sands","name":"Kick-about Sands","x":-106.51518496494452,"z":-178.31276290807054,"lx":-123.49806610787294,"lz":-179.07548702934025},{"id":"stadium","name":"Stadium","x":-112.73040267870576,"z":-70.19377923378366,"lx":-129.7239465203874,"lz":-70.6622530333115},{"id":"pond","name":"Lily Pond","x":-109.19697109329715,"z":68.52001957274534,"lx":-126.1499496368522,"lz":69.7835537043628}],"on":S2_SHUTTLE_ON,"links":SHUTTLE_LINK_MAP} as const;
