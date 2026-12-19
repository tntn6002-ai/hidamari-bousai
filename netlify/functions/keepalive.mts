// Supabase を定期的に起こして、無料枠の自動停止（一時停止）を防ぐ Netlify Scheduled Function。
// 毎日1回だけデータベースへ軽いリクエストを送る＝「使っている」とみなされ、眠りにくくなる。
//
// 注意:
//  - URL とキーはコードに埋め込まない。Netlify の環境変数だけを見る。
//    （埋め込むと、Supabase でキーを再発行したときに古い値のまま静かに失敗し続けるため）
//  - 環境変数が無い／失敗した場合は 500 を返す。Netlify の関数ログに残り、気づけるようにする。
//  - Supabase は「活動が少ない」判定の基準を公表していないため、この定期実行だけで
//    休止を必ず防げる保証はない。確実性が要るなら有料プランにする。

const PING_PATH = '/rest/v1/members?select=id&limit=1'

export default async () => {
  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY

  if (!url || !key) {
    const missing = [!url && 'VITE_SUPABASE_URL', !key && 'VITE_SUPABASE_ANON_KEY']
      .filter(Boolean)
      .join(', ')
    console.error(
      `[keepalive] 環境変数が未設定のため中止しました: ${missing}. ` +
      'Netlify → Site configuration → Environment variables で、Functions スコープにも値が入っているか確認してください。',
    )
    return new Response(`missing env: ${missing}`, { status: 500 })
  }

  try {
    const res = await fetch(`${url}${PING_PATH}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    })

    if (!res.ok) {
      // 401 が出たらキーが古い可能性が高い（再発行後に更新していない等）
      console.error(`[keepalive] 失敗: status=${res.status} ${res.statusText}`)
      return new Response(`supabase responded ${res.status}`, { status: 500 })
    }

    console.log(`[keepalive] 成功: status=${res.status}`)
    return new Response('ok')
  } catch (e) {
    console.error('[keepalive] 通信エラー:', String(e))
    return new Response('fetch failed', { status: 500 })
  }
}

export const config = { schedule: '@daily' }
