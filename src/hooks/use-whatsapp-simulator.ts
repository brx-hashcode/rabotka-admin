import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  clearWhatsappSimulatorNumber,
  getWhatsappSimulatorMessages,
  getWhatsappSimulatorNumbers,
  getWhatsappSimulatorStatus,
  sendWhatsappSimulatorMessage,
} from "#/lib/api/whatsapp-simulator-controller";

/** The simulator is a develop tool: the bot answers within a second or two. */
const POLL_MS = 2000;

const KEYS = {
  status: ["admin", "whatsapp-simulator", "status"] as const,
  numbers: ["admin", "whatsapp-simulator", "numbers"] as const,
  messages: (phone: string) =>
    ["admin", "whatsapp-simulator", "messages", phone] as const,
};

/**
 * Whether the backend runs the simulator. Any failure — an older backend
 * without the route, a blip — reads as "off": the section simply stays hidden.
 */
export function useWhatsappSimulatorStatus() {
  const query = useQuery({
    queryKey: KEYS.status,
    queryFn: () => getWhatsappSimulatorStatus(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  return { ...query, enabled: query.data?.enabled === true };
}

/** Polls only while `active`, i.e. the simulator section is on screen. */
export function useWhatsappSimulatorNumbers(active: boolean) {
  return useQuery({
    queryKey: KEYS.numbers,
    queryFn: () => getWhatsappSimulatorNumbers(),
    enabled: active,
    refetchInterval: active ? POLL_MS : false,
  });
}

export function useWhatsappSimulatorMessages(
  phone: string | null,
  active: boolean,
) {
  const enabled = active && phone !== null;
  return useQuery({
    queryKey: KEYS.messages(phone ?? ""),
    queryFn: () => getWhatsappSimulatorMessages(phone as string),
    enabled,
    refetchInterval: enabled ? POLL_MS : false,
  });
}

export function useSendWhatsappSimulatorMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ phone, text }: { phone: string; text: string }) =>
      sendWhatsappSimulatorMessage(phone, text),
    onSuccess: (_data, { phone }) => {
      void queryClient.invalidateQueries({ queryKey: KEYS.messages(phone) });
      void queryClient.invalidateQueries({ queryKey: KEYS.numbers });
    },
  });
}

export function useClearWhatsappSimulatorNumber() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (phone: string) => clearWhatsappSimulatorNumber(phone),
    onSuccess: (_data, phone) => {
      queryClient.setQueryData(KEYS.messages(phone), { items: [] });
      void queryClient.invalidateQueries({ queryKey: KEYS.messages(phone) });
      void queryClient.invalidateQueries({ queryKey: KEYS.numbers });
    },
  });
}
