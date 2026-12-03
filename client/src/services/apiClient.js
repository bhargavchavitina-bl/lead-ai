const configuredBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export function getApiBaseDescription() {
  return configuredBaseUrl || 'Vite dev proxy (/api)';
}

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Send a JSON HTTP request to the backend API with HttpOnly cookie credentials.
 */
export async function apiRequest(path, options = {}) {
  const { signal, timeoutMs = 25000, body, ...fetchOptions } = options;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${configuredBaseUrl}${normalizedPath}`;

  const timeoutController = new AbortController();
  const timerId = setTimeout(() => timeoutController.abort(), timeoutMs);

  const forwardAbort = () => timeoutController.abort();
  if (signal) {
    if (signal.aborted) {
      timeoutController.abort();
    } else {
      signal.addEventListener('abort', forwardAbort, { once: true });
    }
  }

  const hasObjectBody = body !== undefined && body !== null && typeof body === 'object' && !(body instanceof FormData);

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      credentials: 'include',
      signal: timeoutController.signal,
      headers: {
        Accept: 'application/json',
        ...(hasObjectBody ? { 'Content-Type': 'application/json' } : {}),
        ...fetchOptions.headers,
      },
      body: hasObjectBody ? JSON.stringify(body) : body,
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const payload = isJson ? await response.json() : await response.text();

    if (!response.ok) {
      const serverMessage =
        typeof payload === 'object' && payload?.error?.message
          ? payload.error.message
          : `HTTP ${response.status} (${response.statusText || 'Request failed'})`;
      const serverCode = typeof payload === 'object' ? payload?.error?.code : 'HTTP_ERROR';

      if (response.status === 401 && !normalizedPath.startsWith('/api/auth/')) {
        window.dispatchEvent(new CustomEvent('leadzap:unauthorized'));
      }

      throw new ApiError(serverMessage, response.status, serverCode);
    }

    if (!isJson) {
      throw new ApiError('Backend returned a non-JSON response.', response.status, 'INVALID_RESPONSE');
    }

    return payload;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new ApiError('Request timed out or was cancelled while contacting the backend.', 408, 'REQUEST_ABORTED');
    }
    throw error;
  } finally {
    clearTimeout(timerId);
    if (signal) {
      signal.removeEventListener('abort', forwardAbort);
    }
  }
}
