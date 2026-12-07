import { Column, Img, Row, Section, Text } from "react-email";

import { fullWidth, line } from "./email-ui";

// the code itself about 200px: the rest is the quiet zone in the image
export const qrcodeSize = 256;

/**
 * A ticket as a stub: who and when on top, then under a dashed tear line the
 * QR code on white, in dark mode too, because a scanner needs light around
 * the code.
 */
export const QrTicketCard = ({
  position,
  count,
  attendeeName,
  title,
  validity,
  qrSrc,
  displayId,
  className,
}: {
  /** 1-based, of `count` tickets in the email. */
  position: number;
  count: number;
  /** Without one, the ticket's `title` takes its place as the headline. */
  attendeeName?: string | null;
  title: string;
  /** The days it admits, like "13 Jun, 14 Jun". */
  validity?: string;
  /** The QR code image: `cid:` of the PNG attached to the email (`qr.ts`). */
  qrSrc: string;
  /** The ticket number printed under the code, for staff to type in. */
  displayId?: string;
  className?: string;
}) => {
  const name = attendeeName?.trim();
  // who it is for, else what it is: the title moves up, so it is not said twice
  const details = [name ? title : undefined, validity].filter(Boolean).join(" · ");

  return (
    <Row className={fullWidth}>
      <Column className={className}>
        <Section className={`${line} ${fullWidth} rounded-[16px] border`}>
          <Row className={fullWidth}>
            <Column className="mobile:px-4 px-6 pt-5 pb-4">
              <Row className={fullWidth}>
                <Column className="align-top text-[20px] leading-[26px] font-bold text-[#222222] dark:text-white">
                  {name || title}
                </Column>
                {count > 1
                  ? (
                    <Column
                      align="right"
                      className="w-[72px] text-right align-top text-[14px] leading-[26px] text-[#6a6a6a] dark:text-[#b0b0b0]"
                    >
                      {position} of {count}
                    </Column>
                  )
                  : null}
              </Row>
              {details
                ? (
                  <Text className="m-0 text-[16px] leading-[24px] text-[#222222] dark:text-[#e5e5e5]">
                    {details}
                  </Text>
                )
                : null}
            </Column>
          </Row>
          <Row className={fullWidth}>
            <Column
              align="center"
              className="mobile:px-4 rounded-b-[16px] bg-white px-6 py-3 text-center"
              // inline, not `border-dashed`: react-email resolves Tailwind's
              // border-style variable once per email, which would dash every line
              style={{ borderTop: "1px dashed #dddddd" }}
            >
              <Img
                src={qrSrc}
                alt={`QR code for ${displayId ? `ticket ${displayId}` : name || title}`}
                width={qrcodeSize}
                height={qrcodeSize}
                // shrinks with the stub on a phone narrower than the code
                className="mx-auto block h-auto max-w-full"
              />
              {displayId
                ? (
                  <Text className="m-0 mb-2 text-[14px] leading-[20px] text-[#6a6a6a]">
                    Ticket {displayId}
                  </Text>
                )
                : null}
            </Column>
          </Row>
        </Section>
      </Column>
    </Row>
  );
};
