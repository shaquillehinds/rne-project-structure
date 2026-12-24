import type { AxiosError, AxiosResponse, InternalAxiosRequestConfig } from 'axios';

/** True for `Record<never, never>`, `undefined` and `null`: the ways to say "this request has none". */
type IsEmpty<T> = [T] extends [undefined | null] ? true : keyof T extends never ? true : false;

type OptionalBody<Body> = IsEmpty<Body> extends true ? { body?: undefined } : { body: Body };
type OptionalParam<Param> = IsEmpty<Param> extends true ? { param?: undefined } : { param: Param };
type OptionalQuery<Query> = IsEmpty<Query> extends true ? { query?: undefined } : { query: Query };

/** The props of a request function. Empty parts become optional, so callers can leave them out. */
export type TransportAxiosRequest<Body, Param, Query> = OptionalBody<Body> &
  OptionalParam<Param> &
  OptionalQuery<Query>;

export interface Interceptors {
  handleRequest?: (
    config: InternalAxiosRequestConfig,
  ) => InternalAxiosRequestConfig | Promise<InternalAxiosRequestConfig>;
  handleResponse?: (response: AxiosResponse) => AxiosResponse | Promise<AxiosResponse>;
  /** Must rethrow or return a rejected promise. Returning a value turns the failure into a success. */
  handleError?: (error: AxiosError) => unknown;
}
