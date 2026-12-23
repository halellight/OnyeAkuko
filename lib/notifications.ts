import { supabaseAdmin } from "./supabase"

/* -------------------------------------------------------------------------- */
/*  Brand constants                                                           */
/* -------------------------------------------------------------------------- */

const SITE_URL = "https://onyeakuko.online"
const LOGO_URL = `${SITE_URL}/Group728.png`
// Point this at your real unsubscribe page. The old template used "#".
const UNSUBSCRIBE_URL = `${SITE_URL}/unsubscribe`

// Every share message and the subject line start with this.
const BRAND_EMOJI = "🟠"

const ORANGE = "#E59A6A" // fills (buttons, rules)
const ORANGE_TEXT = "#C4622A" // orange text on white, darker so it stays readable

const SANS = "'Helvetica Neue',Helvetica,Arial,sans-serif"
const SERIF = "'Newsreader',Georgia,'Times New Roman',serif"

export interface DigestArticle {
  title: string
  source?: string
  category?: string
  description?: string
  link: string
  imageUrl?: string
}

/* -------------------------------------------------------------------------- */
/*  Sending                                                                   */
/* -------------------------------------------------------------------------- */

export async function sendEmailViaMailtrap(to: string, subject: string, htmlBody: string) {
  const MAILTRAP_API_KEY = process.env.MAILTRAP_API_KEY

  if (!MAILTRAP_API_KEY) {
    console.error("[Mailtrap] Configuration not complete: MAILTRAP_API_KEY missing")
    return false
  }

  try {
    const response = await fetch("https://send.api.mailtrap.io/api/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${MAILTRAP_API_KEY}`,
      },
      body: JSON.stringify({
        to: [{ email: to }],
        from: { email: "news@onyeakuko.online", name: "OnyeAkuko" },
        subject,
        html: htmlBody,
        category: "News Digest",
      }),
    })

    if (!response.ok) {
      const error = await response.text()
      console.error("[Mailtrap] Send failed:", error)
      return false
    }

    console.log(`[Mailtrap] Email sent successfully to ${to}`)
    return true
  } catch (error) {
    console.error("[Mailtrap] Error:", error)
    return false
  }
}

/* -------------------------------------------------------------------------- */
/*  Text helpers                                                              */
/* -------------------------------------------------------------------------- */

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

function codePoint(n: number): string {
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ""
}

/** Strips tags, decodes common entities so feed text is not double-escaped, trims. */
function clean(value: unknown): string {
  return String(value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&rsquo;|&lsquo;/g, "'")
    .replace(/&rdquo;|&ldquo;/g, '"')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => codePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => codePoint(parseInt(d, 10)))
    .replace(/\s+/g, " ")
    .trim()
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const lastSpace = cut.lastIndexOf(" ")
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:!-]+$/, "")}…`
}

function capitalize(text: string): string {
  const t = (text || "").trim().toLowerCase()
  return t.charAt(0).toUpperCase() + t.slice(1)
}

function validImage(article: DigestArticle): string | null {
  const url = article.imageUrl
  if (url && url !== "N/A" && url.startsWith("http") && !url.includes("default.jpg")) return url
  return null
}

function metaLine(article: DigestArticle): string {
  const source = clean(article.source)
  const category = clean(article.category)
  const parts: string[] = []
  if (source) parts.push(`<strong style="color:${ORANGE_TEXT};">${esc(source)}</strong>`)
  if (category) parts.push(esc(category))
  return parts.join(" &nbsp;in&nbsp; ")
}

/* -------------------------------------------------------------------------- */
/*  Sharing                                                                   */
/* -------------------------------------------------------------------------- */

function shareUrls(title: string, url: string) {
  const enc = encodeURIComponent
  const whatsappText = `${BRAND_EMOJI} ${title}\n${url}\n\nRead OnyeAkuko daily: ${SITE_URL}`
  return {
    whatsapp: `https://wa.me/?text=${enc(whatsappText)}`,
    x: `https://twitter.com/intent/tweet?text=${enc(`${BRAND_EMOJI} ${title} via OnyeAkuko`)}&url=${enc(url)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`,
    email: `mailto:?subject=${enc(`${BRAND_EMOJI} ${title}`)}&body=${enc(`${title}\n${url}\n\nvia OnyeAkuko: ${SITE_URL}`)}`,
  }
}

function shareRow(title: string, url: string, paddingTop: number): string {
  const s = shareUrls(title, url)
  const link = (label: string, href: string) =>
    `<a href="${esc(href)}" style="color:#555555;text-decoration:underline;">${label}</a>`
  const sep = `&nbsp;&nbsp;<span style="color:#cccccc;">|</span>&nbsp;&nbsp;`
  return `<div style="padding-top:${paddingTop}px;font-family:${SANS};font-size:12px;line-height:18px;color:#777777;">Share: &nbsp;${[
    link("WhatsApp", s.whatsapp),
    link("X", s.x),
    link("Facebook", s.facebook),
    link("Email", s.email),
  ].join(sep)}</div>`
}

/* -------------------------------------------------------------------------- */
/*  Subject line                                                              */
/* -------------------------------------------------------------------------- */

export function generateDigestSubject(articles: DigestArticle[], digestTime: string): string {
  const edition = capitalize(digestTime)
  const lead = articles?.[0]
  const leadTitle = lead ? truncate(clean(lead.title), 80) : ""
  return leadTitle
    ? `${BRAND_EMOJI} ${leadTitle} | ${edition} edition`
    : `${BRAND_EMOJI} Your ${edition.toLowerCase()} digest | OnyeAkuko`
}

/* -------------------------------------------------------------------------- */
/*  Email building blocks                                                     */
/* -------------------------------------------------------------------------- */

function leadBlock(article: DigestArticle): string {
  const title = clean(article.title)
  const summary = truncate(clean(article.description), 260)
  const image = validImage(article)

  const imageRow = image
    ? `
    <tr>
      <td class="pad" style="padding:32px 36px 0 36px;">
        <a href="${esc(article.link)}" style="text-decoration:none;">
          <img class="fluid-img" src="${esc(image)}" width="528" alt="${esc(title)}" style="display:block;width:100%;max-width:528px;height:auto;max-height:340px;object-fit:cover;background-color:#e9e6e0;">
        </a>
      </td>
    </tr>`
    : `
    <tr><td height="32" style="font-size:0;line-height:0;">&nbsp;</td></tr>`

  return `${imageRow}
    <tr>
      <td class="pad" style="padding:18px 36px 0 36px;font-family:${SANS};font-size:13px;line-height:18px;color:#777777;">
        ${metaLine(article)}
      </td>
    </tr>
    <tr>
      <td class="pad" style="padding:8px 36px 0 36px;">
        <h1 class="lead-title" style="margin:0;font-family:${SERIF};font-size:34px;line-height:38px;font-weight:700;letter-spacing:-0.9px;color:#000000;">
          <a href="${esc(article.link)}" style="color:#000000;text-decoration:none;">${esc(title)}</a>
        </h1>
      </td>
    </tr>
    ${summary
      ? `<tr>
      <td class="pad" style="padding:12px 36px 0 36px;font-family:${SERIF};font-size:18px;line-height:27px;color:#333333;">
        ${esc(summary)}
      </td>
    </tr>`
      : ""
    }
    <tr>
      <td class="pad" style="padding:22px 36px 0 36px;">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
          <tr>
            <td align="center" bgcolor="${ORANGE}" style="background-color:${ORANGE};border-radius:2px;">
              <a href="${esc(article.link)}" style="display:block;padding:15px 20px;font-family:${SANS};font-size:15px;line-height:18px;font-weight:bold;color:#000000;text-decoration:none;">Read the full story &nbsp;&rarr;</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td class="pad" style="padding:14px 36px 0 36px;">
        ${shareRow(title, article.link, 0)}
      </td>
    </tr>`
}

function storyRow(article: DigestArticle, index: number): string {
  const title = clean(article.title)
  const summary = truncate(clean(article.description), 150)
  const image = validImage(article)
  const number = String(index + 1).padStart(2, "0")

  // No article image: show the OnyeAkuko logo on black instead of a blank box.
  const thumb = image
    ? `<img class="thumb" src="${esc(image)}" width="96" height="96" alt="" style="display:block;width:96px;height:96px;object-fit:cover;background-color:#e9e6e0;">`
    : `<table role="presentation" class="thumb" width="96" height="96" border="0" cellspacing="0" cellpadding="0" style="width:96px;height:96px;">
         <tr><td align="center" valign="middle" bgcolor="#0d0d0d" width="96" height="96" style="background-color:#0d0d0d;">
           <img src="${LOGO_URL}" width="56" height="56" alt="" style="display:block;width:56px;height:56px;border-radius:50%;">
         </td></tr>
       </table>`

  return `
    <tr>
      <td class="pad" style="padding:0 36px;">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
          <tr>
            <td class="num" width="48" valign="top" style="padding:20px 0;font-family:${SERIF};font-size:30px;line-height:32px;font-weight:700;color:${ORANGE};">
              ${number}
            </td>
            <td valign="top" style="padding:20px 14px 20px 0;">
              <div style="font-family:${SANS};font-size:12px;line-height:16px;color:#777777;">
                ${metaLine(article)}
              </div>
              <h2 class="story-title" style="margin:6px 0 0 0;font-family:${SERIF};font-size:21px;line-height:26px;font-weight:700;letter-spacing:-0.4px;color:#000000;">
                <a href="${esc(article.link)}" style="color:#000000;text-decoration:none;">${esc(title)}</a>
              </h2>
              ${summary
      ? `<div style="padding-top:7px;font-family:${SERIF};font-size:16px;line-height:23px;color:#444444;">${esc(summary)}</div>`
      : ""
    }
              <div style="padding-top:10px;font-family:${SANS};font-size:13px;line-height:18px;font-weight:bold;">
                <a href="${esc(article.link)}" style="color:#000000;text-decoration:none;border-bottom:2px solid ${ORANGE};">Read more</a>
              </div>
              ${shareRow(title, article.link, 12)}
            </td>
            <td class="thumb-cell" width="96" valign="top" style="padding:20px 0;">
              ${thumb}
            </td>
          </tr>
          <tr><td colspan="3" height="1" bgcolor="#dcdcdc" style="background-color:#dcdcdc;font-size:0;line-height:0;">&nbsp;</td></tr>
        </table>
      </td>
    </tr>`
}

function editorialBlock(note: string): string {
  const paragraphs = esc(note.trim())
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px 0;">${p.replace(/\n/g, "<br>")}</p>`)
    .join("")

  return `
    <tr>
      <td class="pad" style="padding:28px 36px 0 36px;">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" bgcolor="#f7f2ea" style="background-color:#f7f2ea;">
          <tr>
            <td width="4" bgcolor="${ORANGE}" style="background-color:${ORANGE};font-size:0;line-height:0;">&nbsp;</td>
            <td style="padding:20px 22px 8px 22px;">
              <div style="padding-bottom:8px;font-family:${SANS};font-size:12px;line-height:16px;font-weight:bold;color:${ORANGE_TEXT};">From the editor</div>
              <div style="font-family:${SERIF};font-size:17px;line-height:26px;color:#222222;">${paragraphs}</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>`
}

function passItOnBlock(digestTime: string): string {
  const edition = capitalize(digestTime).toLowerCase()
  const title = `OnyeAkuko ${edition} edition: the day's top Nigerian stories`
  const enc = encodeURIComponent
  const whatsappText = `${BRAND_EMOJI} ${title}\n${SITE_URL}`
  const links = [
    ["X", `https://twitter.com/intent/tweet?text=${enc(`${BRAND_EMOJI} ${title}`)}&url=${enc(SITE_URL)}`],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${enc(SITE_URL)}`],
    ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${enc(SITE_URL)}`],
    ["Email", `mailto:?subject=${enc(`${BRAND_EMOJI} ${title}`)}&body=${enc(`${title}\n${SITE_URL}`)}`],
  ]
    .map(
      ([label, href]) =>
        `<a href="${esc(href)}" style="color:#000000;font-weight:bold;text-decoration:underline;">${label}</a>`,
    )
    .join("&nbsp;&nbsp;&nbsp;")

  return `
    <tr>
      <td class="pad" style="padding:44px 36px 0 36px;">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" bgcolor="#f7f2ea" style="background-color:#f7f2ea;">
          <tr>
            <td align="center" style="padding:28px 24px;">
              <div style="font-family:${SERIF};font-size:24px;line-height:28px;font-weight:700;letter-spacing:-0.5px;color:#000000;">Pass it on</div>
              <div style="padding-top:6px;font-family:${SERIF};font-size:16px;line-height:24px;color:#444444;">
                Know someone who should be reading this? Send them today's edition.
              </div>
              <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-top:18px;">
                <tr>
                  <td align="center" bgcolor="#000000" style="background-color:#000000;border-radius:2px;">
                    <a href="${esc(`https://wa.me/?text=${enc(whatsappText)}`)}" style="display:block;padding:14px 20px;font-family:${SANS};font-size:15px;line-height:18px;font-weight:bold;color:#ffffff;text-decoration:none;">Share on WhatsApp</a>
                  </td>
                </tr>
              </table>
              <div style="padding-top:14px;font-family:${SANS};font-size:13px;line-height:20px;">${links}</div>
              <div style="padding-top:14px;font-family:${SANS};font-size:12px;line-height:18px;color:#777777;">
                Was this forwarded to you? <a href="${SITE_URL}" style="color:#000000;font-weight:bold;text-decoration:underline;">Subscribe to OnyeAkuko</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>`
}

/* -------------------------------------------------------------------------- */
/*  Digest email                                                              */
/* -------------------------------------------------------------------------- */

export function generateDigestEmail(articles: DigestArticle[], digestTime: string, editorialNote?: string) {
  const picked = (articles || []).slice(0, 5)
  const [lead, ...rest] = picked
  const edition = `${capitalize(digestTime)} edition`

  const dateString = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  })

  const preheader = picked
    .slice(0, 2)
    .map((a) => truncate(clean(a.title), 90))
    .join(". ")
  const preheaderPad = "&#847;&zwnj;&nbsp;".repeat(30)

  const restHtml = rest.map((article, i) => storyRow(article, i)).join("")

  return `<!DOCTYPE html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>OnyeAkuko ${esc(edition.toLowerCase())}</title>
<!-- Newsreader loads in Apple Mail and iOS Mail. Gmail and Outlook fall back to Georgia. -->
<link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;0,6..72,700;1,6..72,400&display=swap" rel="stylesheet">
<style>
  body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
  table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; border-collapse: collapse; }
  img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
  body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #efece6; -webkit-font-smoothing: antialiased; }

  @media only screen and (max-width: 620px) {
    .wrap { width: 100% !important; }
    .pad { padding-left: 22px !important; padding-right: 22px !important; }
    .wordmark { font-size: 38px !important; line-height: 40px !important; }
    .lead-title { font-size: 28px !important; line-height: 33px !important; }
    .story-title { font-size: 19px !important; line-height: 24px !important; }
    .num { font-size: 24px !important; width: 34px !important; }
    .thumb { width: 78px !important; height: 78px !important; }
    .thumb-cell { width: 78px !important; }
    .fluid-img { width: 100% !important; height: auto !important; }
  }
</style>
</head>

<body style="margin:0;padding:0;background-color:#efece6;">

<!-- Hidden preheader: what Gmail shows next to the subject line -->
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">
  ${esc(preheader)}
  ${preheaderPad}
</div>

<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" bgcolor="#efece6" style="background-color:#efece6;">
<tr><td align="center" style="padding:24px 10px;">

  <!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
  <table role="presentation" class="wrap" width="600" border="0" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="width:600px;max-width:600px;background-color:#ffffff;">

    <!-- Utility row -->
    <tr>
      <td class="pad" style="padding:16px 36px 0 36px;">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
          <tr>
            <td style="font-family:${SANS};font-size:12px;line-height:16px;color:#777777;">${esc(edition)}</td>
            <td align="right" style="font-family:${SANS};font-size:12px;line-height:16px;">
              <a href="${SITE_URL}" style="color:#777777;text-decoration:underline;">Read on the web</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Masthead: logo, wordmark, orange rule, tagline -->
    <tr>
      <td class="pad" align="center" style="padding:22px 36px 0 36px;">
        <table role="presentation" border="0" cellspacing="0" cellpadding="0" align="center">
          <tr>
            <td width="72" height="72" bgcolor="#0d0d0d" style="width:72px;height:72px;background-color:#0d0d0d;border-radius:36px;">
              <img src="${LOGO_URL}" width="72" height="72" alt="OnyeAkuko" style="display:block;width:72px;height:72px;border-radius:36px;">
            </td>
          </tr>
        </table>
        <div class="wordmark" style="padding-top:16px;font-family:${SERIF};font-size:48px;line-height:50px;font-weight:700;letter-spacing:-1.8px;color:#000000;">OnyeAkuko</div>
        <table role="presentation" border="0" cellspacing="0" cellpadding="0" align="center" style="margin-top:10px;">
          <tr><td width="44" height="3" bgcolor="${ORANGE}" style="background-color:${ORANGE};font-size:0;line-height:0;">&nbsp;</td></tr>
        </table>
        <div style="padding-top:10px;font-family:${SERIF};font-style:italic;font-size:15px;line-height:20px;color:#555555;">Intelligence unfiltered. Daily.</div>
      </td>
    </tr>

    <!-- Dateline between a heavy and a light rule -->
    <tr>
      <td class="pad" style="padding:20px 36px 0 36px;">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
          <tr><td height="3" bgcolor="#000000" style="background-color:#000000;font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr><td height="3" style="font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr><td height="1" bgcolor="#000000" style="background-color:#000000;font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr>
            <td align="center" style="padding:9px 0;font-family:${SANS};font-size:12px;line-height:16px;letter-spacing:0.4px;color:#333333;">${esc(dateString)}</td>
          </tr>
          <tr><td height="1" bgcolor="#dcdcdc" style="background-color:#dcdcdc;font-size:0;line-height:0;">&nbsp;</td></tr>
        </table>
      </td>
    </tr>

    <!-- Today's focus -->
    <tr>
      <td class="pad" style="padding:28px 36px 0 36px;">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
          <tr>
            <td width="4" bgcolor="${ORANGE}" style="background-color:${ORANGE};font-size:0;line-height:0;">&nbsp;</td>
            <td style="padding:2px 0 2px 18px;">
              <div style="font-family:${SANS};font-size:12px;line-height:16px;font-weight:bold;color:${ORANGE_TEXT};">Today's focus</div>
              <div style="padding-top:6px;font-family:${SERIF};font-size:20px;line-height:28px;color:#000000;">Curated intelligence for the modern Nigerian observer.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    ${editorialNote && editorialNote.trim() ? editorialBlock(editorialNote) : ""}

    <!-- Lead story -->
    ${lead ? leadBlock(lead) : ""}

    ${rest.length > 0
      ? `<!-- Also today -->
    <tr>
      <td class="pad" style="padding:44px 36px 0 36px;">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
          <tr>
            <td style="padding-bottom:10px;font-family:${SANS};font-size:13px;line-height:16px;font-weight:bold;color:#000000;">Also today</td>
          </tr>
          <tr><td height="2" bgcolor="#000000" style="background-color:#000000;font-size:0;line-height:0;">&nbsp;</td></tr>
        </table>
      </td>
    </tr>
    ${restHtml}`
      : ""
    }

    <!-- Pass it on -->
    ${passItOnBlock(digestTime)}

    <tr><td height="44" style="font-size:0;line-height:0;">&nbsp;</td></tr>

    <!-- Footer -->
    <tr>
      <td bgcolor="#000000" class="pad" align="center" style="background-color:#000000;padding:36px 36px 32px 36px;">
        <table role="presentation" border="0" cellspacing="0" cellpadding="0" align="center">
          <tr>
            <td width="48" height="48" bgcolor="#0d0d0d" style="width:48px;height:48px;background-color:#0d0d0d;border-radius:24px;border:1px solid #333333;">
              <img src="${LOGO_URL}" width="48" height="48" alt="OnyeAkuko" style="display:block;width:48px;height:48px;border-radius:24px;">
            </td>
          </tr>
        </table>
        <div style="padding-top:14px;font-family:${SERIF};font-size:28px;line-height:30px;font-weight:700;letter-spacing:-0.8px;color:#ffffff;">OnyeAkuko</div>
        <table role="presentation" border="0" cellspacing="0" cellpadding="0" align="center" style="margin-top:8px;">
          <tr><td width="32" height="3" bgcolor="${ORANGE}" style="background-color:${ORANGE};font-size:0;line-height:0;">&nbsp;</td></tr>
        </table>
        <div style="padding-top:10px;font-family:${SERIF};font-style:italic;font-size:15px;line-height:20px;color:${ORANGE};">Intelligence unfiltered. Daily.</div>
        <div style="padding-top:20px;font-family:${SANS};font-size:13px;line-height:20px;">
          <a href="${SITE_URL}" style="color:#ffffff;font-weight:bold;text-decoration:underline;">Visit our website</a>
          &nbsp;&nbsp;&nbsp;
          <a href="${UNSUBSCRIBE_URL}" style="color:#999999;text-decoration:underline;">Unsubscribe</a>
        </div>
        <div style="padding-top:16px;font-family:${SANS};font-size:12px;line-height:18px;color:#888888;">&copy; ${new Date().getFullYear()} OnyeAkuko. All rights reserved.</div>
      </td>
    </tr>

  </table>
  <!--[if mso]></td></tr></table><![endif]-->

</td></tr>
</table>
</body>
</html>
`
}

/* -------------------------------------------------------------------------- */
/*  Digest sending                                                            */
/* -------------------------------------------------------------------------- */

export async function processDigestSending(options: {
  subscribers?: string[]
  articles: DigestArticle[]
  digestTime: string
  editorialNote?: string
}) {
  let { subscribers, articles, digestTime, editorialNote } = options

  if (!subscribers || subscribers.length === 0) {
    const column = digestTime?.toLowerCase().includes("morning") ? "morning_digest" : "evening_digest"
    const { data, error } = await supabaseAdmin.from("subscriptions").select("email").eq(column, true)

    if (error) {
      console.error("[Supabase] Failed to fetch subscribers:", error)
      throw new Error("Failed to fetch subscribers")
    }
    subscribers = data.map((s: { email: string }) => s.email)
  }

  if (!subscribers || subscribers.length === 0) {
    return { successful: 0, failed: 0, total: 0, message: "No subscribers found" }
  }

  const subject = generateDigestSubject(articles, digestTime)
  const htmlBody = generateDigestEmail(articles, digestTime, editorialNote)

  const results = await Promise.allSettled(
    subscribers.map((email: string) => sendEmailViaMailtrap(email, subject, htmlBody)),
  )

  const successful = results.filter((r) => r.status === "fulfilled" && r.value === true).length
  const failed = results.length - successful

  return { successful, failed, total: results.length }
}