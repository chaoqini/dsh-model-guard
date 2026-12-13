# dsh-model-guard

## English

A one-line notice above the composer input. When the current Session is routed to a provider that is not DeepSeek's own — anything other than `deepseek-account` (DeepSeek account login) or `deepseek-official` (DeepSeek API key) — it renders

> ⚠ This goes to a third party: xdpool / deepseek-v4-pro  [Details ▾]

and renders nothing otherwise, so it is invisible on DeepSeek routes. "Details" expands the full text: this Session's content is sent to that provider, do not paste API keys, passwords or tokens, this is only a warning and it does not block sending, and how to switch back.

It reads the host's public `modelSelection` Session projection (`{ next, lastUsed }`, where `next` is a just-made, not-yet-sent choice) and looks at `provider` only. It adds a single slot item at `conversation.input.dock` (`id: model-guard`, `order: 60`), styles it with host theme tokens, makes no network requests, does not read other plugins' DOM, and changes no host component; disabling the bundle rolls it back completely.

What it does not do:

- It only warns a person. It does not block sending, rewrite the model request, or scan what you pasted. The real safeguard is still: do not paste secrets into a third-party provider's Session.
- It cannot warn before the first message of a new Session. When nothing has been switched or sent yet the projection is empty, and the plugin renders nothing rather than guessing; the check starts once the first request has been written back. So if the default model is set to a third-party provider, the first message of a new Session is sent with no notice.
- The provider id only says which adapter the request is sent through. It does not verify that adapter's real baseURL, so an official route with a rewritten baseURL is not detected.
- Subagent Sessions are judged on their own route; the main Session does not light up because a subagent used a third-party provider.

## 中文

输入框上方的一条提醒：**当前会话的模型不是 DeepSeek 官方的 route** 时，显示

> ⚠ 内容将发往第三方：xdpool / deepseek-v4-pro  〔详情 ▾〕

官方模型时什么都不渲染，所以平时完全看不见。点「详情」展开完整说明：本会话内容会发送给该提供商、请勿粘贴 API Key / 密码 / 令牌、这只是提醒不会阻止发送、以及怎么切回官方模型。

![输入框上方的第三方提醒](screenshots/screenshot-1.png)

展开「详情」：

![展开详情后的完整说明](screenshots/screenshot-2.png)

> 上面两张是界面示意（interface mockup），用来说明位置与文案；实际颜色取自宿主主题 token，深浅色主题下自动跟随。

## 判断规则

读宿主公开的 `modelSelection` Session 投影（`{ next, lastUsed }`；`next` 是「刚切换、还没发送」的选择，宿主 wire 是 `next = pending ?? lastUsed`），只看 `provider`：

| provider | 含义 | 结论 |
|---|---|---|
| `deepseek-account` | DeepSeek 账号登录（`dsh-llm-deepseek-account`） | 官方 → 不提醒 |
| `deepseek-official` | DeepSeek 官方 API Key（`dsh-llm-deepseek-api-key`） | 官方 → 不提醒 |
| 其他（第三方中转、免费池、CLI 代挂……） | 请求发往别处 | 非官方 → 提醒 |

### 放行更多 provider

改 `client.js` 顶部的

```js
const OFFICIAL_PROVIDERS = ['deepseek-account', 'deepseek-official']
```

加上自己的 provider id，刷新页面即可。

## 位置与副作用

- 座位：`conversation.input.dock`（输入卡片上方、整行宽的条目，和 todo / goal / 队列同一排），`id: model-guard`、`order: 60`。
- 只读投影，不改宿主组件、不读别的插件的 DOM、不发网络请求。
- 样式只用主题 token（`--dsw-alias-state-warn-primary`、`--dsw-alias-label-primary`、`--dsw-alias-label-secondary`、`--dsw-alias-border-l1`），跟随深浅色主题。
- 关掉这个 bundle 就完全回退。

## 自测（不用真的切到第三方模型）

浏览器控制台执行：

```js
window.__DSH_MODEL_GUARD_DEBUG__ = true
```

然后切一次模型或刷新页面：官方模型下也会渲染（标签带「（自测）」），用来确认样式与位置。
执行 `window.__DSH_MODEL_GUARD_DEBUG__ = false` 恢复。

## 它不能做什么

- 只**提醒人**：不拦截发送、不改模型请求、不扫描粘贴的内容。真正的防线仍是：第三方 provider 的会话里不要贴密钥。
- **新会话的首条消息不提示**：宿主在「还没切过模型、还没发过请求」时 `modelSelection` 投影是空的，本插件此时不渲染（而不是猜一个）。第一次请求写回之后才开始判断。所以如果默认模型被设成第三方，新会话的第一条消息发出前没有提示 —— 这一点读不到就是读不到，插件不假装知道。
- provider id 只说明「请求发往哪个 adapter」，不校验那个 adapter 的真实 baseURL。用官方 route 但把 baseURL 改成第三方的情况，本插件看不出来。
- 子代理会话各按自己的 route 判断，主会话不会因为子代理用了第三方而亮起。
