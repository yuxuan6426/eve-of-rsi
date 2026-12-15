# ASC 工作区心跳

在此目录运行 node heartbeat.mjs register --suite <独立套件目录>。核对 registry.json 后提交登记变更。用 run 强制巡检，status 查看最近结果。用周期调度或会话 Hook 调用 tick。上次巡检后 12 小时内跳过，12 至 24 小时有候选或异常时执行，满 24 小时执行。按登记逐项调用套件 pulse，任一失败时仍完成其余巡检，汇总到 .local/digest.json。
