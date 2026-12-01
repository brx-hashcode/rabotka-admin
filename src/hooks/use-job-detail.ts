import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  getJobOfferById,
  updateJobOffer,
  updateJobOfferStatus,
  completeJobOffer,
  deleteJobOffer,
  bulkRestoreJobOffers,
  type AdminJobOfferDetailResponse,
  type AdminUpdateJobOfferParams,
} from "#/lib/api/jobs-controller";
import { friendlyError } from "#/lib/api/friendly-error";

export function useJobDetail(jobId: string) {
  const queryClient = useQueryClient();
  const queryKey = ["admin", "job-offers", jobId];
  // The list is cached under "jobs", this page under "job-offers": a change
  // here must refresh both.
  const invalidateJobs = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "jobs"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "job-offers"] }),
    ]);

  const query = useQuery<AdminJobOfferDetailResponse>({
    queryKey,
    queryFn: () => getJobOfferById(jobId),
    enabled: !!jobId,
  });

  const updateMutation = useMutation({
    mutationFn: (data: AdminUpdateJobOfferParams) =>
      updateJobOffer(jobId, data),
    onSuccess: (data) => {
      queryClient.setQueryData<AdminJobOfferDetailResponse>(queryKey, data);
      toast.success("Job offer updated successfully");
    },
    onError: () => {
      toast.error("Failed to update job offer");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteJobOffer(jobId),
    onSuccess: () => {
      invalidateJobs();
      toast.success("Job offer deleted successfully");
    },
    onError: (error) => {
      toast.error(friendlyError(error, "Couldn't update this job. Try again."));
    },
  });

  // Brings back the offer and the applications deleted with it.
  const restoreMutation = useMutation({
    mutationFn: () => bulkRestoreJobOffers([jobId]),
    onSuccess: () => {
      invalidateJobs();
      toast.success("Job offer restored");
    },
    onError: (error) => {
      toast.error(friendlyError(error, "Couldn't restore this job. Try again."));
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: (status: string) => updateJobOfferStatus(jobId, status),
    // The status route answers with a list item (no applications), so it must
    // not replace the detail in the cache: refetch instead.
    onSuccess: () => {
      invalidateJobs();
      toast.success("Job offer status updated");
    },
    onError: () => {
      toast.error("Failed to update job offer status");
    },
  });

  const completeMutation = useMutation({
    mutationFn: () => completeJobOffer(jobId),
    onSuccess: () => {
      invalidateJobs();
      toast.success("Job offer completed");
    },
    onError: (error) => {
      toast.error(friendlyError(error, "Couldn't complete this job. Try again."));
    },
  });

  return {
    job: query.data ?? null,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    updateJob: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    updateStatus: updateStatusMutation.mutateAsync,
    isUpdatingStatus: updateStatusMutation.isPending,
    completeJob: completeMutation.mutateAsync,
    isCompleting: completeMutation.isPending,
    deleteJob: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
    restoreJob: restoreMutation.mutateAsync,
    isRestoring: restoreMutation.isPending,
  };
}
