# 书生·端砚训练

适用于同一 Windows 用户下能调用终端的宿主。按需阅读 [本地经验索引](okf/index.md)，日常无需 Chrome 或在线文档。先区分训练任务与开发机。通用 ASC plan/run 仅校验 name 和 seconds，实际调度使用 ink.py。用户只查资料时不提交算力任务。

## Git Bash 入口

~~~bash
suite=D:/ASC/suites/inkstone-compute/domain
ink_job() { MSYS2_ARG_CONV_EXCL='*' C:/ProgramData/miniconda3/python.exe -B -X utf8 -u "$suite/ink.py" "$@"; }
ink_job info
# 仅未登录或缓存过期时执行 ink_job auth
ink_job resources
~~~

其他宿主直接用同一 Python 解释器、脚本绝对路径和子命令。认证方式和进程参数可见性见 [认证](okf/auth.md)。绝不在对话中要求用户粘贴凭据。

## 最小训练示例

从项目内执行，先查实时资源、镜像和额度。下例按 CPU 11、镜像 13 演示，submit 会消耗算力点。用户有指定设备时遵循其要求。用新目录暂存输入，确认代码不会读取无关云盘路径。
 
~~~bash
name=ink$(date +%Y%m%d%H%M%S)
mkdir "$name"
cp "$suite/train.py" "$suite/sample.txt" "$name/"
ink_job put "$name"
ink_job submit "$name" 11 13 300 "python -Bu train.py"
ink_job find "$name"
~~~

记录回执 ID。每隔 15 至 30 秒查询，不重发创建。训练期间根据任务要求监控时长与预算。必要时用 ink_job stop 数字ID 后再核实。排队阶段不调用 log。终态按下例回传，先核实 ID 与任务名一致。
 
~~~bash
id=替换为数字ID
ink_job status "$id"
ink_job wait "$id" 600
ink_job log "$id"
ink_job get "/$name" "result-$name"
~~~

用 C:/ProgramData/miniconda3/python.exe -X utf8 "$suite/verify.py" "$name" "result-$name/$name" 校验示例。若 CLI 直接输出文件至目标根，第二个参数改为实际包含 hashes.json 的目录。正式任务替换训练脚本和验收逻辑，云盘来源优先写入脚本所在目录并验证云盘可见性。报告资源、状态、用量、路径、校验结论及剩余云端文件。不自动删除任务或原始文件。
