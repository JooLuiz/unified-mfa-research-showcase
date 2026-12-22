export type PostLikedRequest = {
  postId: string;
};

export type AuthorSelectedRequest = {
  author: object;
};

export type PostSubmittedRequest = {
  content: string;
  imageUrl: string;
};

export type CommunityMeshClient = {
  publish(input: object): void;
  subscribe(
    topic: string,
    event: string,
    callback: (message: { payload: unknown }) => void,
  ): () => void;
  whenConnected(options?: { timeoutMs?: number }): Promise<void>;
};

export type CommunityIntentHandlers = {
  onPostLiked?(payload: PostLikedRequest): void;
  onAuthorSelected?(payload: AuthorSelectedRequest): void;
  onPostOpened?(payload: PostLikedRequest): void;
  onPostSubmitted?(payload: PostSubmittedRequest): void;
};

export type CommunityEvents = {
  publishPostLiked(postId: string): void;
  publishPostLikesWatching(postId: string): void;
  publishAuthorSelected(author: object): void;
  publishPostOpened(postId: string): void;
  publishPostSubmitted(payload?: object): void;
  subscribeToPostSubmitted(listener: (payload: unknown) => void): () => void;
  ensureCommunityIntentListeners(handlers: CommunityIntentHandlers): void;
  resetCommunityIntentListeners(): void;
};

export declare const COMMUNITY_TOPIC: "community";
export declare const COMMUNITY_POST_LIKED_EVENT: "post-liked";
export declare const COMMUNITY_AUTHOR_SELECTED_EVENT: "author-selected";
export declare const COMMUNITY_POST_SUBMITTED_EVENT: "post-submitted";
export declare const COMMUNITY_POST_OPENED_EVENT: "post-opened";
export declare const COMMUNITY_LIKES_TOPIC: "community-likes";
export declare const COMMUNITY_LIKES_WATCHING_EVENT: "watching";
export declare const COMMUNITY_LIKES_TOGGLE_EVENT: "toggle";
export declare const COMMUNITY_LIKES_ACCEPTED_EVENT: "accepted";
export declare const COMMUNITY_LIKES_REJECTED_EVENT: "rejected";
export declare const COMMUNITY_LIKES_CHANGED_EVENT: "changed";

export function isValidPostLikedRequest(
  value: unknown,
): value is PostLikedRequest;
export function isValidPostOpenedRequest(
  value: unknown,
): value is PostLikedRequest;
export function isValidAuthorSelectedRequest(
  value: unknown,
): value is AuthorSelectedRequest;
export function isValidPostSubmittedRequest(
  value: unknown,
): value is PostSubmittedRequest;

export function createCommunityEvents(input: CommunityMeshClient): CommunityEvents;

export type PostReadTransport = {
  request(message: { topic: string; event: string; payload?: object }): Promise<{ ok: boolean; code?: string }>;
};
export function requestPosts(
  transport: PostReadTransport,
): Promise<{ ok: true; posts: { total: number; items: object[] } } | { ok: false; code: string }>;
export function requestPost(
  transport: PostReadTransport,
  postId: string,
): Promise<{ ok: true; post: object } | { ok: false; code: string }>;
