import { AlertCircle, CheckCircle } from 'lucide-react';
import type { AdminFeedbackMessage } from '../lib/feedback';
import { AdminMotionGroup } from './AdminMotionGroup';

export function AdminFeedback({ feedback }: { feedback: AdminFeedbackMessage | null }) {
  return <AdminMotionGroup>
    {feedback && <div key={feedback.type} className={`admin-alert admin-alert-${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>
      {feedback.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
      <div>{feedback.message}</div>
    </div>}
  </AdminMotionGroup>;
}
