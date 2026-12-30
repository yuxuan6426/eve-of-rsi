import os, hashlib
os.chdir(os.path.dirname(os.path.abspath(__file__)))
import torch, json
from torch import nn
from pathlib import Path

torch.manual_seed(42)
text = Path('sample.txt').read_text(encoding='utf8')
vocab = sorted(set(text))
tokens = torch.tensor([vocab.index(c) for c in text] * 4, device='cpu')
batch = tokens.unfold(0, 13, 3)[:32]
x, y = batch[:, :-1], batch[:, 1:]
class TinyLM(nn.Module):
    def __init__(self):
        super().__init__()
        self.emb = nn.Embedding(len(vocab), 32)
        self.pos = nn.Parameter(torch.randn(12,32)*0.02)
        self.block = nn.TransformerEncoderLayer(32, 4, 64, dropout=0., batch_first=True)
        self.out = nn.Linear(32,len(vocab))
    def forward(self,x):
        mask = torch.ones(12,12,device=x.device,dtype=torch.bool).triu(1)
        return self.out(self.block(self.emb(x)+self.pos,src_mask=mask))

model = TinyLM().cpu()
opt = torch.optim.AdamW(model.parameters(),lr=0.01)
losses = []
for step in range(20):
    opt.zero_grad()
    loss = nn.functional.cross_entropy(model(x).flatten(0,1), y.reshape(-1))
    loss.backward()
    opt.step()
    losses.append(loss.item())
    print(step+1,losses[-1],flush=True)
torch.save(dict(weights=model.cpu().state_dict(),vocab=vocab), 'model.pt')
Path('metrics.json').write_text(json.dumps(dict(device=str(x.device),torch=torch.__version__,loss=losses),indent=2))
hashes={n:hashlib.sha256(Path(n).read_bytes()).hexdigest() for n in ['sample.txt','train.py','metrics.json','model.pt']}
Path('hashes.json').write_text(json.dumps(hashes))
print('RESULT',hashes,flush=True)
