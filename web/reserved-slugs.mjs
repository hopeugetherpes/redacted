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
  // Reserved religious expressions and slogans (not a classification of abuse)
  'allahwakbar', 'allah-wakbar', 'allah_wakbar',
  'allahuakbar', 'allahu-akbar', 'allahu_akbar',
  'allahakbar', 'allah-akbar', 'allah_akbar',
  'allahouakbar', 'allahou-akbar', 'allahou_akbar',
  'allahoakbar', 'allaho-akbar', 'allaho_akbar',
  'allahuekber', 'allahu-ekber', 'allahu_ekber',
  'takbirallah', 'takbir-allah', 'takbir_allah',
  'lailahaillallah', 'la-ilaha-illallah', 'la_ilaha_illallah',
  'muhammadrasulullah', 'muhammad-rasulullah', 'muhammad_rasulullah',
  'bismillahrahmanrahim', 'bismillah-rahman-rahim', 'bismillah_rahman_rahim',
  'alhamdulillah', 'alhamdu-lillah', 'alhamdu_lillah',
  'subhanallah', 'subhan-allah', 'subhan_allah',
  'inshaaallah', 'in-shaa-allah', 'in_shaa_allah',
  'inshaallah', 'in-sha-allah', 'in_sha_allah',
  'mashaallah', 'masha-allah', 'masha_allah',
  'astaghfirallah', 'astaghfir-allah', 'astaghfir_allah',
  'salaamalaikum', 'salaam-alaikum', 'salaam_alaikum',
  'assalamalaykum', 'as-salam-alaykum', 'as_salam_alaykum',
  'ramadankareem', 'ramadan-kareem', 'ramadan_kareem',
  'eidmubarak', 'eid-mubarak', 'eid_mubarak',
  // Reserved political slogans and campaign phrases (not a classification of abuse)
  'freepalestine', 'free-palestine', 'free_palestine',
  'freegaza', 'free-gaza', 'free_gaza',
  'savepalestine', 'save-palestine', 'save_palestine',
  'savegaza', 'save-gaza', 'save_gaza',
  'prayforpalestine', 'pray-for-palestine', 'pray_for_palestine',
  'prayforgaza', 'pray-for-gaza', 'pray_for_gaza',
  'standwithpalestine', 'stand-with-palestine', 'stand_with_palestine',
  'standwithgaza', 'stand-with-gaza', 'stand_with_gaza',
  'solidaritywithpalestine', 'solidarity-with-palestine', 'solidarity_with_palestine',
  'solidaritywithgaza', 'solidarity-with-gaza', 'solidarity_with_gaza',
  'justiceforpalestine', 'justice-for-palestine', 'justice_for_palestine',
  'justiceforgaza', 'justice-for-gaza', 'justice_for_gaza',
  'alleyesonrafah', 'all-eyes-on-rafah', 'all_eyes_on_rafah',
  'alleyesongaza', 'all-eyes-on-gaza', 'all_eyes_on_gaza',
  'alleyesonpalestine', 'all-eyes-on-palestine', 'all_eyes_on_palestine',
  'fromtherivertothesea', 'from-the-river-to-the-sea', 'from_the_river_to_the_sea',
  'rivertosea', 'river-to-sea', 'river_to_sea',
  'palestinewillbefree', 'palestine-will-be-free', 'palestine_will_be_free',
  'gazawillbefree', 'gaza-will-be-free', 'gaza_will_be_free',
  'liberatepalestine', 'liberate-palestine', 'liberate_palestine',
  'liberategaza', 'liberate-gaza', 'liberate_gaza',
  'longlivepalestine', 'long-live-palestine', 'long_live_palestine',
  'longlivegaza', 'long-live-gaza', 'long_live_gaza',
  'vivapalestina', 'viva-palestina', 'viva_palestina',
  'palestinelibre', 'palestine-libre', 'palestine_libre',
  'liberezlapalestine', 'liberez-la-palestine', 'liberez_la_palestine',
  'sauvezgaza', 'sauvez-gaza', 'sauvez_gaza',
  'solidaritepalestine', 'solidarite-palestine', 'solidarite_palestine',
  'justicepourpalestine', 'justice-pour-palestine', 'justice_pour_palestine',
  'freepalestinenow', 'free-palestine-now', 'free_palestine_now',
 ]);
const RESERVED = new Set(RESERVED_SLUGS);
export const isSlugSyntax = value => typeof value === 'string' && /^[A-Za-z0-9_-]{3,64}$/.test(value);
export const isReservedSlug = value => typeof value === 'string' && RESERVED.has(value.toLowerCase());
export function publicSlugId(sodium, slug) {
  if (!isSlugSyntax(slug)) throw new Error('Invalid notepad address.');
  return sodium.to_base64(sodium.crypto_generichash(16, sodium.from_string('REDACTED-public-address-v1:' + slug.toLowerCase())), sodium.base64_variants.URLSAFE_NO_PADDING);
}
