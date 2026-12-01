import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Button,
  Dialog,
  ErrorState,
  Select,
  TextArea,
  TextField,
  type SelectOption,
} from '../../components/ui';
import { useCreateSupportRequest } from './hooks';
import { validateCreateInput } from './validation';
import {
  LIMITS,
  PRIORITY_LABELS,
  type CreateSupportRequestInput,
  type FieldErrors,
  type RequestPriority,
  type SupportRequest,
} from './types';

const PRIORITY_OPTIONS: ReadonlyArray<SelectOption<RequestPriority>> = (
  Object.keys(PRIORITY_LABELS) as RequestPriority[]
).map((value) => ({ value, label: PRIORITY_LABELS[value] }));

const FIELD_ORDER: ReadonlyArray<keyof CreateSupportRequestInput> = [
  'title',
  'description',
  'priority',
];

export interface CreateRequestDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (request: SupportRequest) => void;
}

export function CreateRequestDialog({ open, onClose, onCreated }: CreateRequestDialogProps) {
  const mutation = useCreateSupportRequest();

  // While saving, Cancel, Escape and the backdrop do nothing, so the result is never lost
  // and the user cannot resubmit a duplicate.
  const close = () => {
    if (mutation.isPending) return;
    mutation.reset();
    onClose();
  };

  const handleCreated = (request: SupportRequest) => {
    mutation.reset();
    onCreated(request);
  };

  return (
    <Dialog open={open} title="New request" onClose={close}>
      {/* Rendered only while open, so every open starts with a fresh form. */}
      <CreateRequestForm mutation={mutation} onCancel={close} onCreated={handleCreated} />
    </Dialog>
  );
}

function CreateRequestForm({
  mutation,
  onCancel,
  onCreated,
}: {
  mutation: ReturnType<typeof useCreateSupportRequest>;
  onCancel: () => void;
  onCreated: (request: SupportRequest) => void;
}) {
  const [values, setValues] = useState<CreateSupportRequestInput>({
    title: '',
    description: '',
    priority: 'medium',
  });
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const [focusRequest, setFocusRequest] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  const serverFieldErrors = mutation.error?.fieldErrors;
  const errors: FieldErrors = serverFieldErrors ?? clientErrors;
  const generalError = mutation.error && !serverFieldErrors ? mutation.error.message : null;

  // Move focus to the first invalid field after each failed submit.
  useEffect(() => {
    if (focusRequest === 0) return;
    const first = FIELD_ORDER.find((field) => errors[field]);
    const control = first ? formRef.current?.elements.namedItem(first) : null;
    if (control instanceof HTMLElement) control.focus();
    // `errors` is read at the moment the focus request is made.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest]);

  const update = <K extends keyof CreateSupportRequestInput>(
    key: K,
    value: CreateSupportRequestInput[K],
  ) => setValues((current) => ({ ...current, [key]: value }));

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mutation.isPending) return;

    const input: CreateSupportRequestInput = {
      title: values.title.trim(),
      description: values.description.trim(),
      priority: values.priority,
    };
    const found = validateCreateInput(input);
    setClientErrors(found);
    mutation.reset();
    if (Object.keys(found).length > 0) {
      setFocusRequest((n) => n + 1);
      return;
    }
    mutation.mutate(input, {
      onSuccess: (request) => onCreated(request),
      onError: (error) => {
        if (error.fieldErrors) setFocusRequest((n) => n + 1);
      },
    });
  };

  return (
    <form ref={formRef} className="stack" noValidate onSubmit={handleSubmit}>
      <TextField
        label="Title"
        name="title"
        maxLength={LIMITS.titleMax}
        value={values.title}
        error={errors.title}
        onChange={(e) => update('title', e.target.value)}
      />
      <TextArea
        label="Description"
        name="description"
        rows={5}
        maxLength={LIMITS.descriptionMax}
        value={values.description}
        error={errors.description}
        onChange={(e) => update('description', e.target.value)}
      />
      <Select
        label="Priority"
        name="priority"
        options={PRIORITY_OPTIONS}
        value={values.priority}
        error={errors.priority}
        onChange={(value) => update('priority', value)}
      />
      {generalError && <ErrorState title="Could not create the request" message={generalError} />}
      <div className="row row--between">
        <Button variant="secondary" onClick={onCancel} disabled={mutation.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Creating…' : 'Create request'}
        </Button>
      </div>
    </form>
  );
}
