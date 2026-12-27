import { useState } from 'react';
import { AdminConfirmDialog, type Confirmation } from '../components/AdminConfirmDialog';

/** A single prompt for a whole collection, independent of animated or paginated rows. */
export function useAdminConfirmation() {
  const [question, setQuestion] = useState<Confirmation | null>(null);
  const dialog = question && <AdminConfirmDialog {...question}
    onCancel={() => setQuestion(null)}
    onConfirm={() => {
      setQuestion(null);
      question.onConfirm();
    }}
  />;
  return { ask: setQuestion, dialog };
}
