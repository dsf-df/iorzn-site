# iorzn-site

个人网站 [iorzn.com](https://iorzn.com) 的源码：博客、AI 福利导航站和每日爬虫。
纯静态页面 + Python 标准库后端，没有框架、没有构建步骤，一台 1GB 内存的 VPS 就能跑。

## 目录

| 目录 | 内容 |
| --- | --- |
| `blog/` | 博客前端 `blog.html`（单文件）+ 后端 API `app.py`（Python 标准库，零依赖）+ 前端动效 `blog-assets/` |
| `nav/` | AI 福利社导航站 `index.html`（单文件）+ 共享 UI 层 `ui/` |
| `crawler/` | 每日爬虫：`fetch_deals.py` 抓免费福利/优惠汇总成 `deals.json`，`fetch_nodes.py` 抓公开免费节点订阅并做 TCP 连通性测试；`azure/` 是部署在云上的推送脚本 |

## 博客怎么跑

后端只用 Python 3 标准库：

```bash
python3 blog/app.py   # 监听 127.0.0.1:8001，前面用 nginx 反代 /api/
```

- 文章数据存在一个 JSON 文件里（`data.json`，结构见 `blog/data.example.json`），
  后端负责生成静态文章页、sitemap 和 robots.txt。
- 管理员登录：密码以 `salt$sha256` 形式存在服务器上的 `admin.hash` 文件里，
  不进代码仓库。自己部署时生成一个：
  `python3 -c "import hashlib,secrets; s=secrets.token_hex(8); print(s+'$'+hashlib.sha256((s+'你的密码').encode()).hexdigest())" > admin.hash`
- 服务端自动化写接口用 `local.key` 文件里的密钥（`X-Local-Key` 请求头），
  同样只放在服务器上，不进仓库。
- `blog/shop_api.py` 是占位 stub：线上版本挂了一个商店后端，开源版不包含。

## 导航站

`nav/index.html` 单文件，打开就能看。今日福利区读同目录下的 `deals.json`
（由爬虫每天生成），节点订阅链接、邀请码等在源码里是占位符，换成自己的即可。

## 爬虫

```bash
python3 crawler/fetch_deals.py    # 生成 deals.json 和每日归档页
python3 crawler/fetch_nodes.py    # 生成 nodes.txt（公开免费节点，TCP 测活后保留）
```

数据源都是公开的 GitHub 仓库和公开网页。`crawler/azure/` 里的脚本把结果
scp 推到网站服务器，部署前把 `YOUR_SERVER_IP` 换成自己的服务器地址，
并配好 SSH 密钥登录。cron 每天跑一次即可。

## 说明

- 仓库里不含任何密码、密钥、token 和服务器 IP；需要的地方都是占位符。
- 图片、音乐等媒体文件未包含，页面引用路径保留，换成自己的素材即可。

## License

MIT
