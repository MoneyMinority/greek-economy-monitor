/**
 * Visits, measured with the Google Analytics property of moneyminority.com. Nothing is requested from Google and no
 * cookie is written before the reader agrees. Only the live address measures: not a preview, a test or a local copy.
 *
 * Page views are not sent from here. The property has "Page changes based on browser history events" on, so Google's
 * script counts every new address by itself, and choices after "#" do not count. Sending them here too would count twice.
 */
const ID = "G-PCN2Z7R3S6", KEY = "datalab-visits", DAYS = 180;
const HOSTS = ["moneyminority.com", "www.moneyminority.com"];
type Answer = "yes" | "no";
type Win = Window & { dataLayer?: unknown[] } & Record<`ga-disable-${string}`, boolean>;

let memory: Answer | null = null, loaded = false;
/** What the reader answered. Both answers are kept equally long, and then we ask again. */
export function answer(now = Date.now()): Answer | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as { answer?: string; at?: number } | null;
    if (s && (s.answer === "yes" || s.answer === "no") && typeof s.at === "number" && now - s.at < DAYS * 864e5) return s.answer;
    return s ? null : memory;
  } catch { return memory; }
}

/** Google's script reads the `arguments` object itself, so this cannot be an arrow function with a list. */
function gtag(..._: unknown[]) {
  // eslint-disable-next-line prefer-rest-params
  ((window as unknown as Win).dataLayer ??= []).push(arguments);
}
const live = () => HOSTS.includes(location.hostname);

function start() {
  if (!live()) return;
  (window as unknown as Win)[`ga-disable-${ID}`] = false;
  if (loaded) return;
  loaded = true;
  gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied" });
  gtag("consent", "update", { analytics_storage: "granted" });
  gtag("js", new Date());
  gtag("config", ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
  document.head.append(s);
}
function stop() {
  if (!live()) return;
  (window as unknown as Win)[`ga-disable-${ID}`] = true;
  for (const name of ["_ga", `_ga_${ID.slice(2)}`]) for (const domain of ["", "; domain=.moneyminority.com"]) document.cookie = `${name}=; path=/; max-age=0${domain}`;
}

/** Runs once, when the page opens. */
export function startVisits() { if (answer() === "yes") start(); }
export function setAnswer(a: Answer) {
  const before = answer();
  memory = a;
  try { localStorage.setItem(KEY, JSON.stringify({ answer: a, at: Date.now() })); } catch { /* storage is blocked: we ask again next time */ }
  if (a === "yes") start();
  // The cookies are shared with the rest of the site, so they go only when they were agreed to here.
  else if (before === "yes" || loaded) stop();
}

/** One thing the reader did. The names are in DEPLOYMENT.md; they stay as they are, because the reports hold them. */
export function track(event: "chart_image" | "chart_csv" | "chart_link" | "compare_country" | "household_choice", about: { indicator?: string; country?: string; choice?: string }) {
  if (loaded && answer() === "yes") gtag("event", event, about);
}
