// The only places a tracking link may redirect to. Taken from the links inside the CV.
// Phone (WhatsApp) and email links are left untouched in the PDF.
export const LINKS: Record<string, { label: string; url: string }> = {
  linkedin: { label: "LinkedIn", url: "http://www.linkedin.com/in/chaim-reich" },
  github: { label: "GitHub", url: "https://github.com/ChaimRaich" },
  zerem24: { label: "Zerem24", url: "http://zerem24.com" },
  "report-check": { label: "Report Check", url: "https://report-check.co.il/" },
};

const normalize = (url: string) => url.trim().replace(/\/+$/, "").toLowerCase();

export function keyForUrl(url: string): string | undefined {
  return Object.keys(LINKS).find((k) => normalize(LINKS[k].url) === normalize(url));
}
