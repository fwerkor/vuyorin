import * as T from 'three';
import {CHUNK_SIZE,terrainHeight,hash2,smoothstep} from '../shared/world';
import {LAKE,ROUTES,SITES,nearestRoute,MIRROR_JETTY,jettyDeckHeight} from '../shared/frontier';
import {paint} from './terrain-data';
import {AIRSTRIP,airstripDistance} from '../shared/airstrip';
import {surface} from './surfaces';

const box=new T.BoxGeometry();
const materials={
  timber:surface('brown_planks_03'),stone:surface('sandstone_blocks_05'),
  wall:new T.MeshStandardMaterial({color:'#d1c9b6',roughness:.85}),
  dark:new T.MeshStandardMaterial({color:'#263637',roughness:.58,metalness:.18}),
  copper:new T.MeshStandardMaterial({color:'#7d4930',roughness:.48,metalness:.42}),
  glass:new T.MeshStandardMaterial({color:'#719ca6',roughness:.16,metalness:.54}),
  roof:new T.MeshStandardMaterial({color:'#35474a',roughness:.76,metalness:.2}),
  white:new T.MeshStandardMaterial({color:'#e2ddc9',roughness:.75}),
  red:new T.MeshStandardMaterial({color:'#ba6842',roughness:.75}),
  teal:new T.MeshStandardMaterial({color:'#456b65',roughness:.86}),
  lamp:new T.MeshStandardMaterial({color:'#ffe0a5',emissive:'#ffca75',emissiveIntensity:1.25}),
};
type MaterialKey=keyof typeof materials;
class Architecture{
  batches=new Map<MaterialKey,T.Matrix4[]>();
  box(k:MaterialKey,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0){
    const m=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(w,h,d)).setPosition(x,y,z);
    if(!this.batches.has(k))this.batches.set(k,[]);this.batches.get(k)!.push(m);
  }
  group(){
    const g=new T.Group();
    for(const [k,items] of this.batches){
      const mesh=new T.InstancedMesh(box,materials[k],items.length);
      items.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);
    }
    return g;
  }
}
function roadChunk(cx:number,cz:number,lod:number,heightAt:(x:number,z:number)=>number){
  const pos:number[]=[],colors:number[]=[],uv:number[]=[],indices:number[]=[];
  const step=lod===0?4:lod===1?8:16;
  const x0=cx*CHUNK_SIZE-CHUNK_SIZE/2,z0=cz*CHUNK_SIZE-CHUNK_SIZE/2;
  for(const route of ROUTES){
    for(let p=0;p<route.points.length-1;p++){
      const a=route.points[p],b=route.points[p+1];
      const minX=Math.min(a[0],b[0]),maxX=Math.max(a[0],b[0]),minZ=Math.min(a[1],b[1]),maxZ=Math.max(a[1],b[1]);
      if(maxX<x0-15||minX>x0+CHUNK_SIZE+15||maxZ<z0-15||minZ>z0+CHUNK_SIZE+15)continue;
      const length=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(2,Math.ceil(length/step));
      const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length,nx=dz,nz=-dx;
      for(let i=0;i<n;i++){
        const q=Math.min(1,(i+1)/n),aq=i/n;
        const ax=a[0]+(b[0]-a[0])*aq,az=a[1]+(b[1]-a[1])*aq;
        const bx=a[0]+(b[0]-a[0])*q,bz=a[1]+(b[1]-a[1])*q;
        // Split shoulder, asphalt and center stripe so roads remain legible at altitude.
        for(const [lo,hi,color] of [[-.5,-.46,'#a39a81'],[-.46,-.07,'#303b3d'],[-.07,.07,'#bda36a'],[.07,.46,'#303b3d'],[.46,.5,'#a39a81']] as const){
          // Clip each strip against this tile; duplicated road geometry must never form sky bridges.
          const corners:[number,number][]=[[lo,0],[hi,0],[hi,1],[lo,1]];
          let polygon=corners.map(([w,t])=>[ax+(bx-ax)*t+nx*route.width*w,az+(bz-az)*t+nz*route.width*w]);
          for(const [axis,bound,keepGreater] of [[0,cx*CHUNK_SIZE-CHUNK_SIZE/2,true],[0,cx*CHUNK_SIZE+CHUNK_SIZE/2,false],[1,cz*CHUNK_SIZE-CHUNK_SIZE/2,true],[1,cz*CHUNK_SIZE+CHUNK_SIZE/2,false]] as const){
            const clipped:number[][]=[];
            for(let k=0;k<polygon.length;k++){
              const current=polygon[k],next=polygon[(k+1)%polygon.length];
              const inside=(p:number[])=>keepGreater?p[axis]>=bound:p[axis]<=bound;
              if(inside(current))clipped.push(current);
              if(inside(current)!==inside(next)){
                const f=(bound-current[axis])/(next[axis]-current[axis]);
                clipped.push([current[0]+(next[0]-current[0])*f,current[1]+(next[1]-current[1])*f]);
              }
            }
            polygon=clipped;if(polygon.length<3)break;
          }
          if(polygon.length<3)continue;
          const base=pos.length/3,c=new T.Color(color);
          for(const [px,pz] of polygon){
            const py=heightAt(px,pz)+.045;
            pos.push(px,py,pz);colors.push(c.r,c.g,c.b);uv.push(px/5,pz/5);
          }
          for(let k=1;k<polygon.length-1;k++)indices.push(base,base+k+1,base+k);
        }
      }
    }
  }
  if(!pos.length)return null;
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide});
  const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;mesh.userData.ownedGeometry=true;mesh.userData.ownedMaterial=true;return mesh;
}

function sandstoneGeometry(){
  const pos:number[]=[],colors:number[]=[],idx:number[]=[],rings=18,sides=16;
  // Irregular eroded wall with a broken cap and buried foot. No pointed crown
  // or regular cone silhouette; preserve the original warm sandstone palette.
  for(let j=0;j<rings;j++){
    const t=j/(rings-1),terrace=1.25-.24*t-.06*Math.floor(t*4);
    for(let i=0;i<sides;i++){
      const a=i/sides*Math.PI*2;
      const joint=1+.18*Math.sin(a*3+.5)+.12*Math.cos(a*5-1);
      const fracture=1+.07*Math.sin(i*1.4+j*.7);
      const cap=t>.87?1-(t-.87)*.7:1;
      const r=terrace*joint*fracture*cap;
      pos.push(Math.cos(a)*r,t-.12,Math.sin(a)*r);
      const c=new T.Color(.31,.235,.16).multiplyScalar(.93+hash2(i,j)*.12);
      colors.push(c.r,c.g,c.b);
      if(j<rings-1){const a=j*sides+i,b=j*sides+(i+1)%sides;idx.push(a,b,a+sides,b,b+sides,a+sides);}
    }
  }
  for(let i=1;i<sides-1;i++)idx.push((rings-1)*sides,(rings-1)*sides+i,(rings-1)*sides+i+1);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function jettyChunk(group:T.Group,arch:Architecture,cx:number,cz:number,lod:number){
  if(lod===2||Math.abs(cx*CHUNK_SIZE-MIRROR_JETTY.x)>CHUNK_SIZE*.65||Math.abs(cz*CHUNK_SIZE-MIRROR_JETTY.z)>CHUNK_SIZE*1.5)return;
  for(let i=0;i<13;i++){
    const z0=MIRROR_JETTY.landZ+MIRROR_JETTY.rampLength-i*2,z1=z0-2;
    const y0=jettyDeckHeight(MIRROR_JETTY.x,z0)!,y1=jettyDeckHeight(MIRROR_JETTY.x,z1)!;
    const slope=Math.atan2(y0-y1,z0-z1),z=(z0+z1)*.5;
    const deck=new T.Mesh(box,materials.timber);
    deck.scale.set(MIRROR_JETTY.width,.28,Math.hypot(z0-z1,y0-y1)+.03);
    deck.rotation.x=slope;deck.position.set(MIRROR_JETTY.x,(y0+y1)*.5-.14,z);
    deck.castShadow=deck.receiveShadow=true;deck.userData.ownedGeometry=false;group.add(deck);
    if(i%3===0)for(const side of [-1,1])arch.box('timber',MIRROR_JETTY.x+side*2.3,jettyDeckHeight(MIRROR_JETTY.x,z)!-2,z,.25,4,.25);
  }
  for(let i=0;i<29;i++){
    const z=MIRROR_JETTY.landZ-i*2.2;
    arch.box('timber',MIRROR_JETTY.x,MIRROR_JETTY.y-.14,z,MIRROR_JETTY.width,.28,2.25);
    if(i%4===0)for(const side of [-1,1])arch.box('timber',MIRROR_JETTY.x+side*2.35,56.5,z,.27,4.2,.27);
    if(i%5===0)arch.box('dark',MIRROR_JETTY.x-2.6,MIRROR_JETTY.y+.13,z,.30,.18,.42);
  }
  arch.box('timber',MIRROR_JETTY.x,MIRROR_JETTY.y-.14,MIRROR_JETTY.tipZ,13,.28,4);
  for(let i=0;i<9;i++)arch.box('timber',MIRROR_JETTY.x-6-i*1.8,MIRROR_JETTY.y-.14,MIRROR_JETTY.tipZ-5,2,.28,3.2);
  for(const x of [MIRROR_JETTY.x-10,MIRROR_JETTY.x-20])arch.box('timber',x,MIRROR_JETTY.y-2,MIRROR_JETTY.tipZ-5,.25,4.2,.25);
}
export function frontierChunk(cx:number,cz:number,lod:number,heightAt:(x:number,z:number)=>number):T.Group{
  const group=new T.Group(),road=roadChunk(cx,cz,lod,heightAt);if(road)group.add(road);
  const arch=new Architecture();
  if(lod<2&&airstripDistance(cx*CHUNK_SIZE,cz*CHUNK_SIZE)<CHUNK_SIZE*.7){
    for(let i=0;i<10;i++){
      const zz=AIRSTRIP.startZ-i*20-10;
      arch.box('stone',AIRSTRIP.x,AIRSTRIP.height-.03,zz,AIRSTRIP.width,.06,20.05);
      arch.box('white',AIRSTRIP.x,AIRSTRIP.height+.012,zz,3,.025,.28);
      for(const side of [-1,1])arch.box('lamp',AIRSTRIP.x+side*10.8,AIRSTRIP.height+.13,zz,.24,.24,.24);
    }
  }
  jettyChunk(group,arch,cx,cz,lod);
  const centerX=cx*CHUNK_SIZE,centerZ=cz*CHUNK_SIZE;
  // The scenic highway crosses Mirror Lake on an elevated, supported bridge.
  const lakeRoad=nearestRoute(centerX,centerZ),lakeDistance=Math.sqrt(((centerX-LAKE.x)/LAKE.rx)**2+((centerZ-LAKE.z)/LAKE.rz)**2);
  if(lakeDistance<1.2&&lakeRoad.distance<65){
    for(const route of ROUTES)for(let p=0;p<route.points.length-1;p++){
      const a=route.points[p],b=route.points[p+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const n=Math.ceil(len/12),yaw=Math.atan2(b[0]-a[0],b[1]-a[1]);
      for(let i=0;i<n;i++){
        const t=(i+.5)/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,y=a[2]+(b[2]-a[2])*t;
        if(Math.round(x/CHUNK_SIZE)!==cx||Math.round(z/CHUNK_SIZE)!==cz)continue;
        const d=Math.sqrt(((x-LAKE.x)/LAKE.rx)**2+((z-LAKE.z)/LAKE.rz)**2);if(d>1.01)continue;
        arch.box('stone',x,y-.72,z,route.width+1.4,1.1,len/n+.2,yaw);
        for(const side of [-1,1]){
          const nx=Math.cos(yaw)*side*(route.width*.5+.45),nz=-Math.sin(yaw)*side*(route.width*.5+.45);
          arch.box('white',x+nx,y+.65,z+nz,.24,1.4,len/n+.2,yaw);
          if(i%3===0)arch.box('stone',x+nx*.7,(y+terrainHeight(x,z))*.5-.55,z+nz*.7,1.5,Math.max(2,y-terrainHeight(x,z)),1.5);
        }
      }
    }
  }
  // Shoreline stones are placed deterministically and batched by tile.
  const dummy=new T.Object3D();
  const lakeD=Math.sqrt(((centerX-LAKE.x)/(LAKE.rx+150))**2+((centerZ-LAKE.z)/(LAKE.rz+150))**2);
  if(lakeD<1.2){
    const stones:{m:T.Matrix4;c:T.Color}[]=[];
    for(let i=0;i<65;i++){
      const a=hash2(cx*31+i,cz*19)*Math.PI*2,r=.94+hash2(i,cx+cz)*.20;
      const x=LAKE.x+Math.cos(a)*LAKE.rx*r,z=LAKE.z+Math.sin(a)*LAKE.rz*r;
      if(Math.round(x/CHUNK_SIZE)!==cx||Math.round(z/CHUNK_SIZE)!==cz)continue;
      const y=heightAt(x,z),s=.5+hash2(x,z)*2;
      dummy.position.set(x,y+.18,z);dummy.rotation.set(hash2(i,2),a,hash2(i,3)*.4);dummy.scale.set(s*1.4,s*.55,s);dummy.updateMatrix();
      stones.push({m:dummy.matrix.clone(),c:new T.Color(hash2(i,7)>.5?'#737b73':'#8e8b75')});
    }
    if(stones.length){
      const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({roughness:.91,flatShading:true}),stones.length);
      stones.forEach((s,i)=>{mesh.setMatrixAt(i,s.m);mesh.setColorAt(i,s.c);});mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    }
  }
  // Natural landmarks are sparse at distance and resolve into strata near the player.
  if(cx>16&&cx<31&&cz< -30&&cz> -45){
    const spires:T.Matrix4[]=[],tints:T.Color[]=[];
    for(let i=0;i<3;i++){
      const x=cx*CHUNK_SIZE+(hash2(cx+i,cz)*2-1)*36,z=cz*CHUNK_SIZE+(hash2(i,cz-cx)*2-1)*36;
      if(nearestRoute(x,z).distance<28)continue;
      const h=12+hash2(x,z)*24;
      dummy.position.set(x,heightAt(x,z)+h*.04,z);dummy.rotation.set(.015,hash2(i,3)*6,.02);
      dummy.scale.set(8+hash2(i,6)*9,h,9+hash2(i,4)*8);dummy.updateMatrix();spires.push(dummy.matrix.clone());
      tints.push(new T.Color(.92,.88,.80));
    }
    if(spires.length){
      const rock=sandstoneGeometry();
      const mesh=new T.InstancedMesh(rock,new T.MeshStandardMaterial({roughness:.94,flatShading:false,vertexColors:true}),spires.length);
      spires.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,tints[i]);});mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    }
  }
  if(lod===0){
    for(let i=0;i<16;i++){
      const x=cx*CHUNK_SIZE+(hash2(i,cx+cz)*2-1)*44,z=cz*CHUNK_SIZE+(hash2(cx-i,cz)*2-1)*44;
      const route=nearestRoute(x,z);if(route.distance>18||route.distance<7)continue;
      const y=heightAt(x,z);
      arch.box('white',x,y+.62,z,.12,1.24,.12);
      arch.box(i%2?'lamp':'red',x,y+1.04,z,.135,.18,.135);
    }
  }
  for(const s of SITES){
    if(Math.round(s.x/CHUNK_SIZE)!==cx||Math.round(s.z/CHUNK_SIZE)!==cz||lod===2)continue;
    const x=s.x,z=s.z,y=terrainHeight(x,z);
    if(s.kind==='lodge'){
      arch.box('stone',x,y+.5,z,28,1,19);
      arch.box('timber',x,y+.14,z,25.5,.16,16.5);
      for(const side of [-1,1]){
        arch.box('wall',x+side*13,y+4.6,z,.4,8.2,17);
        arch.box('wall',x+side*7.1,y+4.6,z+8.5,11.8,8.2,.4);
        arch.box('timber',x+side*12.7,y+1.1,z, .16,1.9,16.5);
      }
      arch.box('wall',x,y+4.6,z-8.5,26,8.2,.4);
      arch.box('wall',x,y+7,z+8.5,3.2,2.8,.4);
      arch.box('timber',x,y+.22,z+8.5,3.1,.22,.8);
      for(const side of [-1,1]){
        const roof=new T.Mesh(new T.BoxGeometry(15.7,.36,20.5),materials.roof);
        roof.position.set(x+side*6.75,y+10.45,z);roof.rotation.z=side*-.40;roof.castShadow=true;group.add(roof);
        if(side<0)for(let i=-2;i<=2;i++){
          arch.box('dark',x+i*4.8,y+5,z+side*8.57,3.6,3.4,.12);
          arch.box('glass',x+i*4.8,y+5.1,z+side*8.66,3.15,3.02,.04);
          arch.box('timber',x+i*4.8,y+5.1,z+side*8.71,.1,3.05,.08);
          arch.box('timber',x+i*4.8,y+5.1,z+side*8.71,3.15,.10,.08);
        }else for(const dx of [-7,7]){
          arch.box('dark',x+dx,y+5,z+side*8.57,3.6,3.4,.12);
          arch.box('glass',x+dx,y+5.1,z+side*8.66,3.15,3.02,.04);
          arch.box('timber',x+dx,y+5.1,z+side*8.71,.1,3.05,.08);
        }
      }
      for(const side of [-1,1])arch.box('timber',x+side*1.68,y+2.65,z+8.6,.13,4.8,.32);
      arch.box('timber',x,y+5.06,z+8.6,3.5,.16,.32);
      arch.box('timber',x,y+.28,z+13,31,.56,10);
      for(const side of [-1,1]){
        arch.box('timber',x+side*12,y+2.3,z+13,.4,4.5,.4);
        arch.box('roof',x+side*12,y+4.6,z+13,6,.35,11);
        arch.box('lamp',x+side*12,y+3.5,z+17.7,.35,.55,.35);
      }
      arch.box('stone',x-9,y+11.5,z-4,2,5,2);
      // A furnished room, not an inaccessible solid lodge.
      arch.box('timber',x-7,y+.60,z-3.3,7.4,1.2,2.1);
      arch.box('dark',x-7,y+1.26,z-3.3,7.5,.12,2.2);
      for(let i=0;i<8;i++)arch.box('white',x-9.9+i*.78,y+1.43,z-3.25,.49,.23,.49);
      arch.box('timber',x-7,y+2.9,z-8.15,7.6,.16,.5);
      for(let i=0;i<9;i++)arch.box(i%3?'white':'copper',x-10.1+i*.78,y+3.2,z-8.1,.34,.58,.31);
      arch.box('timber',x+6.5,y+.55,z-3.1,3.6,1.1,2.2);
      arch.box('white',x+6.5,y+1.18,z-3.1,3.6,.20,2.2);
      arch.box('teal',x+6.5,y+1.30,z-3.1,3.6,.08,2.2);
      arch.box('timber',x+6.5,y+1.6,z-4.2,3.6,2.1,.18);
      arch.box('white',x+6.5,y+1.8,z-4.05,1.15,.35,.28);
      arch.box('timber',x+5,y+.65,z+3,3.6,1.3,2.4);
      for(const dx of [-1.4,1.4])for(const dz of [-.9,.9])arch.box('timber',x+5+dx,y+.33,z+3+dz,.14,.66,.14);
      for(const dz of [-1.8,1.8]){
        arch.box('timber',x+5,y+.55,z+3+dz,1.1,.14,1.1);
        arch.box('timber',x+5,y+1.0,z+3+dz,1.1,.8,.13);
      }
      arch.box('dark',x-1,y+1.7,z-6.5,.12,3.4,.12);
      arch.box('lamp',x-1,y+3.4,z-6.5,.8,.24,.8);
      arch.box('dark',x+1.5,y+1.2,z+5.8,1.4,2.4,.7);
      arch.box('white',x+1.5,y+1.8,z+5.42,1.1,1.1,.04);
      // A real shared helicopter pad beside the lodge clearing.
      arch.box('stone',x+48,y+.08,z-3,18,.16,18);
      arch.box('white',x+48,y+.18,z-3,1.0,.035,8);
      arch.box('white',x+48,y+.18,z-3,6,.035,1.0);
      for(const dx of [-5,5])arch.box('white',x+48+dx,y+.18,z-3,.8,.035,6);
      for(const dz of [-7,7])arch.box('lamp',x+48,y+.25,z-3+dz,.4,.3,.4);
      // Trailhead clearing, map lectern and a sheltered picnic table.
      arch.box('stone',x+25,y+.12,z+3,18,.24,14);
      for(const sx of [-1,1])for(const sz of [-1,1])arch.box('timber',x+25+sx*7,y+2,z+3+sz*5,.24,4,.24);
      arch.box('copper',x+25,y+4.1,z+3,19,.25,15);
      arch.box('timber',x+25,y+1,z+3,6,.22,2.1);
      for(const side of [-1,1])arch.box('timber',x+25,y+.55,z+3+side*2.6,6,.18,1.2);
      arch.box('timber',x+18,y+1.4,z+8,.18,2.8,.18);
      arch.box('dark',x+18,y+2.65,z+8,3.2,.16,2.3);
      arch.box('white',x+18,y+2.76,z+8,2.9,.03,2);
      for(const dx of [-6,6]){
        arch.box('stone',x+dx,y+.23,z+18,1.3,.46,1.3);
        arch.box('dark',x+dx,y+1.2,z+18,.14,1.7,.14);
        arch.box('lamp',x+dx,y+2,z+18,.45,.35,.45);
      }
    }else if(s.kind==='village'){
      for(const [dx,dz,w,d,h] of [[-30,4,25,17,10],[12,18,30,18,13],[35,-15,20,17,8],[-7,-26,21,18,9]]){
        const bx=x+dx,bz=z+dz;
        arch.box('stone',bx,y+.6,bz,w+1,1.2,d+1);arch.box('wall',bx,y+h/2,bz,w,h,d);
        for(const side of [-1,1]){
          for(let i=-1;i<=1;i++){
            arch.box('dark',bx+i*w*.27,y+h*.55,bz+side*(d/2+.04),w*.19,h*.39,.12);
            arch.box('glass',bx+i*w*.27,y+h*.55,bz+side*(d/2+.12),w*.17,h*.35,.04);
            arch.box('timber',bx+i*w*.27,y+h*.39,bz+side*(d/2+.18),w*.21,.19,.2);
          }
          const roof=new T.Mesh(new T.BoxGeometry(w*.57,.3,d+2),materials.copper);
          roof.position.set(bx+side*w*.225,y+h+2,bz);roof.rotation.z=side*-.38;roof.castShadow=true;group.add(roof);
        }
        arch.box('timber',bx,y+2.1,bz+d/2+.1,2.4,4.2,.2);
        arch.box('timber',bx,y+h+4.5,bz,1.1,4,1.1);
      }
      arch.box('timber',x-2,y+.16,z+52,122,.32,7);
      // Piles, bracing and mooring cleats visibly support the waterfront walkway.
      for(let i=-10;i<=10;i++){
        const xx=x-2+i*5.8;
        for(const side of [-1,1]){
          arch.box('timber',xx,y-1.5,z+52+side*2.7,.32,3.8,.32);
          if(i%3===0)arch.box('dark',xx,y+.43,z+52+side*2.45,.32,.18,.42);
        }
      }
      for(let i=0;i<20;i++){
        const zz=-2150-i*8.5,yy=heightAt(35,zz);
        arch.box('stone',35,yy+.055,zz,3.3,.11,8.65);
        if(i%3===0){
          arch.box('timber',37,yy+1.35,zz,.12,2.7,.12);
          arch.box('lamp',37,yy+2.64,zz,.35,.28,.35);
        }
      }
      for(const dx of [-38,35]){
        arch.box('timber',x+dx,y+.12,z+67,5.6,.24,31);
        for(const dz of [58,68,79])for(const side of [-1,1])
          arch.box('timber',x+dx+side*2.35,y-1.3,z+dz,.27,3.5,.27);
        arch.box('timber',x+dx,y+.75,z+81,5.6,1.15,.22);
      }
      // Two small shore shelters and a footpath make the settlement readable from the lake.
      for(const dx of [-50,51]){
        arch.box('stone',x+dx,y+.09,z+30,10,.18,9);
        for(const sx of [-1,1])for(const sz of [-1,1])arch.box('timber',x+dx+sx*4,y+1.9,z+30+sz*3.4,.2,3.8,.2);
        arch.box('copper',x+dx,y+4,z+30,11,.32,10);
        arch.box('timber',x+dx,y+.65,z+30,5,.24,1.2);
      }
      for(let i=-10;i<=10;i++)for(const side of [-1,1])
        arch.box('timber',x-2+i*5.8,y+.85,z+52+side*3.2,.17,1.5,.17);
      for(const dx of [-50,48]){
        arch.box('dark',x+dx,y+3,z+48,.16,6,.16);arch.box('lamp',x+dx,y+5.9,z+48,.52,.25,.52);
      }
    }else if(s.kind==='lookout'){
      for(const dx of [-7,7])for(const dz of [0,14])arch.box('timber',x+dx,y+2.2,z+dz,.65,4.4,.65);
      arch.box('timber',x,y+4.3,z+7,18,.3,18);
      for(let i=-6;i<=6;i++)for(const side of [-1,1]){
        arch.box('timber',x+i*1.4,y+5.2,z+7+side*8.8,.14,1.5,.14);
        if(i<6)arch.box('timber',x+i*1.4+.7,y+5.87,z+7+side*8.8,1.5,.15,.18);
      }
      for(const side of [-1,1])arch.box('timber',x+side*8.8,y+5.87,z+7,.18,.15,18);
      for(let i=0;i<21;i++){
        const h=4.4*(1-i/21);arch.box('timber',x,y+h/2,z+16+i,7,h,1.06);
      }
      arch.box('dark',x+5,y+5.3,z+1,.19,1.7,.19);arch.box('glass',x+5,y+6.1,z+.7,.6,.35,1.3);
    }else if(s.kind==='summit'){
      arch.box('stone',x,y+.4,z,15,.8,14);arch.box('wall',x,y+4.5,z,13,8,12);
      arch.box('roof',x,y+9,z,16,1,15);arch.box('glass',x,y+5.1,z+6.1,10,3.6,.1);
      for(let i=-2;i<=2;i++)arch.box('dark',x+i*2.3,y+5.1,z+6.19,.13,3.9,.15);
      arch.box('dark',x+4,y+13,z,.19,9,.19);arch.box('red',x+5.7,y+15.5,z,3.4,1.5,.04);
    }else if(s.kind==='canyon'){
      arch.box('stone',x-62,y+.06,z+38,23,.12,26);
      arch.box('stone',x-62,y+.07,z+6,18,.14,20);
      for(let i=0;i<6;i++)arch.box('stone',x-62+(i%3)*2.1,y+.6+(i%2)*.3,z+38+Math.floor(i/3)*2.0,1.6,1.2,1.6);
      for(const dx of [-72,-52])for(const dz of [25,50])arch.box('lamp',x+dx,y+1,z+dz,.3,2,.3);
      arch.box('copper',x-62,y+1.4,z+15,5,.20,.2);
      arch.box('stone',x,y+.15,z+14,30,.3,14);
      for(let i=-7;i<=7;i++)arch.box('timber',x+i*2,y+1,z+21,.15,1.8,.15);
      arch.box('timber',x,y+1.85,z+21,30,.18,.2);
      for(const dx of [-11,11])arch.box('timber',x+dx,y+1.85,z+14,.18,.18,14);
      arch.box('dark',x+6,y+1.5,z+16,.16,2.7,.16);
      arch.box('glass',x+6,y+2.8,z+15.5,.65,.4,1.4);
    }else if(s.kind==='wetland'){
      for(let i=0;i<30;i++){
        const xx=x+i*5-75,yy=terrainHeight(xx,z);
        arch.box('timber',xx,yy+.3,z,5.15,.28,3.6);
        if(i%3===0)for(const side of [-1,1])arch.box('timber',xx,yy+1.1,z+side*1.7,.14,1.8,.14);
      }
    }
  }
  group.add(arch.group());return group;
}

/** Low-vertex distant silhouette prevents holes without paying close-up cost. */
export function frontierHorizon(){
  const geo=new T.PlaneGeometry(15360,15360,192,192).rotateX(-Math.PI/2);
  const p=geo.attributes.position,colors:number[]=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)-3700;
    // Sample the true tile centre, so coarse mountains cannot rise through fine ground.
    const tx=Math.round(x/CHUNK_SIZE)*CHUNK_SIZE,tz=Math.round(z/CHUNK_SIZE)*CHUNK_SIZE;
    const h=terrainHeight(tx,tz);
    p.setXYZ(i,x,h-34,z);colors.push(...paint(tx,tz,h));
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  return new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
}
