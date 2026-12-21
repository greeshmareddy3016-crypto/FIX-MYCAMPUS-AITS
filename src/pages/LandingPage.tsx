import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ExternalLink,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '@/src/components/Layout';
import { SafeImage } from '@/src/components/UiPrimitives';
import { APP_INFO, CAMPUS_IMAGES, DEFAULT_GENERIC_CATEGORIES } from '@/src/lib/constants';
import { useAuth } from '@/src/context/AuthContext';

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Submit a report',
    description:
      'Describe the issue, specify the campus location, attach optional photographs, and receive a unique ticket identifier.',
  },
  {
    number: '02',
    title: 'Review and assignment',
    description:
      'Authorized administrators review the priority, check for related reports, and assign the ticket to the right team.',
  },
  {
    number: '03',
    title: 'Tracked resolution',
    description:
      'Assigned staff record work updates, add resolution notes, and attach after-repair evidence when work finishes.',
  },
  {
    number: '04',
    title: 'Reporter verification',
    description:
      'The original reporter confirms the fix to close the ticket or requests reopening with a clear reason if unresolved.',
  },
];

export function LandingPage() {
  const { user } = useAuth();

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="relative bg-slate-950 text-white overflow-hidden">
        <div className="relative min-h-[520px] lg:min-h-[580px] flex items-end">
          <SafeImage
            src={CAMPUS_IMAGES.aerialHero.src}
            alt={CAMPUS_IMAGES.aerialHero.alt}
            fallbackTitle="AITS Kadapa Main Campus"
            loading="eager"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-slate-950/35"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
            <p className="text-xs sm:text-sm font-medium text-blue-200 mb-3">
              {APP_INFO.institution}
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white max-w-3xl leading-[1.1]">
              Report campus issues, follow every update, and verify every fix.
            </h1>
            <p className="text-base sm:text-lg text-slate-200 max-w-2xl mt-5 leading-relaxed">
              Fix My Campus gives students, faculty, and staff one accountable workflow to log
              maintenance concerns and route sensitive grievances through restricted channels.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={user ? '/report' : '/auth?next=/report'}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-white rounded-lg hover:bg-blue-50 transition-colors whitespace-nowrap"
              >
                Report an Issue
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to={user ? '/complaints' : '/auth?next=/complaints'}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/25 rounded-lg transition-colors whitespace-nowrap"
              >
                Track a Complaint
              </Link>
            </div>

            <p className="text-xs text-slate-300 mt-6">
              {APP_INFO.campusAddress} · Official photo source: aitskadapa.ac.in
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="max-w-2xl mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Accountable from submission to closure
          </h2>
          <p className="text-base text-slate-600 mt-3 leading-relaxed">
            Every ticket records an immutable timeline of status transitions, assignments, and
            reporter confirmation. No report is silently closed or discarded.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {WORKFLOW_STEPS.map((step) => (
            <div key={step.number} className="pt-5 border-t border-slate-300">
              <span className="font-mono text-xs font-semibold text-blue-900 tabular-nums">
                {step.number}
              </span>
              <h3 className="text-base font-semibold text-slate-900 mt-2">{step.title}</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Operational vs Confidential Separation */}
      <section id="privacy" className="bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
            <div className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-900 flex items-center justify-center mb-5">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900">
                  Operational campus issues
                </h3>
                <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                  Maintenance, electrical, classroom, laboratory, water, Wi-Fi, cleanliness, and
                  infrastructure reports are tracked by authorized staff and administrators. An
                  anonymized summary appears on the campus operational board only when an
                  administrator explicitly approves it — never exposing reporter names, emails, or
                  private attachments.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500">
                Access enforced via role-scoped Firestore and Storage Security Rules
              </div>
            </div>

            <div className="bg-slate-900 text-white rounded-xl p-8 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-white/10 text-amber-300 flex items-center justify-center mb-5">
                  <Lock className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-semibold text-white">
                  Restricted confidential grievances
                </h3>
                <p className="text-sm text-slate-300 mt-3 leading-relaxed">
                  Concerns involving faculty conduct, harassment, discrimination, ragging, or
                  personal safety must never appear in operational feeds, analytics, or ordinary
                  admin queues. Restricted reports are visible only to the reporter and explicitly
                  authorized grievance officers, and AI processing is disabled on them.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-400">
                  Not a replacement for statutory institutional channels
                </span>
                <a
                  href={APP_INFO.officialGrievanceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-white underline underline-offset-2 hover:text-blue-200 whitespace-nowrap"
                >
                  AITS Official Grievance Portal
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Generic Categories Overview */}
      <section id="categories" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Reporting categories
            </h2>
            <p className="text-base text-slate-600 mt-2 leading-relaxed">
              Standard generic categories help route reports consistently. Administrators can add,
              rename, or disable categories once the platform is configured.
            </p>
          </div>
          <p className="text-xs text-slate-500">
            Generic operational list · not official AITS departments
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6">
          {DEFAULT_GENERIC_CATEGORIES.map((category) => (
            <div key={category.id} className="pb-5 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">{category.name}</h3>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                {category.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Verified Campus Imagery */}
      <section id="campus" className="bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Intended campus: AITS Kadapa
            </h2>
            <p className="text-base text-slate-600 mt-2 leading-relaxed">
              Designed exclusively for the Kadapa campus at Utukur (Post), Chinthakomma Dinne (V&M).
              All campus photographs are sourced from the official AITS Kadapa domain.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <figure className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <SafeImage
                src={CAMPUS_IMAGES.students.src}
                alt={CAMPUS_IMAGES.students.alt}
                fallbackTitle="AITS Kadapa Students"
                className="w-full h-48 object-cover object-top"
              />
              <figcaption className="p-4 text-xs text-slate-600">
                Students on campus at AITS Kadapa · Source: aitskadapa.ac.in
              </figcaption>
            </figure>

            <figure className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <SafeImage
                src={CAMPUS_IMAGES.seminarHall.src}
                alt={CAMPUS_IMAGES.seminarHall.alt}
                fallbackTitle="AITS Kadapa Seminar Hall"
                className="w-full h-48 object-cover object-center"
              />
              <figcaption className="p-4 text-xs text-slate-600">
                Seminar and lecture hall interior · Source: aitskadapa.ac.in/gallery
              </figcaption>
            </figure>

            <figure className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <SafeImage
                src={CAMPUS_IMAGES.grounds.src}
                alt={CAMPUS_IMAGES.grounds.alt}
                fallbackTitle="AITS Kadapa Campus Grounds"
                className="w-full h-48 object-cover object-top"
              />
              <figcaption className="p-4 text-xs text-slate-600">
                Outdoor campus grounds and court · Source: aitskadapa.ac.in
              </figcaption>
            </figure>
          </div>

          <div className="mt-10 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">
                Notice an issue on campus?
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Sign in with your account to submit a report or track your existing tickets.
              </p>
            </div>
            <Link
              to={user ? '/report' : '/auth?next=/report'}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Report an Issue' : 'Sign In to Report'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
