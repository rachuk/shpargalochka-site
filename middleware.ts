import { NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/dashboard')) {
    const hasToken = request.cookies.get('has_token')?.value;
    if (!hasToken) {
      // clone() keeps the basePath, so the preview build redirects to its own /login
      const loginUrl = request.nextUrl.clone();
      // A guest fills the order first and signs in when publishing.
      if (pathname === '/dashboard/orders/new') {
        loginUrl.pathname = '/order';
        return NextResponse.redirect(loginUrl);
      }
      loginUrl.pathname = '/login';
      // Keep the query too: the landing's "describe your task" text travels in ?desc=.
      const target = pathname + request.nextUrl.search;
      loginUrl.search = '';
      loginUrl.searchParams.set('next', target);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*'],
};
