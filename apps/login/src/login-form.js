/**
 * Login form remote for shell-owned auth session handoff.
 * Role: Sends the login read, writes host-injected auth storage keys, then publishes auth.session-changed and navigation.path-requested. A required-role mismatch raises a local access-denied toast and leaves storage unchanged.
 * Not in this file: Mesh configuration (host owns configureMesh), welcome toasts (shell onAuthSessionChanged), or which channel carries the login (@shared/server-events).
 * Key dependencies: @event-mesh/core/mesh singleton; @shared/shell-events; @shared/notifications; @shared/session-events requestLogin; @shared/server-events createServerEvents.
 * See also: MESH_IMPLEMENTATIONS/remote-intents.md.
 */

import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import mesh from "@event-mesh/core/mesh";
import { createShellEvents } from "@shared/shell-events";
import { createNotificationAdapter } from "@shared/notifications";
import { requestLogin } from "@shared/session-events";
import { createServerEvents } from "@shared/server-events";
import "./styles.css";

const { publishAuthSessionChanged, publishPathRequested } = createShellEvents(mesh);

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

/**
 * Raises a page-local toast. The adapter is built per call because it reads publish and subscribe
 * from the mesh client, and touching the client before the shell runs configureMesh would lock it.
 *
 * @param {{ type: "success" | "error", title: string, message: string }} notification - Toast content.
 * @returns {void}
 * @sideEffects Publishes a local notifications.raised message.
 */
function notify(notification) {
  createNotificationAdapter(mesh).notify(notification);
}

function LoginFormView({
  apiBaseUrl,
  transport,
  redirectAfterLogin,
  authTokenStorageKey,
  authUserStorageKey,
  defaultRedirectPath,
  requiredRole,
}) {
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

    if (
      typeof authTokenStorageKey !== "string" ||
      authTokenStorageKey.trim() === "" ||
      typeof authUserStorageKey !== "string" ||
      authUserStorageKey.trim() === ""
    ) {
      setErrorMessage("Login is misconfigured: missing auth storage keys.");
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

      const authenticatedUser = outcome.session.user;
      if (
        typeof requiredRole === "string" &&
        requiredRole.trim() !== "" &&
        authenticatedUser?.role !== requiredRole
      ) {
        notify({
          type: "error",
          title: "Access denied",
          message: "This account does not have admin access.",
        });
        return;
      }

      localStorage.setItem(authTokenStorageKey, outcome.session.token);
      localStorage.setItem(authUserStorageKey, JSON.stringify(authenticatedUser));
      publishAuthSessionChanged();

      const targetPath =
        (typeof redirectAfterLogin === "string" && redirectAfterLogin.trim() !== ""
          ? redirectAfterLogin
          : null) ||
        (typeof defaultRedirectPath === "string" && defaultRedirectPath.trim() !== ""
          ? defaultRedirectPath
          : "/");
      publishPathRequested(targetPath);
    } catch (error) {
      setErrorMessage(`Unable to log in: ${error.message}`);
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
          <button
            className="login-cancel-button"
            type="button"
            onClick={() => publishPathRequested("/")}
          >
            Cancel
          </button>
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
      redirectAfterLogin={props.redirectAfterLogin}
      authTokenStorageKey={props.authTokenStorageKey}
      authUserStorageKey={props.authUserStorageKey}
      defaultRedirectPath={props.defaultRedirectPath}
      requiredRole={props.requiredRole}
    />,
  );

  return () => {
    root.unmount();
  };
}
