# 字体（dsh-font）

只改字体的 DSH 插件：界面与正文、代码、终端使用的字体和字号都在插件自己的页面里设置，不涉及配色。

## 中文

1. 打开侧栏的 **插件** 页，在「已安装」里点开 **字体**（这是本插件自己的页面）。
2. 点每行右侧的字体名，会展开可搜索的字体列表：列表只列**本机真正装了**的字体，每项都用它自己渲染一行预览（`永 Aa 0123`），点一下即应用。
3. 列表完全来自本机，没有内置候选。想要的字体不在列表里：先在系统里安装，再点 **重新扫描**；或直接在列表底部输入字体名。读不到列表时（浏览器不支持或拒绝授权）也用手动输入。
4. 字号用加减按钮或直接输入调整。**使用默认字体** / 留空表示回到默认字体，页面底部的 **恢复默认** 会清掉本插件写入的全部改动。

说明：

- 字体值写入 DSH 外观插件的字体设置，由官方外观运行时作用到界面上，因此与 **设置 → 通用** 里「字号大小」行展开后的字体项是同一份数据，两边保持一致。
- 字号范围：正文 10–22 px、代码 10–16 px、终端 10–20 px。
- 卸载本插件后，已经设置好的字体仍会保留；需要还原时到 **设置 → 通用 → 字号大小** 里改回默认。
- 本插件不修改配色、不注册主题；只有你点「扫描本机字体」时才读取本机字体列表，且不会发送到任何地方。

## English

A font-only DSH plugin: the interface and body, code, and terminal typefaces and their sizes are set on the plugin's own page, with no color changes.

1. Open **Plugins** in the sidebar and pick **Font** under Installed — that is this plugin's own page.
2. Click a font name on the right of a row to read and open this computer's font list (the desktop app reads it directly; a browser asks once for permission). Each entry is previewed in its own face (`永 Aa 0123`); click one to apply it.
3. The list comes entirely from this computer — there is no built-in catalogue. If your font is missing, install it on the system and press **Scan again**, or type its name at the bottom of the list. When the list cannot be read (unsupported client or declined permission), use the field.
4. Sizes use the − / + buttons or direct input. **Use the default font** (or an empty value) restores the default stack, and **Restore defaults** at the bottom clears everything this plugin wrote.

Notes:

- The values are written into the appearance plugin's font settings and applied by the official appearance runtime, so they are the same data as the font fields behind the **Font size** row under **Settings → General**.
- Size ranges: body 10–22 px, code 10–16 px, terminal 10–20 px.
- Removing the plugin keeps the values; reset them under **Settings → General → Font size**.
- The plugin changes no colors and registers no theme; the local font list is read only when you press “Scan this computer”, and is never sent anywhere.