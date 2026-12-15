import { SignJWT, jwtVerify } from 'jose';
import { Role, SessionUser } from '@/types';

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.SESSION_SECRET ||
    'dev-only-worklog-secret-change-in-production-32chars';
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(
  user: SessionUser,
  rememberMe = false
): Promise<string> {
  const exp = rememberMe ? '30d' : '24h';
  return new SignJWT({
    userId: user.userId,
    email: user.email,
    name: user.name,
    role: user.role,
    employeeCode: user.employeeCode,
    designation: user.designation,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.userId || !payload.role) return null;
    return {
      userId: String(payload.userId),
      email: String(payload.email),
      name: String(payload.name),
      role: payload.role as Role,
      employeeCode: String(payload.employeeCode),
      designation: String(payload.designation),
    };
  } catch {
    return null;
  }
}
