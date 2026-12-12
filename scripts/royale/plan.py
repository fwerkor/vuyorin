from read import *
import shapely as sh
from PIL import ImageDraw
from collections import defaultdict
def buildings():
 for filename in sorted(glob.glob('bldg*.b3dm')):
  groups=defaultdict(list)
  for ids,v,f,uv,im in read(filename):
   for i in np.unique(ids):
    faces=f[ids[f[:,0]]==i]
    groups[int(i)].append((v,faces,uv,im))
  for i,g in groups.items():
   vs=np.concatenate([v[f.flatten()] for v,f,_,_ in g])
   if len(vs)<3:continue
   x,y,z=vs.min(0);X,Y,Z=vs.max(0)
   if X< -1250 or x>1250 or z>480 or Z< -1390:continue
   poly=sh.MultiPoint(vs[:,[0,2]]).convex_hull
   if not isinstance(poly,sh.Polygon):continue
   yield filename,i,poly,y,Y,g
def polypts(poly):return [(x+1200,z+1400) for x,z in poly.exterior.coords]
