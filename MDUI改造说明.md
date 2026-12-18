# MDUI 与 Google Material Symbols 改造说明

- 日期：2026-11-24
- 目标项目：`cdpack-generator`（Minecraft基岩版音乐唱片替换工具）
- 参考项目：同级目录 `mc-skin-wallpapers-creator`
- 改造目标：使用 MDUI 2.1.4 + Google Material Symbols 图标，页面结构、布局与视觉风格对齐参考项目。

## 一、改造范围

### 新增文件

| 文件 | 作用 |
| --- | --- |
| `static/css/fonts.css` | Fusion Pixel 像素字体与按语言切换字形的字体栈，参考项目同款 |
| `static/js/icon-font.js` | Material Symbols / Material Icons 字体加载失败时自动重试，最多 10 次 |
| `static/js/ui/modal.js` | MDUI Dialog 封装：`createMduiDialog` / `addDialogAction` / `openMduiDialog` / `closeMduiDialog`，统一动态弹窗的创建、打开与关闭（关闭后自动移除节点） |

### 重写文件

| 文件 | 说明 |
| --- | --- |
| `index.html` | 整体重构为 MDUI 页面结构，文本框/下拉框/开关/折叠面板/上传按钮/提示卡片均替换为 MDUI 组件，同时保留原有 ID、类名、`onclick`、`data-i18n` 与脚本依赖；页面内 5 个静态弹窗全部改为 `<mdui-dialog>` |
| `static/css/style.css` | 按参考项目的暗色 MDUI 视觉重写，兼容原项目遗留类名与动态弹窗；补充 MDUI 文本框、选择框、开关、折叠面板、上传按钮样式；修正 `mdui-card` 默认 `inline-block` 导致的宽度问题；新增 `mdui-dialog` 外观样式并移除旧 `.modal` 样式 |
| `static/js/ui/dialogs.js` | 错误提示、时长检测、时长检查警告、通用确认弹窗全部改为 MDUI Dialog |

### 修改文件

| 文件 | 改动 |
| --- | --- |
| `static/i18n/i18n.js` | 语言切换改为顶栏 `mdui-dropdown`（圆形 `translate` 图标按钮 + tooltip + `mdui-menu` 单选菜单），与参考项目一致；写入 `data-font-lang`；同步 `mdui-text-field` 标签/占位符；信息折叠标题改用 Material Symbols 图标并保留展开状态 |
| `static/js/ui/chrome.js` | 折叠区域改为 `mdui-collapse.value` 控制，并通过 `change` 事件同步箭头状态；移除旧背景图逻辑 |
| `static/js/core/utils.js` | 移除根据宽高比切换背景图的逻辑；平滑滚动时展开 `mdui-collapse` |
| `static/js/upload/batch.js` | 批量目标下拉框改为 `mdui-select` + `mdui-menu-item`；批量音频图标改为 Material Symbols |
| `static/js/app/bootstrap.js` | 物品展示图预览改用仓库内 `./static/img/items/`，避免外链图片失效 |
| `static/js/ffmpeg/service.js` | 修复 `onProgress` 立即回调时提前引用 `unsubscribe` 导致的 `ReferenceError`，保证已加载 FFmpeg 后再次显示下载弹窗不会报错 |
| `static/js/pack/pack.js` | 复制指令改用 Clipboard API，兼容 `mdui-text-field` 内部 textarea；资源包导入弹窗改为 MDUI Dialog |
| `static/js/pack/export.js` | 描述输入框选择器适配 `mdui-text-field` |
| `static/js/upload/delete.js` | 删除确认弹窗改用静态 `mdui-dialog` |
| `static/js/upload/batch.js` | 覆盖确认、时长汇总、批量进度弹窗改为 MDUI Dialog（进度条改用 `mdui-linear-progress`） |
| `static/js/audio/convert.js` | 音频转换进度弹窗与取消转换确认改用 MDUI Dialog |
| `static/js/audio/duration.js` | 单个音频时长超限弹窗改用 MDUI Dialog |
| `static/js/crop/crop.js` | 裁剪弹窗改为 MDUI Dialog，`opened` 事件后再计算裁剪区域 |
| `static/js/ffmpeg/service.js` | FFmpeg 下载/错误弹窗改用 MDUI Dialog |
| `static/js/ffmpeg/cdn.js` | FFmpeg 下载源选择弹窗改为宽版 MDUI Dialog，表格内按钮改为 `mdui-button` |

### 移除的旧资源引用

- `https://cdn.jsdmirror.com/gh/nkqa/static@main/js/lang-font.js`
- `https://cdn.jsdmirror.com/gh/nkqa/static@main/css/lang-font.css`

原因是旧 `lang-font.css` 使用 `* { font-family: ... !important }`，会覆盖 Material Symbols 图标字体，导致图标显示为文字。

## 二、页面结构与布局

与参考项目保持一致的主要结构：

- `<html class="mdui-theme-dark">` 暗色主题。
- 主题色与参考项目一致：`mdui.setColorScheme('#ff9800')`，在 `mdui.global.js` 之后立即执行，亮/暗主题的调色板同时生成。
- 顶部使用 `<mdui-top-app-bar>`，包含品牌区、语言切换（由 `i18n.js` 动态插入 `.topbar-actions`，与参考项目同款图标按钮 + 下拉菜单）。
- 主体使用 `<main class="page">`，最大宽度 1400px，桌面端左右 34px 内边距。
- 介绍区 `.intro`：左侧为眉题、主标题和简介，简介文本随语言切换更新。
- 工作区 `.workspace`：与参考项目一致的 `minmax(0, 1fr) + 280px` 两栏布局，间距 22px。
  - 左栏 `.preview-column`：FFmpeg 状态、介绍信息、上传资源包、批量上传、单个音乐上传、播放指令生成。
  - 右栏 `.right`：音乐包信息、生成 mcpack 按钮、状态提示。
  - 注意事项、格式转换工具、FAQ 位于工作区下方，占满整行。
- 主要区域使用 `<mdui-card variant="outlined" class="panel">`。
- 底部使用统一的 `.site-footer`。
- 响应式断点：
  - 1050px 以下右栏收窄为 250px。
  - 720px 以下工作区变为单栏，顶栏压缩、字号缩小、按钮铺满、记录卡片单列。

## 三、MDUI 组件使用情况

| 场景 | 实现 |
| --- | --- |
| 顶栏 | `mdui-top-app-bar` + `.topbar-actions`；语言切换为 `mdui-dropdown`（圆形图标按钮 + `mdui-tooltip` + `mdui-menu`） |
| 卡片容器 | `mdui-card variant="outlined" / "filled"`，覆盖所有面板、注意事项、工具、FAQ |
| 主要操作按钮 | `mdui-button`（生成 mcpack、生成/复制指令、更换下载源、批量选择） |
| 上传按钮 | `mdui-button variant="outlined" icon="upload_file"`，隐藏的原生 file input 覆盖其上 |
| 文本框 | `mdui-text-field`：音乐包名称、21 个自定义描述、像素输入、指令输出 |
| 下拉框 | `mdui-select` + `mdui-menu-item`：批量图片/音频目标；`mdui-menu`（`selects="single"`）：语言菜单 |
| 开关 | `mdui-switch`：封面复用、自动转换、音频转换、时长检查、像素修改 |
| 折叠区域 | `mdui-collapse` + `mdui-collapse-item`：介绍信息、批量上传、单个音乐上传 |
| 加载状态 | `mdui-circular-progress` + `mdui-linear-progress` |
| 图标 | Google `Material Symbols Outlined` + MDUI 所需的 `Material Icons` |
| 弹窗 | `mdui-dialog`（含自带的打开/关闭动画），静态 5 个 + 全部动态弹窗 |

### 弹窗（MDUI Dialog）改造

- 静态弹窗写在 `index.html`：删除确认 `#deleteModal`、错误提示 `#errorModal`、音频转换 `#conversionModal`、图片裁剪 `#cropModal`、FFmpeg 下载 `#ffmpegDownloadModal`。
- 动态弹窗统一通过 `static/js/ui/modal.js` 创建，关闭时监听 `closed` 事件后自动从 DOM 移除，避免残留节点。
- 标题使用 `headline`（或 `slot="headline"`）、说明使用 `description`（或 `slot="description"`）、按钮使用 `slot="action"` 并配合 `variant="text/tonal/filled"`。
- 打开/关闭动画完全使用组件自带（`open` 属性驱动），不再手写 `display` 切换、`opacity` 或 `transform` 过渡。
- 遮罩关闭改为 `close-on-overlay-click` 属性或监听 `overlay-click` 事件；`close-on-esc` 由组件提供。
- 裁剪弹窗在 `opened` 事件后再计算裁剪框尺寸，避免弹窗动画期间测不到正确宽高。
- 批量处理进度条改用 `<mdui-linear-progress>`，脚本通过 `progressBar.value`（0–1）更新进度。
- 弹窗外观通过 CSS `::part(overlay/panel/headline/body/action)` 统一：24px 圆角、暗色表面、`rgba(0,0,0,.62)` 遮罩 + 3px 模糊、默认面板宽 440px；`.wide-dialog` 宽 720px（CDN 选择）、`.crop-dialog` 宽 840px（裁剪）；移动端弹窗内边距 1rem、面板 20px。

### 主题色与语言切换（对齐参考项目）

- **主题色**：`index.html` 在 `mdui.global.js` 之后调用 `mdui.setColorScheme('#ff9800')`，与参考项目 `static/js/core/dom.js` 完全一致；MDUI 会据此重新生成亮/暗两套调色板，页面所有 `rgb(var(--mdui-color-*))` 自动跟随（主色 `255,184,112`、`on-primary` `74,40,0`、表面/背景变为暖色调 `32,27,22`）。
- **语言切换**：由 `i18n.js` 动态生成，结构与参考项目一致：
  - `mdui-dropdown.language-dropdown` → 触发器 `mdui-button[variant=text][icon-only][slot=trigger]`，内部为 `mdui-tooltip` + `translate` 图标；
  - 下拉为 `mdui-menu.language-menu`（`selects="single"`），12 个 `mdui-menu-item`（`zh_hans`…`id`），选中项显示勾选并高亮；
  - 事件监听菜单的 `change`（菜单项内部焦点元素会拦截 `click`），而不是逐项绑定；
  - `syncLanguageSelector()` 同步 `menu.value`、每项 `item.selected`、触发器 `aria-label` 与 tooltip 文案；tooltip 形如「语言：简体中文」/「Language: English (US)」（中文、日文、韩文用全角冒号，其它语言用 `: `）；
  - 顶栏按钮 40×40 圆形（移动端 36×36），`.language-menu` 最大高度 `min(60vh, 360px)` 并可滚动。
- 语言记录仍沿用原有的共享 Cookie（`mcnekoLanguage`）、`?lang=` 参数与跨标签页同步逻辑，仅替换了选择器 UI。

### 图标使用方式

- 静态可见图标：`<span class="material-symbols-outlined">album</span>`。
- 会被 i18n 覆盖文本的标题：在元素上写 `data-icon="inventory_2"`，通过 `[data-icon]::before` 渲染，文本替换不会丢失图标。
- 会被 i18n 覆盖文本的按钮：使用 `.custom-btn::before`、`.delete-btn::before`、`.edit-btn::before` 等伪元素显示图标。

## 四、兼容性处理

为了尽量不破坏现有脚本，以下内容保持不变：

- 所有原有元素 ID（`oggFile_*`、`imageFile_*`、`fileBtnText_*`、`zipNameInput`、`packBtn` 等）。
- 原有类名（`.file-input`、`.custom-file-upload`、`.custom-btn`、`.delete-btn`、`.duration-warning`、`.btn` 等）。
- 原有内联 `onclick`（`openDeleteModal(...)`、`changeFfmpegSource()`）以及暴露到 `window` 的 `toggleInfo()`、`toggleBatchUpload()`、`toggleFileInputs()`。
- 开关统一替换为 `<mdui-switch>`，仍由原脚本读写 `.checked`，并监听 `change` 事件。
- 折叠区域改为 `mdui-collapse`，`toggleInfo()` 等函数改为设置 `collapse.value`，保留原有全局接口。
- 上传按钮改为 `mdui-button`，隐藏的原生 `<input type="file">` 仍负责文件选择。
- 动态批量列表中的下拉框改为 `mdui-select` + `mdui-menu-item`，`updateBatchUploadOptions()` 已同步改为操作 `mdui-menu-item`。
- 文本字段改为 `mdui-text-field`，原脚本直接读写 `.value` / `.placeholder`，导出与描述逻辑保持可用。
- 弹窗改为 `mdui-dialog`：内部原有 ID（`modalTitle`、`deleteConfirmMessage`、`errorMessage`、`conversionMessage`、`cropImage`、`ffmpegDownloadProgress` 等）与按钮 ID 全部保留，脚本逻辑不需大改，只把 `style.display` 换成 `open` 属性。
- 动态弹窗保留原有业务 ID（`overwriteConfirmModal_*`、`durationExceededSummaryModal_*`、`batchProcessingModal_*`、`cdnAutoSelectBtn`、`cdnCancelBtn` 等），仅在 DOM 结构上改为 `mdui-dialog`。

### 为适配新布局做的脚本调整

1. `chrome.js` 折叠函数改为设置 `mdui-collapse.value`，并通过 `change` 事件同步箭头 `.is-open` 状态。
2. `i18n.js` 语言切换改为 `mdui-dropdown` + `mdui-menu`（单选），信息折叠标题更新时读取 `collapse.value`，并同步 `mdui-text-field` 的 `label` / `placeholder`。
3. `batch.js` 批量目标选择框改为 `mdui-select` + `mdui-menu-item`，`updateBatchUploadOptions()` 改为操作 `mdui-menu-item`。
4. `pack.js` 复制指令改用 Clipboard API，并兼容 MDUI 文本框内部的 textarea。
5. `export.js` 的描述输入框选择器由 `input[id^="desc_"]` 改为 `[id^="desc_"]`。
6. 页面同时加载 `Material Icons`，供 MDUI 组件的 `icon`、开关、选择框箭头使用。
7. 移除 `setBackgroundByAspectRatio()`，页面改用纯 MDUI 暗色背景。
8. 批量上传动态条目的浅色内联样式通过 CSS `!important` 覆盖为暗色表面色。

## 五、验证记录

已在本地 HTTPS 环境（`https://localhost:24568`）验证：

- MDUI 自定义元素已注册：`mdui-card`、`mdui-button`、`mdui-text-field`、`mdui-select`、`mdui-switch`、`mdui-collapse`、`mdui-dropdown`、`mdui-menu`、`mdui-menu-item`、`mdui-tooltip`、`mdui-dialog` 均可正常升级。
- Material Symbols 与 Material Icons 字体均加载成功。
- 原生控件清零：页面中 `input[type=text]`、`input[type=number]`、`textarea`、`select` 数量均为 0。
- 表单控件统计：24 个 `mdui-text-field`、5 个 `mdui-switch`、46 个上传 `mdui-button`、3 组 `mdui-collapse`、1 个语言 `mdui-dropdown`（内含 12 项 `mdui-menu-item`）。
- 桌面端 1360×1100：顶栏、介绍、两栏工作区、资源包、批量上传、单个音乐上传、音乐包信息、指令、注意事项、工具、FAQ 均正常显示。
- 两栏布局尺寸验证：1360px 下为 975px + 280px，1024px 下为 669px + 250px，768px 下为 413px + 250px；720px 及以下切换为单栏。
- 响应式验证：1360 / 1050 / 1024 / 768 / 720 / 390 六个宽度均无横向溢出；移动端 390px 下页面宽度 390px、工作区单栏 366px。
- 移动端 390×844：页面无横向溢出，顶栏高度 64px，工作区按“左栏内容 → 右栏音乐包信息”顺序排列。
- 21 个唱片记录条目全部生成。
- 三个 `mdui-collapse` 可正常展开/收起，箭头旋转状态正确；语言切换后仍可正常展开。
- `mdui-switch` 点击后 `.checked` 正常切换。
- `mdui-select` 下拉菜单可正常打开，批量图片框 22 个选项、批量音频框 23 个选项，下拉箭头显示正常。
- 批量图片/音频分配到目标位置正常，上传按钮点击命中隐藏的 file input。
- 语言切换后 `mdui-text-field` 的标签/占位符、语言菜单选中态、折叠标题均同步更新。
- 使用 MDUI 文本框填写名称/描述后导出成功：文件名 `MDUI Test Pack.mcpack`，23,922 字节，`command.txt` 内含中英文描述与指令。
- 语言切换 `zh_hans → en_us → zh_hans` 正常，标题、按钮、页脚同步翻译，信息折叠图标保持存在。
- 资源包确认弹窗正常打开，暗色圆角样式、按钮布局正常。
- 批量上传图片 2 张、音频 1 个后，动态条目正常生成：背景为暗色表面色、圆角 12px、下拉框 23 个选项、确认/删除按钮高度 40px，无文字裁切。
- 单个音频上传后音频预览正常，按钮显示“已选择音频：test-tone.ogg”，描述输入框自动填入文件名。
- 点击“生成指令”后指令文本正常输出（90 字符，包含 `11.ogg test-tone /playsound record.11`）。
- 单个图片上传后出现“编辑”按钮，点击后裁剪弹窗正常打开，暗色弹窗、裁剪框与手柄显示正常。
- “更换下载源”可正常打开 FFmpeg 下载源选择弹窗，8 行表格数据正常；表格边框、文字与选择按钮已统一为 MDUI 暗色/主色样式。
- FFmpeg 首次加载完整流程：选择下载源 → 下载弹窗出现（约 7.5s）→ 进度文本更新 → 状态变为“FFmpeg已就绪”（约 7.9s）；下载弹窗、进度条与提示文字显示正常。
- 批量处理进度弹窗：21 张图片一键选择时正常出现“处理中 0/21”，进度条显示 0%，处理完成后列表清空。
- 批量一键选择覆盖确认：目标图片已存在时出现“有 1 个图片 目标已有选择，确定覆盖吗？”弹窗，按钮为“取消 / 确认”。
- 批量一键选择时长汇总警告：2 个超长音频分配到低时长上限目标时，出现“有 2 首音乐超过了时间限制”弹窗，按钮为“取消 / 仅处理合理时长 / 仍要选择”。
- 单条批量覆盖确认与单条时长警告弹窗均正常显示，按钮与暗色 MDUI 外观一致。
- WAV 上传触发音频转换：转换弹窗正常出现，进度条与“100%”文本显示正常，完成后按钮变为“已选择音频：test-tone.wav（已转换）”。
- mcpack 导出内容验证：捕获的导出 Blob 为 18,354 字节，内部包含 `manifest.json`、`sounds/music/game/records/11.ogg`、`textures/item_texture.json`、`pack_icon.png`、多语言 `texts/*.lang`、`command.txt` 等 40+ 个条目。
- mcpack 真实下载验证：在 ego-browser 真实浏览器中点击“生成mcpack文件”成功触发下载，保存文件 202,419 字节、42 个压缩条目；音频、贴图、语言文件与清单齐全，状态显示“打包成功！”。

### 弹窗（MDUI Dialog）验证

在 `https://localhost:24568`（1360×1100 与 390×844 两种视口）逐个触发验证：

| 弹窗 | 结果 |
| --- | --- |
| 错误提示 `#errorModal` | 面板 440×269，圆角 24px，表面色 `rgb(43,41,48)`，遮罩 `rgba(0,0,0,.62)` + 模糊；打开时仍有 2 个运行中的动画（组件自带动画），点“确定”后 `open=false`、`display=none` |
| 删除/通用确认 `#deleteModal` | 标题与消息正确写入，`取消/确认` 两个 action 按钮，点击确认后回调执行并关闭 |
| 时长检查警告（动态） | 440px 面板，按钮“取消 / 仍要关闭”，点击后对话框关闭并从 DOM 移除，`durationCheckToggle` 变为未选中 |
| FFmpeg 下载源（宽版） | 面板 720×726，8 行表格（表头 + 7 个源），含刷新提示与必需说明，按钮“取消 / 选择最快源”；取消后节点被移除（`mdui-dialog.wide-dialog` 不存在） |
| 批量覆盖确认（动态） | 440px，文本“有 1 个图片 目标已有选择，确定覆盖吗？”，按钮“取消 / 确认” |
| 批量时长汇总（动态） | 440px，3 个按钮“取消 / 仅处理合理时长 / 仍要选择”，超长音频跳过逻辑正确 |
| 批量处理进度（动态） | 440px，`mdui-linear-progress` 正常渲染，显示“正在处理文件... 0/1”“当前文件：test-tone.ogg”“0%”，完成后自动关闭并移除，目标按钮变为“已选择音频：test-tone.ogg” |
| 图片裁剪 `#cropModal` | 面板 840×781，裁剪容器 798×560、裁剪框与 8 个手柄正常，`opened` 事件后计算尺寸无偏移 |
| 音频转换 `#conversionModal` | 440px，标题“音频转换”、消息“正在将 test-tone.wav 转换成 ogg”、进度 100%，完成后自动关闭 |
| 资源包导入（动态） | `mdui-dialog` + 不确定态 `mdui-linear-progress`，解析失败后自动关闭并移除节点 |
| 移动端 390×844 | 错误弹窗与宽版 CDN 弹窗面板均为 358px，不超出视口、无横向溢出；CDN 表格在弹窗内横向滚动（`min-width: 480px`） |
| 动画与清理 | 打开瞬间 `panel.getAnimations()` 返回 2 个运行中动画；动态弹窗关闭后 `closed` 事件触发并自动 `remove()`，页面无残留 `mdui-dialog` 节点 |

### 主题色与语言切换验证

| 项目 | 结果 |
| --- | --- |
| 主题色 | `document.documentElement` 上生成 `mdui-custom-color-scheme-#ff9800`；`--mdui-color-primary` = `255, 184, 112`，`--mdui-color-on-primary` = `74, 40, 0`，`--mdui-color-surface/background` = `32, 27, 22`（暖色暗调），品牌文字、按钮、开关、进度条、弹窗按钮全部变为橙色 |
| 语言按钮 | 渲染为 40×40 圆形 `mdui-button[variant=text][icon-only]`（移动端 36×36），内含 `translate` 图标；tooltip 与 `aria-label` 为「语言：简体中文」 |
| 语言菜单 | 点击后 `mdui-dropdown.open=true`，`mdui-menu` 宽 170px、高 360px（可滚动），12 个语言项，当前语言带勾选与高亮 |
| 切换到 English | 真实点击菜单项后 `i18n.currentLang=en_us`、`<html lang>` 变为 `en-US`、标题/按钮文案变英文、地址栏 `?lang=en_us`、Cookie `mcnekoLanguage=en_us` 写入、菜单选中 `en_us`、tooltip 变为 `Language: English (US)` |
| 切回简体中文 | 选中态、tooltip、URL 恢复为 `zh_hans` /「语言：简体中文」/ `?lang=zh_hans` |
| 移动端 390×844 | 顶栏高 64px，语言按钮 36×36，菜单宽 170px 完全在视口内，无横向溢出 |
| 无异常 | 上述流程中无 JS 异常；旧 `.language-selector mdui-select` 已全部移除 |

### 说明与遗留

- 无头 Chrome 环境会把 Blob 下载标记为 `canceled`，属于测试环境限制；已通过“捕获导出 Blob + 真实浏览器下载”两种方式完成导出链路验证。
- 本轮列出的待验证项已全部覆盖。
- 验证过程中发现并修复了 FFmpeg 下载弹窗在已加载状态下再次调用会出现的 `unsubscribe` 引用错误。
- MDUI 的 `mdui-select` 建议由用户交互选择；脚本里如需程序化切换选中项，应设置其内部 `mdui-menu` 的 `value`（直接写 `mdui-select.value` 会被组件重新渲染覆盖）。

## 六、回滚方式

如需回滚，恢复以下文件即可：

- `index.html`
- `static/css/style.css`
- `static/i18n/i18n.js`
- `static/js/ui/chrome.js`
- `static/js/ui/dialogs.js`
- `static/js/core/utils.js`
- `static/js/upload/batch.js`
- `static/js/upload/delete.js`
- `static/js/audio/convert.js`
- `static/js/audio/duration.js`
- `static/js/crop/crop.js`
- `static/js/ffmpeg/service.js`
- `static/js/ffmpeg/cdn.js`
- `static/js/pack/pack.js`
- `static/js/app/bootstrap.js`

新增的 `static/css/fonts.css`、`static/js/icon-font.js`、`static/js/ui/modal.js` 可直接删除。
