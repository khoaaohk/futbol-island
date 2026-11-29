import * as T from 'three';
/** Back-face shells follow the rig's own animated parts without changing its size. */
/** comic (Town passes comicOn()): the comic look's selection language (lib/graphics/comicHighlight.ts): a warm white rim with an ink
 *  edge outside it instead of the green / blue glow shells, and a clean double ring on the ground (soft edged, light) instead of the
 *  orbiting arcs and sparks. Same shells, same sleep / wake; with the look off nothing changes. */
export function createCharacterGlow(root:T.Object3D,options:{outlineScale?:number;auraScale?:T.Vector3;comic?:boolean}={}){
 // Bean limbs/hair/hat are shaped in their vertex shader (their raw geometry is a rest pose): no shell for them.
 const sources:T.Mesh[]=[];root.traverse(object=>{if(object instanceof T.Mesh&&(!object.userData.beanPart||object.userData.beanPart==='body'))sources.push(object);});
 const materials=[.045,.095].map((width,index)=>new T.ShaderMaterial({uniforms:{width:{value:width*(options.outlineScale??1)},strength:{value:0},tint:{value:new T.Color(index?'#48baff':'#83f2cf')}},vertexShader:'uniform float width; void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*width,1.0);}',fragmentShader:'uniform vec3 tint; uniform float strength; void main(){gl_FragColor=vec4(tint,strength);}',side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 if(options.comic)materials.forEach((m,i)=>{m.uniforms.tint.value.set(i?'#2c2433':'#fff4d8');m.uniforms.width.value=(i?.08:.05)*(options.outlineScale??1);
  // normal blend that keeps the target's alpha (the comic ink pass's ground marker); the ink shell (wider) first, the light one over it
  m.blending=T.CustomBlending;m.blendSrc=T.SrcAlphaFactor;m.blendDst=T.OneMinusSrcAlphaFactor;m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor;});
 const shells:T.Mesh[]=[];for(const source of sources)for(const material of materials){const shell=new T.Mesh(source.geometry,material);shell.name='character-selection-glow';if(options.comic)shell.renderOrder=material===materials[1]?5:6;shell.raycast=()=>{};shell.visible=false;source.add(shell);shells.push(shell);}
 const aura=new T.Group();aura.name='character-orbit-aura';root.add(aura);aura.visible=false;if(options.auraScale)aura.scale.copy(options.auraScale);
 const auraMaterials=['#ffe080','#7ff3d2'].map(color=>new T.MeshBasicMaterial({color,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
 const auraGeometries:T.BufferGeometry[]=[],orbits:T.Mesh[]=[],sparks:T.Mesh[]=[];
 for(let i=0;i<3;i++){const points:T.Vector3[]=[];for(let j=0;j<=36;j++){const t=j/36,angle=t*Math.PI*1.6,r=.53+Math.sin(t*Math.PI)*.12;points.push(new T.Vector3(Math.cos(angle)*r,.15+t*1.9,Math.sin(angle)*r));}const geometry=new T.TubeGeometry(new T.CatmullRomCurve3(points),48,.018,5,false);auraGeometries.push(geometry);const arc=new T.Mesh(geometry,auraMaterials[i%2]);arc.name='selection-orbit';arc.raycast=()=>{};aura.add(arc);orbits.push(arc);}
 const sparkGeometry=new T.SphereGeometry(.035,5,4);auraGeometries.push(sparkGeometry);
 for(let i=0;i<18;i++){const spark=new T.Mesh(sparkGeometry,auraMaterials[i%2]);spark.scale.set(.7,2.6,.7);spark.raycast=()=>{};aura.add(spark);sparks.push(spark);}
 let ring:T.Mesh|null=null;
 if(options.comic){orbits.forEach(o=>o.visible=false);sparks.forEach(o=>o.visible=false);
  // two clean rings with a small gap, soft edged by a third faint band (one mesh, one draw call)
  const parts=[[.5,.6],[.68,.73]].map(([a,b])=>new T.RingGeometry(a,b,40,1));const ringGeometry=new T.BufferGeometry();
  {const pos:number[]=[],idx:number[]=[];for(const g of parts){const b=pos.length/3,p=g.getAttribute('position');for(let i=0;i<p.count;i++)pos.push(p.getX(i),p.getY(i),p.getZ(i));for(const i of g.index!.array)idx.push(b+i);g.dispose();}
   ringGeometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));ringGeometry.setIndex(idx);}
  auraGeometries.push(ringGeometry);const ringMaterial=auraMaterials[0];ringMaterial.color.set('#fff4d8');ringMaterial.blending=T.CustomBlending;ringMaterial.blendSrc=T.SrcAlphaFactor;ringMaterial.blendDst=T.OneMinusSrcAlphaFactor;ringMaterial.blendSrcAlpha=T.ZeroFactor;ringMaterial.blendDstAlpha=T.OneFactor;ringMaterial.polygonOffset=true;ringMaterial.polygonOffsetFactor=-2;ringMaterial.polygonOffsetUnits=-2;
  ring=new T.Mesh(ringGeometry,ringMaterial);ring.name='selection-ring';ring.rotation.x=-Math.PI/2;ring.position.y=.04;ring.raycast=()=>{};aura.add(ring);}
 let amount=0,time=0;
 return {update(hovered:boolean,dt:number,reduced:boolean){amount=reduced?Number(hovered):T.MathUtils.damp(amount,Number(hovered),14,dt);materials[0].uniforms.strength.value=amount*(options.comic?.95:.7);materials[1].uniforms.strength.value=amount*(options.comic?.75:.22);const visible=amount>.01;if(aura.visible!==visible){shells.forEach(shell=>shell.visible=visible);aura.visible=visible;}if(!reduced)time+=Math.min(dt,.05);if(!visible)return;auraMaterials[0].opacity=amount*.8;auraMaterials[1].opacity=amount*.6;
 if(ring){ring.scale.setScalar(reduced?1:1+.05*Math.sin(time*5.6));return;}
 orbits.forEach((arc,i)=>{arc.rotation.y=(reduced?0:time*3.4)+i*Math.PI*2/3;arc.rotation.z=Math.sin(i*2)*.13;});
 sparks.forEach((spark,i)=>{const rise=(i/18+(reduced?0:time*.65))%1,angle=i*2.4+(reduced?0:time*4),radius=.55+Math.sin(rise*Math.PI)*.18;spark.position.set(Math.cos(angle)*radius,.1+rise*2.2,Math.sin(angle)*radius);spark.scale.setScalar(.6+Math.sin(rise*Math.PI)*.5);spark.scale.y*=2.6;});
 },dispose(){shells.forEach(shell=>shell.removeFromParent());materials.forEach(material=>material.dispose());aura.removeFromParent();auraGeometries.forEach(geometry=>geometry.dispose());auraMaterials.forEach(material=>material.dispose());}};
}
