---
{"type":"method","title":"凭据与计费"}
---
# 无浏览器认证和成本

优先读取进程 MOARK_API_KEY，未继承则读取 HKCU Environment。新设用户变量后旧宿主可能看不到，内置回退无需重启。只对 https://api.moark.com/v1/compute/ 发送 Bearer 认证，不跟随跳转。HTTP 401 核对密钥有效性，403 查算力权限。禁止输出密钥、实例全量 JSON、Jupyter 令牌，禁止把平台密钥传到容器。容器 SSH 密码由客户端随机生成，在本机 LocalAppData/moark-compute 下由 Windows DPAPI 当前用户保护，跨宿主复用，同一用户同一设备有效。

按量开机按分钟计费、关机暂停，创建校验预冻结一小时费用额度，关机与销毁不同。券是否适用以订单为准。单卡估算为小时价乘开机分钟数除以 60，保留启动、传输和收尾时间。max-rate 限单卡小时价，无法限制总额。短测参考价格 2.50 元/小时，每次以 specs 为准。欠费或存储到期可能删除数据。

[访问令牌及开发接口](https://moark.com/docs/openapi/v1) · [计费](https://moark.com/docs/compute/billing)
