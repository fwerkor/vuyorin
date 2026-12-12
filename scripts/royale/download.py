from fetch import *
lon,lat=139.696,35.687
def xy(lon1,lat1):
 return (lon1-lon)*90500,(lat-lat1)*110960
def files(tag):
 url=catalog['13104_'+tag]['url']
 root=json.loads(get(url,tag+'.json'))['root']
 for item in walk(root):
  r=list(map(math.degrees,item['boundingVolume']['region'][:4]))
  x,Z=xy(*r[:2]);X,z=xy(*r[2:])
  if x<1150 and X>-1150 and z<190 and Z>-1330:
   yield (urljoin(url,item['uri']),tag+'_'+os.path.basename(item['uri']))
if __name__=='__main__':
 work=list(files('bldg_lod2'))
 print(len(work),flush=True)
 def run(p):
  try:get(*p)
  except:print('failure',p,flush=True)
 with cf.ThreadPoolExecutor(6) as pool:list(pool.map(run,work))
