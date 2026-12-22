# 便签插件交接文档

> 给接手的 Agent：先读 `AGENTS.md` 和本文件，再按用户的新需求改代码。本文件记录当前状态、关键决策和踩过的坑，**与本文件冲突时以用户的新需求和 `AGENTS.md` 为准**。

## 1. 项目与当前状态

- 位置：`D:\dph_workspace\NextToDo插件开发\stickynote`
- 仓库：https://github.com/sugarmaster666/nexttodo-sticky-notes
- 插件名：**便签 / Sticky Notes**，作者 `sugarmaster666`
- **当前最新 Release：v1.7.0**（`v1.7.0` tag 已在远端）
- v1.7.0 新增：手机小组件（NextTodo“插件卡片”），做成一张 2×2 便签快捷入口卡片；修复按颜色排序的顺序
- 社区插件列表：已加入，PR https://github.com/JunieXD/nexttodo-plugins/pull/47 已自动合并；列表文件为 `plugins/sugarmaster666/nexttodo-sticky-notes.json`
- 插件只使用自己的 `nt.storage`，权限为空，不读取/修改 NextTodo 的事项和文件夹
- **“接下来”页面的随手记面板已在 v1.6.0 删除**（用户认为与 NextTodo 原 UI 冲突）。`plugin.json` 现在只有 `pages`，没有 `panels`
- 当前 `main` 干净；预览与检查脚本见第 5 节

参考仓库（同级 `_ref`）：

- `D:\dph_workspace\NextToDo插件开发\_ref\NextTodo`：NextTodo 本体源码
- `D:\dph_workspace\NextToDo插件开发\_ref\plugin-template`：插件模板
- `D:\dph_workspace\NextToDo插件开发\_ref\pomodoro`、`habits`：官方示例插件
- `D:\dph_workspace\NextToDo插件开发\_ref\nexttodo-plugins-fork`：社区列表的 fork（PR 已合并，平时不用动）

## 2. 开始前必读

1. `AGENTS.md`（同 `CLAUDE.md`）：插件硬规则、开发命令和当前“先本地预览、用户确认后再推送”的工作方式
2. 官方插件指南：https://juniexd.github.io/NextTodo/guide/plugins （中文：https://juniexd.github.io/NextTodo/guide/plugins）
3. API 以已安装的类型为准：
   - `node_modules/@nexttodo/plugin/types/plugins/api.d.ts`
   - `node_modules/@nexttodo/plugin/plugin.schema.json`
4. 用户使用中文交流；新会话直接读本文件后接需求即可

## 3. 当前功能（v1.6.0）

### 便签页与卡片墙

- 顶部：搜索框、标签按钮、排序按钮（上下双箭头）、更多（`…`）
- 标签筛选 chips、固定高度卡片墙、右下角 `+` 新建便签
- 卡片：固定高度，标题最多两行（标题不参与 flex 压缩），Markdown 正文预览、底部只显示**修改时间**（无“修改”字样）、置顶标记、标签名和圆点在右侧
- 排序：主列表右上角排序按钮，可选按**修改时间、创建时间、标签颜色**；默认修改时间倒序，**便签墙中置顶便签始终排最前**；归档和回收站仍按各自时间排序
- 多选：长按卡片（约 500ms）或 `… → 多选`；顶部显示“已选 N 项 / 全选 / 取消全选 / X”；底部按页面提供批量操作：
  - 便签墙：置顶/取消置顶、标签、归档、删除（移到回收站）
  - 归档：标签、取消归档、删除
  - 回收站：恢复、彻底删除（带确认）
- 新建便签：点 `+` 先弹选择面板：**条目便签** 或 **整篇便签**
- 便签详情 `…` 菜单：归档/取消归档、复制文本、转为整篇/条目便签、移到回收站；回收站内有恢复/彻底删除

### 两种便签类型

- 数据字段 `kind: "entries" | "text"`；旧便签缺省按 `"entries"` 处理
- **条目便签**：
  - 一个条目一行；每个条目单独渲染 Markdown，可勾选勾选框
  - 查看模式条目之间有细分隔线，右侧 `…` 只有编辑/复制/删除（不再有上下移）
  - 编辑模式：左侧拖动手柄、中间 textarea、右侧删除；顶部“添加条目”；底部格式工具栏（勾选框、无序、有序、减少缩进、增加缩进、撤销）
  - 回车续写列表/勾选前缀；空项回车退出列表；`Shift+Enter` 新建普通条目
  - 拖动排序：**按住手柄直接拖，不等待长按**；被拖条目跟随手指，其他条目让位，靠近上下边缘自动滚动；键盘聚焦手柄可用 ↑/↓
- **整篇便签**：
  - 编辑时一个大 textarea，回车就是换行，保留空行，Markdown 工具栏照常可用
  - 查看时整篇一个 `nt-markdown`，无条目分隔/手柄/菜单；空内容显示提示
  - 无“添加条目”按钮
- 在便签 `…` 菜单里可以用 `convertKind()` 在两种类型之间转换；整篇转条目不保留空行

### 标签

- 点右上角标签图标或 `+ 标签` 打开标签面板
- 打开时**不自动选颜色、不自动聚焦输入框**；先点颜色，再点名称输入
- 加粗强调：名称比较使用 `tagNameKey()`（NFKC、合并多余空格、忽略大小写）**禁止重名**
- 回车或“添加”后**留在标签面板**，清空输入和颜色，不自动开始命名下一个
- 标签列表全部显示并可滚动（`.tag-list { flex: none }` + `.sheet-body { min-height: 0; }`）
- 同一张便签一个标签；标签颜色只用于卡片着色，便签内部使用默认底色，不再跟随标签色
- `loadAll()` 会把旧数据里归一化后同名的标签合并（保留最早的一个），便签引用自动指向保留的标签；`mergeImport()` 导入时也按名称映射，避免导入产生重名
- 已知小遗留：被合并的重复标签 key 仍在 storage 里；若以后删除/重命名保留的标签，隐藏的旧 key 可能在下次加载时“复活”，后续可考虑在做标签编辑时清理同名的隐藏标签

### 手机小组件

- 平台只提供 NextTodo 的 **“插件卡片”** 小组件：插件用 `nt.cards.set` 发布卡片，手机桌面的“插件卡片”显示其中一张；卡片本身不能放按钮或输入，点按整张卡片会打开发布插件的第一个页面。
- `plugin.json` 只有原来一个页面 **“便签”**（`notes`），没有额外页面；小组件只是这个页面的快捷入口，点按打开便签页，不自动弹键盘。
- 只发布一张卡片（内部名仍叫 `quick`，发布时顺带把旧的 `recent` 卡片设为 `null` 清掉）：标题“便签”，不设大字 `value`（避免多出“随手”“3 条”之类的文字，也避免 `value` 把标题顶到下面），下面列最近最多 5 条便签标题，每条前有标签颜色圆点（无标签用 `•`），标题按显示宽度截断；正好填满 NextTodo 的 2×2 卡片约 5 行，也不让第 5 行再被组件额外加一个省略号。没有便签时写“还没有便签”。
- 卡片内容在便签页 `render()` 后同步（`scheduleWidgetCards`），但编辑便签时不更新卡片，避免自动保存把每分钟 60 次写入额度耗在卡片上；关闭编辑器后更新。
- 旧版 NextTodo 没有 `nt.cards` 时安全跳过，不报错；`plugin.json` 的 `api` 仍保持 1.2，以兼容旧版安装。
- 便签页恢复原来的新建流程（右下角 `+`），不再有顶部快速输入栏。
- 本地预览的“小组件”模式在 `preview/widget.html`，读取 mock 发布的 `card:quick`，只显示一张 2×2 便签卡片；点卡片模拟打开便签页。

### 编辑、撤销、键盘

- 撤销按钮（向左转的箭头）可撤销工具栏操作和打字输入；连续打字约 900ms 合并为一步；视图里勾选复选框也进撤销栈
- 工具栏输入通过 `programmaticInput` 避免把工具栏操作产生的 input 事件重复记入撤销栈
- 键盘弹出时：条目和整篇编辑页的底部格式工具栏都会**随键盘上浮**，但按钮做成 38px 紧凑高度；用户之前要求过这样（宿主底部导航插件改不了）
- 搜索时键盘弹出会隐藏 `+`（`.kb-open #fab`）
- 通过 `window.visualViewport` / `resize` + 当前焦点是否为文本框判断 `kb-open`；注意真机 WebView 行为，改这块后最好在真实 NextTodo/手机上验证

### 便签内部与卡片预览的细节

- 便签内部：默认主题底色（不带标签色），条目之间是 1px 中性分隔线，条目文字 17px 并在行内垂直居中
- 便签查看顶部：只显示**修改时间**（不带“修改”字样）；创建时间放在底部字数同一行：`44 字 · 创建 12月18日`，右侧保存状态
- 卡片预览：条目便签的纯文字条目自动加无序列表圆点；已有有序/无序/勾选框条目保留原标记；**如果同一便签里有勾选框条目，则非勾选条目改用 `* ` 标记单独成列表**（NextTodo 对含勾选框的 `<ul>` 整组 `list-style:none`，不能靠空行分开）；整篇便签不加圆点，用来区分类型
- 卡片预览只显示前 6 个非空行，每行最多 200 字 + 省略号；排序/预览相关逻辑在 `src/notes.ts`

## 4. 代码地图

| 文件 | 内容 |
|---|---|
| `plugin.json` | 名称/描述/版本/API 1.2；只有 `pages`（“便签”），无权限、无 panels |
| `index.html` | 页面骨架：`#bar`（搜索/选择栏/排序/标签/更多等）、`#list-view`（chips、grid、empty、选择操作栏）、`#editor-view`（tag-picker、meta、note-paper、entries、format-bar、editor-foot）、`#fab`、`#overlay` 弹层 |
| `src/main.ts` | 主逻辑：渲染、编辑、撤销、标签、多选、拖拽、弹层、导入导出、键盘/视口监听 |
| `src/notes.ts` | 数据模型与存储：`Note`/`Tag`、`loadAll`/`saveNote`/`saveTag`、导入解析、`previewMarkdown`、`tagNameKey` 等 |
| `src/widgets.ts` | 根据便签生成一张“便签”快捷入口插件卡片，按显示宽度截断标题 |
| `src/i18n.ts` | 中英文文案（`Strings` 类型保证两边键一致） |
| `src/style.css` | 主页面样式，只用 `--nt-*` 变量，无固定颜色/圆角 |
| `preview/build.mjs` | 从 `dist/plugin/index.html` 生成 `preview/page.html`，注入 mock CSS/组件/nt |
| `preview/mock.js` | mock `nt`（storage、ui、files、format.markdown 等）和示例数据 |
| `preview/components.js` | mock `nt-button`、`nt-icon`、`nt-empty`、`nt-markdown` 等 |
| `preview/serve.mjs` | 本地预览 HTTP 服务（默认 127.0.0.1:5173） |
| `preview/test.mjs` | headless Chrome 功能测试（当前 147 项，含卡片发布、颜色排序和小组件预览） |
| `preview/shots.mjs` | 生成根目录 5 张打包截图 + `preview/out/` 布局/主题截图 |
| `preview/widget.html` | 模拟手机桌面“插件卡片”小组件的预览页，读取 mock 发布的卡片 |
| `preview/cdp.mjs` | 启动 Chrome/Edge CDP 与本地服务器 |
| `README.md` / `README.en.md` | 用户说明；发布前必须保持中英文结构和“怎么用/权限”等章节 |

`src/main.ts` 里值得先找的函数：

- `renderHeader`、`renderList`、`noteCard`、`visibleNotes`、`compareNotes`：顶栏/卡片/排序
- `renderNote`、`renderEntriesView`、`renderEntriesEdit`、`createEntryEditRow`、`createTextEditRow`：两种便签的查看/编辑
- `attachDragHandle`：条目拖拽排序
- `startSelecting`、`updateSelectionUi`、`bulkApply`、`bulkTag`、`openBulkTagSheet`：多选
- `openTagSheet`、`submitTagForm`、`buildTagSheet`、`fillTagList`、`refreshOpenTagList`：标签面板
- `openSheet`、`buildKindSheet`、`convertKind`：通用弹层/新建类型/类型转换
- `undoEdit`、`rememberTypingUndo`、`editLines`：撤销与工具栏
- `syncSoftKeyboard`、`refitActiveEntry`：键盘/视口
- `reload`、`mergeImport`：远端变化合并、导入

## 5. 本地预览、测试与发布

### 本地查看（先看效果，不要每次推送）

```powershell
# 在项目目录
npm run preview     # build + preview/build.mjs + serve，http://127.0.0.1:5173/
npm run preview:serve   # 只起 5173 服务（dist/preview 已构建时）
npm run dev         # NextTodo 开发者模式服务，http://127.0.0.1:5174/
```

- **模拟页面（普通浏览器即可，手机外框）**：打开 http://127.0.0.1:5173/ ，默认显示 390×844 的手机外框，可在顶部切换列表/查看/编辑/标签、深色/浅色和中文/英文；内部是 `preview/page.html?demo=1&lang=zh`，用示例数据；它是 mock，不是真实账号数据。原始的模拟页地址是 `http://127.0.0.1:5173/preview/page.html?demo=1&lang=zh`
- **小组件预览**：手机外框顶部点“小组件”，显示一张 2×2“便签”卡片（左上角“便签”+ 约 5 行带标签颜色圆点的标题）的模拟桌面；点卡片会模拟从桌面打开便签页。
- **手机布局与触摸模拟**：`npm run preview` 的手机外框只模拟宽高；需要触摸拖动/长按多选时，用电脑浏览器的设备触摸模拟，或直接看 `preview/test.mjs`（它用 headless Chrome 390×844 + 真实触摸事件驱动）和 `preview/shots.mjs`（2x 手机截图）。电脑端 NextTodo 开发者模式主要是真实宿主/数据验证，不能替代真机 Android 软键盘和性能验证；涉及键盘、拖动、长按手势的改动，最终仍建议真机确认
- **真实 NextTodo 预览**：电脑端 NextTodo 设置 → 插件 → 先“从文件安装”一次 `dist/plugin.zip`，再在设置 → 插件底部打开**开发者模式**；`npm run dev` 在 5174 上自动重编译，改代码后页面自动刷新，无需推送
- 改了 `plugin.json` 后，开发者模式/手机需要重新 build 并安装；普通代码改动不需要
- 模拟页的 `nt.format.markdown` 是简化的，**不能完全代表真实 NextTodo 的 Markdown 渲染**。修改卡片预览/列表标记这类问题，最好同时用真实 NextTodo 或检查实际 HTML/类名规则
- 注意：删除源码文件后 `npm run build` 不一定会清掉 `dist/plugin` 里的旧文件；本次删除 panel 时曾出现旧 `panel.html` 残留，需先 `Remove-Item -Recurse -Force dist` 再 build（或在构建后检查 `dist/plugin` 文件列表）

### 改动后检查

```powershell
npm run build
node preview/build.mjs
node preview/test.mjs        # 当前 147 项
npm run check -- --strict
node preview/shots.mjs       # 重新生成根目录 5 张截图和 preview/out
```

- 修改行为相关功能后，别只看“测试通过”；mock 曾因为简化渲染通过但真机失败，需要看真实逻辑/真机
- 截图要求：1-5 张 1 MB 内 PNG/JPEG/WebP，手机竖屏为主，第一张最能代表插件

### 发布（**用户确认整批改动后一次完成**）

1. 提升 `plugin.json` 的 `version`
2. `npm run build`；`node preview/build.mjs`；`node preview/test.mjs`；`npm run check -- --strict`；`node preview/shots.mjs`
3. `git add -A && git commit ...`（包含 `package-lock.json` 如有变化）
4. `git tag -a vX.Y.Z -m "..." && git push origin main vX.Y.Z`
5. `gh run watch <run-id> --repo sugarmaster666/nexttodo-sticky-notes --exit-status`
6. `gh release view vX.Y.Z --repo sugarmaster666/nexttodo-sticky-notes --json url,tagName,assets` 确认 `plugin.zip` 已上传
- 社区列表会自动取最新 Release；只有名称/简介/分类/屏幕变更时，才需要再向 `JunieXD/nexttodo-plugins` 提 PR（目前条目已合并）
- 用户明确要求：**先本地预览，整批改完、用户确认后再推送和发 Release**，不要每改一点就推送

## 6. 重要的历史决策/不要回退的点

- 卡片标题曾被正文 flex 压缩裁切，现在 `.note-title { flex: none; }`；不要改回默认 flex-shrink
- 便签内部曾跟随标签色，用户觉得丑，已改回默认纸面 + 中性分隔线；不要再给内部加标签色
- 卡片底部曾同时显示创建和修改时间，用户觉得喧宾夺主；现在**卡片只显示修改时间（无标签字样）**；创建时间只在便签底部和字数同一行（带“创建”）
- 排序按钮只在主列表右上角显示；归档/回收站保持自己的排序
- 拖拽排序不要改回“点击手柄打开菜单/上下移”；条目菜单里已移除上下移
- 不要给标签面板打开时自动聚焦名称输入或自动预选颜色；加完标签要留在面板（用户确认过）
- 标签列表不要再被 flex 压扁；`.tag-list { flex: none; }`、`.sheet-body { min-height: 0; }`
- “接下来”面板已移除，不要擅自加回面板；用户明确觉得和原 UI 冲突
- 本次没有接入图片/附件；平台限制每个插件 1 MB，用户问过，这是平台上限，插件无法提高
- 手机小组件用 NextTodo 的“插件卡片”，不要试图在插件里画原生桌面小组件；卡片不能直接输入，点按只能打开发布插件的第一个页面
- 一个卡片只有一个点击动作，无法同时做“查看”和“记一笔”两个入口；用户最终决定把小组件做成纯快捷入口：2×2、左上角小标题“便签”+ 5 行带标签颜色圆点的最近标题、不写引导语、不加顶部快速输入栏，点卡片打开便签页。“便签”不要用 `value` 大字：卡片标题位必填且在小字之上，用 `value` 会把标题顶到下面且无法真正置顶；保持小标题在左上角最接近原生“接下来”
- 按颜色排序的颜色顺序必须与 NextTodo 文件夹颜色调色板一致：`red, orange, amber, yellow, lime, green, teal, cyan, blue, indigo, purple, pink, brown, gray`；此前 `COLORS` 顺序错乱导致按颜色排序不对，现已修复，无标签仍排最后
- 编辑便签时不更新插件卡片，避免自动保存和卡片同步一起耗掉每分钟 60 次写入额度
- 用户偏好：中文回复；手机优先；喜欢 ColorNote 的条目/卡片感；不喜欢多余文字（如“修改”标签、重复标题、多余标签行）和拥挤的 chrome；直接做合理设计再说明，不要反复请示细枝末节

## 7. 已知限制/可留意

- 模拟预览是示例数据；真实 NextTodo 预览需要在电脑端 NextTodo 安装插件并开开发者模式（见第 5 节）
- 小组件需要较新的 NextTodo（支持 `nt.cards` / 接口 1.5 的“插件卡片”）；旧版上插件照常使用，只是不发布卡片。卡片的排版由 NextTodo 决定（标题、大字、说明、可选进度），2×2 时内容会按尺寸截断
- 小组件卡片不能直接输入或放按钮，点按只打开发布插件的第一个页面；这是 NextTodo 插件卡片的能力边界
- `npm run preview` 是“构建后静态服务”，改代码后需要重新构建并刷新；想要自动刷新用 `npm run dev` + NextTodo 开发者模式
- 旧数据同名标签合并在内存完成，隐藏的重复 key 未删除（见标签节）
- 工具栏按钮按用户要求压缩到 38px 高，低于一般 44px 触控建议；这是用户反复要求的视觉取舍，不要擅自改大，除非用户提出
- 多选批量操作会逐条写入 storage，数量大时受每分钟 60 次写入限制；`bulkApply`/`bulkTag` 有 `bulkBusy` 防重入，失败会提示并 `reload()`
- 运行时 `nt.storage` 单 key last-write-wins；插件注意不要在 `data` 事件里写数据
- 排序菜单用 `nt.ui.choose`；mock 用 `window.__mock.nextChoose` 驱动

## 8. 新会话启动建议

1. 先读 `AGENTS.md` 和本文件，再读 `plugin.json` + 对应源码
2. 检查本地预览服务是否在跑；没跑就 `npm run preview`（mock）或 `npm run dev`（NextTodo 开发者模式）
3. 按用户新需求改代码 → 本地 build → 看 mock/真机效果 → 跑测试和严格检查
4. 不要自动发布；等用户说“这批可以了/发布吧”再 bump 版本、tag、push、发 Release

用户当前已知可接受的验收方式：本地 mock 预览检查布局/交互 + headless 测试通过；必要时在真实 NextTodo 电脑端/手机验证。
