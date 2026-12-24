import { AdminBaseController } from "./base-controller";


/** Seniority ladder: each one implies everything below it. */
export type HierarchicalRole =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "MANAGER"
  | "MODERATOR";

/**
 * Roles outside the ladder. They are not "more" or "less" than a MODERATOR —
 * they own a specific area of the product and nothing else.
 */
export type LateralRole = "FINANCE" | "SUPPORT";

export type AdminRole = HierarchicalRole | LateralRole;

export type Admin = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: AdminRole;
  totpEnabled: boolean;
};

/** A QR sign-in waiting on the computer, as the approving phone sees it. */
export type QrSignInRequest = {
  status: "pending" | "confirmed" | "refused";
  expiresIn: number;
  requestedAt: string;
  requester: {
    browser: string | null;
    os: string | null;
    ip: string | null;
    country: string | null;
    city: string | null;
  };
};

/** A phone linked to approve QR sign-ins (90 days, or until removed). */
export type LinkedPhone = {
  id: string;
  browser: string | null;
  os: string | null;
  country: string | null;
  city: string | null;
  linkedAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
  /** The phone this page is open on. */
  current: boolean;
};

export type SendOTPResponse = {
  success: boolean;
  message?: string;
};

export type VerifyOTPResponse = {
  success: boolean;
  totpRequired?: boolean;
  pendingToken?: string;
};

export class AdminAuthController extends AdminBaseController {
  async sendOTP(email: string): Promise<SendOTPResponse> {
    try {
      return await this.post<SendOTPResponse>("/auth/admin/send-otp", { email });
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async verifyOTP(email: string, otp: string): Promise<VerifyOTPResponse> {
    try {
      return await this.post<VerifyOTPResponse>("/auth/admin/verify-otp", {
        email,
        otp,
      });
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async totpLogin(
    pendingToken: string,
    code: string,
  ): Promise<{ success: boolean }> {
    try {
      return await this.post("/auth/admin/totp/login", { pendingToken, code });
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async totpSetup(): Promise<{ secret: string; qrDataUrl: string }> {
    try {
      return await this.post("/auth/admin/totp/setup", {});
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async totpEnable(code: string): Promise<{ success: boolean }> {
    try {
      return await this.post("/auth/admin/totp/enable", { code });
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async totpDisable(code: string): Promise<{ success: boolean }> {
    try {
      return await this.post("/auth/admin/totp/disable", { code });
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async getMe(): Promise<Admin> {
    try {
      return await this.get<Admin>("/auth/admin/me");
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async updateMe(data: { firstName: string; lastName: string }): Promise<Admin> {
    try {
      return await this.patch<Admin>("/auth/admin/me", data);
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async logout(): Promise<{ success: boolean }> {
    try {
      return await this.post<{ success: boolean }>("/auth/admin/logout", {});
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async initQrSession(): Promise<{
    sessionId: string;
    consumeNonce: string;
    qrUrl: string;
    expiresIn: number;
  }> {
    try {
      return await this.post("/auth/admin/qr/init", {});
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async pollQrSession(
    sessionId: string,
  ): Promise<{ status: "pending" | "confirmed" | "refused" | "expired" }> {
    try {
      return await this.get(`/auth/admin/qr/poll/${sessionId}`);
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async consumeQrSession(sessionId: string, consumeNonce: string): Promise<{ success: boolean; totpRequired?: boolean; pendingToken?: string }> {
    try {
      return await this.post("/auth/admin/qr/consume", { sessionId, consumeNonce });
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  // The phone's approval page calls rethrow the ApiError as is: handleError
  // would turn it into a plain Error and drop the status the page reads
  // (403 phone not linked or two-step sign-in off, 404 expired, 409 too many
  // phones).

  async confirmQrSessionFromPhone(
    sessionId: string,
  ): Promise<{ success: boolean }> {
    return this.post("/auth/admin/qr/confirm", { sessionId });
  }

  /** Who opened this QR sign-in, for the phone about to approve it. */
  async describeQrSession(sessionId: string): Promise<QrSignInRequest> {
    return this.get(`/auth/admin/qr/request/${encodeURIComponent(sessionId)}`);
  }

  async refuseQrSession(sessionId: string): Promise<{ success: boolean }> {
    return this.post("/auth/admin/qr/refuse", { sessionId });
  }

  async listLinkedPhones(): Promise<{ phones: LinkedPhone[] }> {
    return this.get("/auth/admin/phones");
  }

  /** Links the phone this page is open on; it can then approve QR sign-ins. */
  async linkThisPhone(): Promise<{ phones: LinkedPhone[] }> {
    return this.post("/auth/admin/phones/link", {});
  }

  async removeLinkedPhone(phoneId: string): Promise<{ phones: LinkedPhone[] }> {
    return this.delete(`/auth/admin/phones/${encodeURIComponent(phoneId)}`);
  }
}

const controller = new AdminAuthController();

export const {
  sendOTP,
  verifyOTP,
  totpLogin,
  totpSetup,
  totpEnable,
  totpDisable,
  getMe,
  updateMe,
  logout,
  initQrSession,
  pollQrSession,
  consumeQrSession,
  confirmQrSessionFromPhone,
  describeQrSession,
  refuseQrSession,
  listLinkedPhones,
  linkThisPhone,
  removeLinkedPhone,
} = controller;
