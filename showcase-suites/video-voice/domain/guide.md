# 配音与字幕

从用户项目调用套件入口，传入旁白清单与输出目录的绝对路径。已有音频可离线组装。

    node <suite>/domain/unit.mjs voice assemble <manifest> <output>
    node <suite>/domain/unit.mjs voice align <placement.json>

使用原生 TTS 和 ASR 时沿用项目授权及原请求恢复语义。VIDEO_VOICE_CONFIG 指向在用配置，VIDEO_VOICE_RUNTIME 指定获准使用的缓存根目录。默认持久位置为套件 data/private。使用 doctor 查看配置状态，执行合成前核对已提交请求及缓存标识。
