# 工程与创作接口

下文用 pa 指代 node "$S/domain/cli.mjs"。在项目目录中可先定义以下 Bash 函数。

~~~bash
pa() { node "$S/domain/cli.mjs" "$@"; }
pa init interference wave.json
pa render wave.json wave.html
pa render wave.json wave.mp4 --set '{"order":2}' --size 1080x1920 --duration 10 --fps 60
pa bundle wave.json class-set --formats html,png,csv,srt,json
pa verify class-set
~~~

## 工程

version 为 1，kind 决定求解器，params 存放物理参数。width、height 为偶数像素，fps 为整数，duration 为视频秒数，at 是静帧与播放器起始位置的归一化比例。title 为播放器标题。predict 影响画面，数据导出仍为教师答案。sources 数组每项包含 name、role，可附原件 sha256 和 note。内置默认值、边界和未知字段检查统一在 core.mjs 和各模型 solve。完整例子见 examples。

| init 名 | 模型及参数 | 教学用法 |
|---|---|---|
| helix | B 特斯拉、E 伏每米、qm 库每千克、ratio 平行与垂直速率比、L 靶距米 | 正粒子，E 沿 +y，B 沿 +z，选速后匀强磁场。理想边界，经典近似，0.01 至 40 圈。solve 加 --matlab 复核 |
| motion | radius、traces、shade、zoom、lengths 六段相对时长 | 立方体、圆、正弦、抛物线、椭圆、棱锥。变形用于关联不同构造 |
| interference | wavelength、d、L 均为米，order 为负三至三的半整数或整数 | 同相等振幅双点源，相位差取真实路径差，波纹和纵横比例为示意 |
| pendulum | length 米、g、theta0 弧度、omega0 弧度每秒、seconds、data | 非线性单摆，RK4 与算术几何平均周期。实测可用非均匀时间戳 |
| optics | n1、n2、start、end，角度为度 | 从法线量角，折射角 CSV 值 −1 表示全反射 |
| rotor | 二进制 STL 嵌入 mesh，omega 弧度每秒、mark 半径比例、seconds | 毫米制，转轴通过原点沿 Z，按规定角速度展示参考点。适合轴对称刚体，三角形深度排序近似遮挡 |
| projectile | kind 为 construction，constants 含 h、g、v | 使用几何表达式构建平抛，支持矢量图与透明底 |
| sequence | clips 含 scene 完整子工程、label、seconds、from、to | 依 seconds 权重分配外层总时长。from/to 为本段的归一化进出点，相同即停帧，逆序即回放。一层嵌套 |

几何、螺旋、波动与单摆沿原生构图等比适配。横版授课应使用 proof 复核留白。输出单文件 HTML 可跳转事件、逐帧与全屏。参数探究控件支持 helix、motion、pendulum、interference、optics、rotor，重算后可另存 JSON。预测选项依模型隐藏结论或先停下，交互页内含计算结果。成套交付的 proof.png 用于审片，manifest.json 记录版本与指纹。CSV、JSON、SRT 分别为样本、答案摘要和分镜提示，SRT 时间取展示时钟。

## 输入与变式

~~~bash
pa ingest problem.pdf input-pages
pa ingest reference.mp4 input-shots
pa import observations.csv pendulum.json
pa track clip.mp4 measured tracking.json
pa import measured/observations.csv measured.json
pa import disk.stl rotor.json
pa vary ion.json variants --key ratio --values 0.5625,0.75,1.125 --formats html,png,json
pa render ion.json ask.mp4 --predict --duration 4
pa render projectile.json diagram.svg --at 0.6
pa render projectile.json overlay.webm --transparent
~~~

ingest 读取 PDF 前四页图文、OpenXML 正文与单元格、文本、字幕、图片、视频分镜或音频元信息。原件 SHA-256 记录在 manifest。数学对象、复杂版式和视频动作另由宿主根据原材料复核。只把核实过的条件写入工程。

单摆 CSV 第一行为 t,theta 或 t_s,theta_rad，时间递增、向下竖直线右偏为正。可将 JSON 初值作为 import 第三个文件参数。tracking.json 例如 {"pivot":[160,28],"length":1,"color":"#d81017","tolerance":60,"roi":[50,0,260,240],"minArea":12}。转轴像素和摆长为必填。固定机位，方形像素，摆面平行传感器。跟踪使用解码 PTS，缺帧单列，至少 12 个有效帧且覆盖率达 70%，投影半径相对标准差至多 10%。复查 trace.png 和 quality.json，再将原视频、测量、理论曲线分开描述。合成视频设置 synthetic 为 true。输出 residuals.csv，初始角速度默认零，非静止释放须提供实际初值。

三维模型走二进制 STL，输入不超过 40000 个三角面。examples/rotor.sculta 给出构件尺寸，内置 rotor.json 已含实测读回网格，可独立重绘。

## 教学可见性

~~~bash
pa projector lesson.json rear-row --module lesson.mjs --screen 3 --distance 12
~~~

幕宽与正视距离单位为米。普通内置工程省略 --module。preview.html 按原动画重绘，可拖动时间、切换远近、调整幕宽和距离。用直尺量页面红线并填写眼睛到屏幕的实际距离。画面在当前屏幕上的等效宽度为幕宽乘眼屏距离再除以教室座距。超过窗口时会提示缩小。低对比度与失焦是近似压力测试。页面按中心帧播放，最终还需检查编码影片。

新自编场景可用 kit.viewing({mode:"classroom",width:1920,height:1080,screen:3,distance:12})。mode 可选 mobile、desktop、classroom 或 lecture。按设计坐标填写宽高。返回 label、value、formula、result 四级基准字号及 line、vector、radius。按当前信息的重要性选择数值，避免挤入过长公式。调用 measure(ctx,str) 读取实际字形高度、幕面毫米高度和视角分数，contrast("#101010","#ffffff") 计算源色对比度。推荐分开排上下标并测量。旧工程保持原布局，需按观看条件另作适配。

要获得逐帧测量，请让 draw 附加返回 labels 和 lines，使用最终画布像素。labels 的每项含 str、role、ink、sub、contrast、box。ink 和 sub 分别为字形和上下标实际墨迹高度。没有上下标时 sub 取 null。box 为左、上、右、下坐标，role 为 result 的连续出现时长会单独统计。lines 为线宽数组。出入场淡化期间按可见性筛选再登记，记录所用阈值。

visibility.json 给出边界与重叠检查、最长连续结论时长、峰值标签数、最小字形、上下标、线宽和源色对比度。unmeasured 代表没有完整测量数据。measured 表示已登记文字未发现矩形冲突，review 表示要排查。实测数值用于比较，无法代替不同照度下的后排阅读试验。

## 双画幅与空间布局

在项目中运行下列命令。第一个命令可替换为已有的工程。第三个命令仅用于已审阅的自编模块。

~~~bash
pa init optics refraction.json --size 1920x1080
pa pair refraction.json previews --formats png,html
pa pair lesson.json screening --module lesson.mjs --formats mp4,html --samples 4
~~~

pair 对两个尺寸各自求解与绘制，核对答案一致，写入新目录。portrait 为 1080 × 1440，wide 为 1920 × 1080。构图扫描及文件指纹写入 composition.json。默认导出 MP4 和 HTML。init 创建的竖版样例默认 3∶4。指定 --size 1080x1920 可保留窄竖屏。现有工程使用 render 时按原尺寸或显式覆盖值绘制。

在 draw 的第五个参数 kit 中使用 layout(width,height,padding)。所有坐标使用同一个坐标系。默认边距为短边的 5%。矩形格式为左、上、宽、高。先以 fit(points,rect) 取得等比缩放 scale 和屏幕偏移 x、y，主体点集可以采用一段轨迹的所有极值。用 kit.mix 和 kit.ease 平滑过渡到下一镜头。grid(2,2,gap,rect) 给出四格。采用 reserve 标出应当避开的图形，再调用 label 为文字选择避让位置。候选锚点宜在同一镜头保持稳定，移动时需检查是否出现跳动。

~~~js
const layout = kit.layout(canvas.width,canvas.height)
const {x,y,scale} = layout.fit(points)
const visible = points.map(([a,b]) => [x+a*scale,y+b*scale])
layout.reserve("物块",[blockX-24,blockY-24,48,48])
const anchors = layout.wide ? [[1400,290],[440,290]] : [[540,225],[540,1110]]
const [tx,ty] = layout.label("速度",ctx.measureText(label).width,56,anchors)
ctx.textAlign="center"
ctx.textBaseline="middle"
ctx.fillText(label,tx,ty)
return layout.inspect(visible)
~~~

扫描每秒至多 20 次，总计至多 1201 个时刻。inspect 检查登记矩形的越界和重叠，主体宽高占安全区的最大比例低于 0.55 时提示复核，可用第二个参数调整。clear 表示样本通过登记项，review 附首次与最后发现时间，unmeasured 表示模块未完整返回测量值。未登记内容和文字可读性仍需看实际成片。双画幅命令按模块已有布局绘制，旧模型的固定构图需创作者按题调整。

## 连续镜头

工程可设置 samples 为 1、2、4、8 或 16，shutter 为 0 到 360 度。默认 1 次采样、144 度。命令行支持 --samples 8 --shutter 144。仅编码视频和 GIF 时对同一帧曝光窗口内的画面做等权时间平均。使用 1 次或零度时保持原始帧。静帧、分镜和交互页始终按中心时刻绘制。每帧 8 次意味着绘图工作增加，成片帧率不变。仅改变采样不会重写旧片的镜头。避免在硬切处开启大角度曝光，细线高速运动时可降到 90 度。

自编模块可使用第五个参数 draw(canvas,u,model,scene,kit)。kit.t 是当前播放秒数。kit.ease(a,b) 五次缓动，kit.ramp(a,b,rise,fall) 对平滑速度曲线积分，首尾加减速段各占总时长的比例默认为 0.2。两者输出都为 0 到 1，可传最后一个额外时间参数求历史时刻。kit.mix(x,y,k) 线性插值。kit.sample(rows,u,col) 插值等时间隔的数值表，传数字数组时省略 col。碰撞两侧分别取样。kit.camera(ctx,x,y,scale,X,Y) 将世界点映射到画布锚点。先保存画布状态，再设置镜头，恢复后绘制公式。交互与视频共用绘制函数。

~~~js
const phase = kit.ramp(0, scene.duration, 0.12, 0.26)
const x = kit.sample(model.samples, phase, 1)
const zoom = kit.mix(1, 1.8, kit.ease(1, 3))
ctx.save()
kit.camera(ctx, x, 0, zoom, canvas.width / 2, canvas.height / 2)
// 在这里画世界坐标中的轨迹和动点
ctx.restore()
~~~

## 自由创作

construction 的 view 为 [中心横坐标,中心纵坐标,跨度,高度]，y 朝上。物理秒数 seconds 可以是正数或常量表达式。u 为归一化进度，t 为物理秒数。vars 以变量名引用，支持前向引用和循环诊断。表达式用前缀 JSON 数组，允许 +、-、*、/、pow、sqrt、sin、cos、tan、min、max、atan2、hypot、exp、log、abs、mix、smooth、clamp。角度用弧度。layers 按顺序叠加 dot、path、trail、circle、polygon、arrow、text，points 中每一点为两个表达式。circle 取圆心与圆上一点。可设 red、dash、size、from、to、reveal。预测片隐藏 reveal 图层，并在 stop 处暂停。answer 取终态。改动参数时同步复核画幅和标签布局。

复杂新题可把 examples/custom.mjs 复制到项目，自编 solve(params,scene) 与 draw(canvas,u,model,scene)。前者返回可序列化的 params、answer、events、columns、samples，后者在浏览器内独立执行，所需辅助函数在 draw 内声明。事件 time 为 0..1，列名用英文标识符，样本为有限数值二维数组。执行 pa custom trusted.mjs input.json result.mp4。仅运行本次自编或已审阅并明确可信的模块，普通工程与素材只能提供数据。
