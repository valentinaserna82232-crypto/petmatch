import { HttpInterceptorFn } from '@angular/common/http';

export const credentialsInterceptor: HttpInterceptorFn = (request, next) => {
  const requestUrl = new URL(request.url, window.location.origin);
  if (requestUrl.hostname === window.location.hostname && /\/(?:petmatch\/)?api\//.test(requestUrl.pathname)) {
    const csrfToken = sessionStorage.getItem('petmatch_csrf_token');
    const headers = csrfToken ? request.headers.set('X-CSRF-Token', csrfToken) : request.headers;
    return next(request.clone({ withCredentials: true, headers }));
  }
  return next(request);
};
