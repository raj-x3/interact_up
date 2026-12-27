import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { SITE_LINKS } from '../data/site';

export function Footer() {
  return (
    <footer className="bg-[#0F172A] text-[#FAF8F4] border-t border-white/10">
      <div className="editorial-container py-16 lg:py-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-14 border-b border-white/10">
          <div className="md:col-span-5 space-y-4">
            <Link
              to="/"
              className="font-display text-2xl font-semibold tracking-[-0.03em] text-white inline-block"
            >
              InteractUp
            </Link>
            <p className="text-sm text-slate-300 leading-relaxed max-w-sm">
              Beyond Potential. A free global public speaking, leadership, and real-world project
              ecosystem built for students across every stream, working professionals, and early
              builders.
            </p>
            <p className="text-xs text-slate-400">
              Enquiries:{' '}
              <a
                href={`mailto:${SITE_LINKS.email}`}
                className="text-slate-200 underline underline-offset-4 hover:text-white"
              >
                {SITE_LINKS.email}
              </a>
              <span className="mx-2" aria-hidden="true">·</span>
              <a
                href={SITE_LINKS.whatsappDirect}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-200 underline underline-offset-4 hover:text-white"
              >
                WhatsApp +91 83838 48516
              </a>
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-medium text-slate-400">Platform</h3>
            <ul className="space-y-2.5 text-sm text-slate-200">
              <li>
                <Link to="/explore" className="hover:text-white transition-colors">
                  Explore Initiatives
                </Link>
              </li>
              <li>
                <Link to="/opportunities" className="hover:text-white transition-colors">
                  Opportunities
                </Link>
              </li>
              <li>
                <Link to="/field-lab" className="hover:text-white transition-colors">
                  Field Lab
                </Link>
              </li>
              <li>
                <Link to="/community" className="hover:text-white transition-colors">
                  Community
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-medium text-slate-400">Pathways</h3>
            <ul className="space-y-2.5 text-sm text-slate-200">
              <li>
                <Link to="/students" className="hover:text-white transition-colors">
                  For Students
                </Link>
              </li>
              <li>
                <Link to="/colleges" className="hover:text-white transition-colors">
                  For Colleges
                </Link>
              </li>
              <li>
                <Link to="/companies" className="hover:text-white transition-colors">
                  For Companies
                </Link>
              </li>
              <li>
                <Link to="/colleges#estimator" className="hover:text-white transition-colors">
                  Immersion Estimator
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-medium text-slate-400">Official Destinations</h3>
            <ul className="space-y-2.5 text-sm text-slate-200">
              <li>
                <a
                  href={SITE_LINKS.speakerBooth}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-white transition-colors"
                >
                  30-Second Speaker Booth
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={SITE_LINKS.immersionPage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-white transition-colors"
                >
                  University Immersion
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={SITE_LINKS.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-white transition-colors"
                >
                  LinkedIn
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={SITE_LINKS.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-white transition-colors"
                >
                  Instagram
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={SITE_LINKS.officialSite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-white transition-colors"
                >
                  interactup.in
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} InteractUp Community. Reimagined digital platform concept.</p>
          <p>
            Official site:{' '}
            <a
              href={SITE_LINKS.officialSite}
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-300 underline underline-offset-4 hover:text-white"
            >
              interactup.in
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
