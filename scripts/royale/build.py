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
 lots=[]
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
 print('buildings',len(lots))
 write('parcels.json',lots)
if __name__=='__main__':bake()
