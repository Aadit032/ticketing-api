import type { CreateTicketInput, Ticket } from "./schemas";

/**
 * In-memory ticket store.
 * Uses globalThis so the array survives Next.js HMR in development.
 */
type TicketStore = {
  tickets: Ticket[];
  seq: number;
};

const globalForStore = globalThis as typeof globalThis & {
  __ticketStore?: TicketStore;
};

function getStore(): TicketStore {
  if (!globalForStore.__ticketStore) {
    globalForStore.__ticketStore = { tickets: [], seq: 0 };
  }
  return globalForStore.__ticketStore;
}

export function listTickets(): Ticket[] {
  return [...getStore().tickets].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export function createTicket(input: CreateTicketInput): Ticket {
  const store = getStore();
  store.seq += 1;
  const now = new Date().toISOString();

  const ticket: Ticket = {
    ...input,
    id: `tkt_${store.seq.toString().padStart(4, "0")}`,
    created_at: now,
    updated_at: now,
  };

  store.tickets.unshift(ticket);
  return ticket;
}

export function getTicketByMailId(mailId: string): Ticket | undefined {
  return getStore().tickets.find((t) => t.mail_id === mailId);
}
