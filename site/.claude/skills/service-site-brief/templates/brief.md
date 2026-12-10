# {{Client name}}: website brief

Prepared by Shad Digital, {{date}}. Status: draft / agreed with client on {{date}}

Sources: {{call notes of …, email of …, current site https://…}}

## 1. The business

| | |
|---|---|
| Trading name | |
| Legal name and company number | |
| Registered address | |
| Trade | {{e.g. commercial cleaning, security, plumbing}} |
| Based in | {{town or city}} |
| Areas covered | {{towns, counties, "UK-wide"}} |
| Founded | {{year, only if supplied}} |
| Domain | {{domain}} (registrar: {{…}}, who holds the login: {{…}}) |
| Email provider | {{Google Workspace / Microsoft 365 / other}}: needed to set up website email |

What makes them different, in their own words:
- 

Accreditations, memberships and insurance (only ones they hold, with logos supplied?):
- 

## 2. Who the site is for and what it must do

- **Customers:** {{who buys, e.g. facilities managers at offices in London}}
- **Main action:** {{call / send an enquiry / book a survey}}
- **Other actions:** {{apply for a job, download a brochure…}}
- **How enquiries are handled now:** {{who answers, how fast}}

## 3. Services

One page each.

| Service | One-line summary | Who it's for | What's included |
|---|---|---|---|
| | | | |

## 4. Pages

| Page | Needed? | Notes |
|---|---|---|
| Home | yes | |
| About (story, standards, team) | | |
| A page per service | yes | |
| Contact (departments, form, map of the area covered) | yes | |
| Careers (jobs and an application form with CV upload) | | |
| Blog / advice articles | | who writes them, how often |
| Case studies | | real (with permission) or illustrative |
| Privacy policy | yes | template provided, client checks it |
| Terms, other legal pages | | |
| Other | | |

## 5. Contact details by department

Each row becomes a contact card on the site. A blank phone or email simply doesn't show.

| Department | Phone | Email | What it's for |
|---|---|---|---|
| Enquiries | | | |
| | | | |

Main number for the header and the call button: {{…}}. Opening hours: {{…}}

## 6. Careers

- Hires through the website: {{yes / no}}
- Licence or qualification candidates need: {{e.g. SIA, Gas Safe, CSCS, none}}
  (licence types: {{…}})
- Who receives applications: {{email}}. Keep CVs for: {{6 months default}}

## 7. Trust and proof

- **Reviews:** {{genuine reviews supplied / Google Business Profile link / none yet, so the site shows an honest empty state}}
- **Case studies:** {{real, with permission / illustrative until real ones arrive}}
- **Team:** {{names, roles, photos or none}}
- **Clients and logos:** {{only with permission}}

## 8. Look and feel

- **Logo:** {{supplied as SVG/PNG / needs tidying / none}}
- **Colours:** {{brand colours or "from the logo"}}
- **Tone:** {{e.g. calm, professional, direct; formal or friendly}}
- **Sites they like** (and what they like about them):
- **Sites they don't like:**
- **Photos:** {{their own / stock / generated}}; {{people or no people}}
- **Competitors:**

## 9. Content

| Item | Who provides it | By when |
|---|---|---|
| Service descriptions | | |
| About story | | |
| Team bios and photos | | |
| FAQs (home page and each service) | | |
| Legal pages | | |

## 10. Search and AI visibility

- Search terms customers use: {{e.g. "office cleaning Croydon"}}
- Areas to rank in:
- Google Business Profile: {{exists, link / needs creating}}
- Social profiles:
- Analytics: {{GA4 with a cookie banner / Umami, no banner}}

## 11. Language

British English. {{Note any exception the client asks for.}}

## 12. Go-live (Shad sets these up at launch)

- DNS access for {{domain}} (website, email sending records)
- Website email (Resend, or SMTP on the client's mail host), spam protection (Turnstile or reCAPTCHA), analytics, Search Console
- Backups

## 13. Open questions

1. 

## 14. Build setup

```bash
node scripts/new-project.mjs --slug {{slug}} --name "{{Client name}}" --domain {{domain}} \
  --design {{lovable or figma}} --phone "{{main phone}}" --email {{enquiries email}} --locality "{{town}}" --legal-name "{{legal name}}"
```

`src/site.config.ts`: `careers.qualification` = {{licence config or null}};
`serviceCatalogueName` = "{{e.g. Cleaning services}}".
