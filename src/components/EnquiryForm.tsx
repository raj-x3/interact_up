import { useState, type FormEvent } from 'react';
import { Check, ExternalLink } from 'lucide-react';
import { SITE_LINKS } from '../data/site';
import {
  type EnquiryFormErrors,
  type EnquiryFormValues,
  validateEnquiryForm,
} from '../utils/logic';

interface EnquiryFormProps {
  idPrefix: string;
  enquiryType: 'college' | 'corporate';
  heading: string;
  subheading: string;
  orgLabel: string;
  detailsPlaceholder: string;
  prefillCohortNote?: string;
}

export function EnquiryForm({
  idPrefix,
  enquiryType,
  heading,
  subheading,
  orgLabel,
  detailsPlaceholder,
  prefillCohortNote,
}: EnquiryFormProps) {
  const [values, setValues] = useState<EnquiryFormValues>({
    organization: '',
    contactName: '',
    email: '',
    phone: '',
    details: prefillCohortNote || '',
  });
  const [errors, setErrors] = useState<EnquiryFormErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors = validateEnquiryForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setSubmitted(true);
  };

  const whatsappMessage = encodeURIComponent(
    [
      `Hello InteractUp Team (${enquiryType === 'college' ? 'Institutional Enquiry' : 'Corporate Enquiry'})`,
      `Organization: ${values.organization.trim()}`,
      `Contact: ${values.contactName.trim()}`,
      `Email: ${values.email.trim()}`,
      values.phone.trim() ? `Phone: ${values.phone.trim()}` : '',
      prefillCohortNote ? `Estimator Reference: ${prefillCohortNote}` : '',
      `Brief: ${values.details.trim()}`,
    ]
      .filter(Boolean)
      .join('\n')
  );

  const mailtoHref = `mailto:${SITE_LINKS.email}?subject=${encodeURIComponent(
    `${enquiryType === 'college' ? 'College Partnership' : 'Corporate Collaboration'} — ${values.organization.trim()}`
  )}&body=${whatsappMessage}`;

  if (submitted) {
    return (
      <div className="bg-[#F3EFE8] border border-[#E2DDD3] rounded-sm p-8 space-y-5">
        <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#1D4ED8]">
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>Enquiry brief prepared</span>
        </div>
        <h3 className="font-display text-2xl font-semibold text-[#0F172A]">
          Ready to send to InteractUp.
        </h3>
        <p className="text-sm text-[#334155] leading-relaxed max-w-xl">
          Because this website runs without a private backend inbox, send your validated brief
          directly to InteractUp’s official WhatsApp or email channel below so the team receives it
          immediately.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <a
            href={`${SITE_LINKS.whatsappDirect}?text=${whatsappMessage}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm transition-colors"
          >
            Send via Official WhatsApp
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
          <a
            href={mailtoHref}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0F172A] border border-[#0F172A]/25 hover:border-[#0F172A] rounded-sm transition-colors"
          >
            Open Email Draft ({SITE_LINKS.email})
          </a>
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="px-4 py-2.5 text-sm font-medium text-[#5C6677] hover:text-[#0F172A] cursor-pointer"
          >
            Edit brief
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <div>
        <h3 className="font-display text-2xl lg:text-3xl font-semibold tracking-[-0.02em] text-[#0F172A]">
          {heading}
        </h3>
        <p className="text-sm text-[#5C6677] mt-2 leading-relaxed max-w-xl">{subheading}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label
            htmlFor={`${idPrefix}-org`}
            className="block text-xs font-medium text-[#334155] mb-1.5"
          >
            {orgLabel} <span className="text-[#C2410C]">*</span>
          </label>
          <input
            id={`${idPrefix}-org`}
            type="text"
            value={values.organization}
            onChange={(e) => setValues({ ...values, organization: e.target.value })}
            aria-invalid={Boolean(errors.organization)}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2DDD3] focus:border-[#1D4ED8] rounded-sm text-[#0F172A]"
            placeholder={enquiryType === 'college' ? 'e.g. St. Xavier’s College' : 'e.g. Meridian Retail'}
          />
          {errors.organization && (
            <p className="text-xs text-[#C2410C] mt-1">{errors.organization}</p>
          )}
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-name`}
            className="block text-xs font-medium text-[#334155] mb-1.5"
          >
            Contact Name <span className="text-[#C2410C]">*</span>
          </label>
          <input
            id={`${idPrefix}-name`}
            type="text"
            value={values.contactName}
            onChange={(e) => setValues({ ...values, contactName: e.target.value })}
            aria-invalid={Boolean(errors.contactName)}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2DDD3] focus:border-[#1D4ED8] rounded-sm text-[#0F172A]"
            placeholder="Your full name"
          />
          {errors.contactName && (
            <p className="text-xs text-[#C2410C] mt-1">{errors.contactName}</p>
          )}
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-email`}
            className="block text-xs font-medium text-[#334155] mb-1.5"
          >
            Official Email <span className="text-[#C2410C]">*</span>
          </label>
          <input
            id={`${idPrefix}-email`}
            type="email"
            value={values.email}
            onChange={(e) => setValues({ ...values, email: e.target.value })}
            aria-invalid={Boolean(errors.email)}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2DDD3] focus:border-[#1D4ED8] rounded-sm text-[#0F172A]"
            placeholder="name@organization.org"
          />
          {errors.email && <p className="text-xs text-[#C2410C] mt-1">{errors.email}</p>}
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-phone`}
            className="block text-xs font-medium text-[#334155] mb-1.5"
          >
            Phone / WhatsApp (Optional)
          </label>
          <input
            id={`${idPrefix}-phone`}
            type="tel"
            value={values.phone}
            onChange={(e) => setValues({ ...values, phone: e.target.value })}
            aria-invalid={Boolean(errors.phone)}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2DDD3] focus:border-[#1D4ED8] rounded-sm text-[#0F172A]"
            placeholder="+91 98765 43210"
          />
          {errors.phone && <p className="text-xs text-[#C2410C] mt-1">{errors.phone}</p>}
        </div>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-details`}
          className="block text-xs font-medium text-[#334155] mb-1.5"
        >
          Programme or Project Brief <span className="text-[#C2410C]">*</span>
        </label>
        <textarea
          id={`${idPrefix}-details`}
          rows={4}
          value={values.details}
          onChange={(e) => setValues({ ...values, details: e.target.value })}
          aria-invalid={Boolean(errors.details)}
          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2DDD3] focus:border-[#1D4ED8] rounded-sm text-[#0F172A]"
          placeholder={detailsPlaceholder}
        />
        {errors.details && <p className="text-xs text-[#C2410C] mt-1">{errors.details}</p>}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <button
          type="submit"
          className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-sm transition-colors cursor-pointer whitespace-nowrap"
        >
          Prepare Official Enquiry
        </button>
        <p className="text-xs text-[#5C6677]">
          Validates locally and opens WhatsApp or email draft to {SITE_LINKS.email}.
        </p>
      </div>
    </form>
  );
}
