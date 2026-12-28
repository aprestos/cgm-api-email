import { DateTime } from "luxon";
import { Column, Row, Text } from "react-email";

import { Box, BoxTitle, fullWidth } from "./email-ui";
import { qrPreviewSrc } from "./qr";
import { QrTicketCard } from "./qr-ticket-card";
import { getTicketTitle } from "./ticket.helper";

export interface Ticket {
  ticket: {
    /** The ticket type's name, like "Weekend pass". */
    name?: string;
    /** The days it admits, as ISO dates ("2026-06-13"). */
    days?: string[];
    valid_from: string;
    valid_until: string;
  };
  /** Null when the buyer gave no name; the card then leads with the ticket's title. */
  attendee_name?: string | null;
  attendee_email: string;
  /** What the QR code encodes; never shown as text. */
  code: string;
  /** The ticket number people see, like "2E8D4B07". */
  displayId?: string;
  /**
   * The QR code image, set by the server: `cid:` of the PNG it attaches
   * (`server/templates.ts`). The preview, without one, draws the code inline.
   */
  qrSrc?: string;
}

/** What an email that carries tickets shows: the buyer's and the attendee's. */
export interface TicketsContent {
  edition?: {
    name?: string;
    venue?: string;
    /** ISO date-time. */
    startsAt?: string;
    /** ISO date-time. */
    endsAt?: string;
  };
  tickets: Ticket[];
}

/**
 * The days a ticket admits: "13 Jun, 14 Jun" from its `days`; without them,
 * from its validity, "13 Jun" or "13 – 14 Jun".
 */
const validDays = ({ ticket }: Ticket) => {
  if (ticket.days?.length) {
    return [...ticket.days]
      .sort()
      .map((day) => DateTime.fromISO(day, { zone: "utc" }).setLocale("en-GB"))
      .filter((day) => day.isValid)
      // non-breaking spaces, so a narrow screen wraps between days, not inside one
      .map((day) => day.toFormat("d LLL").replaceAll(" ", "\u00a0"))
      .join(", ");
  }

  const from = DateTime.fromISO(ticket.valid_from, { zone: "utc" }).setLocale("en-GB");
  const until = DateTime.fromISO(ticket.valid_until, { zone: "utc" }).setLocale("en-GB");
  if (!from.isValid) return undefined;
  return !until.isValid || from.hasSame(until, "day")
    ? from.toFormat("d LLL")
    : `${from.toFormat("d")} – ${until.toFormat("d LLL")}`;
};

/** A ticket type without a name: its length, or "Ticket" where `getTicketTitle` has no dates and says "-". */
const ticketTitle = ({ ticket }: Ticket) => {
  const title = getTicketTitle(ticket.valid_from, ticket.valid_until, "en-GB");
  return title === "-" ? "Ticket" : title;
};

/**
 * When the edition runs: "13 Jun 2026", or with an end on a later day
 * "13 – 14 Jun 2026", "30 May – 1 Jun 2026".
 */
const editionDates = ({ startsAt, endsAt }: NonNullable<TicketsContent["edition"]>) => {
  const start = DateTime.fromISO(startsAt ?? "").setLocale("en-GB");
  const end = DateTime.fromISO(endsAt ?? "").setLocale("en-GB");
  if (!start.isValid) return undefined;
  if (!end.isValid || end <= start || start.hasSame(end, "day")) {
    return start.toFormat("d LLL yyyy");
  }
  const from = start.hasSame(end, "month")
    ? "d"
    : start.hasSame(end, "year") ? "d LLL" : "d LLL yyyy";
  return `${start.toFormat(from)} – ${end.toFormat("d LLL yyyy")}`;
};

/** The edition's box, then a card with a QR code for each ticket. */
export const Tickets = ({ edition = {}, tickets }: TicketsContent) => {
  const dates = editionDates(edition);

  return (
    <>
      {edition.name || dates || edition.venue
        ? (
          <Box className="pt-8">
            <BoxTitle>{edition.name ?? "Your event"}</BoxTitle>
            <Row className={fullWidth}>
              <Column className="pb-5">
                {dates
                  ? (
                    <Text className="m-0 text-[16px] leading-[24px] text-[#222222] dark:text-[#e5e5e5]">
                      {dates}
                    </Text>
                  )
                  : null}
                {edition.venue
                  ? (
                    <Text className="m-0 text-[16px] leading-[24px] text-[#6a6a6a] dark:text-[#b0b0b0]">
                      {edition.venue}
                    </Text>
                  )
                  : null}
              </Column>
            </Row>
          </Box>
        )
        : null}

      {tickets.map((ticket, index) => (
        <QrTicketCard
          key={ticket.code}
          className="pt-4"
          position={index + 1}
          count={tickets.length}
          attendeeName={ticket.attendee_name}
          title={ticket.ticket.name ?? ticketTitle(ticket)}
          validity={validDays(ticket)}
          qrSrc={ticket.qrSrc ?? qrPreviewSrc(ticket.code)}
          displayId={ticket.displayId}
        />
      ))}
    </>
  );
};
