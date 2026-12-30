# 成片与混音

首次运行 node asc.mjs pulse。复用 PATH 中带 libass 的 FFmpeg。传入用户项目的原画面、旁白及字幕。

    node <suite>/domain/unit.mjs assemble --project JOB --voice VOICE --music MIX --cues CUES
    node <suite>/domain/unit.mjs mix create --dialogue WAV --cues CUES --output MIX --file MUSIC

原 PowerShell 路径参加兼容测试。使用 --score 时，通过 --root 指定已重建的乐谱运行目录及配置，工具会核对原乐谱引擎的提交和源码指纹。

> 边界说明：生产链路默认交付成片、时间线与剪映草稿计划文件，不自动串联处于开发态隔离（`registry-dev.json`）的 `jianying-draft-collab`。
