# 松屿 · 个人矩阵账号发布调研与开发方案

调研日为 2026 年 12 月 23 日（北京时间）。代码基线为 [main · bc28fdd](https://github.com/Songbreezegit/song/tree/bc28fdd0e72a0be84a2894b9f4dff0f71643c206)。本报告按自然人自用、本人管理的账号、无现成机构权限评估。平台费与服务器、网络、存储、税费分开计算。未公开价格的项目需以实际控制台或合同为准。

## 先接哪些

先做 X 发帖和 YouTube 视频上传。国内优先让公众号文章进入草稿箱，并保留微博网站分享作为有条件的通道。个人要试普通微博，先考虑官方 CLI 的一次性 7 天体验，再决定是否购买。小红书、抖音、哔哩哔哩、知乎继续导出到官方创作工具。即使某个账号是个人创作者，网站开发者仍可能需要营业执照、单独的应用权限或定向邀请。

| 平台 | 个人身份与发稿范围 | 准入条件 | 成本与首版决策 |
| --- | --- | --- | --- |
| X | 可用自己的登录身份发帖和附图 | 开发者账号、获批应用、用户 OAuth 2.0 写权限、预付余额 | 常规创建 $0.015/次，含 URL $0.200/次。另计读取等。做文字与图片 |
| YouTube | 个人频道可以上传并选择公开、不公开列出或私密 | Google Cloud 项目、Data API、OAuth、可上传的频道 | 默认每天每项目 100 次视频插入。按配额管理，未列单次费用。做视频上传 |
| 微博 | 实名开发者可用 CLI/MCP 给自己发微博。网页接口另有限制 | CLI 要微博客户端扫脸、OAuth 和有效服务。网页应用需审核、域名绑定和授权 | CLI 体验免费。正式清单 ¥89 起、手册 ¥69 起。网站分享未查到统一单价。首版只接网页链接分享 |
| 微信公众号 | 个人号可写草稿，不能通过发布接口公开发表 | 本人 AppID、AppSecret、服务器 IP 白名单、素材和草稿权限。发布另需符合认证主体条件 | 草稿未见单次收费。个人购买认证不能解锁。做图文草稿 |
| 小红书 | 代发权限仍属内测，未确认自然人可开通 | 申请页要求营业执照公司名。特定场景需另交业务说明、隐私政策和数据承诺 | 未公布代发标准价。保留人工发布 |
| 抖音 | 个人开发者不能以网站应用接入代发布 | 企业身份含个体工商户，网站应用、实验室权限和用户授权都要通过 | 开放平台企业主体认证免认证费，接口单价未确认。保留人工发布 |
| 哔哩哔哩 | 有视频和文章投稿能力，通用开放平台暂不接受个人开发者入驻 | 单位资质、营业执照、盖章公函和应用审核，另需用户授权 | 协议保留收费权，未见统一投稿价格。保留人工发布 |
| 知乎 | 有创作者定向同步工具，未确认普通网站可代发 | 申请测试名单、持续评估创作表现、账号授权和预览确认 | 未列普通投稿价格。保留人工发布，受邀后再评估 |

## 逐平台核验

### X

用 [发帖接口](https://docs.x.com/x-api/posts/manage-tweets/quickstart) 提交正文与媒体 ID。[权限表](https://docs.x.com/fundamentals/authentication/guides/v2-authentication-mapping) 要求 tweet.read、tweet.write 和 users.read。[OAuth 范围](https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code) 现在使用 media 上传图片。新应用用 OAuth 2.0 授权码及 PKCE。仅应用凭证不能代用户发帖。[图片上传](https://docs.x.com/x-api/media/upload-media) 先于发帖，松屿收窄到 4 张以内的 JPG、PNG 或 WebP。账号本人在发前核对身份、文案、链接与费用。

[官方定价](https://docs.x.com/x-api/getting-started/pricing) 采用预购额度。30 条普通无链接帖的创建费为 $0.45，30 条含链接帖为 $6.00，20 条普通帖加 10 条含链接帖为 $2.30。均未包含用户身份查询、媒体等其他请求。以开发者控制台的实际扣费为准，建议设置消费上限。遵守 [自动化规则](https://help.x.com/en/rules-and-policies/x-automation)，一批只选一个 X 账号，禁止跨账号发布相同或实质相同的内容。

### YouTube

[Google 个人模式](https://support.google.com/cloud/answer/15544987?hl=en) 仅限项目创建者本人。多个不同 Google 账号需使用相应的受众配置，公开提供给他人时另核对 OAuth 审核要求。频道授权要能查本人频道及上传视频。默认私密，逐片明确受众、合成内容、付费植入和可见性。发送前显示 [YouTube 条款](https://www.youtube.com/t/terms) 与上传确认。

[2026 年 11 月 2 日修订](https://developers.google.com/youtube/data/revision_history) 撤销了旧版未审核项目只能私密上传的限制。[配额与审核说明](https://developers.google.com/youtube/data/guides/quota_and_compliance_audits) 明确默认额度内公开或不公开列出不要求先做上传审计。扩额仍要审核。以 [配额计算表](https://developers.google.com/youtube/data/determine_quota_cost?hl=en) 和项目控制台为准，频道自身限制仍适用。首版按 [视频上传](https://developers.google.com/youtube/data/reference/rest/v3/videos/insert) 和 [上传会话协议](https://developers.google.com/youtube/v3/guides/using_resumable_upload_protocol) 做一次请求传输，不开放社区帖。保存视频 ID 表示平台接收，处理与审核可能尚未完成。[客户端最低要求](https://developers.google.com/youtube/terms/required-minimum-functionality) · [开发者规则](https://developers.google.com/youtube/terms/developer-policies)

### 微博

- [官方 CLI 服务清单](https://open.weibo.com/cli/plan) 含给本人发文字和单图的体验权限，各 3 次，体验期每账号一次。[手册](https://open.weibo.com/cli/manual) 写正式包 ¥69 起，有效期 365 天，当前清单标 ¥89 起。以购买页为准，按命令核对扣分，不能折算成固定每条价格。AI 生成内容须按规定声明。[官方 MCP](https://open.weibo.com/cli/manual/mcp) 要求同样的实名和有效服务。没有登录态时无法核对账号可用命令及单价，首版不借用 CLI 授权。
- [网站接入要求](https://open.weibo.com/wiki/网站接入介绍) 涉及网站可访问性、图标、ICP备案或境外材料等审核。[网页分享](https://open.weibo.com/wiki/2/statuses/share) 属于单独接口，需用户授权、真实操作 IP、绑定域名链接，限 140 汉字且不能含话题词，可附一张小于 5 MB 的图片。首版仅支持绑定域名的 HTTPS 链接，禁止擅自改写内容。自然人新应用能否获批需在控制台核对，不能用 CLI 的价格或资格替代。[授权码](https://open.weibo.com/wiki/Oauth2/access_token) · [账号与应用核对](https://open.weibo.com/wiki/Oauth2/get_token_info)

### 微信公众号

[新增草稿](https://developers.weixin.qq.com/doc/subscription/api/draftbox/draftmanage/api_draft_add) 列公众号可用，[发布草稿](https://developers.weixin.qq.com/doc/subscription/api/public/api_freepublish_submit) 对公众号标为仅企业主体已认证。按 [发布能力公告](https://developers.weixin.qq.com/doc/subscription/guide/product/publish.html)，自 2025 年 7 月起收回个人、未认证企业及不支持认证主体的相关权限。草稿、发布、群发分别核对。个人账号只写草稿，返回素材 ID 后到公众平台确认排版和发布。

[稳定凭证](https://developers.weixin.qq.com/doc/subscription/api/base/api_getstableaccesstoken.html) 受 IP 白名单影响。需先验证出网 IP，可以使用受控固定出口。普通共享出口未满足条件时保持关闭。[永久封面素材](https://developers.weixin.qq.com/doc/subscription/api/material/permanent/api_addmaterial.html) 占用素材库额度，写入草稿失败时可能留下封面。[微信支付历史指引](https://gtimg.wechatpay.cn/resource/xres/mmpaydoc/static/attachment/d7ed63166bac0051d3b2c13ea0fc36dc/%E6%9C%8D%E5%8A%A1%E5%95%86%E6%8E%A5%E5%85%A5%E6%8C%87%E5%BC%95-%E5%A4%A7%E4%BA%A4%E9%80%9A%E4%B8%AD%E5%BF%83%EF%BC%882020%E6%96%B0%E7%89%88%EF%BC%89.pdf#page=6) 的企业认证示例为 ¥300/次，材料较早，仅作参考。没有把它计入个人成本。

### 小红书和抖音

[小红书权限页](https://openaccount.xiaohongshu.com/docs/scope) 中 write_notes 属于需要另审的内测权限。即使拿到 basic_info 也不能推断可发笔记。[创建应用](https://openaccount.xiaohongshu.com/console/apply) 要求主体与执照公司名一致。[旧分享入口](https://agora.xiaohongshu.com/index) 显示暂停接入，[JS SDK](https://agora.xiaohongshu.com/doc/js) 还限制标题、正文、话题自动填充，不能当作后台直发。

[抖音主体和费用](https://developer.open-douyin.com/docs/resource/zh-CN/developer/join/issues) 将个人可创建的应用限于小程序、小游戏和小玩法。组织或个体户还要核实网站和用途是否获准。代发 [图文](https://developer.open-douyin.com/docs/resource/zh-CN/dop/develop/openapi/video-management/douyin/create-image-text/create-image-text/) 和 [视频](https://developer.open-douyin.com/docs/resource/zh-CN/dop/develop/openapi/video-management/douyin/create-video/video-create) 需 video.create.bind 与用户授权，平台仍审核内容。[投稿及分享规范](https://developer.open-douyin.com/docs/resource/zh-CN/dop/operation-standard/platform-capabilities/useclue) 对应用类型、原创性和营销引流有限制。松屿的产品推广用途须单独确认。

### 哔哩哔哩和知乎

[B 站开放能力](https://open.bilibili.com/doc/) 覆盖视频稿件。[文章投稿](https://openhome.bilibili.com/doc/4/b14b77b6-8889-8c8b-2e83-17c5a4c550fb) 还需 ATC_BASE 权限及用户授权。[入驻指引](https://openhome.bilibili.com/doc/4/cbdcee3b-f57e-5c7b-cf27-83892fb811c4) 明列个人开发者暂未开放。直播互动的个人入口与稿件投稿分开。[服务协议](https://open.bilibili.com/agreement/developer-service) 以平台公布标准为准。

[知乎同步助手](https://www.zhihu.com/playground/zhihu-sync) 需要加入测试名单，账号权限会被持续评估。[官方项目](https://github.com/zhihu/ZhihuSync) 说明支持文章、提问、想法和图片，有预览确认流程。无视频上传。[通用内容查询](https://developer.zhihu.com/docs?key=user_contents) 只能证明可读。需获邀且确认允许网站集成后才考虑接入。

## 开发方案与验收

| 阶段 | 交付 | 通过条件 |
| --- | --- | --- |
| 1. 账号与权限 | 矩阵账号显示渠道范围、授权状态和撤销入口。同源 Cloudflare Worker 复核 Supabase 用户、MFA 和管理员可见数据 | 匿名、过期、低等级会话、非管理员、停用或换绑账号不能发。平台密钥不进前端 |
| 2. 立即提交 | 从平台版本选择目标，核对每份已保存稿件和接收身份。X 图文、微博受限分享、公众号单封面文章草稿、YouTube 单独选片 | 逐项明确确认。严禁从草稿自动排队，变更版本需重新核对，未支持渠道仍能复制导出 |
| 3. 回执与防重 | 每个目标单独提交，D1 原子占位，保留记录。区分平台接收、草稿、确定失败与结果未知 | 并发双击和重复提交只写一次。未知结果锁定复核，不自动重发。部分失败不回滚其他目标 |
| 4. 开通验收 | 取得账号方应用资质、回调地址、密钥、预算和专用测试账号后逐个开放 | 先验证身份，再做获准的私密上传或草稿，最后才是真实公开发布。控制台和外部作品逐项核对 |

前三项是本次代码范围。第四项取决于平台审核与本人授权。保留 [M3 人工日历](admin-distribution-m3.md) 和原有 M4 统计规划。此版本不把既有日历任务自动发送。后续无人值守定时发稿需另做可续期授权、取消、到期权限复核、后台调度、限额与平台核验，不能仅靠浏览器定时器。禁止以账号密码、Cookie、非公开接口或模拟点击替代授权。

仪表盘与登录后的工作区同步改进。保留紫色文章与橙色项目，与相邻卡片共用左对齐标题、总数和底部图表。背景复用登录页点阵，在长页面保持单屏绘制，兼顾深浅主题、触屏、键盘和减少动态偏好。

参阅 [服务配置与验收步骤](admin-distribution-setup.md)。公开文档不证明某个具体应用已获准使用，测试数据不代表生产回执。
