import { publicDatabase } from '../lib/publicDatabase';

export interface AnalyticsEvent {
  eventId: string;
  eventType: 'page_view' | 'article_click' | 'project_click';
  contentId: string | null;
}

export function isMissingAnalytics(error: { code?: string }): boolean {
  return error.code === 'PGRST202' || error.code === '42883';
}

// The same per-event UUID is used for both attempts. A response lost after the
// database commit therefore cannot cause a second increment on retry.
export async function recordAnalyticsEvent(event: AnalyticsEvent): Promise<boolean> {
  if (!publicDatabase) return false;
  for (let attempt = 0; attempt < 2; attempt++) {
    let response;
    try {
      response = await publicDatabase.rpc('record_analytics_event', {
        p_event_id: event.eventId,
        p_event_type: event.eventType,
        p_content_id: event.contentId,
      });
    } catch (error) {
      if (attempt === 0) {
        await new Promise<void>(resolve => setTimeout(resolve, 250));
        continue;
      }
      throw error;
    }
    const { data, error, status } = response;
    if (!error) return data === true;
    if (isMissingAnalytics(error)) return false;
    if (attempt === 0 && (status === 0 || status >= 500 || !error.code)) {
      await new Promise<void>(resolve => setTimeout(resolve, 250));
      continue;
    }
    throw error;
  }
  return false;
}
