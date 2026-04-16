/**
 * Internal Admin Registry
 * This file acts as the "local database" for admin roles.
 * The AI assistant can manage this list directly.
 */

export const INTERNAL_ADMIN_USERNAMES = [
  'arjuna',
  'admin'
];

export const INTERNAL_ADMIN_EMAILS = [
  'abednegoarjunafx@gmail.com'
];

export const isInternalAdmin = (username?: string, email?: string | null) => {
  const normalizedUsername = username?.toLowerCase();
  const normalizedEmail = email?.toLowerCase();

  // 1. Check direct username matches
  if (normalizedUsername && INTERNAL_ADMIN_USERNAMES.includes(normalizedUsername)) return true;
  
  // 2. Check direct email matches
  if (normalizedEmail && INTERNAL_ADMIN_EMAILS.includes(normalizedEmail)) return true;
  
  // 3. Check email prefix matches (e.g., arjuna@...)
  if (normalizedEmail) {
    const emailPrefix = normalizedEmail.split('@')[0];
    if (INTERNAL_ADMIN_USERNAMES.includes(emailPrefix)) return true;
  }

  return false;
};
