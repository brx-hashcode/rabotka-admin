import { AdminBaseController } from "./base-controller";

/**
 * The develop-only WhatsApp simulator.
 *
 * On develop the backend captures every outgoing WhatsApp message (sign-in
 * codes, bot replies, notifications) instead of sending it, and lets an admin
 * write "as" a phone number to talk to the bot. Every route but `status` is a
 * 404 when the simulator is off, which it always is in production.
 */

export type SimProfileType = "WORKER" | "EMPLOYER";

export type SimAccount = {
  id: string;
  name: string;
  profileType: SimProfileType;
  isBusiness: boolean;
  /** The account the bot currently speaks for on this number. */
  active: boolean;
};

export type SimNumber = {
  /** E.164, e.g. "+242069917686". */
  phone: string;
  lastActivityAt: string;
  accounts: SimAccount[];
};

export type SimEntryKind = "text" | "template" | "cta" | "media" | "other";

export type SimEntry = {
  id: string;
  /** `in`: written as the number. `out`: sent by the platform. */
  direction: "in" | "out";
  at: string;
  kind: SimEntryKind;
  text?: string;
  template?: { key: string; variables: Record<string, string> | null };
  cta?: { body: string; button: string; url: string };
  media?: { url: string; caption?: string };
  /** Set when the message is a sign-in code. */
  otpCode?: string;
};

export class AdminWhatsappSimulatorController extends AdminBaseController {
  async getStatus(): Promise<{ enabled: boolean }> {
    return this.get<{ enabled: boolean }>("/admin/whatsapp-simulator/status");
  }

  async getNumbers(): Promise<{ items: SimNumber[] }> {
    return this.get<{ items: SimNumber[] }>(
      "/admin/whatsapp-simulator/numbers",
    );
  }

  async getMessages(phone: string): Promise<{ items: SimEntry[] }> {
    return this.get<{ items: SimEntry[] }>(
      `/admin/whatsapp-simulator/numbers/${encodeURIComponent(phone)}/messages`,
    );
  }

  async sendMessage(phone: string, text: string): Promise<{ ok: true }> {
    return this.post<{ ok: true }>("/admin/whatsapp-simulator/messages", {
      phone,
      text,
    });
  }

  async clearNumber(phone: string): Promise<unknown> {
    return this.delete<unknown>(
      `/admin/whatsapp-simulator/numbers/${encodeURIComponent(phone)}`,
    );
  }
}

const controller = new AdminWhatsappSimulatorController();
export const getWhatsappSimulatorStatus = controller.getStatus.bind(controller);
export const getWhatsappSimulatorNumbers =
  controller.getNumbers.bind(controller);
export const getWhatsappSimulatorMessages =
  controller.getMessages.bind(controller);
export const sendWhatsappSimulatorMessage =
  controller.sendMessage.bind(controller);
export const clearWhatsappSimulatorNumber =
  controller.clearNumber.bind(controller);
