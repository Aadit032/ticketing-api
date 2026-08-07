import { ComposeForm } from "@/components/ComposeForm";

export default function Home() {
  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Compose mail</h1>
        <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">
          Send an email into the classifier. OpenRouter labels category,
          priority, and team — then a ticket is stored for the dashboard.
        </p>
      </div>
      <ComposeForm />
    </div>
  );
}
