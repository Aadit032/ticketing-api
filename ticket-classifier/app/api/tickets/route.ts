import { NextResponse } from "next/server";
import { createTicket, listTickets } from "@/lib/store";
import { createTicketSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  const tickets = listTickets();
  return NextResponse.json({ tickets, count: tickets.length });
}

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

  const parsed = createTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const ticket = createTicket(parsed.data);

  return NextResponse.json({ ticket }, { status: 201 });
}
