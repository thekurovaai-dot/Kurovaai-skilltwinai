import { Link } from 'react-router';
import { Mail } from 'lucide-react';
import { products, site } from '@/lib/site';
import { Logo } from './Logo';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function Linkedin({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7" />
    </svg>
  );
}

function Github({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} aria-hidden>
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

function Instagram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...stroke} aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.5 6.5h.01" />
    </svg>
  );
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3Zm-1.08 16.17h1.7L7.4 4.74H5.58l11.09 14.43Z" />
    </svg>
  );
}

export function Footer() {
  const socials = [
    { key: 'linkedin', href: site.social.linkedin, label: 'Kurova AI on LinkedIn', Icon: Linkedin },
    { key: 'x', href: site.social.x, label: 'Kurova AI on X', Icon: XIcon },
    { key: 'github', href: site.social.github, label: 'Kurova AI on GitHub', Icon: Github },
    { key: 'instagram', href: site.social.instagram, label: 'Kurova AI on Instagram', Icon: Instagram },
  ].filter((s) => s.href);

  const year = new Date().getFullYear();

  return (
    <footer className="relative z-10 border-t border-line bg-abyss/90 backdrop-blur-sm">
      <div className="container-k grid gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-5">
          <Logo />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-fog">
            Kurova AI builds intelligent products that change how people learn, work and grow.
          </p>
          {(socials.length > 0 || site.contactEmail) && (
            <ul className="mt-6 flex items-center gap-2" aria-label="Social links">
              {socials.map(({ key, href, label, Icon }) => (
                <li key={key}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="inline-flex size-10 items-center justify-center rounded-md border border-line text-fog transition-colors hover:border-line-strong hover:text-ink"
                  >
                    <Icon className="size-4" />
                  </a>
                </li>
              ))}
              {site.contactEmail && (
                <li>
                  <a
                    href={`mailto:${site.contactEmail}`}
                    aria-label={`Email ${site.contactEmail}`}
                    className="inline-flex size-10 items-center justify-center rounded-md border border-line text-fog transition-colors hover:border-line-strong hover:text-ink"
                  >
                    <Mail className="size-4" />
                  </a>
                </li>
              )}
            </ul>
          )}
        </div>

        <nav className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7" aria-label="Footer">
          <div>
            <h2 className="text-sm font-semibold text-ink">Products</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {products.map((p) => (
                <li key={p.slug}>
                  <Link to={p.href} className="text-fog hover:text-ink">
                    {p.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/skilltwin/signin" className="text-fog hover:text-ink">
                  SkillTwin sign in
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-ink">Company</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <Link to="/#about" className="text-fog hover:text-ink">About</Link>
              </li>
              <li>
                <Link to="/#technology" className="text-fog hover:text-ink">Technology</Link>
              </li>
              <li>
                <Link to="/#vision" className="text-fog hover:text-ink">Vision</Link>
              </li>
              <li>
                <Link to="/#team" className="text-fog hover:text-ink">Team</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-ink">Contact</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <Link to="/#contact" className="text-fog hover:text-ink">Send a message</Link>
              </li>
              {site.contactEmail && (
                <li>
                  <a href={`mailto:${site.contactEmail}`} className="break-all text-fog hover:text-ink">
                    {site.contactEmail}
                  </a>
                </li>
              )}
              <li>
                <Link to="/privacy" className="text-fog hover:text-ink">Privacy Policy</Link>
              </li>
              <li>
                <Link to="/terms" className="text-fog hover:text-ink">Terms of Service</Link>
              </li>
              <li>
                <Link to="/refunds" className="text-fog hover:text-ink">Cancellation &amp; Refunds</Link>
              </li>
            </ul>
          </div>
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="container-k flex flex-col gap-2 py-6 text-xs text-mist sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} Kurova AI. All rights reserved.</p>
          <p>SkillTwin AI is a product of Kurova AI.</p>
        </div>
      </div>
    </footer>
  );
}
