/**
 * Checks whether a search query or item metadata contains restricted 18+ / NSFW keywords.
 */
const RESTRICTED_PATTERNS: RegExp[] = [
  /\b(18\+|r18|nsfw|xxx|porn|porno|pornography|hentai|ecchi|doujin)\b/i,
  /\b(sex|sexual|sexuality|sexy|seductive|sensual|erotic|erotica|lust)\b/i,
  /\b(nude|nudes|nudity|naked|topless|bottomless|stripper|striptease|burlesque)\b/i,
  /\b(lingerie|bikini|swimsuit|underwear|panties|bra|corset|thong|fishnet)\b/i,
  /\b(boob|boobs|breast|breasts|nipple|nipples|cleavage|tits|titties)\b/i,
  /\b(penis|vagina|vulva|clitoris|dick|cock|pussy|genital|genitals|phallus)\b/i,
  /\b(oral|anal|blowjob|handjob|footjob|rimjob|cum|semen|orgasm|masturbat\w*)\b/i,
  /\b(fetish|bdsm|bondage|kink|kinky|domina\w*|submissive|spank\w*)\b/i,
  /\b(escort|prostitut\w*|brothel|camgirl|onlyfans|playboy|penthouse)\b/i,
  /\b(milf|dilf|intercourse|coitus|copulat\w*|fornicat\w*|threesome|orgy)\b/i,
  /\b(hot\s+(girl|girls|woman|women|lady|ladies|actress|model|models|babe|babes))\b/i,
  /\b(gore|snuff|bloody|behead\w*)\b/i,
];

export function isRestrictedContent(text: string | null | undefined): boolean {
  if (!text) return false;
  const normalized = text.replace(/[_-]+/g, ' ').trim();
  return RESTRICTED_PATTERNS.some((pattern) => pattern.test(normalized));
}
