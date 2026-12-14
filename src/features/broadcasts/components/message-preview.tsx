import type { BroadcastChannel } from "#/lib/api/broadcasts-controller";

type Props = Readonly<{
  title: string;
  body: string;
  link: string;
  channels: BroadcastChannel[];
  /** Inside a card that already frames it: no box and no « Preview » label. */
  bare?: boolean;
}>;

/**
 * The message as each selected channel will actually render it.
 *
 * Worth the few lines: an admin writing in a textarea sees a wall of text, and
 * what gets sent is a short notification. Seeing the shape is what stops a
 * three-paragraph announcement going out.
 *
 * One block per channel, because they do NOT look alike and pretending
 * otherwise misleads. On WhatsApp the message goes as written, with a button;
 * outside the 24h window it is preceded by a short invitation (the approved
 * template), and sent once they tap « Lire le message ». None of that exists
 * in the in-app feed, where the row itself is the tap target and the title is
 * the whole header.
 */
export function MessagePreview({ title, body, link, channels, bare = false }: Props) {
  const empty = !title.trim() && !body.trim();

  if (empty) {
    return (
      <div className="bg-card shadow-soft space-y-2 rounded-lg p-4">
        <p className="text-muted-foreground text-xs font-medium">Preview</p>
        <div className="bg-muted rounded-lg p-3">
          <p className="text-muted-foreground text-sm">
            Your message appears here as it will be received.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={bare ? "space-y-3" : "bg-card shadow-soft space-y-3 rounded-lg p-4"}>
      {bare ? null : (
        <p className="text-muted-foreground text-xs font-medium">Preview</p>
      )}

      {channels.includes("IN_APP") ? (
        <ChannelBlock label="In-app">
          <InAppPreview title={title} body={body} link={link} />
        </ChannelBlock>
      ) : null}

      {channels.includes("WHATSAPP") ? (
        <ChannelBlock
          label="WhatsApp: anyone who wrote to us in the last 24h"
          note="Sent as written, with your paragraphs."
        >
          <WhatsAppPreview title={title} body={body} />
        </ChannelBlock>
      ) : null}

      {channels.includes("WHATSAPP") ? (
        <ChannelBlock
          label="WhatsApp: everyone else first gets"
          note="The approved invitation (paid). Tapping « Lire le message » brings them the message above, free."
        >
          <WhatsAppInvitePreview title={title} />
        </ChannelBlock>
      ) : null}

      {channels.includes("EMAIL") ? (
        <ChannelBlock label="Email">
          <EmailPreview title={title} body={body} />
        </ChannelBlock>
      ) : null}

      {channels.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Pick a channel to see how the message will look.
        </p>
      ) : null}
    </div>
  );
}

function ChannelBlock({
  label,
  note,
  children,
}: Readonly<{ label: string; note?: string; children: React.ReactNode }>) {
  return (
    <div className="space-y-1.5">
      <p className="text-muted-foreground text-xs">{label}</p>
      <div className="bg-muted rounded-lg p-3">{children}</div>
      {note ? <p className="text-muted-foreground text-xs">{note}</p> : null}
    </div>
  );
}

/**
 * A row in the notification feed: title, body, and nothing else.
 *
 * No greeting and no button — the row is the tap target, and the destination is
 * a property of the row rather than something the reader has to aim at.
 */
function InAppPreview({
  title,
  body,
  link,
}: Readonly<{ title: string; body: string; link: string }>) {
  return (
    <div className="space-y-1 text-sm">
      {title.trim() ? <p className="font-semibold">{title}</p> : null}
      <p className="whitespace-pre-line">{body}</p>
      {link.trim() ? (
        <p className="text-muted-foreground text-xs">
          Tapping it opens /{link.trim().replace(/^\/+/, "")}
        </p>
      ) : null}
    </div>
  );
}

/** The message as WhatsApp shows it whole: the title in bold, the text as typed, the button. */
function WhatsAppPreview({
  title,
  body,
}: Readonly<{ title: string; body: string }>) {
  return (
    <div className="space-y-2 text-sm">
      {title.trim() ? <p className="font-semibold">{title}</p> : null}
      {/* `whitespace-pre-line` because the paragraphs someone typed are part of
          the message, and WhatsApp keeps them. */}
      <p className="whitespace-pre-line">{body}</p>
      <div className="bg-background rounded-md px-3 py-1.5 text-center text-xs font-medium">
        Ouvrir Rabotka
      </div>
    </div>
  );
}

/** The approved invitation (rabotka_broadcast_invite_v1), word for word. */
function WhatsAppInvitePreview({ title }: Readonly<{ title: string }>) {
  return (
    <div className="space-y-2 text-sm">
      <p>Bonjour Jean,</p>
      <p>
        L’équipe Rabotka vous a envoyé un message :{" "}
        <span className="font-semibold">{title.trim() || "…"}</span>
      </p>
      <p>Touchez « Lire le message » pour le recevoir ici en entier.</p>
      <p className="text-muted-foreground">Répondez Stop pour ne plus recevoir nos annonces.</p>
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-background rounded-md px-3 py-1.5 text-center text-xs font-medium">
          Lire le message
        </div>
        <div className="bg-background rounded-md px-3 py-1.5 text-center text-xs font-medium">
          Stop
        </div>
      </div>
    </div>
  );
}

function EmailPreview({
  title,
  body,
}: Readonly<{ title: string; body: string }>) {
  return (
    <div className="space-y-2 text-sm">
      <p className="text-muted-foreground text-xs">
        Subject: <span className="text-foreground">{title}</span>
      </p>
      <p>Bonjour Jean,</p>
      <p className="whitespace-pre-line">{body}</p>
      <p className="text-muted-foreground">L’équipe Rabotka</p>
    </div>
  );
}
