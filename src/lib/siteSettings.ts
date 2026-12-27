import { PROFILE, ABOUT_DATA, CONTACT_DATA, CONTACT_PROFILE_DEFAULTS } from '../data/portfolioData';
import type { SiteSettingsRecord } from '../types/database';

export function fallbackSettings(): SiteSettingsRecord {
  return {
    id: 'default',
    site_intro: PROFILE.siteIntro,
    currently: PROFILE.currently,
    based_in: PROFILE.basedIn,
    contact: CONTACT_DATA,
    about: ABOUT_DATA,
    updated_at: new Date().toISOString(),
  };
}

// JSON columns may contain empty objects on existing installations.
export function normalizeSiteSettings(data: SiteSettingsRecord): SiteSettingsRecord {
  return {
    ...data,
    currently: { text: '', building: '', learning: '', exploring: '', date: '', ...(data.currently as Partial<SiteSettingsRecord['currently']>) },
    // Existing settings predate these profiles. Explicitly cleared links stay hidden.
    contact: { email: '', github: '', bilibili: '', ...CONTACT_PROFILE_DEFAULTS, ...(data.contact as Partial<SiteSettingsRecord['contact']>) },
    about: { greeting: '', role: '', bio: '', location: '', ...(data.about as Partial<SiteSettingsRecord['about']>),
      whatIDo: data.about?.whatIDo || [], techStack: data.about?.techStack || [],
      now: data.about?.now || [], path: data.about?.path || [] },
  };
}
