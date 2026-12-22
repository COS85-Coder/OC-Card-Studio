<div align="center">

# 🎨 OC Card Studio · OC 设定卡工坊

**纯离线的二游官宣风 OC 设定卡 / 二次元扩列条 / 画师约稿价目表生成器**

*A 100% local, single-file ACG poster studio for OC character sheets, friend-finder cards (扩列条) and artist commission price sheets.*

[![Live Demo](https://img.shields.io/badge/Live%20Demo-在线体验-ff5fa2?style=for-the-badge&logo=githubpages&logoColor=white)](https://cos85-coder.github.io/OC-Card-Studio/)
[![100% Offline](https://img.shields.io/badge/100%25%20Offline-纯离线-2ea44f?style=for-the-badge)](#-隐私与离线)
[![Mobile Ready](https://img.shields.io/badge/Mobile%20Ready-手机可用-1f6feb?style=for-the-badge&logo=android&logoColor=white)](#-手机--平板使用)
[![MIT License](https://img.shields.io/badge/License-MIT-f5c542?style=for-the-badge)](LICENSE)

### 👉 [**点此在线体验 Live Demo**](https://cos85-coder.github.io/OC-Card-Studio/) 👈

电脑（Windows / Mac / Linux）、iPhone、Android、iPad 浏览器打开即用，**无需安装、无需注册**。
所有处理都在你自己的浏览器本地完成，**你上传的 OC 立绘不会被上传到任何服务器**。

</div>

---

## ✨ 效果展示

<table>
  <tr>
    <td align="center"><img src="docs/previews/01-tactical.jpg" width="280" alt="战术机密档案"><br><b>战术机密档案</b><br>OC 角色设定卡</td>
    <td align="center"><img src="docs/previews/02-arcane.jpg" width="280" alt="复古神秘学画报"><br><b>复古神秘学画报</b><br>OC 角色设定卡</td>
    <td align="center"><img src="docs/previews/03-street.jpg" width="280" alt="潮流街头海报"><br><b>潮流街头海报</b><br>OC 角色设定卡</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/previews/04-astral.jpg" width="280" alt="星穹幻想官宣"><br><b>星穹幻想官宣</b><br>OC 角色设定卡</td>
    <td align="center"><img src="docs/previews/05-friend-card.jpg" width="280" alt="二次元扩列条"><br><b>二次元扩列条</b><br>扩列 / 交友名片</td>
    <td align="center"><img src="docs/previews/06-commission.jpg" width="280" alt="画师约稿价目表"><br><b>画师约稿价目表</b><br>Commission Price Sheet</td>
  </tr>
</table>

---

## 🌟 功能特性

- 🧩 **3 大模式**
  - **OC 角色设定卡**：角色名、台词、基础档案、五色卡、标签、六维雷达图、背景故事一键排版
  - **二次元扩列条**：头像、昵称、成分 / 坑单、扩列要求、雷点、联系方式
  - **画师约稿价目表**：画室名、接稿状态（OPEN / WAITLIST / CLOSED）、多档价目展示图、约稿流程、须知条款
- 🖼️ **4 套海报级构图 × 8 套风格**：战术机密档案、赛博终端档案、复古神秘学画报、国风雅韵卷轴、潮流街头海报、甜妹手账拼贴、星穹幻想官宣、极简画廊画册
- 🎨 **立绘自动取色**：上传立绘后自动提取 5 色角色色卡，也可逐个手动微调
- 📊 **自定义六维属性雷达图**：维度名称和数值都可自定义，可开关显示
- ⭐ **稀有度 / 星级徽章**：可编辑 `★★★★★★`、`SSR`、`S-RANK` 等评级展示
- 📐 **多种画幅**：设定卡支持 3:4 竖版、4:3 横版、16:9 宽屏；扩列条支持 3:4 与 9:16 手机长图
- 💎 **高清 PNG 导出**：3:4 画幅超清 2x 导出为 **2400 × 3200**，另可导出标准 1x
- 💾 **JSON 档案保存 / 读取**：随时保存进度，下次导入继续编辑（`examples/` 内附 3 份示例档案）
- 📝 **仅保存文字配置（不含图片）**：只存文字、风格与参数，档案文件更小；读取时缺失的图片自动回退为内置示例图
- 🏷️ **智能导出文件名**：按「模式名_角色名/昵称/画室名_日期」自动命名，避免重复导出互相覆盖
- 📱 **手机适配**：手机端「编辑 / 预览」双标签切换，导出后弹出大图，**长按即可保存到相册**
- 🔒 **纯离线单文件**：整个工具就是一个 `index.html`，无外部字体、无 CDN、无统计代码、无任何网络请求

<a id="-手机--平板使用"></a>
## 📱 手机 / 平板使用

1. 用手机浏览器打开 [在线体验地址](https://cos85-coder.github.io/OC-Card-Studio/)（或把下载的 `index.html` 用浏览器打开）。
2. 在「编辑」标签里填写资料、上传立绘，切到「实时预览与导出」查看效果。
3. 点「导出高清 PNG」，弹出成品大图后**长按图片 → 保存到相册**。

<a id="-隐私与离线"></a>
## 🔒 隐私与离线

- 立绘、头像和填写的文字只在你的浏览器内存中处理，通过 Canvas 在本地渲染导出。
- 页面不加载任何外部资源，不发送任何网络请求；断网后也能正常使用。

## 🚀 快速开始

### 方式一：在线使用（推荐）

直接打开 👉 **https://cos85-coder.github.io/OC-Card-Studio/**

### 方式二：下载后离线使用

1. 点击仓库右上角 **Code → Download ZIP** 下载并解压（或只下载 [`index.html`](index.html)）。
2. 双击 `index.html`，用 Chrome / Edge / Safari / Firefox 打开即可。

### 方式三：本地开发 / 二次修改

```bash
git clone https://github.com/COS85-Coder/OC-Card-Studio.git
cd OC-Card-Studio
python3 build.py      # 把 src/ 打包成根目录的 index.html
```

## 📁 项目结构

```text
OC-Card-Studio/
├── index.html          # 打包好的单文件应用（GitHub Pages 直接提供）
├── build.py            # 将 src/ 打包为 index.html 的构建脚本
├── src/
│   ├── template.html   # 页面骨架（含内联占位符）
│   ├── styles.css      # 界面样式与移动端适配
│   ├── themes.js       # 8 套风格 × 4 套构图配置
│   ├── demo-art.js     # 内置示例立绘（Base64 内嵌）
│   ├── renderer.js     # Canvas 海报渲染引擎
│   └── app.js          # 交互逻辑、取色、JSON 存取与导出
├── examples/           # 3 份示例档案 JSON
│   ├── 01_oc_hoshino_ruri.json
│   ├── 02_friend_card_zero.json
│   └── 03_commission_demo_studio.json
├── docs/previews/      # README 展示图
└── LICENSE
```

导入示例档案：打开工具 → 点击「读取档案」→ 选择 `examples/` 中的文件。

## 🎭 关于示例立绘

内置的示例立绘（星野琉璃、塞蕾娜·夜鸦、零号·糖霜）是 **AI 生成的原创占位插画**，不包含任何第三方 IP 或游戏角色。使用时只需上传你自己的 OC 立绘即可替换。

> 🖼️ **内置示例图为 AI 生成占位图，仅供排版预览，请上传您的原创/约稿立绘替换（纯本地处理，绝不上传）**。

请确保你上传的立绘拥有相应的使用权（例如自己绘制或已获得画师授权）。

## 🔤 字体说明

画布字体以本机系统默认中文字体为准，不同系统间字形可能略有差异。

## 🤝 参与贡献

欢迎提交 Issue 反馈 Bug、建议新风格 / 新构图，或直接发起 Pull Request。新增风格后请运行 `python3 build.py` 重新生成 `index.html`。

## 📄 开源协议

本项目基于 [MIT License](LICENSE) 开源。如果这个工具帮到了你，欢迎点一个 ⭐ Star 支持一下！

---

<div align="center">

**English**

OC Card Studio is a free, open-source, 100% offline single-file web app that turns your OC artwork into game-announcement-style character posters. It offers 3 modes (OC character sheet, friend-finder card, artist commission price sheet), 8 themes across 4 poster layouts, automatic 5-color palette extraction, a customizable 6-axis radar chart, rarity badges, 2400×3200 HD PNG export, JSON save/load, and mobile support with long-press saving. Everything runs locally in your browser — your artwork is never uploaded.

**[Try the Live Demo →](https://cos85-coder.github.io/OC-Card-Studio/)**

</div>
