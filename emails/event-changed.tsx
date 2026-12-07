import { DateTime } from "luxon";
import { Column, Row, Text } from "react-email";

import { EmailLayout } from "../components/email-layout";
import {
  Box,
  BoxRow,
  BoxTitle,
  cx,
  EmailButton,
  fullWidth,
  Greeting,
  Paragraph,
  Strong,
} from "../components/email-ui";
import type { EmailModel } from "../models/email";

export interface EventChangedContent {
  event: {
    title?: string;
    /** The event's page on the convention's site. */
    url?: string;
  };
  /** The session the recipient signed up for, as it is now. */
  session: {
    /** Which run of the event, like "Round 1". */
    label?: string | null;
    place?: string;
    /** ISO date-time in the convention's time zone; an offset is kept, not converted. */
    startsAt?: string;
    endsAt?: string | null;
    /** The fields that changed, as they were. */
    previous?: {
      place?: string;
      startsAt?: string;
      endsAt?: string | null;
    };
  };
}

// keeps the offset it was sent with, so "15:00+01:00" reads 15:00
const parse = (iso?: string | null) =>
  DateTime.fromISO(iso ?? "", { setZone: true }).setLocale("en-GB");

/**
 * When a session runs: "Sunday 14 June, 15:00–18:00", "Sunday 14 June, 15:00"
 * without an end, "Sat 13 June, 22:00 – Sun 14 June, 02:00" across midnight.
 */
const sessionTime = ({ startsAt, endsAt }: { startsAt?: string; endsAt?: string | null }) => {
  const start = parse(startsAt);
  const end = parse(endsAt);
  if (!start.isValid) return undefined;
  if (!end.isValid || end <= start) return start.toFormat("cccc d LLLL, HH:mm");
  // a word joiner after the dash, so a narrow screen wraps after the comma, not inside "15:00–18:00"
  if (start.hasSame(end, "day")) return `${start.toFormat("cccc d LLLL, HH:mm")}–\u2060${end.toFormat("HH:mm")}`;
  return `${start.toFormat("ccc d LLLL, HH:mm")} – ${end.toFormat("ccc d LLLL, HH:mm")}`;
};

/** A row of the session box: what it is now, and under it what it was, if it changed. */
const SessionRow = ({ label, value, was }: { label: string; value?: string; was?: string }) => (
  <BoxRow>
    <Column className="w-[88px] py-4 align-top text-[16px] leading-[22px] text-[#6a6a6a] dark:text-[#b0b0b0]">
      {label}
    </Column>
    <Column className="py-4 align-top">
      <Text
        className={cx("m-0 text-[16px] leading-[22px] text-[#222222] dark:text-white", was && "font-bold")}
      >
        {value ?? "To be announced"}
      </Text>
      {was
        ? (
          <Text className="m-0 mt-1 text-[14px] leading-[20px] text-[#6a6a6a] dark:text-[#b0b0b0]">
            Was <s>{was}</s>
          </Text>
        )
        : null}
    </Column>
  </BoxRow>
);

/**
 * What changed in a session: its time and place now and before, and in words,
 * "date", "time", "place", "date and place"… or "" when nothing did.
 */
export const sessionChanges = (session: EventChangedContent["session"]) => {
  const was = { ...session, ...session.previous };
  const time = sessionTime(session);
  const oldTime = sessionTime(was);
  const timeChanged = oldTime !== time;
  const placeChanged = was.place !== session.place;
  // a new day is a new date; the same day at other hours, a new time
  const dateChanged = timeChanged && !parse(was.startsAt).hasSame(parse(session.startsAt), "day");
  const words = [
    timeChanged ? (dateChanged ? "date" : "time") : undefined,
    placeChanged ? "place" : undefined,
  ].filter(Boolean).join(" and ");

  return {
    time,
    oldTime: timeChanged ? oldTime : undefined,
    oldPlace: placeChanged ? was.place : undefined,
    words,
  };
};

/** Sent to everyone signed up for a session when its time or place changes. */
export const EventChangedEmail = ({
  brand,
  recipient,
  content: { event, session },
}: EmailModel<EventChangedContent>) => {
  const { time, oldTime, oldPlace, words } = sessionChanges(session);
  const eventTitle = event.title ?? "Your event";
  const what = words ? `has a new ${words}` : "has been updated";

  return (
    <EmailLayout
      preview={`${eventTitle} ${what}. Your place is kept.`}
      // a non-breaking space, so the last word never sits alone on a line
      title={words ? `New ${words} for your\u00a0event` : "Your event has been\u00a0updated"}
      brand={brand}
      footerText={`You're getting this because you signed up for ${event.title ?? "this event"}.`}
    >
      <Greeting name={recipient.name} />
      <Paragraph>
        <Strong>{eventTitle}</Strong> {what}. Your place is kept, so
        there&apos;s nothing you need to&nbsp;do.
      </Paragraph>

      <Box className="pt-8">
        <BoxTitle detail={session.label ?? undefined}>{eventTitle}</BoxTitle>
        <SessionRow label="When" value={time} was={oldTime} />
        <SessionRow label="Where" value={session.place} was={oldPlace} />
      </Box>

      {event.url
        ? (
          <Row className={fullWidth}>
            <Column className="pt-8">
              <Paragraph className="mb-5">
                Can&apos;t make it any more? Give up your place on the event
                page, so someone else can have it.
              </Paragraph>
              <EmailButton brand={brand} href={event.url}>View event</EmailButton>
            </Column>
          </Row>
        )
        : null}
    </EmailLayout>
  );
};

EventChangedEmail.PreviewProps = {
  brand: {
    name: "Kijult Weekend",
    logoUrl:
      "https://nzktjtcukwbznnmdzlve.supabase.co/storage/v1/object/public/images/tenants/be6adb88-d5c3-4786-89b2-e801c4f48d88/logos/ad3aa1de-e450-404d-a2ef-ea8feea308d6.png",
    url: "https://congrem.com",
    contact: "info@congrem.com",
    // synthetic, for the preview: no tenant has a colour yet
    theme: { brandColor: "#D7263D" },
    socialNetworks: {
      facebook: "https://facebook.com/example",
      instagram: "https://instagram.com/example",
    },
  },
  recipient: { name: "Alex", email: "alex@example.com" },
  content: {
    event: {
      title: "Catan Open",
      url: "https://congrem.com/events/catan-open",
    },
    session: {
      label: "Round 1",
      place: "Hall B, table 4",
      startsAt: "2026-06-14T15:00:00+01:00",
      endsAt: "2026-06-14T18:00:00+01:00",
      // moved a day later and to another hall
      previous: {
        place: "Hall A, table 12",
        startsAt: "2026-06-13T10:00:00+01:00",
        endsAt: "2026-06-13T13:00:00+01:00",
      },
    },
  },
} satisfies EmailModel<EventChangedContent>;

export default EventChangedEmail;
