---
{"type":"method","title":"SSH 调度与恢复"}
---
# 连接与故障定位

按 ID 查 pending → running，再等 SSH 可连接。实测首次拉镜像可能超过两分钟。取 ssh_props.ssh_host、ssh_port、ssh_user，使用创建时随机密码。首次信任主机密钥，本机记录后复用；指纹变化时先核实实例和主机，不自动删除记录。命令走 bash -lc，使用 python3 -u 实时输出。mx-smi 查看设备，PyTorch 在 MACA 下仍用 cuda:0。实测 C550 将两个全 1 的 256 阶矩阵相乘后求和为 16777216。

create 响应丢失先 list 对照创建前 ID、时间和规格。标为 False 的实例没有本机密码记录，不能猜测归属或盲目重建。确认归属后按 shutdown 条目调用官方 API，或从控制台关停。exec 超时可能仍有进程，先查 ps 和日志，避免重复提交。若任务中断，list 查状态，再 stop 精确 ID 并复查。start 后重查连接信息；已知主机指纹不匹配先核实。工作目录使用系统盘的持久位置保存分步任务，启动后核实路径；/tmp 仅用于临时作业。

[容器使用](https://moark.com/docs/compute/container) · [SSH 隧道](https://moark.com/docs/compute/deploy/ssh_tunnel)
