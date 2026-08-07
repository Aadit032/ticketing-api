"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Ticket = {
  id: string;
  mail_id: string;
  title: string;
  body: string;
  category: string;
  priority: string;
  confidence: number;
  requires_human: boolean;
  recommended_team: string;
  tags: string[];
  status: string;
  assigned_team: string;
  created_at: string;
  updated_at: string;
};

const STATUS_FILTERS = ["ALL", "OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const;

export function TicketDashboard() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] =
    useState<(typeof STATUS_FILTERS)[number]>("ALL");
  const [selected, setSelected] = useState<Ticket | null>(null);

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/tickets", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load tickets");
      setTickets(data.tickets ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tickets");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const filtered = useMemo(() => {
    if (statusFilter === "ALL") return tickets;
    return tickets.filter((t) => t.status === statusFilter);
  }, [tickets, statusFilter]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { ALL: tickets.length };
    for (const s of STATUS_FILTERS) {
      if (s === "ALL") continue;
      map[s] = tickets.filter((t) => t.status === s).length;
    }
    return map;
  }, [tickets]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === s
                  ? "bg-foreground text-background"
                  : "border border-border text-muted hover:text-foreground"
              }`}
            >
              {s === "ALL" ? "All" : s.replace("_", " ")}
              <span className="ml-1.5 opacity-60">{counts[s] ?? 0}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={fetchTickets}
          disabled={loading}
          className="rounded-md border border-border px-3 py-1.5 text-xs text-muted transition-colors hover:border-foreground hover:text-foreground disabled:opacity-40"
        >
          Refresh
        </button>
      </div>

      {error && (
        <p className="rounded-lg border border-border bg-card px-4 py-3 text-sm">
          {error}
        </p>
      )}

      {loading && tickets.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted">Loading tickets…</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center">
          <p className="text-sm text-muted">No tickets yet.</p>
          <p className="mt-1 text-xs text-muted/70">
            Compose a mail on the home page to create one.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-muted">
                <th className="px-4 py-3 font-medium">ID</th>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">
                  Category
                </th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">
                  Priority
                </th>
                <th className="hidden px-4 py-3 font-medium lg:table-cell">
                  Team
                </th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((ticket) => (
                <tr
                  key={ticket.id}
                  onClick={() => setSelected(ticket)}
                  className="cursor-pointer border-b border-border last:border-0 transition-colors hover:bg-black/[0.02]"
                >
                  <td className="px-4 py-3 font-mono text-xs">{ticket.id}</td>
                  <td className="max-w-[200px] truncate px-4 py-3 font-medium">
                    {ticket.title}
                  </td>
                  <td className="hidden px-4 py-3 text-muted sm:table-cell">
                    {ticket.category}
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell">
                    <PriorityBadge priority={ticket.priority} />
                  </td>
                  <td className="hidden px-4 py-3 text-muted lg:table-cell">
                    {ticket.assigned_team}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={ticket.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          onClick={() => setSelected(null)}
          role="presentation"
        >
          <div
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="ticket-detail-title"
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-muted">{selected.id}</p>
                <h2
                  id="ticket-detail-title"
                  className="mt-1 text-lg font-semibold tracking-tight"
                >
                  {selected.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-md border border-border px-2 py-1 text-xs text-muted hover:text-foreground"
              >
                Close
              </button>
            </div>

            <dl className="mb-5 grid grid-cols-2 gap-3 text-sm">
              <Detail label="Mail ID" value={selected.mail_id} mono />
              <Detail label="Status" value={selected.status} />
              <Detail label="Category" value={selected.category} />
              <Detail label="Priority" value={selected.priority} />
              <Detail label="Assigned" value={selected.assigned_team} />
              <Detail label="Recommended" value={selected.recommended_team} />
              <Detail
                label="Confidence"
                value={`${(selected.confidence * 100).toFixed(0)}%`}
              />
              <Detail
                label="Human review"
                value={selected.requires_human ? "Yes" : "No"}
              />
              <Detail
                label="Created"
                value={new Date(selected.created_at).toLocaleString()}
              />
            </dl>

            {selected.tags.length > 0 && (
              <div className="mb-5">
                <p className="mb-2 text-xs uppercase tracking-wider text-muted">
                  Tags
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selected.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-border px-2 py-0.5 font-mono text-xs"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="mb-2 text-xs uppercase tracking-wider text-muted">
                Body
              </p>
              <p className="whitespace-pre-wrap rounded-lg border border-border bg-background p-3 text-sm leading-relaxed">
                {selected.body}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Detail({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={`mt-0.5 font-medium ${mono ? "font-mono text-xs" : ""}`}>
        {value}
      </dd>
    </div>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  return (
    <span
      className={`inline-block rounded-md border px-2 py-0.5 text-xs font-medium ${
        priority === "Critical" || priority === "High"
          ? "border-foreground bg-foreground text-background"
          : "border-border text-muted"
      }`}
    >
      {priority}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className="inline-block rounded-md border border-border px-2 py-0.5 font-mono text-xs">
      {status}
    </span>
  );
}
