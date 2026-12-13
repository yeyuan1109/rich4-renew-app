# iPhone / iPad 网页版（私人 PWA）

本分支不修改原游戏规则、不公开发布原游戏素材，也不影响现有 iOS / Android / desktop 打包流程。基于原版 GPL-3.0-or-later 代码；游戏资源不属于该许可，请只使用自己有权使用的素材。

## 1. 在自己的电脑准备

安装 Node.js 22.12+（建议 Node 22 LTS）和 Git。克隆本分支：

```sh
git clone -b iphone-pwa https://github.com/yeyuan1109/rich4-renew-app.git
cd rich4-renew-app/game
npm ci
```

按照上游 README 获得有权使用的资源包及校验文件，在本机核对 SHA-256，再解压到 game/public。确认 game/public/assets/maps/maps.json 存在。不要提交 public/assets 或把 dist 上传到公开站点。

```sh
npm run build:pwa
npm run preview:pwa
```

本机访问 http://localhost:4173/ 测试。preview 仅用于私人测试，不是公开生产服务器。

## 2. 让 iPhone 通过私人 HTTPS 访问

推荐在电脑与 iPhone 安装 Tailscale，并登录同一私人 tailnet。电脑保持运行上面的 preview，然后在另一个终端执行：

```sh
tailscale serve --bg http://127.0.0.1:4173
tailscale serve status
```

按 Tailscale 提示启用 HTTPS（如有需要）。若浏览器显示 Vite “Blocked request. This host is not allowed”，请复制 HTTPS 地址中的主机名（不含 https:// 或斜杠），停止 preview，再运行：

macOS / Linux:
```sh
__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=your-machine.your-tailnet.ts.net npm run preview:pwa
```

Windows PowerShell:
```powershell
$env:__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS = 'your-machine.your-tailnet.ts.net'
npm run preview:pwa
```

将示例主机名替换为 serve 实际输出的主机名。在 iPhone 开启 Tailscale，用 Safari 打开 serve 输出的 HTTPS 地址。请使用 Serve，不要使用 Funnel（后者会公开服务）。也可以使用自己已有的私人 HTTPS 静态站点来托管 dist。

## 3. 添加到桌面

Safari → 分享 → 添加到主屏幕 → 添加。若出现“作为网页 App 打开”开关，请开启。以后从桌面图标打开即可，不需要 IPA 签名、续签或 Apple 开发者账号。横竖屏跟随系统旋转锁；iOS 网页可能不允许游戏强制锁定方向。

## 4. 存档、缓存和测试

- 沿用上游网页 IndexedDB 存档与设置，建议通过游戏“設定 → 存檔備份”定期导出。清除 Safari 网站数据、变更域名或删除 Web App 后，数据可能无法恢复。
- Service Worker 缓存启动代码和少量已访问素材；并非完整离线版本。首次加载、新地图、音频 Range 请求或缓存被系统清除时，电脑必须在线。不要期待全部地图脱机可玩。
- 新版本在关闭所有旧游戏窗口后生效；更新前先存档。多人模式仍需要网络。
- 代码级测试：npm test；无素材的打包测试：RICH4_NO_ASSETS=1 npm run build:pwa（macOS/Linux；仅验证壳，不能玩）。
- 真机验收：主屏幕启动、标题画面、新建游戏、地图切换、掷骰子、音效、旋转、退出重新读取存档、备份导入导出、断网后的已缓存启动。未完成验收前不要依赖它保存重要进度。
