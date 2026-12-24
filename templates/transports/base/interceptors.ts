import type { AxiosError, AxiosResponse } from 'axios';
import type { Interceptors } from './transports.types';

/**
 * Used by every client that isn't given its own interceptors.
 *
 * - `handleResponse` returns the whole response, because request files read `data` from it.
 * - `handleError` logs, then rethrows so the caller still sees the failure. It uses `console.error`
 *   because `console.dir` never shows in Metro's terminal. `error.response` is undefined when the
 *   server was never reached. Request bodies and headers aren't logged here, because they can hold
 *   passwords and tokens.
 */
export const defaultInterceptors: Interceptors = {
  handleResponse: (response: AxiosResponse) => response,
  handleError: (error: AxiosError) => {
    console.error({
      axiosMessage: error.message,
      statusCode: error.response?.status,
      serverResponse: error.response?.data,
      requestMethod: error.config?.method,
      requestUrl: `${error.config?.baseURL ?? ''}${error.config?.url ?? ''}`,
    });
    throw error;
  },
};
