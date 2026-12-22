const MOCK_API_BASE_URL = "http://localhost:4000/api";

const AUTH_TOKEN_STORAGE_KEY = "admin-shell:auth-token";
const AUTH_USER_STORAGE_KEY = "admin-shell:auth-user";
// Not written on this branch (the redirect lives in memory). Kept because shared tests import it.
const POST_LOGIN_REDIRECT_STORAGE_KEY = "admin-shell:post-login-redirect";

export {
  MOCK_API_BASE_URL,
  AUTH_TOKEN_STORAGE_KEY,
  AUTH_USER_STORAGE_KEY,
  POST_LOGIN_REDIRECT_STORAGE_KEY,
};
