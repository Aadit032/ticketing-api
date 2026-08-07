"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type ClassificationResult = {
  category: string;
  priority: string;
  confidence: number;
  requires_human: boolean;
  recommended_team: string;
  tags: string[];
  status: string;
  assigned_team: string;
  mail_id: string;
  title: string;
  body: string;
  source?: string;
};

function randomMailId() {
  return `mail_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function ComposeForm() {
  const router = useRouter();
  const [mailId, setMailId] = useState(randomMailId);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ClassificationResult | null>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    setTicketId(null);

    try {
      const classifyRes = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mail_id: mailId.trim(),
          title: title.trim(),
          body: body.trim(),
        }),
      });

      const classifyData = await classifyRes.json();

      if (!classifyRes.ok) {
        throw new Error(
          classifyData.error ||
            classifyData.details?.title?.[0] ||
            "Classification failed"
        );
      }

      setResult(classifyData);

      // On 200 OK, create the ticket
      const ticketRes = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mail_id: classifyData.mail_id,
          title: classifyData.title,
          body: classifyData.body,
          category: classifyData.category,
          priority: classifyData.priority,
          confidence: classifyData.confidence,
          requires_human: classifyData.requires_human,
          recommended_team: classifyData.recommended_team,
          tags: classifyData.tags,
          status: classifyData.status,
          assigned_team: classifyData.assigned_team,
        }),
      });

      const ticketData = await ticketRes.json();

      if (!ticketRes.ok) {
        throw new Error(ticketData.error || "Ticket creation failed");
      }

      setTicketId(ticketData.ticket.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setMailId(randomMailId());
    setTitle("");
    setBody("");
    setResult(null);
    setTicketId(null);
    setError(null);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label
            htmlFor="mail_id"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
          >
            Mail ID
          </label>
          <input
            id="mail_id"
            value={mailId}
            onChange={(e) => setMailId(e.target.value)}
            required
            className="w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm transition-colors placeholder:text-muted/60 focus:border-foreground"
            placeholder="mail_abc123"
          />
        </div>

        <div>
          <label
            htmlFor="title"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
          >
            Title
          </label>
          <input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={300}
            className="w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm transition-colors placeholder:text-muted/60 focus:border-foreground"
            placeholder="Biometric login failing on floor 3"
          />
        </div>

        <div>
          <label
            htmlFor="body"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted"
          >
            Body
          </label>
          <textarea
            id="body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
            rows={10}
            maxLength={10_000}
            className="w-full resize-y rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm leading-relaxed transition-colors placeholder:text-muted/60 focus:border-foreground"
            placeholder="Describe the issue in detail…"
          />
        </div>

        {error && (
          <p className="rounded-lg border border-black/10 bg-black/[0.03] px-3.5 py-2.5 text-sm text-foreground">
            {error}
          </p>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Classifying…" : "Send & Classify"}
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={loading}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm text-muted transition-colors hover:border-foreground hover:text-foreground disabled:opacity-40"
          >
            Reset
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-border bg-card p-6">
        <h2 className="mb-4 text-xs font-medium uppercase tracking-wider text-muted">
          Classification
        </h2>

        {!result && !loading && (
          <p className="text-sm leading-relaxed text-muted">
            Submit a mail to classify it via OpenRouter. On success a ticket is
            created and appears on the dashboard.
          </p>
        )}

        {loading && (
          <div className="flex items-center gap-3 text-sm text-muted">
            <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-border border-t-foreground" />
            Calling classifier…
          </div>
        )}

        {result && (
          <div className="space-y-5">
            {ticketId && (
              <div className="flex items-center justify-between rounded-lg border border-border bg-background px-3.5 py-2.5">
                <span className="text-xs text-muted">Ticket created</span>
                <span className="font-mono text-sm font-medium">{ticketId}</span>
              </div>
            )}

            <dl className="grid grid-cols-2 gap-4">
              <Field label="Category" value={result.category} />
              <Field label="Priority" value={result.priority} />
              <Field
                label="Confidence"
                value={`${(result.confidence * 100).toFixed(0)}%`}
              />
              <Field
                label="Human review"
                value={result.requires_human ? "Required" : "Not needed"}
              />
              <Field label="Assigned team" value={result.assigned_team} />
              <Field label="Recommended" value={result.recommended_team} />
              <Field label="Status" value={result.status} />
              <Field
                label="Source"
                value={result.source === "openrouter" ? "OpenRouter" : "Local fallback"}
              />
            </dl>

            {result.tags?.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
                  Tags
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {result.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-xs"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className="w-full rounded-lg border border-border py-2.5 text-sm transition-colors hover:border-foreground"
            >
              View dashboard →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium">{value}</dd>
    </div>
  );
}
