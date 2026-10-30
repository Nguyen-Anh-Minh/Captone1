import { NextResponse, type NextRequest } from 'next/server';
import { ROLE_COOKIE } from '@/lib/auth/session';
import { isRole, ROLE_HOME, type Role } from '@/types/role';

/** Portal prefix -> role allowed in it. UX routing only: the Core API enforces access. */
const PORTALS: Record<string, Role> = { '/student': 'STUDENT', '/employer': 'BUSINESS', '/admin': 'ADMIN' };

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const prefix = Object.keys(PORTALS).find((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (!prefix) return NextResponse.next();

  const role = req.cookies.get(ROLE_COOKIE)?.value;
  if (!isRole(role)) {
    const login = new URL('/login', req.url);
    login.searchParams.set('next', pathname + search);
    return NextResponse.redirect(login);
  }
  if (PORTALS[prefix] !== role) return NextResponse.redirect(new URL(ROLE_HOME[role], req.url));
  return NextResponse.next();
}

export const config = { matcher: ['/student/:path*', '/employer/:path*', '/admin/:path*'] };
