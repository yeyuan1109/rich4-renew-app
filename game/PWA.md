# iPhone / iPad PWA — 本地导入版

本分支沿用原版 GPL-3.0-or-later 源码，不修改游戏规则。原游戏素材及重绘不在开源许可内；只导入自己有权使用的素材，不公开托管、上传或分享素材包。

## 推荐：GitHub Pages（只托管程序）

1. 在本 fork 的 Settings → Pages → Build and deployment → Source 选择 GitHub Actions。
2. 在 Actions 启用 fork 的工作流。iPhone PWA (code only) 工作流构建 iphone-pwa 分支；若先前运行失败，重新运行所有 jobs。若尚无运行记录，在 iphone-pwa 分支修改本说明文件并提交一次，触发 push 构建。
3. 若 github-pages environment 拒绝非默认分支部署，在 Settings → Environments → github-pages 的 Deployment branches and tags 中允许 iphone-pwa 分支。
4. 构建与部署成功后，Actions 的 deploy job 会显示真实站点地址。预期地址为 https://yeyuan1109.github.io/rich4-renew-app/ ，以部署输出为准。
5. 用 iPhone Safari 打开该地址，分享 → 添加到主屏幕，若有“作为网页 App 打开”开关则开启。
6. 从主屏幕打开大富翁4，再在 App 内选择自己有权使用的原始未压缩 rich4-assets.tar（可从 iPhone 文件 App 选择）。先按上游 README 对照 SHA-256 校验。不要选择 IPA、APK 或 gzip 压缩文件。
7. 等待导入完成，点开始游戏。先联网测试，再开启飞行模式、关闭并重新打开 App，测试离线启动、地图、音效、存档。

导入在设备内使用 Blob 分片读取 TAR，逐文件写入 Cache Storage，不向服务器上传。仅接受 assets/ 或 public/assets/ 下的普通文件；检查 TAR 头校验及地图清单，不代替整个素材包的 SHA-256 验证。导入中断后重试；重新导入会替换旧素材，但不会删除 IndexedDB 存档。建议预留至少素材包两倍的空间。首次安装需联网下载程序和字体。离线目标为单机游戏；多人、排行等网络功能仍需联网。iOS 存储配额、回收机制、音视频和真机性能需实际验证。

## 本机测试 / 私人服务器

Node 22.12+：
```sh
git clone -b iphone-pwa https://github.com/yeyuan1109/rich4-renew-app.git
cd rich4-renew-app/game
npm ci
npm test
node --test scripts/pwa-tar.test.mjs
RICH4_NO_ASSETS=1 npm run build:pwa
npm run preview:pwa
```
浏览器 localhost:4173 可以验证导入。Windows PowerShell 使用 $env:RICH4_NO_ASSETS = '1' 后运行构建。也可按原 README 将有权使用的资源包解压到 game/public，再取消 RICH4_NO_ASSETS 并运行 npm run build:pwa，供私人服务器在线使用。不要公开部署包含素材的 dist。私人 HTTPS 可使用 Tailscale Serve（非 Funnel），电脑运行 preview，手机连接相同私人网络。

## 注意

- 网页版沿用原项目 IndexedDB 存档和设置。建议通过游戏“設定 → 存檔備份”定期导出。
- 网页 App 与 Safari 可能使用不同存储空间，因此请先添加到桌面再导入。
- 离线缓存不等同原生 App 永久存储；清除网站数据、移除 Web App、系统回收缓存可能导致素材或存档丢失。
- 游戏更新先存档，关闭所有旧窗口再打开。代码缓存与素材缓存分离，升级代码不会主动删除本地素材，但新地图可能需要新版素材包。
- 尚需真实 iPhone 验收，不承诺全部地图、音频及离线功能已通过测试。