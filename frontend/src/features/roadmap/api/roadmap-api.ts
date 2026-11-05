import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Roadmap, RoadmapItemStatus } from '../types';
import { SAMPLE_ROADMAP } from './sample-roadmap';

export const roadmapKeys = {
  mine: ['roadmap', 'me'] as const,
};

/**
 * TBD on Core (BE-1, module `competency`). Until `GET /students/me/roadmap` exists this returns
 * sample data and the screen shows a "Dữ liệu mẫu" notice. To wire it, replace the queryFn with
 * `apiClient<Roadmap>('/students/me/roadmap')` and set ROADMAP_API_READY to true.
 */
export const ROADMAP_API_READY = false;

export function useMyRoadmap() {
  return useQuery({
    queryKey: roadmapKeys.mine,
    queryFn: async (): Promise<Roadmap> => structuredClone(SAMPLE_ROADMAP),
    staleTime: Infinity,
  });
}

/** TBD: `PUT /students/me/roadmap/items/:id` { status }. Updates the cached sample until then. */
export function useUpdateRoadmapItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: number; status: RoadmapItemStatus }) => input,
    onSuccess: ({ id, status }) =>
      queryClient.setQueryData<Roadmap>(roadmapKeys.mine, (old) =>
        old && { ...old, items: old.items.map((item) => (item.id === id ? { ...item, status } : item)) },
      ),
  });
}
