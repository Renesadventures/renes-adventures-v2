/**
 * Words the voice must say, not spell. ElevenLabs reads "BBQ" as B-B-Q and "Caye" as "kay";
 * locals say "barbecue" and "key". Add to this list whenever the voice trips on a word.
 */
const SAY: Array<[RegExp, string]> = [
  [/\bBBQ'?s?\b/gi, 'barbecue'],
  [/\bAmbergris Caye\b/gi, 'Ambergris Key'],
  [/\bCaye Caulker\b/gi, 'Key Caulker'],
  [/\bcayes\b/gi, 'keys'],
  [/\bcaye\b/gi, 'key'],
  [/\bhrs?\b/gi, 'hours'],
  [/\bmins?\b/gi, 'minutes'],
  [/\bapprox\.?/gi, 'about'],
  [/\be\.g\./gi, 'for example'],
  [/\bWhatsApp\b/g, 'WhatsApp'],
  [/\$\s?(\d[\d,]*)(?:\.\d+)?/g, '$1 dollars'],
  [/(\d+)\s?%/g, '$1 percent'],
  [/&/g, ' and '],
  [/\s*[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\s*/gu, ' '],
  [/[*_#>`~|]/g, ''],
];
export function speakable(text: string): string {
  let t = text;
  for (const [re, to] of SAY) t = t.replace(re, to);
  return t.replace(/\s{2,}/g, ' ').trim();
}
