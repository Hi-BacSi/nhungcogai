import { EXPLANATORY_DATA } from "@/lib/landing-data";

export function LandingSpecsTable() {
  return (
    <div className="mb-[20px]">
      <div className="overflow-x-auto rounded-[14px] border border-[var(--color-border)] bg-white">
        <table className="w-full border-collapse text-left text-[14px]">
          <tbody>
            {EXPLANATORY_DATA.specs.map((row) => (
              <tr key={row.label} className="border-b border-[var(--color-border)] last:border-b-0">
                <th scope="row" className="w-[34%] px-[14px] py-[10px] align-top font-extrabold text-[var(--color-primary)]">
                  {row.label}
                </th>
                <td className="px-[14px] py-[10px] text-[var(--color-text)]">{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-[8px] text-right text-[12.5px] font-semibold text-[var(--color-text-muted)]">
        {EXPLANATORY_DATA.updatedLabel}
      </p>
    </div>
  );
}
