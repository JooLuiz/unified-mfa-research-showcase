import type { IframeTransport } from "@shared/iframe-bridge";

export type ServerEventMessage = {
  topic: string;
  event: string;
  payload?: object;
  scope?: string;
};

export type ServerEventTransport = {
  publish(message: ServerEventMessage): void;
  subscribe(
    topic: string,
    event: string,
    callback: (message: { payload?: object }) => void,
  ): () => void;
  request(message: {
    topic: string;
    event: string;
    payload?: object;
  }): Promise<{ ok: boolean; code?: string; status?: number }>;
  whenConnected(options?: { timeoutMs?: number }): Promise<void>;
};

export type ServerEventClient = {
  publish(message: ServerEventMessage): void;
  subscribe(
    topic: string,
    event: string,
    callback: (message: { payload?: object }) => void,
  ): () => void;
  whenConnected(options?: { timeoutMs?: number }): Promise<void>;
};

export declare function createServerEvents(input: {
  client?: ServerEventClient;
  getApiBaseUrl: () => string;
  getAuthToken?: () => string;
  getStockSessionId?: () => string;
  endpoints?: {
    requests?: object;
    connections?: object;
  };
}): ServerEventTransport;

export declare function closeServerConnection(client: { close(): void }): void;

export type ConnectionTickets = {
  remember(outcome: { ok: boolean; ticket?: string } | null | undefined): void;
  canOpenTicketedConnection(): boolean;
  takeForConnection(): Promise<string>;
  openStoredSession(
    authToken: string,
    settle: (outcome: { ok: boolean; code?: string }) => void,
  ): Promise<void>;
  whenSessionSettled(): Promise<void>;
  markDisconnected(): void;
  onTicketMissing(listener: () => void): void;
};

export declare function createConnectionTickets(input: {
  requestTicket(message: ServerEventMessage): Promise<{ ok: boolean; ticket?: string; code?: string }>;
}): ConnectionTickets;

export declare function composeShellEvents(input: {
  serverEvents: ServerEventTransport;
}): ServerEventTransport;

export declare function createFrameMessageEvents(): IframeTransport;

export type PageEvents = {
  publish(message: ServerEventMessage): void;
  subscribe(
    topic: string,
    event: string,
    callback: (message: { payload: unknown }) => void,
  ): () => void;
  whenConnected(options?: { timeoutMs?: number }): Promise<void>;
};

export declare function createPageEvents(): PageEvents;
