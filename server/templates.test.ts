import { describe, expect, it } from "vitest";

import { congremBrand } from "../models/email";
import { emailTypes, renderTemplate, templates } from "./templates";

describe("templates", () => {
  it("maps the body cgm-api-supabase sends to the model", () => {
    const model = templates["order-confirmation"].toModel(
      {
        tenant: {
          name: "Kijult Weekend",
          logoUrl: "https://cdn.example.com/kijult.png",
          contact: "hello@kijult.com",
        },
        customer: { name: "Alex" },
        edition: { name: "Summer Fest" },
        order: { orderId: "682304", totalAmount: "$196" },
      },
      "alex@example.com",
    );

    expect(model).toEqual({
      brand: {
        name: "Kijult Weekend",
        logoUrl: "https://cdn.example.com/kijult.png",
        contact: "hello@kijult.com",
        url: undefined,
        socialNetworks: undefined,
      },
      recipient: { name: "Alex", email: "alex@example.com" },
      content: {
        edition: { name: "Summer Fest" },
        order: { orderId: "682304", totalAmount: "$196" },
      },
    });
  });

  it("falls back to congrem's brand and the older customerName", () => {
    const model = templates["ticket-delivery"].toModel(
      { customerName: "Sam" },
      "sam@example.com",
    );

    expect(model.brand).toBe(congremBrand);
    expect(model.recipient.name).toBe("Sam");
    expect(model.content.tickets).toEqual([]);
  });

  it("uses the tenant's colour", async () => {
    const email = await renderTemplate(
      "sign-in-code",
      { tenant: { name: "Kijult Weekend", theme: { brandColor: "#D7263D" } }, code: "305805" },
      "alex@example.com",
    );

    expect(email.html).toContain("background-color:#D7263D");
  });

  it("shows a ticket's name and days, or falls back to its validity", async () => {
    const ticket = (code: string, extra: object) => ({
      attendee_name: "Alex",
      attendee_email: "alex@example.com",
      code,
      ticket: {
        valid_from: "2026-06-13T10:00:00Z",
        valid_until: "2026-06-14T20:00:00Z",
        ...extra,
      },
    });
    const email = await renderTemplate(
      "ticket-delivery",
      {
        customer: { name: "Alex" },
        tickets: [
          ticket("TCK-1", { name: "Weekend pass", days: ["2026-06-14", "2026-06-13"] }),
          ticket("TCK-2", {}),
        ],
      },
      "alex@example.com",
    );

    expect(email.text).toContain("Weekend pass · 13\u00a0Jun, 14\u00a0Jun");
    expect(email.text).toContain("2 days · 13 – 14 Jun");
  });

  it("tells an attendee who their ticket is from", async () => {
    const ticket = {
      attendee_name: "Alex",
      attendee_email: "alex@example.com",
      code: "TCK-1",
      ticket: { valid_from: "2026-06-13T10:00:00Z", valid_until: "2026-06-14T20:00:00Z" },
    };
    const receive = (tickets: (typeof ticket)[], buyerName?: string, signInUrl?: string) =>
      renderTemplate(
        "ticket-received",
        { edition: { name: "Summer Fest" }, tickets, buyerName, signInUrl },
        "alex@example.com",
      );

    const one = await receive([ticket], "Sam Rivera");
    expect(one.subject).toBe("Sam Rivera got you a ticket for Summer Fest");
    expect(one.text).toContain("Sam Rivera got you a ticket for Summer Fest.");
    // the inbox's preview says the same as the subject
    expect(one.html).toContain('data-skip-in-text="true">Sam Rivera got you a ticket for Summer Fest<');
    expect(one.html).toContain("You&#x27;ve got a ticket</h1>");
    expect(one.html).not.toContain("Your tickets");
    expect(one.html).not.toContain("TCK-1");
    expect(one.attachments.map(({ contentId }) => contentId)).toEqual(["ticket-qr-1"]);

    const two = await receive([ticket, { ...ticket, code: "TCK-2" }], " ");
    expect(two.subject).toBe("Someone got you tickets for Summer Fest");
    expect(two.text).not.toContain("Sign in");

    const signInUrl = "https://fest.example.com/auth/sign-in";
    expect((await receive([ticket], "Sam", signInUrl)).html).toContain(`href="${signInUrl}"`);
  });

  it("attaches each ticket's QR code as an image, and keeps the code out of the HTML", async () => {
    const ticket = (code: string, displayId?: string) => ({
      attendee_name: "Alex",
      attendee_email: "alex@example.com",
      code,
      displayId,
      ticket: { valid_from: "2026-06-13T10:00:00Z", valid_until: "2026-06-14T20:00:00Z" },
    });
    const email = await renderTemplate(
      "ticket-delivery",
      { tickets: [ticket("secret-code-1", "8A1E7C30"), ticket("secret-code-2")] },
      "alex@example.com",
    );

    expect(email.attachments.map(({ filename, contentId }) => ({ filename, contentId }))).toEqual([
      { filename: "ticket-8A1E7C30.png", contentId: "ticket-qr-1" },
      { filename: "ticket-2.png", contentId: "ticket-qr-2" },
    ]);
    // a PNG's signature
    expect(email.attachments[0].content.subarray(1, 4).toString()).toBe("PNG");
    expect(email.html).toContain('src="cid:ticket-qr-1"');
    expect(email.html).toContain('src="cid:ticket-qr-2"');
    expect(email.html).not.toContain("secret-code");
    expect(email.html).not.toContain("qrserver");
    expect(email.text).toContain("Ticket 8A1E7C30");
  });

  it("shows an order's discount between the items and the total, only when there is one", async () => {
    const order = async (extra: object) =>
      (await renderTemplate(
        "order-confirmation",
        {
          order: {
            displayId: "A1B2C3",
            items: [{ name: "Weekend pass", quantity: 1, price: "€40.00" }],
            totalAmount: "€30.00",
            ...extra,
          },
        },
        "alex@example.com",
      )).text;

    const discounted = await order({ discount: "€10.00" });
    expect(discounted).toMatch(/Weekend pass × 1[\s\S]*Discount[\s\S]*\u2212€10\.00[\s\S]*Total/);
    expect(await order({})).not.toContain("Discount");
  });

  it("leads the discount, shipping and tax with the subtotal, so the rows add up", async () => {
    const order = async (extra: object) =>
      (await renderTemplate(
        "order-confirmation",
        { order: { items: [{ name: "Weekend pass", quantity: 1, price: "€40.00" }], subtotal: "€40.00", totalAmount: "€35.00", ...extra } },
        "alex@example.com",
      )).text;

    expect(await order({ discount: "€10.00", tax: "€5.00" }))
      .toMatch(/Subtotal[\s\S]*€40\.00[\s\S]*Discount[\s\S]*Tax[\s\S]*€5\.00[\s\S]*Total/);
    // without anything between the items and the total, the subtotal would only repeat them
    expect(await order({})).not.toContain("Subtotal");
  });

  it("links to the order when there is a link, and never prints undefined", async () => {
    const withLink = await renderTemplate(
      "order-confirmation",
      { order: { orderLink: "https://kijult.com/orders/1", totalAmount: "€40.00" } },
      "alex@example.com",
    );
    expect(withLink.html).toContain('href="https://kijult.com/orders/1"');
    expect(withLink.text).toContain("View your order");

    const refund = await renderTemplate("order-refunded", {}, "alex@example.com");
    const bare = await renderTemplate("order-confirmation", {}, "alex@example.com");
    for (const email of [withLink, refund, bare]) {
      expect(email.html).not.toContain("undefined");
      expect(email.subject).not.toContain("undefined");
    }
    expect(refund.subject).toBe("Your refund is on its way");
  });

  it("leads a ticket with its title when the attendee has no name", async () => {
    const ticket = (attendee_name: string | null) => ({
      attendee_name,
      attendee_email: "alex@example.com",
      code: "TCK-1",
      displayId: "8A1E7C30",
      ticket: {
        name: "Weekend pass",
        valid_from: "2026-06-13T10:00:00Z",
        valid_until: "2026-06-14T20:00:00Z",
      },
    });
    const text = async (attendee_name: string | null) =>
      (await renderTemplate("ticket-delivery", { tickets: [ticket(attendee_name)] }, "alex@example.com"))
        .text;

    // named: the name leads, and the title follows with the days
    expect(await text("Sam Rivera")).toMatch(/Sam Rivera[\s\S]*Weekend pass · 13 – 14 Jun/);
    // unnamed: the title leads and is not repeated, only the days follow
    for (const missing of [null, "", "   "]) {
      const unnamed = await text(missing);
      expect(unnamed.match(/Weekend pass/g)).toHaveLength(1);
      expect(unnamed).toContain("13 – 14 Jun");
    }
  });

  it("falls back to \"Ticket\" when a ticket has no name, no attendee and no usable dates", async () => {
    const email = await renderTemplate(
      "ticket-delivery",
      {
        tickets: [{
          attendee_name: null,
          attendee_email: "alex@example.com",
          code: "TCK-1",
          displayId: "8A1E7C30",
          ticket: { valid_from: "", valid_until: "" },
        }],
      },
      "alex@example.com",
    );

    expect(email.text).toContain("Ticket");
    expect(email.text).not.toMatch(/(^|\s)-(\s|$)/);
  });

  it("greets without a name when the name is only whitespace", async () => {
    const email = await renderTemplate(
      "sign-in-code",
      { customer: { name: "   " }, code: "305805" },
      "alex@example.com",
    );

    expect(email.text).toMatch(/^Hi,$/m);
  });

  it("shows the edition's dates as an interval, or its start alone", async () => {
    const dates = async (edition: object) =>
      (await renderTemplate("ticket-delivery", { edition }, "alex@example.com")).text;

    expect(await dates({ startsAt: "2026-06-13T10:00:00", endsAt: "2026-06-14T20:00:00" }))
      .toContain("13 – 14 Jun 2026");
    expect(await dates({ startsAt: "2026-05-30T10:00:00", endsAt: "2026-06-01T20:00:00" }))
      .toContain("30 May – 1 Jun 2026");
    expect(await dates({ startsAt: "2026-12-31T10:00:00", endsAt: "2027-01-01T20:00:00" }))
      .toContain("31 Dec 2026 – 1 Jan 2027");
    expect(await dates({ startsAt: "2026-06-13T10:00:00", endsAt: "2026-06-13T20:00:00" }))
      .toContain("13 Jun 2026");
    expect(await dates({ startsAt: "2026-06-13T10:00:00" })).toContain("13 Jun 2026");
  });

  it("shows the displayId, not the id, for orders, refunds and tickets", async () => {
    const id = "ord_0196a3c2-7b1e-7c40-9d2f-3a8e5b6c1d02";
    const order = await renderTemplate(
      "order-confirmation",
      { order: { orderId: id, displayId: "A1B2C3" } },
      "alex@example.com",
    );
    const refund = await renderTemplate(
      "order-refunded",
      { refund: { orderId: id, displayId: "A1B2C3", refundAmount: "€78.00" } },
      "alex@example.com",
    );
    const tickets = await renderTemplate(
      "ticket-delivery",
      {
        tickets: [{
          attendee_name: "Alex",
          attendee_email: "alex@example.com",
          code: "secret-qr-payload",
          displayId: "TCK-001",
          ticket: { valid_from: "2026-06-13T10:00:00Z", valid_until: "2026-06-13T20:00:00Z" },
        }],
      },
      "alex@example.com",
    );

    expect(order.text).toContain("#A1B2C3");
    expect(order.text).not.toContain(id);
    expect(refund.text).toContain("A1B2C3");
    expect(refund.text).not.toContain("0196A3C2");
    expect(tickets.text).toContain("TCK-001");
    expect(tickets.text).not.toContain("secret-qr-payload");
  });

  it("renders with the default subject", async () => {
    const email = await renderTemplate(
      "order-refunded",
      { customer: { name: "Alex" }, refund: { refundAmount: "$196.00" } },
      "alex@example.com",
    );

    expect(email.subject).toBe("Your refund of $196.00 is on its way");
    expect(email.text).toContain("Hi Alex,");
    expect(email.text).toContain("$196.00");
  });

  it("maps the auth emails cgm-api-supabase queues for the Send Email hook", async () => {
    const tenant = { name: "Kijult Weekend", contact: "hello@kijult.com" };

    const signIn = await renderTemplate(
      "sign-in-code",
      { tenant, customer: { name: "Alex" }, code: "305805" },
      "alex@example.com",
    );
    expect(signIn.subject).toBe("305805 is your Kijult Weekend sign-in code");
    expect(signIn.text).toContain("Hi Alex,");
    expect(signIn.text).toContain("Use this code to sign in to Kijult Weekend.");

    const reset = await renderTemplate(
      "password-reset",
      { tenant, resetUrl: "https://project-ref.supabase.co/auth/v1/verify?token=t&type=recovery" },
      "alex@example.com",
    );
    expect(reset.subject).toBe("Reset your Kijult Weekend password");
    expect(reset.text).toContain("https://project-ref.supabase.co/auth/v1/verify?token=t&type=recovery");
  });

  it("invites someone to the team, by name when there is an inviter", async () => {
    const signInUrl = "https://kijult.com/auth/sign-in?email=alex%40example.com&redirect=%2Fadmin";
    const invite = (invitation: object) =>
      renderTemplate(
        "team-invitation",
        { tenant: { name: "Kijult Weekend" }, invitation: { role: "staff", signInUrl, ...invitation } },
        "alex@example.com",
      );

    const staff = await invite({ inviterName: "Sam Rivera" });
    expect(staff.subject).toBe("You've been added to the Kijult Weekend team");
    expect(staff.text).toContain("Sam Rivera added you to the Kijult Weekend team as staff.");
    expect(staff.text).toContain("Sign in with alex@example.com.");
    expect(staff.html).toContain(`href="${signInUrl.replace("&", "&amp;")}"`);

    expect((await invite({ role: "admin" })).text)
      .toContain("You've been added to the Kijult Weekend team as an admin.");
    await expect(renderTemplate("team-invitation", {}, "alex@example.com")).rejects.toThrow("signInUrl");
  });

  it("refuses an auth email without its code or link", async () => {
    await expect(renderTemplate("sign-in-code", {}, "alex@example.com")).rejects.toThrow("code");
    await expect(renderTemplate("password-reset", {}, "alex@example.com")).rejects.toThrow("resetUrl");
  });

  it("gives the logo a height of 40 and a width of at most 200", async () => {
    const tenant = { name: "Kijult Weekend", logoUrl: "https://cdn.example.com/wide.png" };

    const email = await renderTemplate("sign-in-code", { tenant, code: "305805" }, "alex@example.com");

    expect(email.html).toMatch(/<img alt="Kijult Weekend" height="40"/);
    expect(email.html).toContain("height:40px;width:auto;max-width:200px");
  });

  it("puts padding and vertical margins on cells, and gives tables a CSS width", async () => {
    const ticket = {
      attendee_name: "Alex",
      attendee_email: "alex@example.com",
      code: "TCK-1",
      ticket: { valid_from: "2026-06-13T10:00:00Z", valid_until: "2026-06-13T20:00:00Z" },
    };
    const data = {
      edition: { name: "Summer Fest" },
      order: { items: [{ name: "Weekend pass", quantity: 1, price: "€30.00" }] },
      refund: { refundAmount: "€30.00" },
      tickets: [ticket],
      code: "305805",
      resetUrl: "https://example.com/reset",
      event: { title: "Catan Open", url: "https://example.com/events/catan-open" },
      session: {
        place: "Hall B",
        startsAt: "2026-06-14T15:00:00+01:00",
        previous: { place: "Hall A" },
      },
      invitation: { role: "staff" as const, signInUrl: "https://example.com/auth/sign-in" },
    };

    for (const type of emailTypes) {
      const { html } = await renderTemplate(type, data, "alex@example.com");
      expect(html, type).not.toMatch(/<table[^>]*style="[^"]*(padding|margin-top|margin-bottom)/);
      // Full width in CSS too (`fullWidth`): an app that drops the attribute
      // shrinks and centres the table. The first is <Body>'s, which takes no
      // style; the tables inside it stretch it. The <Container> keeps its
      // max-width instead of a min-width.
      for (const [table] of [...html.matchAll(/<table[^>]*width="100%"[^>]*>/g)].slice(1)) {
        expect(table, type).toMatch(/style="[^"]*width:100%/);
        if (!table.includes("max-width")) expect(table, type).toMatch(/style="[^"]*min-width:100%/);
      }
    }
  });

  it("names what changed in a session and shows what it was", async () => {
    const changed = (previous: object) =>
      renderTemplate(
        "event-changed",
        {
          event: { title: "Catan Open" },
          session: {
            label: "Round 1",
            place: "Hall B, table 4",
            startsAt: "2026-06-14T15:00:00+01:00",
            endsAt: "2026-06-14T18:00:00+01:00",
            previous,
          },
        },
        "alex@example.com",
      );

    const moved = await changed({
      place: "Hall A",
      startsAt: "2026-06-13T10:00:00+01:00",
      endsAt: "2026-06-13T13:00:00+01:00",
    });
    expect(moved.subject).toBe("New date and place for Catan Open");
    // in the convention's time, not converted to the server's
    expect(moved.text).toContain("Sunday 14 June, 15:00–\u206018:00");
    expect(moved.text).toContain("Was Saturday 13 June, 10:00–\u206013:00");
    expect(moved.text).toContain("Was Hall A");

    const later = await changed({ startsAt: "2026-06-14T10:00:00+01:00" });
    expect(later.subject).toBe("New time for Catan Open");
    expect(later.text).not.toContain("Was Hall");

    // an end added where there was none is a change of time
    expect((await changed({ endsAt: null })).text).toMatch(/^Was Sunday 14 June, 15:00$/m);

    expect((await changed({})).subject).toBe("Catan Open has been updated");
  });
});
