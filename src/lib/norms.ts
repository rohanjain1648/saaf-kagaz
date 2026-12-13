/**
 * What is usual or lawful in Indian home rentals, written by hand.
 *
 * The model may only pick an id from this list. It never writes the legal text,
 * so it cannot invent a section number. Sections of the Model Tenancy Act were
 * read in the published Act, not recalled from memory.
 *
 * The Model Tenancy Act is a template. It binds a landlord only where the state
 * has adopted it, so the app always says so next to these references.
 */
export type Norm = {
  id: string;
  /** Tells the model when the norm applies. */
  appliesTo: string;
  /** Shown to the reader, translated with the rest of the interface. */
  usual: string;
  source: string;
  url: string;
  /** True when the rule comes from the Model Tenancy Act. */
  model?: boolean;
};

const MTA = 'https://prsindia.org/billtrack/the-model-tenancy-act-2021';
const REGISTRATION = 'https://www.indiacode.nic.in/handle/123456789/2190';
const CONTRACT = 'https://lakshmisri.com/insights/articles/rent-lease-agreements-enforceability-of-lock-in-period';

export const NORMS = [
  {
    id: 'deposit-cap',
    appliesTo: 'security deposit larger than two months of rent',
    usual: 'A deposit for a home should be at most 2 months of rent.',
    source: 'Model Tenancy Act 2021, section 11(1)',
    url: MTA,
    model: true,
  },
  {
    id: 'deposit-refund',
    appliesTo: 'deposit returned later than the day the tenant hands the house back',
    usual: 'The deposit should come back on the day you hand over the empty house, after fair deductions.',
    source: 'Model Tenancy Act 2021, section 11(2)',
    url: MTA,
    model: true,
  },
  {
    id: 'penalty',
    appliesTo: 'fixed penalty or losing the whole deposit for leaving early, breaking a rule or paying late',
    usual: 'A court can reduce a fixed penalty to a reasonable amount, whatever the agreement says.',
    source: 'Indian Contract Act 1872, section 74',
    url: CONTRACT,
  },
  {
    id: 'entry-notice',
    appliesTo: 'landlord may enter without notice or with less than 24 hours of notice',
    usual: 'The landlord should tell you in writing at least 24 hours before coming in.',
    source: 'Model Tenancy Act 2021, section 17',
    url: MTA,
    model: true,
  },
  {
    id: 'essential-services',
    appliesTo: 'landlord may cut water, electricity or another essential service',
    usual: 'A landlord should not cut water, electricity or other essential services for any reason.',
    source: 'Model Tenancy Act 2021, section 20',
    url: MTA,
    model: true,
  },
  {
    id: 'rent-increase',
    appliesTo: 'landlord may raise the rent whenever they like or by any amount',
    usual: 'Rent should change only as the agreement sets out, so the amount and the date should be written down.',
    source: 'Model Tenancy Act 2021, section 9',
    url: MTA,
    model: true,
  },
  {
    id: 'repairs',
    appliesTo: 'tenant must pay for structural repairs, painting walls, plumbing pipes or main wiring',
    usual: 'Unless both sides agree otherwise, the landlord pays for structural repairs, whitewashing, pipes and wiring.',
    source: 'Model Tenancy Act 2021, Second Schedule, Part A',
    url: MTA,
    model: true,
  },
  {
    id: 'overstay',
    appliesTo: 'charge for staying after the agreement ends that is more than double the rent',
    usual: 'The charge for staying on is twice the rent for the first 2 months, then four times the rent.',
    source: 'Model Tenancy Act 2021, section 23',
    url: MTA,
    model: true,
  },
  {
    id: 'registration',
    appliesTo: 'agreement for more than one year with no mention of registration',
    usual: 'A lease for more than one year must be registered.',
    source: 'Registration Act 1908, section 17(1)(d)',
    url: REGISTRATION,
  },
] as const satisfies readonly Norm[];

export type NormId = (typeof NORMS)[number]['id'];
export const NORM_IDS = NORMS.map((n) => n.id) as [NormId, ...NormId[]];
export const norm = (id: string | null | undefined): Norm | undefined => NORMS.find((n) => n.id === id);
