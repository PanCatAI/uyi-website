export type StudioFile = { sha256: string; bytes: number }
export type StudioJob = {
  project: string
  job_id: string
  created_at: number
  base_version: string | null
  status: 'queued' | 'running' | 'succeeded' | 'cancelled' | 'failed'
  error: string | null
  compute_ms: number | null
  artifacts: Record<string, StudioFile>
}
export type StudioData = { jobs: StudioJob[]; storage_bytes: number; compute_ms: number }

const files = ['scene.glb', 'scene.blend', 'layout.json', 'perspective.png', 'plan.png', 'verification.json']
const base = '/api/creator/studio/'
async function studioRead(path: string, signal?: AbortSignal) {
  const response = await fetch(base + path, {
    signal, headers: { 'X-UYi-Studio': '1' }, credentials: 'same-origin', cache: 'no-store', redirect: 'error',
  })
  if (!response.ok) throw new Error(String(response.status))
  return response
}

export async function fetchStudioJobs(signal: AbortSignal): Promise<StudioData> {
  return (await studioRead('jobs', signal)).json()
}

export async function verifiedFile(job: StudioJob, name: string, signal?: AbortSignal) {
  const file = job.artifacts[name]
  if (!files.includes(name) || !file || !/^[0-9a-f]{32}$/.test(job.job_id)) throw new Error('invalid_file')
  const response = await studioRead('artifacts/' + job.job_id + '/' + name, signal)
  const data = await response.arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  const hex = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('')
  if (data.byteLength !== file.bytes || hex !== file.sha256) throw new Error('corrupt')
  return new Blob([data], { type: name.endsWith('.png') ? 'image/png' : 'application/octet-stream' })
}

export const studioCopy = {
  'zh-CN': {
    title: '云端项目', project: '项目', versions: '版本与任务', job: '任务', base: '基于', total: '全部项目',
    time: '云端耗时', storage: '云端存储', files: '交付文件', perspective: '透视', plan: '俯视',
    queued: '排队中', running: '正在构建', succeeded: '已完成', cancelled: '已取消', failed: '失败',
    empty: '用本地客户端、Codex 或 Claude Code 创建场景后，可以在这里查看版本和下载文件。',
    unavailable: '项目暂时无法读取，请刷新重试。', expired: '登录已过期，请重新登录。',
    timeout: '构建超时，请从客户端重试。', build_failed: '场景构建失败，请检查布局后重试。',
    pending: '任务完成后会自动显示预览。', verify: '下载前自动校验 SHA-256。',
    error: '无法读取文件，或文件校验失败。请刷新重试。', download: '下载',
    note: '仅显示实际资源用量。供应商积分单列，个人模型密钥的消耗不计入平台账单。',
    setup: '接入 Creator Studio', local: '本地客户端', guide: '先通过内部测试通道转发端口 18787，再在本地设置 UYI_CREATOR_KEY。模型密钥仅在本机配置。',
    refresh: '刷新项目', unknown: '未记录', loading: '读取中…',
  },
  en: {
    title: 'Cloud projects', project: 'Project', versions: 'Versions & jobs', job: 'Job', base: 'Based on', total: 'All projects',
    time: 'Compute time', storage: 'Cloud storage', files: 'Files', perspective: 'Perspective', plan: 'Top view',
    queued: 'Queued', running: 'Building', succeeded: 'Ready', cancelled: 'Cancelled', failed: 'Failed',
    empty: 'Create a scene in the local app, Codex or Claude Code to see versions and download files here.',
    unavailable: 'Projects are unavailable. Refresh to try again.', expired: 'Session expired. Sign in again.',
    timeout: 'The build timed out. Retry in your client.', build_failed: 'The build failed. Check the layout before retrying.',
    pending: 'The preview appears when the build is ready.', verify: 'SHA-256 is checked before download.',
    error: 'File unavailable or verification failed. Refresh to try again.', download: 'Download',
    note: 'Actual usage only. Provider credits are separate. Model usage with your own key is excluded from platform billing.',
    setup: 'Connect to Creator Studio', local: 'Local app', guide: 'Forward port 18787 through the internal staging channel, then set UYI_CREATOR_KEY locally. Configure your model key only on your device.',
    refresh: 'Refresh projects', unknown: 'Not recorded', loading: 'Loading…',
  },
  ja: {
    title: 'クラウドプロジェクト', project: 'プロジェクト', versions: 'バージョンとジョブ', job: 'ジョブ', base: '元のバージョン', total: '全プロジェクト',
    time: '処理時間', storage: 'クラウド容量', files: '成果物', perspective: 'パース', plan: '俯瞰図',
    queued: '待機中', running: '作成中', succeeded: '完了', cancelled: 'キャンセル済み', failed: '失敗',
    empty: 'ローカルアプリ、Codex、Claude Code でシーンを作成すると、ここで履歴の確認とファイルのダウンロードができます。',
    unavailable: 'プロジェクトを取得できません。更新して再度お試しください。', expired: 'セッションが切れました。再度ログインしてください。',
    timeout: '処理がタイムアウトしました。クライアントから再試行してください。', build_failed: '作成に失敗しました。レイアウトを確認して再試行してください。',
    pending: '処理が完了するとプレビューが表示されます。', verify: 'ダウンロード前に SHA-256 を検証します。',
    error: 'ファイルを取得できないか、検証に失敗しました。更新して再度お試しください。', download: 'ダウンロード',
    note: '使用実績のみを表示しています。プロバイダーのクレジットは別枠です。ご自身のモデルキーの利用分は請求に含まれません。',
    setup: 'Creator Studio に接続', local: 'ローカルアプリ', guide: '社内の検証環境でポート 18787 を転送し、端末に UYI_CREATOR_KEY を設定してください。モデルキーは端末上でのみ設定します。',
    refresh: 'プロジェクトを更新', unknown: '記録なし', loading: '読み込み中…',
  },
}
