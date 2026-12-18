// The same four composition rules as Enclave, applied only to new passwords.
// The pre-existing Redacted key derivation limit remains unchanged.
export const MAX_PASSWORD_BYTES = 1024;
export function passwordRequirements(password) {
  return {
    length: password.length >= 16,
    number: /[0-9]/.test(password),
    uppercase: /[A-Z]/.test(password),
    special: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)
  };
}
export function passwordFeedback(password) {
  const rules = passwordRequirements(password);
  const met = Object.values(rules).filter(Boolean).length;
  const withinLimit = new TextEncoder().encode(password).length <= MAX_PASSWORD_BYTES;
  return {rules, met, withinLimit, valid: met === 4 && withinLimit,
    strength: !password ? 'empty' : !withinLimit || met <= 2 ? 'weak' : met === 3 ? 'fair' : 'strong'};
}
