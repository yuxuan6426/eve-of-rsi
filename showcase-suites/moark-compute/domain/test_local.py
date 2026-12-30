import moark as m, tempfile, shutil, hashlib
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock,patch
def test():
    spec=dict(zone='metax',gpu_model_id=25,gpu_vram=16)
    assert m.select([dict(spec,zone='gitee'),spec])==spec
    assert m.protect(m.protect(b'dummy'),True)==b'dummy'
    with tempfile.TemporaryDirectory() as t:
        root=Path(t)
        src=root/'input'
        src.mkdir()
        (src/'a').write_bytes(b'abc')
        a=SimpleNamespace(src=src,out=root/'out',fetch=['b'],cmd='do',keep=False,timeout=10)
        store={}
        c=MagicMock()
        c.__enter__.return_value=c
        fs=c.open_sftp.return_value.__enter__.return_value
        fs.put.side_effect=lambda p,q:store.update({q:Path(p).read_bytes()})
        fs.rename.side_effect=lambda p,q:store.update({q:store.pop(p)})
        fs.get.side_effect=lambda p,q:Path(q).write_bytes(store[p])
        def shell(c,cmd,*args):
            if cmd.startswith('sha256sum'):return hashlib.sha256(store[cmd.split()[-1]]).hexdigest()
            if cmd.startswith('cd '):store['/tmp/moark-TEST/b']=store['/tmp/moark-TEST/a']*2
        with patch.object(m,'create',return_value='TEST'),patch.object(m,'connect',return_value=c),patch.object(m,'remote',side_effect=shell),patch.object(m,'cleanup') as clean:
            m.job(a)
            assert (a.out/'b').read_bytes()==b'abcabc'
            clean.assert_called_once_with('TEST',True)
            a.out=root/'bad'
            fs.get.side_effect=lambda p,q:Path(q).write_bytes(b'bad')
            try:m.job(a)
            except ValueError as e:assert 'hash mismatch' in str(e)
            else:raise AssertionError()
            clean.assert_called_with('TEST',False)
            assert not (a.out/'verified.json').exists()
            a.out=root/'interrupt'
            fs.put.side_effect=KeyboardInterrupt()
            try:m.job(a)
            except KeyboardInterrupt:pass
            else:raise AssertionError()
            assert clean.call_count==3
            clean.assert_called_with('TEST',False)
if __name__=='__main__':test()
