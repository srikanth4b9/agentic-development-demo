import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '../../services/http';
import { createRequest, listRequests } from './api';
import type {
  CreateSupportRequestInput,
  SupportRequest,
  SupportRequestFilters,
  SupportRequestListResponse,
} from './types';

export const supportRequestKeys = {
  all: ['support-requests'] as const,
  list: (filters: SupportRequestFilters) => ['support-requests', 'list', filters] as const,
};

/** Requests matching the filters. Keeps the previous result on screen while new filters load. */
export function useSupportRequests(filters: SupportRequestFilters) {
  return useQuery<SupportRequestListResponse, ApiError>({
    queryKey: supportRequestKeys.list(filters),
    queryFn: () => listRequests(filters),
    placeholderData: keepPreviousData,
  });
}

/** Creates a request, then refetches every support request list. */
export function useCreateSupportRequest() {
  const queryClient = useQueryClient();
  return useMutation<SupportRequest, ApiError, CreateSupportRequestInput>({
    mutationFn: createRequest,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: supportRequestKeys.all }),
  });
}
