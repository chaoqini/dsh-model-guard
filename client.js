// dsh-model-guard — 浏览器半边 / browser half.
//
// 当前会话的模型如果不是 DeepSeek 官方的 route（provider 不是 deepseek-account /
// deepseek-official），就在输入卡片上方（conversation.input.dock，全宽一行）
// 挂一条警示；官方模型时什么都不渲染，平时完全看不见。
//
// 数据来源是宿主公开的 `modelSelection` Session 投影：
//   { next: { provider, model, reasoningEffort } | null, lastUsed: {...} | null }
// `next` 是「刚切换、还没发送」的选择（宿主 wire：next = pending ?? lastUsed）。
//
// 不 import 任何 @deepseek-ai/dsh-client-* 包，不读别的插件的 DOM，不改宿主组件；
// 关闭/卸载本 bundle 时注册一起回退。
window.__ModuleLoader__.load({
  id: 'dsh-model-guard',
  factory: (require) => {
    const react = require('react')

    const name = 'dsh-model-guard'
    const inject = ['slots', 'locale']
    const NS = 'dsh-model-guard'

    // DeepSeek 官方 route。宿主源码里的取值：
    //   dsh-llm-deepseek-account  → PROVIDER = 'deepseek-account'
    //   dsh-llm-deepseek-api-key  → PROVIDER = 'deepseek-official'
    // 其余 provider（第三方中转、免费池、CLI 代挂……）一律视为「外面的模型」。
    // 想放行更多 provider，把它自己的 provider id 加进这个数组。
    const OFFICIAL_PROVIDERS = ['deepseek-account', 'deepseek-official']

    const zh = {
      'notice.label': '内容将发往第三方',
      'notice.separator': '：',
      'notice.detailLabel': '详情',
      'notice.hint':
        '本会话内容会发送给这个第三方提供商。请勿粘贴 API Key、密码、令牌等敏感信息。',
      'notice.notBlocking': '这只是提醒，不会阻止发送。',
      'notice.switch':
        '切回官方：点下方模型选择器，选 DeepSeek 账号里的模型。',
      'notice.unknownProvider': '未知提供商',
      'notice.debug': '（自测）',
    }
    const en = {
      'notice.label': 'This goes to a third party',
      'notice.separator': ': ',
      'notice.detailLabel': 'Details',
      'notice.hint':
        'This Session is routed to a third-party provider; its content is sent there. Do not paste API keys, passwords, or tokens.',
      'notice.notBlocking': 'This is only a warning; it does not block sending.',
      'notice.switch':
        'Switch back: open the model picker below and choose a model from the DeepSeek account.',
      'notice.unknownProvider': 'unknown provider',
      'notice.debug': '(self-test)',
    }

    /** 从 modelSelection 投影里取当前生效的 route；读不到就返回 null。 */
    function readRoute(projection) {
      if (projection === null || typeof projection !== 'object') return null
      const selected = projection.next ?? projection.lastUsed
      if (selected === null || typeof selected !== 'object') return null
      const provider = typeof selected.provider === 'string' ? selected.provider.trim() : ''
      const model = typeof selected.model === 'string' ? selected.model.trim() : ''
      if (provider === '' && model === '') return null
      return { provider, model }
    }

    function isOfficial(provider) {
      return OFFICIAL_PROVIDERS.indexOf(provider) >= 0
    }

    const bannerStyle = {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      boxSizing: 'border-box',
      width: '100%',
      padding: '6px 10px',
      borderRadius: '8px',
      border: '1px solid var(--dsw-alias-state-warn-primary)',
      background:
        'color-mix(in srgb, var(--dsw-alias-state-warn-primary) 10%, transparent)',
      color: 'var(--dsw-alias-label-primary)',
      fontSize: '12px',
      lineHeight: '18px',
    }
    const iconStyle = {
      color: 'var(--dsw-alias-state-warn-primary)',
      flex: 'none',
    }
    const textStyle = {
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    }
    const routeStyle = {
      color: 'var(--dsw-alias-label-secondary)',
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    }
    const buttonStyle = {
      flex: 'none',
      marginLeft: 'auto',
      padding: '0 6px',
      border: '1px solid var(--dsw-alias-border-l1)',
      borderRadius: '6px',
      background: 'transparent',
      color: 'var(--dsw-alias-label-secondary)',
      font: 'inherit',
      cursor: 'pointer',
    }
    const detailStyle = {
      marginTop: '4px',
      padding: '0 10px',
      color: 'var(--dsw-alias-label-secondary)',
      fontSize: '12px',
      lineHeight: '18px',
    }

    // 宿主标准 slot props 里没有 useProjection 时（更旧的宿主），不在组件里条件调用
    // hook，而是在这里就判断掉，避免 hook 数量变化。
    let reportedMissingProjection = false
    function GuardNotice(props) {
      if (typeof props.useProjection !== 'function') {
        if (!reportedMissingProjection) {
          reportedMissingProjection = true
          console.info(
            '[dsh-model-guard] 宿主没有提供 useProjection：这条提醒在旧版宿主上不可用，其它功能不受影响。',
          )
        }
        return null
      }
      return react.createElement(GuardBanner, props)
    }

    function GuardBanner(props) {
      const translate = typeof props.t === 'function' ? props.t : (key) => key
      const projection = props.useProjection('modelSelection')
      const [open, setOpen] = react.useState(false)

      const route = readRoute(projection)
      if (route === null) return null

      // 本地自测钩子：控制台执行 `window.__DSH_MODEL_GUARD_DEBUG__ = true`
      // 后切一次模型/刷新，官方模型下也会渲染，用来确认样式与位置。
      const debugMode =
        typeof window !== 'undefined' && window.__DSH_MODEL_GUARD_DEBUG__ === true
      if (!debugMode && isOfficial(route.provider)) return null

      const providerText =
        route.provider === '' ? translate('notice.unknownProvider') : route.provider
      const routeText = route.model === '' ? providerText : providerText + ' / ' + route.model
      const label = translate('notice.label') + (debugMode ? translate('notice.debug') : '')
      const fullText =
        translate('notice.hint') +
        ' ' +
        translate('notice.notBlocking') +
        ' ' +
        translate('notice.switch')

      return react.createElement(
        'div',
        { 'data-dsh-model-guard': '' },
        react.createElement(
          'div',
          {
            role: 'status',
            'aria-label': label + ' · ' + routeText + '. ' + fullText,
            title: fullText,
            style: bannerStyle,
          },
          react.createElement('span', { 'aria-hidden': 'true', style: iconStyle }, '⚠'),
          react.createElement(
            'span',
            { style: textStyle },
            react.createElement('span', { style: { fontWeight: 600 } }, label),
            translate('notice.separator'),
            react.createElement('span', { style: routeStyle }, routeText),
          ),
          react.createElement(
            'button',
            {
              type: 'button',
              'aria-expanded': open,
              onClick: () => setOpen((value) => !value),
              style: buttonStyle,
            },
            translate('notice.detailLabel') + (open ? ' ▴' : ' ▾'),
          ),
        ),
        open
          ? react.createElement(
              'div',
              { style: detailStyle },
              translate('notice.hint') +
                ' ' +
                translate('notice.notBlocking') +
                ' ' +
                translate('notice.switch'),
            )
          : null,
      )
    }

    function apply(ctx) {
      ctx.effect(
        () => ctx.locale.register(NS, { zh, en }),
        'dsh-model-guard: locale dictionaries',
      )
      const t = ctx.locale.bind(NS)

      ctx.slots.inject('conversation.input.dock', () =>
        ctx.slots.register(
          {
            name: 'conversation.input.dock',
            id: 'model-guard',
            // 排在宿主自己的 todo / goal / queue 之后。
            order: 60,
            inject: () => ({ t }),
          },
          GuardNotice,
        ),
      )
    }

    return { name, inject, apply }
  },
})
