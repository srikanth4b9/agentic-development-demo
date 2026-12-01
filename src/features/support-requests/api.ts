import { getJson, postJson } from '../../services/http';
import type {
  CreateSupportRequestInput,
  SupportRequest,
  SupportRequestFilters,
  SupportRequestListResponse,
} from './types';

const REQUESTS_PATH = '/api/requests';

export function listRequests(filters: SupportRequestFilters): Promise<SupportRequestListResponse> {
  return getJson<SupportRequestListResponse>(REQUESTS_PATH, {
    search: filters.search,
    status: filters.status,
  });
}

export function createRequest(input: CreateSupportRequestInput): Promise<SupportRequest> {
  return postJson<SupportRequest>(REQUESTS_PATH, input);
}
