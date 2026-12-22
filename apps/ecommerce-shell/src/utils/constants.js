const MOCK_API_BASE_URL = "http://localhost:4000/api";
const FORMULARY_REMOTE_BASE_URL = "http://localhost:4308";

// Not written on this branch (filters live in the /products URL, the redirect in memory).
// Kept because the shared tests import these names.
const FILTER_STORAGE_KEY = "ecommerce-shell:plp-filters";
const AUTH_TOKEN_STORAGE_KEY = "ecommerce-shell:auth-token";
const AUTH_USER_STORAGE_KEY = "ecommerce-shell:auth-user";
const POST_LOGIN_REDIRECT_STORAGE_KEY = "ecommerce-shell:post-login-redirect";

export {
  MOCK_API_BASE_URL,
  FORMULARY_REMOTE_BASE_URL,
  FILTER_STORAGE_KEY,
  AUTH_TOKEN_STORAGE_KEY,
  AUTH_USER_STORAGE_KEY,
  POST_LOGIN_REDIRECT_STORAGE_KEY,
};
