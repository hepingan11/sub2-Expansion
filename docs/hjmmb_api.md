

即梦 model 已改用下拉框中的原型号名（含中文）；旧版英文别名需要更新，请直接复制示例中的 model。

**¥1.54 / 本次**　¥0.385 / 秒 · 默认分组
参考图 0–9 张 / 视频最多 3 段 / 音频最多 3 段。 提示词最多 5000 字符。

1 提交 → 取得 id2 每 5–10 秒查询3 completed → 下载

3元视频：seedance2.5 / seedance2.0 / seedance2.0fast / seedance2.0mini，所有已开放时长均为 ¥3/条，当前仅 720p。2.5 固定 30 秒，2.0/fast 可选 5/10/15 秒，mini 可选 5/10 秒；只支持普通参考图，不支持首尾帧、参考视频或参考音频。完成后通过本站 content 接口下载原片；下载中断请恢复原任务，不要重复生成。

## 01 · 创建任务

cURL · Bash / macOS / Linux（Windows 使用 WSL）复制

```
curl --max-time 120 'https://newapi.hjmmb.top/v1/videos' \
  -H "Authorization: Bearer $HJM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
  "model": "S-2.0mini-稳定-线路一",
  "prompt": "一只红色陶瓷水壶放在白色桌面上，镜头缓慢向前推进，柔和棚拍光。",
  "duration_seconds": 4,
  "resolution": "720p",
  "aspect_ratio": "21:9",
  "n": 1
}'
```

纯文生视频不需要参考素材；需要图生视频时按下面说明添加字段。

<details style="box-sizing: border-box; background: none 0% 0% / auto repeat scroll padding-box border-box rgb(255, 255, 255); border: 0.666667px solid rgb(227, 231, 222); border-radius: 8px; margin: 12px 0px; padding: 16px 20px; color: rgb(37, 41, 36); font-family: Inter, &quot;PingFang SC&quot;, &quot;Microsoft YaHei&quot;, system-ui, sans-serif; font-size: 15px; font-style: normal; font-variant-ligatures: normal; font-variant-caps: normal; font-weight: 400; letter-spacing: normal; orphans: 2; text-align: start; text-indent: 0px; text-transform: none; widows: 2; word-spacing: 0px; -webkit-text-stroke-width: 0px; white-space: normal; text-decoration-thickness: initial; text-decoration-style: initial; text-decoration-color: initial;"><summary style="box-sizing: border-box; cursor: pointer; font-weight: 600;">怎么加入参考图片、视频或音频？</summary><div id="video-reference-fields" style="box-sizing: border-box;"><p style="box-sizing: border-box; margin: 10px 0px; font-size: 14px; color: rgb(98, 107, 96);"><code style="box-sizing: border-box; font-family: &quot;Cascadia Code&quot;, Consolas, monospace; font-size: 0.92em; color: rgb(67, 93, 55); background: rgb(239, 242, 235); padding: 2px 5px; border-radius: 4px;">reference_images</code>：最多 9 张图片 URL；<code style="box-sizing: border-box; font-family: &quot;Cascadia Code&quot;, Consolas, monospace; font-size: 0.92em; color: rgb(67, 93, 55); background: rgb(239, 242, 235); padding: 2px 5px; border-radius: 4px;">reference_videos</code>：最多 3 段；<code style="box-sizing: border-box; font-family: &quot;Cascadia Code&quot;, Consolas, monospace; font-size: 0.92em; color: rgb(67, 93, 55); background: rgb(239, 242, 235); padding: 2px 5px; border-radius: 4px;">reference_audios</code>：最多 3 段。不支持的数组不传，支持的数组也不要超过上限。</p><p style="box-sizing: border-box; margin: 10px 0px; font-size: 14px; color: rgb(98, 107, 96);">不传首尾帧字段或可灵 options。视频 / 音频同类素材总时长不得超过 15 秒。 本型号参考数组不接受 Base64/data URL。</p></div><p style="box-sizing: border-box; margin: 10px 0px; font-size: 14px; color: rgb(98, 107, 96);">URL 必须能被公网直接访问，不能要求登录、附加 Cookie 或私有请求头。HTTP 与 HTTPS 均可；无需下游先把 HTTP 转成 HTTPS。不能传本机路径、localhost、blob: 地址。仅明确支持 data URL 的型号可传 Base64 内嵌素材。</p><p style="box-sizing: border-box; margin: 10px 0px; font-size: 14px; color: rgb(98, 107, 96);">素材地址需保持有效直到任务结束。请只提交有权使用的素材；不同型号对人物、音频与素材长度的限制仍然适用。</p></details>

## 02 · 用返回的 id 查询

cURL · Bash / macOS / Linux（Windows 使用 WSL）复制

```
TASK_ID="替换成创建返回的id"
curl --max-time 120 "https://newapi.hjmmb.top/v1/videos/$TASK_ID" \
  -H "Authorization: Bearer $HJM_API_KEY"
```

| status      | 含义 / 下一步                                   |
| ----------- | ----------------------------------------------- |
| queued      | 已接收，正在排队；保留同一个 id。               |
| in_progress | 生成中，继续查询；进度可能长时间不变。          |
| completed   | 已完成，可请求 content 获取视频。               |
| failed      | 失败，查看 error 和任务日志；不要自动重复提交。 |

## 03 · 下载视频

cURL · Bash / macOS / Linux（Windows 使用 WSL）复制

```
TASK_ID="替换成创建返回的id"
curl --fail --location --max-time 180 "https://newapi.hjmmb.top/v1/videos/$TASK_ID/content" \
  -H "Authorization: Bearer $HJM_API_KEY" \
  -o video.mp4
```

提交接口超时不等于任务失败。先查本站任务记录，确认是否已有任务 ID；不要盲目重试 POST 产生重复订单。下载完成请保存到自己的存储，本站任务结果不承诺永久保留。

这些 JSON 示例仅适用于上面列出的新型号。其他历史视频型号请勿只换名称套用；先核对模型广场中该型号的说明。本文不承诺所有型号均已实测生成。