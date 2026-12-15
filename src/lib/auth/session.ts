import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { SessionUser } from '@/types';
import { createSessionToken, verifySessionToken } from '@/lib/auth/jwt';

export { createSessionToken, verifySessionToken };

const SESSION_COOKIE_NAME = 'worklog_session';

export async function setSessionCookie(token: string, rememberMe = false) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireAuth(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) {
    throw new Error('UNAUTHORIZED');
  }
  const dbUser = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      employeeCode: true,
      designation: true,
      isActive: true,
    },
  });
  if (!dbUser || !dbUser.isActive) {
    throw new Error('UNAUTHORIZED');
  }
  return {
    userId: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role,
    employeeCode: dbUser.employeeCode,
    designation: dbUser.designation,
  };
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireAuth();
  if (user.role !== 'ADMIN') {
    throw new Error('FORBIDDEN');
  }
  return user;
}

export async function requireEmployee(): Promise<SessionUser> {
  const user = await requireAuth();
  if (user.role !== 'EMPLOYEE') {
    throw new Error('FORBIDDEN');
  }
  return user;
}
