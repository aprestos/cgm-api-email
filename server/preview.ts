import { Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { html } from "hono/html";

import { emailTypes, isEmailType, renderPreview } from "./templates";

/** Pages that show every email with its sample data (`PreviewProps`), behind a password. */
export const preview = (password: string) =>
  new Hono()
    .use(basicAuth({ username: "congrem", password, realm: "Email preview" }))
    .use(async (c, next) => {
      await next();
      // Railway's CDN must not keep a page that needs a password
      c.header("Cache-Control", "no-store");
    })
    .get("/", async (c) => {
      const emails = await Promise.all(
        emailTypes.map(async (type) => ({ type, subject: (await renderPreview(type)).subject })),
      );
      return c.html(html`<!doctype html>
        <html lang="en">
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width">
            <title>Congrem emails</title>
            <style>
              body { margin: 24px; font: 16px/1.5 system-ui, sans-serif; color: #222; background: #eee; }
              section { margin-top: 48px; }
              h2 { margin: 0; font-size: 20px; }
              .sizes { display: flex; gap: 24px; align-items: start; overflow-x: auto; margin-top: 12px; }
              iframe { flex: none; height: 800px; border: 0; background: #fff; color-scheme: light; }
              :root:has(#dark:checked) iframe { color-scheme: dark; }
            </style>
          </head>
          <body>
            <h1>Congrem emails</h1>
            <label><input type="checkbox" id="dark"> Dark mode</label>
            <ul>
              ${emails.map(({ type }) => html`<li><a href="#${type}">${type}</a></li>`)}
            </ul>
            ${emails.map(({ type, subject }) => html`
              <section id="${type}">
                <h2><a href="/preview/${type}">${type}</a></h2>
                ${subject}
                <div class="sizes">
                  <iframe src="/preview/${type}" title="${type}, desktop" width="680" loading="lazy"></iframe>
                  <iframe src="/preview/${type}" title="${type}, phone" width="375" loading="lazy"></iframe>
                </div>
              </section>`)}
          </body>
        </html>`);
    })
    .get("/:type", async (c) => {
      const type = c.req.param("type");
      if (!isEmailType(type)) return c.notFound();
      return c.html((await renderPreview(type)).html);
    });
