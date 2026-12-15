import { NextRequest, NextResponse } from 'next/server';
import { verifySessionToken } from '@/lib/auth/jwt';

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get('worklog_session')?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (pathname.startsWith('/admin')) {
    if (!session) {
      return NextResponse.redirect(new URL('/login', req.url));
    }
    if (session.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/employee/dashboard', req.url));
    }
  }

  if (pathname.startsWith('/employee')) {
    if (!session) {
      return NextResponse.redirect(new URL('/login', req.url));
    }
    if (session.role !== 'EMPLOYEE') {
      return NextResponse.redirect(new URL('/admin/dashboard', req.url));
    }
  }

  if (pathname === '/login' && session) {
    const target =
      session.role === 'ADMIN' ? '/admin/dashboard' : '/employee/dashboard';
    return NextResponse.redirect(new URL(target, req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/employee/:path*', '/login'],
};
