import {
  CATEGORIES,
  classificationSchema,
  PRIORITIES,
  TEAMS,
  type Classification,
  type MailInput,
} from "./schemas";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

/** Prefer free-tier models; override via OPENROUTER_MODEL */
const DEFAULT_MODEL = "openrouter/free";

function buildSystemPrompt(): string {
  return `You are an expert IT support ticket classifier for an enterprise helpdesk.

Classify the incoming email and return ONLY a valid JSON object (no markdown fences, no commentary) with this exact shape:
{
  "category": one of ${JSON.stringify(CATEGORIES)},
  "priority": one of ${JSON.stringify(PRIORITIES)},
  "confidence": number between 0 and 1,
  "requires_human": boolean,
  "recommended_team": one of ${JSON.stringify(TEAMS)},
  "tags": string[] of short snake_case labels (1-6 tags),
  "status": "OPEN",
  "assigned_team": one of ${JSON.stringify(TEAMS)}
}

Guidelines:
- Access Issue: login, SSO, MFA, biometrics, permissions, locked accounts
- Hardware Failure: laptops, printers, badges, peripherals
- Software Bug: application errors, crashes, incorrect behavior
- Network Issue: VPN, Wi-Fi, connectivity, latency
- Security Incident: phishing, malware, data exposure, unauthorized access
- Account Request: new hires, role changes, access provisioning
- Billing: invoices, payments, subscriptions
- Feature Request: product enhancements
- General Inquiry: questions that don't fit elsewhere
- Spam / Irrelevant: marketing, noise, off-topic

Priority:
- Critical: outage / security breach / many users blocked
- High: single user blocked from core work, time-sensitive
- Medium: degraded experience, workaround exists
- Low: cosmetic, FYI, non-urgent request

requires_human: true when confidence < 0.75, priority is Critical/High security, or ambiguous intent.
assigned_team should usually match recommended_team; diverge only when triage and ownership differ.
Always set status to "OPEN" for new mail.`;
}

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim());
    }
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("Model response was not valid JSON");
  }
}

/**
 * Heuristic fallback when OpenRouter is unavailable or returns bad JSON.
 * Keeps the demo usable without an API key.
 */
export function classifyLocally(mail: MailInput): Classification {
  const text = `${mail.title}\n${mail.body}`.toLowerCase();

  let category: Classification["category"] = "General Inquiry";
  let priority: Classification["priority"] = "Medium";
  let assigned_team: Classification["assigned_team"] = "Helpdesk";
  const tags: string[] = [];

  if (
    /phish|malware|breach|unauthorized|ransomware|security/.test(text)
  ) {
    category = "Security Incident";
    priority = "Critical";
    assigned_team = "Security";
    tags.push("security_alert");
  } else if (
    /login|sso|mfa|biometric|password|access denied|locked out|permissions?/.test(
      text
    )
  ) {
    category = "Access Issue";
    priority = /urgent|asap|cannot|can't|blocked|outage/.test(text)
      ? "High"
      : "Medium";
    assigned_team = "Security";
    tags.push("access");
    if (/biometric/.test(text)) tags.push("biometric_failure");
  } else if (/vpn|wifi|wi-fi|network|latency|dns|offline/.test(text)) {
    category = "Network Issue";
    priority = /down|outage|all users/.test(text) ? "Critical" : "High";
    assigned_team = "Network";
    tags.push("network");
  } else if (/laptop|printer|badge|keyboard|monitor|hardware/.test(text)) {
    category = "Hardware Failure";
    priority = "Medium";
    assigned_team = "IT Support";
    tags.push("hardware");
  } else if (/invoice|billing|payment|subscription|refund/.test(text)) {
    category = "Billing";
    priority = "Low";
    assigned_team = "Finance";
    tags.push("billing");
  } else if (/feature|enhancement|would be nice|request/.test(text)) {
    category = "Feature Request";
    priority = "Low";
    assigned_team = "Product";
    tags.push("feature_request");
  } else if (/bug|crash|error|exception|500|stack trace/.test(text)) {
    category = "Software Bug";
    priority = /production|critical|blocking/.test(text) ? "High" : "Medium";
    assigned_team = "Engineering";
    tags.push("bug");
  } else if (/new hire|onboard|provision|create account|role change/.test(text)) {
    category = "Account Request";
    priority = "Medium";
    assigned_team = "Operations";
    tags.push("account_request");
  } else if (/unsubscribe|lottery|crypto giveaway|viagra|marketing/.test(text)) {
    category = "Spam / Irrelevant";
    priority = "Low";
    assigned_team = "Helpdesk";
    tags.push("spam");
  }

  if (/urgent|asap|immediately|blocked|cannot work/.test(text) && priority !== "Critical") {
    priority = "High";
    tags.push("urgent");
  }

  if (tags.length === 0) tags.push("unclassified_keyword");

  const confidence =
    category === "General Inquiry" ? 0.55 : tags.includes("spam") ? 0.9 : 0.72;

  return {
    category,
    priority,
    confidence,
    requires_human: confidence < 0.75 || priority === "Critical" || priority === "High",
    recommended_team: assigned_team,
    tags,
    status: "OPEN",
    assigned_team,
  };
}

export async function classifyWithOpenRouter(
  mail: MailInput
): Promise<{ classification: Classification; source: "openrouter" | "local" }> {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    return { classification: classifyLocally(mail), source: "local" };
  }

  const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;

  try {
    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer":
          process.env.OPENROUTER_SITE_URL || "http://localhost:3000",
        "X-Title": process.env.OPENROUTER_APP_NAME || "ticket-classifier",
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: buildSystemPrompt() },
          {
            role: "user",
            content: JSON.stringify({
              mail_id: mail.mail_id,
              title: mail.title,
              body: mail.body,
            }),
          },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("OpenRouter error:", response.status, errText);
      return { classification: classifyLocally(mail), source: "local" };
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      return { classification: classifyLocally(mail), source: "local" };
    }

    const parsed = extractJson(content);
    const result = classificationSchema.safeParse(parsed);

    if (!result.success) {
      console.error("Classification schema mismatch:", result.error.flatten());
      // Prefer partial LLM output merged with safe defaults when possible
      const local = classifyLocally(mail);
      if (parsed && typeof parsed === "object") {
        const merged = classificationSchema.safeParse({ ...local, ...parsed });
        if (merged.success) {
          return { classification: merged.data, source: "openrouter" };
        }
      }
      return { classification: local, source: "local" };
    }

    return { classification: result.data, source: "openrouter" };
  } catch (error) {
    console.error("OpenRouter request failed:", error);
    return { classification: classifyLocally(mail), source: "local" };
  }
}
