import unittest
from unittest.mock import patch
import ink
class Test(unittest.TestCase):
    def test_wait(self):
        with patch.object(ink,'call',side_effect=[dict(status='pending'),dict(status='finished')]),patch.object(ink.time,'sleep'):
            self.assertEqual(ink.main('wait','42','60')['status'],'finished')
    def test_log(self):
        from types import SimpleNamespace
        result=SimpleNamespace(stdout=bytes([10]).join([b'{"content":"a"}',b'{"content":"b"}']),returncode=0)
        with patch.object(ink,'digest',return_value=ink.expected),patch.object(ink.subprocess,'run',return_value=result):
            self.assertEqual(ink.call('training','log','--id','1')['lines'],['a','b'])
    def test_name(self):
        with self.assertRaises(RuntimeError):ink.validate('../bad')
    def test_unique(self):
        with patch.object(ink,'lookup',return_value=[{}]),self.assertRaises(RuntimeError):
            ink.submit('testabc','11','13','120','run')
    def test_duration(self):
        with self.assertRaises(RuntimeError):ink.submit('testabc','11','13','1','run')
    def test_submit(self):
        with patch.object(ink,'lookup',side_effect=[[],[{'id':20}]]),patch.object(ink,'call',side_effect=[dict(resources=[dict(id=11,mirrors=[dict(id=13)],calc_point_per_hour=23)]),dict(file_paths=['/testabc/train.py']),dict(created=True)]) as c:
            self.assertEqual(ink.submit('testabc','11','13','120','run')['id'],20)
            self.assertEqual(c.call_count,3)
    def test_invalid_pair(self):
        with patch.object(ink,'lookup',return_value=[]),patch.object(ink,'call',return_value=dict(resources=[])),self.assertRaises(RuntimeError):
            ink.submit('testabc','11','15','120','run')
unittest.main()
