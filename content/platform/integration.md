---
{"title":"SDK 接入","description":"安装统一 SDK，使用平台 Token 与业务用户 Token 打开、保存和关闭文档。","order":30,"sourceLabel":"集成平台部署与 SDK 文档","reviewedAt":"2026-11-29"}
---

平台使用 `@norio-office/weboffice-sdk` 接入业务页面。SDK 通过 iframe 加载已部署平台中的编辑器，可用于 Vue、React 和普通网页。

## 接入前准备

请先完成 [Docker 部署](/platform/quickstart/)和[Provider 配置](/platform/provider/)，并准备：

| 参数 | 从哪里取得 |
| --- | --- |
| `endpoint` | 你部署的平台地址，例如 `https://office.example.com` |
| `appId` | 与服务端 `WEBOFFICE_APP_ID` 一致 |
| `fileId` | 业务系统中真实存在、当前用户可以访问的文档 ID |
| `token` | 业务系统为当前用户签发的访问 Token，由 Provider 校验 |

下面的 `example.com`、文档 ID 和用户 Token 都是示意值，需要替换；SDK 不会替你创建业务登录或文件接口。

## 1. 安装 SDK

在业务项目根目录执行：

```sh
npm install @norio-office/weboffice-sdk
```

使用平台接入时，业务页面安装这一个 SDK 即可，不需要另外安装四个编辑器组件包。编辑器页面、运行资源与基础字体由部署的平台提供。

## 2. 准备挂载容器

容器需要先存在于页面中，并有明确高度：

```html
<div id="office-container" style="width: 100%; height: 720px"></div>
```

Vue 在 `onMounted` 中执行初始化；React 在 `useEffect` 内调用异步初始化函数。切换文档或页面时，要管理实例生命周期，避免重复挂载。

## 3. 打开第一份文档

以下 TypeScript 代码在容器挂载后运行：

```ts
import {
  NorioWebOfficeSDK,
  getClientId,
  getNorioOfficeToken,
} from '@norio-office/weboffice-sdk'

const endpoint = 'https://office.example.com'
const appId = 'norio_office'

// 每个编辑器实例只生成一次；下面两次调用复用同一个值。
const clientId = getClientId()
const norioOfficeToken = await getNorioOfficeToken({
  endpoint,
  appId,
  clientId,
})

const office = NorioWebOfficeSDK.init({
  endpoint,
  appId,
  clientId,
  norioOfficeToken,
  fileId: 'file_001',
  officeType: 'word',
  token: '替换为业务系统返回的用户 Token',
  mount: '#office-container',
  mode: 'edit',
  collaboration: true,
})

office.ApiEvent.on('error', (error) => {
  console.error('编辑器错误：', error.code, error.message)
})

await office.ready()
```

`office.ready()` 等待 Runtime 页面加载。文件是否打开成功、用户权限以及后续错误，还需结合编辑器页面状态和错误事件处理。

### 四种编辑器类型

| 编辑器 | `officeType` |
| --- | --- |
| Word | `word` |
| Excel | `excel` |
| PPT | `ppt` |
| 富文本 | `rich` |

富文本的 SDK 类型是 `rich`，不是演示站点 URL 中的 `rich-text`。切换类型时，也要使用对应的业务文件和保存格式。

## 两个 Token 各管什么

| 参数 | 用途 |
| --- | --- |
| `norioOfficeToken` | 平台接入凭证，绑定 `appId` 与当前实例的 `clientId` |
| `token` | 业务用户凭证，由你的 Provider 校验用户、文件权限和业务身份 |

先调用 `getNorioOfficeToken()`，再把返回值传给 `init()`。不能分别生成两个不同的 `clientId`，也不能用平台 Token 代替业务用户 Token。

平台 Token 有效期为 24 小时，Runtime 保持打开时自动续期；平台签名密钥存放在 PostgreSQL。业务用户 Token 的有效期和刷新方式仍由业务系统管理。

## 4. 保存修改

下面的函数与上面的 `office` 实例一起使用，在用户点击业务页面的保存按钮时调用：

```ts
async function saveDocument() {
  try {
    const result = await office.save({ saveType: 'docx' })
    console.log('保存成功', result)
  } catch (error) {
    console.error('保存失败', error)
  }
}
```

| `officeType` | 主文档保存格式 |
| --- | --- |
| `word` | `docx` 或 `content` |
| `excel` | `xlsx` 或 `content` |
| `ppt` | `pptx` 或 `content` |
| `rich` | `content` |

`content` 表示完整编辑器模型 JSON。富文本在平台主文档保存流程中使用这个格式。主文档由 Gateway 调用 Provider 写回业务系统；保存接口未实现时，页面能编辑也不等于文件能保存。

## 5. 释放实例

离开页面或卸载业务组件时调用：

```ts
await office.destroy()
```

`destroy()` 用于释放 iframe、事件和等待中的调用，不会代替保存。需要保留用户修改时，应先完成保存，再销毁实例。React 异步初始化尚未完成就卸载时，也要在初始化返回后清理已创建的实例。

## 预览与协作

`mode: 'view'` 表示请求预览，`mode: 'edit'` 表示请求编辑。最终模式还受 Provider 权限与[协作容量](/platform/configuration/#单文档协作容量)影响。

`collaboration: true` 只是申请多人协作。应用需开启相应能力，用户需有对应权限，实际编辑器也需支持。多个用户打开同一业务文档时，文件身份应一致，每个实例的 `clientId` 各自独立。

## 上线前检查

- `appId` 与服务端一致，`endpoint` 指向你自己的平台。
- 管理端已配置 Provider，平台容器能够访问业务接口。
- 业务页面来源已经加入允许列表。
- HTTPS 页面使用可正常访问的 HTTPS 平台地址与 WSS 连接。
- 用户身份、文件权限和保存结果由真实业务接口验证。

正式同源部署通常不需要传 `runtimeBaseUrl`。只有前后端分离调试时，才按 SDK 规范显式启用 `debug: true`；调试模式也不会跳过鉴权。
