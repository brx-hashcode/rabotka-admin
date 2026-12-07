import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useQueryState } from "nuqs";
import { toast } from "sonner";
import {
  IconCheck,
  IconCopy,
  IconDeviceMobileMessage,
  IconExternalLink,
  IconInfoCircle,
  IconPaperclip,
  IconPlus,
  IconSend,
  IconTemplate,
  IconTrash,
} from "@tabler/icons-react";
import {
  useClearWhatsappSimulatorNumber,
  useSendWhatsappSimulatorMessage,
  useWhatsappSimulatorMessages,
  useWhatsappSimulatorNumbers,
} from "#/hooks/use-whatsapp-simulator";
import type {
  SimAccount,
  SimEntry,
  SimNumber,
} from "#/lib/api/whatsapp-simulator-controller";
import { friendlyError } from "#/lib/api/friendly-error";
import { formatSimPhone, normalizeSimPhone } from "#/lib/sim-phone";
import { scrollToBottom } from "#/lib/scroll-to-bottom";
import { cn } from "#/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { Separator } from "#/components/ui/separator";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Textarea } from "#/components/ui/textarea";
import { Spinner } from "#/components/ui/spinner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "#/components/ui/alert-dialog";

/** Must match the section id in settings-page.tsx. */
export const WHATSAPP_SIMULATOR_SECTION = "whatsapp-simulator";

/**
 * Develop only: every WhatsApp the platform would send is captured, and the
 * admin can write as any number to talk to the bot.
 */
export function WhatsAppSimulatorCard() {
  // Every settings card stays mounted; only poll while this one is on screen.
  const [section] = useQueryState("section");
  const active = section === WHATSAPP_SIMULATOR_SECTION;

  const numbersQuery = useWhatsappSimulatorNumbers(active);
  const [selected, setSelected] = useState<string | null>(null);

  const numbers = useMemo(() => {
    const items = numbersQuery.data?.items ?? [];
    // A number just added has no activity yet: keep it listed until it does.
    if (selected && !items.some((n) => n.phone === selected)) {
      return [{ phone: selected, lastActivityAt: "", accounts: [] }, ...items];
    }
    return items;
  }, [numbersQuery.data, selected]);

  // Open the most recent thread by default.
  const firstPhone = numbersQuery.data?.items[0]?.phone ?? null;
  useEffect(() => {
    if (selected === null && firstPhone) setSelected(firstPhone);
  }, [selected, firstPhone]);

  const current = numbers.find((n) => n.phone === selected) ?? null;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <div className="flex items-center gap-3">
          <div className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-lg">
            <IconDeviceMobileMessage className="size-5" />
          </div>
          <div>
            <CardTitle className="text-base font-semibold">
              WhatsApp simulator
            </CardTitle>
            <p className="text-muted-foreground text-xs">
              Écrivez au bot comme si vous étiez ce numéro, et lisez ce que la
              plateforme lui aurait envoyé.
            </p>
          </div>
        </div>
      </CardHeader>

      <Separator />

      {/* mt-6 rather than pt-6 on the content: the card resets the content's
          top padding when its header has no border (as the VoVa card does). */}
      <CardContent className="space-y-4">
        <div className="bg-muted text-muted-foreground mt-6 flex items-start gap-2 rounded-lg px-3 py-2 text-xs">
          <IconInfoCircle className="mt-px size-4 shrink-0" />
          <span>
            Develop uniquement : aucun WhatsApp réel n'est envoyé. Les messages
            ci-dessous sont capturés.
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-[16rem_minmax(0,1fr)]">
          <NumbersPane
            numbers={numbers}
            isLoading={numbersQuery.isLoading}
            isError={numbersQuery.isError}
            selected={selected}
            onSelect={setSelected}
          />
          {current ? (
            <ThreadPane number={current} active={active} />
          ) : (
            <div className="text-muted-foreground flex min-h-64 items-center justify-center rounded-lg border border-dashed p-6 text-center text-sm">
              Choisissez un numéro, ou ajoutez-en un pour écrire au bot.
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Numbers ────────────────────────────────────────────────────────────────

function NumbersPane({
  numbers,
  isLoading,
  isError,
  selected,
  onSelect,
}: {
  numbers: SimNumber[];
  isLoading: boolean;
  isError: boolean;
  selected: string | null;
  onSelect: (phone: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const [invalid, setInvalid] = useState(false);

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    const phone = normalizeSimPhone(draft);
    if (!phone) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setDraft("");
    onSelect(phone);
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <form onSubmit={handleAdd} className="space-y-1">
        <div className="flex gap-2">
          <Input
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setInvalid(false);
            }}
            placeholder="+242 06 … ou 06 …"
            inputMode="tel"
            aria-label="Ajouter un numéro"
            aria-invalid={invalid || undefined}
          />
          <Button
            type="submit"
            variant="outline"
            size="icon"
            aria-label="Ajouter un numéro"
            disabled={!draft.trim()}
          >
            <IconPlus />
          </Button>
        </div>
        {invalid ? (
          <p className="text-destructive text-xs">Numéro invalide.</p>
        ) : (
          <p className="text-muted-foreground text-xs">
            Ajouter un numéro — +242 par défaut.
          </p>
        )}
      </form>

      <div className="flex max-h-[28rem] flex-col gap-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Spinner />
          </div>
        ) : isError && numbers.length === 0 ? (
          <p className="text-destructive py-4 text-center text-xs">
            Impossible de charger les numéros.
          </p>
        ) : numbers.length === 0 ? (
          <p className="text-muted-foreground py-4 text-center text-xs">
            Aucun échange capturé pour l'instant.
          </p>
        ) : (
          numbers.map((n) => (
            <button
              key={n.phone}
              type="button"
              onClick={() => onSelect(n.phone)}
              aria-current={selected === n.phone ? "true" : undefined}
              className={cn(
                "flex flex-col gap-1 rounded-lg px-3 py-2 text-left transition-colors",
                selected === n.phone
                  ? "bg-primary/10"
                  : "hover:bg-muted",
              )}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={cn(
                    "truncate font-mono text-sm",
                    selected === n.phone && "text-primary font-medium",
                  )}
                >
                  {formatSimPhone(n.phone)}
                </span>
                {n.lastActivityAt && (
                  <span className="text-muted-foreground shrink-0 text-[11px]">
                    {formatWhen(n.lastActivityAt)}
                  </span>
                )}
              </div>
              {n.accounts.length > 0 ? (
                <div className="flex flex-col gap-0.5">
                  {n.accounts.map((a) => (
                    <AccountLine key={a.id} account={a} />
                  ))}
                </div>
              ) : (
                <span className="text-muted-foreground text-xs">
                  {/* A typed number has no activity yet: its accounts are not
                      known until its first message. */}
                  {n.lastActivityAt
                    ? "Numéro sans compte"
                    : "Nouveau numéro · écrivez pour commencer"}
                </span>
              )}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

function AccountLine({ account }: { account: SimAccount }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5 text-xs">
      <span
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          account.active ? "bg-primary" : "bg-transparent",
        )}
        title={account.active ? "Compte actif pour le bot" : undefined}
      />
      <span
        className={cn(
          "truncate",
          account.active ? "text-foreground font-medium" : "text-muted-foreground",
        )}
      >
        {account.name}
      </span>
      <ProfileTag account={account} />
    </div>
  );
}

function ProfileTag({ account }: { account: SimAccount }) {
  const label =
    account.profileType === "WORKER"
      ? "Travailleur"
      : account.isBusiness
        ? "Entreprise"
        : "Employeur";
  return (
    <span className="bg-muted text-muted-foreground shrink-0 rounded px-1.5 py-px text-[10px] font-medium">
      {label}
    </span>
  );
}

// ─── Thread ─────────────────────────────────────────────────────────────────

function ThreadPane({ number, active }: { number: SimNumber; active: boolean }) {
  const messagesQuery = useWhatsappSimulatorMessages(number.phone, active);
  const send = useSendWhatsappSimulatorMessage();
  const clear = useClearWhatsappSimulatorNumber();
  const [text, setText] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Where the thread stood when the last message went out: the bot is
  // « typing » until something is sent back after it.
  const [awaitingFrom, setAwaitingFrom] = useState<number | null>(null);

  const items = messagesQuery.data?.items ?? [];
  const lastId = items.at(-1)?.id;
  const replied =
    awaitingFrom !== null &&
    items.slice(awaitingFrom).some((entry) => entry.direction === "out");
  const typing = awaitingFrom !== null && !replied;

  useEffect(() => {
    if (replied) setAwaitingFrom(null);
  }, [replied]);

  // The send only queues the message; a bot that never answers (a flow that
  // stays silent, a crash) must not leave the dots on forever.
  useEffect(() => {
    if (awaitingFrom === null) return;
    const timer = setTimeout(() => setAwaitingFrom(null), REPLY_WAIT_MS);
    return () => clearTimeout(timer);
  }, [awaitingFrom]);

  // A new number starts with an empty composer and no pending reply.
  useEffect(() => {
    setText("");
    setAwaitingFrom(null);
  }, [number.phone]);

  // Grows with the text, up to the cap set in CSS, then scrolls.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  // Follow the newest message — on a new one, on switching number, and when
  // the section comes back on screen (scrolling a hidden list does nothing).
  useEffect(() => {
    if (active) scrollToBottom(sentinelRef.current);
  }, [active, lastId, number.phone, typing]);

  const activeAccount = number.accounts.find((a) => a.active);

  function sendText(body: string, fromComposer: boolean) {
    if (!body || send.isPending) return;
    const from = items.length;
    // Cleared at once, like a messaging app; put back if the send fails.
    if (fromComposer) setText("");
    send.mutate(
      { phone: number.phone, text: body },
      {
        onSuccess: () => setAwaitingFrom(from),
        onError: (err) => {
          if (fromComposer) setText(body);
          toast.error(friendlyError(err, "Le message n'a pas pu être envoyé."));
        },
      },
    );
    inputRef.current?.focus();
  }

  function handleSend() {
    sendText(text.trim(), true);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleClear() {
    clear.mutate(number.phone, {
      onSuccess: () => {
        setConfirmOpen(false);
        toast.success("Conversation vidée");
      },
      onError: (err) =>
        toast.error(friendlyError(err, "La conversation n'a pas pu être vidée.")),
    });
  }

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border">
      <div className="flex items-center justify-between gap-3 border-b px-3 py-2">
        <div className="min-w-0">
          <p className="truncate font-mono text-sm font-medium">
            {formatSimPhone(number.phone)}
          </p>
          <p className="text-muted-foreground truncate text-xs">
            {activeAccount
              ? `Le bot parle pour ${activeAccount.name}`
              : number.lastActivityAt
                ? "Numéro sans compte : le bot répond comme à un inconnu"
                : "Écrivez un premier message à ce numéro"}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setConfirmOpen(true)}
          disabled={items.length === 0}
        >
          <IconTrash />
          Vider
        </Button>
      </div>

      <div className="bg-muted/40 flex h-[26rem] flex-col gap-2 overflow-y-auto p-3">
        {messagesQuery.isLoading ? (
          <div className="flex flex-1 items-center justify-center">
            <Spinner />
          </div>
        ) : messagesQuery.isError && items.length === 0 ? (
          <p className="text-destructive m-auto text-center text-xs">
            Impossible de charger la conversation.
          </p>
        ) : items.length === 0 ? (
          <p className="text-muted-foreground m-auto max-w-xs text-center text-xs">
            Aucun message. Écrivez « Bonjour » ci-dessous pour lancer le bot.
          </p>
        ) : (
          items.map((entry) => <Bubble key={entry.id} entry={entry} />)
        )}
        {typing && <TypingBubble />}
        <div ref={sentinelRef} />
      </div>

      <div className="space-y-2 border-t p-2">
        <div
          className="flex gap-1.5 overflow-x-auto"
          role="group"
          aria-label="Messages rapides"
        >
          {QUICK_MESSAGES.map((quick) => (
            <button
              key={quick.text}
              type="button"
              title={quick.hint}
              onClick={() => sendText(quick.text, false)}
              disabled={send.isPending}
              className="text-muted-foreground hover:bg-muted hover:text-foreground shrink-0 rounded-full border px-2.5 py-0.5 text-xs transition-colors disabled:opacity-50"
            >
              {quick.text}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <Textarea
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Écrire comme ce numéro…"
            aria-label="Écrire comme ce numéro"
            rows={1}
            autoComplete="off"
            spellCheck={false}
            // Grammarly's badge sat on top of the text and the send button.
            data-gramm="false"
            data-gramm_editor="false"
            data-enable-grammarly="false"
            className="max-h-40 min-h-10 resize-none rounded-2xl px-4 py-2.5 leading-5"
          />
          <Button
            size="icon-lg"
            className="shrink-0 rounded-full before:rounded-full"
            onClick={handleSend}
            disabled={!text.trim()}
            loading={send.isPending}
            aria-label="Envoyer"
            title="Envoyer (Entrée)"
          >
            <IconSend />
          </Button>
        </div>
        <p className="text-muted-foreground px-1 text-[11px]">
          Entrée pour envoyer · Maj + Entrée pour aller à la ligne
        </p>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Vider cette conversation ?</AlertDialogTitle>
            <AlertDialogDescription>
              Les messages simulés de {formatSimPhone(number.phone)} seront
              effacés. Les comptes liés à ce numéro ne sont pas touchés.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={clear.isPending}>Annuler</AlertDialogCancel>
            <Button
              variant="destructive"
              onClick={handleClear}
              loading={clear.isPending}
            >
              Vider
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** How long the « … » bubble waits for the bot before giving up. */
const REPLY_WAIT_MS = 45_000;

/**
 * The words the bot answers itself, one tap away: testing a command should
 * not mean remembering how it is spelled.
 */
const QUICK_MESSAGES: { text: string; hint: string }[] = [
  { text: "Bonjour", hint: "Premier message : salutation de VoVa" },
  { text: "/", hint: "La carte qui ouvre l'application" },
  { text: "support", hint: "Les coordonnées de l'équipe" },
  { text: "Changer de compte", hint: "L'autre compte du même numéro" },
  { text: "STOP", hint: "Arrête les annonces" },
  { text: "Reprendre", hint: "Réactive les annonces" },
];

/** The bot is answering: three dots where its reply will land. */
function TypingBubble() {
  return (
    <div
      className="bg-card flex items-center gap-1 self-start rounded-xl rounded-bl-sm px-3 py-3 shadow-xs"
      role="status"
      aria-label="Le bot répond…"
    >
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="bg-muted-foreground/60 size-1.5 animate-bounce rounded-full motion-reduce:animate-none"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </div>
  );
}

function Bubble({ entry }: { entry: SimEntry }) {
  const mine = entry.direction === "in";
  return (
    <div
      className={cn(
        "flex max-w-[85%] flex-col gap-1.5 rounded-xl px-3 py-2 text-sm shadow-xs",
        mine
          ? "bg-primary/15 self-end rounded-br-sm"
          : "bg-card self-start rounded-bl-sm",
      )}
    >
      <BubbleBody entry={entry} />
      <span className="text-muted-foreground self-end text-[10px]">
        {formatWhen(entry.at)}
      </span>
    </div>
  );
}

function BubbleBody({ entry }: { entry: SimEntry }) {
  if (entry.otpCode) {
    return (
      <>
        <OtpPill code={entry.otpCode} />
        {entry.text && <RichText text={entry.text} muted />}
      </>
    );
  }

  switch (entry.kind) {
    case "text":
      return entry.text ? <RichText text={entry.text} /> : <Unknown />;

    case "cta":
      if (!entry.cta) return <Unknown />;
      return (
        <>
          <RichText text={entry.cta.body} />
          <a
            href={entry.cta.url}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-primary/10 text-primary hover:bg-primary/15 flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors"
          >
            <IconExternalLink className="size-4" />
            {entry.cta.button}
          </a>
          <span className="text-muted-foreground break-all text-[11px]">
            {entry.cta.url}
          </span>
        </>
      );

    case "template":
      if (!entry.template) return entry.text ? <RichText text={entry.text} /> : <Unknown />;
      return <TemplateBody template={entry.template} text={entry.text} />;

    case "media":
      if (!entry.media) return <Unknown />;
      return (
        <>
          <a
            href={entry.media.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary flex items-center gap-1.5 break-all text-sm hover:underline"
          >
            <IconPaperclip className="size-4 shrink-0" />
            {fileNameOf(entry.media.url)}
          </a>
          {entry.media.caption && <RichText text={entry.media.caption} />}
        </>
      );

    default:
      return entry.text ? <RichText text={entry.text} /> : <Unknown />;
  }
}

function TemplateBody({
  template,
  text,
}: {
  template: NonNullable<SimEntry["template"]>;
  text?: string;
}) {
  const variables = Object.entries(template.variables ?? {});
  return (
    <>
      <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
        <IconTemplate className="size-3.5 shrink-0" />
        <span>Modèle</span>
        <span className="text-foreground font-mono">{template.key}</span>
      </div>
      {text && <RichText text={text} />}
      {variables.length > 0 ? (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-xs">
          {variables.map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-muted-foreground font-mono">{name}</dt>
              <dd className="break-words whitespace-pre-wrap">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        !text && (
          <span className="text-muted-foreground text-xs">Aucune variable</span>
        )
      )}
    </>
  );
}

function OtpPill({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);

  function handleCopy() {
    navigator.clipboard
      ?.writeText(code)
      .then(() => setCopied(true))
      .catch(() => toast.error("Copie impossible."));
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="text-muted-foreground text-xs font-medium">
        Code de connexion
      </span>
      <div className="flex items-center gap-2">
        <span className="bg-primary/10 text-primary rounded-full px-4 py-1.5 font-mono text-2xl font-semibold tracking-[0.3em]">
          {code}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={handleCopy}
          aria-label="Copier le code"
        >
          {copied ? <IconCheck /> : <IconCopy />}
        </Button>
      </div>
    </div>
  );
}

function Unknown() {
  return (
    <span className="text-muted-foreground text-xs italic">
      Message sans contenu affichable
    </span>
  );
}

/** WhatsApp text: line breaks kept, `*bold*` rendered bold. */
function RichText({ text, muted }: { text: string; muted?: boolean }) {
  const parts: ReactNode[] = [];
  const re = /\*([^*\n]+)\*/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const index = m.index ?? 0;
    if (index > last) parts.push(text.slice(last, index));
    parts.push(<strong key={index}>{m[1]}</strong>);
    last = index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));

  return (
    <p
      className={cn(
        "break-words whitespace-pre-wrap",
        muted && "text-muted-foreground text-xs",
      )}
    >
      {parts}
    </p>
  );
}

function fileNameOf(url: string): string {
  try {
    const name = new URL(url).pathname.split("/").filter(Boolean).at(-1);
    return name ? decodeURIComponent(name) : url;
  } catch {
    return url;
  }
}

const timeFormat = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  minute: "2-digit",
});
const dateTimeFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** Time alone today, day and time otherwise. */
function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? timeFormat.format(date)
    : dateTimeFormat.format(date);
}
