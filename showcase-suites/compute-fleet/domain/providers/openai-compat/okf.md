# 通用 OpenAI 兼容平台模板 (`openai-compat`)

用于快速对接任意支持 OpenAI Chat Completions 规范的第三方算力平台。推荐通过以下命令为每个新平台创建独立隔离目录（落盘于 `data/providers/<id>/`）：

```bash
node <suite>/domain/cli.mjs onboard \
  --provider my-hackathon-cloud \
  --doc-url https://docs.example.com/api \
  --base-url https://api.example.com/v1 \
  --env-var MY_CLOUD_API_KEY
```

新平台拥有各自独立的 `provider.json`、`okf.md`、`scripts/` 与可选 `adapter.mjs`，不会与其他平台配置混淆。
