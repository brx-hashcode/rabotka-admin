import { useMemo, type ComponentType, type ReactNode } from "react";
import { parseAsString, useQueryState } from "nuqs";
import {
  IconAddressBook,
  IconBrain,
  IconBrandWhatsapp,
  IconCloud,
  IconCoin,
  IconDeviceMobileMessage,
  IconPlugConnected,
  IconRobot,
  IconUsersGroup,
  IconStack2,
} from "@tabler/icons-react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "#/components/ui/select";
import { cn } from "#/lib/utils";
import { useWhatsappSimulatorStatus } from "#/hooks/use-whatsapp-simulator";
import { AgentsCard } from "./settings/agents-card";
import { BusinessPlansCard } from "./settings/business-plans-card";
import { ContactCard } from "./settings/contact-card";
import { FeesCard } from "./settings/fees-card";
import { PartnerAppsPricingCard } from "./settings/partner-apps-pricing-card";
import { MatchingCard } from "./settings/matching-card";
import { StorageCard } from "./settings/storage-card";
import { VovaCard } from "./settings/vova-card";
import { WhatsAppNotificationsCard } from "./settings/whatsapp-notifications-card";
import {
  WHATSAPP_SIMULATOR_SECTION,
  WhatsAppSimulatorCard,
} from "./settings/whatsapp-simulator-card";

type Section = {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  card: ReactNode;
};

const GROUPS: Array<{ label: string; sections: Section[] }> = [
  {
    label: "General",
    sections: [
      { id: "contact", label: "Contact", icon: IconAddressBook, card: <ContactCard /> },
      { id: "storage", label: "Storage", icon: IconCloud, card: <StorageCard /> },
    ],
  },
  {
    label: "Money",
    sections: [
      { id: "fees", label: "Fees & penalties", icon: IconCoin, card: <FeesCard /> },
      { id: "business-plans", label: "Business plans", icon: IconStack2, card: <BusinessPlansCard /> },
      {
        id: "partner-apps",
        label: "Partner apps",
        icon: IconPlugConnected,
        card: <PartnerAppsPricingCard />,
      },
    ],
  },
  {
    label: "Matching",
    sections: [
      { id: "matching", label: "Job matching", icon: IconBrain, card: <MatchingCard /> },
      { id: "agents", label: "Field agents", icon: IconUsersGroup, card: <AgentsCard /> },
    ],
  },
  {
    label: "Messaging",
    sections: [
      {
        id: "whatsapp",
        label: "WhatsApp notifications",
        icon: IconBrandWhatsapp,
        card: <WhatsAppNotificationsCard />,
      },
      { id: "vova", label: "VoVa assistant", icon: IconRobot, card: <VovaCard /> },
      {
        id: WHATSAPP_SIMULATOR_SECTION,
        label: "WhatsApp simulator",
        icon: IconDeviceMobileMessage,
        card: <WhatsAppSimulatorCard />,
      },
    ],
  },
];

const DEFAULT_SECTION = "contact";

export default function SettingsPage() {
  // Develop only: the backend says whether the simulator runs.
  const simulator = useWhatsappSimulatorStatus();

  const groups = useMemo(
    () =>
      GROUPS.map((g) => ({
        ...g,
        sections: g.sections.filter(
          (s) => s.id !== WHATSAPP_SIMULATOR_SECTION || simulator.enabled,
        ),
      })),
    [simulator.enabled],
  );
  const sections = useMemo(() => groups.flatMap((g) => g.sections), [groups]);

  // A plain string, checked against the sections shown now: the list grows
  // once the simulator status arrives, which a fixed enum parser cannot follow.
  const [requested, setActive] = useQueryState(
    "section",
    parseAsString.withDefault(DEFAULT_SECTION),
  );
  const active = sections.some((s) => s.id === requested)
    ? requested
    : DEFAULT_SECTION;

  return (
    <div className="flex flex-col gap-6 pt-6 md:flex-row md:items-start">
      {/* Phone: a select instead of the sidebar. */}
      <div className="md:hidden">
        <Select value={active} onValueChange={(v) => void setActive(v)}>
          <SelectTrigger className="w-full" aria-label="Settings section">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {groups.map((group) => (
              <SelectGroup key={group.label}>
                <SelectLabel>{group.label}</SelectLabel>
                {group.sections.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Sticks below the layout's sticky top bar and breadcrumb row. */}
      <nav
        aria-label="Settings sections"
        className="bg-card sticky top-[calc(var(--header-height)+3.5rem)] hidden w-56 shrink-0 flex-col gap-4 rounded-xl p-3 md:flex"
      >
        {groups.map((group) => (
          <div key={group.label} className="flex flex-col gap-0.5">
            <p className="text-muted-foreground px-2 pb-1 text-[11px] font-medium uppercase tracking-wide">
              {group.label}
            </p>
            {group.sections.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => void setActive(s.id)}
                aria-current={active === s.id ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors",
                  active === s.id
                    ? "bg-primary/10 text-primary font-medium"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <s.icon className="size-4 shrink-0" />
                <span className="truncate">{s.label}</span>
              </button>
            ))}
          </div>
        ))}
      </nav>

      {/* Every card stays mounted: switching section keeps unsaved edits. */}
      <div className="min-w-0 flex-1">
        {sections.map((s) => (
          <div key={s.id} hidden={active !== s.id}>
            {s.card}
          </div>
        ))}
      </div>
    </div>
  );
}
