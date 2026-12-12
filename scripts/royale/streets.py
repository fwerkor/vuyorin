from build import *
from scipy.interpolate import CubicSpline
import random
random.seed(301)
lanes=[]
def boulevard(points,width):
 p=np.array(points)
 s=CubicSpline(np.arange(len(p)),p)
 line=sh.LineString(s(np.arange(0,len(p)-.999,.032)))
 lanes.append((line,width))
boulevard([(-1070,-113),(-864,-68),(-592,-93),(-357,-50),(-180,-59),(-80,-51),(28,-46),(155,-52),(394,-75),(520,-34),(718,-42),(900,-91),(1060,-66)],10)
boulevard([(-69,-52),(-65,-120),(-68,-183),(-100,-219)],6)
boulevard([(121,-51),(128,-128),(150,-213),(203,-324)],7)
boulevard([(-620,-85),(-617,-152),(-584,-221),(-612,-321)],6)
boulevard([(524,-34),(562,-120),(594,-181),(693,-225),(738,-327)],6)
boulevard([(861,-83),(838,-157),(812,-283),(883,-425)],6)
boulevard([(0,-1300),(-21,-1255),(-111,-1211)],6)
def strip(s):return s.buffer(0).simplify(.16)
def dump(s):return [[ring(p.exterior)]+[ring(r) for r in p.interiors if sh.Polygon(r).area>1] for p in parts(s)]
def readlots():
 lots=json.load(open(src/'parcels.json'))
 return [sh.Polygon(np.array(r).reshape(-1,2)).buffer(0) for k,h,rs in lots for r in rs]
if __name__=='__main__':
 allroads=[]
 for r in json.load(open('roads.json')):
  p=af.translate(sh.geometry.shape(r['geometry']),DX,DZ)
  if p.intersects(bounds):allroads.append(p.buffer(0))
 print('roads',len(allroads))
 buildings=sh.union_all(readlots(),grid_size=.1)
 obstacles=buildings.buffer(.52,quad_segs=2)
 roads=sh.union_all(allroads,grid_size=.12).intersection(bounds).difference(hotel.buffer(4))
 roads=strip(roads.union(sh.union_all([l.buffer(w) for l,w in lanes])).difference(obstacles))
 # Short turnouts at the ends meet the public parking court and coast.
 roads=roads.union(sh.LineString([(117,-58),(160,-64),(194,-99),(242,-162),(292,-226)]).buffer(6).difference(obstacles))
 roads=strip(roads.buffer(.36,quad_segs=2).buffer(-.36,quad_segs=2))
 walk=strip(roads.buffer(1.9,quad_segs=2))
 paint=strip(roads.buffer(-.38,quad_segs=2)).simplify(.36)
 print('outlines',len(dump(roads)))
 lines=[]
 for n,(line,w) in enumerate(lanes):
  for ofs in ([0,4,-4] if w==10 else [0]):
   a=line.offset_curve(ofs)
   for i in range(0,int(a.length)-4,8):
    e=a.interpolate(i);f=a.interpolate(i+4)
    if not roads.contains(e) or not roads.contains(f):continue
    lines.append([round(e.x,2),round(e.y,2),round(f.x,2),round(f.y,2),int(ofs==0)])
 fixtures=[]
 tree=sh.STRtree(readlots())
 blocked=hotel.buffer(3)
 def place(kind,p,yaw=0):
  if blocked.contains(p) or not p.distance(sh.Point(28,-140))>89:return
  if len(tree.query(p.buffer(2 if kind=='auto' else 1),predicate='intersects')):return
  cell=(math.floor(p.x/4),math.floor(p.y/4))
  if cell in used:return
  used.add(cell);fixtures.append([kind,round(p.x,2),round(p.y,2),round(yaw,4)])
 used=set()
 for p in parts(roads):
  for r in [p.exterior,*p.interiors]:
   if r.length<60:continue
   for i in range(6,int(r.length)-6,14):
    a,b=r.interpolate(i),r.interpolate(i+2)
    t=math.atan2(b.x-a.x,b.y-a.y)
    for sign in [-1,1]:
     point=lambda d:sh.Point(a.x+sign*d*math.cos(t),a.y-sign*d*math.sin(t))
     if not roads.contains(point(4)) or roads.contains(point(-1)):continue
     if random.random()<.22 and roads.contains(point(9)):
      place('auto',point(1.58),t)
     place(('palm' if a.y>-155 else 'tree') if random.random()>.31 else 'light',point(-1.1),t)
 for x,z,r in [(-640,-540,83),(-830,-1138,64),(378,-344,65),(428,-184,55),(-325,-130,39),(840,-318,60),(-715,-158,55)]:
  for _ in range(150):
   p=sh.Point(x+random.uniform(-r,r),z+random.uniform(-r,r))
   if not walk.contains(p): place('tree',p)
 for side in [-1,1]:
  for z in [-62,-75,-88,-100]:fixtures.append(['palm',28+side*14,z,0])
 print('fixtures',len(fixtures))
 write('roads.json',{'lanes':dump(roads),'sidewalk':dump(walk),'mark':dump(paint),'lines':lines,'fixtures':fixtures})
 img=Image.new('RGB',(2200,1400),'#437856');draw=ImageDraw.Draw(img)
 def drawpoly(p,c):
  for a in parts(p):draw.polygon([(x+1100,z+1340) for x,z in a.exterior.coords],fill=c)
 for p in parts(roads):
  drawpoly(p,'#40414d')
  for hole in p.interiors: drawpoly(sh.Polygon(hole),'#bcb9ab')
 drawpoly(buildings,'#74605a');drawpoly(hotel,'#ac5837')
 img.resize((1100,700)).save('royplan.jpg')
