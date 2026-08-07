import { z } from "zod";

export const CATEGORIES = [
  "Access Issue",
  "Hardware Failure",
  "Software Bug",
  "Network Issue",
  "Security Incident",
  "Account Request",
  "Billing",
  "Feature Request",
  "General Inquiry",
  "Spam / Irrelevant",
] as const;

export const PRIORITIES = ["Low", "Medium", "High", "Critical"] as const;

export const TEAMS = [
  "Helpdesk",
  "IT Support",
  "Operations",
  "Security",
  "Network",
  "Engineering",
  "Finance",
  "Product",
] as const;

export const STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const;

export const mailSchema = z.object({
  mail_id: z.string().min(1, "mail_id is required"),
  title: z.string().min(1, "title is required").max(300),
  body: z.string().min(1, "body is required").max(10_000),
});

export const classificationSchema = z.object({
  category: z.enum(CATEGORIES),
  priority: z.enum(PRIORITIES),
  confidence: z.number().min(0).max(1),
  requires_human: z.boolean(),
  recommended_team: z.enum(TEAMS),
  tags: z.array(z.string().min(1)).max(12),
  status: z.enum(STATUSES),
  assigned_team: z.enum(TEAMS),
});

export const createTicketSchema = z.object({
  mail_id: z.string().min(1),
  title: z.string().min(1).max(300),
  body: z.string().min(1).max(10_000),
  category: z.enum(CATEGORIES),
  priority: z.enum(PRIORITIES),
  confidence: z.number().min(0).max(1),
  requires_human: z.boolean(),
  recommended_team: z.enum(TEAMS),
  tags: z.array(z.string().min(1)).max(12),
  status: z.enum(STATUSES).default("OPEN"),
  assigned_team: z.enum(TEAMS),
});

export const ticketSchema = createTicketSchema.extend({
  id: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type MailInput = z.infer<typeof mailSchema>;
export type Classification = z.infer<typeof classificationSchema>;
export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type Ticket = z.infer<typeof ticketSchema>;
