import { NextResponse } from "next/server";

const BACKEND_URL =
  process.env.BACKEND_URL ||
  "http://127.0.0.1:8000";

export async function GET() {
  try {
    const response = await fetch(
      `${BACKEND_URL}/api/ai/risk`,
      {
        method: "GET",
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          error: `FastAPI returned HTTP ${response.status}`,
        },
        {
          status: response.status,
        }
      );
    }

    const data = await response.json();

    return NextResponse.json(data);

  } catch (error) {
    console.error(
      "Next.js AI Risk Proxy Error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error:
          "Unable to connect to FastAPI backend.",
        details:
          error instanceof Error
            ? error.message
            : String(error),
      },
      {
        status: 502,
      }
    );
  }
}