import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = (process.env.BACKEND_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const targetPath = path.join("/");
  const search = req.nextUrl.search || "";
  const targetUrl = `${BACKEND_URL}/api/${targetPath}${search}`;

  const method = req.method.toUpperCase();
  const headers = new Headers();
  const contentType = req.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  const auth = req.headers.get("authorization");
  if (auth) {
    headers.set("authorization", auth);
  } else {
    const cookieToken = req.cookies.get("reliefsync_token")?.value;
    if (cookieToken) {
      headers.set("authorization", `Bearer ${cookieToken}`);
    }
  }

  if (targetPath === "auth/logout") {
    const out = NextResponse.json({ success: true });
    out.cookies.delete("reliefsync_token");
    return out;
  }

  let bodyText: string | undefined;
  if (method !== "GET" && method !== "HEAD") {
    bodyText = await req.text();
  }

  const maxAttempts = method === "GET" ? 3 : 2;
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const upstream = await fetch(targetUrl, {
        method,
        headers,
        body: bodyText && bodyText.length > 0 ? bodyText : undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });

      const resHeaders = new Headers();
      const upContentType = upstream.headers.get("content-type");
      if (upContentType) resHeaders.set("content-type", upContentType);
      const upDisposition = upstream.headers.get("content-disposition");
      if (upDisposition) resHeaders.set("content-disposition", upDisposition);

      const resBuffer = await upstream.arrayBuffer();
      const response = new NextResponse(resBuffer, {
        status: upstream.status,
        headers: resHeaders,
      });

      if (
        upstream.ok &&
        (targetPath === "auth/login" ||
          targetPath === "auth/register" ||
          targetPath === "auth/google")
      ) {
        try {
          const parsed = JSON.parse(Buffer.from(resBuffer).toString("utf-8"));
          if (parsed?.token) {
            response.cookies.set("reliefsync_token", parsed.token, {
              httpOnly: true,
              sameSite: "lax",
              path: "/",
              maxAge: 60 * 60 * 24 * 7,
            });
          }
        } catch {}
      }

      return response;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 60 * attempt));
        continue;
      }
    }
  }

  console.error(`API Proxy Error [${method} ${targetUrl}]:`, lastError);
  return NextResponse.json(
    {
      success: false,
      detail: "Backend service temporarily unavailable. Please retry.",
    },
    { status: 502 }
  );
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
