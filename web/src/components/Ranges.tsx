/** Time range buttons. Whole words where they fit, short forms on a phone. */
const NAMES: Record<number, [short: string, long: string]> = { 1: ["1Ε", "1 έτος"], 3: ["3Ε", "3 έτη"], 5: ["5Ε", "5 έτη"], 10: ["10Ε", "10 έτη"], 20: ["20Ε", "20 έτη"], 0: ["Όλα", "Όλα"] };
export function Ranges({ years, value, onChange, children }: { years: number[]; value: number | null; onChange: (y: number) => void; children?: React.ReactNode }) {
  return (
    <div className="seg" role="group" aria-label="Χρονικό διάστημα">
      {years.map((y) => <button key={y} type="button" value={y} aria-pressed={value === y} onClick={() => onChange(y)}><span className="long">{NAMES[y][1]}</span><span className="short" aria-hidden="true">{NAMES[y][0]}</span></button>)}
      {children}
    </div>
  );
}
