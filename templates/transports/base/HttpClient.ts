import { create, type AxiosInstance } from 'axios';
import type { Interceptors } from './transports.types';

/**
 * Base class for every resource client. It creates one axios instance per client,
 * mounted at the resource's URL, and attaches the interceptors.
 */
export default class HttpClient {
  protected readonly instance: AxiosInstance;

  constructor(baseURL: string, interceptors?: Interceptors) {
    this.instance = create({ baseURL });
    this.instance.interceptors.request.use(interceptors?.handleRequest, interceptors?.handleError);
    this.instance.interceptors.response.use(interceptors?.handleResponse, interceptors?.handleError);
  }
}
