import { Badge } from '../AdminUi';
import { label } from '../crm/shared';

const StatusBadge = ({ status }) => (
    <Badge value={status === 'draft' ? 'draft' : status === 'cancelled' || status === 'rejected' ? 'closed' : 'active'} label={label(status)} />
);

export default StatusBadge;
