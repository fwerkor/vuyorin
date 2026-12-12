from plan import *
from shapely import affinity as af
from pathlib import Path
import gzip
out=Path(__file__).resolve().parents[2]/'client/public/royale'
out.mkdir(parents=True,exist_ok=True)
src=out.parents[2]/'shared'
DX,DZ=-24,-158
bounds=sh.box(-1045,-1300,1045,-89)
hotel=sh.box(-55,-200,113,-80)
def write(name,data):open(src/name,'w').write(json.dumps(data,separators=(',',':')))
def parts(p):
 for a in sh.get_parts(p):
  if isinstance(a,sh.Polygon) and a.area>.8:yield a
def ring(p):return np.round(np.array(p.coords)[:-1].flatten(),1).tolist()
def bake():
 lots=[];atlas=[];count=0;regions={}
 for filename,i,p,y,Y,g in buildings():
  p=af.translate(p,DX,DZ)
  if not bounds.covers(p) or hotel.intersects(p) or p.area<6 or Y-y<1.7:continue
  # Keep the bays of the waterfront and clear the arrival boulevard.
  if p.bounds[3]>-130 and p.centroid.x>210:continue
  roofs=[];images=[]
  for v,f,uv,im in g:
   if not len(f):continue
   pos=v[f][:,:,[0,2]]+[DX,DZ]
   poly=sh.polygons(pos)
   roofs.extend(poly[sh.area(poly)>.08])
   if im:images.append(im)
  if not roofs:continue
  outline=sh.union_all(roofs,grid_size=.1).buffer(.22).buffer(-.22).simplify(.28)
  rings=[ring(a.exterior) for a in parts(outline) if a.area>4]
  if not rings:continue
  key=int(filename.split('data')[1].split('.')[0])
  if not images:key=-1
  lots.append([key,round(Y-y,1),rings])
  if key<0:continue
  count+=1
  group=regions.setdefault(key,defaultdict(list))
  for v,f,uv,im in g:
   if not len(f):continue
   pts=v[f.flatten()]+[DX,3.49-y,DZ]
   # Local coordinates at 4 cm precision, preserving the glTF texture origin.
   coords=np.round(pts*25).astype('<i2')
   attrs=np.zeros((len(pts),5),dtype='<i2')
   attrs[:,:3]=coords
   if im:attrs[:,3:]=np.clip(np.round(uv[f.flatten()]*32000),0,32000).astype('<i2')
   group[im].append(attrs)
 print('buildings',len(lots),'textured',count,'regions',len(regions),flush=True)
 write('parcels.json',lots)
 for key,group in sorted(regions.items()):
  blob=bytearray();bbox=[]
  for im,arrays in group.items():
   a=np.concatenate(arrays)
   if im:
    img=Image.open(io.BytesIO(im));img.thumbnail((2048,2048));dest=io.BytesIO()
    img.save(dest,format='WEBP',quality=88,method=3);im=dest.getvalue()
   else:im=b''
   bbox.extend([a[:,:3].min(0),a[:,:3].max(0)])
   blob+=struct.pack('<II',len(a),len(im))+a.tobytes()+im
   if len(blob)%2:blob+=b'\0'
  raw=gzip.compress(blob,compresslevel=4,mtime=0)
  open(out/(str(key)+'.vyr'),'wb').write(raw)
  a=np.array(bbox)/25
  atlas.append([key,*np.round(a.min(0)[[0,2]],1),*np.round(a.max(0)[[0,2]],1)])
 write('regions.json',atlas)
if __name__=='__main__':bake()
