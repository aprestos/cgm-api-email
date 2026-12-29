import { EmailLayout } from "../components/email-layout";
import { Greeting, Paragraph } from "../components/email-ui";
import { Tickets, type TicketsContent } from "../components/tickets";
import type { EmailModel } from "../models/email";
import { TicketDeliveryEmail } from "./ticket-delivery";

export interface TicketReceivedContent extends TicketsContent {
  /** Missing for a buyer whose account has no name. */
  buyerName?: string;
}

/** "Sam Rivera got you a ticket for Summer Fest": the subject, and the inbox's preview. */
export const ticketReceivedSummary = ({ buyerName, edition, tickets }: TicketReceivedContent) =>
  `${buyerName?.trim() || "Someone"} got you ${tickets.length > 1 ? "tickets" : "a ticket"}${
    edition?.name ? ` for ${edition.name}` : ""
  }`;

/** To someone a ticket was bought for: only theirs, and who it is from. */
export const TicketReceivedEmail = ({
  brand,
  recipient,
  content,
}: EmailModel<TicketReceivedContent>) => (
  <EmailLayout
    preview={ticketReceivedSummary(content)}
    title={content.tickets.length > 1 ? "You've got tickets" : "You've got a ticket"}
    brand={brand}
    footerText="Keep your tickets private: each QR code can be used for one entry only."
  >
    <Greeting name={recipient.name} />
    <Paragraph className="mb-4">{ticketReceivedSummary(content)}.</Paragraph>
    <Paragraph>Show the QR code at the entrance and you&apos;re&nbsp;in.</Paragraph>
    <Tickets edition={content.edition} tickets={content.tickets} />
  </EmailLayout>
);

const { brand, content } = TicketDeliveryEmail.PreviewProps;

TicketReceivedEmail.PreviewProps = {
  brand,
  recipient: { name: "Sam Rivera", email: "sam.rivera@example.com" },
  // the one of the buyer's tickets that is Sam's
  content: {
    edition: content.edition,
    tickets: content.tickets.slice(1, 2),
    buyerName: "Alex Johnson",
  },
} satisfies EmailModel<TicketReceivedContent>;

export default TicketReceivedEmail;
