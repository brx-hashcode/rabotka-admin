import type { EmploymentTypeValue } from "#/lib/employment-type";

import { AdminBaseController } from "./base-controller";

export type AdminJobOfferListItem = {
  id: string;
  reference: string;
  title: string;
  category: { id: string; name: string } | null;
  description: string;
  employmentType: EmploymentTypeValue;
  /** Required for a mission (when it happens); an optional application deadline otherwise. */
  scheduledAt: string | null;
  amount: number | null;
  /** ISO code of the offer's pay (XAF/XOF for the CFA zone, USD for DRC). */
  currency: string;
  paymentFlow: string | null;
  /** Null for a remote job — render `isRemote` instead. */
  address: string | null;
  isRemote: boolean;
  countryCode: string | null;
  countryName: string | null;
  city: string | null;
  note: string | null;
  quantity: number;
  status: string;
  employerName: string;
  employerEmail: string;
  employerPhone: string;
  employerAvatarUrl: string | null;
  employerId: string;
  /** Posted by a business account. Optional: an older API leaves it out. */
  employerIsBusiness?: boolean;
  applicationsCount: number;
  createdAt: string;
  updatedAt: string;
  /**
   * Set when the offer was deleted by its employer or archived by an admin.
   * `status` keeps whatever it was, so this is what says the offer is gone.
   * Optional: an older API leaves it out.
   */
  deletedAt?: string | null;
  vectorIndexedAt: string | null;

  /**
   * What became of the offer, aggregated server-side. The Missions table shows
   * none of it; the export and the analytics dashboard are what these are for.
   */
  applicationsPending: number;
  applicationsAccepted: number;
  applicationsRejected: number;
  applicationsCancelled: number;
  hiredCount: number;
  completedCount: number;
  cancelledAssignmentsCount: number;
  noShowCount: number;
  /** Workers assigned to the offer, in assignment order. */
  workerNames: string[];
  unlockAttempts: number;
  unlocksCompleted: number;
  unlockEmployerPaid: number;
  unlockWorkerPaid: number;
  unlockRevenue: number;
  employerUnlockPaid: boolean;
  penaltiesCount: number;
  unpaidPenaltiesCount: number;
  penaltiesAmount: number;
  ratingAvg: number | null;
  ratingCount: number;
};

export type AdminJobApplicationItem = {
  id: string;
  workerName: string;
  workerEmail: string;
  workerPhone: string;
  workerAvatarUrl: string | null;
  workerId: string;
  status: string;
  penaltyApplied: boolean;
  penaltyAmount: number | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  createdAt: string;
};

export type AdminJobOfferDetailResponse = AdminJobOfferListItem & {
  applications: AdminJobApplicationItem[];
};

export type AdminJobOffersResponse = {
  data: AdminJobOfferListItem[];
  total: number;
  page: number;
  limit: number;
};

export type AdminUpdateJobOfferParams = {
  title?: string;
  description?: string;
  employmentType?: EmploymentTypeValue;
  /** Explicit null clears the closing date; undefined leaves it alone. */
  scheduledAt?: string | null;
  amount?: number | null;
  paymentFlow?: string | null;
  categoryId?: string | null;
  address?: string;
  isRemote?: boolean;
  countryCode?: string;
  countryName?: string;
  city?: string;
  note?: string;
  quantity?: number;
};

export type AdminJobOffersListParams = {
  page?: number;
  limit?: number;
  q?: string;
  status?: string[];
  employment_type?: string[];
  payment_flow?: string[];
  /** ISO 3166-1 alpha-2 codes. */
  country_code?: string[];
  /** Inclusive. Either bound may stand alone. */
  amount_min?: number;
  amount_max?: number;
  deleted?: boolean;
};

/** One value of a breakdown and how many live offers have it; null: not set. */
export type AdminJobOfferCount = { value: string | null; count: number };

/** `GET admin/job-offers/stats`: live offers, each breakdown most first. */
export type AdminJobOfferStats = {
  total: number;
  status: AdminJobOfferCount[];
  paymentFlow: AdminJobOfferCount[];
  employmentType: AdminJobOfferCount[];
  country: AdminJobOfferCount[];
};

export class AdminJobOffersController extends AdminBaseController {
  async getStats(): Promise<AdminJobOfferStats> {
    const url = this.createURL("/admin/job-offers/stats", new URLSearchParams());
    return this.get<AdminJobOfferStats>(url);
  }

  async getList(
    params: AdminJobOffersListParams,
  ): Promise<AdminJobOffersResponse> {
    const searchParams: Record<string, unknown> = {};
    if (params.page != null) searchParams.page = params.page;
    if (params.limit != null) searchParams.limit = params.limit;
    if (params.q) searchParams.q = params.q;
    if (params.status?.length) searchParams.status = params.status;
    if (params.employment_type?.length)
      searchParams.employment_type = params.employment_type;
    if (params.payment_flow?.length)
      searchParams.payment_flow = params.payment_flow;
    if (params.country_code?.length)
      searchParams.country_code = params.country_code;
    // Not `if (amount)` — 0 is a legitimate bound and truthiness would drop it.
    if (params.amount_min != null) searchParams.amount_min = params.amount_min;
    if (params.amount_max != null) searchParams.amount_max = params.amount_max;
    if (params.deleted) searchParams.deleted = "true";

    const query = this.buildSearchParams(searchParams);
    const url = this.createURL("/admin/job-offers", query);
    return this.get<AdminJobOffersResponse>(url);
  }

  async getById(id: string): Promise<AdminJobOfferDetailResponse> {
    const url = this.createURL(
      `/admin/job-offers/${id}`,
      new URLSearchParams(),
    );
    return this.get<AdminJobOfferDetailResponse>(url);
  }

  async updateJobOffer(
    id: string,
    data: AdminUpdateJobOfferParams,
  ): Promise<AdminJobOfferDetailResponse> {
    const url = this.createURL(
      `/admin/job-offers/${id}`,
      new URLSearchParams(),
    );
    return this.patch<AdminJobOfferDetailResponse>(url, data);
  }

  async updateJobOfferStatus(
    id: string,
    status: string,
  ): Promise<AdminJobOfferDetailResponse> {
    const url = this.createURL(
      `/admin/job-offers/${id}/status`,
      new URLSearchParams(),
    );
    return this.patch<AdminJobOfferDetailResponse>(url, { status });
  }

  /**
   * Closes the offer for good: the hired workers' missions end, rating opens
   * on both sides and whoever is still waiting is turned down.
   */
  async completeJobOffer(id: string): Promise<{ ok: true }> {
    const url = this.createURL(
      `/admin/job-offers/${id}/complete`,
      new URLSearchParams(),
    );
    return this.post<{ ok: true }>(url, {});
  }

  async deleteJobOffer(id: string): Promise<{ success: boolean }> {
    const url = this.createURL(
      `/admin/job-offers/${id}`,
      new URLSearchParams(),
    );
    return this.delete<{ success: boolean }>(url);
  }

  async bulkDelete(ids: string[]): Promise<{ count: number }> {
    const url = this.createURL(
      "/admin/job-offers/bulk-delete",
      new URLSearchParams(),
    );
    return this.post<{ count: number }>(url, { ids });
  }

  async bulkRestore(ids: string[]): Promise<{ count: number }> {
    const url = this.createURL(
      "/admin/job-offers/bulk-restore",
      new URLSearchParams(),
    );
    return this.post<{ count: number }>(url, { ids });
  }

  async bulkPurge(ids: string[]): Promise<{ count: number }> {
    const url = this.createURL(
      "/admin/job-offers/bulk-purge",
      new URLSearchParams(),
    );
    return this.post<{ count: number }>(url, { ids });
  }
}

const controller = new AdminJobOffersController();
export const getJobOffersList = controller.getList.bind(controller);
export const getJobOfferStats = controller.getStats.bind(controller);
export const bulkDeleteJobOffers = controller.bulkDelete.bind(controller);
export const bulkRestoreJobOffers = controller.bulkRestore.bind(controller);
export const bulkPurgeJobOffers = controller.bulkPurge.bind(controller);

const EXPORT_PAGE_SIZE = 100;

/** Fetch every job offer matching the given filters, paging through the list. */
export async function fetchAllJobOffers(
  filters: Omit<AdminJobOffersListParams, "page" | "limit">,
): Promise<AdminJobOfferListItem[]> {
  const all: AdminJobOfferListItem[] = [];
  let page = 1;
  for (;;) {
    const res = await getJobOffersList({
      ...filters,
      page,
      limit: EXPORT_PAGE_SIZE,
    });
    all.push(...res.data);
    if (all.length >= res.total || res.data.length < EXPORT_PAGE_SIZE) break;
    page += 1;
  }
  return all;
}

export const getJobOfferById = controller.getById.bind(controller);
export const updateJobOffer = controller.updateJobOffer.bind(controller);
export const updateJobOfferStatus = controller.updateJobOfferStatus.bind(controller);
export const deleteJobOffer = controller.deleteJobOffer.bind(controller);
export const completeJobOffer = controller.completeJobOffer.bind(controller);

/**
 * Someone may have been hired and the offer is not closed yet. The backend
 * still refuses an offer nobody was hired on, and says so.
 */
export function canCompleteJobOffer(status: string | undefined): boolean {
  return (
    status === "PARTIALLY_FILLED" ||
    status === "FILLED" ||
    status === "IN_PROGRESS"
  );
}
