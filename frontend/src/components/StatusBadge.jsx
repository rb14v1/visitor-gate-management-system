const STATUS_LABELS = {
  pending_approval: 'Pending Approval',
  approved: 'Approved',
  checked_in: 'Checked In',
  checked_out: 'Checked Out',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
};

export default function StatusBadge({ status, overstay = false }) {
  if (overstay) {
    return <span className="badge badge-danger">Overstay</span>;
  }
  const label = STATUS_LABELS[status] || status;
  return <span className={`badge badge-${status}`}>{label}</span>;
}
