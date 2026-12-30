"""Explicit refresh only. Emit a candidate directory for comparison."""
import datetime, json, hashlib, sys, urllib.request, yaml
from pathlib import Path
url='https://api.moark.com/v1/yaml'
notes={
'products':'按 zone、gpu_model_id 和 gpu_vram 三项匹配。规格存在不保证库存。默认 metax、25、16，单卡。',
'images':'用实时返回的 ident 原样填入 image_ident。PyTorch 镜像包含 MACA，勿按 NVIDIA 环境重装驱动。',
'create':'显式指定 gpu_num 和 instance_count 均为 1。运行前保存旧 ID 集合。成功需逐项检查 success 和 id。超时先查列表，禁止盲目重发付费请求。',
'list':'按创建回执 ID 精确匹配。SSH 从 ssh_props 的 ssh_host、ssh_port、ssh_user 读取。仅输出必要字段，禁止打印整个响应。',
'reboot':'会中断进程。先下载检查点。重启后重新查询 SSH 地址，再验证设备。',
'shutdown':'只操作本任务 ID。轮询 stopped，核对状态后再报告停止计费。关机存储有期限。',
'start':'with_gpu 默认 true。重新开机可能变更连接地址，先核对计费和库存。无卡开机也收费。',
'delete':'不可恢复。核对 ID 与本地结果校验记录。关机后销毁并查列表确认消失。',
'change-pass':'变更会使旧密码失效。不得写进命令行、日志或仓库。手动变更会使本工具的 DPAPI 缓存失效。',
'get-jupyter-token':'仅在需要 Jupyter 时读取。禁止输出令牌或带令牌链接。普通作业走 SSH。',
'add-port':'默认通过 SSH 隧道访问私有服务。用户明确要求公网服务时才添加指定端口，记录映射和回收计划。',
'del-port':'核对目标实例和端口列表，按条检查操作结果，避免影响其他服务。'}
def shape(s):
    out={k:s[k] for k in ('type','format','enum','default','required','$ref') if k in s}
    if 'properties' in s:out['properties']={k:shape(v) for k,v in s['properties'].items()}
    if 'items' in s:out['items']=shape(s['items'])
    return out
if __name__=='__main__':
    dest=Path(sys.argv[1]);dest.mkdir(exist_ok=False)
    raw=Path(sys.argv[2]).read_bytes() if len(sys.argv)>2 else urllib.request.urlopen(url,timeout=30).read()
    doc=yaml.safe_load(raw)
    index=['---','{"okf_version":"0.3","title":"模力方舟算力","description":"按需查阅，离线接口与操作经验。"}','---','','# 算力接口索引','',f'核对日期 {datetime.date.today()} · [官方定义]({url}) · SHA-256 {hashlib.sha256(raw).hexdigest()}','','统一前缀 https://api.moark.com/v1 。每次仅读当前步骤对应的条目。','']
    for path,methods in doc['paths'].items():
        if not path.startswith('/compute/'):continue
        for method,op in methods.items():
            name=op['operationId'].split('.')[-1]
            title=op['summary']
            query={p['name']:dict(required=p.get('required',False),schema=shape(p['schema'])) for p in op.get('parameters',[])}
            def schema(x):return shape(x.get('content',{}).get('application/json',{}).get('schema',{}))
            fields=dict(query=query,body=schema(op.get('requestBody',{})),response=schema(op['responses'].get('200',{})))
            txt=['---',json.dumps(dict(type='method',title=title),ensure_ascii=False),'---','','# '+title,'',method.upper()+' '+path,'',notes[name],'','~~~json',json.dumps(fields,ensure_ascii=False,indent=2),'~~~','',f'[官方定义]({url}) · [返回索引](index.md)']
            (dest/(name+'.md')).write_text(chr(10).join(txt),encoding='utf8')
            index.append(f'- [{title}]({name}.md) {method.upper()} {path}')
    for name,title in [('access','凭据与计费'),('ssh','SSH 与故障恢复'),('files','文件与训练回传')]:
        index.append(f'- [{title}]({name}.md)')
    (dest/'index.md').write_text(chr(10).join(index),encoding='utf8')
