# 便签插件交接文档

> 给接手的 Agent：先读 `AGENTS.md` 和本文件，再按用户的新需求改代码。本文件记录当前状态、关键决策和踩过的坑，**与本文件冲突时以用户的新需求和 `AGENTS.md` 为准**。

## 1. 项目与当前状态

- 位置：`D:\dph_workspace\NextToDo插件开发\stickynote`
- 仓库：https://github.com/sugarmaster666/nexttodo-sticky-notes
- 插件名：**便签 / Sticky Notes**，作者 `sugarmaster666`
- **当前版本：v1.13.0**（`v1.13.0` tag 随本次发布推送）：设置页的便签墙卡片新增“列表标签显示方式”和“未分类筛选”。标签显示方式可选“横向滑动”（默认，保持单行）或“全部展开”（换行显示所有标签，避免标签多时横向找）；“未分类”是特殊筛选不是真实标签，不能参与排序，默认排在所有标签之后，同时提供“显示/隐藏”开关，隐藏后列表页不再显示它且便签标签不变。偏好存 `ui:prefs` 的 `tagLayout`/`showUntagged`，默认 `scroll`/`true`。本地测试 273 项通过，`npm run check -- --strict` 通过；开发依赖 `@nexttodo/plugin` 为 `^1.12.0`。
- 上一版 v1.12.0：标签管理和便签墙新增拖曳排序。标签管理列表每行左侧有拖动手柄，拖动可调整标签顺序，顺序同时作用于顶部筛选 chips；便签墙排序菜单新增“手动排序”，在该模式下卡片右上角出现拖动手柄，可拖动调整顺序，置顶便签仍固定在最前，未置顶便签不能拖到置顶区；两者都支持聚焦手柄后用方向键移动。标签顺序存同步 `nt.storage` 的 `tagOrder`，便签顺序存 `noteOrder`；`ui:list.sort` 按设备记住手动排序模式；导入/导出保留顺序。当时本地测试 266 项通过。
- 上一版 v1.11.1：移除插件自己画的返回按钮（#back-btn），返回统一用 NextTodo 宿主的返回（手机左上角“‹ 便签”、电脑标题上方路径）；保留 `nt.ui.onBack` 返回层，详情返回列表、编辑先退出编辑。置顶标记选“仅图标”时，卡片和便签详情页的置顶按钮都只显示旗子图标，隐藏“置顶/已置顶”文字（aria-label/title 仍在）。
- v1.11.0：新增设置页，支持便签墙列数（自动/2/3/4）、卡片高度（紧凑/标准/宽松）、条目行高（小/中/大/自定义 16–120px）、置顶标记（文字+图标/仅图标）、无序列表符号（紧凑/标准）、点 `+` 的默认新建类型和恢复默认；条目便签每行右侧改为紧凑竖排三点（保留 44px 触控区）；卡片预览与详情默认使用紧凑内联圆点（`• `），少占左侧缩进，显示层转换不修改保存的 Markdown，整篇便签不自动加圆点；桌面小组件压缩标题行并把“条目/整篇”按钮改成长方形，给最近便签列表多留空间。（v1.11.0 曾加过插件自己的返回箭头，v1.11.1 已因与宿主重复而移除。）
- 上一版 v1.10.3：整篇便签的列表项（无序、有序、勾选框）里按回车会续写下一项，空列表项回车退出列表，`Shift+Enter` 为普通换行；`enterFromText()`/`commitTextEdit()`/`newlineFromText()` 同时监听 `keydown` 与 `beforeinput`（移动端输入法），并写入撤销栈。v1.10.2 修复从小组件新建便签键盘弹出但无光标（先让宿主 `frame.focus()`，再聚焦输入框，不依赖 `document.hasFocus()`）；v1.10.0/1.10.1 包含：标签自定义颜色/默认无色/新添加与展示流程、多选和单条分享、列表筛选/排序/滚动记忆、修复进页二次重画和 iframe 焦点恢复。
- v1.8.2 修复：就绪大按钮不再用 `--nt-primary-container` 大色块（换主题会变成刺眼整块主色），改为 `--nt-surface-container` 中性底 + `--nt-outline-variant` 描边 + `--nt-primary` 文字；本地预览新增 `preview/theme.js` 和手机外框“主题”下拉（默认紫、翡翠绿、薄荷玻璃、海洋蓝、暖阳橙、粉紫，深浅色），用 `?theme=mint` 等查看。
- v1.8.1 修复：真机 2×2 卡片内容宽约 115px，此前 `@container (max-width: 120px)` 会把“便签”标题隐藏；已改为 `max-width: 96px`（仅 1×1 隐藏）。大按钮去掉 + 圆圈，避免 2×2 下“新建条目便签/New free note”折行；本地预览按真机 2×2 用 144×166px + `container-type: inline-size`。
- v1.8.0 新增：利用 NextTodo 1.7 的卡片 `html` 和卡片按钮，给 2×2 卡片右上角加“条目”“整篇”两个类型按钮；在 1.7/1.8 上点类型按钮由后台把对应类型就绪，列表变成“新建条目便签/新建整篇便签”的大按钮，再点卡片（大按钮）直接进入对应编辑器（最少 2 次点击）；再点一次同一个类型按钮取消回列表。**NextTodo 1.9 起支持 `data-open`/`data-item`**：点类型按钮直接打开对应新建编辑器，不再需要第二次点击；旧版回退继续保留。
- v1.7.0 新增：手机小组件（NextTodo“插件卡片”），做成一张 2×2 便签快捷入口卡片；修复按颜色排序的顺序
- 社区插件列表：已加入，PR https://github.com/JunieXD/nexttodo-plugins/pull/47 已自动合并；列表文件为 `plugins/sugarmaster666/nexttodo-sticky-notes.json`
- 插件只使用自己的 `nt.storage`，权限为空，不读取/修改 NextTodo 的事项和文件夹
- **“接下来”页面的随手记面板已在 v1.6.0 删除**（用户认为与 NextTodo 原 UI 冲突）。`plugin.json` 现在只有 `pages`（“便签”）、`background`、`cards`，没有 `panels`
- 发布流程见第 5 节。
- NextTodo 本体最新 Release v1.9.1528 的插件 API 是 1.11（含 `showKeyboard` 与聚焦 iframe 的修复）；参考仓库 `_ref/NextTodo` 已 fetch 到 origin/main（d53f81d）。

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
- 卡片：固定高度（默认 156px，可在设置里切紧凑/宽松），标题最多两行（标题不参与 flex 压缩），Markdown 正文预览（默认 6 行，可设 3/4/6）、底部只显示**修改时间**（无“修改”字样）、置顶标记（可只留旗子图标）、标签名和圆点在右侧
- 排序：主列表右上角排序按钮，可选**手动排序、按修改时间、按创建时间、按标签颜色**；默认修改时间倒序，**便签墙中置顶便签始终排最前**；归档和回收站仍按各自时间排序。手动排序下卡片右上角有拖动手柄（选中/多选时不显示），可拖动或聚焦手柄用方向键调整；置顶便签和未置顶便签不能跨组拖动
- 多选：长按卡片（约 500ms）或 `… → 多选`；顶部显示“已选 N 项 / 全选 / 取消全选 / X”；底部按页面提供批量操作：
  - 便签墙：置顶/取消置顶、标签、分享、归档、删除（移到回收站）
  - 归档：标签、分享、取消归档、删除
  - 回收站：恢复、彻底删除（带确认）
  - 分享调用 `nt.device.share`，内容与单条“复制文本”一致（正文，不含标题；多条用空行分隔）；不可用时退回复制；完成后自动退出多选
- 新建便签：点 `+` 先弹选择面板：**条目便签** 或 **整篇便签**
- 设置页：`settings.html`（`plugin.json` 的 `settings`）；便签页标题旁由宿主显示齿轮，电脑端也可从插件详情页进入。显示偏好存在 `nt.storage` 的 `ui:prefs`，跨设备同步；支持便签墙列数（自动/2/3/4）、卡片高度（紧凑/标准/宽松）、列表标签显示方式（横向滑动/全部展开）、未分类筛选（显示/隐藏）、条目行高（小/中/大/自定义）、置顶标记（文字+图标/仅图标）、无序列表符号（紧凑/标准）、`+` 默认类型（每次选择/条目/整篇），并可恢复默认
- 条目便签查看模式每行右侧的菜单是竖排三点（自绘 SVG），按钮视觉宽 32px、`::before` 扩展到 44px 触控区
- 便签详情/编辑页不再有插件自己的返回按钮；返回统一用宿主：手机左上角“‹ 便签”、电脑标题上方路径。编辑时宿主返回先退出编辑，再返回列表（`registerBack` 的 `editorDrop`/`editLayerDrop`）
- 便签详情 `…` 菜单：归档/取消归档、复制文本、分享、转为整篇/条目便签、移到回收站；回收站内有恢复/彻底删除
- 列表状态：`nt.device.storage` 的 `ui:list` 保存按设备上的 `{filter, sort, scroll}`（`sort` 可为 `manual`）；`loadListUi()` 启动时读取，`setView("list")` 和首次 `reload()` 后恢复滚动；NextTodo 切页重建插件页的行为没变，插件只恢复状态。切换归档/回收站不会覆盖已保存的便签墙筛选；改筛选会回到列表顶部。手动便签顺序单独存同步 `nt.storage` 的 `noteOrder`（`{v:1,ids:[...]}`），标签顺序存 `tagOrder`；新便签首次保存时写入顺序，新建标签、删除标签、导入和拖曳后也会更新；导出文件包含 `tagOrder`/`noteOrder`，导入时尽量保留。
- `reload()` 在非编辑、没有待处理卡片 item 且 `notes`/`tags` 未变化时直接返回，不再重画：插件首次发布小组件卡片会改变 `plugin_cards`，宿主因此发 `data` 事件，旧逻辑会再跑一遍 `reload()`/`render()`，在电脑上看起来像刷新了两次。宿主的 `data` 事件本身就包含 `plugin_data`/`plugin_cards` 变化。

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
  - 列表项（`-`/`*`/`+`、`1.`、`- [ ]`）里按回车会续写下一项（有序列表加一，勾选框重置为空），空列表项按回车退出列表；`Shift+Enter` 只是普通换行。实现在 `enterFromText()`，同时监听 `keydown` 与 `beforeinput`（移动端输入法），并记录撤销快照
  - 查看时整篇一个 `nt-markdown`，无条目分隔/手柄/菜单；空内容显示提示
  - 无“添加条目”按钮
- 在便签 `…` 菜单里可以用 `convertKind()` 在两种类型之间转换；整篇转条目不保留空行

### 标签

- 便签顶部只显示当前标签（没有时显示“未分类”），点它打开**标签选择面板**：搜索、点标签立即换上、输入新名字出现“新建‘…’”行；点新建行进入颜色表单，保存后新标签直接贴到当前便签。
- 右上角标签图标和筛选条末尾的 `+ 标签` 打开**标签管理面板**：搜索、新建标签、点一行编辑名称/颜色、表单内删除；搜索为空时每行左侧有拖动手柄，可拖动或聚焦手柄用 ↑/↓ 调整标签顺序，搜索时隐藏手柄。打开面板本身不弹键盘；点“新建标签”或搜索新名字后打开表单时自动聚焦名称输入框。
- 颜色支持：14 个 NextTodo 预设色、“默认”（`color: null`，主题默认圆点/无色）和“自定义” `#rrggbb`。自定义面板沿用本体的交互：SV 方块 + 色相条 + 十六进制输入（`src/picker.ts`）；新建默认选“默认”，可直接添加。
- 名称比较使用 `tagNameKey()`（NFKC、合并多余空格、忽略大小写）**禁止重名**；回车或“添加”保存后回到列表，不再自动开始命名下一个。
- 标签列表全部显示并可滚动（`.tag-list { flex: none }` + `.sheet-body { min-height: 0; }`）；行是整宽按钮，`border-radius: 0` 由 `.tag-list` 统一裁圆角。管理面板用 `.tag-manage-row` 包裹手柄和 `.tag-row`（不能把按钮嵌进按钮）；选择面板仍直接用 `.tag-row`。
- 同一张便签一个标签；标签颜色用于卡片整体着色、卡片右下角标签胶囊、筛选条、便签顶部标签胶囊和标签列表圆点，便签内部仍使用默认底色（用户明确不要内部跟随标签色）。
- 数据：`Tag.color` 为 `TagColor | null`（预设名或 `#rrggbb`）；旧数据缺失/非法颜色按“默认”读入；导出/导入保留自定义颜色；按颜色排序时预设色按 NextTodo 调色板顺序，自定义色按色相排在其后，无颜色最后。
- `loadAll()` 会把旧数据里归一化后同名的标签合并（保留最早的一个），便签引用自动指向保留的标签；`mergeImport()` 导入时也按名称映射，避免导入产生重名
- `loadAll()` 同时返回 `tagOrder`/`noteOrder` 并归一化：旧数据没有顺序 key 时标签按 `created`、便签按 `updated` 倒序作为初始手动顺序；没有顺序记录的便签会排到最前（新设备同步来的新便签更容易看到），无效/重复 ID 会被过滤；标签重名合并时旧 ID 会映射到保留标签
- 已知小遗留：被合并的重复标签 key 仍在 storage 里；若以后删除/重命名保留的标签，隐藏的旧 key 可能在下次加载时“复活”，后续可考虑在做标签编辑时清理同名的隐藏标签

### 手机小组件

- 平台只提供 NextTodo 的 **“插件卡片”** 小组件：插件用 `nt.cards.set` 发布卡片，手机桌面的“插件卡片”显示其中一张。NextTodo 1.6 起卡片的 `html` 由 WebView 画成图片（脚本不运行、动画不动）；1.7 起 `data-action` 是按钮（只回调后台，后台收到 `card.action`）；**1.9 起 `data-open`/`data-item` 是直接打开插件页面的按钮**：`data-open` 填 `plugin.json` 里的页面 id（这里是 `notes`），`data-item`（最多 64 字）会出现在页面的 `nt.context.item`，页面已经开着时再次点击会再收到一次 `context` 事件；`data-open` 优先于同一元素上的 `data-action`（Android/桌面/其他插件页面都如此）。鸿蒙小组件也支持 `data-open`；后台仍然不能打开页面或输入界面。
- `plugin.json` 只有一个页面 **“便签”**（`notes`），`background: "background.html"`、`cards: { "css": "cards.css" }`，`api` 仍为 `1.5`：`cards` 最低需要 1.5；官方指南说明只为卡片按钮不用把 `api` 提到 1.7/1.9，旧版会退化（1.5 只画 `title/text`，1.6 画 `html` 但按钮不生效，1.7/1.8 认 `data-action`，1.9 起认 `data-open`）。
- 只发布一张卡片（内部名 `quick`，顺带把旧 `recent` 设为 `null`）：标题“便签”，不设大字 `value`，左上角小标题，右上角 32×32 的“条目”“整篇”两个类型按钮，下面列最近最多 5 条便签标题（标签颜色圆点、按显示宽度截断），没有便签时写“还没有便签”。
- 卡片 `html` 在 `src/widgets.ts` 生成，样式在 `cards.css`（只用 `--nt-*` 变量，不加载网络资源）。`title`/`text` 仍保留给读屏和旧版/画不了 `html` 时用 emoji 圆点回退。
- **2×2 宽度**：真机 2×2 的卡片内容宽约 115px（卡片约 143dp 宽）；标题“便签”+两个 32px 类型按钮需要约 98px。`cards.css` 的 `@container (max-width: 96px)` 只在 1×1 隐藏标题；此前写成 120px 会把 2×2 的“便签”标题隐藏，已修复。本地预览按真机 2×2 用 144×166px 卡片并设置 `container-type: inline-size` 来模拟。
- **主题适配**：就绪大按钮不要用 `--nt-primary-container` 大色块；用 `--nt-surface-container` 中性底 + `--nt-outline-variant` 1px 描边 + `--nt-primary` 文字，只有小的已选类型按钮使用主色实心。
- 交互（**NextTodo 1.9+**）：
  - 点“条目”或“整篇”：元素同时带 `data-open="notes" data-item="new:entries"` / `new:text`（以及给旧版的 `data-action`）。1.9 直接打开便签页并带上 item，`src/main.ts` 的 `handleCardItem()` 在首次加载/`context` 事件里收到后，直接 `createNote(kind)` 打开对应新建编辑器，不需要第二次点击，也不再写 `capture:armed`。
  - 处理完 item 后 `handleCardItem()` 的 `finally` 会调用 `clearHostItem()`：用 `nt.ui.go("page", { id: "notes" })` 把宿主 URL 里的 `?item=...` 清掉。否则手机切到别的标签再回来时，宿主按该地址重新挂载页面，又会打开新建编辑器。`nt.ui.go` 让当前 frame 保持挂载（frame key 不含 item），编辑器不会被关掉；它会给宿主历史 push 一条记录，Android 硬件返回不走历史，暂可接受。
  - `data-item` 为便签 id 时，`handleCardItem()` 也会直接打开那条便签（查看模式）；当前卡片没有给便签行加 `data-open`（行高 19px，不满足 32px 触控建议，点卡片仍打开列表），页面侧已支持，以后想做可直接加；便签不存在时提示 `noteMissing`。
  - 点卡片非按钮区域：打开便签页列表（无 item）。
  - 页面已经开着时再点卡片按钮：NextTodo 1.9 会再发 `context` 事件（item 相同）。`handleCardItem()` 会再执行：同类型的空新建便签已开着时不重复创建；正在编辑且有未保存内容时提示“先完成当前便签”，不丢内容；没有正在编辑的便签时再次新建/打开。普通语言/主题变化也会发 `context`，用 `contextShape()`（去掉 item 的 context JSON）区分，避免切语言时误触发新建；如果重开恰好和语言/主题变化同时发生，会被当成普通 context 变化（罕见，需要再点一次）。
  - `maybeStartCapture()` 仍保留给旧版：页面可见/获得焦点时消费 `capture:armed`；如果当前 `nt.context.item` 存在（1.9+ 已按 item 打开），只清掉旧标记，不再新建第二个。
- 交互（**旧版 NextTodo 1.7/1.8 回退**）：
  - 1.7/1.8 不认 `data-open`，只认 `data-action`，所以类型按钮仍会回调后台 `card.action {card:"quick", action:"new:entries"|"new:text"}`，把类型写入设备本地 `capture:armed`，列表清空变成“新建条目便签”/“新建整篇便签”大按钮（`sn-go`），再点卡片打开对应编辑器；再点一次同类型按钮取消（`clearCapture()`），点另一个类型切换。选中按钮 `aria-label` 变成“取消新建…”。
  - 在 `armed` 状态下，类型按钮故意不带 `data-open`（只带 `data-action`），这样即使在 1.9 上遇到旧版留下的就绪状态，也仍能取消/切换；大按钮 `sn-go` 同时带 `data-open="notes" data-item="new:<kind>"`，在 1.9 上点它直接打开编辑器，在旧版上它只是卡片的一部分（点卡片走 `maybeStartCapture()`）。
- 后台 `src/background.ts` 仍处理 `card.action`（仅旧版会触发）和 `card.refresh`（Android 小组件过零点/通知弹出时重建卡片）；`card.action`/`card.refresh` 返回 Promise，NextTodo 最多等 8 秒。后台只读写 `nt.storage`/`nt.device.storage`/`nt.cards`，不调用任何需要界面的 API。
- 旧版没有 `nt.cards` 时安全跳过；NextTodo 1.5 只画 `title/text`（emoji 圆点回退），1.6 画 `html` 但按钮不生效，1.7/1.8 支持 `data-action`，1.9+ 支持 `data-open`。鸿蒙小组件 1.9 起支持 `data-open`。
- 卡片内容在便签页 `render()` 后同步（`scheduleWidgetCards`），但编辑便签时不更新卡片，避免自动保存把每分钟 60 次写入额度耗在卡片上；关闭编辑器后更新。旧版 `card.action` 一次点击会写两次（`device.storage` 标记 + `cards.set`）；1.9 的 `data-open` 不写后台。
- 本地预览的“小组件”模式在 `preview/widget.html`，读取 mock 发布的 `card:quick`，用 shadow root + `cards.css` 画卡片；默认模拟 1.9（点 `[data-open]` 带 `item` 打开 `page.html`），勾选“模拟旧版 NextTodo（1.7/1.8）”或加 `?legacy=1` 时只认 `[data-action]`，通过隐藏的 `preview/background.html` 触发真实后台 `card.action`；预览页还有“模拟过零点刷新（card.refresh）”和“清除速记就绪”按钮。

### 编辑、撤销、键盘

- 撤销按钮（向左转的箭头）可撤销工具栏操作和打字输入；连续打字约 900ms 合并为一步；视图里勾选复选框也进撤销栈
- 工具栏输入通过 `programmaticInput` 避免把工具栏操作产生的 input 事件重复记入撤销栈
- 新建便签（`createNote()` → `openEditor(fresh=true)`）打开后调用 `requestKeyboard(field)`：通过 `nt.ui.showKeyboard()`（NextTodo 1.10+）让 Android 自动弹出输入法；旧宿主没有该函数时安全跳过。NextTodo 新版 `ui.showKeyboard` 只在宿主 activeElement 是 body/null 时先 `frame.focus()`；因此新建便签渲染时**先不聚焦输入框**（`pendingFocus` 对 fresh 置空），让宿主先聚焦 iframe，再监听 iframe `focus` 聚焦输入框；同时有 50ms 兜底定时器（`+` 按钮场景 iframe 已聚焦不会再有 focus 事件）和逐帧检查（最多 30 帧），宿主 `showKeyboard` Promise 完成（键盘已上来）后再收尾。不依赖 `document.hasFocus()`；用户主动点到别的输入框时立即停止，不抢焦点。点铅笔编辑已有便签（`enterEditMode`）仍不自动弹键盘。
- 宿主 NextTodo 1.7.1448+ 会把手机自带字体以 `display: block` 加载，最多等 0.8 秒才换 `swap`（`apps/web/src/plugins/client.ts` 的 `FONTS_MS`，commit `d6907e6`），在 Android 自定义字体手机上打开插件页会让 iframe 内文字先隐去约 0.5 秒（宿主标题“便签”不隐去）。`src/main.ts` 启动时 `showTextBeforeFontsLoad()` 把 `display: block` 的 `FontFace` 改成 `swap`，让文字先用回退字体显示、字体好了再换；只改 `block` 的 face，不动主题字体。
- 键盘弹出时：条目和整篇编辑页的底部格式工具栏都会**随键盘上浮**，但按钮做成 38px 紧凑高度；用户之前要求过这样（宿主底部导航插件改不了）
- 搜索时键盘弹出会隐藏 `+`（`.kb-open #fab`）
- 通过 `window.visualViewport` / `resize` + 当前焦点是否为文本框判断 `kb-open`；注意真机 WebView 行为，改这块后最好在真实 NextTodo/手机上验证

### 便签内部与卡片预览的细节

- 便签内部：默认主题底色（不带标签色），条目之间是 1px 中性分隔线，条目文字 17px 并在行内垂直居中
- 便签查看顶部：只显示**修改时间**（不带“修改”字样）；创建时间放在底部字数同一行：`44 字 · 创建 12月18日`，右侧保存状态
- 卡片预览：条目便签的纯文字条目自动加无序列表圆点；已有有序/无序/勾选框条目保留原标记。默认“紧凑”模式把无序列表和纯文字条目显示为内联 `• `（`previewMarkdown(..., { compactBullets: true })`），去掉 NextTodo `<ul>` 的 20px 左缩进；勾选框仍保留 Markdown，有序列表仍按原样显示。标准模式保留旧的 `* ` / `- ` 列表标记规则；整篇便签不加圆点，用来区分类型
- 卡片预览只显示前 6 个非空行，每行最多 200 字 + 省略号；排序/预览相关逻辑在 `src/notes.ts`

## 4. 代码地图

| 文件 | 内容 |
|---|---|
| `plugin.json` | 名称/描述/版本/API 1.5；`pages`（“便签”）、`settings`（设置页）、`background`、`cards.css`；无权限、无 panels |
| `background.html` / `src/background.ts` | 后台：处理旧版（1.7/1.8）的 `card.action`（`new:entries`/`new:text` → 写 `capture:armed` 并刷新卡片）和 `card.refresh`（重建卡片）；只读写存储和 `nt.cards`，不调用界面 API |
| `src/capture.ts` | 设备本地的“新便签已就绪”类型标记（`entries`/`text`）：`armCapture`/`takeCapture`/`captureArmed`，用 `nt.device.storage` |
| `cards.css` | 卡片 `html` 的样式：紧凑列表、颜色圆点、32×32 “条目”/“整篇”按钮、就绪大按钮（`sn-go`）、窄卡片隐藏标题；只用 `--nt-*` 变量 |
| `index.html` | 页面骨架：`#bar`（搜索/选择栏/排序/标签/更多等）、`#list-view`（chips、grid、empty、选择操作栏）、`#editor-view`（tag-picker、meta、note-paper、entries、format-bar、editor-foot）、`#fab`、`#overlay` 弹层 |
| `settings.html` | 设置页骨架，只放 `#settings` 和 `src/settings.ts` |
| `src/main.ts` | 主逻辑：渲染、编辑、撤销、标签、多选、分享、拖拽、弹层、导入导出、键盘/视口监听；`handleCardItem`/`contextShape`/`clearHostItem` 处理卡片 `data-item` 直达并清掉宿主 item，`requestKeyboard(field)` 调 `nt.ui.showKeyboard()` 并在宿主聚焦 iframe 后恢复输入框焦点，`showTextBeforeFontsLoad` 缓解等字体的文字隐藏；标签选择/管理/表单/颜色状态、`shareNotes`、列表状态 `ui:list` 都在这里 |
| `src/prefs.ts` | 显示偏好：`ui:prefs` 的读写/归一化，`columns`/`entryHeight`/`entryHeightCustom`/`newNote`/`cardHeight`/`pinStyle`/`compactBullets`/`tagLayout`/`showUntagged`，以及把行高、标签布局写入 CSS 变量/根节点 dataset 的 `applyDisplayPrefs()` |
| `src/settings.ts` / `src/settings.css` | 设置页逻辑与样式：便签墙、条目便签、卡片内容、新建便签四组设置，自定义行高滑杆、行高预览、恢复默认；使用 `nt-card`/`nt-segmented`/`nt-button`，只写 `nt.storage` |
| `src/color.ts` | 颜色工具：`COLORS`、`NoteColor`/`TagColor`、预设色近似 hex、`parseHex`、`paintColor`、`colorOrder`、`nearestPreset`、HSV/RGB 转换 |
| `src/picker.ts` | 标签自定义颜色选择器：SV 方块、色相条、十六进制输入，返回可 `setValue` 的 DOM 组件 |
| `src/notes.ts` | 数据模型与存储：`Note`/`Tag`（`color: TagColor \| null`）、`loadAll`/`saveNote`/`saveTag`、导入解析、`previewMarkdown`（预览行数/紧凑圆点）、`compactUnordered`、`mergeCheckboxChange`、`tagNameKey` 等 |
| `src/widgets.ts` | 根据便签生成一张“便签”插件卡片：`title`/`text` 回退 + `html`（标题、“条目”/“整篇”按钮、最近标题、标签颜色圆点、就绪行）；类型按钮带 `data-open="notes"` 与 `data-item`，旧版回退保留 `data-action` |
| `src/i18n.ts` | 中英文文案（`Strings` 类型保证两边键一致） |
| `src/style.css` | 主页面样式，只用 `--nt-*` 变量，无固定颜色/圆角；含列数布局、条目行高变量、竖排三点按钮样式 |
| `preview/build.mjs` | 从 `dist/plugin/index.html` 生成 `preview/page.html`，从 `dist/plugin/settings.html` 生成 `preview/settings.html`，从 `dist/plugin/background.html` 生成 `preview/background.html`，注入 mock |
| `preview/mock.js` | mock `nt`（storage、device.storage、ui、files、format.markdown 等）和示例数据；`page.html?item=...` 会填到 `nt.context.item`；设置页 URL 会设置 `place: "settings"`；`nt.ui.showKeyboard` 会记到 `keyboardCalls` 并模拟宿主聚焦 iframe 时输入框失焦（让测试验证光标恢复），`nt.ui.go` 记到 `goCalls` 并更新 URL/context；`emit` 会等待异步监听器 |
| `preview/theme.js` | 预览主题预设（默认紫、翡翠绿、薄荷玻璃、海洋蓝、暖阳橙、粉紫，含浅/深色）；`?theme=mint&dark=1` 通过 `--nt-*` 设置变量，`phone.html` 的主题下拉也用这份 |
| `preview/components.js` | mock `nt-button`、`nt-icon`、`nt-empty`、`nt-markdown`、`nt-card`、`nt-segmented` 等 |
| `preview/serve.mjs` | 本地预览 HTTP 服务（默认 127.0.0.1:5173） |
| `preview/test.mjs` | headless Chrome 功能测试（当前 273 项，含卡片发布、颜色排序、1.9 `data-open` 直达编辑器、item 消费后清地址/切标签回来不重开、`showKeyboard` 调用及模拟宿主失焦后输入框恢复焦点、旧版就绪大按钮与取消切换、重复点同一 item、切语言不误触发、字体 `display:block` 改 `swap`、标签默认/自定义色/选择器新建/管理删除/卡片与筛选条着色、标签拖曳与键盘排序、便签手动拖曳/键盘排序与置顶边界、标签全部展开/隐藏未分类/未分类默认最后、多选/单条分享与退出多选、列表筛选/排序/滚动跨页面重建恢复、整篇便签列表回车续写与 Shift+Enter 普通换行、2×2 标题与长方形按钮、中性大按钮、主题切换、`card.action`/`card.refresh` 预览、设置页全部显示偏好、紧凑列表与数据不变、竖排三点与宿主返回） |
| `preview/shots.mjs` | 生成根目录 5 张打包截图 + `preview/out/` 布局/主题/设置页/宽屏详情截图 |
| `preview/widget.html` | 模拟手机桌面“插件卡片”小组件：shadow root + `cards.css` 画 `card:quick` 的 `html`；默认按 1.9 处理 `[data-open]`（带 `item` 打开 `page.html`），勾选“模拟旧版”或 `?legacy=1` 时只处理 `[data-action]`，通过隐藏的 `preview/background.html` 跑真实后台 `card.action`/`card.refresh` |
| `preview/cdp.mjs` | 启动 Chrome/Edge CDP 与本地服务器 |
| `README.md` / `README.en.md` | 用户说明；发布前必须保持中英文结构和“怎么用/权限”等章节 |

`src/main.ts` 里值得先找的函数：

- `renderHeader`、`renderList`、`noteCard`、`visibleNotes`、`compareNotes`：顶栏/卡片/排序
- `loadListUi`、`saveListUi`、`scheduleSaveListUi`、`restoreListScroll`、`selectFilter`：通过 `nt.device.storage` 记住列表的筛选/排序/滚动；`shareNotes`：与复制相同的正文分享，完成后调用方退出多选
- `renderNote`、`renderEntriesView`、`renderEntriesEdit`、`createEntryEditRow`、`createTextEditRow`：两种便签的查看/编辑
- `attachDragHandle`：条目拖拽排序（编辑模式左侧手柄）
- `attachNoteDragHandle`、`reorderVisibleNotes`、`moveVisibleNote`：便签手动排序的卡片拖拽、键盘移动和可见列表/置顶分组边界；`queueNoteOrderSave`/`rememberNoteInOrder` 管理 `noteOrder` 写入
- `attachTagDragHandle`、`reorderTags`、`moveTag`：标签管理面板的拖拽/键盘排序与 `tagOrder` 写入
- `startSelecting`、`updateSelectionUi`、`bulkApply`、`bulkTag`、`openBulkTagSheet`：多选
- `openTagSheet`/`buildTagSheet`（标签管理）、`openTagPicker`/`buildTagPicker`（标签选择/新建）、`openTagForm`/`buildTagForm`/`submitTagForm`（新建/编辑/删除）、`deleteTag`、`refreshOpenTagList`：标签流程；`src/color.ts`/`src/picker.ts` 负责颜色
- `openSheet`、`buildKindSheet`、`convertKind`：通用弹层/新建类型/类型转换
- `undoEdit`、`rememberTypingUndo`、`editLines`：撤销与工具栏
- `syncSoftKeyboard`、`refitActiveEntry`、`requestKeyboard(field)`：键盘/视口；`requestKeyboard` 在新便签编辑器打开后调用 `nt.ui.showKeyboard()`（1.10+），并在宿主聚焦 iframe 后恢复原输入框焦点/选区（修复键盘弹出但光标不在输入框）
- `reload`、`mergeImport`：远端变化合并、导入
- `handleCardItem`、`handleCardItemNow`、`clearHostItem`、`contextShape`、`newItem`：处理 NextTodo 1.9 卡片按钮带来的 `nt.context.item`（`new:entries`/`new:text` 新建对应类型便签，其他值为便签 id 直接打开）；用去掉 `item` 的 context JSON 区分“再次点卡片”和普通语言/主题变化；有未保存内容时只提示，不丢内容；处理完用 `nt.ui.go("page", {id:"notes"})` 清掉宿主 URL 里的 item
- `maybeStartCapture`：旧版（1.7/1.8）页面可见/获得焦点时消费 `capture:armed` 的类型；若 `nt.context.item` 已存在则只清掉旧标记，不再新建第二个
- `showTextBeforeFontsLoad`：启动时把宿主用 `display: block` 加载的手机字体改为 `swap`，避免插件页文字先隐去半秒

## 5. 本地预览、测试与发布

### 本地查看（先看效果，不要每次推送）

```powershell
# 在项目目录
npm run preview     # build + preview/build.mjs + serve，http://127.0.0.1:5173/
npm run preview:serve   # 只起 5173 服务（dist/preview 已构建时）
npm run dev         # NextTodo 开发者模式服务，http://127.0.0.1:5174/
```

- **模拟页面（普通浏览器即可，手机外框）**：打开 http://127.0.0.1:5173/ ，默认显示 390×844 的手机外框，可在顶部切换列表/查看/编辑/标签、深色/浅色和中文/英文；内部是 `preview/page.html?demo=1&lang=zh`，用示例数据；它是 mock，不是真实账号数据。原始的模拟页地址是 `http://127.0.0.1:5173/preview/page.html?demo=1&lang=zh`
- **小组件预览**：手机外框顶部点“小组件”，显示一张 2×2“便签”卡片（左上角“便签”、右上角“条目”“整篇”两个类型按钮、约 5 行带标签颜色圆点的标题）的模拟桌面；默认模拟 NextTodo 1.9：点“条目”或“整篇”直接进入对应新建编辑器，点卡片空白处打开便签页列表。勾选预览页的“模拟旧版 NextTodo（1.7/1.8）”（或 `widget.html?legacy=1`）后，点类型按钮会通过真实后台把对应类型就绪，列表清空并变成“新建条目便签”/“新建整篇便签”的大按钮，再点这个大按钮（卡片本身）进入对应编辑器。预览页的“模拟过零点刷新（card.refresh）”和“清除速记就绪”用来验证 `card.refresh` 和恢复普通状态。
- **主题预览**：手机外框顶部“主题”下拉可切换默认紫、翡翠绿、薄荷玻璃（对应截图里的亮薄荷主色容器主题）、海洋蓝、暖阳橙、粉紫；配合“深色”查看浅/深色。直接给 `page.html` 或 `widget.html` 加 `?theme=mint&dark=1` 也可。`preview/theme.js` 里的 `mint` 主题故意保留亮的 `--nt-primary-container: #a5efd0`，用来确认就绪大按钮不再使用它、而是中性 `--nt-surface-container`。
- **手机布局与触摸模拟**：`npm run preview` 的手机外框只模拟宽高；需要触摸拖动/长按多选时，用电脑浏览器的设备触摸模拟，或直接看 `preview/test.mjs`（它用 headless Chrome 390×844 + 真实触摸事件驱动）和 `preview/shots.mjs`（2x 手机截图）。电脑端 NextTodo 开发者模式主要是真实宿主/数据验证，不能替代真机 Android 软键盘和性能验证；涉及键盘、拖动、长按手势的改动，最终仍建议真机确认
- 手机外框的“模拟切标签回来”只 `location.reload()` iframe 一次，模拟 NextTodo 重建插件页；不要再写成先跳到 `demo=1` 页面再回来，那样会闪两次。
- **真实 NextTodo 预览**：电脑端 NextTodo 设置 → 插件 → 先“从文件安装”一次 `dist/plugin.zip`，再在设置 → 插件底部打开**开发者模式**；`npm run dev` 在 5174 上自动重编译，改代码后页面自动刷新，无需推送
- 改了 `plugin.json` 后，开发者模式/手机需要重新 build 并安装；普通代码改动不需要
- 模拟页的 `nt.format.markdown` 是简化的，**不能完全代表真实 NextTodo 的 Markdown 渲染**。修改卡片预览/列表标记这类问题，最好同时用真实 NextTodo 或检查实际 HTML/类名规则
- 注意：删除源码文件后 `npm run build` 不一定会清掉 `dist/plugin` 里的旧文件；本次删除 panel 时曾出现旧 `panel.html` 残留，需先 `Remove-Item -Recurse -Force dist` 再 build（或在构建后检查 `dist/plugin` 文件列表）

### 改动后检查

```powershell
npm run build
node preview/build.mjs
node preview/test.mjs        # 当前 251 项
npm run check -- --strict
node preview/shots.mjs       # 重新生成根目录 5 张截图和 preview/out
```

- **检查顺序的坑**：`npm run check -- --strict` 会比较 `dist/plugin.zip` 的 mtime 和项目里其他文件；`node preview/build.mjs` 会重写 `preview/page.html`、`preview/background.html`，使它们比 zip 新，直接 check 会报“preview\... 和上次打包时不一样了”。因此实际顺序应为：`npm run build` → `node preview/build.mjs` → `node preview/test.mjs` → **再 `npm run build`** → `npm run check -- --strict` → `node preview/shots.mjs`。`shots.mjs` 会改根目录截图和 `preview/out/`，所以它放在 check 之后。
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
- 标签和便签的拖曳排序用独立的手柄按钮（不能把 `<button>` 嵌套在便签卡片或标签行按钮里）；便签手动排序是排序菜单里的一个模式，不要做成拖动就悄悄改排序模式。置顶便签始终在未置顶便签之前，拖拽/键盘移动都要限制在各自分组内。
- 列表标签默认仍是一行横向滑动；“全部展开”是换行显示所有标签的替代模式（用户要的是一眼看到所有标签，不一定非要缩略图）。未分类是特殊筛选、不是真实标签，不能参与标签排序，默认排在所有标签之后；用“未分类筛选”的显示/隐藏开关处理，不要把它塞进标签排序里。
- 标签面板默认显示列表，打开时不自动聚焦/弹键盘；点“新建标签”或搜索新名字后才打开表单并聚焦名称；新建默认选“默认”色；保存后回到列表（用户 2026-12-31 要求参考本体优化添加流程，覆盖了旧版“打开就显示表单、必须选颜色、留在表单”的做法）
- 分享必须和单条“复制文本”一致：只分享 `note.text`（正文，不含标题），多条用空行分隔；多选分享完成后必须退出多选（用户明确要求，不要只分享不退出）。宿主没有分享/分享不支持时退回复制。
- 列表筛选/排序/滚动要按设备记住；NextTodo 切页重建插件页的行为仍在，插件无法阻止，只能恢复状态；不要把筛选/排序存到 `nt.storage`（那会跨设备同步），用 `nt.device.storage` 的 `ui:list`。
- 标签列表不要再被 flex 压扁；`.tag-list { flex: none; }`、`.sheet-body { min-height: 0; }`
- “接下来”面板已移除，不要擅自加回面板；用户明确觉得和原 UI 冲突
- 本次没有接入图片/附件；平台限制每个插件 1 MB，用户问过，这是平台上限，插件无法提高
- 手机小组件用 NextTodo 的“插件卡片”，不要试图在插件里画原生桌面小组件。**NextTodo 1.9 起**用 `data-open="notes"` + `data-item="new:entries"|"new:text"` 让类型按钮直接打开对应新建编辑器；**旧版 1.7/1.8** 不认 `data-open`，保留 `data-action` → 后台 `capture:armed` → 就绪大按钮 → 再点卡片的回退，并且 armed 状态下类型按钮故意不带 `data-open`，这样在 1.9 上遇到旧标记也能取消/切换。再点一次同一个类型按钮要能取消回列表，不要做成只能进不能退。不要做假输入框；NextTodo 1.10+ 的新建便签用 `nt.ui.showKeyboard()` 自动弹出输入法，新版宿主聚焦 iframe 后插件必须把光标放回原输入框（`requestKeyboard(field)` 的 rAF + Promise 兜底）；旧版仍由 Android 系统决定（WebView 不会因脚本 focus 自动弹出）。
- 卡片 `data-item` 是一次性动作：处理完必须 `nt.ui.go("page", { id: "notes" })` 清掉宿主 URL 里的 `item`，否则手机切标签回来重新挂载同一地址会再次打开新建页；不要只靠 `contextShape` 去重。
- 插件页文字先隐去约 0.5 秒是宿主 1.7.1448+ 等手机字体的行为（`client.ts` 的 `FONTS_MS=800`，`display:block`）；启动时把 `block` 改 `swap` 是当前缓解，若宿主以后修复可移除。
- 早期（v1.7.0 及以前）卡片没有按钮，只能整张卡片打开发布插件的第一个页面；用户当时决定做成纯快捷入口：2×2、左上角小标题“便签”+ 5 行带标签颜色圆点的最近标题、不写引导语、不加顶部快速输入栏。v1.8.0 保留这些视觉决定，只新增右上角“条目”“整篇”两个类型按钮和就绪状态；“便签”仍不要用 `value` 大字：卡片标题位必填且在小字之上，用 `value` 会把标题顶到下面且无法真正置顶；保持小标题在左上角最接近原生“接下来”
- 后台按钮处理函数不能调用 `nt.ui.go`、`quickAdd`、`confirm`、`choose` 等需要界面的 API；`card.action`/`card.refresh` 的写操作必须放在返回的 Promise 里（NextTodo 最多等 8 秒），不要留给 `setTimeout`。App 未打开时后台可能被临时加载，所以不能假设页面或定时器还在。
- `plugin.json` 的 `api` 设为 `1.5`：`cards` 配置最低需要 1.5；官方指南说明只为卡片按钮不用把 `api` 提到 1.7/1.9，旧版会退化（1.5 只画 `title/text`，1.6 画 `html` 但按钮不生效，1.7/1.8 认 `data-action`，1.9 起认 `data-open`）。`card.action`/`card.refresh` 只在 1.7 起触发，`data-open` 需要 1.9+，`nt.ui.showKeyboard` 需要 1.10+；`requestKeyboard()` 已做存在性判断，旧宿主安全跳过，因此 `api` 不用提到 1.10。
- 卡片 `html` 最多 16KB（当前约 1-2KB）、`cards.css` 最多 8KB（当前约 2KB）；按钮至少 32×32，不能依赖动画或脚本，不能加载网络资源；样式只用 `--nt-*` 变量。
- 2×2 卡片内容宽约 115px，不要用 120px 阈值隐藏标题（`@container (max-width: 96px)` 只照顾 1×1）；预览按 144×166px 模拟真机 2×2。
- 就绪大按钮不要用 `--nt-primary-container`/主色实心大块；用中性 `--nt-surface-container` + `--nt-outline-variant` 描边 + `--nt-primary` 文字，换主题时才不会突兀。
- 按颜色排序：预设色顺序必须与 NextTodo 文件夹颜色调色板一致（`red, orange, amber, yellow, lime, green, teal, cyan, blue, indigo, purple, pink, brown, gray`），自定义色按色相排在预设色之后，无颜色/无标签排最后
- 编辑便签时不更新插件卡片，避免自动保存和卡片同步一起耗掉每分钟 60 次写入额度
- 设置页使用 `plugin.json` 的 `settings`，由宿主在插件页标题旁放齿轮，电脑端也可从插件详情页进入；显示偏好存 `nt.storage` 的 `ui:prefs`（跨设备同步），不要挪到 `nt.device.storage`，否则设置页和便签页不会通过 `data` 事件即时同步
- 便签墙列数用 `document.documentElement.dataset.columns`（`auto`/`2`/`3`/`4`）驱动 `.grid` 的 `grid-template-columns`；条目行高用 `--entry-row-height`/`--entry-line-height`，默认中 = 52px/1.65；自定义 16–120px，只改条目便签，整篇便签不动；自定义会同时收紧行高，查看模式去掉额外上下内边距，编辑模式保留最小 28px 触控高度
- 条目菜单改为自绘竖排三点 SVG，视觉宽 32px，`::before` 扩到 44px 触控区；不要改回宿主没有的 `ellipsis-vertical` 图标名，也不要缩到小于 44px 的可点范围
- 不要给便签详情/编辑页再加插件自己的返回按钮：NextTodo 已经根据 `nt.ui.onBack` 层显示返回（手机左上角“‹ 便签”、电脑标题上方路径），再加会重复；用户 2027-01-02 明确反馈“电脑端这个显示还是很丑，手机端重复了”，所以 v1.11.0 的 `#back-btn`/`.note-back`/`backToNotes`/`leaveNote` 已移除。编辑模式先退出编辑、查看模式回列表的行为仍由 `editorDrop`/`editLayerDrop` 两层负责
- 设置页的自定义行高滑杆只在选中“自定义”时显示；`settings.css` 必须有 `[hidden] { display: none !important; }`，否则 `.custom-height { display:flex }` 会把隐藏的滑杆又显示出来
- 卡片高度用 `--card-height`（紧凑 132 / 标准 156 / 宽松 180），卡片正文露出几行由高度决定，不再提供“正文预览行数”设置（用户反馈这个设置容易和高度重复）；置顶标记只留图标时卡片和详情页都隐藏文字，保留 `<nt-icon name="flag">` 和 `aria-label`/`title`，按钮仍为 44px 可点区域
- 不再提供“默认排序”设置（用户反馈没意义）；排序仍由右上角排序按钮按设备记在 `ui:list`，置顶优先的逻辑不变
- 桌面小组件 2×2 标题行：`.sn-head` 最小高度 28px，`.sn-type` 改成 `width:auto` + 左右内边距的长方形按钮（高 28px），最近便签行高 18px、标题字号 13px；不要改回 32×32 正方形，否则小尺寸桌面上列表容易被截
- 紧凑无序列表只改显示：卡片预览用 `previewMarkdown(..., { compactBullets: true })`，详情用 `compactUnordered()`，圆点写成内联 `• `，去掉 `<ul>` 的 20px 左缩进；复选框仍交给 `nt-markdown`，从详情勾选时用 `mergeCheckboxChange()` 只取复选框变化，绝不能把 `• ` 写回存储的 Markdown
- 用户偏好：中文回复；手机优先；喜欢 ColorNote 的条目/卡片感；不喜欢多余文字（如“修改”标签、重复标题、多余标签行）和拥挤的 chrome；直接做合理设计再说明，不要反复请示细枝末节

## 7. 已知限制/可留意

- 模拟预览是示例数据；真实 NextTodo 预览需要在电脑端 NextTodo 安装插件并开开发者模式（见第 5 节）
- 模拟示例数据现在同时包含 `kind: "entries"` 和 `kind: "text"`：条目便签卡片会显示自动圆点，整篇便签不会。之前示例数据全是条目便签，用户看到纯文字卡片上的圆点会误以为整篇便签也被自动加了圆点；不要把示例数据全部改回没有 `kind` 的旧写法。`preview/mock.js` 还会在加载时给旧示例数据里缺 `kind` 的 n3/n12/n10/n5/n11/n6/n7/n8 补上 `text`，不用清浏览器缓存也能看到区别
- 小组件需要较新的 NextTodo（支持 `nt.cards` / 接口 1.5 的“插件卡片”）；旧版上插件照常使用，只是不发布卡片。卡片的排版由 NextTodo 决定（标题、大字、说明、可选进度），2×2 时内容会按尺寸截断
- 小组件卡片按钮在 1.7/1.8 只能回调后台（`data-action`），不能打开输入界面、页面、确认框或选择面板；用户还要再点一次卡片才进入编辑器。NextTodo 1.9 起 `data-open`/`data-item` 可直接打开插件页面（Android 小组件、桌面菜单栏/桌面小组件、其他插件页面；鸿蒙 1.9 起也支持），本插件已用它在 1.9+ 一键打开新建编辑器；1.5/1.6 上按钮不生效。
- `card.action`/`card.refresh` 后台在 App 未打开时可能被临时加载，必须在 8 秒内完成；当前 `putCard()` 会 `loadAll()` 读取全部便签，便签特别多时注意耗时（先观察真机，必要时再做最近便签缓存）。
- NextTodo 1.10+ 已提供 `nt.ui.showKeyboard()`；v1.9.1528 起宿主在弹出前会先 `frame.focus()`，普通插件页的键盘才能弹，但会丢掉 iframe 内输入框焦点；插件已在调用后恢复输入框焦点。旧版 NextTodo（1.9 及以前）没有该接口，仍需再点一下输入框；点铅笔编辑已有便签仍不自动弹（设计如此）。不要用假事件/合成点击去骗键盘。
- 宿主 NextTodo 1.7.1448+ 在 Android 自定义字体手机上打开插件页时，iframe 内文字会先隐去约 0.5 秒（`client.ts` 的 `FONTS_MS=800`，`display:block`）；插件启动时已把这类 face 改成 `swap` 缓解。宿主标题“便签”不在 iframe 内，所以不会隐去。若以后仍出现，先检查宿主是否又改了字体加载方式。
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
