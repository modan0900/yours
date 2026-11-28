export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/schedule" && request.method === "POST") {
      try {
        if (!env.GEMINI_API_KEY) {
          return new Response(JSON.stringify({ error: { message: "サーバー側に GEMINI_API_KEY が設定されていません。" } }), {
            status: 500, headers: { "Content-Type": "application/json" }
          });
        }
        const body = await request.json();
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${env.GEMINI_API_KEY}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
        const data = await res.json();
        return new Response(JSON.stringify(data), {
          status: res.status, headers: { "Content-Type": "application/json" }
        });
      } catch (e) {
        return new Response(JSON.stringify({ error: { message: e.message } }), {
          status: 500, headers: { "Content-Type": "application/json" }
        });
      }
    }

    const response = await env.ASSETS.fetch(request);
    const contentType = response.headers.get("content-type") || "";
    if (url.pathname === "/" && contentType.includes("text/html") && response.ok) {
      const html = await response.text();
      const enhancedHtml = html.replace(/<\/body>/i, '  <script src="/enhancements.js" defer></script>\n</body>');
      const headers = new Headers(response.headers);
      headers.delete("content-length");
      headers.delete("content-encoding");
      return new Response(enhancedHtml, {
        status: response.status,
        statusText: response.statusText,
        headers
      });
    }
    return response;
  }
};
