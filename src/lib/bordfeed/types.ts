import type { PreviewQuery } from "./preview-query";

export type TemplateId = string;

export type SafeErrorCode =
  | "auth_failed"
  | "not_found"
  | "payment_required"
  | "rate_limited"
  | "network"
  | "invalid_response"
  | "workspace_required"
  | "already_issued"
  | "unknown";

export interface SafeError {
  at: string;
  code: SafeErrorCode;
  message: string;
}

export type BordfeedConnectionState =
  | "awaiting_code"
  | "connected"
  | "error"
  | "sample";

export interface BordfeedTemplate {
  category: string;
  description: string;
  filters: Record<string, unknown>;
  id: string;
  name: string;
}

export interface TemplatesResponse {
  data: BordfeedTemplate[];
  request_id: string;
}

export interface BordfeedAttribution {
  logo_url: string;
  text: string;
  url: string;
}

export interface PreviewResponse<TJob = unknown> {
  attribution?: BordfeedAttribution;
  data: TJob[];
  filters_applied?: Partial<PreviewQuery>;
  message: string;
  preview: true;
  request_id: string;
  template: Omit<BordfeedTemplate, "category">;
}

export interface RegisterRequest {
  agent_name: string;
  board_name?: string;
  email: string;
  install_id?: string;
  ref?: string;
  template_id?: string;
  utm_campaign?: string;
  utm_medium?: string;
  utm_source?: string;
  workspace?: string;
}

export interface VerifyRequest {
  code: string;
  registration_id: string;
}

// The feed body Bordfeed suggests after verify: POST it to /api/v1/feeds.
export interface SuggestedFeedBody {
  filters?: Record<string, unknown>;
  name?: string;
  template_id?: string;
  [key: string]: unknown;
}

export interface SuggestedFeed {
  body?: SuggestedFeedBody;
  create?: string;
  dashboard_url?: string;
  template_id?: string;
  [key: string]: unknown;
}

export interface BordfeedWorkspace {
  id?: string;
  name: string;
  slug: string;
}

// POST /api/v1/feeds requires `name` and `filters`. Empty `filters` keeps
// the template filters.
export interface CreateFeedRequest {
  filters: Record<string, unknown>;
  name: string;
  template_id: string;
}

export interface RegisterResponse {
  email?: string;
  expires_at?: string;
  expires_in?: number;
  next?: string;
  registration_id: string;
}

export interface VerifyResponse {
  account?: string;
  api_key: string;
  key_id?: string;
  key_name?: string;
  next?: string;
  organization?: { id: string; name: string };
  suggested_feed?: SuggestedFeed | null;
}
