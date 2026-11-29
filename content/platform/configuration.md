---
{"title":"环境变量配置","description":"说明 AppID、数据库、允许来源、协作人数和 Compose 配置的区别。","order":20,"sourceLabel":"集成平台部署与 SDK 文档","reviewedAt":"2026-11-29"}
---

使用已发布镜像直接启动时，把下面的变量填写在 `.env` 中，再通过 `docker run --env-file .env` 注入。**修改 `.env` 后需要重新创建容器**，已有容器不会自动读取文件的新内容。

## 应用与管理员

| 变量 | 镜像默认值 | 说明 |
| --- | --- | --- |
| `WEBOFFICE_APP_ID` | 无 | 必填，8–32 位英文字母、数字或下划线；与 SDK 的 `appId` 一致，升级时保持一致 |
| `WEBOFFICE_ADMIN_USERNAME` | 无 | 首次创建管理员时填写，例如 `admin` |
| `WEBOFFICE_ADMIN_PASSWORD` | 无 | 首次创建管理员时填写，没有内置默认密码 |

管理员账号只在数据库中尚无管理员时创建。数据库已有管理员后，修改这两个环境变量不会覆盖账号或重置密码。

Provider Base URL、签名密钥和应用能力在管理端配置，不是把 SDK 参数填进 `.env` 就会自动完成。

## PostgreSQL

| 变量 | 镜像默认值 | 说明 |
| --- | --- | --- |
| `COLLAB_POSTGRES_HOST` | 无 | 容器可访问的数据库地址 |
| `COLLAB_POSTGRES_PORT` | `5432` | 数据库端口 |
| `COLLAB_POSTGRES_USER` | 无 | 数据库用户名 |
| `COLLAB_POSTGRES_PASSWORD` | 无 | 数据库密码 |
| `COLLAB_POSTGRES_DB` | `postgres` | 数据库名称，需提前创建 |
| `COLLAB_POSTGRES_SSLMODE` | `disable` | 按数据库要求设置 SSL 模式 |
| `COLLAB_POSTGRES_MAX_OPEN_CONNS` | `20` | 应用的数据库连接池上限 |

应用容器与 PostgreSQL 是独立服务。`localhost` 表示当前容器，不能用来指代另一台机器或另一个容器中的数据库。

## 允许访问的来源

`COLLAB_ALLOWED_ORIGINS` 的镜像默认值为 `*`。部署时填写平台和业务页面实际使用的来源，多个值以英文逗号分隔：

```dotenv
COLLAB_ALLOWED_ORIGINS=https://office.example.com,https://business.example.com
```

来源由协议、主机和端口组成。`http://localhost:5173` 与 `http://localhost:5174` 是不同来源；这里填写的是页面来源，不是带路径的文件地址。

SDK 的 `endpoint` 仍需填写平台服务地址，来源配置不能代替应用标识、Token 或 Provider 权限校验。

## 单文档协作容量

| 变量 | 默认值 | 最大值 | 计数范围 |
| --- | --- | --- | --- |
| `COLLAB_MAX_CONNECTIONS_PER_ROOM` | `100` | `365` | 同一文档的编辑与预览协作连接总数 |
| `COLLAB_MAX_EDITORS_PER_ROOM` | `10` | `100` | 其中允许编辑的连接数，不能超过总连接数 |

```dotenv
COLLAB_MAX_CONNECTIONS_PER_ROOM=100
COLLAB_MAX_EDITORS_PER_ROOM=10
```

以默认配置为例：

1. 前 10 个符合权限要求的编辑连接可以编辑。
2. 编辑名额已满，但总连接未满时，新连接进入协同预览，仍能接收更新。
3. 总连接已满时，新请求进入静态预览，不创建协作 WebSocket，也不持续接收后续更新。

不排队，也不会自动把预览提升为编辑。需要编辑时重新打开文档，再申请当时可用名额。一个账号打开多个窗口，按实际连接计数。

未配置或配置值小于等于 0 时使用默认值；超过最大值时按最大值处理；非整数配置会导致启动报错。修改配置后需重新创建容器。

这套容量规则针对当前单实例服务。不能把进程内的限制当作多个应用实例共享的集群限额。

## 演示、日志与端口

| 变量 | 镜像默认值 | 说明 |
| --- | --- | --- |
| `WEBOFFICE_DEMO_ENABLED` | `0` | `1` 开启临时演示，`0` 关闭；演示文档在内存中，不承诺重启恢复 |
| `COLLAB_ENABLE_DEV_ENDPOINTS` | `false` | 是否开放开发调试接口 |
| `COLLAB_LOG_LEVEL` | `info` | `debug`、`info`、`warn` 或 `error` |
| `PORT` | `1234` | 容器内端口，通常保持默认，只调整宿主机端口映射 |
| `TZ` | 未显式设置 | 示例使用 `Asia/Shanghai` |

开启临时演示不能替代正式业务的 Provider、文件存储和权限接口。

## docker run 与配套 Compose 的字段区别

本网站的[快速部署](/platform/quickstart/)直接运行发布镜像，使用 `COLLAB_POSTGRES_*`。如果拿到配套 Compose 部署文件，则按其 `.env.example` 使用 `POSTGRES_*`，由 Compose 转换后注入应用容器。

| 直接运行镜像 | 配套 Compose 中的配置名 |
| --- | --- |
| `COLLAB_POSTGRES_HOST` | `POSTGRES_HOST` |
| `COLLAB_POSTGRES_PORT` | `POSTGRES_PORT` |
| `COLLAB_POSTGRES_USER` | `POSTGRES_USER` |
| `COLLAB_POSTGRES_PASSWORD` | `POSTGRES_PASSWORD` |
| `COLLAB_POSTGRES_DB` | `POSTGRES_DB` |
| `COLLAB_POSTGRES_SSLMODE` | `POSTGRES_SSLMODE` |
| `COLLAB_POSTGRES_MAX_OPEN_CONNS` | `POSTGRES_MAX_OPEN_CONNS` |

只有在持有配套 Compose 文件的目录中，才执行其部署命令：

```sh
docker compose --env-file .env config --quiet
docker compose --env-file .env up -d
```

配套 Compose 默认绑定 `127.0.0.1:8080`，用于宿主机反向代理；直接通过服务器 IP 访问时需修改 `OFFICE_BIND_ADDRESS`。拉取镜像不会自动获得配套 Compose 文件，请按实际使用的部署方式填写配置。
