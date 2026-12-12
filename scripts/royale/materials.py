from fetch import *
from pathlib import Path
base=str(Path(__file__).resolve().parents[2]/'client/public/royale')+'/'
def load(n):
 try:
  fs=requests.get('https://api.polyhaven.com/files/'+n,headers={'User-Agent':'Vuyorin/1.0 (fwerkor.com)'},timeout=12).json()
  for key in (['hdri'] if 'hdri' in fs else ['Diffuse','nor_gl']):
   u=fs[key]['1k']['hdr' if key=='hdri' else 'jpg']['url']
   b=get(u,base+n+'-'+key+('.hdr' if key=='hdri' else '.jpg'))
   print(n,key,len(b),flush=True)
 except Exception as e:print(n,str(e)[:130])
with cf.ThreadPoolExecutor(5) as pool:list(pool.map(load,['asphalt_02','concrete_tiles_02','pavement_02','sandstone_blocks_05','kloofendal_48d_partly_cloudy_puresky','grass_path_2','brown_planks_03']))
