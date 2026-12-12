import os,math,json,requests,struct,concurrent.futures as cf
from urllib.parse import urljoin
catalog={e['id']:e for e in json.load(open(os.path.join(os.path.dirname(__file__),'catalog.json')))['datasets']}
def get(url,f):
 if not os.path.isfile(f):
  for i in range(3):
   try:
    r=requests.get(url,timeout=35);r.raise_for_status();open(f,'wb').write(r.content);break
   except Exception as e:
    if i==2: print(str(e)[:200],flush=True);raise
 return open(f,'rb').read()
def walk(b):
 if 'content' in b and not b.get('children'):yield b['content']
 for c in b.get('children',[]):yield from walk(c)
def glb(p):
 raw=open(p,'rb').read()
 a,b,c,d=struct.unpack_from('<4I',raw,12);offset=28+a+b+c+d
 g=raw[offset:];j=json.loads(g[20:20+struct.unpack_from('<I',g,12)[0]])
 return json.loads(raw[28:28+a]),j,g[28+struct.unpack_from('<I',g,12)[0]:]
