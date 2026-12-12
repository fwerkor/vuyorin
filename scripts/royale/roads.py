from download import *
import mercantile,mapbox_vector_tile,gzip
def readroad(tag='tran_lod1'):
 tiles=list(mercantile.tiles(lon-.014,lat-.002,lon+.014,lat+.013,16))
 def run(t):
  url=catalog['13104_'+tag]['url'].format(x=t.x,y=t.y,z=t.z)
  try:return get(url,tag+str(t.x)+'_'+str(t.y)+'.mvt')
  except:return None
 with cf.ThreadPoolExecutor(5) as pool:
  for t,d in zip(tiles,pool.map(run,tiles)):
   if not d:continue
   if d[:2]==b'\x1f\x8b':d=gzip.decompress(d)
   w,s,e,n=mercantile.bounds(t)
   def fn(x,y):return xy(w+x/65536*(e-w),s+y/65536*(n-s))
   m=mapbox_vector_tile.decode(d,default_options={'transformer':fn})
   yield from m['Road']['features']
if __name__=='__main__':
 a=list(readroad());print(len(a),str(a[:1])[:520]);json.dump(a,open('roads.json','w'))
