---
{"title":"集成平台介绍","seoTitle":"Office 私有化部署与 SDK 接入","description":"通过 Docker 完成 Office 私有化部署，连接 PostgreSQL 与业务 Provider，再用统一 SDK 接入 Word、Excel、PPT 和富文本编辑器。","order":0,"sourceLabel":"集成平台部署与 SDK 文档","reviewedAt":"2026-11-29","updatedAt":"2026-12-09"}
---

Norio Office 集成平台用于 Office 私有化部署，面向需要在自己系统中打开、编辑和保存办公文档的团队。将平台部署到自己的服务器或容器环境后，业务页面通过统一 SDK 挂载编辑器，业务后端提供文件、用户和权限接口。Word、Excel、PPT 与富文本共用一套接入流程。

## 平台包含什么

Docker 镜像 `805696667/norio-office` 内置 Go 服务、四个编辑器前端、基础字体、管理后台和 SDK 接入页面。**PostgreSQL 独立部署，需要另外连接。**

| 部分 | 负责的事情 |
| --- | --- |
| 四类编辑器 | 显示和编辑文档、表格、演示文稿与富文本 |
| Runtime | 在 iframe 中加载对应编辑器，处理页面状态和保存请求 |
| Go Gateway | 校验应用、来源、Token 和权限，连接 Provider、协作房间与持久化 |
| 管理后台 | 配置 Provider、应用能力及相关管理项 |
| 前端 SDK | 创建 iframe、打开文档、监听事件、调用保存和释放实例 |
| 基础字体与资源 | 随镜像交付，由平台管理；首次启动会将基础字体导入持久化目录 |

## 你的系统需要提供什么

平台通过 **Provider** 连接业务系统。Provider 就是由你实现的一组后端接口：告诉平台当前用户是谁、文件在哪里、有没有编辑权限，以及修改后保存到哪里。

正式文档保存时，编辑器生成文件或内容，平台再调用 Provider 写回你的业务系统。文件的最终存储位置、业务身份和权限仍由你的系统决定。

```text
业务页面 → SDK → 平台 iframe / Runtime → Go Gateway → 你的 Provider
                                              ↓
                                     PostgreSQL 与协作服务
```

例如，在 OA 中打开一份合同：OA 先确定合同 ID 和当前登录用户的 Token；SDK 打开 Word；平台向 OA 的 Provider 查询用户、合同和权限；点击保存后，平台将修改后的合同交给 OA 保存。

## npm 组件和集成平台怎么选

| 接入方式 | 适合什么场景 | 首次接入需要做什么 |
| --- | --- | --- |
| 单独安装编辑器 npm 包 | 在 Vue 3 页面中直接控制组件、数据和界面 | 安装对应组件，配置样式、数据与资源 |
| 集成平台 + SDK | 在已有业务系统中统一打开四类文档，通过业务接口管理文件和权限 | 部署 Docker、连接 PostgreSQL、配置 Provider、接入 SDK |

平台 SDK 负责挂载 iframe，可以在 Vue、React 或普通网页中使用。它不要求业务页面分别安装四个 Vue 编辑器包。编辑器的移动端功能仍在设计中。

## 多人协作如何开启

平台提供 Docker 版本的多人协作能力。SDK 的 `collaboration: true` 表示申请协作，还需要应用已开启相应能力、当前编辑器支持、用户权限允许，才会真正进入协作。

协作名额、预览降级及容量配置见[环境变量配置](/platform/configuration/)。当前配套部署是单实例应用；不能直接增加副本就认为同一文档已经支持跨实例协作。

## 建议的接入顺序

1. 按 [Docker 快速部署](/platform/quickstart/)启动平台，确认数据库连接成功。
2. 在管理后台配置 Provider，并实现[业务接口与权限](/platform/provider/)。
3. 按 [SDK 接入](/platform/integration/)打开一份真实业务文档，完成编辑、保存和重新打开。
4. 再验证多人协作、连接限制、资源上传和业务权限。
5. 上线前落实[数据备份与升级](/platform/operations/)。

镜像示例使用 `805696667/norio-office:0.1.0`，SDK 示例依据 `@norio-office/weboffice-sdk` 当前公开接口整理。部署和升级时应使用相互匹配的服务与 SDK 版本。
