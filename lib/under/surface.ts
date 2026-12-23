/** The water line seen from below (a bright rippling ceiling with the round window of sky and the sun in it), from above (a plain blue
 *  sea you see the reef through), the endless water behind everything and the sky over it. */
import * as T from 'three';
import {FINISH,WATER_GLSL,glColor,type WaterUniforms} from './water';
export function createSurface(U:WaterUniforms,rays:number){
 const group=new T.Group(),plane=new T.PlaneGeometry(1,1);plane.rotateX(-Math.PI/2);
 const VERT='varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
 const waves=/* glsl */`
vec2 slope(vec2 q,float d){float f=1./(1.+d*.035);vec2 e=vec2(.6,0.);vec2 a=q*.030+uTime*vec2(.006,.0035),b=q*.071-uTime*vec2(.009,-.006);
 float h0=texture2D(uTex,a).g+texture2D(uTex,b).g*.5,hx=texture2D(uTex,a+e.xy*.030).g+texture2D(uTex,b+e.xy*.071).g*.5,hz=texture2D(uTex,a+e.yx*.030).g+texture2D(uTex,b+e.yx*.071).g*.5;return vec2(hx-h0,hz-h0)*(2.4*f+.7);}`;
 const below=new T.ShaderMaterial({uniforms:U,side:T.BackSide,vertexShader:VERT,fragmentShader:WATER_GLSL(0)+waves+/* glsl */`varying vec3 vP;
void main(){
 vec3 v=vP-uCam;float L=length(v);v/=L;vec2 s=slope(vP.xz,L);
 // which way the light came from, through this bit of wave: past the edge of the window the water mirrors the deep
 vec3 n=normalize(vec3(s.x,1.,s.y));float c=dot(v,n);
 float open=smoothstep(.60,.70,c+(abs(s.x)+abs(s.y))*.25);
 float net=texture2D(uTex,vP.xz*.052+s*.22+uTime*vec2(.004,.007)).r,fine=texture2D(uTex,vP.xz*.13-s*.3-uTime*vec2(.009,.003)).r;
 vec3 deep=mix(uAhead*.92,uUp*.62,smoothstep(-.02,.45,v.y+s.y*1.5));
 // long bright bands where the back of a wave leans toward you
 float band=smoothstep(.10,.34,s.x*uSunDir.x*1.6+s.y*uSunDir.z*1.6+.10+c*.18);
 vec3 mir=deep+uUp*band*.42+vec3(.55,.85,.85)*(smoothstep(.22,.75,net)*.34+smoothstep(.3,.8,fine)*.13)*(.35+.65*smoothstep(0.,.4,v.y))*exp(-L*.025);
 vec3 up=refract(-vec3(uSunDir.x,-uSunDir.y,uSunDir.z),vec3(0.,1.,0.),1.);
 vec3 sky=mix(${glColor('#bdf4fb')},${glColor('#f2ffff')},smoothstep(.62,1.,c));float sun=max(0.,dot(normalize(v+vec3(s.x,0.,s.y)*.9),uSunDir));
 sky=sky*(.86+.3*net)+vec3(1.,.96,.80)*(pow(sun,60.)*2.2+pow(sun,900.)*5.);
 vec3 col=mix(mir,sky,open);col+=uGlow*pow(sun,10.)*.55;
 float w=max(0.,L-1.5);vec3 keep=exp(-w*vec3(.050,.026,.022));
 gl_FragColor=vec4(mix(waterTint(v),col,keep),1.);${FINISH}}`});
 const above=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:VERT,fragmentShader:WATER_GLSL(0)+waves+/* glsl */`varying vec3 vP;
void main(){vec3 v=vP-uCam;float L=length(v);v/=L;vec2 s=slope(vP.xz,L)*.8;vec3 n=normalize(vec3(s.x,1.,s.y)),r=reflect(v,n);
 float f=.03+.97*pow(1.-max(0.,-dot(v,n)),5.);float net=texture2D(uTex,vP.xz*.07+s*.3+uTime*.005).r;
 vec3 sea=mix(${glColor('#1cc0cf')},${glColor('#1784c4')},smoothstep(4.,60.,L)),sky=mix(${glColor('#d8f3fb')},${glColor('#58b4ee')},smoothstep(0.,.7,r.y));
 vec3 c=mix(sea,sky,min(1.,f*1.1))+vec3(1.)*smoothstep(.25,.9,net)*.20*exp(-L*.03)+vec3(1.,.96,.85)*pow(max(0.,dot(r,normalize(uSunDir+vec3(0.,-.35,0.)))),240.)*1.6;
 gl_FragColor=vec4(c,clamp(.34+f*.8+smoothstep(3.,46.,L)*.62,0.,1.));${FINISH}}`});
 const back=new T.ShaderMaterial({uniforms:U,side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',fragmentShader:WATER_GLSL(rays)+/* glsl */`varying vec3 vD;
void main(){vec3 d=normalize(vD);vec3 c;
 if(uCam.y>0.&&d.y>-.004){float h=max(0.,d.y);c=mix(${glColor('#d5f2fa')},${glColor('#3f9fe6')},pow(h,.6));vec2 q=d.xz/(h+.16);float cl=smoothstep(.52,.66,texture2D(uTex,q*.075+uTime*.0006).g*.7+texture2D(uTex,q*.21).g*.3)*smoothstep(.02,.2,h);c=mix(c,vec3(1.),cl*.85);c+=vec3(1.,.9,.7)*pow(max(0.,dot(d,uSunDir)),260.)*2.;}
 else{c=waterTint(d)+(uGlow*.75+.08)*sunRays(d,uSight);}
 gl_FragColor=vec4(c,1.);${FINISH}}`});
 const a=new T.Mesh(plane,below),b=new T.Mesh(plane,above),s=new T.Mesh(new T.IcosahedronGeometry(1,2),back);
 for(const m of [a,b,s]){m.frustumCulled=false;group.add(m);}a.name='under-ceiling';b.name='under-top';s.name='under-water';a.renderOrder=5;s.renderOrder=10;b.renderOrder=20;a.scale.set(400,1,400);b.scale.set(900,1,900);
 return{group,frame(cam:T.Vector3){a.position.set(cam.x,0,cam.z);b.position.set(cam.x,0,cam.z);a.visible=cam.y<=.02;b.visible=cam.y>-.02;},
  dispose(){plane.dispose();s.geometry.dispose();below.dispose();above.dispose();back.dispose();}};}
