import { HttpInterceptorFn } from '@angular/common/http';

export const credentialsInterceptor: HttpInterceptorFn = (request, next) => {
  if (request.url.includes('/petmatch/api/')) {
    const csrfToken = sessionStorage.getItem('petmatch_csrf_token');
    const headers = csrfToken ? request.headers.set('X-CSRF-Token', csrfToken) : request.headers;
    return next(request.clone({ withCredentials: true, headers }));
  }
  return next(request);
};
