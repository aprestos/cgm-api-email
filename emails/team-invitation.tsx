import { Column, Row } from "react-email";

import { EmailLayout } from "../components/email-layout";
import { EmailButton, fullWidth, Greeting, Paragraph, Strong } from "../components/email-ui";
import { congremBrand, type EmailModel } from "../models/email";

export interface TeamInvitationContent {
  role: "staff" | "admin";
  /** The convention's sign-in page, with the recipient's email filled in. */
  signInUrl: string;
  /** Who added them. */
  inviterName?: string;
}

/** Sent to someone an admin adds to a convention's team, whether or not they have an account. */
export const TeamInvitationEmail = ({
  brand,
  recipient,
  content: { role, signInUrl, inviterName },
}: EmailModel<TeamInvitationContent>) => (
  <EmailLayout
    preview={`Sign in to start working on ${brand.name}`}
    title={`Join the ${brand.name}\u00a0team`}
    brand={brand}
    footerText={`You're getting this because you were added to the ${brand.name} team.`}
  >
    <Greeting name={recipient.name} />
    <Paragraph>
      {inviterName ? `${inviterName} added you` : "You've been added"} to the{" "}
      {brand.name} team as <Strong>{role === "admin" ? "an admin" : "staff"}</Strong>.
    </Paragraph>
    <Paragraph className="mt-4">
      Sign in with <Strong>{recipient.email}</Strong>. We&apos;ll email you a
      code, so there&apos;s no password to set.
    </Paragraph>

    <Row className={fullWidth}>
      <Column className="pt-6">
        <EmailButton brand={brand} href={signInUrl}>Sign in</EmailButton>
      </Column>
    </Row>

    <Paragraph muted className="mt-6">
      If you weren&apos;t expecting this, you can ignore this email.
    </Paragraph>
  </EmailLayout>
);

TeamInvitationEmail.PreviewProps = {
  brand: congremBrand,
  recipient: { name: "Alexander", email: "alexander@example.com" },
  content: {
    role: "staff",
    signInUrl:
      "https://congrem.com/auth/sign-in?email=alexander%40example.com&redirect=%2Fadmin",
    inviterName: "Sam Rivera",
  },
} satisfies EmailModel<TeamInvitationContent>;

export default TeamInvitationEmail;
