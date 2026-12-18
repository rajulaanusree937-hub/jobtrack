import { STATUS_LABEL } from '../utils/constants';

export default function StatusBadge({ status }) {
  return <span className={`badge status-${status}`}>{STATUS_LABEL[status] || status}</span>;
}
