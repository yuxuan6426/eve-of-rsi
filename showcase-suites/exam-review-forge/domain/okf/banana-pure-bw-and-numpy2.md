---
{"type":"method","title":"题库绿底清剿、100% Banana 纯黑白重绘与 NumPy 2.x 避坑","description":"清除深绿底纯文字截屏、精准抠图并 100% 使用 gemini-nano-banana-3 重绘出版级纯黑白物理线稿，杜绝脏图锐化回退与 NumPy 2.x 只读视图崩溃。"}
---

# 题库绿底清剿与 100% Banana 纯黑白重绘规范

## 1. 绿底纯文字截屏先核漏题再彻底清剿
- 老式 Word/PPT 转出的 PDF 客观题库常把整页深绿底（如 `#339967`）文字题存成大图；
- 必须先由 `gpt-6.3-astra` 逐页核查与已入库题库的覆盖关系（确认 `missed_questions == 0`），再解绑并清除全部纯文字绿底图；仅对内嵌真实物理示意图者返回 `bbox_1000: [x0, y0, x1, y1]` 精准裁切，彻底剥离周边题干与答案。

## 2. OpenDev `gemini-nano-banana-3` 实测接口与 NumPy 2.x 避坑
- OpenDev 主/备线路的 `POST /v1/images/edits`（multipart 上传 `image` + `model="gemini-nano-banana-3"`）直接返回高清 `data[0].b64_json`（约 2K 分辨率）；
- **NumPy 2.x 致命坑**：对缩放后的 Pillow Image 做 `np.asarray(img)` 在 NumPy 2.x 中返回**只读视图**，直接就地阈值赋值 `arr[arr >= 242] = 255` 会抛 `assignment destination is read-only`。务必写成 **`np.array(img, dtype=np.uint8, copy=True)`**！

## 3. 废除锐化回退 + 空心几何体与斜体 `ℓ` 约束
- 严禁回退到确定性锐化滤镜（锐化旧扫图与截图残留噪点极脏，纸质打印观感差）；所有物理示意图必须 100% 统一为 `gemini-nano-banana-3` 重绘并做 `gpt-6.3-astra` 原图 vs 重绘图双图质检（最多 4 轮定向反馈）；
- 对易混图形主动加显式提示：
  - 球体/圆环等必须明确强调 **HOLLOW WHITE-FILLED circles with thin crisp black outlines ONLY（空心白底细黑轮廓，严禁填成实心黑）**；
  - 长度变量 `l` 明确要求带弯钩斜体 `ℓ`，避免被绘成数字 `1`；
  - 手机拍页含教材正文旁字时，先紧裁纯图框再送 Banana 重绘，完成后统一做拼图目视抽检。
