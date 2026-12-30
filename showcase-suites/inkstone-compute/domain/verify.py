import json,hashlib,sys,math
from pathlib import Path
src,dst=map(Path,sys.argv[1:])
files=['train.py','sample.txt','model.pt','metrics.json']
h=json.loads((dst/'hashes.json').read_text())
for n in files:
    d=hashlib.sha256((dst/n).read_bytes()).hexdigest()
    if h[n]!=d or n in files[:2] and d!=hashlib.sha256((src/n).read_bytes()).hexdigest():sys.exit('mismatch '+n)
m=json.loads((dst/'metrics.json').read_text())
loss=m['loss']
if len(loss)!=20 or not all(map(math.isfinite,loss)) or loss[-1]>=loss[0]:sys.exit('loss failed')
print('SHA256 OK',m['device'],m['torch'],loss[0],loss[-1])
