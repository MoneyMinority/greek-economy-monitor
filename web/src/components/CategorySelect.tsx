/** Topic filter of the table and of the charts. The options are the topics that have indicators. */
import { GROUPS, INDICATORS, PRESETS } from "../lib/indicators";

const OPTIONS = GROUPS.filter((g) => INDICATORS.some((i) => i.group === g.id));
export function CategorySelect({ value, onChange }: { value: string; onChange: (group: string) => void }) {
  return (
    <label className="category"><span className="sr-only">Κατηγορία</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}><option value="">Όλες οι κατηγορίες</option>{OPTIONS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}<optgroup label="Συνδυασμός">{PRESETS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup></select>
    </label>
  );
}
