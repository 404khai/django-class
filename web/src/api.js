// Sessions live in Django's HttpOnly cookie. No passwords/tokens in localStorage.
let csrfToken = '';

export async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    ...options,
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrfToken, ...options.headers },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const data = await response.json().catch(() => ({}));
  if (data.csrfToken) csrfToken = data.csrfToken;
  if (!response.ok) {
    const error = new Error(data.error || (response.status === 403
      ? 'Your session needs refreshing. Reload this page and try again.'
      : 'Something went wrong. Please try again.'));
    error.fields = data.errors || {};
    error.status = response.status;
    throw error;
  }
  return data;
}
