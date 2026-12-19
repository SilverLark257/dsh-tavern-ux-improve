# DSH-Tavern UX Improve · 最小代码覆盖层

这是面向 DSH-Tavern 右侧工作台体验调整的**最小源码/构建产物覆盖层**，不是完整 DSH-Tavern 发行版。

- 上游项目：<https://github.com/flizzywine/dsh-tavern>
- 对比基线提交：`047bbf0e406ac7cefe083aee7157bccdad4c1257`
- 插件版本：`3.7.17`
- 许可证：AGPL-3.0；上游 LICENSE 与第三方声明见本目录 `LICENSE`、`THIRD_PARTY_NOTICES.upstream.md`
- 文件清单与 SHA256：`manifest.json`、`SHA256SUMS.txt`

本覆盖层包含工作台信息架构、分组折叠、预设分流、玩家人设、本局设置样式、新手引导对比度、页签清空和系统外观中文文案等改动。功能说明、复现命令和验证记录见仓库根目录的[技术改动与复现手册](../技术改动与复现手册.md)。

> 本项目与 DSH、DSH-Tavern 官方团队无隶属关系。DSH/Tavern 升级后，这些覆盖文件可能被更新覆盖，需要按新版本重新适配。

## 目录映射

`overlay/` 内的路径相对于 DSH-Tavern 安装根目录，也就是包含以下内容的目录：

```text
<DSH_TAVERN_HOME>/
├─ apps/dsh-tavern/
├─ custom-ui/
└─ tools/
```

本次共发布 51 个文件，包含：

- `apps/dsh-tavern/tavern-plugin/src/client/**`：修改后的客户端源码；
- `apps/dsh-tavern/tavern-plugin/lib/client.js`：已构建客户端产物；
- `apps/dsh-tavern/tavern-plugin/lib/client-assets/tavern.css`：已合并样式产物；
- `apps/dsh-tavern/bin/profile-installation.mjs`：安装时应用系统外观文案补丁的接入代码；
- `apps/dsh-tavern/bin/system-appearance-title-patch.mjs`：宿主中文文案安全补丁；
- `apps/dsh-tavern/tavern-plugin/package.json`：版本号 `3.7.17`；
- `custom-ui/**`：样式母本；
- `tools/repair-tavern-ui.cjs`：CSS 合并与客户端重建脚本。

不包含 `node_modules/`、运行时、`profiles/`、`profile-data/`、日志、凭据、API Key、人物卡、会话数据、历史快照或本机绝对路径。

## 安装前

1. 完全停止 Tavern 服务和相关桌面进程。
2. 备份当前 `apps/dsh-tavern/tavern-plugin/src`、`apps/dsh-tavern/tavern-plugin/lib`、`custom-ui/`（如已存在）和 `tools/repair-tavern-ui.cjs`。
3. 确认当前安装版本与基线接近；跨多个大版本直接覆盖源码或构建产物可能不兼容。

## 直接应用覆盖层

在 PowerShell 7+ 中，进入本覆盖层目录并设置你的 DSH-Tavern 安装根目录：

```powershell
$Root = 'C:\path\to\your\dsh-tavern-home'
Copy-Item -Path .\overlay\* -Destination $Root -Recurse -Force
```

复制后启动服务，在浏览器中按 **Ctrl + F5** 硬刷新。由于已经包含 `lib/client.js` 和 `tavern.css`，仅试用时通常不需要重新构建。

## 从源码重建

如果你继续修改 `src/client/**` 或 `custom-ui/**`，在安装根目录执行：

```powershell
# 只改客户端 JS 时
node apps/dsh-tavern/bin/build-tavern-client.mjs

# 改了 custom-ui 样式时；该脚本会合并 CSS，并在需要时重建 client.js
node tools/repair-tavern-ui.cjs $PWD
```

不要直接手改 `apps/dsh-tavern/tavern-plugin/lib/client-assets/tavern.css`，它会被样式合并脚本重新生成。

## 系统外观文案补丁

`profile-installation.mjs` 会在支持的安装/更新流程中调用 `system-appearance-title-patch.mjs`，对 `@deepseek-ai/dsh-client-ui-theme` 的中文文案做幂等替换。

该补丁模块只导出函数，不提供独立命令行入口；如果当前运行时没有随安装流程更新，应通过受支持的安装修复/更新流程重新接入，或在确认宿主版本匹配后由自己的安装脚本调用 `patchSystemAppearanceTitle(themeDirectory)`。宿主升级后若文案锚点变化，补丁会安全跳过不匹配项，不会强制写入。

## 回滚

1. 停止 Tavern 服务。
2. 用安装前备份还原同名文件。
3. 若只还原了 `src/` 或 `custom-ui/`，重新执行对应构建命令。
4. 启动服务并 Ctrl+F5 硬刷新。

本覆盖层不删除上游文件；上游发布包裁剪造成的脚本缺失不属于本补丁，因此未纳入删除操作。

## 校验

发布文件的 SHA256 见 `SHA256SUMS.txt`。可在本目录执行：

```powershell
Get-Content .\SHA256SUMS.txt | ForEach-Object {
  $expected, $relative = $_ -split '  ', 2
  $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $relative).Hash.ToLower()
  [pscustomobject]@{ Path = $relative; Ok = ($actual -eq $expected) }
}
```

## 反馈

提交 Issue 时请附上宿主/Tavern 版本、问题页面、复现步骤、预期与实际结果、截图和控制台报错；不要提交日志 token、API Key、会话、人物卡或其他隐私数据。
