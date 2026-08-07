import { NextResponse } from "next/server";
import { classifyWithOpenRouter } from "@/lib/openrouter";
import { mailSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const parsed = mailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { classification, source } = await classifyWithOpenRouter(parsed.data);

  return NextResponse.json(
    {
      ...classification,
      mail_id: parsed.data.mail_id,
      title: parsed.data.title,
      body: parsed.data.body,
      source,
    },
    { status: 200 }
  );
}
