import { useEffect, useRef, useState } from 'react';
import { Button, EmptyState, ErrorState, LoadingState } from '../../components/ui';
import { CreateRequestDialog } from './CreateRequestDialog';
import { useSupportRequests } from './hooks';
import { RequestFilters } from './RequestFilters';
import { RequestList } from './RequestList';
import { StatsSummary } from './StatsSummary';
import { useDebouncedValue } from './useDebouncedValue';
import type { StatusFilter, SupportRequest } from './types';

export function SupportRequestDashboard() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [focusHeaderRequest, setFocusHeaderRequest] = useState(0);
  const headerRef = useRef<HTMLElement>(null);

  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const query = useSupportRequests({ search: debouncedSearch, status });
  const hasFilters = debouncedSearch !== '' || status !== 'all';

  const openDialog = () => {
    setAnnouncement('');
    setDialogOpen(true);
  };

  const handleCreated = (request: SupportRequest) => {
    setDialogOpen(false);
    setAnnouncement(`Request ${request.id} created`);
    setFocusHeaderRequest((n) => n + 1);
  };

  // After a create, focus the header "New request" button. The empty-state button that may
  // have opened the dialog disappears once the list refetches. Runs after Dialog's own
  // focus-return cleanup, so it wins.
  useEffect(() => {
    if (focusHeaderRequest === 0) return;
    headerRef.current?.querySelector('button')?.focus();
  }, [focusHeaderRequest]);

  const clearFilters = () => {
    setSearch('');
    setStatus('all');
  };

  const count = query.data?.items.length;
  const countText = query.isFetching
    ? 'Loading requests…'
    : count === undefined
      ? ''
      : `${count} ${count === 1 ? 'request' : 'requests'}`;

  return (
    <div className="stack">
      <header ref={headerRef} className="row row--between">
        <h1 className="page-title">Support Requests</h1>
        <Button onClick={openDialog}>New request</Button>
      </header>

      <StatsSummary stats={query.data?.stats} />

      <RequestFilters
        search={search}
        onSearchChange={setSearch}
        status={status}
        onStatusChange={setStatus}
      />

      {renderBody()}

      <p role="status" className="visually-hidden">
        {announcement && <span>{announcement}. </span>}
        <span>{countText}</span>
      </p>

      <CreateRequestDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onCreated={handleCreated}
      />
    </div>
  );

  function renderBody() {
    if (query.isPending) return <LoadingState label="Loading requests…" />;
    if (query.isError) {
      return (
        <ErrorState
          title="Could not load requests"
          message={query.error.message}
          action={
            <Button variant="secondary" onClick={() => void query.refetch()}>
              Try again
            </Button>
          }
        />
      );
    }
    if (query.data.items.length > 0) return <RequestList items={query.data.items} />;
    if (hasFilters) {
      return (
        <EmptyState
          title="No requests match"
          description="Try a different search or status."
          action={
            <Button variant="secondary" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      );
    }
    return (
      <EmptyState
        title="No support requests yet"
        description="New requests will appear here."
        action={<Button onClick={openDialog}>New request</Button>}
      />
    );
  }
}
