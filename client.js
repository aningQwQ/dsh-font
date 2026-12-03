/**
 * dsh-font —— 浏览器半边。
 *
 * 在「插件 → 字体」这个 bundle 自己的页面上渲染字体设置（plugins.bundle.config）。
 * 字体值属于外观（ui-theme）插件的设置命名空间：本插件只做入口，读写都走
 * ctx.configForms 暴露的同一份配置表单，字体由官方外观运行时写到 body 上，
 * 因此不自己写字体变量，也不与「设置 → 通用」里的字号行互相覆盖。
 *
 * 字体是「挑」出来的，不是背出来的：页面用 canvas 度量逐个检测候选字体是否真的
 * 装在本机，点击字体名打开可搜索的列表并逐项预览；Chromium 下还可以调用
 * queryLocalFonts() 扫描本机全部字体；最后仍保留手动输入。
 */
window.__ModuleLoader__.load({
  id: 'dsh-font',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback } = React

    /** 本插件包名，同时是 bundle 配置槽的 key。 */
    const PKG = 'dsh-font'
    /** 文案命名空间。 */
    const NS = 'dsh-font'
    /** 外观插件拥有的设置命名空间（字体项就在这里）。 */
    const NAMESPACE = 'ui-theme'

    /** 字体家族字段，键是外观里的字体角色。 */
    const FAMILY_FIELDS = {
      text: 'textFontFamily',
      code: 'codeFontFamily',
      terminal: 'terminalFontFamily',
    }
    /** 字号字段。 */
    const SIZE_FIELDS = { text: 'fontSize', code: 'codeFontSize', terminal: 'terminalFontSize' }
    /**
     * 字号的允许范围，与外观插件 FONT_SIZE_SPECS 保持一致；越界的写入会被
     * Host 拒绝，所以这里先夹紧再提交。
     */
    const SIZE_SPECS = {
      text: { min: 10, max: 22, fallback: 14 },
      code: { min: 10, max: 16, fallback: 11 },
      terminal: { min: 10, max: 20, fallback: 13 },
    }
    /** 三个可调的字体角色。 */
    const ROLES = ['text', 'code', 'terminal']

    /** 全部可重置字段。 */
    const EDITABLE_FIELDS = [
      FAMILY_FIELDS.text, FAMILY_FIELDS.code, FAMILY_FIELDS.terminal,
      SIZE_FIELDS.text, SIZE_FIELDS.code, SIZE_FIELDS.terminal,
    ]

    /** CSS 字体通用族名，必须保持不带引号。 */
    const GENERIC_FAMILIES = new Set([
      'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif',
      'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong', '-apple-system', 'blinkmacsystemfont',
    ])

    /**
     * 候选字体：按「先中文、再界面、再代码」的实用顺序排列（检测后只显示真正
     * 装了的），另外允许 queryLocalFonts() 把本机其余字体补进来。
     */
    const BASE_FONTS = [
      // 中文
      'HarmonyOS Sans SC',
      'Noto Sans CJK SC',
      'Noto Serif CJK SC',
      'Noto Sans Mono CJK SC',
      'Noto Sans SC',
      'Noto Serif SC',
      'Source Han Sans SC',
      'Source Han Serif SC',
      '思源黑体',
      '思源宋体',
      '霞鹜文楷',
      'LXGW WenKai',
      'LXGW WenKai Mono',
      '霞鹜文楷等宽',
      '更纱黑体 SC',
      'Sarasa Gothic SC',
      'Sarasa Mono SC',
      '文泉驿正黑',
      'WenQuanYi Zen Hei',
      '文泉驿微米黑',
      'WenQuanYi Micro Hei',
      '文泉驿等宽正黑',
      'WenQuanYi Zen Hei Mono',
      '苹方-简',
      'PingFang SC',
      '微软雅黑',
      'Microsoft YaHei',
      '冬青黑体简体中文',
      'Hiragino Sans GB',
      '宋体',
      'SimSun',
      '黑体',
      'SimHei',
      '楷体',
      'KaiTi',
      '仿宋',
      'FangSong',
      '等线',
      'DengXian',
      'Noto Sans TC',
      'Noto Sans HK',
      // 界面
      'Inter',
      'SF Pro Text',
      'Segoe UI',
      'Helvetica Neue',
      'Arial',
      'Roboto',
      'Ubuntu',
      'Cantarell',
      'Noto Sans',
      'Noto Serif',
      'DejaVu Sans',
      'Liberation Sans',
      'Fira Sans',
      'IBM Plex Sans',
      'Source Sans 3',
      'HarmonyOS Sans',
      // 代码
      'JetBrains Mono',
      'Fira Code',
      'Cascadia Code',
      'Cascadia Mono',
      'SF Mono',
      'Menlo',
      'Consolas',
      'Source Code Pro',
      'IBM Plex Mono',
      'Noto Sans Mono',
      'DejaVu Sans Mono',
      'Liberation Mono',
      'Ubuntu Mono',
      'Hack',
      'Iosevka',
      'Victor Mono',
      'MesloLGS Nerd Font Mono',
      'MesloLGL Nerd Font Mono',
      'FantasqueSansM Nerd Font Mono',
      'Adwaita Mono',
      'Bitstream Vera Sans Mono',
      'Monaco',
    ]

    /** 额外搜索词，让「霞鹜/文楷 wenkai」「雅黑 yahei」这类名字都能被搜到。 */
    const SEARCH_ALIASES = {
      '霞鹜文楷': 'lxgw wenkai xiawu wenkai',
      'LXGW WenKai': 'lxgw wenkai 霞鹜',
      'LXGW WenKai Mono': 'lxgw wenkai mono 霞鹜 等宽',
      '霞鹜文楷等宽': 'lxgw wenkai mono 霞鹜 等宽',
      '更纱黑体 SC': 'sarasa 更纱',
      'Sarasa Gothic SC': 'sarasa 更纱',
      'Sarasa Mono SC': 'sarasa mono 更纱 等宽',
      '文泉驿正黑': 'wenquanyi wqy 文泉驿',
      'WenQuanYi Zen Hei': 'wenquanyi wqy 文泉驿',
      '文泉驿微米黑': 'wenquanyi wqy microhei 文泉驿',
      'WenQuanYi Micro Hei': 'wenquanyi wqy 文泉驿',
      '文泉驿等宽正黑': 'wenquanyi wqy mono 文泉驿 等宽',
      'WenQuanYi Zen Hei Mono': 'wenquanyi wqy mono 文泉驿 等宽',
      '苹方-简': 'pingfang 苹方',
      'PingFang SC': 'pingfang 苹方',
      '微软雅黑': 'yahei msyh 微软雅黑',
      'Microsoft YaHei': 'yahei msyh 微软雅黑',
      '思源黑体': 'source han sans 思源',
      'Source Han Sans SC': 'sourcehan 思源',
      '思源宋体': 'source han serif 思源',
      'Source Han Serif SC': 'sourcehan 思源',
      'Noto Sans CJK SC': 'noto cjk 思源',
      'Noto Serif CJK SC': 'noto cjk 思源 serif',
      'Noto Sans Mono CJK SC': 'noto cjk mono 思源 等宽',
      'JetBrains Mono': 'jetbrains jb',
      'Fira Code': 'firacode',
      'Cascadia Code': 'cascadia',
      'Consolas': 'console',
      '等线': 'dengxian',
      '楷体': 'kaiti',
      '宋体': 'songti simsun',
      '黑体': 'heiti simhei',
      '仿宋': 'fangsong',
    }

    /**
     * 把用户输入整理成合法的 CSS font-family 列表：按逗号分段，去掉引号、反斜杠、
     * 尖括号和控制字符，非通用族名一律加双引号。与外观插件的规范化规则一致，
     * 因此外观插件再规范化一次也不会改变结果。
     * @param {string} value 用户输入或已保存的字体列表。
     * @returns {string} 规范化后的列表；没有任何名字时为空串。
     */
    function normalizeFontFamily(value) {
      return String(value)
        .split(',')
        .map(name => name.replace(/["'\\<>\u0000-\u001f\u007f]/gu, '').replace(/\s+/gu, ' ').trim())
        .filter(name => name !== '')
        .map(name => (GENERIC_FAMILIES.has(name.toLowerCase()) ? name : `"${name}"`))
        .join(', ')
    }

    /** 一个字体名的带引号形式。 */
    function quoteFamily(name) {
      return `"${name.replace(/["\\]/gu, '')}"`
    }

    /** 一个字体名对应的 CSS font-family 值（加引号，带通用族兜底）。 */
    function cssFamily(name, role) {
      return `${quoteFamily(name)}, ${role === 'code' ? 'monospace' : 'sans-serif'}`
    }

    /* ------------------------------------------------------------------ *
     * 字体检测：用 canvas 量三种通用族的文字宽度，宽度变了说明这个字体真的
     * 参与渲染，也就是装在本机。结果按字体名缓存。
     * ------------------------------------------------------------------ */
    const detectCache = new Map()
    let measureContext

    function getMeasureContext() {
      if (measureContext !== undefined) return measureContext
      measureContext = null
      try {
        if (typeof document !== 'undefined') {
          const canvas = document.createElement('canvas')
          measureContext = canvas.getContext('2d') ?? null
        }
      } catch (_failure) {
        measureContext = null
      }
      return measureContext
    }

    /** 该字体是否参与渲染（已安装）。没有 canvas 时返回 null（无法判断）。 */
    function isInstalledFamily(name) {
      const ctx = getMeasureContext()
      if (ctx === null) return null
      if (detectCache.has(name)) return detectCache.get(name)
      const sample = 'mmmwwww 汉字字形测试 0123'
      let installed = false
      for (const generic of ['serif', 'sans-serif', 'monospace']) {
        try {
          ctx.font = `48px ${generic}`
          const baseline = ctx.measureText(sample).width
          ctx.font = `48px ${quoteFamily(name)}, ${generic}`
          const candidate = ctx.measureText(sample).width
          if (Math.abs(candidate - baseline) > 0.01) {
            installed = true
            break
          }
        } catch (_failure) {
          // 度量失败按「未安装」处理，不影响其余字体
        }
      }
      detectCache.set(name, installed)
      return installed
    }

    const DICTS = {
      en: {
        summary: 'Typefaces for the interface, code, and terminal',
        intro: 'Only typefaces and their sizes change here. Click a font name to pick or search installed fonts, or type one by hand; an empty font means the default stack.',
        groupFamily: 'Fonts',
        groupSize: 'Sizes',
        'family.text.label': 'Interface and body',
        'family.text.hint': 'Used across the interface and conversation text.',
        'family.code.label': 'Code',
        'family.code.hint': 'Used for code blocks, inline code, and tool output.',
        'family.terminal.label': 'Terminal',
        'family.terminal.hint': 'Used for the sidebar terminal.',
        'pick.button': 'Choose a font for',
        'pick.listLabel': 'Available fonts',
        'pick.default': 'Use the default font',
        'pick.none': 'Default font',
        'pick.search': 'Search font names',
        'pick.scan': 'Scan this computer',
        'pick.scanning': 'Scanning…',
        'pick.scanDone': 'Local fonts scanned; more are searchable now.',
        'pick.scanUnsupported': 'This client cannot scan local fonts; the list shows detected common fonts only.',
        'pick.scanDenied': 'Scanning was declined; the list shows detected common fonts only.',
        'pick.installed': '{n} installed',
        'pick.showAll': 'Show uninstalled',
        'pick.onlyInstalled': 'Installed only',
        'pick.installedTag': 'installed',
        'pick.notInstalled': 'not installed',
        'pick.noMatch': 'No matching font — try another word, or type the name below.',
        'pick.tooMany': 'Showing the first 300 of {n}; type more to narrow it down.',
        'pick.manual': 'Or type a font name',
        'pick.use': 'Use',
        'pick.loading': 'Detecting available fonts…',
        'pick.detectUnknown': 'This client cannot detect installed fonts; every name is listed.',
        'size.text.label': 'Body size',
        'size.text.hint': 'Conversation content',
        'size.code.label': 'Code size',
        'size.code.hint': 'Code blocks and inline code',
        'size.terminal.label': 'Terminal size',
        'size.terminal.hint': 'Sidebar terminal',
        'size.unit': 'px',
        'size.increase.text': 'Increase body font size',
        'size.decrease.text': 'Decrease body font size',
        'size.increase.code': 'Increase code font size',
        'size.decrease.code': 'Decrease code font size',
        'size.increase.terminal': 'Increase terminal font size',
        'size.decrease.terminal': 'Decrease terminal font size',
        'preview.title': 'Preview',
        'preview.text': 'Font preview — 中文排版 Aa 0123',
        'preview.code': 'const font = "code"; // code font',
        reset: 'Restore defaults',
        'status.saving': 'Saving…',
        'status.saved': 'Saved',
        'status.failed': 'Save failed — try again',
        loading: 'Reading font settings…',
        unavailable: 'The appearance font settings are not available in this client, so this page cannot read or write fonts.',
        readonly: 'These settings are read-only in the current profile.',
      },
      zh: {
        summary: '界面、代码与终端的字体',
        intro: '这里只改字体与字号，改完立即生效。点每行右侧的字体名，可以从本机已安装的字体里搜索、挑选，也可以手动输入；留空表示使用默认字体。',
        groupFamily: '字体',
        groupSize: '字号',
        'family.text.label': '界面与正文',
        'family.text.hint': '用于整个界面与会话正文。',
        'family.code.label': '代码',
        'family.code.hint': '用于代码块、行内代码与工具输出。',
        'family.terminal.label': '终端',
        'family.terminal.hint': '用于侧栏终端。',
        'pick.button': '选择字体',
        'pick.listLabel': '可用字体',
        'pick.default': '使用默认字体',
        'pick.none': '默认字体',
        'pick.search': '搜索字体名',
        'pick.scan': '扫描本机字体',
        'pick.scanning': '扫描中…',
        'pick.scanDone': '已扫描本机字体，列表里可以搜到更多。',
        'pick.scanUnsupported': '当前客户端不支持扫描本机字体，列表里只列出已检测到的常见字体。',
        'pick.scanDenied': '扫描没有获得授权，列表里只列出已检测到的常见字体。',
        'pick.installed': '已安装 {n} 个',
        'pick.showAll': '显示未安装',
        'pick.onlyInstalled': '只看已安装',
        'pick.installedTag': '已安装',
        'pick.notInstalled': '未安装',
        'pick.noMatch': '没有匹配的字体，换个关键词，或在下面直接输入字体名。',
        'pick.tooMany': '只显示前 300 项（共 {n} 项），继续输入可缩小范围。',
        'pick.manual': '或直接输入字体名',
        'pick.use': '使用',
        'pick.loading': '正在检测可用字体…',
        'pick.detectUnknown': '当前客户端无法检测已安装字体，已列出全部候选名。',
        'size.text.label': '正文字号',
        'size.text.hint': '会话内容字号',
        'size.code.label': '代码字号',
        'size.code.hint': '代码块与行内代码字号',
        'size.terminal.label': '终端字号',
        'size.terminal.hint': '侧栏终端字号',
        'size.unit': 'px',
        'size.increase.text': '增大正文字号',
        'size.decrease.text': '减小正文字号',
        'size.increase.code': '增大代码字号',
        'size.decrease.code': '减小代码字号',
        'size.increase.terminal': '增大终端字号',
        'size.decrease.terminal': '减小终端字号',
        'preview.title': '预览',
        'preview.text': '字体预览 —— 中文排版 Aa 0123',
        'preview.code': 'const font = "code"; // 代码字体',
        reset: '恢复默认',
        'status.saving': '保存中…',
        'status.saved': '已保存',
        'status.failed': '保存失败，请重试',
        loading: '正在读取字体设置…',
        unavailable: '当前客户端没有提供外观的字体设置，本页无法读写字体。',
        readonly: '当前配置只读，无法保存。',
      },
    }

    /**
     * 页面样式。颜色只用 --dsw-alias-* token，尺寸沿用「设置 → 通用」里
     * 字体行的行距（16px 上下留白、14px 标题、12px 说明）；预览用真实的
     * 字体变量渲染，所以看到的就是应用后的效果。
     */
    const CSS = `
.df-page{display:flex;flex-direction:column;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px}
.df-intro{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;max-width:600px}
.df-status{min-height:18px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.df-status[data-state='failed']{color:var(--dsw-alias-state-error-primary)}
.df-group{display:flex;flex-direction:column}
.df-group-title{font-size:12px;font-weight:600;line-height:18px;color:var(--dsw-alias-label-secondary);margin:16px 0 0}
.df-field{display:flex;flex-direction:column}
.df-field + .df-field{border-top:.5px solid var(--dsw-alias-border-l2)}
.df-row{display:flex;align-items:center;gap:16px;padding:16px 0}
.df-row-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.df-label{font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary)}
.df-hint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.df-pick{display:inline-flex;align-items:center;gap:8px;flex:0 1 260px;min-width:0;box-sizing:border-box;height:32px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:22px;text-align:left;cursor:pointer}
.df-pick:hover:not(:disabled){border-color:var(--dsw-alias-state-business-primary)}
.df-pick:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.df-pick:disabled{opacity:.6;cursor:not-allowed}
.df-pick-value{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.df-chevron{flex:none;color:var(--dsw-alias-label-tertiary)}
.df-picker{display:flex;flex-direction:column;gap:8px;margin:0 0 16px;padding:10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-2)}
.df-picker-head{display:flex;align-items:center;gap:8px}
.df-search{flex:1;min-width:0;box-sizing:border-box;height:30px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;outline:none}
.df-search::placeholder{color:var(--dsw-alias-label-dimmed)}
.df-search:focus{border-color:var(--dsw-alias-state-business-primary)}
.df-ghost{flex:none;height:30px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer}
.df-ghost:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.df-ghost:disabled{opacity:.6;cursor:default}
.df-picker-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.df-link{border:0;padding:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer;text-decoration:underline;text-underline-offset:2px}
.df-link:hover{color:var(--dsw-alias-label-primary)}
.df-font-list{display:flex;flex-direction:column;gap:2px;margin:0;padding:4px;max-height:280px;overflow-y:auto;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-1);list-style:none}
.df-font-item{display:flex;align-items:baseline;gap:10px;width:100%;padding:6px 8px;border:0;border-radius:var(--dsw-radius-xs);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer}
.df-font-item:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.df-font-item:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.df-font-item[data-selected='true']{background:var(--dsw-alias-interactive-bg-hover);box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l4)}
.df-font-item:disabled{cursor:default}
.df-font-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.df-font-sample{flex:none;color:var(--dsw-alias-label-secondary);font-size:12px;white-space:nowrap}
.df-font-tag{flex:none;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;padding:0 6px}
.df-font-tag-off{color:var(--dsw-alias-label-dimmed)}
.df-manual{display:flex;align-items:center;gap:8px}
.df-apply{flex:none;height:30px;padding:0 12px;border:0;border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground);font:inherit;font-size:12px;cursor:pointer}
.df-apply:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover)}
.df-apply:disabled{opacity:.5;cursor:default}
.df-size{display:inline-flex;align-items:center;gap:8px;flex:none}
.df-stepper{display:inline-flex;align-items:center;gap:2px;height:36px;min-width:72px;padding:0 4px;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform)}
.df-step-btn{display:inline-flex;align-items:center;justify-content:center;width:22px;height:28px;padding:0;border:0;border-radius:var(--dsw-radius-xs);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:15px;line-height:1;cursor:pointer}
.df-step-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.df-step-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-1px}
.df-step-btn:disabled{color:var(--dsw-alias-label-caption);cursor:default}
.df-step-value{width:34px;height:28px;padding:0;border:0;border-radius:var(--dsw-radius-xs);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:22px;text-align:center;font-variant-numeric:tabular-nums;outline:none}
.df-step-value:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-1px}
.df-unit{font-size:14px;line-height:22px;color:var(--dsw-alias-label-secondary)}
.df-preview{margin-top:16px;display:flex;flex-direction:column;gap:6px;padding:10px 12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-2)}
.df-preview-caption{font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary)}
.df-preview-text{color:var(--dsw-alias-label-primary);font-size:var(--dsh-content-font-size,14px);overflow-wrap:anywhere}
.df-preview-code{color:var(--dsw-alias-label-secondary);font-family:var(--ds-font-family-code);font-size:var(--dsh-code-font-size,11px);overflow-wrap:anywhere}
.df-footer{display:flex;align-items:center;gap:12px;margin-top:14px}
.df-reset{box-sizing:border-box;height:32px;padding:0 12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;cursor:pointer}
.df-reset:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.df-reset:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.df-reset:disabled{opacity:.5;cursor:default}
.df-note{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.df-note-block{margin-top:8px}
@media (max-width:640px){
.df-row{flex-direction:column;align-items:stretch;gap:8px}
.df-pick{flex-basis:auto;width:100%}
.df-size{align-self:flex-start}
.df-font-sample{display:none}
.df-picker-head{flex-wrap:wrap}
}
`

    /**
     * 订阅配置表单快照。
     * @param {object} form ctx.configForms 提供的配置表单。
     * @returns {object} 最近的快照。
     */
    function useFormSnapshot(form) {
      const [snapshot, setSnapshot] = useState(() => form.getSnapshot())
      useEffect(() => {
        let alive = true
        const sync = () => { if (alive) setSnapshot(form.getSnapshot()) }
        sync()
        const off = form.subscribe(sync)
        return () => { alive = false; off() }
      }, [form])
      return snapshot
    }

    /**
     * 候选字体目录：候选名 + 本机扫描到的名字，逐个检测是否已安装。
     * @param {string[]} scanned queryLocalFonts() 得到的字体家族名。
     */
    function useFontCatalog(scanned, active) {
      const [catalog, setCatalog] = useState({ status: 'loading', entries: [], unknown: false })
      useEffect(() => {
        if (!active) return undefined
        const scannedSet = new Set(scanned)
        const names = []
        const seen = new Set()
        for (const name of BASE_FONTS) {
          if (!seen.has(name)) { seen.add(name); names.push(name) }
        }
        for (const name of scannedSet) {
          if (!seen.has(name)) { seen.add(name); names.push(name) }
        }
        let unknown = false
        const entries = names.map(name => {
          let installed
          if (scannedSet.has(name)) {
            installed = true
          } else {
            installed = isInstalledFamily(name)
            if (installed === null) unknown = true
          }
          return { name, installed }
        })
        setCatalog({ status: 'ready', entries, unknown })
        return undefined
      }, [scanned, active])
      return catalog
    }

    /** 展示用的字体名：单个字体去掉规范化时加的引号，多字体列表原样显示。 */
    function displayFamily(value) {
      if (value === '') return ''
      const single = /^"([^"]+)"$/.exec(value)
      return single !== null ? single[1] : value
    }

    /** 字体家族行 + 选字面板。 */
    function FamilyField(props) {
      const {
        role, label, hint, value, disabled, t, open, panelId, onToggle, onClose, onPick, triggerRef,
        catalog, query, onQuery, showAll, onToggleShowAll, manual, onManual,
        canScan, scanState, onScan,
      } = props
      const q = query.trim().toLowerCase()
      let installedCount = 0
      let matched = []
      for (const entry of catalog.entries) {
        if (entry.installed !== false) installedCount += 1
        if (!open) continue
        if (entry.installed === false && !showAll) continue
        if (q !== '') {
          const hay = entry.name.toLowerCase()
          const alias = Object.hasOwn(SEARCH_ALIASES, entry.name) ? SEARCH_ALIASES[entry.name] : undefined
          if (!hay.includes(q) && (alias === undefined || !alias.includes(q))) continue
        }
        matched.push(entry)
      }
      const shown = matched.slice(0, 300)

      const scanNote = !open
        ? null
        : canScan === false ? t('pick.scanUnsupported')
          : scanState === 'done' ? t('pick.scanDone')
            : scanState === 'denied' ? t('pick.scanDenied')
              : null

      return h('div', { className: 'df-field' },
        h('div', { className: 'df-row' },
          h('div', { className: 'df-row-text' },
            h('span', { className: 'df-label', id: `${panelId}-label` }, label),
            h('div', { className: 'df-hint' }, hint)),
          h('button', {
            ref: triggerRef,
            type: 'button',
            className: 'df-pick',
            disabled,
            title: value === '' ? t('pick.none') : displayFamily(value),
            'aria-expanded': open,
            'aria-controls': panelId,
            'aria-labelledby': `${panelId}-label`,
            'aria-label': `${t('pick.button')} ${label}`,
            onClick: onToggle,
          },
            h('span', { className: 'df-pick-value' }, value === '' ? t('pick.none') : displayFamily(value)),
            h('svg', {
              className: 'df-chevron',
              viewBox: '0 0 12 12',
              width: 10,
              height: 10,
              'aria-hidden': true,
            }, h('path', {
              d: open ? 'M2 7.5 6 3.5l4 4' : 'M2 4.5 6 8.5l4-4',
              fill: 'none',
              stroke: 'currentColor',
              strokeWidth: 1.4,
              strokeLinecap: 'round',
              strokeLinejoin: 'round',
            })))),
        open
          ? h('div', {
            className: 'df-picker',
            id: panelId,
            role: 'group',
            'aria-label': `${t('pick.button')} ${label}`,
            onKeyDown: (event) => {
              if (event.key === 'Escape') {
                event.preventDefault()
                onClose()
              }
            },
          },
            h('div', { className: 'df-picker-head' },
              h('input', {
                className: 'df-search',
                type: 'search',
                value: query,
                placeholder: t('pick.search'),
                spellCheck: false,
                autoComplete: 'off',
                'aria-label': t('pick.search'),
                autoFocus: true,
                onChange: event => { onQuery(event.currentTarget.value) },
                onKeyDown: (event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    event.stopPropagation()
                    onClose()
                  }
                },
              }),
              canScan
                ? h('button', {
                  type: 'button',
                  className: 'df-ghost',
                  disabled: scanState === 'scanning',
                  onClick: onScan,
                }, scanState === 'scanning' ? t('pick.scanning') : t('pick.scan'))
                : null),
            h('div', { className: 'df-picker-meta' },
              h('span', null, catalog.status !== 'ready'
                ? t('pick.loading')
                : catalog.unknown ? t('pick.detectUnknown') : t('pick.installed', { n: String(installedCount) })),
              catalog.unknown
                ? null
                : h('button', { type: 'button', className: 'df-link', onClick: onToggleShowAll },
                  showAll ? t('pick.onlyInstalled') : t('pick.showAll'))),
            scanNote === null ? null : h('div', { className: 'df-note' }, scanNote),
            h('ul', { className: 'df-font-list', 'aria-label': t('pick.listLabel') },
              h('li', { key: '__default' },
                h('button', {
                  type: 'button',
                  className: 'df-font-item',
                  'data-selected': value === '' ? 'true' : 'false',
                  'aria-pressed': value === '',
                  onClick: () => { onPick('') },
                }, h('span', { className: 'df-font-name' }, t('pick.default')))),
              shown.map(entry => {
                const selected = normalizeFontFamily(entry.name) === value
                return h('li', { key: entry.name },
                  h('button', {
                    type: 'button',
                    className: 'df-font-item',
                    disabled: entry.installed === false,
                    'data-selected': selected ? 'true' : 'false',
                    'aria-pressed': selected,
                    title: entry.installed === false ? t('pick.notInstalled') : entry.name,
                    onClick: () => { onPick(entry.name) },
                  },
                    h('span', { className: 'df-font-name' }, entry.name),
                    h('span', {
                      className: 'df-font-sample',
                      style: { fontFamily: cssFamily(entry.name, role) },
                      'aria-hidden': true,
                    }, '永 Aa 0123'),
                    entry.installed === null
                      ? null
                      : h('span', {
                        className: entry.installed === false ? 'df-font-tag df-font-tag-off' : 'df-font-tag',
                      }, entry.installed === false ? t('pick.notInstalled') : t('pick.installedTag'))))
              })),
            shown.length === 0 && catalog.status === 'ready'
              ? h('div', { className: 'df-note' }, t('pick.noMatch'))
              : null,
            matched.length > shown.length
              ? h('div', { className: 'df-note' }, t('pick.tooMany', { n: String(matched.length) }))
              : null,
            h('form', {
              className: 'df-manual',
              onSubmit: (event) => {
                event.preventDefault()
                if (manual.trim() === '') return
                onPick(manual)
              },
            },
              h('input', {
                className: 'df-search',
                type: 'text',
                value: manual,
                placeholder: t('pick.manual'),
                spellCheck: false,
                autoComplete: 'off',
                'aria-label': t('pick.manual'),
                onChange: event => { onManual(event.currentTarget.value) },
              }),
              h('button', {
                type: 'submit',
                className: 'df-apply',
                disabled: manual.trim() === '',
              }, t('pick.use'))))
          : null)
    }

    /** 字号行：加减按钮 + 可输入的数字框，失焦或回车时夹紧并提交。 */
    function SizeRow(props) {
      const { id, label, hint, value, spec, unit, disabled, decreaseLabel, increaseLabel, onCommit, onStep } = props
      const stepButton = (delta, text, ariaLabel, off) => h('button', {
        type: 'button',
        className: 'df-step-btn',
        disabled: disabled || off,
        'aria-label': ariaLabel,
        title: ariaLabel,
        onClick: () => { onStep(delta) },
      }, text)
      return h('div', { className: 'df-field' },
        h('div', { className: 'df-row' },
          h('div', { className: 'df-row-text' },
            h('label', { className: 'df-label', htmlFor: id }, label),
            h('div', { className: 'df-hint' }, hint)),
          h('div', { className: 'df-size' },
            h('div', { className: 'df-stepper' },
              stepButton(-1, '−', decreaseLabel, value <= spec.min),
              h('input', {
                key: value,
                id,
                className: 'df-step-value',
                type: 'text',
                inputMode: 'numeric',
                defaultValue: String(value),
                disabled,
                'aria-label': label,
                onBlur: onCommit,
                onKeyDown: (event) => {
                  if (event.key === 'Enter') event.currentTarget.blur()
                },
              }),
              stepButton(1, '+', increaseLabel, value >= spec.max)),
            h('span', { className: 'df-unit' }, unit))))
    }

    /** bundle 页面里的字体设置正文。 */
    function FontForm(props) {
      const { t, fontForm: form } = props
      const snapshot = useFormSnapshot(form)
      const [scanned, setScanned] = useState([])
      const [scanState, setScanState] = useState('idle')
      const [openRole, setOpenRole] = useState(null)
      const [query, setQuery] = useState('')
      const [manual, setManual] = useState('')
      const [showAll, setShowAll] = useState(false)
      const catalog = useFontCatalog(scanned, openRole !== null)
      /** 每行触发按钮的节点，关闭面板后把焦点还回去。 */
      const triggerRefs = useRef({})
      const pendingRef = useRef(0)
      const [pending, setPending] = useState(0)
      const [result, setResult] = useState(null)
      /** 已排队但尚未回写的字号：连续点击先按它递加，避免等快照回来才丢步。 */
      const queuedSizes = useRef({})
      /** 每个角色最近一次排队的序号；只有最新那次回写结束才撤掉排队值。 */
      const sizeSeq = useRef({})

      const write = useCallback(async (operation, role, seq) => {
        pendingRef.current += 1
        setPending(pendingRef.current)
        let ok = false
        try {
          ok = (await operation()) === true
        } catch (_failure) {
          ok = false
        }
        // 只有最新一次排队结束时才撤掉排队值：更早的回写不能盖掉更新的输入，
        // 失败时则回落到快照里的实际值。
        if (role !== undefined && seq === sizeSeq.current[role]) delete queuedSizes.current[role]
        pendingRef.current -= 1
        setPending(pendingRef.current)
        if (pendingRef.current === 0) setResult(ok ? 'saved' : 'failed')
        return ok
      }, [])

      const ready = snapshot.status === 'ready'
      const value = ready && typeof snapshot.value === 'object' && snapshot.value !== null ? snapshot.value : {}
      const editable = ready && snapshot.writable
      const familyValue = role => (typeof value[FAMILY_FIELDS[role]] === 'string' ? value[FAMILY_FIELDS[role]] : '')
      const sizeValue = role => {
        const field = SIZE_FIELDS[role]
        return Number.isInteger(value[field]) ? value[field] : SIZE_SPECS[role].fallback
      }
      const currentSize = role => {
        const queued = queuedSizes.current[role]
        return queued !== undefined ? queued.value : sizeValue(role)
      }

      const applyFamily = (role, name) => {
        closePicker(role)
        const normalized = normalizeFontFamily(name)
        if (normalized === familyValue(role)) return
        void write(() => (normalized === '' ? form.unset(FAMILY_FIELDS[role]) : form.set(FAMILY_FIELDS[role], normalized)))
      }

      const commitSize = role => (event) => {
        const input = event.currentTarget
        const spec = SIZE_SPECS[role]
        const current = currentSize(role)
        const parsed = Number.parseInt(String(input.value), 10)
        const next = Number.isFinite(parsed) ? Math.min(spec.max, Math.max(spec.min, parsed)) : current
        input.value = String(next)
        if (next === current) return
        const seq = (sizeSeq.current[role] ?? 0) + 1
        sizeSeq.current[role] = seq
        queuedSizes.current[role] = { value: next }
        void write(() => form.set(SIZE_FIELDS[role], next), role, seq)
      }

      const stepSize = (role, delta) => {
        if (!editable) return
        const spec = SIZE_SPECS[role]
        const current = currentSize(role)
        const next = Math.min(spec.max, Math.max(spec.min, current + delta))
        if (next === current) return
        const seq = (sizeSeq.current[role] ?? 0) + 1
        sizeSeq.current[role] = seq
        queuedSizes.current[role] = { value: next }
        void write(() => form.set(SIZE_FIELDS[role], next), role, seq)
      }

      const resetAll = () => {
        if (!editable) return
        queuedSizes.current = {}
        void write(() => form.mutate(EDITABLE_FIELDS.map(field => ({ op: 'unset', path: [field] }))))
      }

      const scanFonts = async () => {
        if (typeof window === 'undefined' || typeof window.queryLocalFonts !== 'function') {
          setScanState('unsupported')
          return
        }
        setScanState('scanning')
        try {
          const fonts = await window.queryLocalFonts()
          const names = new Set()
          for (const font of fonts) {
            const family = font && typeof font.family === 'string' ? font.family : ''
            if (family !== '') names.add(family)
          }
          setScanned([...names].sort((left, right) => left.localeCompare(right, 'zh-Hans-CN')))
          setScanState('done')
        } catch (_failure) {
          setScanState('denied')
        }
      }

      const closePicker = role => {
        setOpenRole(null)
        setQuery('')
        setManual('')
        setShowAll(false)
        const node = triggerRefs.current[role]
        if (node !== undefined && typeof node.focus === 'function') {
          requestAnimationFrame(() => { node.focus() })
        }
      }

      const toggleRole = role => {
        if (openRole === role) {
          closePicker(role)
          return
        }
        setOpenRole(role)
        setQuery('')
        setManual('')
        setShowAll(false)
      }

      const canScan = typeof window !== 'undefined' && typeof window.queryLocalFonts === 'function'

      const statusText = pending > 0
        ? t('status.saving')
        : result === 'saved' ? t('status.saved') : result === 'failed' ? t('status.failed') : ''
      const failed = result === 'failed' && pending === 0

      const familyFields = ROLES.map(role => h(FamilyField, {
        key: `family-${role}`,
        role,
        label: t(`family.${role}.label`),
        hint: t(`family.${role}.hint`),
        value: familyValue(role),
        disabled: !editable,
        t,
        open: openRole === role,
        panelId: `df-panel-${role}`,
        onToggle: () => { toggleRole(role) },
        onClose: () => { closePicker(role) },
        onPick: name => { applyFamily(role, name) },
        triggerRef: node => { triggerRefs.current[role] = node },
        catalog,
        query,
        onQuery: setQuery,
        showAll,
        onToggleShowAll: () => { setShowAll(current => !current) },
        manual,
        onManual: setManual,
        canScan,
        scanState,
        onScan: () => { void scanFonts() },
      }))

      const rows = ready
        ? [
          h('div', { key: 'family-group', className: 'df-group' },
            h('div', { className: 'df-group-title' }, t('groupFamily')),
            familyFields),
          h('div', { key: 'size-group', className: 'df-group' },
            h('div', { className: 'df-group-title' }, t('groupSize')),
            ...ROLES.map(role => h(SizeRow, {
              key: `size-${role}`,
              id: `df-size-${role}`,
              label: t(`size.${role}.label`),
              hint: `${t(`size.${role}.hint`)} · ${SIZE_SPECS[role].min}–${SIZE_SPECS[role].max}px`,
              unit: t('size.unit'),
              value: currentSize(role),
              spec: SIZE_SPECS[role],
              disabled: !editable,
              decreaseLabel: t(`size.decrease.${role}`),
              increaseLabel: t(`size.increase.${role}`),
              onCommit: commitSize(role),
              onStep: delta => { stepSize(role, delta) },
            }))),
          h('div', { key: 'preview', className: 'df-preview' },
            h('div', { className: 'df-preview-caption' }, t('preview.title')),
            h('div', { className: 'df-preview-text' }, t('preview.text')),
            h('div', { className: 'df-preview-code' }, t('preview.code'))),
          h('div', { key: 'footer', className: 'df-footer' },
            h('button', {
              type: 'button',
              className: 'df-reset',
              disabled: !editable || pending > 0,
              onClick: resetAll,
            }, t('reset'))),
          editable ? null : h('div', { key: 'readonly', className: 'df-note df-note-block' }, t('readonly')),
        ]
        : h('div', { className: 'df-note df-note-block' }, snapshot.status === 'loading' ? t('loading') : t('unavailable'))

      return h('div', { className: 'df-page' },
        h('style', { key: 'df-styles' }, CSS),
        h('div', { className: 'df-intro' }, t('intro')),
        h('div', {
          key: 'status',
          className: 'df-status',
          'data-state': failed ? 'failed' : '',
          role: 'status',
          'aria-live': 'polite',
        }, statusText),
        rows)
    }

    /** bundle 配置槽入口：页面要完整表单，卡片摘要只要一句话。 */
    function FontPage(props) {
      if (props.view === 'summary') {
        return h('span', null, props.t('summary'))
      }
      if (props.fontForm === undefined || props.fontForm === null) {
        return h('div', { className: 'df-page' },
          h('style', { key: 'df-styles' }, CSS),
          h('div', { className: 'df-note' }, props.t('unavailable')))
      }
      return h(FontForm, props)
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICTS), 'dsh-font: dictionaries')
        ctx.inject(['configForms'], (child) => {
          const forms = child.configForms
          if (forms === undefined || typeof forms.get !== 'function' || typeof forms.whileServed !== 'function') return
          const form = forms.get(NAMESPACE)
          child.effect(() => forms.whileServed([NAMESPACE], () => child.slots.inject('plugins.bundle.config', () => child.slots.register({
            name: 'plugins.bundle.config',
            key: PKG,
            locale: NS,
            inject: () => ({ fontForm: form }),
          }, FontPage))), 'dsh-font: bundle page')
        })
      },
    }
  },
})