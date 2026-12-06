import { team } from '@/lib/site';
import { initials } from '@/lib/utils';
import { SplitWords } from '@/components/ui/SplitWords';

/** Deterministic orbit angle per person so each monogram is distinct. */
function hash(str: string) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

function Monogram({ name }: { name: string }) {
  const h = hash(name);
  const tilt = (h % 120) - 60;
  const sat = (h >> 3) % 360;
  const rad = (sat * Math.PI) / 180;
  return (
    <svg viewBox="0 0 120 120" className="size-full" aria-hidden>
      <circle cx="60" cy="60" r="56" fill="#111319" stroke="rgb(255 255 255 / 0.08)" />
      <ellipse cx="60" cy="60" rx="54" ry="18" fill="none" stroke="#A78BFA" strokeOpacity="0.45" transform={`rotate(${tilt} 60 60)`} />
      <circle
        cx={60 + Math.cos(rad) * 54 * Math.cos((tilt * Math.PI) / 180) - Math.sin(rad) * 18 * Math.sin((tilt * Math.PI) / 180)}
        cy={60 + Math.cos(rad) * 54 * Math.sin((tilt * Math.PI) / 180) + Math.sin(rad) * 18 * Math.cos((tilt * Math.PI) / 180)}
        r="3.5"
        fill="#F2A65A"
      />
      <text x="60" y="69" textAnchor="middle" className="fill-white font-display text-[28px] font-semibold tracking-tight">
        {initials(name)}
      </text>
    </svg>
  );
}

export function Team() {
  return (
    <section id="team" data-stage="5" className="relative py-28 md:py-36">
      <div className="container-k">
        <h2 data-split className="max-w-3xl font-display text-[clamp(2.2rem,5vw,4rem)] font-medium leading-[1.02] tracking-[-0.03em]">
          <SplitWords text="The people building Kurova" />
        </h2>

        <ul className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" data-reveal-group>
          {team.map((person) => (
            <li key={person.name} className="group rounded-lg border border-line bg-surface/70 p-6 backdrop-blur-sm transition-colors hover:border-line-strong">
              <div className="size-24 transition-transform duration-500 ease-out group-hover:rotate-[8deg] motion-reduce:transition-none">
                <Monogram name={person.name} />
              </div>
              <h3 className="mt-8 font-display text-2xl font-medium tracking-[-0.02em]">{person.name}</h3>
              <p className="mt-1 text-fog">{person.role}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
