import * as cheerio from "cheerio";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const HEADERS = {
  "User-Agent": UA,
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.5",
};

async function fetchHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

/** Parse a dollar value from text like "$700 prize value" or "5 winners" */
function parseValue(text: string): number {
  const s = text.replace(/,/g, "");
  const dollarMatch = s.match(/\$\s*([\d]+(?:\.\d{1,2})?)/);
  if (dollarMatch) return parseFloat(dollarMatch[1]);
  const kMatch = s.match(/([\d.]+)\s*[kK]\b/);
  if (kMatch) return parseFloat(kMatch[1]) * 1000;
  return 0;
}

/** Extract a field value that follows a <strong>Label:</strong> pattern */
function extractStrongField($: cheerio.CheerioAPI, label: string): string {
  let result = "";
  $("strong, b").each((_i, el): false | void => {
    const text = $(el).text().trim();
    if (text.toLowerCase().startsWith(label.toLowerCase())) {
      const parent = $(el).parent();
      const full = parent.text().trim();
      const after = full.slice(text.length).replace(/^[:\s]+/, "").trim();
      if (after.length > 0) {
        result = after;
        return false;
      }
    }
  });
  return result;
}

/** Map entry limit text to effort level */
function effortFromLimit(limit: string): "low" | "medium" | "high" {
  const l = limit.toLowerCase();
  if (l.includes("daily") || l.includes("unlimited")) return "low";
  if (l.includes("single") || l.includes("once")) return "low";
  if (l.includes("weekly") || l.includes("monthly")) return "low";
  if (l.includes("odd") || l.includes("variable")) return "medium";
  return "medium";
}

/** Guess sponsor from title when not explicitly listed */
function sponsorFromTitle(title: string): string {
  // "Brand Name Sweepstakes/Giveaway/Contest" → "Brand Name"
  const m = title.match(/^(.+?)\s+(?:Sweepstakes|Giveaway|Contest|Prize|Win\b)/i);
  if (m) {
    const s = m[1].trim();
    if (s.length > 2 && s.length < 60) return s;
  }
  return title.split(/\s+/).slice(0, 3).join(" ");
}

export interface ScrapedContest {
  title: string;
  url: string;
  sponsor: string;
  prize: string;
  valueEstimate: number;
  region: string;
  amoe: boolean;
  effortLevel: "low" | "medium" | "high";
  competitionLevel: "low" | "medium" | "high" | "unknown";
  endDate: string | null;
}

/**
 * Parse a single detail page from online-sweepstakes.com
 * Returns null if no valid outbound entry link is found.
 */
async function parseOlsDetail(
  detailUrl: string,
  title: string
): Promise<ScrapedContest | null> {
  const html = await fetchHtml(detailUrl);
  if (!html) return null;

  const $ = cheerio.load(html);

  // Find the "ENTER NOW" outbound link (the real entry URL)
  let entryUrl = "";
  $('a').each((_i, el): false | void => {
    const href = $(el).attr("href") ?? "";
    const text = $(el).text().trim().toUpperCase();
    if (
      (text === "ENTER NOW" || text === "ENTER HERE" || text.startsWith("ENTER")) &&
      href.startsWith("http") &&
      !href.includes("online-sweepstakes.com")
    ) {
      entryUrl = href;
      return false;
    }
  });

  if (!entryUrl) return null;

  const metaDesc = $('meta[name="description"]').attr("content") ?? "";

  // Structured fields embedded as <strong>Label:</strong> in <p> tags
  const sponsorRaw = extractStrongField($, "Sponsor");
  // Sponsor field is often a long address; take up to the first comma
  const sponsor = sponsorRaw
    ? sponsorRaw.split(",")[0].trim().slice(0, 80)
    : sponsorFromTitle(title);

  const endDateRaw = extractStrongField($, "End Date");
  // "June 30, 2026 at 11:59 PM ET" → "June 30, 2026"
  const endDateMatch = endDateRaw.match(/([A-Z][a-z]+ \d{1,2}(?:st|nd|rd|th)?,?\s*\d{4})/);
  const endDate = endDateMatch ? endDateMatch[1] : null;

  const entryLimitRaw = extractStrongField($, "Entry Limit");
  const effortLevel = effortFromLimit(entryLimitRaw || "");

  // Prize: from the prizes section heading, or meta description
  let prize = metaDesc.slice(0, 300);
  const prizeHeadingIdx = html.indexOf("🎁Prize");
  if (prizeHeadingIdx >= 0) {
    const section = html.slice(prizeHeadingIdx, prizeHeadingIdx + 600);
    const $p = cheerio.load(section);
    const prizeText = $p("p").first().text().trim();
    if (prizeText.length > 5) prize = prizeText.slice(0, 300);
  }

  const valueEstimate = parseValue(metaDesc + " " + prize);

  const amoe =
    html.toLowerCase().includes("alternate method") ||
    html.toLowerCase().includes("amoe") ||
    html.toLowerCase().includes("mail-in");

  return {
    title: title.replace(/&#?\w+;/g, "").trim(),
    url: entryUrl,
    sponsor,
    prize: prize.trim(),
    valueEstimate,
    region: "US",
    amoe,
    effortLevel,
    competitionLevel: "unknown",
    endDate,
  };
}

// Multiple listing pages to pull from
const LISTING_PAGES = [
  "https://online-sweepstakes.com/",
  "https://online-sweepstakes.com/page/2/",
  "https://online-sweepstakes.com/gadget-giveaway/",
  "https://online-sweepstakes.com/cash-sweepstakes/",
  "https://online-sweepstakes.com/vacation-sweepstakes/",
];

export async function scrapeContests(limit = 15): Promise<ScrapedContest[]> {
  const seenDetailUrls = new Set<string>();
  const detailLinks: Array<{ url: string; title: string }> = [];

  for (const listingUrl of LISTING_PAGES) {
    if (detailLinks.length >= limit * 3) break;

    const html = await fetchHtml(listingUrl);
    if (!html) continue;

    const $ = cheerio.load(html);
    $("h2 a, h3 a, .entry-title a").each((_i, el) => {
      const href = $(el).attr("href") ?? "";
      const text = $(el).text().trim();
      if (
        href.includes("online-sweepstakes.com") &&
        !seenDetailUrls.has(href) &&
        text.length > 5 &&
        (text.toLowerCase().includes("giveaway") ||
          text.toLowerCase().includes("sweepstakes") ||
          text.toLowerCase().includes("win") ||
          text.toLowerCase().includes("prize") ||
          text.match(/\$\d/))
      ) {
        seenDetailUrls.add(href);
        detailLinks.push({ url: href, title: text });
      }
    });
  }

  const results: ScrapedContest[] = [];
  for (const link of detailLinks) {
    if (results.length >= limit) break;
    const contest = await parseOlsDetail(link.url, link.title);
    if (contest) results.push(contest);
  }

  return results;
}
