import { createSessionToken, safeEqual, verifySessionToken } from "../lib/access-auth.mjs";

const COOKIE_NAME = "__Host-mh_access";
const SESSION_SECONDS = 7 * 24 * 60 * 60;

function headers(extra = {}) {
  return {
    "Cache-Control": "no-store, max-age=0",
    "Pragma": "no-cache",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    ...extra
  };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function loginPage(returnTo = "/", message = "") {
  const safeReturn = returnTo.startsWith("/") && !returnTo.startsWith("//")
    ? returnTo
    : "/";
  return new Response(`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>访问验证 · 梅花易数</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#eef1f0;color:#1d2430;font:15px/1.7 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif}
main{width:min(100%,390px);padding:28px;background:#fbfcfb;border:1px solid #d3d9d8;border-radius:8px;box-shadow:0 12px 40px #17221a12}
h1{margin:0 0 8px;font-family:"Songti SC",SimSun,serif;font-size:25px;letter-spacing:.08em}
p{margin:0 0 20px;color:#5d6775;font-size:13px}
label{display:block;margin-bottom:7px;font-size:13px;color:#5d6775}
input{width:100%;padding:11px 12px;border:1px solid #cbd3d1;border-radius:5px;background:white;color:#1d2430;font:inherit}
button{width:100%;margin-top:16px;padding:11px;border:0;border-radius:5px;background:#a02a50;color:white;font:inherit;font-weight:600;cursor:pointer}
.error{margin-top:12px;color:#9b2c2c}
</style>
</head>
<body><main>
<h1>梅花易数</h1>
<p>这是一个受邀体验的网站。请输入访问密码继续。</p>
<form method="post" action="/_access/login">
<input type="hidden" name="returnTo" value="${escapeHtml(safeReturn)}">
<label for="password">访问密码</label>
<input id="password" name="password" type="password" autocomplete="current-password" required autofocus maxlength="1024">
<button type="submit">验证并进入</button>
${message ? `<div class="error" role="alert">${escapeHtml(message)}</div>` : ""}
</form>
</main></body></html>`, {
    status: message ? 401 : 200,
    headers: headers({
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
    })
  });
}

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: headers({ "Content-Type": "application/json; charset=utf-8" })
  });
}

function cookieValue(request, name) {
  const cookieHeader = request.headers.get("cookie") || "";
  for (const part of cookieHeader.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return "";
}

function safeReturnTo(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") ||
      value.startsWith("/_access/")) return "/";
  return value;
}

export default async (request, context) => {
  const password = Netlify.env.get("SITE_ACCESS_PASSWORD") || "";
  const sessionSecret = Netlify.env.get("SITE_SESSION_SECRET") || "";
  if (password.length < 12 || sessionSecret.length < 32) {
    return new Response("Site access protection is not configured. Set SITE_ACCESS_PASSWORD and SITE_SESSION_SECRET in Netlify.", {
      status: 503,
      headers: headers({ "Content-Type": "text/plain; charset=utf-8" })
    });
  }

  const url = new URL(request.url);
  if (url.pathname === "/_access/login" && request.method === "POST") {
    if (request.headers.get("origin") !== url.origin) {
      return new Response("Forbidden", { status: 403, headers: headers() });
    }
    let form;
    try {
      form = await request.formData();
    } catch {
      return loginPage("/", "提交内容无效，请重试。");
    }
    const supplied = String(form.get("password") || "");
    const returnTo = safeReturnTo(form.get("returnTo"));
    if (!safeEqual(supplied, password)) {
      return loginPage(returnTo, "密码不正确，请再试一次。");
    }

    const expiresAt = Date.now() + SESSION_SECONDS * 1000;
    const token = await createSessionToken(sessionSecret, expiresAt);
    return new Response(null, {
      status: 303,
      headers: headers({
        "Location": new URL(returnTo, url.origin).toString(),
        "Set-Cookie": `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_SECONDS}`
      })
    });
  }

  const token = cookieValue(request, COOKIE_NAME);
  if (await verifySessionToken(token, sessionSecret)) {
    return context.next();
  }

  if (url.pathname.startsWith("/.netlify/functions/")) {
    return json(401, { code: "access_required", error: "请先输入网站访问密码。" });
  }
  if (request.method === "GET" && (request.headers.get("accept") || "").includes("text/html")) {
    return loginPage(url.pathname + url.search);
  }
  return new Response("Unauthorized", {
    status: 401,
    headers: headers({ "Content-Type": "text/plain; charset=utf-8" })
  });
};
