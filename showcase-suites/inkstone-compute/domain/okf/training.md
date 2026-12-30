---
{"type":"method","title":"提交和监控"}
---
resources 查询实时配对，禁止根据名称猜 ID。实测 CPU 资源 11 镜像 13，每小时 23 点。A100 资源 15 镜像 15 可见但 entitlement application is pending，未授权时不能运行。昇腾需适配 torch_npu。若用户要求 GPU，不能用 CPU 验收 GPU。确认任务预算及资源约束，时长至少 60 秒。预计点数按小时价乘秒数除 3600，实际看 used_points。submit 固定 cloud_disk，创建只返回 created 和 name，需按唯一名查列表。status 的 pending 为排队，running 为执行，finished 后仍要验收文件，failed 或 stopped 先取日志。等待期间不重复提交。参考 https://discovery.intern-ai.org.cn/docs/workbench/training

2026-12-27 实机 7884 使用资源 11、镜像 13、时长 300 秒、cloud_disk 路径 /inkcpu1227b，启动 python -Bu train.py 成功。先按脚本文件位置切换工作目录，在同目录保存权重和指标。排队数分钟后直接显示 finished，列表运行时长与用量均为 0，日志确认实际跑完 20 步，PyTorch 2.7.1+cpu。不能仅凭运行秒数判定执行情况。镜像标签可能与实际版本不同。
