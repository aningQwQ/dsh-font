/**
 * dsh-font —— Host 半边。
 *
 * 字体全部发生在浏览器端（见 client.js）：本插件把「插件 → 字体」页面上的修改
 * 写进外观（ui-theme）插件拥有的字体设置，由官方外观运行时落到 body 的字体变量上。
 * Host 侧没有要做的事，保留入口只是因为 bundle 的 cordis.patch.yml 需要一行可加载的插件。
 */

/** 与 cordis.patch.yml 的 insert id 保持一致。 */
export const name = 'dsh-font'

/** Host 侧无行为。 */
export function apply() {}