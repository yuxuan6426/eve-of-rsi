# 教学动画的声音制作

先看画面，记录悬念、运动、物理接触、推导、揭晓和收束各自的播放时刻。碰撞声应落在实际接触帧。摩擦声随相对速度衰减。入弧上升可以逐渐提亮，到临界点时留白。在四组实验展开时用小幅声像变化区分方向。只给有教学意义的动作加声音，逐字出现和频繁数值变化不必反复提示。受力箭头、时间压缩等属于视觉强调，合成声用于提示，不作为实测证据。

## 本地配乐优先

先按真实接触帧校准 PLAN，再按配乐契约（可通过 `music-production` 套件公开入口查阅按镜头配乐规范）写 BRIEF。用绝对路径调用以下命令，目录须为新路径。

    node <suite>/domain/cli.mjs score silent.mp4 plan.json screening --brief brief.json
    node <suite>/domain/cli.mjs score silent.mp4 plan.json revision --score edited-score.json
    node <suite>/domain/cli.mjs score silent.mp4 plan.json licensed --music input.wav
    node <suite>/domain/cli.mjs score silent.mp4 plan.json requested --provider sound --music sound.wav

前两种调用受信任的本地套件，可用 --studio 或 PHYSANIM_MUSIC_ROOT 指定套件根，--config 指定受信任的本机工具配置。只从 CLI 传入执行路径，禁止从题目或乐谱加载代码。后两种直接接收已授权 WAV。sound 表示宿主已按用户请求通过 Sound 生成并交付 WAV，命令只记录来源。没有自动联网回退。输出 source.json、mix/lesson.mp4 和混音回执，本地还保留 studio/score.json、studio/render 下的 MIDI、分轨和母带。重新混音直接用已生成的 master.wav，保留原始乐谱与来源回执。

## 从画面到混音

在项目目录设置 S 为实际套件根。使用新路径以保护已有结果。支持 Node 24 和 FFmpeg、FFprobe。沿用 PHYSANIM_FFMPEG、PHYSANIM_FFPROBE。音效合成和混音不需要 Python、NumPy、DAW、音色库或本地扩展。仅新增配乐创作涉及宿主的音乐能力。

~~~bash
P="$S/domain/cli.mjs"
node "$P" soundplan lesson.json sound.json --module trusted.mjs
node "$P" mix silent.mp4 sound.json screening --music score.wav
node "$P" verify-sound screening/lesson.mp4 silent.mp4
~~~

内置题型省略 --module。只加载自己编写或已核实可信的脚本。底片须为静音轨缺省的恒定整数帧率 H.264 MP4，0.4 至 600 秒。配乐使用合法可用的原创或用户提供的 WAV，先整理成实际片长，长度允许 25 ms 的编码误差。其他格式可先用 FFmpeg 转为双声道 48 kHz PCM WAV。保留原件及生成服务返回的配套文件。

按片长创作独立的无歌词器乐。向音乐工具描述运动段、推理留白、答案出现和尾奏的秒数，尽量用中频清晰、教室扬声器能分辨的音色。不要把题目原件、隐私或凭据提交给音乐工具。只要试音效时显式使用 --effects-only。用户要求完整配乐时，不把只有动效的试听件称为完整配乐版。

## 校准时间表

soundplan 只从分镜事件生成初稿。分镜是章节起点，可能早于碰撞。按实际画面修订 at 和 length，用播放秒数，不用被压缩的物理秒数。索引从第 0 帧开始。改动速度、剪辑顺序或时长后回看再对点。已有视频也可直接手写 JSON。

~~~json
{
  "version": 1, "duration": 10, "fps": 60, "target": -18, "seed": 14,
  "cues": [
    {"at": 0.5, "type": "sweep", "length": 1.6, "db": -27, "pan": -0.5, "to": 0},
    {"at": 2.1, "type": "impact", "length": 0.5, "db": -11, "pan": 0},
    {"at": 2.2, "type": "slide", "length": 4, "db": -26, "to": 0.4},
    {"at": 7.8, "type": "glass", "length": 1.5, "db": -24, "hz": 698}
  ],
  "ducks": [{"from": 7.4, "to": 9.2, "db": -3}]
}
~~~

| type | 适用动作 |
|---|---|
| tick、stop | 释放、锁定、切点停止 |
| impact | 短促的接触、碰撞与衰减 |
| sweep、rise | 扫过、运镜、升高 |
| slide、roll | 粗糙面相对滑动、小车滚动 |
| glass | 临界事件、结果揭晓和收尾 |

单个动效 0.005 至 60 秒，db 为峰值增益 −60 至 −6 dB，pan 和 to 为起止声像 −1 至 1。hz 调节敲击或共振频率。ducks 降低推导区间的配乐，窗口前后平滑过渡，重叠时取更深的一档。target 为 −26 至 −14 LUFS，默认 −18，受真峰值余量限制，实际值以输出为准。输出含 plan.json、effects.wav、music.wav（配乐模式）、premix.wav、master.wav、lesson.mp4 和 sound.json。保留输入原件以便修改。低电平、静音、过长及编码真峰值过高时先检查分轨和时间表。

若已有完整动效 WAV，可添加 --effects foley.wav 并把 cues 设为空数组。若已有认可母带，直接使用 dub。封装时复制视频流，以 AAC 48 kHz 立体声写入。verify-sound 检查音画起点、时长、帧数、编码、实际响度、真峰值和完整解码，提供底片时比对视频流摘要。还要试听开头、碰撞、讲解留白、最响段及结尾，检查单声道兼容性。声音验证通过不等于已确认教学效果。

## 复现与接续

~~~bash
node "$P" dub silent.mp4 master.wav new.mp4
node "$P" soundpack silent.mp4 master.wav sound-task.json
node "$S/asc.mjs" plan --project . --task sound-review --input sound-task.json --output review.mp4 --goal "核验批准母带与画面的同步"
node "$S/asc.mjs" run --project . --task sound-review --until solve
node "$S/asc.mjs" resume --project . --task sound-review
node "$P" verify-sound review.mp4 silent.mp4
~~~

soundpack 在项目内把底片和已定稿的 WAV 母带内嵌到一个带校验值的 ASC 输入，接收端不需要原机路径。两文件总计须小于约 24 MiB，以适配 ASC 的 32 MiB JSON 输入上限。更大项目保留两个文件并用 dub 封装。声音任务的 normalize、solve 分别检查结构并重新验证媒体指纹，render 执行封装、测量和视频流比对。不会在续跑时重新生成配乐。验收比较解码内容或音视频流，容器元数据和不同编码器版本可能改变整个 MP4 的 SHA-256。

MCP stdio 提供 physanim_soundplan、physanim_mix 和 physanim_verify_sound。混音传入 video、music、plan、output，文件名相对启动时的项目根，plan 为对象，output 是新目录。MCP 不加载自编脚本，跨项目路径会被拒绝。
