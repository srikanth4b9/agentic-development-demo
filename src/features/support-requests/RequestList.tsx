import { Badge, Card } from '../../components/ui';
import { formatCreatedAt, PRIORITY_TONES, STATUS_TONES } from './presentation';
import { PRIORITY_LABELS, STATUS_LABELS, type SupportRequest } from './types';

export function RequestList({ items }: { items: SupportRequest[] }) {
  return (
    <ul className="list-reset stack" aria-label="Support requests">
      {items.map((request) => (
        <RequestCard key={request.id} request={request} />
      ))}
    </ul>
  );
}

function RequestCard({ request }: { request: SupportRequest }) {
  return (
    <Card as="li" padding="sm">
      <article className="stack stack--sm">
        <div className="row row--between">
          <h2 className="text-md">{request.title}</h2>
          <div className="row">
            <Badge tone={PRIORITY_TONES[request.priority]}>
              <span className="visually-hidden">Priority: </span>
              {PRIORITY_LABELS[request.priority]}
            </Badge>
            <Badge tone={STATUS_TONES[request.status]}>
              <span className="visually-hidden">Status: </span>
              {STATUS_LABELS[request.status]}
            </Badge>
          </div>
        </div>
        <p className="row text-muted text-sm">
          <span>{request.id}</span>
          <span>{request.requester}</span>
          <time dateTime={request.createdAt}>{formatCreatedAt(request.createdAt)}</time>
        </p>
      </article>
    </Card>
  );
}
