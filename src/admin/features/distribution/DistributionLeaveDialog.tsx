import { AdminConfirmDialog } from '../../components/AdminConfirmDialog';

interface Props {
  stay: () => void;
  leave: () => void;
  isDirty: boolean;
  saving: boolean;
}

export function DistributionLeaveDialog({ stay, leave, isDirty, saving }: Props) {
  let message = '保存已完成。可以继续编辑或离开。';
  if (saving) message = '保存正在进行。离开后，已提交的请求仍可能完成。';
  else if (isDirty) message = '离开将丢失未保存的修改。';

  return <AdminConfirmDialog title="离开编辑器？" message={message}
    cancelLabel="继续编辑" confirmLabel="确认离开" onCancel={stay} onConfirm={leave} />;
}
