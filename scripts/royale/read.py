from download import *
import DracoPy, numpy as np,pyproj,glob
from PIL import Image
import io
crs=pyproj.Transformer.from_crs(4978,4979,always_xy=True)
def read(p):
 a,j,g=glb(p)
 center=j['extensions']['CESIUM_RTC']['center']
 def buf(i):
  v=j['bufferViews'][i];o=v.get('byteOffset',0);return g[o:o+v['byteLength']]
 for primitive in j['meshes'][0]['primitives']:
  attrs=primitive['extensions']['KHR_draco_mesh_compression']
  mesh=DracoPy.decode(buf(attrs['bufferView']))
  ids=mesh.get_attribute_by_unique_id(attrs['attributes']['_BATCHID'])['data'][:,0]
  p=mesh.points.astype(float)
  pts=center+p[:,[0,2,1]]*[1,-1,1]
  lo,la,y=crs.transform(*pts.T)
  x,z=xy(lo,la)
  v=np.array([x,y,z]).T
  uv=mesh.tex_coord
  m=j['materials'][primitive['material']]['pbrMetallicRoughness']
  im=None
  if uv is not None and 'baseColorTexture' in m:
   i=j['textures'][m['baseColorTexture']['index']].get('source',0)
   im=buf(j['images'][i]['bufferView'])
  yield ids,v,mesh.faces,uv,im
