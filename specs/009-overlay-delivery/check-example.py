"""Offline consistency check for the three synthetic examples only."""
import json, math, re
from fractions import Fraction
from pathlib import Path
p=Path(__file__).resolve().parent
def get(s):return json.loads((p/s).read_text(encoding='utf-8-sig'))
def need(ok,label):
 if not ok:raise ValueError(label)
a=get('example.json')
b=get('../010-jianying-layers/layers-example.json')
c=get('../011-revision-relink/delta-example.json')
need(a['projectId']==c['projectId'] and a['cutId']==c['cutId'] and a['revision']==c['baseRevision'],'base')
for doc in (a,b):
 ids=set()
 for u in doc['units']:
  for key in ('program','render'):
   s,e=[math.ceil(Fraction(str(t))*Fraction(*a[key+'Rate'])) for t in u['seconds']]
   need(u[key]=={'in':s,'out':e} and s<e,(key,u['id']))
  need(u['program']['out']<=a['programFrames'],'duration')
  need(u['id'] not in ids,'unit id');ids.add(u['id'])
  need({v['type'] for v in u['layers']}=={'native':{'text'},'hybrid':{'text','media'},'flattened':{'media'}}[u['mode']],'mode')
  for v in u['layers']:
   need(v['id'] not in ids,'layer id');ids.add(v['id'])
   if v['type']=='media':need(v['frames']==e-s and re.fullmatch('[a-f0-9]{64}',v['sha256']),'media')
   else:need(v['sourceField']['cardId'] in u['cardIds'],'text')
need([v['id'] for v in a['units']]==[v['id'] for v in b['units']],'roundtrip')
q,=c['actions'];u,=[v for v in b['units'] if v['id']==q['unitId']]
v,=[v for v in u['layers'] if v['id']==q['layerId']]
need(q['previous']['sha256']==v['sha256']!=q['candidate']['sha256'],'revision')
need(q['source']==[u['program'][key] for key in ('in','out')],'program')
need(not any(x.startswith(u['id']+':') for x in c['protected']),'protected')
print('PASS 009/010/011 synthetic examples only')
