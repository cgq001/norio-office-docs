---
{"title":"Docker 快速部署","description":"Office 私有化部署教程：拉取 Norio Office Docker 镜像，连接 PostgreSQL，启动平台并配置业务 Provider。","order":10,"sourceLabel":"集成平台部署与 SDK 文档","reviewedAt":"2026-11-29","updatedAt":"2026-12-09"}
---

本页介绍如何使用 Docker 完成 Office 私有化部署：拉取已发布的镜像 `805696667/norio-office:0.1.0`，通过 `docker run` 连接一套已有的 PostgreSQL，再进入管理后台配置业务接口。命令中的 IP、域名、数据库和密码均需替换为你的实际配置。

## 1. 准备运行环境

- 一台能够运行 Docker 的服务器。
- 一套**容器内部可访问**的 PostgreSQL，提前创建数据库和用户。
- 平台的访问地址，以及允许接入的业务页面来源。

应用镜像已包含 Go 服务、编辑器前端与基础字体，不需要在宿主机另装 Go、Node 或 Windows 字体。数据库不在应用镜像中。

以下多行启动命令使用 Linux shell 的 `\` 续行；在 PowerShell 中使用时，可以将启动命令合并为一行。

## 2. 拉取镜像

```sh
docker pull 805696667/norio-office:0.1.0
```

## 3. 创建 .env 文件

在部署目录中新建 `.env`，填写以下内容。这个文件放在服务器上，启动时通过 `--env-file` 注入容器，不需要挂载或复制到镜像中。

```dotenv
# 与后续 SDK 的 appId 保持一致。
WEBOFFICE_APP_ID=norio_office

# 首次启动时创建管理员；请替换密码。
WEBOFFICE_ADMIN_USERNAME=admin
WEBOFFICE_ADMIN_PASSWORD=replace-with-your-admin-password

# 必须填写容器内能访问到的 PostgreSQL 地址。
COLLAB_POSTGRES_HOST=192.168.1.10
COLLAB_POSTGRES_PORT=5432
COLLAB_POSTGRES_USER=norio
COLLAB_POSTGRES_PASSWORD=replace-with-your-database-password
COLLAB_POSTGRES_DB=norio_office
COLLAB_POSTGRES_SSLMODE=disable

# 包含平台与业务页面的来源；替换为实际协议、主机和端口。
COLLAB_ALLOWED_ORIGINS=http://192.168.1.100:8080,https://business.example.com

COLLAB_MAX_CONNECTIONS_PER_ROOM=100
COLLAB_MAX_EDITORS_PER_ROOM=10
TZ=Asia/Shanghai
```

`WEBOFFICE_APP_ID` 要求 8–32 位英文字母、数字或下划线。上例中平台通过 `http://192.168.1.100:8080` 访问；如果你的地址不同，记得同步修改来源配置。

容器中的 `localhost` 指向容器自身，不能用它表示宿主机或另一台数据库服务器。完整变量说明见[环境变量配置](/platform/configuration/)。

## 4. 启动平台

在 `.env` 所在目录执行：

```sh
docker run -d \
  --name norio-office \
  --init \
  --restart unless-stopped \
  --stop-timeout 45 \
  -p 8080:1234 \
  --env-file .env \
  -v norio-office-data:/app/data \
  805696667/norio-office:0.1.0
```

| 参数 | 含义 |
| --- | --- |
| `-p 8080:1234` | 将服务器 8080 端口映射到容器内的 1234 端口 |
| `--env-file .env` | 读取当前部署目录的配置文件 |
| `-v norio-office-data:/app/data` | 持久保存上传的字体、图片等应用资源 |
| `--stop-timeout 45` | 正常停止时给服务留出保存与关停时间 |

需要使用其他外部端口时，通常只修改 `-p` 左侧的 `8080`，容器端口仍为 `1234`。配置文件不在当前目录时，可使用 `--env-file /你的部署目录/.env`。

## 5. 确认服务状态

```sh
docker ps --filter name=norio-office
docker logs --tail=100 norio-office
curl -f http://127.0.0.1:8080/healthz
curl -f http://127.0.0.1:8080/readyz
```

数据库无法连接时，先检查数据库地址、用户、密码、数据库是否存在，以及容器到数据库的网络连通性。此时不要只根据容器出现在列表中就判断部署成功。

## 6. 登录后台并配置 Provider

打开 `http://服务器IP:8080/#/admin`，使用 `.env` 中配置的管理员账号登录。

首次进入后，完成 Provider Base URL、服务端签名密钥和应用能力配置。Provider 地址必须能从平台容器访问；具体职责和接口见[业务接口与权限](/platform/provider/)。

管理员只在数据库中尚无管理员时创建。修改 `.env` 中的管理员密码不会重置已有账号。

在完成 Provider 配置后，再检查业务就绪状态：

```sh
curl -f http://127.0.0.1:8080/api/weboffice/readyz
```

首次尚未配置 Provider 时，这个接口可能返回 503；它与基础服务、数据库就绪检查的含义不同。

## 7. 接入业务页面

下一步阅读 [SDK 接入](/platform/integration/)，使用同一个 `appId`、真实业务文档 ID 和用户 Token 打开文档。正式外网访问应配置 HTTPS / WSS，并让 `endpoint`、允许来源与实际域名对应。

部署文档站到 Cloudflare 只会得到静态说明页面。平台容器和 PostgreSQL 需要部署在能够运行这些服务的环境中。
