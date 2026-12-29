import { EmailLayout } from "../components/email-layout";
import { Greeting, Paragraph } from "../components/email-ui";
import { Tickets, type TicketsContent } from "../components/tickets";
import type { EmailModel } from "../models/email";

/** To the buyer: every ticket of their order, whoever it is for. */
export const TicketDeliveryEmail = ({
  brand,
  recipient,
  content: { edition, tickets },
}: EmailModel<TicketsContent>) => (
  <EmailLayout
    preview={edition?.name ? `Your tickets for ${edition.name} are here` : "Your tickets are here"}
    title="Your tickets are here"
    brand={brand}
    footerText="Keep your tickets private: each QR code can be used for one entry only."
  >
    <Greeting name={recipient.name} />
    <Paragraph>Show the QR code at the entrance and you&apos;re&nbsp;in.</Paragraph>
    <Tickets edition={edition} tickets={tickets} />
  </EmailLayout>
);

TicketDeliveryEmail.PreviewProps = {
  brand: {
    name: "Kijult Weekend",
    logoUrl:
      "https://nzktjtcukwbznnmdzlve.supabase.co/storage/v1/object/public/images/tenants/be6adb88-d5c3-4786-89b2-e801c4f48d88/logos/ad3aa1de-e450-404d-a2ef-ea8feea308d6.png",
    contact: "info@congrem.com",
    // synthetic, for the preview: no tenant has a colour yet
    theme: { brandColor: "#D7263D" },
    socialNetworks: {
      facebook: "https://facebook.com/example",
      instagram: "https://instagram.com/example",
      x: "https://x.com/example",
    },
  },
  recipient: { name: "Alex Johnson", email: "alex.johnson@example.com" },
  content: {
    edition: {
      name: "Kijult Weekend 2026",
      venue: "Lisbon Congress Centre",
      startsAt: "2026-06-13T10:00:00",
      endsAt: "2026-06-14T20:00:00",
    },
    tickets: [
      {
        attendee_email: "alex.johnson@example.com",
        attendee_name: "Alex Johnson",
        code: "c1d0e7a2-5f3b-4e8a-9b6c-2d4f8a1e7c30",
        displayId: "8A1E7C30",
        ticket: {
          name: "Weekend pass",
          days: ["2026-06-13", "2026-06-14"],
          valid_from: "2026-06-13T10:00:00Z",
          valid_until: "2026-06-14T20:00:00Z",
        },
      },
      {
        attendee_email: "sam.rivera@example.com",
        attendee_name: "Sam Rivera",
        code: "8b2e4f19-0a7c-4d3e-b5f1-6c9a2e8d4b07",
        displayId: "2E8D4B07",
        ticket: {
          name: "Saturday pass",
          days: ["2026-06-13"],
          valid_from: "2026-06-13T10:00:00Z",
          valid_until: "2026-06-13T20:00:00Z",
        },
      },
      {
        // bought without a name: the card leads with the ticket's title
        attendee_email: "alex.johnson@example.com",
        attendee_name: null,
        code: "5d7f0c3a-91e2-4b68-a4d6-0e1b8c3f2a95",
        displayId: "0E1B8C3F",
        ticket: {
          name: "Weekend pass",
          days: ["2026-06-13", "2026-06-14"],
          valid_from: "2026-06-13T10:00:00Z",
          valid_until: "2026-06-14T20:00:00Z",
        },
      },
    ],
  },
} satisfies EmailModel<TicketsContent>;

export default TicketDeliveryEmail;
