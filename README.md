# 唇语心声 · LipVoice CN

**专为呼吸机与卧床失声患者设计的中文普通话实时唇语翻译与语音播报 Web 应用**  
*Real-time Mandarin Chinese lip-reading and live voice synthesis web app built for bedridden patients on ventilators who can only mouth words.*

---

## 核心功能 · Key Features

- **实时口部追踪与特写裁切 (MediaPipe 478点)**：浏览器端实时锁定双唇轮廓，输出稳定的 `320×240` 静音口部特写（ROI），并自动屏蔽病房内呼吸机报警声与环境噪音。
- **免触控自动唇动触发 (Hands-Free LAD)**：实时计算口部张合比（MAR）与唇缘运动速度。患者无需按任何按钮——张口做口型即自动录制，停顿后自动结束并翻译朗读（同时支持手动录制按钮）。
- **高帧率中文普通话多模态唇语识别**：后端基于 Google Gemini 多模态模型（默认 `gemini-2.5-flash`），使用 **10 FPS 高帧率视频采样（`videoMetadata.fps`）** 与 **普通话唇形（Viseme）临床提示词**（自动兼容 WebM/MP4 静音口部视频及 JPEG 关键帧降级方案）。
- **呼吸机与气道情境校准**：支持切换 **气管切开/呼吸机**、**经口气管插管**、**无创面罩间隙**、**普通卧床失声** 四种气道模式，自动放宽口部裁剪区域并提示模型补偿插管导致的唇部活动受限。
- **实时中文语音播报 (Live Mandarin TTS)**：识别完成即通过浏览器 `zh-CN` 语音合成大声播报普通话，支持音色选择、语速调节、一键重播，并针对紧急呼吸/医疗需求（如「吸痰」「喘不上气」「叫医生」「胸口疼」）自动触发 **红色警报横幅 + 紧急提示音**。
- **近形口型候选纠错 + 床旁高频短语快播**：提供 1–3 个近形口型候选词（家属点击即可纠正并朗读），附带高频病床短语一触播报、护眼夜间暗色模式、中英双语标注及对话记录导出（`.txt`）。

---

## 本地运行 · Local Development

```bash
npm install
cp .env.example .env
# 在 .env 中填入 GEMINI_API_KEY（或留空后在网页右上角「设置与校准」中填写 / 使用模拟测试）
npm run dev
```

- 前端开发地址：`http://localhost:5173`
- 后端 API 地址：`http://localhost:8080`
- 运行后端单元测试：`npm test`
- 生产构建与启动：`npm run build && npm start`

---

## 部署到 Google Cloud Run · Deploy to Google Cloud

> 提示：浏览器调用摄像头（`getUserMedia`）在非 localhost 环境下要求 **HTTPS**，Google Cloud Run 会自动提供 HTTPS 域名，非常适合手机/平板在医院病床旁直接打开测试。

[![Run on Google Cloud](https://deploy.cloud.run/button.svg)](https://deploy.cloud.run/?git_repo=https://github.com/lanlee/chinese-lip-reader)

### 方式一：使用内置脚本一键部署（推荐）

```bash
chmod +x deploy.sh

# 选项 A：使用 Gemini API Key
PROJECT_ID="your-gcp-project-id" REGION="us-central1" GEMINI_API_KEY="AIza..." ./deploy.sh

# 选项 B：直接使用 Google Cloud Vertex AI（无需 API Key，基于 Cloud Run IAM）
PROJECT_ID="your-gcp-project-id" REGION="us-central1" USE_VERTEX_AI=true ./deploy.sh
```

### 方式二：手动运行 `gcloud run deploy`

```bash
gcloud run deploy chinese-lip-reader \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 1Gi \
  --set-env-vars GEMINI_MODEL=gemini-2.5-flash,GEMINI_API_KEY=YOUR_API_KEY
```

---

## 隐私与临床提示 · Privacy & Clinical Notice

- 摄像头全程关闭麦克风（`audio: false`），仅在检测到口型活动时将短时口部特写片段实时发送至 Gemini 推理，服务端**不落盘存储任何患者视频或图像**。
- 本应用为辅助沟通工具，不可替代专业医疗监护设备或医护呼叫铃；紧急情况请优先联系床旁医护人员。
