/**
 * Login form remote.
 * Role: Collects credentials, sends the login read, and hands the token and user to the host.
 * Not in this file: Token storage or redirects (each host shell), or which channel carries the
 *   login (@shared/server-events).
 * Key dependencies: @shared/session-events requestLogin; @shared/server-events createServerEvents.
 * See also: apps/ecommerce-shell/src/pages/authenticationPages.js.
 */

import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { requestLogin } from "@shared/session-events";
import { createServerEvents } from "@shared/server-events";
import "./styles.css";

const LOGIN_FAILURE_MESSAGES = {
  "invalid-credentials": "Invalid credentials",
};

/**
 * @param {{ request: Function } | undefined} transport - Host transport, if the host passed one.
 * @param {string} apiBaseUrl - Mock API base URL for the form's own transport.
 * @returns {{ request: Function }} Transport for the login.
 */
function resolveLoginTransport(transport, apiBaseUrl) {
  return transport || createServerEvents({ getApiBaseUrl: () => apiBaseUrl });
}

function LoginFormView({ apiBaseUrl, transport, onLoginSuccess, onCancel, redirectAfterLogin }) {
  const [usernameValue, setUsernameValue] = useState("");
  const [passwordValue, setPasswordValue] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (submitEvent) => {
    submitEvent.preventDefault();

    const trimmedUsername = usernameValue.trim();
    const trimmedPassword = passwordValue.trim();

    if (!trimmedUsername || !trimmedPassword) {
      setErrorMessage("Please type both username/email and password.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const outcome = await requestLogin(resolveLoginTransport(transport, apiBaseUrl), {
        username: trimmedUsername,
        password: trimmedPassword,
      });

      if (!outcome.ok) {
        setErrorMessage(
          LOGIN_FAILURE_MESSAGES[outcome.code] || `Unable to log in: ${outcome.code}`,
        );
        return;
      }

      if (typeof onLoginSuccess === "function") {
        onLoginSuccess({
          token: outcome.session.token,
          user: outcome.session.user,
          redirectAfterLogin,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="login-shell">
      <h2>Log in to MFE Lab</h2>
      <p className="login-helper">
        Use one of the demo accounts (e.g. <code>alice.parker</code> /{" "}
        <code>password123</code>) to access the full e-commerce experience.
      </p>
      <form className="login-form" onSubmit={handleSubmit}>
        <label className="login-label" htmlFor="usernameInput">
          Username or email
        </label>
        <input
          id="usernameInput"
          className="login-input"
          type="text"
          value={usernameValue}
          autoComplete="username"
          onChange={(changeEvent) => setUsernameValue(changeEvent.target.value)}
        />

        <label className="login-label" htmlFor="passwordInput">
          Password
        </label>
        <input
          id="passwordInput"
          className="login-input"
          type="password"
          value={passwordValue}
          autoComplete="current-password"
          onChange={(changeEvent) => setPasswordValue(changeEvent.target.value)}
        />

        {errorMessage && <p className="login-error">{errorMessage}</p>}

        <div className="login-actions">
          <button className="login-submit-button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Signing in..." : "Sign in"}
          </button>
          {typeof onCancel === "function" && (
            <button
              className="login-cancel-button"
              type="button"
              onClick={() => onCancel()}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

export function mountLoginForm(containerElement, props) {
  const root = createRoot(containerElement);
  root.render(
    <LoginFormView
      apiBaseUrl={props.apiBaseUrl}
      transport={props.transport}
      onLoginSuccess={props.onLoginSuccess}
      onCancel={props.onCancel}
      redirectAfterLogin={props.redirectAfterLogin}
    />,
  );

  return () => {
    root.unmount();
  };
}
