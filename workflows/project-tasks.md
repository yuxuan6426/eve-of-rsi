# 从项目调用和接续

单输入任务从真实项目目录调用所属套件。项目的 `.asc/tasks/<任务>/task.json` 记录输入、阶段成果、套件版本、规则和环境指纹。

```powershell
node <ASC_WORKSPACE>/suites/no-negative-echo/asc.mjs plan --project . --task copy-review --goal "核对交付稿中的指定词" --input review-input.json --output review-report.json
node <ASC_WORKSPACE>/suites/no-negative-echo/asc.mjs run --project . --task copy-review --until scan
node <ASC_WORKSPACE>/suites/no-negative-echo/asc.mjs status --project . --task copy-review
node <ASC_WORKSPACE>/suites/no-negative-echo/asc.mjs resume --project . --task copy-review
```

领域多文件任务使用该套件已经验证的目录、清单、工具及输出约定。跨宿主接续从项目检查点开始，复核输入和成果指纹，并按记录恢复工具版本。下游工具使用项目记录中已验收的交付文件和版本。历史外部请求先核对供应商回执和状态后再决定是否重试。
