import { useId, useState } from 'react';
import { MotionDialog } from '../../components/MotionDialog';

export interface Confirmation {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

export function AdminConfirmDialog({
  title, message, confirmLabel, cancelLabel = '取消', destructive, onConfirm, onCancel,
}: Confirmation & { onCancel: () => void }) {
  const id = useId();
  const [decision, setDecision] = useState<'confirm' | 'cancel' | null>(null);
  const cancel = () => setDecision(current => current ?? 'cancel');

  return <MotionDialog
    open={decision === null}
    className="admin-card admin-confirm-dialog"
    labelledBy={id}
    describedBy={id + '-message'}
    onDismiss={cancel}
    onExited={decision === 'confirm' ? onConfirm : onCancel}
  >
    <h2 className="admin-card-title" id={id}>{title}</h2>
    <p className="admin-card-description" id={id + '-message'}>{message}</p>
    <div className="admin-confirm-actions">
      <button type="button" autoFocus className="admin-btn admin-btn-secondary" onClick={cancel}>{cancelLabel}</button>
      <button type="button" className={`admin-btn ${destructive ? 'admin-btn-danger' : 'admin-btn-primary'}`}
        onClick={() => setDecision(current => current ?? 'confirm')}>{confirmLabel}</button>
    </div>
  </MotionDialog>;
}
