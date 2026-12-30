/** Presentation settings per indicator. Facts (source, units, texts) come from the registry files. */
import { CHART_VIEW } from "./chart-view";
import type { Interpretation } from "./comparison";
import type { Unit } from "./format";
import type { Transformation } from "./types";

/** Which direction is good for the economy. "neutral" is never coloured. */
export type Polarity = "up" | "down" | "neutral";
export interface ViewSpec { view: Transformation; label: string; unit: Unit; decimals: number; note: string; /** A rate of change: shown with its sign. */ growth?: boolean; /** Quarterly value that covers the last four quarters. */ year?: boolean; /** The year is the one of the survey; incomes are of the year before. */ survey?: boolean; /** When the question of the headline view does not fit this one. */ title?: string }
export interface Indicator {
  id: string; name: string; short: string; title: string; group: string; polarity: Polarity;
  /** How Greece next to another country reads. Separate from `polarity`, which colours a change over time. Neutral when left out. */ comparison?: Interpretation;
  /** First view is the headline figure. */
  views: ViewSpec[];
  /** Unit of the change between two headline values. */
  change: "pp" | "pts" | "index" | "eur";
  /** Honest y axis: zero is included unless the scale has another natural centre. */
  axis: "zero" | "free"; refLine?: { at: number; label: string }; step?: boolean; clipSpikes?: boolean;
  /** Points worth explaining on a long chart. The value and date come from the data; only the name of the event is written here. */
  notes?: Note[];
  aliases: string;
  /** Under the title of the chart, instead of the name with the note of the view. */ subtitle?: string;
  /** The area that every value is measured against. It is the reference line, so it is not offered as a country. */ base?: string;
  /** Other indicators to read next, instead of the same topic. */ related?: string[];
  /** What the number counts, for the four figures on the overview, where the name is short. */ counts?: string;
  /** Must be read together with the chart. */ caveat?: string;
  /** Growth beyond this is cut off, and the chart says so. */ clipGrowth?: number;
}
export interface Note { from: string; to: string; pick: "max" | "min"; text: string; side: "left" | "right"; dy: number }

const pct = (view: Transformation, label: string, note: string, decimals = 1): ViewSpec => ({ view, label, unit: "percent", decimals, note, growth: label.startsWith("Σε σχέση με") });
const YOY = "Σε σχέση με πέρυσι";
const INDEX: ViewSpec = { view: "index_100", label: "Δείκτης 2021 = 100", unit: "index", decimals: 1, note: "δείκτης, μέσος όρος 2021 = 100, χωρίς τις εποχικές διακυμάνσεις" };

export const GROUPS: { id: string; name: string }[] = [
  { id: "activity", name: "Οικονομική δραστηριότητα" },
  { id: "labour", name: "Αγορά εργασίας" },
  { id: "households", name: "Μισθοί και εισόδημα" },
  { id: "prices", name: "Τιμές" },
  { id: "housing", name: "Κατοικία και τουρισμός" },
  { id: "sentiment", name: "Κλίμα και προσδοκίες" },
  { id: "finance", name: "Χρέος και επιτόκια" },
];

/** Ready selections across topics, for links from the overview. They leave the topic of every indicator alone. */
export const PRESETS: { id: string; name: string; ids: string[] }[] = [
  { id: "debt-external", name: "Χρέος και συναλλαγές με το εξωτερικό", ids: ["government_debt", "greek_10y_yield", "bond_spread", "current_account"] },
];
export const isCategory = (id: string | undefined): id is string => id != null && [...GROUPS, ...PRESETS].some((c) => c.id === id);
export const inCategory = (ind: Indicator, category: string) => !category || ind.group === category || Boolean(PRESETS.find((p) => p.id === category)?.ids.includes(ind.id));

/** From the metadata of EU-SILC: the reference period of the survey is its year, that of the incomes the calendar year before. */
const INCOME_YEAR = "Το έτος είναι αυτό της έρευνας. Τα εισοδήματα αφορούν το προηγούμενο ημερολογιακό έτος.";

export const INDICATORS: Indicator[] = [
  { id: "real_gdp", name: "Πραγματικό ΑΕΠ", short: "Ανάπτυξη ΑΕΠ", group: "activity", polarity: "up", comparison: "higher_is_favorable", change: "pp", axis: "zero",
    title: "Με τι ρυθμό αναπτύσσεται η οικονομία;", notes: [{ from: "2010-Q1", to: "2013-Q4", pick: "min", text: "Κρίση χρέους", side: "left", dy: 26 }, { from: "2020-Q1", to: "2020-Q4", pick: "min", text: "Πανδημία", side: "right", dy: -22 }],
    aliases: "gdp αναπτυξη ακαθαριστο",
    views: [pct("yoy_pct", YOY, "μεταβολή σε σχέση με πέρυσι, σε σταθερές τιμές"), pct("qoq_pct", "Σε σχέση με το προηγούμενο τρίμηνο", "μεταβολή σε σχέση με το προηγούμενο τρίμηνο, σε σταθερές τιμές"), { ...INDEX, title: "Πώς εξελίσσεται το μέγεθος της οικονομίας;", note: "δείκτης σε σταθερές τιμές, μέσος όρος 2021 = 100, χωρίς τις εποχικές διακυμάνσεις" }] },
  { id: "gdp_per_capita_pps", name: "ΑΕΠ ανά κάτοικο (PPS)", short: "ΑΕΠ ανά κάτοικο", group: "activity", polarity: "up", change: "index", axis: "free", base: "EU27",
    refLine: { at: 100, label: "ΕΕ = 100" }, title: "Πόσο απέχει η Ελλάδα από τον ευρωπαϊκό μέσο όρο;", subtitle: "ΑΕΠ ανά κάτοικο σε μονάδες αγοραστικής δύναμης, ΕΕ = 100",
    related: ["real_gdp", "actual_individual_consumption", "real_income", "wages"], aliases: "gdp pps κατα κεφαλην ακαθαριστο κατοικο αγοραστικη δυναμη συγκλιση ευρωπη εε μοναδες",
    views: [{ view: "original", label: "ΕΕ = 100", unit: "index", decimals: 0, note: "σε μονάδες αγοραστικής δύναμης, ΕΕ = 100" }] },
  { id: "actual_individual_consumption", name: "Κατανάλωση ανά κάτοικο (AIC)", short: "Κατανάλωση ανά κάτοικο", group: "activity", polarity: "up", change: "index", axis: "free", base: "EU27",
    refLine: { at: 100, label: "ΕΕ = 100" }, title: "Πόσο καταναλώνουν οι κάτοικοι της Ελλάδας σε σχέση με τους υπόλοιπους Ευρωπαίους;", subtitle: "Κατανάλωση ανά κάτοικο σε μονάδες αγοραστικής δύναμης, ΕΕ = 100",
    related: ["gdp_per_capita_pps", "median_income", "real_income"], aliases: "aic pps πραγματικη ατομικη κατα κεφαλην βιοτικο επιπεδο αγοραστικη δυναμη ευρωπη εε μοναδες",
    views: [{ view: "original", label: "ΕΕ = 100", unit: "index", decimals: 0, note: "σε μονάδες αγοραστικής δύναμης, ΕΕ = 100" }] },
  { id: "industrial_production", name: "Βιομηχανική παραγωγή", short: "Βιομηχανία", group: "activity", polarity: "up", change: "pp", axis: "zero",
    title: "Αυξάνεται η βιομηχανική παραγωγή;", aliases: "μεταποιηση",
    views: [pct("yoy_pct", YOY, "μεταβολή όγκου σε σχέση με πέρυσι"), { ...INDEX, title: "Πώς εξελίσσεται η βιομηχανική παραγωγή;" }] },
  { id: "retail_sales_volume", name: "Όγκος λιανικών πωλήσεων", short: "Λιανικές πωλήσεις", group: "activity", polarity: "up", change: "pp", axis: "zero",
    title: "Αγοράζουμε περισσότερα ή λιγότερα προϊόντα;", aliases: "λιανικη καταναλωση",
    views: [pct("yoy_pct", YOY, "μεταβολή όγκου σε σχέση με πέρυσι"), { ...INDEX, title: "Πώς εξελίσσεται η ποσότητα που αγοράζουμε;" }] },
  { id: "building_permits", name: "Οικοδομικές άδειες", short: "Οικοδομικές άδειες", group: "housing", polarity: "up", change: "pp", axis: "zero", clipSpikes: true,
    title: "Αυξάνονται οι άδειες για νέες κατοικίες;", aliases: "κατοικιες ακινητα",
    views: [pct("yoy_pct_avg3", YOY, "νέες κατοικίες, μέσος όρος 3 μηνών σε σχέση με πέρυσι"), { ...INDEX, title: "Πώς εξελίσσονται οι άδειες για νέες κατοικίες;", note: "αριθμός νέων κατοικιών, δείκτης 2021 = 100, χωρίς τις εποχικές διακυμάνσεις" }] },
  { id: "unemployment_rate", name: "Ανεργία", short: "Ανεργία", group: "labour", polarity: "down", comparison: "lower_is_favorable", change: "pp", axis: "zero",
    title: "Πόσο υψηλή είναι η ανεργία;", notes: [{ from: "2010-01", to: "2016-12", pick: "max", text: "Κρίση χρέους", side: "right", dy: 0 }],
    aliases: "εργασια",
    views: [pct("original", "Ποσοστό", "% του εργατικού δυναμικού, χωρίς τις εποχικές διακυμάνσεις")] },
  { id: "youth_unemployment_rate", name: "Ανεργία νέων", short: "Ανεργία νέων", group: "labour", polarity: "down", comparison: "lower_is_favorable", change: "pp", axis: "zero",
    title: "Πόσο υψηλή είναι η ανεργία των νέων;", aliases: "εργασια κατω 25",
    views: [pct("original", "Ποσοστό", "% του εργατικού δυναμικού κάτω των 25 ετών")] },
  { id: "employment", name: "Απασχόληση", short: "Απασχόληση", group: "labour", polarity: "up", comparison: "higher_is_favorable", change: "pp", axis: "zero",
    title: "Αυξάνεται ο αριθμός των εργαζομένων;", aliases: "εργαζομενοι",
    views: [pct("yoy_pct", YOY, "μεταβολή απασχολουμένων σε σχέση με πέρυσι"), { ...INDEX, title: "Πώς εξελίσσεται ο αριθμός των εργαζομένων;" }] },
  { id: "current_account", name: "Ισοζύγιο τρεχουσών συναλλαγών", short: "Ισοζύγιο", counts: "% του ΑΕΠ", group: "activity", polarity: "up", change: "pp", axis: "zero",
    title: "Εισπράττουμε από το εξωτερικό περισσότερα από όσα πληρώνουμε;", aliases: "εξωτερικο εμπορικο εξαγωγες εισαγωγες ελλειμμα",
    views: [{ ...pct("original", "Ποσοστό του ΑΕΠ", "% του ΑΕΠ, σύνολο των τελευταίων τεσσάρων τριμήνων"), year: true }] },
  { id: "wages", name: "Ωρομίσθιο", short: "Ωρομίσθιο", counts: "μικτό", group: "households", polarity: "up", change: "pp", axis: "zero",
    title: "Πόσο αυξάνεται το ωρομίσθιο;", aliases: "μισθος μισθοι ανα ωρα ωριαιες αμοιβες αποδοχες εισοδημα",
    views: [pct("yoy_pct", YOY, "μεταβολή μικτού ωρομισθίου σε σχέση με πέρυσι, χωρίς να αφαιρείται ο πληθωρισμός"), { ...INDEX, title: "Πώς εξελίσσεται το ωρομίσθιο;", note: "δείκτης μικτού ωρομισθίου, μέσος όρος 2021 = 100, χωρίς τις εποχικές διακυμάνσεις" }] },
  { id: "real_income", name: "Πραγματικό διαθέσιμο εισόδημα", short: "Πραγματικό διαθέσιμο εισόδημα", counts: "ανά κάτοικο", group: "households", polarity: "up", comparison: "higher_is_favorable", change: "pp", axis: "zero",
    title: "Πόσο αλλάζει το εισόδημα των νοικοκυριών;", aliases: "εισοδημα αγοραστικη δυναμη νοικοκυρια",
    views: [pct("yoy_pct", YOY, "μεταβολή ανά κάτοικο σε σχέση με πέρυσι, αφού αφαιρεθεί ο πληθωρισμός"), { ...INDEX, title: "Πώς εξελίσσεται το εισόδημα των νοικοκυριών;", note: "ανά κάτοικο, χωρίς τον πληθωρισμό και τις εποχικές διακυμάνσεις, μέσος όρος 2021 = 100" }] },
  { id: "median_income", name: "Διάμεσο διαθέσιμο εισόδημα", short: "Διάμεσο εισόδημα", group: "households", polarity: "up", change: "eur", axis: "zero",
    title: "Με τι εισόδημα ζει ο τυπικός κάτοικος της Ελλάδας;", subtitle: "Οι μισοί κάτοικοι έχουν μικρότερο εισόδημα και οι άλλοι μισοί μεγαλύτερο, σε ευρώ ανά έτος", caveat: INCOME_YEAR,
    related: ["real_income", "income_inequality", "poverty_risk", "actual_individual_consumption", "wages"], aliases: "διαμεση τυπικος μεσος silc ευρω νοικοκυρια φτωχεια",
    views: [{ view: "original", label: "Ευρώ ανά έτος", unit: "eur", decimals: 0, note: "ευρώ ανά ισοδύναμο ενήλικα και έτος, σε τρέχουσες τιμές", survey: true }] },
  { id: "household_saving_rate", name: "Αποταμίευση νοικοκυριών", short: "Αποταμίευση", counts: "% του εισοδήματος", group: "households", polarity: "neutral", comparison: "higher_is_favorable", change: "pp", axis: "zero",
    title: "Πόσο από το εισόδημά τους αποταμιεύουν τα νοικοκυριά;", aliases: "αποταμιευση καταθεσεις νοικοκυρια",
    views: [pct("original", "Ποσοστό του εισοδήματος", "% του διαθέσιμου εισοδήματος, χωρίς τις εποχικές διακυμάνσεις")] },
  { id: "income_inequality", name: "Εισοδηματική ανισότητα", short: "Ανισότητα (Gini)", group: "households", polarity: "neutral", change: "index", axis: "zero",
    title: "Πόσο άνισα κατανέμεται το εισόδημα;", subtitle: "Δείκτης Gini: το 0 σημαίνει απόλυτη ισότητα και το 100 τη μέγιστη ανισότητα", caveat: INCOME_YEAR,
    related: ["median_income", "poverty_risk", "real_income", "actual_individual_consumption"], aliases: "gini τζινι ανισοτητες κατανομη εισοδημα silc",
    views: [{ view: "original", label: "Δείκτης Gini", unit: "index", decimals: 1, note: "δείκτης Gini, από 0 έως 100", survey: true }] },
  { id: "poverty_risk", name: "Κίνδυνος φτώχειας ή κοινωνικού αποκλεισμού", short: "Κίνδυνος φτώχειας", group: "households", polarity: "down", comparison: "lower_is_favorable", change: "pp", axis: "zero",
    title: "Πόσοι κινδυνεύουν από φτώχεια ή κοινωνικό αποκλεισμό;", subtitle: "Ποσοστό του πληθυσμού, AROPE",
    caveat: `${INCOME_YEAR} Η σειρά αρχίζει το 2015, με τον ορισμό που ισχύει για τους στόχους της ΕΕ έως το 2030. Δεν ενώνεται με τον παλιότερο ορισμό.`,
    related: ["median_income", "income_inequality", "unemployment_rate", "real_income"], aliases: "arope φτωχεια αποκλεισμος στερηση ανισοτητα silc",
    views: [{ ...pct("original", "Ποσοστό του πληθυσμού", "% του πληθυσμού"), survey: true }] },
  { id: "hicp_inflation", name: "Πληθωρισμός", short: "Πληθωρισμός", group: "prices", polarity: "neutral", change: "pp", axis: "zero",
    refLine: { at: 2, label: "Στόχος ΕΚΤ 2%" }, title: "Πόσο έχουν αυξηθεί οι τιμές σε έναν χρόνο;", notes: [{ from: "2012-01", to: "2016-12", pick: "min", text: "Αποπληθωρισμός", side: "left", dy: -36 }, { from: "2021-06", to: "2023-06", pick: "max", text: "Ενεργειακή κρίση", side: "left", dy: 10 }],
    aliases: "ακριβεια τιμες ενδτκ",
    views: [pct("original", YOY, "εναρμονισμένος δείκτης, μεταβολή σε σχέση με πέρυσι")] },
  { id: "core_hicp_inflation", name: "Δομικός πληθωρισμός", short: "Δομικός πληθ.", group: "prices", polarity: "neutral", change: "pp", axis: "zero",
    title: "Πόσο έχουν αυξηθεί οι τιμές χωρίς ενέργεια και τρόφιμα;", aliases: "τιμες πυρηνας",
    views: [pct("original", YOY, "μεταβολή σε σχέση με πέρυσι, χωρίς ενέργεια, τρόφιμα, αλκοόλ και καπνό")] },
  { id: "food_inflation", name: "Πληθωρισμός τροφίμων", short: "Τρόφιμα", group: "prices", polarity: "neutral", change: "pp", axis: "zero",
    title: "Πόσο έχουν αυξηθεί οι τιμές των τροφίμων σε έναν χρόνο;", aliases: "σουπερμαρκετ τιμες ακριβεια",
    views: [pct("original", YOY, "τρόφιμα και μη αλκοολούχα ποτά, μεταβολή σε σχέση με πέρυσι")] },
  { id: "house_prices", name: "Τιμές κατοικιών", short: "Τιμές κατοικιών", counts: "διαμερίσματα", group: "housing", polarity: "neutral", change: "pp", axis: "zero",
    title: "Πόσο αλλάζουν οι τιμές των κατοικιών;", aliases: "σπιτια διαμερισματα ακινητα στεγη ακριβεια",
    caveat: "Για την Ελλάδα μετράμε διαμερίσματα, με εκτιμήσεις τραπεζών. Για την Ευρωζώνη και τις άλλες χώρες, όλες τις κατοικίες, με τιμές αγοραπωλησιών. Σύγκρινε την πορεία και όχι τις μικρές διαφορές.",
    views: [pct("yoy_pct", YOY, "μεταβολή σε σχέση με πέρυσι. Ελλάδα: διαμερίσματα, Ευρωζώνη: όλες οι κατοικίες"), { ...INDEX, title: "Πώς εξελίσσονται οι τιμές των κατοικιών;", note: "δείκτης, μέσος όρος 2021 = 100. Ελλάδα: διαμερίσματα, Ευρωζώνη: όλες οι κατοικίες" }] },
  { id: "tourism_nights", name: "Διανυκτερεύσεις τουριστών", short: "Τουρισμός", counts: "διανυκτερεύσεις", group: "housing", polarity: "up", change: "pp", axis: "zero", clipGrowth: 60,
    title: "Πόσο αυξάνονται οι διανυκτερεύσεις;", aliases: "τουρισμος ξενοδοχεια επισκεπτες αφιξεις",
    views: [pct("yoy_pct_avg3", YOY, "μέσος όρος 3 μηνών σε σχέση με πέρυσι"), { view: "rolling_sum_12", label: "Σύνολο 12 μηνών", unit: "nights", decimals: 1, note: "εκατομμύρια, σύνολο των τελευταίων 12 μηνών", title: "Πόσες νύχτες μένουν οι τουρίστες στην Ελλάδα;" }] },
  { id: "consumer_confidence", name: "Καταναλωτική εμπιστοσύνη", short: "Εμπιστοσύνη", group: "sentiment", polarity: "up", change: "pts", axis: "zero",
    title: "Πόση εμπιστοσύνη έχουν οι καταναλωτές;", aliases: "καταναλωτες",
    views: [{ view: "original", label: "Ισοζύγιο", unit: "points", decimals: 1, note: "θετικές μείον αρνητικές απαντήσεις" }] },
  { id: "economic_sentiment", name: "Οικονομικό κλίμα", short: "Οικονομικό κλίμα", group: "sentiment", polarity: "up", change: "index", axis: "free",
    refLine: { at: 100, label: "Μέσος όρος 100" }, title: "Πώς βλέπουν την οικονομία επιχειρήσεις και καταναλωτές;", aliases: "esi",
    views: [{ view: "original", label: "Δείκτης", unit: "index", decimals: 1, note: "δείκτης, το 100 είναι ο μέσος όρος πολλών ετών" }] },
  { id: "government_debt", name: "Δημόσιο χρέος", short: "Δημόσιο χρέος", group: "finance", polarity: "down", change: "pp", axis: "zero",
    title: "Πόσο υψηλό είναι το δημόσιο χρέος;", aliases: "κρατος αεπ",
    views: [pct("original", "Ποσοστό του ΑΕΠ", "% του ΑΕΠ")] },
  { id: "greek_10y_yield", name: "Απόδοση 10ετούς ομολόγου", short: "10ετές ομόλογο", group: "finance", polarity: "neutral", change: "pp", axis: "zero",
    title: "Τι απόδοση ζητούν οι επενδυτές για το 10ετές ομόλογο;", aliases: "ομολογα επιτοκιο",
    views: [pct("original", "Απόδοση", "μέση απόδοση μήνα", 2)] },
  { id: "bond_spread", name: "Spread ελληνικού 10ετούς", short: "Spread", counts: "π.μ. πάνω από το γερμανικό", group: "finance", polarity: "down", change: "pp", axis: "zero",
    title: "Πόσο ακριβότερα δανείζεται η Ελλάδα από τη Γερμανία;", aliases: "σπρεντ ομολογα γερμανια επιτοκιο",
    caveat: "Η Ευρωζώνη είναι ο μέσος όρος των χωρών της, μαζί με τη Γερμανία.",
    views: [{ view: "original", label: "Ποσοστιαίες μονάδες", unit: "pp", decimals: 2, note: "διαφορά από την απόδοση του γερμανικού 10ετούς, σε ποσοστιαίες μονάδες" }] },
  { id: "ecb_deposit_rate", name: "Επιτόκιο καταθέσεων ΕΚΤ", short: "Επιτόκιο ΕΚΤ", group: "finance", polarity: "neutral", change: "pp", axis: "zero", step: true,
    title: "Πόσο είναι το επιτόκιο καταθέσεων της ΕΚΤ;", aliases: "ect euribor",
    views: [pct("original", "Επιτόκιο", "ενιαίο για όλη την Ευρωζώνη", 2)] },
];
export const subtitleOf = (ind: Indicator, spec: ViewSpec) => ind.subtitle ?? `${ind.name}, ${spec.note}`;
export const titleOf = (ind: Indicator, spec: ViewSpec) => spec.title ?? ind.title;
/** The view a chart opens on. The figure next to it is always the first view. */
export const chartView = (ind: Indicator) => ind.views.find((v) => v.view === CHART_VIEW[ind.id]) ?? ind.views[0];
export const byId = (id: string) => INDICATORS.find((i) => i.id === id)!;

/** Address of an indicator's own view: real_gdp <-> #real-gdp */
export const slug = (id: string) => id.replaceAll("_", "-");
export const bySlug = (s: string) => INDICATORS.find((i) => slug(i.id) === s);
