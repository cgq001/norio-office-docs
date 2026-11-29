---
{"title":"业务接口与权限","description":"理解 Provider 的职责，接入用户、文档、权限、保存和资源上传。","order":40,"sourceLabel":"集成平台部署与 SDK 文档","reviewedAt":"2026-11-29"}
---

Provider 是业务系统提供给集成平台的一组 HTTP 接口。平台据此查询当前用户、打开文件、检查权限，并把编辑结果保存回业务系统。

## 先在管理端配置

进入 `http://服务器IP:8080/#/admin`，配置业务系统的 Provider Base URL、服务端签名密钥和应用能力。

Base URL 必须能从平台容器访问。服务端签名密钥保存在服务端，不能放到 SDK 参数、iframe 地址或浏览器代码里。正式部署需要你自己的 Provider，平台不内置正式业务 Mock。

## 第一次接入需要哪些接口

| 方法与路径 | 做什么 |
| --- | --- |
| `GET /noriooffice/v1/users/me` | 根据业务用户 Token 查询当前用户 |
| `GET /noriooffice/v1/files/{fileId}?officeType=word` | 查询文档信息、完整模型或文件地址 |
| `GET /noriooffice/v1/files/{fileId}/permission?officeType=word` | 返回当前用户的 `view` 与 `edit` 权限 |
| `POST /noriooffice/v1/files/{fileId}/upload` | 保存主文档文件或完整 JSON 内容 |
| `POST /noriooffice/v1/files/{fileId}/assets` | 按需保存图片、视频、附件等文档资源 |

路径中的 `fileId` 使用真实业务文档 ID，`officeType` 使用 `word`、`excel`、`ppt` 或 `rich`。Provider 接口与平台自身的 `/api/weboffice/...` 接口是两组不同接口，不要把 Gateway 地址当成业务 Provider。

## 返回当前用户

`GET /noriooffice/v1/users/me` 的示例响应：

```json
{
  "code": 200,
  "msg": "查询成功",
  "data": {
    "userId": "user_001",
    "nickname": "Alice",
    "avatar": "",
    "avatarText": "A",
    "avatarColor": "#2f6df6"
  }
}
```

用户信息由 Provider 根据业务 Token 返回，不能只信任浏览器传来的昵称或用户 ID。没有头像时可返回昵称或用户 ID，由平台生成头像占位展示。

## 打开已有文件

例如 Excel 文档的响应：

```json
{
  "code": 200,
  "msg": "查询成功",
  "data": {
    "fileId": "excel-demo-file-001",
    "name": "客户数据.xlsx",
    "officeType": "excel",
    "fileType": "xlsx",
    "mimeType": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "size": 10240,
    "saveType": "xlsx",
    "content": null,
    "file": {
      "url": "https://business.example.com/files/excel-demo-file-001.xlsx",
      "name": "客户数据.xlsx",
      "mimeType": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "size": 10240
    },
    "isEmpty": false
  }
}
```

`file.url` 必须是实际可访问的文件地址。已有文档的 `content` 与 `file` 二选一：返回 Office 文件时使用 `file`；返回完整编辑器模型时使用 `content`、`saveType: 'content'`，并让 `file` 为 `null`。

富文本的主内容使用完整模型 JSON，走 `content` 模式。

## 新建空文档

业务系统先创建文档 ID。Provider 查到这个 ID、但还没有正文或文件时，返回 `isEmpty: true`，同时将 `content` 和 `file` 设为 `null`，Runtime 会创建空编辑器。

“已经创建但内容为空”与“没有这个文档、文档被删除或用户无权访问”需要区分。后者应返回真实业务错误，不应都转换成空文档。

## 返回编辑权限

权限接口的示例响应：

```json
{
  "code": 200,
  "msg": "查询成功",
  "data": {
    "view": true,
    "edit": true
  }
}
```

- SDK 请求 `mode: 'view'`，需要 `view: true`。
- SDK 请求 `mode: 'edit'`，需要 `view: true` 和 `edit: true`。
- 没有权限时，Runtime 显示对应状态，不加载可编辑文档。

平台 Token 负责平台接入，业务用户 Token 负责业务身份。Provider 仍应检查当前用户是否能访问这份文件，隐藏前端按钮不能代替后端权限。

## 保存主文档

`POST /noriooffice/v1/files/{fileId}/upload` 接收主文档保存结果。请求包含 `officeType`、`saveType`，以及下列两者之一：

| 字段 | 何时使用 |
| --- | --- |
| `file` | 保存 DOCX、XLSX、PPTX 等文件字节时 |
| `content` | `saveType=content` 时；字段内容是完整 `v-model` JSON |

主文档格式对应关系见 [SDK 保存说明](/platform/integration/#4-保存修改)。旧二进制格式 `doc`、`xls` 和 `ppt` 不在这个保存接口的支持范围内。

SDK 调用 `save()` 后，Runtime 生成内容，Gateway 校验并调用 Provider，Provider 完成业务存储后再返回结果。业务页面应根据保存成功或失败的结果提示用户。

## 保存图片、视频与附件

资源上传使用独立的 `POST /noriooffice/v1/files/{fileId}/assets`，请求包含文件和用途信息：

| 字段 | 说明 |
| --- | --- |
| `file` | 资源文件 |
| `officeType` | 编辑器类型 |
| `resourceType` | `image`、`video`、`audio` 或 `file` |
| `kind` | 组件用途，例如 `image`、`video`、`attachment`、`comment-image` |
| `scene` | `rich-content`、`rich-comment` 或 `office-collaboration` |

返回结果的 `data` 必须包含 `assetId` 与稳定的 `url`，例如：

```json
{
  "code": 200,
  "msg": "上传成功",
  "data": {
    "assetId": "asset_001",
    "fileId": "file_001",
    "officeType": "rich",
    "resourceType": "image",
    "kind": "image",
    "scene": "rich-content",
    "url": "https://business.example.com/assets/asset_001.png",
    "mimeType": "image/png",
    "size": 2048
  }
}
```

所有有权限阅读文档的人都应能按业务规则访问资源。临时 `blob:` 地址或只属于上传者本机的路径不能作为长期资源地址。

## 第一次联调怎么验收

1. 用真实用户 Token 返回当前用户。
2. 打开该用户有权查看、编辑的文档，再尝试无权限文档。
3. 修改并保存，确认业务存储收到文件或 JSON，重新打开能恢复。
4. 上传图片或附件，用另一位有权限用户重新打开检查资源。
5. 再接入候选查询、评论等业务功能，并使用对应版本完整 Provider 契约补齐接口。

本页说明首次打开和保存所需的基础接口。接口字段、签名与扩展能力应与实际部署的服务版本一致。
