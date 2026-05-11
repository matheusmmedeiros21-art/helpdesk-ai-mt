"use client";

import { useMutation, useQuery, type UseQueryOptions, type UseMutationOptions } from "@tanstack/react-query";

/* ----------------------------- types ----------------------------- */

export type TicketStatus = "pending" | "in_progress" | "done";
export type TicketCategory = "computer" | "printer" | "network" | "software" | "phone" | "other";
export type TicketPriority = "low" | "medium" | "high" | "urgent";

export type CreateTicketBodyCategory = TicketCategory;
export type CreateTicketBodyPriority = TicketPriority;

export interface Ticket {
  id: number;
  requesterName: string;
  requesterEmail: string | null;
  description: string;
  category: TicketCategory;
  status: TicketStatus;
  priority: TicketPriority;
  location: string | null;
  anydeskId: string | null;
  screenshotUrl: string | null;
  adminNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTicketBody {
  requesterName: string;
  requesterEmail?: string | null;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  location?: string | null;
  anydeskId?: string | null;
  screenshotUrl?: string | null;
}

export interface UpdateTicketBody {
  status?: TicketStatus;
  priority?: TicketPriority;
  adminNotes?: string | null;
  requesterName?: string;
  requesterEmail?: string | null;
  description?: string;
  category?: TicketCategory;
  location?: string | null;
  anydeskId?: string | null;
  screenshotUrl?: string | null;
}

export interface TicketStats {
  total: number;
  pending: number;
  inProgress: number;
  done: number;
  byCategory: { category: string; count: number }[];
  byPriority: { priority: string; count: number }[];
  recentActivity: Ticket[];
}

export interface PublicQueueItem {
  id: number;
  position: number;
  status: TicketStatus;
  category: TicketCategory;
  firstName: string;
  createdAt: string;
}
export interface PublicQueue {
  pending: PublicQueueItem[];
  inProgress: PublicQueueItem[];
  totals: { pending: number; inProgress: number; doneToday: number };
}

export interface TicketQueuePosition {
  id: number;
  position: number;
  totalAhead: number;
  totalActive: number;
  status: TicketStatus;
}

export interface AiSummary {
  ticketId: number;
  summary: string;
  diagnosis: string;
  suggestedActions: string[];
  severity: "low" | "medium" | "high" | "urgent";
  hasScreenshot: boolean;
}

export interface AiSuggestedReply { ticketId: number; reply: string }

export interface AiClassifyResult {
  category: TicketCategory;
  priority: TicketPriority;
  suggestedTitle: string;
  reasoning: string;
}

export interface AiImproveResult { improved: string }

export interface AiDuplicateMatch {
  ticketId: number;
  requesterName: string;
  descriptionExcerpt: string;
  status: TicketStatus;
  score: number;
  reason: string;
}
export interface AiDuplicatesResult { matches: AiDuplicateMatch[] }

export interface AiInsightsItem {
  kind: "trend" | "alert" | "suggestion" | "summary";
  title: string;
  body: string;
  ticketIds: number[];
}
export interface AiInsights {
  generatedAt: string;
  headline: string;
  items: AiInsightsItem[];
}

export interface AiChatMessage { role: "user" | "assistant"; content: string }
export interface AiChatResponse { reply: string }

/* ----------------------------- fetch helper ----------------------------- */

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    let msg = `Erro ${res.status}`;
    try { const j = await res.json(); if (j?.error) msg = j.error; } catch {}
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as unknown as T;
  return res.json() as Promise<T>;
}

/* ----------------------------- query keys ----------------------------- */

export const getListTicketsQueryKey = (params?: { status?: string; category?: string }) =>
  ["tickets", "list", params ?? {}] as const;
export const getGetTicketStatsQueryKey = () => ["tickets", "stats"] as const;
export const getGetPublicQueueQueryKey = () => ["tickets", "queue"] as const;
export const getGetTicketQueuePositionQueryKey = (id: number) =>
  ["tickets", id, "queue-position"] as const;
export const getGetTicketAiSummaryQueryKey = (id: number) =>
  ["tickets", id, "ai-summary"] as const;
export const getGetTicketAiSuggestedReplyQueryKey = (id: number) =>
  ["tickets", id, "ai-suggest-reply"] as const;
export const getAiGetInsightsQueryKey = () => ["ai", "insights"] as const;

/* ----------------------------- query/mutation hooks ----------------------------- */

type QOpts<TData> = { query?: Partial<UseQueryOptions<TData, Error>> };
type MOpts<TData, TVars> = { mutation?: UseMutationOptions<TData, Error, TVars> };

export function useListTickets(
  params?: { status?: string; category?: string },
  opts?: QOpts<Ticket[]>,
) {
  return useQuery<Ticket[], Error>({
    queryKey: getListTicketsQueryKey(params),
    queryFn: () => {
      const sp = new URLSearchParams();
      if (params?.status) sp.set("status", params.status);
      if (params?.category) sp.set("category", params.category);
      const qs = sp.toString();
      return api<Ticket[]>(`/tickets${qs ? `?${qs}` : ""}`);
    },
    ...(opts?.query ?? {}),
  });
}

export function useGetTicketStats(opts?: QOpts<TicketStats>) {
  return useQuery<TicketStats, Error>({
    queryKey: getGetTicketStatsQueryKey(),
    queryFn: () => api<TicketStats>("/tickets/stats"),
    ...(opts?.query ?? {}),
  });
}

export function useGetPublicQueue(opts?: QOpts<PublicQueue>) {
  return useQuery<PublicQueue, Error>({
    queryKey: getGetPublicQueueQueryKey(),
    queryFn: () => api<PublicQueue>("/tickets/queue"),
    ...(opts?.query ?? {}),
  });
}

export function useGetTicketQueuePosition(id: number, opts?: QOpts<TicketQueuePosition>) {
  return useQuery<TicketQueuePosition, Error>({
    queryKey: getGetTicketQueuePositionQueryKey(id),
    queryFn: () => api<TicketQueuePosition>(`/tickets/${id}/queue-position`),
    enabled: Number.isFinite(id) && id > 0,
    ...(opts?.query ?? {}),
  });
}

export function useGetTicketAiSummary(id: number, opts?: QOpts<AiSummary>) {
  return useQuery<AiSummary, Error>({
    queryKey: getGetTicketAiSummaryQueryKey(id),
    queryFn: () => api<AiSummary>(`/tickets/${id}/ai-summary`, { method: "POST" }),
    enabled: false,
    ...(opts?.query ?? {}),
  });
}

export function useGetTicketAiSuggestedReply(id: number, opts?: QOpts<AiSuggestedReply>) {
  return useQuery<AiSuggestedReply, Error>({
    queryKey: getGetTicketAiSuggestedReplyQueryKey(id),
    queryFn: () => api<AiSuggestedReply>(`/tickets/${id}/ai-suggest-reply`, { method: "POST" }),
    enabled: false,
    ...(opts?.query ?? {}),
  });
}

export function useAiGetInsights(opts?: QOpts<AiInsights>) {
  return useQuery<AiInsights, Error>({
    queryKey: getAiGetInsightsQueryKey(),
    queryFn: () => api<AiInsights>("/ai/insights"),
    ...(opts?.query ?? {}),
  });
}

export function useCreateTicket(opts?: MOpts<Ticket, { data: CreateTicketBody }>) {
  return useMutation<Ticket, Error, { data: CreateTicketBody }>({
    mutationFn: ({ data }) =>
      api<Ticket>("/tickets", { method: "POST", body: JSON.stringify(data) }),
    ...(opts?.mutation ?? {}),
  });
}

export function useUpdateTicket(opts?: MOpts<Ticket, { id: number; data: UpdateTicketBody }>) {
  return useMutation<Ticket, Error, { id: number; data: UpdateTicketBody }>({
    mutationFn: ({ id, data }) =>
      api<Ticket>(`/tickets/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    ...(opts?.mutation ?? {}),
  });
}

export function useDeleteTicket(opts?: MOpts<void, { id: number }>) {
  return useMutation<void, Error, { id: number }>({
    mutationFn: ({ id }) => api<void>(`/tickets/${id}`, { method: "DELETE" }),
    ...(opts?.mutation ?? {}),
  });
}

export function useAiClassifyTicket(
  opts?: MOpts<AiClassifyResult, { data: { description: string; screenshotUrl?: string | null } }>,
) {
  return useMutation<AiClassifyResult, Error, { data: { description: string; screenshotUrl?: string | null } }>({
    mutationFn: ({ data }) =>
      api<AiClassifyResult>("/ai/classify", { method: "POST", body: JSON.stringify(data) }),
    ...(opts?.mutation ?? {}),
  });
}

export function useAiImproveDescription(opts?: MOpts<AiImproveResult, { data: { text: string } }>) {
  return useMutation<AiImproveResult, Error, { data: { text: string } }>({
    mutationFn: ({ data }) =>
      api<AiImproveResult>("/ai/improve-description", { method: "POST", body: JSON.stringify(data) }),
    ...(opts?.mutation ?? {}),
  });
}

export function useAiFindDuplicates(
  opts?: MOpts<AiDuplicatesResult, { data: { description: string; category?: string | null } }>,
) {
  return useMutation<AiDuplicatesResult, Error, { data: { description: string; category?: string | null } }>({
    mutationFn: ({ data }) =>
      api<AiDuplicatesResult>("/ai/find-duplicates", { method: "POST", body: JSON.stringify(data) }),
    ...(opts?.mutation ?? {}),
  });
}

export function useAiChat(opts?: MOpts<AiChatResponse, { data: { messages: AiChatMessage[] } }>) {
  return useMutation<AiChatResponse, Error, { data: { messages: AiChatMessage[] } }>({
    mutationFn: ({ data }) =>
      api<AiChatResponse>("/ai/chat", { method: "POST", body: JSON.stringify(data) }),
    ...(opts?.mutation ?? {}),
  });
}
