# 模力方舟容器调度

用户委托云端执行时，未指定机器直接用沐曦 metax C550 16GB 单卡按量 PyTorch，不询问选型。指定型号则按要求匹配。显存不足时在已授权费用范围内优先更大沐曦规格。缺货或价格超限不暗换厂商。仅查资料、估价、封装时不下单。平台密钥仅供本地客户端使用。

先读 [本地索引](okf/index.md)，按需只读一个条目。正常作业无需 Chrome、抓文档或下载 YAML。实时查询规格、镜像、状态。适用于能执行本机命令的任意宿主。用 Git Bash 定义以下函数，避免 MSYS 改写 Linux 绝对路径。其他终端直接使用同一解释器和脚本绝对路径。
 
~~~bash
suite=D:/ASC/suites/moark-compute/domain
moark_job() { MSYS2_ARG_CONV_EXCL='*' C:/ProgramData/miniconda3/python.exe -X utf8 -u "$suite/moark.py" "$@"; }
moark_job specs
moark_job images
moark_job list
~~~

## 一次性作业

从用户项目执行。选未占用的输入输出目录。只放需要传的材料，命令的当前目录就是上传目录。示例会产生费用。
 
~~~bash
mkdir stage
cp "$suite/train.py" "$suite/sample.txt" stage/
moark_job run --src stage --cmd 'python3 -u train.py >train.log 2>&1' --fetch metrics.json train.log model.pt --out results-01 --timeout 600
~~~

run 创建一台，等待 SSH，SFTP 上传并核验，执行后下载指定文件并核验。默认成功后关机并销毁本次临时容器。需要业务验收再销毁用 --keep，完成后只关机。失败尝试关机保留，按回执 ID 定位 /tmp/moark-ID；临时目录可能丢失。--timeout 仅限命令秒数，不是总费用上限。强制杀进程或断网后务必 list 核对。不要自动重放付费创建。结果按 verified.json 和业务内容双重验收。

## 分步操作与长任务

~~~bash
moark_job create
# 用回执 ID 替换下行
id=REPLACE
moark_job exec "$id" --cmd 'mx-smi; mkdir -p /root/job'
moark_job put "$id" stage/train.py /root/job/train.py
moark_job put "$id" stage/sample.txt /root/job/sample.txt
moark_job exec "$id" --cmd 'cd /root/job && { nohup python3 -u train.py >train.log 2>&1 </dev/null & echo $! >pid; }'
moark_job exec "$id" --cmd 'cd /root/job && tail train.log && ls -l'
moark_job get "$id" local/model.pt /root/job/model.pt
moark_job get "$id" local/train.log /root/job/train.log
moark_job get "$id" local/metrics.json /root/job/metrics.json
moark_job stop "$id"
moark_job list
~~~

create 返回 ID 后开始监控，分步模式不自动关机。后台命令返回只表示已提交，定期检查进程和输出，轮询到完成，取回并验证后及时停机。已停机且需继续时 start "$id"。仅确认无需保留数据后 delete "$id" --confirmed。其他规格示例为 create --zone metax --model 25 --vram 32 --max-rate 3.5，依实时结果调整，--image 传完整 ident。避免同时操作同一 ID。

## 维护

本机 Conda base Python 3.14、pwsh 7，依赖见 requirements.txt。移机用 Conda Python 3.14 按锁安装，设置 MOARK_DEPS 指向独立包目录，配置自己的用户变量。仅维护时用 PyYAML 6.0.5 执行 python refresh.py 新候选目录，比较 okf 下各字段与索引，审核后更新套件；不自动覆盖。通用 ASC plan/run 只校验本地作业计划 JSON，实际算力操作用 moark.py。
