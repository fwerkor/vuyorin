import {makeResort} from './resort';
import {Seafront} from './coast';
import {buildCity,cityDistricts} from './metropolis';

import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { clampWorld, SEA_LEVEL, SPAWN, WORLD_LIMIT, terrainHeight } from '../shared/world';
import {LAKE,nearestLandmark} from '../shared/frontier';
import type { PlayerState } from '../shared/protocol';
import { safeAppearance } from '../shared/appearance';
import { createAvatar, disposeAvatar, animateAvatar } from './avatar';
import { remoteBlendFactor } from '../shared/movement-sync';
import { WorldStreamer } from './streamer';
import {coastalArchitectureVisible} from './render-policy';
import {previewParameters,scenicPreviewPositions} from './preview';

function labelSprite(name: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 112;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(9,21,28,.65)'; ctx.fillRect(8, 14, 496, 84);
  ctx.strokeStyle = 'rgba(250,199,112,.9)'; ctx.lineWidth = 3; ctx.strokeRect(8,14,496,84);
  ctx.fillStyle = '#f4eee0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '600 38px sans-serif'; ctx.fillText(name.slice(0, 18), 256, 54, 460);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }));
  spr.scale.set(3.5, .78, 1); spr.position.y = 2.47; return spr;
}
interface Avatar { mesh: THREE.Group; target: THREE.Vector3; yaw: number; outfitKey:string; stableSnapshots:number }
export class GameWorld {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  readonly scene: THREE.Scene;
  private composer: EffectComposer;
  private bloom:UnrealBloomPass;
  private fxaa:FXAAPass;
  private water: THREE.Mesh;
  private waterTime: { value: number };
  private shore:Seafront;
  private sky: Sky;
  private streamer: WorldStreamer;
  private avatars = new Map<string, Avatar>();
  private direction=new THREE.Vector3();
  private target=new THREE.Vector3();
  private delta=new THREE.Vector3();
  private cameraObjects:THREE.Object3D[]=[];
  private sun: THREE.DirectionalLight;

  private elapsed = 0;
  private renderScale=1;
  private tier:'low'|'balanced'|'high'='balanced';
  private qualityCooldown=0;
  private frameTime=16;
  private qualityClock=0;
  private adaptive=true;
  private lastRegion='';
  private regionAnchor={x:0,z:0};
  private regionElement=document.getElementById('region')!;
  private performanceElement=document.getElementById('performance')!;
  private coastal=new THREE.Group();
  private districts:ReturnType<typeof cityDistricts>=[];
  private lastDistrictUpdate=0;
  qualityChange?: (low:boolean)=>void;
  private coastalVisible=true;
  private lake:THREE.Mesh;

  stats(){return {...this.streamer.stats(),drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,pixelRatio:this.renderer.getPixelRatio()};}
  get slowDevice(){return this.softwareRenderer||this.frameTime>55;}
  get lowQuality(){return this.tier==='low';}
  enterWorld(){this.streamer.enter();}
  prepare(time:number){this.streamer.update(this.camera.position.x,this.camera.position.z,time);}
  get previewReady(){const s=this.streamer.stats();return s.loaded>0&&s.waiting===0&&s.loaded===s.target;}
  get loadFailed(){return this.streamer.failedChunks>0;}
  private softwareRenderer=false;
  private shadowLoaded?:number;
  private lastDrawTime=0;
  setQuality(value:string){
    this.adaptive=value==='auto';
    if(value!=='auto')this.tier=value==='low'?'low':value==='high'?'high':'balanced';
    this.applyTier();
    document.getElementById('quality')!.setAttribute('aria-label',`画质：${value==='auto'?'自动':value==='low'?'流畅':value==='high'?'精细':'均衡'}`);
  }
  private applyResolution(){
    // All manual tiers preserve native detail. Performance comes from effects and geometry budgets.
    const ratio=Math.min(devicePixelRatio,2)*this.renderScale;
    this.renderer.setPixelRatio(ratio);this.composer.setPixelRatio(ratio);
    this.composer.setSize(innerWidth,innerHeight);
  }
  private applyTier(){
    // Never silently downgrade the visual pipeline. Explicit LOW is an opt-in
    // budget mode; AUTO keeps the same native-resolution, PBR, shadows and FX.
    this.renderScale=1;
    this.renderer.shadowMap.enabled=true;
    this.bloom.enabled=true;
    this.fxaa.enabled=true;
    this.sun.castShadow=true;
    this.streamer.setQuality(this.tier);
    this.qualityChange?.(false);
    this.applyResolution();
  }

  constructor(canvas: HTMLCanvasElement) {
    if(import.meta.env.DEV)(window as unknown as {__world:GameWorld;__THREE:typeof THREE}).__world=this,
      (window as unknown as {__THREE:typeof THREE}).__THREE=THREE;
    const requestedTier=new URLSearchParams(location.search).get('quality');
    if(requestedTier==='low'||requestedTier==='high'||requestedTier==='balanced')this.tier=requestedTier;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.tier!=='low', powerPreference: 'high-performance', alpha: false });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.info.autoReset=false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = .79;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate=false;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.streamer = new WorldStreamer(this.scene);
    const scenic=scenicPreviewPositions[previewParameters.get('showcase')??''];
    this.streamer.preview(!!scenic);
    if(scenic)this.streamer.previewAt(...scenic);
    this.scene.background = new THREE.Color('#7e9aab');
    this.scene.fog = new THREE.FogExp2('#a9bdc9', .00072);
    this.camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, .08, 12500);
    this.camera.position.set(SPAWN.x, terrainHeight(SPAWN.x, SPAWN.z) + 1.7, SPAWN.z);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(new THREE.HemisphereLight('#a9c8e8', '#443c2b', .82));
    this.scene.add(new THREE.AmbientLight('#9babb6', .09));
    const sun = new THREE.DirectionalLight('#ffdfae', 2.45);
    sun.position.set(-80, 130, -180); sun.target.position.set(0, 0, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -77; sun.shadow.camera.right = 77;
    sun.shadow.camera.top = 77; sun.shadow.camera.bottom = -77;
    sun.shadow.camera.near = 10; sun.shadow.camera.far = 410;
    sun.shadow.bias = -.00013; sun.shadow.normalBias = .02;
    this.scene.add(sun, sun.target); this.sun = sun;
    const sky = new Sky();
    sky.scale.setScalar(10000);
    const uniforms = sky.material.uniforms;
    uniforms.turbidity.value = 4.8;
    uniforms.rayleigh.value = 1.65;
    uniforms.mieCoefficient.value = .0045;
    uniforms.mieDirectionalG.value = .87;
    const sunDir = new THREE.Vector3(.72, .68, .46).normalize();
    uniforms.sunPosition.value.copy(sunDir.multiplyScalar(1200));
    sky.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('void main()',`
        float skyNoise(vec2 p){
          vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
          vec4 n=fract(sin(dot(i,vec2(17.1,91.7))+vec4(0.,17.1,91.7,108.8))*4387.51);
          return mix(mix(n.x,n.y,u.x),mix(n.z,n.w,u.x),u.y);
        }
        void main()`).replace('#include <tonemapping_fragment>',`
        vec3 ray=normalize(vWorldPosition-cameraPosition);
        vec2 cloudUV=ray.xz/max(.045,ray.y)*2.5;
        float v=0.,amp=.52;
        for(int i=0;i<4;i++){v+=amp*skyNoise(cloudUV);cloudUV=mat2(1.65,1.12,-1.12,1.65)*cloudUV;amp*=.54;}
        float clouds=smoothstep(.49,.79,v)*smoothstep(.025,.26,ray.y);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.13,.32,.54),.34*smoothstep(.02,.6,ray.y));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.4,1.42,1.5)*(.45+v),clouds);
        #include <tonemapping_fragment>`);
    };
    this.scene.add(sky); this.sky = sky;

    const wtime = { value: 0 };
    const waterMaterial = new THREE.ShaderMaterial({
      uniforms: { time: wtime, sunDirection: { value: new THREE.Vector3(.72,.68,.46).normalize() }, fogColor: { value: new THREE.Color('#829da8') }, cameraPos: { value: this.camera.position } },
      vertexShader: `
        varying vec3 vWorld; varying vec2 vUv;
        void main() { vUv = uv; vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * world; }`,
      fragmentShader: `
        precision highp float;
        uniform float time; uniform vec3 sunDirection; uniform vec3 fogColor; uniform vec3 cameraPos;
        varying vec3 vWorld; varying vec2 vUv;
        float wave(vec2 p) { return sin(p.x*1.27 + time*1.8)*.42 + sin(p.y*2.1-time*1.17)*.32
            + sin((p.x+p.y)*3.7+time*2.6)*.14; }
        void main() {
          vec2 p = vWorld.xz*.11; float h = wave(p);
          vec2 d = vec2(wave(p+vec2(.04,0.))-h, wave(p+vec2(0.,.04))-h);
          vec3 n = normalize(vec3(-d.x*.9,1.,-d.y*.9));
          vec3 V = normalize(cameraPos-vWorld);
          float fresnel = pow(1.0-max(dot(n,V),0.0), 4.0);
          vec3 refl = mix(vec3(.035,.16,.22),vec3(.24,.46,.55), max(0.,n.y*.28+fresnel*.50));
          float sparkle = pow(max(dot(reflect(-normalize(sunDirection),n),V), 0.), 230.);
          float foam = smoothstep(.63,.78,abs(h))*.14;
          vec3 color = mix(vec3(.018,.095,.12), refl, .30 + fresnel*.4) + vec3(1.0,.68,.38)*sparkle*1.8 + foam*.28;
          float dist = length(cameraPos-vWorld);
          color = mix(color,fogColor,1.-exp(-dist*.0026));
          gl_FragColor = vec4(color,1.);
        }`,
      side: THREE.DoubleSide, depthWrite: true
    });
    this.waterTime = wtime;
    // Explicit world coordinates avoid confusing PlaneGeometry's local Y with
    // world Z. Cover the entire southern sea, including the far shoreline.
    const seaGeometry=new THREE.BufferGeometry();
    seaGeometry.setAttribute('position',new THREE.Float32BufferAttribute([
      -WORLD_LIMIT,SEA_LEVEL+.025,-2400, WORLD_LIMIT,SEA_LEVEL+.025,-2400,
      WORLD_LIMIT,SEA_LEVEL+.025,WORLD_LIMIT, -WORLD_LIMIT,SEA_LEVEL+.025,WORLD_LIMIT,
    ],3));
    seaGeometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
    seaGeometry.setIndex([0,1,2,0,2,3]);seaGeometry.computeVertexNormals();
    const water = new THREE.Mesh(seaGeometry, waterMaterial);
    water.position.set(0,0,0);
    water.frustumCulled = false; this.scene.add(water); this.water = water;
    // Inland/high terrain occludes the water naturally; no hidden Z limit.
    const lake=new THREE.Mesh(new THREE.CircleGeometry(1,128),waterMaterial);
    lake.rotation.x=-Math.PI/2;lake.scale.set(LAKE.rx,LAKE.rz,1);
    // CircleGeometry uses local XY; after the -90deg rotation, local Y maps to world -Z.
    lake.material=waterMaterial;
    lake.position.set(LAKE.x,LAKE.y,LAKE.z);this.scene.add(lake);this.lake=lake;
    this.coastal.name='azure-coast';this.scene.add(this.coastal);
    this.districts=cityDistricts(buildCity(this.coastal));
    this.coastal.add(makeResort(this.waterTime));
    const pmrem=new THREE.PMREMGenerator(this.renderer);
    const environment=new THREE.Scene();
    environment.add(sky.clone());
    this.scene.environment=pmrem.fromScene(environment,.035,.1,4000).texture;
    this.scene.environmentIntensity=.32;
    pmrem.dispose();
    this.shore=new Seafront(this.coastal);
    const gl=this.renderer.getContext() as WebGL2RenderingContext;
    const hdr=!!gl.getExtension('EXT_color_buffer_float');
    const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES) as Int32Array;
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    const glRenderer=debug?String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)):'';
    this.softwareRenderer=/swiftshader|llvmpipe|software/i.test(glRenderer);

    const target=new THREE.WebGLRenderTarget(innerWidth,innerHeight,{
      type:hdr?THREE.HalfFloatType:THREE.UnsignedByteType,
      samples:this.tier==='low'?0:Math.max(0,...Array.from(samples).filter(n=>n<=4))
    });
    this.composer=new EffectComposer(this.renderer,target);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.addPass(new RenderPass(this.scene,this.camera));
    this.bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .15, .42, .93);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.fxaa=new FXAAPass();this.composer.addPass(this.fxaa);
    this.applyTier();
    window.addEventListener('resize', () => this.resize());
  }
  hasInteractionTarget(x:number,y:number,z:number):boolean {
    // Reticle is contextual: other players are the only nearby potential target in v0.1.
    this.camera.updateMatrixWorld();
    const direction=this.direction;
    this.camera.getWorldDirection(direction);
    const target=this.target;
    for(const avatar of this.avatars.values()){
      target.copy(avatar.mesh.position).add(this.delta.set(0,1.55,0));
      const delta=this.delta.copy(target).sub(this.camera.position);
      const d=delta.length();
      if(d<3.8 && d>0.2 && delta.normalize().dot(direction)>.9)return true;
    }
    return false;
  }
  syncPlayers(players:PlayerState[], selfId:string){
    const seen=new Set<string>();
    for(const p of players) {
      if(p.id===selfId)continue;
      seen.add(p.id);
      let avatar=this.avatars.get(p.id);
      const appearance=safeAppearance(p.appearance);
      const outfitKey=JSON.stringify(appearance);
      if(avatar && avatar.outfitKey!==outfitKey){
        this.scene.remove(avatar.mesh);disposeAvatar(avatar.mesh);this.avatars.delete(p.id);
        avatar=undefined;
      }
      if(!avatar){
        const mesh=createAvatar(appearance);
        mesh.add(labelSprite(p.name));
        mesh.position.set(p.x,p.y-1.7,p.z);mesh.rotation.y=p.yaw;
        this.scene.add(mesh);avatar={mesh,target:new THREE.Vector3(p.x,p.y-1.7,p.z),yaw:p.yaw,outfitKey,stableSnapshots:0};this.avatars.set(p.id,avatar);
      }
      const stable=avatar.target.distanceToSquared(this.delta.set(p.x,p.y-1.7,p.z))<1e-8;
      avatar.stableSnapshots=stable?avatar.stableSnapshots+1:0;
      avatar.target.set(p.x,p.y-1.7,p.z);
      avatar.yaw=p.yaw;
    }
    for(const [id,a] of this.avatars) if(!seen.has(id)){
      this.scene.remove(a.mesh);
      disposeAvatar(a.mesh);
      this.avatars.delete(id);
    }
  }
  setView(x:number,y:number,z:number,yaw:number,pitch:number){
    this.camera.position.set(clampWorld(x),y,clampWorld(z));
    this.camera.rotation.set(pitch,yaw,0,'YXZ');
  }
  cameraClearance(origin:THREE.Vector3,direction:THREE.Vector3,maxDistance:number):number{
    this.camera.updateMatrixWorld();
    const ray=new THREE.Raycaster(origin,direction,.18,maxDistance);
    const objects=this.cameraObjects;
    objects.length=0;objects.push(this.coastal,...this.streamer.visibleGroups());
    const hit=ray.intersectObjects(objects,true).find(h=>{
      const object=h.object as THREE.Mesh;
      const material=object.material as THREE.Material;
      const foliage=object instanceof THREE.InstancedMesh&&!(object.geometry instanceof THREE.BoxGeometry);
      return h.distance>.3&&!foliage&&!material.transparent;
    });
    return hit?Math.max(.8,hit.distance-.32):maxDistance;
  }
  render(dt:number) {
    this.shore.update(this.elapsed);
    this.elapsed+=dt; this.waterTime.value=this.elapsed;
    const now=performance.now(),drawInterval=this.lastDrawTime?now-this.lastDrawTime:16;
    this.lastDrawTime=now;
    this.frameTime=this.frameTime*.72+Math.min(drawInterval,1500)*.28;
    this.qualityClock+=dt;
    if(this.qualityClock>2){
      this.qualityClock=0;
      this.performanceElement.textContent=`${Math.round(1000/Math.max(1,this.frameTime))} FPS · ${Math.round(this.renderer.getPixelRatio()*100)}% 渲染`;
    }
    this.qualityCooldown+=dt;
    if(this.adaptive&&this.qualityCooldown>5){
      this.qualityCooldown=0;
      const next=this.frameTime>42?(this.tier==='high'?'balanced':'low'):
        this.frameTime<19?(this.tier==='low'?'balanced':'high'):this.tier;
      if(next!==this.tier){this.tier=next;this.applyTier();}
    }
    const x=this.camera.position.x,z=this.camera.position.z;
    const region=z< -1900?(this.lastRegion&&Math.hypot(x-this.regionAnchor.x,z-this.regionAnchor.z)<90?this.lastRegion:nearestLandmark(x,z).site.name):'雾曜海岸城';
    if(region!==this.lastRegion){this.lastRegion=region;this.regionElement.textContent=region;this.regionAnchor={x,z};}
    const coast=coastalArchitectureVisible(x,z,z< -1900);
    if(coast!==this.coastalVisible){this.coastalVisible=coast;this.coastal.visible=coast;}
    if(now-this.lastDistrictUpdate>350){
      this.lastDistrictUpdate=now;
      const near=this.tier==='low'?390:this.tier==='balanced'?950:1450;
      for(const district of this.districts){
        const distance=Math.hypot(x-district.center.x,z-district.center.z);
        district.detail.visible=distance<near;
        district.simple.visible=distance>=near&&distance<2300;
      }
    }
    if(this.coastalVisible)this.shore.update(this.elapsed);
    this.lake.visible=Math.hypot(x-LAKE.x,z-LAKE.z)<2300;
    // Keep the shadow camera fixed between refreshes to avoid sliding shadows.
    const loaded=this.streamer.stats().loaded;
    // Shadow cascades stay fixed for a whole neighbourhood. Loading one tile
    // or walking eight metres must not redraw the complete shadow map.
    const key=this.tier==='low'?'off':Math.floor(x/96)+','+Math.floor(z/96)+','+(this.shadowLoaded??-1);
    if(this.sun.userData.shadowKey!==key&&this.tier!=='low'){
      this.sun.userData.shadowKey=key;this.shadowLoaded=loaded;
      this.renderer.shadowMap.needsUpdate=true;
      this.sun.position.set(x+144,136,z+92);
      this.sun.target.position.set(x,0,z);this.sun.target.updateMatrixWorld();
    }
    this.sky.position.set(x,this.camera.position.y*.15,z);
    for(const a of this.avatars.values()){
      const distance=a.mesh.position.distanceTo(a.target);
      a.mesh.position.lerp(a.target,remoteBlendFactor(distance,dt,a.stableSnapshots>0));
      const delta=(a.yaw-a.mesh.rotation.y + Math.PI*3)%(Math.PI*2)-Math.PI;
      a.mesh.rotation.y+=delta*Math.min(1,dt*10);
      animateAvatar(a.mesh,dt,Math.min(12,distance/Math.max(dt,.01)));
    }
    this.renderer.info.reset();
    if(this.tier==='low')this.renderer.setRenderTarget(null),this.renderer.render(this.scene,this.camera);
    else this.composer.render();
  }
  resize(){
    this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth,innerHeight);this.composer.setSize(innerWidth,innerHeight);
  }
}
