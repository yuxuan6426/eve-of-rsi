---
{"okf_version":"0.3","title":"模力方舟算力","description":"按需查阅，离线接口与操作经验。"}
---

# 算力接口索引

核对日期 2026-12-27 · [官方定义](https://api.moark.com/v1/yaml) · SHA-256 3ca472be8af459c0933245a493d5f40347da2b2203ba5320f663e6d38dbe8ddf

统一前缀 https://api.moark.com/v1 。每次仅读当前步骤对应的条目。

- [获取算力型号列表](products.md) GET /compute/specs
- [获取算力镜像列表](images.md) GET /compute/images
- [创建算力实例](create.md) POST /compute/instances
- [查询算力实例列表](list.md) GET /compute/instances
- [实例重启](reboot.md) POST /compute/instances/reboot
- [实例关机](shutdown.md) POST /compute/instances/shutdown
- [实例开机](start.md) POST /compute/instances/start
- [实例销毁](delete.md) POST /compute/instances/delete
- [修改实例密码](change-pass.md) POST /compute/instances/change-pass
- [获取实例 Jupyter Token](get-jupyter-token.md) GET /compute/instances/jupyter-token
- [添加公网端口](add-port.md) POST /compute/instances/ports
- [删除公网端口](del-port.md) DELETE /compute/instances/ports
- [凭据与计费](access.md)
- [SSH 与故障恢复](ssh.md)
- [文件与训练回传](files.md)