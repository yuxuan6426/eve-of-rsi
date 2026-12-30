---
{"type":"method","title":"文件传输"}
---
put 上传本地目录，云盘路径为 /目录名，文档标注 /data/目录名，实测以脚本相对位置为准。只暂存本次授权的文件，不上传凭据或整个项目。get 的路径用云盘路径，输出选新目录。检查 success 文件数和 failed 为零，再核对 SHA-256。训练脚本显式切到自己的目录，写权重、日志、哈希和指标。Git 或上传包的工作路径为 /code/workspace，重要结果按云盘实际挂载路径保存并复核。删除云盘文件可能影响其他开发机，按明确路径和授权清理。参考 https://discovery.intern-ai.org.cn/docs/workbench/cloud

实际 cloud_disk 任务 7883 中 /data/inkcpu1227a/train.py 报文件不存在，尽管 CLI 可从 /inkcpu1227a 成功下载。优先相对脚本路径。CLI 下载目录到新目录时保留输入目录名，下载单文件则直接放在输出目录下。
