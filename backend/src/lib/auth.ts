import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { config } from '../config'
import { AgentRole } from '@prisma/client'

const SALT_ROUNDS = 10

export interface AuthUser {
  id: number
  role: AgentRole
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    { id: user.id, role: user.role },
    config.JWT_SECRET,
    { expiresIn: '7d' }
  )
}

export function verifyToken(token: string): AuthUser {
  const decoded = jwt.verify(token, config.JWT_SECRET) as AuthUser
  return decoded
}
