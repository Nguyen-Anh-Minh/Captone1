/** Shapes of GET/PUT /companies/me (Core companies). */

export type CompanyVerification = 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface Company {
  id: string;
  ownerUserId: string;
  name: string;
  industry: string | null;
  sizeRange: string | null;
  location: string | null;
  website: string | null;
  description: string | null;
  verificationStatus: CompanyVerification;
  /** Admin suspension (jobs closed, posting blocked) and request for more information (cleared when the profile is saved). */
  suspendedAt?: string | null;
  suspensionReason?: string | null;
  infoRequestedAt?: string | null;
  infoRequestNote?: string | null;
}

export interface CompanyInput {
  name: string;
  industry?: string;
  sizeRange?: string;
  location?: string;
  website?: string;
  description?: string;
}

export const SIZE_RANGES = ['1-10', '11-50', '51-200', '201-500', '500+'] as const;
