import { TicketDashboard } from "@/components/TicketDashboard";

export default function DashboardPage() {
  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">
          All classified tickets in memory. Filter by status and open a row for
          full details.
        </p>
      </div>
      <TicketDashboard />
    </div>
  );
}
