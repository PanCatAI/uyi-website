export type Provider = 'meshy' | 'tripo' | 'marble'
export type CreditBalance = { provider: Provider | 'tripo_character'; allowance: number; consumed: number; reserved: number; remaining: number; unit: 'credits' }
export type CreatorAccount = {
  balances?: CreditBalance[];
  keyId: string; providers: Provider[]; allowance: number; consumed: number; reserved: number;
  remaining: number; unit: 'job'; hasKey: boolean; canRevealKey: boolean; revision: number
}
export const visibleProviders = ['tripo', 'meshy'] as const
export const integrations = {
  meshy: { name: 'Meshy', base: '/openapi/v2', path: '/text-to-3d', auth: 'Authorization: Bearer', params: { mode: 'preview', prompt: 'A ceramic table lamp' } },
  tripo: { name: 'Tripo', base: '/v3', path: '/generation/text-to-model', auth: 'Authorization: Bearer', params: { prompt: 'A ceramic table lamp' } },
  marble: { name: 'World Labs Marble', base: '/marble/v1', path: '/worlds:generate', auth: 'WLT-Api-Key:', params: { world_prompt: { type: 'text', text_prompt: 'A music studio at dusk' } } },
} as const
export function curlExample(provider: Provider, origin: string) {
  const service = integrations[provider]
  return [
    'curl -X POST "' + origin + service.base + service.path + '"',
    '  -H "' + service.auth + ' $UYI_CREATOR_KEY"',
    '  -H "Content-Type: application/json"',
    '  -H "Idempotency-Key: $REQUEST_ID"',
    "  -d '" + JSON.stringify(service.params) + "'",
  ].join(' ' + String.fromCharCode(92) + '\n')
}
export const copy = {
  en: {
    intro: 'Generate 3D objects and worlds with your UYi API key.',
    signin: 'Sign in with UYi', loginHint: 'Use your email or Google account.', logout: 'Sign out', retry: 'Try again',
    signinError: 'Your sign-in expired. Please start again.', unavailable: 'Could not load your account.',
    noGrant: 'Generation access has not been enabled for your account. Ask your UYi contact to assign services and a quota.',
    enabled: 'Enabled', disabled: 'Not enabled', grant: 'Authorized services', remaining: 'credits available', noCredits: 'No credit balance has been assigned for this service.', used: 'Used', held: 'Reserved', total: 'Total',
    active: 'Active', copyKey: 'Copy API Key', activeHint: 'Copy your current key to use it in your tools.', legacyHint: 'To copy this older key, first replace it and update the tools that use it. You can copy the replacement here whenever you return.', empty: 'No active key', emptyHint: 'Create a key to connect your tools to your authorized services.',
    create: 'Create key', rotate: 'Replace key', revoke: 'Revoke', once: 'Your API key',
    saved: 'I’ve saved my key', cancel: 'Cancel', confirmRotate: 'Replace the current key? Tools using it will need the new key.',
    confirmRevoke: 'Revoke this key? Tools using it will lose access. Your balance is retained.',
    balance: 'Generation quota', connect: 'Connect a service', example: 'Copy example', copy: 'Copy', copied: 'Copied',
    failedCopy: 'Select and copy manually.', restricted: 'This service is not enabled for your account.',
    stale: 'Your key changed. The latest settings are displayed.', error: 'The request failed. Refresh your account before trying again.',
    busy: 'Loading…', params: 'Set UYI_CREATOR_KEY in your environment. Use one REQUEST_ID per job and reuse it on retries.',
    close: 'Close', access: 'Local tools and scripts', refresh: 'Refresh',
  },
  'zh-CN': {
    intro: '用一把 UYi API 密钥，在自己的工具里生成 3D 物件和世界。',
    signin: '登录 UYi', loginHint: '使用邮箱或 Google 账号登录。', logout: '退出登录', retry: '重试',
    signinError: '登录已过期，请重新开始。', unavailable: '暂时无法读取账号。',
    noGrant: '当前账号还未开通生成服务。请联系 UYi 管理员分配服务和额度。',
    enabled: '已开通', disabled: '未开通', grant: '已授权服务', remaining: '可用 credits', noCredits: '此服务尚未分配 credits。', used: '已使用', held: '预留中', total: '总额度',
    active: '有效', copyKey: '复制 API Key', activeHint: '复制当前密钥，即可在自己的工具中使用。', legacyHint: '这把旧密钥需要先更换一次才能复制。更换后请更新已接入的工具，以后可以随时回来复制新密钥。', empty: '尚无有效密钥', emptyHint: '创建密钥后即可从自己的创作工具调用已授权的服务。',
    create: '创建密钥', rotate: '更换密钥', revoke: '撤销', once: '你的 API Key',
    saved: '我已保存', cancel: '取消', confirmRotate: '更换当前密钥？使用旧密钥的工具需要更新。',
    confirmRevoke: '撤销这把密钥？正在使用它的工具将失去访问权限，你的余额会保留。',
    balance: '生成额度', connect: '接入服务', example: '复制示例', copy: '复制', copied: '已复制',
    failedCopy: '请选择内容并手动复制。', restricted: '当前账号尚未获准使用此服务。',
    stale: '密钥已更新，已为你重新读取当前状态。', error: '请求失败，请刷新账号信息后再试。',
    busy: '正在读取…', params: '在环境变量中设置 UYI_CREATOR_KEY。每次新任务设置一个 REQUEST_ID，重试时沿用原值。',
    close: '关闭', access: '本地工具与脚本', refresh: '刷新',
  },
  ja: {
    intro: 'UYi の API キーで、いつものツールから 3D オブジェクトと世界を生成。',
    signin: 'UYi にログイン', loginHint: 'メールアドレスまたは Google アカウントでログイン。', logout: 'ログアウト', retry: '再試行',
    signinError: 'ログインの有効期限が切れました。もう一度お試しください。', unavailable: 'アカウントを読み込めませんでした。',
    noGrant: 'このアカウントの生成サービスは未設定です。UYi の担当者にサービスと利用枠の割り当てをご依頼ください。',
    enabled: '設定済み', disabled: '未設定', grant: '利用可能なサービス', remaining: '利用可能 credits', noCredits: 'このサービスの credits はまだ割り当てられていません。', used: '使用済み', held: '予約中', total: '利用枠',
    active: '有効', copyKey: 'API キーをコピー', activeHint: '現在のキーをコピーしてツールに設定できます。', legacyHint: 'この旧形式のキーをコピーするには、一度変更して連携先を更新してください。新しいキーはここでいつでもコピーできます。', empty: '有効なキーはありません', emptyHint: 'キーを作成すると、お使いのツールから許可されたサービスに接続できます。',
    create: 'キーを作成', rotate: 'キーを変更', revoke: '無効化', once: 'あなたの API キー',
    saved: '保存しました', cancel: 'キャンセル', confirmRotate: '現在のキーを変更しますか？利用中のツールの設定を更新してください。',
    confirmRevoke: 'キーを無効にしますか？ツールからアクセスできなくなります。残り回数は維持されます。',
    balance: '生成クォータ', connect: 'サービス接続', example: 'サンプルをコピー', copy: 'コピー', copied: 'コピーしました',
    failedCopy: '内容を選択してコピーしてください。', restricted: 'このサービスは未設定です。',
    stale: 'キーが変更されました。最新の設定を表示しています。', error: '失敗しました。アカウントを再読み込みしてください。',
    busy: '読み込み中…', params: '環境変数に UYI_CREATOR_KEY を設定。新規ジョブごとに REQUEST_ID を作成し、再試行時には同じ値を使用します。',
    close: '閉じる', access: 'ローカルツール・スクリプト', refresh: '更新',
  },
}
