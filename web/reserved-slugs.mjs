// Public, exact-match address reservation policy. No note content is filtered.
// These names cannot be registered; the UI presents them as already taken.
// Keep entries lowercase. The server derives and blocks their record IDs at build time.
export const RESERVED_SLUGS = Object.freeze([
  // Service routes, administrative and impersonation-sensitive names
  'api', 'sodium', 'assets', 'index', 'favicon', 'robots',
  'manifest', 'health', 'admin', 'administrator', 'administration', 'root',
  'system', 'support', 'help', 'contact', 'about', 'settings',
  'account', 'accounts', 'login', 'logout', 'signup', 'register',
  'signin', 'auth', 'oauth', 'dashboard', 'status', 'security',
  'privacy', 'terms', 'legal', 'abuse', 'report', 'moderation',
  'moderator', 'webmaster', 'official', 'redacted', 'staff', 'team',
  'billing', 'payment', 'payments', 'docs', 'documentation', 'static',
  'public', 'www', 'cdn', 'download', 'downloads', 'backup',
  'backups',
  // Pornography and sexually explicit services
  'porn', 'porno', 'pornography', 'pornographic', 'pornographie', 'pornhub',
  'xvideos', 'xnxx', 'xhamster', 'xxx', 'xxxporn', 'adult-content',
  'adultcontent', 'adult-video', 'adultvideo', 'adult-videos', 'sextape', 'sex-tape',
  'sextapes', 'sexcam', 'sex-cam', 'sexcams', 'camgirl', 'camgirls',
  'onlyfans', 'escort', 'escorts', 'prostitution', 'explicit-content', 'explicitcontent',
  'revengeporn', 'revenge-porn', 'deepfakeporn', 'deepfake-porn',
  // Extremism and glorification of atrocities
  'hitler', 'adolfhitler', 'adolf-hitler', 'nazi', 'nazis', 'nazism',
  'neonazi', 'neo-nazi', 'neonazism', 'neo-nazism', 'heilhitler', 'heil-hitler',
  'siegheil', 'sieg-heil', 'swastika', 'holocaust-denial', 'holocaustdenial', 'kkk',
  'kukluxklan', 'ku-klux-klan', 'whitesupremacy', 'white-supremacy', 'supremacist', 'fascism',
  'fascist', 'fascists', 'terrorism', 'terrorist', 'terrorists', 'alqaeda',
  'al-qaeda', 'isis', 'daesh',
  // Fraud, malicious activity and illicit marketplaces
  'scam', 'scams', 'scammer', 'scammers', 'phishing', 'phishing-kit',
  'phishingkit', 'malware', 'ransomware', 'spyware', 'botnet', 'keylogger',
  'steal-passwords', 'credential-theft', 'carding', 'stolen-cards', 'stolen-data', 'identity-theft',
  'fraud', 'darknet-market', 'darkweb-market', 'illegal-market',
  // Harassment, exploitation and violent abuse
  'dox', 'doxx', 'doxing', 'doxxing', 'blackmail', 'extortion',
  'harassment', 'cyberbullying', 'revenge-pornography', 'sextortion', 'human-trafficking', 'trafficking',
  'child-exploitation', 'child-abuse', 'torture', 'lynching', 'genocide', 'murder-for-hire',
  'hitman',
 ]);
const RESERVED = new Set(RESERVED_SLUGS);
export const isSlugSyntax = value => typeof value === 'string' && /^[A-Za-z0-9_-]{3,64}$/.test(value);
export const isReservedSlug = value => typeof value === 'string' && RESERVED.has(value.toLowerCase());
export function publicSlugId(sodium, slug) {
  if (!isSlugSyntax(slug)) throw new Error('Invalid notepad address.');
  return sodium.to_base64(sodium.crypto_generichash(16, sodium.from_string('REDACTED-public-address-v1:' + slug.toLowerCase())), sodium.base64_variants.URLSAFE_NO_PADDING);
}
