export async function onRequestPost(context) {
  try {
    // Cloudflare Pagesの環境変数からAPIキーを安全に取得
    const apiKey = context.env.GEMINI_API_KEY;
    if (!apiKey) {
      return new Response(JSON.stringify({ error: { message: "サーバー側に GEMINI_API_KEY が設定されていません。" } }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    // フロントエンド（index.html）から送られてきたプロンプトデータを受け取る
    const requestBody = await context.request.json();

    // Google Gemini API へリクエストを中継
    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody)
      }
    );

    const data = await geminiResponse.json();

    // 結果をフロントエンドにそのまま返す
    return new Response(JSON.stringify(data), {
      status: geminiResponse.status,
      headers: { "Content-Type": "application/json" }
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: { message: "サーバー内部エラー: " + err.message } }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
