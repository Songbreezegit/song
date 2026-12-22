# 矩阵发布服务配置与验收

相关文档有 [平台接入调研和开发方案](admin-distribution-direct.md)、[人工发布日历](admin-distribution-m3.md) 和 [原有权限设计](admin-distribution-m3-security.md)。

## 代码与使用方式

本次实现面向自用的独立站后台。主站原有 `wrangler.jsonc` 仍只发布静态资源。新服务采用独立配置 `wrangler.dispatch.jsonc`，默认关闭，示例 ID 只供本机仿真。未切换前端开关、绑定 D1、设置授权密钥并实际部署前，站点无法向平台提交。原有内容库、复制、导出和人工排期不依赖这套发布服务。

1. 在「内容分发 → 矩阵账号」选择已保存且启用的账号，核对平台。X、YouTube 或微博在账号页点击「授权连接」，回到松屿后核对账号标识。公众号由服务端绑定。每位管理员单独授权，账号资料修改会使原授权与当前版本不匹配。
2. 在「内容库 → 平台版本」准备稿件。若内容源改动过，先逐项确认差异。已移除目标、不可用素材、未清除的处理说明及过期授权会阻止提交。
3. 在已保存的平台稿或其平台版本列表点击「核对与发布」。勾选本次目标并检查每份预览、接收账号、附图和费用。以视频稿为文字模板时另选本地 MP4，并逐项确认可见性、儿童受众、合成内容和付费植入。最后确认并提交，所有目标独立处理。
4. 页面底部显示该内容最近 50 条提交记录。提交中、平台接收、写入草稿、明确失败和结果未知分别显示。仅凭作品编号无法判定公众能否观看。重新进入或点击「刷新回执」可读回结果。此页不会改写 M3 任务，避免将账号自行回填与平台凭证混在一起。同一内容如果另有人工日历安排，需单独处理，以免再次人工发布。

## 运行与隔离

浏览器只向同源 `/api/distribution/*` 发送当前管理员会话、选中的目标与稿件版本、授权绑定标识、素材相对路径和明确确认。视频额外发送文件和用户填写的声明。服务端用 [Supabase Auth](https://supabase.com/docs/reference/javascript/auth-getuser) 校验用户，检查 [MFA](https://supabase.com/docs/guides/auth/auth-mfa)、admin_users，并在用户的 RLS 权限下重读稿件、来源、关系和素材元数据。只接受预设服务来源、固定媒体桶以及与稿件排序一致的对象 ID。服务端不用 service_role，不新增 Supabase 表，不放宽现有 RLS。

[Worker 路由](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/) 只优先拦截发布 API，其余静态资源沿用站点行为。单独使用 [D1](https://developers.cloudflare.com/d1/worker-api/d1-database/) 保存一次性授权请求、加密的短时凭证、提交记录及防重信息。站内数据库和 D1 不共享事务，权限检查以发起时重新读到的版本为准，无法撤回已在途的第三方操作。

- 授权发起时检查已登录的管理员会话，回调使用 5 分钟有效的一次性 state 及 HttpOnly 浏览器 Cookie。X 和 Google 使用 PKCE，微博另核对 appkey 和 UID。只在服务端向官方地址换取授权，禁止向重定向地址转发密钥。回调成功后新绑定取代旧绑定。
- 访问凭据采用 [Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/) 的 AES-GCM，绑定随机标识。没有长效刷新凭据。有效期取平台剩余期限与 24 小时的较小值，最后 30 秒停止新提交。再次发起连接时清除到期记录。「断开连接」删除本站当前的授权副本。撤销平台侧授权还需到对应平台的授权管理。Google 可使用 [账号权限管理](https://myaccount.google.com/permissions)。
- D1 不存文案、视频和图片，记录管理员与目标标识、时间、稿件及版本、结果、外部编号和 X 文本摘要。数据保留与清理在实际部署时应覆盖平台的删除义务，特别是 Google 授权撤销和用户删除请求。上线前提供与实际用途一致的隐私说明、服务条款和删除渠道。[YouTube 开发者政策](https://developers.google.com/youtube/terms/developer-policies)
- 回调含短期授权码，微信接口的 URL 含令牌。禁止将查询串、授权头、原始请求体和上游错误内容写入日志或追踪工具。不得导出真实凭据作为测试样例。

## 配置清单

把示例复制为已忽略的 `wrangler.dispatch.local.jsonc`，替换环境专属名称、D1 数据库 ID、站点来源及路由。测试和生产环境分离。D1 初始化只使用 [worker/schema.sql](../worker/schema.sql)，它是 SQLite 脚本，只能在发布服务的 D1 上执行。密钥经 [Workers Secrets](https://developers.cloudflare.com/workers/configuration/secrets/) 配置，切勿写入前端构建变量或源码。

| 设置 | 所属环境与用途 |
| --- | --- |
| VITE_SUPABASE_URL、VITE_SUPABASE_ANON_KEY | 原前端构建配置，继续指向对应环境 |
| VITE_DISTRIBUTION_API | 前端构建时设为 true 才会访问同源 API，默认关闭 |
| SITE_ORIGIN | 运行环境实际 HTTPS 源，含协议和必要端口，不含路径、尾斜杠。授权回调需要同域 |
| DISPATCH_ENABLED | Worker 总开关，只有字符串 true 才允许授权与提交 |
| SUPABASE_URL、SUPABASE_PUBLISHABLE_KEY | 同一个 Supabase 项目的 HTTPS 源与公开访问密钥，配合用户令牌。禁止使用管理员特权密钥 |
| DISPATCH_DB | 按环境独立绑定的 D1。创建前确认目标账号和区域 |
| DISPATCH_KEY | 用安全随机源生成的 32 字节密钥并 Base64 编码。与 D1 隔离，轮换时需断开旧授权并重新连接 |
| X_CLIENT_ID、X_CLIENT_SECRET | X 的保密 Web 应用 OAuth 2.0 客户端，设置写权限、费用上限及回调 |
| GOOGLE_CLIENT_ID、GOOGLE_CLIENT_SECRET | Google Web OAuth 客户端，启用 YouTube Data API v3 和相应授权范围 |
| WEIBO_CLIENT_ID、WEIBO_CLIENT_SECRET、WEIBO_DOMAIN | 微博网页应用 App Key、密钥和已绑定的主机名（如 songisle.xyz）。CLI 积分服务不能替代网页应用权限 |
| WECHAT_ACCOUNTS | JSON 密钥，以矩阵账号 UUID 为键，每项包含 actor（管理员 UUID）、version（数字账号版本）、appId、secret。出网 IP 白名单校验通过后再启用 |

回调地址为下表路径拼接到 SITE_ORIGIN 之后。应用设置、用户授权和真实回执都通过后才视为该平台可用。

| 平台 | 路径 | 范围、限制和实测重点 |
| --- | --- | --- |
| X | /api/distribution/callback/x | tweet.read、users.read、tweet.write、media。授权时会查本人身份，可能产生读取费用。普通帖子将标题、正文和标签合并。按 [加权长度](https://docs.x.com/fundamentals/counting-characters) 做本地预检，URL 识别是近似值，以平台为准。同批只选一个 X 账号。同文摘要重复会阻止发送 |
| YouTube | /api/distribution/callback/youtube | youtube.upload 和 youtube.readonly。选择单个频道。默认私密，不通知订阅者。使用已保存视频稿的文字字段，不更改稿件状态。此方式让仅支持图片的旧媒体库保持不变。新视频独立上传，MP4 最多 90 MiB，采用上传会话加一次流式 PUT，不提供断点续传。限制为本站选定，留出 [Worker 请求体额度](https://developers.cloudflare.com/workers/platform/limits/) |
| 微博 | /api/distribution/callback/weibo | 只调用网站链接分享。需要真实的 CF-Connecting-IP，校验 HTTPS 域名，正文合并后按 140 字符保守限制，最多一张小于 5 MiB 的 JPG 或 PNG。未实测的新应用不可假定有该权限 |
| 公众号 | 无浏览器回调 | 本人 AppID 和服务端密钥按账号配置。限定文章类型、单张永久封面、纯文字段落，不自动群发或公开。平台拒绝草稿仍可能已写入永久封面。若没有固定可控出网 IP，保持渠道关闭 |

## 本地复验

在 Node.js 24 下运行，示例采用 PowerShell。示例中的 Worker 配置为关闭状态。不要把正式账号或凭据放进本地模拟器。

```powershell
npm ci
npm run build
npm run lint
npm test -- --maxWorkers=3
$env:PLAYWRIGHT_CHANNEL='chrome'
npx playwright test --output test-results/e2e
$env:VITE_DISTRIBUTION_API='false'
npm run test:security
$env:VITE_DISTRIBUTION_API='true'
npm run test:security -- tests/security-browser/distribution-dispatch.spec.ts
Remove-Item Env:VITE_DISTRIBUTION_API
npx --yes wrangler@4.176.0 d1 execute DISPATCH_DB --local --config wrangler.dispatch.jsonc --file worker/schema.sql
npx --yes wrangler@4.176.0 deploy --dry-run --config wrangler.dispatch.jsonc --outdir test-results/bundle
npm install --prefix test-results/dispatch-runtime --no-audit --no-fund miniflare@5.20261216.0
$env:NODE_PATH=(Resolve-Path 'test-results/dispatch-runtime/node_modules').Path
node scripts/verify-dispatch-local.mjs
```

最后一步运行打包后的 Worker 和隔离 D1，全部外部通信由本机夹具接管。检查授权回调只能使用一次、同时提交两次只执行一次、图片与视频传送、四条回执及令牌隔离。不能据此宣称线上授权通过。公开站统计、明暗主题、后台操作与日历由 Playwright 回归。

## 上线与回退

1. 按环境绑定自己的数据库并初始化。启用一套测试配置，确认没有平台密钥进入 dist，确认静态站 CSP 与后台登录仍生效。
2. 逐渠道开通。先在账号设置检查平台返回的真实身份。YouTube 以私密测试片验收，公众号只检查草稿和素材。X 和微博的公开测试另需确认内容、目标及预算。此前保持关闭。
3. D1 中同稿同版本只能有一次未失败的提交，仍在提交或结果未知时还会冻结同稿的后续版本。确定拒绝后先纠正原因，再刷新并重新确认。平台超时、返回不完整或执行中断时，须先核对平台作品和记录。不要直接删除回执或把未知结果当成失败。当前版本未提供人工解除未知锁的按钮，需要保留外部证据并由维护人员在核对后处理。
4. 回退时关闭 DISPATCH_ENABLED，前端关闭 VITE_DISTRIBUTION_API 并恢复原静态站配置。保留提交记录，撤销不再需要的授权。关闭服务不会撤回已发送的内容。
