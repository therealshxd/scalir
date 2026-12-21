// The seven bespoke pages, transcribed word for word from the old site
// (apps/image-optimiser/src/lib/{Home,Features,Roadmap,SelfHosting,Download,About,PrivacyPolicy}.svelte).
// Marked-up strings: **bold**, `code`, [label](url) (see richText.ts).
//
// Wording changes, each because the old sentence would be untrue on the new site (see the report):
//   a) Optimise button instructions: "files start as soon as they are added"
//   b) installing and offline use point to the full app at https://app.scalir.org/
import {
  appSection, code, downloadCards, factTable, faqSection, featureCards, formats,
  noteText, pageIntro, roadmapSection, steps, text, type Raw,
} from './blocks'
import { h3, p, rich, ul, ol } from './richText'

export const REPO = 'https://github.com/therealshxd/scalir'
const FULL_APP = '[app.scalir.org](https://app.scalir.org/)'

export const HOME_FAQ_KEYS = 'home'

const home = (): Raw[] => [
  pageIntro(
    'Free Bulk Image Compressor — Scalir',
    "Scalir is a free **bulk image compressor** and **image optimiser** — compress images online, resize and convert in bulk without uploading a thing. JPG, PNG, WebP, AVIF and more, no sign-up and completely private. It's a free image optimizer that runs entirely in your browser, so every image is processed on your own device.",
    { headingSize: 'large' },
    [['Compress images now', '/#tool'], ['See features', '/features', 'secondary']],
  ),
  steps({
    steps: [
      { title: 'Add your images', body: 'Drop in the images you want to compress, or choose a whole folder — JPG, PNG, WebP, AVIF, HEIC, GIF, TIFF or BMP.' },
      { title: 'Pick a preset or tweak', body: 'Start from a preset like Tiny or Web optimized, then fine-tune size, quality and output format if you need to.' },
      { title: 'Compress', body: 'Files start as soon as you add them — everything runs locally on your device across all your CPU cores. Nothing is uploaded.' },
      { title: 'Save your files', body: 'Download them all as a .zip, or save straight to a folder on your computer.' },
    ],
  }),
  text({
    heading: 'Compress & resize your images',
    body: rich(p('Resize over 2000px · compress under 1\u00a0MB · saved with a scaled_ prefix')),
  }),
  appSection({ rememberSettings: true }),
  text({
    heading: 'Why Scalir is a private, in-browser image compressor',
    subheading: 'Compress images in your browser — nothing uploaded, nothing to install',
    body: rich(p('Same photo, a fraction of the size — compressed on your own device, nothing uploaded.')),
    image: 'before-after',
  }),
  text({
    body: rich(
      p("Most image tools upload your files to a server to process them. Scalir doesn't. It's a **private image compressor** that runs entirely in your browser — an image compressor with no upload step at all. You compress images in your browser, and your originals never leave your device."),
      p(`That local-first approach is also fast: with no upload or download round-trip, you can reduce image file size and shrink image size online the instant you drop files in — and the full app at ${FULL_APP} keeps working offline once loaded.`),
    ),
    image: 'private',
  }),
  featureCards({
    heading: 'A free image optimiser that respects your privacy',
    subheading: 'An online image optimiser for bulk compression, resizing and conversion — 100% in your browser',
    cards: [
      { title: 'Bulk image compression', body: 'Compress hundreds of images at once. Scalir uses all your CPU cores in parallel, so large batches finish fast — with no per-image limits when you self-host.' },
      { title: 'Smart resizing', body: 'Cap the longest side with high-quality Lanczos3 resampling, or [resize images online](/features) by exact width, height or percentage. Aspect ratio is always kept and images are never cropped or upscaled.' },
      { title: 'Modern formats — WebP & AVIF', body: 'Convert JPG and PNG to WebP or AVIF for the smallest possible web-ready files, or keep your original format. Bring in iPhone photos too and [convert HEIC to JPG](/features) or WebP — mix any inputs in one batch.' },
      { title: 'Private — nothing uploaded', body: 'Every image is decoded, resized and compressed on your own device. Nothing is ever uploaded, and EXIF/GPS metadata is stripped on export.' },
      { title: 'Free & open source', body: 'No accounts, no watermarks, no paywall. Scalir is MIT-licensed and you can [self-host it with Docker](/self-hosting) for unlimited use behind your firewall.' },
      { title: 'Works offline', body: `Install Scalir as a PWA at ${FULL_APP} or run the [desktop image compressor](/download) for Windows and Linux. Once loaded it works fully offline — fast image compression with no browser tab required.` },
    ],
  }),
  formats({
    heading: 'Supported formats',
    subheading: 'Bring almost anything in; export a clean, web-ready format',
    input: ['JPG / JPEG', 'PNG', 'WebP', 'AVIF', 'HEIC / HEIF', 'GIF', 'TIFF', 'BMP'],
    output: ['JPEG', 'PNG', 'WebP', 'AVIF', 'Auto or forced'],
    note: 'Animated GIFs use the first frame.',
  }),
  text({
    heading: 'Host it yourself',
    subheading: 'Private, self-hosted bulk image optimisation',
    body: rich(p('Scalir is completely free with no image limits. Self-host it with Docker in minutes to run bulk image compression internally, behind your firewall, or as part of your own pipeline — no external dependencies and no data ever leaving your network.')),
    buttons: [['Deploy with Docker', '/self-hosting']],
  }),
  text({
    heading: 'Local installation',
    subheading: 'Fast, offline image optimisation on your machine',
    body: rich(p('Prefer to keep everything local? Install the desktop app for Windows or Linux, or run it with Docker on your own machine. Scalir was built as a local-first tool for speed — optimise images offline, with no browser tab required.')),
    buttons: [['Setup locally', '/download']],
  }),
  faqSection('Frequently asked questions', [HOME_FAQ_KEYS], 'Quick answers about compressing images with Scalir', true),
  text({
    body: rich(p('[Compress images now](/#tool) · [Explore all features](/features)')),
  }),
]

const features = (): Raw[] => [
  pageIntro(
    'Scalir features — a free, private bulk image compressor',
    "Scalir is a **free, private, in-browser image optimiser**. Compress, resize and convert images in bulk — JPG, PNG, WebP, AVIF, HEIC and more — entirely on your own device. No uploads, no accounts, no server. Here's everything it can do, feature by feature.",
    {},
    [['Try Scalir', '/#tool'], ['See the roadmap', '/roadmap', 'secondary']],
  ),
  text({
    heading: 'Optimise images for web',
    subheading: 'Faster pages, smaller files — with client-side image compression',
    body: rich(p("Scalir helps you **optimise images for web** and **optimize images for a website** alike: compress, resize and convert in bulk so every asset loads fast. It's **client side image compression** — all the work happens in your browser, so there's no upload wait and your originals never leave your device.")),
    image: 'web-workflow',
  }),
  text({
    heading: 'Bulk image compression',
    subheading: 'Compress hundreds of images at once — fast, and in parallel',
    body: rich(
      p("Drop in a whole folder and Scalir compresses every image at once. Heavy decode and encode work runs in a pool of Web Workers spread across all your CPU cores, so large batches finish quickly without ever freezing the page. It's built for real bulk image compression, not one file at a time."),
      ul([
        'Process an entire folder of images in a single pass.',
        'Parallel encoding across every CPU core for fast batches.',
        'No per-image limits when you self-host or run the desktop app.',
        'Download everything as a ZIP or save straight to a folder.',
      ]),
    ),
    buttons: [['Try Scalir', '/#tool']],
  }),
  text({
    heading: 'Smart resizing — a bulk image resizer',
    subheading: 'High-quality downscaling that never distorts your images',
    body: rich(
      p('Use Scalir as a **bulk image resizer**: resize images online in batches, rescale images online by percentage, or cap the longest side. High-quality **Lanczos3** downscaling means you **resize images without losing quality** — aspect ratio is always kept, and images are only ever downscaled, never upscaled.'),
      h3('A batch image resizer for a whole folder'),
      ul([
        'Resize multiple images at once, straight from a folder.',
        'Reduce image dimensions to a responsive width (640, 828, 1080, 1200 or 1920px).',
        'Downscale images online with no visible quality loss.',
        'Bulk resize photos by exact width, exact height or percentage scale.',
      ]),
    ),
    image: 'resize',
    buttons: [['Try Scalir', '/#tool']],
  }),
  text({
    heading: 'Target-size compression',
    subheading: 'Hit a file-size budget without wrecking quality',
    body: rich(
      p('Set a budget and Scalir will **compress an image to a specific size** — for example **compress an image under 1 MB** — using a quality binary-search that **compresses JPG without losing quality** you can see. Prefer lossless? You can **compress PNG online** too, or let Auto pick the smallest format for you.'),
      h3('Compress an image to a target size'),
      ul([
        'Set a max size in MB; Scalir compresses just enough to fit under it.',
        'Compress an image to a target size without visibly wrecking quality.',
        'Compress JPG without losing quality, or compress PNG online instead.',
        'A quality floor protects images from over-compression; tiny files are copied through untouched.',
      ]),
    ),
    buttons: [['Try Scalir', '/#tool']],
  }),
  factTable({
    heading: 'Which preset for which task?',
    subheading: 'Pick a starting point, then fine-tune if you need to',
    columns: ['Task', 'Preset to use', 'Typical result'],
    rows: [
      ['Resize images online for a blog', 'Web optimized (1920px, WebP)', '~70% smaller'],
      ['Compress image under 1 MB', 'Web optimized / custom max-size', '≤ 1 MB'],
      ['Convert HEIC to JPG', 'High quality → JPEG', 'iPhone-ready JPG'],
      ['Bulk convert images to WebP', 'Tiny (WebP)', '~85% smaller'],
    ],
  }),
  text({
    heading: 'Before / after preview & per-image quality',
    subheading: 'See exactly what compression does — before you commit',
    body: rich(
      p('Preview any image before optimising the batch. A draggable before/after slider wipes between the original and the optimised result, with zoom up to 200% so you can inspect compression artefacts up close. Not happy with one photo? Dial in its own quality and optimise just that image, or optimise the whole batch at your normal settings.'),
      ul([
        'Draggable before/after compare slider on every image.',
        'Zoom to 200% and pan to check fine detail and artefacts.',
        'Per-image quality slider re-encodes a single photo on the fly.',
        'Optimise one image on its own, or the whole batch together.',
      ]),
    ),
    buttons: [['Try Scalir', '/#tool']],
  }),
  text({
    heading: 'Modern formats — WebP & AVIF',
    subheading: 'Convert to the smallest web-ready formats',
    body: rich(
      p('**Convert JPG to WebP**, **convert PNG to WebP**, or **convert images to AVIF** for the smallest web-ready files. Scalir will **batch convert images** in one pass, and decodes iPhone photos so you can **convert HEIC to JPG** or WebP in seconds. In Auto mode it only switches format when it meaningfully shrinks the file, so you always get the smaller result without guessing.'),
      h3('Bulk convert images to WebP or AVIF'),
      ul([
        'Convert JPG to WebP or PNG to WebP, or export straight to AVIF.',
        'Bulk convert images to WebP across a whole folder in one pass.',
        'Auto mode converts to WebP only when it actually helps.',
        'Powered by the same jSquash/Squoosh WASM codecs, on-device.',
      ]),
    ),
    buttons: [['Try Scalir', '/#tool']],
  }),
  text({
    heading: 'Wide input support — HEIC, TIFF, GIF & BMP',
    subheading: 'Bring almost anything in, export a clean web format',
    body: rich(
      p('Mix any inputs in one batch. Scalir decodes iPhone **HEIC/HEIF** photos, print-handoff **TIFF** files, **GIF** and **BMP**, and re-exports them as a web-ready JPEG, PNG, WebP or AVIF — so you can convert HEIC to JPG or WebP in seconds, no app required.'),
      ul([
        'Inputs: JPG, PNG, WebP, AVIF, HEIC/HEIF, GIF, TIFF and BMP.',
        'Convert iPhone HEIC photos to JPG or WebP instantly.',
        'Legacy TIFF and BMP re-exported as modern web formats.',
        'Animated GIFs use the first frame.',
      ]),
    ),
    image: 'heic',
    buttons: [['Try Scalir', '/#tool']],
  }),
  text({
    heading: 'Presets, remembered settings & smart naming',
    subheading: 'Set it up once, reuse it every time',
    body: rich(
      p('Start from a built-in preset like Tiny or Web-optimized, or save your own with a title and description. Your last-used settings and custom presets persist between visits, and smart output naming adds prefixes, suffixes, lowercasing, slugifying and sequential numbering for clean, web-ready filenames.'),
      ul([
        'Built-in and custom presets, saved right in your browser.',
        'Settings are remembered between visits — no re-configuring.',
        'Prefix, suffix, lowercase, slugify and sequential numbering.',
        'Live filename preview as you type.',
      ]),
    ),
    buttons: [['Try Scalir', '/#tool']],
  }),
  text({
    heading: 'Private by design — nothing is uploaded',
    subheading: 'Your images never leave your device',
    body: rich(
      p("Every step — decode, resize, compress and convert — happens locally in your browser. Your images are never uploaded to any server, and EXIF/GPS metadata is stripped on re-encode while image orientation is preserved. It's image compression that respects your privacy by default."),
      ul([
        '100% client-side — no uploads, no accounts, no tracking of your files.',
        'EXIF/GPS metadata stripped on export; orientation kept correct.',
        'Works the same offline as online — your data stays with you.',
      ]),
    ),
    buttons: [['Try Scalir', '/#tool']],
  }),
  text({
    heading: 'Easy output & offline use',
    subheading: 'Get your files out however you like',
    body: rich(
      p(`Download your whole batch as a ZIP, or save straight to a folder on your computer with the File System Access API. Install Scalir as an offline **PWA** from ${FULL_APP}, or run the native desktop app for Windows and Linux — once loaded it works fully offline, with no browser tab required.`),
      ul([
        'Download all as a ZIP, or save directly to a folder.',
        `Installable PWA at ${FULL_APP} that works offline after the first load.`,
        'Native desktop apps for Windows and Linux.',
        'Self-host with Docker for unlimited internal use.',
      ]),
    ),
    buttons: [['Try Scalir', '/#tool'], ['Self-host with Docker', '/self-hosting', 'secondary']],
  }),
  formats({
    heading: 'Supported formats',
    subheading: 'Mix any inputs in one batch; export a clean, web-ready format',
    input: ['JPG / JPEG', 'PNG', 'WebP', 'AVIF', 'HEIC / HEIF', 'GIF', 'TIFF', 'BMP'],
    output: ['JPEG', 'PNG', 'WebP', 'AVIF', 'Auto or forced'],
  }),
  faqSection('Features FAQ', ['features'], 'Resizing, target-size compression and format conversion, answered'),
  text({
    heading: 'Built with',
    subheading: 'Open-source, standards-based and 100% client-side',
    body: rich(
      ul([
        '**Svelte 5 + Vite** — fast, lightweight front end.',
        '**jSquash WebAssembly codecs** — MozJPEG, libwebp, libpng and libavif: the same codecs behind Squoosh, compiled to WASM.',
        '**libheif** for HEIC/HEIF and **UTIF** for TIFF; GIF & BMP decode natively in the browser.',
        '**Lanczos3 resampling** (`@jsquash/resize`) for high-quality downscaling.',
        '**Web Workers** — heavy encode/decode runs off the main thread, pooled across cores.',
        `**PWA** (vite-plugin-pwa), **File System Access API** and **JSZip** for output; **Tauri 2** for native desktop builds.`,
        `**MIT licensed** — [source on GitHub](${REPO}).`,
      ]),
    ),
    buttons: [['Try Scalir', '/#tool'], ["See what's next", '/roadmap', 'secondary']],
  }),
  noteText('**Nothing leaves your device.** Every step happens locally in your browser — your images are never uploaded.'),
]

const roadmap = (): Raw[] => [
  pageIntro(
    'Roadmap',
    'Where Scalir is headed. Everything below runs the same way Scalir always has — **free, private, and 100% in your browser**: no uploads, no accounts, no server doing the work.',
  ),
  noteText(
    `This is a living plan — order and scope can shift based on feedback. Got an idea or a format you need? [Suggest a feature](${REPO}/issues/new/choose). You can also read this [on GitHub](${REPO}/blob/main/ROADMAP.md). Want to try things before they ship? Preview the latest [work-in-progress build](https://scalir.shad.digital) at scalir.shad.digital.`,
  ),
  roadmapSection(),
  noteText("**Privacy, by design.** Because Scalir re-encodes from raw pixels, metadata like EXIF and GPS is stripped automatically on export — and that stays true for every feature on this roadmap."),
  text({
    body: rich(p(`Want something that isn't here? [Suggest a feature](${REPO}/issues/new/choose). [← Back to the tool](/)`)),
  }),
]

const selfHosting = (): Raw[] => [
  pageIntro(
    'Self-hosted image compressor — run Scalir with Docker',
    'Run your own **self-hosted image compressor** with Docker — a private, **self-hosted image optimiser** behind your firewall, with no per-image limits and no data leaving your network. Pick the deployment method that suits your setup.',
  ),
  noteText('**Two Dockerfiles:** `Dockerfile` builds the **tool only** (what most self-hosters want), and `Dockerfile.landing` builds the **full site** (this landing page + the tool). When a deployment panel asks for a Dockerfile path, pick the one you want.'),
  text({
    heading: 'Option A — Docker Compose',
    badge: 'Recommended',
    image: 'self-hosted',
    body: rich(p('The quickest way to run Scalir as a **Docker image compressor**: clone the repo and bring up the `scalir` service (the tool). Nginx serves it on port\u00a08080 — point your reverse proxy at that.')),
  }),
  code({
    code: `# 1. Clone\ngit clone ${REPO}\ncd scalir\n\n# 2. Start the tool (builds the image on first run, ~60 s)\ndocker compose up -d scalir\n\n# Tool is now running at http://localhost:8080`,
  }),
  text({
    body: rich(
      p('The compose file also defines a `scalir-landing` service (port\u00a08081) that serves the full site. Run `docker compose up -d scalir-landing` for that, or omit the service name to start both.'),
      p('To update to a newer version, pull the latest code and rebuild:'),
    ),
  }),
  code({ code: 'git pull\ndocker compose up -d --build' }),
  text({
    body: rich(
      p('To run on a different port, edit `docker-compose.yml` and change `"8080:80"` to your preferred port before starting.'),
    ),
    buttons: [['View on GitHub', REPO, 'secondary']],
  }),
  text({
    heading: 'Option B — Dokploy, Coolify & similar panels',
    body: rich(
      p('If you manage your server with a Docker-based deployment panel, Scalir works out of the box since it ships a `Dockerfile`. The steps below are for [Dokploy](https://dokploy.com) but are nearly identical for [Coolify](https://coolify.io), Caprover, and others — just look for "new app from Git".'),
      p('**Steps (Dokploy)**'),
      ol([
        'In your Dokploy dashboard → **Create Project** → **Create Service → Application** (not Compose).',
        'Under **Provider**, connect GitHub and select the repo (or paste the public repo URL), branch `main`.',
        'Set **Build Type** to *Dockerfile*. Note this is a **separate card below the Git source section** — not inside the GitHub tab. Then set the **Docker File** path to `Dockerfile` for the tool (use `Dockerfile.landing` for the full site).',
        'Set **Container port** to `80`.',
        'Add a domain under the **Domains** tab and enable HTTPS.',
        'Hit **Deploy**. Dokploy builds the image and starts the container.',
      ]),
      p('**Updating manually:** after new commits land on `main`, hit **Redeploy** in the dashboard — Dokploy pulls the latest commit and rebuilds the image. Note that tracking is by **branch**, not git tags.'),
      p('**Auto-deploy on push (optional)**'),
      p('To rebuild automatically on every push to `main`, set up a webhook one of two ways:'),
      ol([
        '**GitHub App (cleanest):** Dokploy → **Settings → Git → GitHub** → install the GitHub App and grant it access to your repo. Then open the app → **Provider**, confirm branch `main`, and toggle **Auto Deploy → On**. Dokploy creates and manages the webhook for you — nothing to do on the GitHub side.',
        '**Manual webhook:** on the app, toggle **Auto Deploy → On** and copy the **Webhook URL** it shows. In GitHub → repo **Settings → Webhooks → Add webhook**, paste it as the Payload URL, set Content type to `application/json`, choose *Just the push event*, and save.',
      ]),
      p("Verify with a test push: the GitHub webhook's **Recent Deliveries** should show a `200`, and a new build should appear under the app's **Deployments** tab."),
      p('**After any deploy:** hard-refresh the site (Ctrl/Cmd-Shift-R). Scalir is a PWA, so the service worker can serve cached assets until it updates.'),
      p('**Coolify:** same flow — New Resource → Public Repository → paste the repo URL → Build Pack: *Dockerfile* → Dockerfile location `Dockerfile` (or `Dockerfile.landing`) → set port to `80` → Deploy.'),
    ),
  }),
  text({
    heading: 'Option C — Manual build',
    body: rich(
      p('Build the static files yourself and serve them from any host — nginx, Caddy, Apache, Netlify, Cloudflare Pages, etc.'),
      p('**Requirements:** Node.js 20+'),
    ),
  }),
  code({
    code: `# 1. Clone and install\ngit clone ${REPO}\ncd scalir\nnpm install\n\n# 2. Build the standalone app\nnpm run build:app\n# Output: dist-app/\n\n# 3. Serve with any static server, e.g.:\nnpx serve dist-app`,
  }),
  text({
    body: rich(
      p("Copy `dist-app/` to your web server's document root. No server-side logic needed — it's a fully static site."),
      p('**nginx example** — minimal config to serve from `/opt/scalir`:'),
    ),
  }),
  code({
    code: 'server {\n    listen 80;\n    root /opt/scalir;\n    index index.html;\n\n    location / {\n        try_files $uri $uri/ /index.html;\n    }\n}',
  }),
  faqSection('Self-hosting FAQ', ['self-hosting']),
  text({ body: rich(p('If Scalir is useful to you, a short mention anywhere you like is all I ask. [← Back to the tool](/)')) }),
]

const download = (): Raw[] => [
  pageIntro(
    'Download the Scalir desktop image compressor',
    'Install Scalir as a **desktop image compressor** for Windows and Linux — a fully **offline image compressor** that never sends your files anywhere. No internet is required after setup and no data leaves your device. Docker also works on any platform, and on macOS the [free web version](/) runs the full tool right in your browser.',
  ),
  downloadCards({
    cards: [
      { platform: 'Windows', label: 'Image compressor for Windows', filePattern: '.msi / .exe · Windows 10/11', url: `${REPO}/releases/latest` },
      { platform: 'Linux', label: 'Image compressor for Linux', filePattern: '.AppImage · .deb · .rpm', url: `${REPO}/releases/latest` },
    ],
  }),
  noteText("On first launch, Windows may show a SmartScreen “unknown publisher” prompt because the installer isn't code-signed yet. Click **More info → Run anyway** to continue — the app is open source and runs entirely offline."),
  text({
    heading: 'Run locally with Docker',
    badge: 'Available now',
    image: 'desktop',
    body: rich(
      p("The quickest way to run Scalir on your machine today. You'll need [Docker Desktop](https://docs.docker.com/get-docker/) installed (Windows, macOS, or Linux)."),
      p('**Option 1 — Clone and run with Docker Compose**'),
    ),
  }),
  code({
    code: `# Clone the repo\ngit clone ${REPO}\ncd scalir\n\n# Build and start (first run takes ~60 s)\ndocker compose up -d\n\n# Open in your browser:\n# http://localhost:8080`,
  }),
  text({
    body: rich(
      p('**Option 2 — Single docker run command**'),
      p("If you don't want to clone the repo, build the image from the remote Dockerfile directly:"),
    ),
  }),
  code({
    code: `# Build the image\ndocker build ${REPO}#main -t scalir\n\n# Run it\ndocker run -d -p 8080:80 --name scalir scalir\n\n# Open in your browser:\n# http://localhost:8080`,
  }),
  text({ body: rich(p('**Stopping and starting**')) }),
  code({
    code: '# Stop\ndocker compose stop        # if using Compose\ndocker stop scalir         # if using docker run\n\n# Start again\ndocker compose start\ndocker start scalir\n\n# Remove completely\ndocker compose down\ndocker rm -f scalir && docker rmi scalir',
  }),
  faqSection('Desktop & offline FAQ', ['download']),
  text({ body: rich(p('[← Back to the tool](/)')) }),
]

const about = (): Raw[] => [
  pageIntro('About Scalir', 'The story behind the tool, how to support it, and the (very short) rules.'),
  text({
    heading: 'Why did you build this?',
    subheading: "I'm tired of paying for tools, so I thought I'd build my own.",
    body: rich(
      p('I got tired of looking for tools that should be free asking me for account signups or payment to continue, so I built my own. I built this tool for myself and use it every day across client work. I use it to optimise images before uploading to WordPress sites, which reduces server overheads from plugins like Smush and the cost of services like Smush.'),
      p('This works locally, on your own computer. No files are stored or kept on my side — they are just processed by the tool. Once done, you get a zip file with your scaled images. The tool also gives you a good estimate of total space saved per run.'),
    ),
  }),
  text({
    heading: 'Donate if you love it!',
    subheading: 'I built this for free, and expect nothing in return.',
    body: rich(
      p("However, as you know, things cost money to host. I'd like to maintain this project and expand on it over time based on user feedback — ideally creating a suite of applications for simple tasks that should be free, not restricted to accounts and fees. I believe in the **free and open-source web**. If you do too, help a brother out with hosting costs."),
    ),
    buttons: [['Donate via PayPal', 'https://www.paypal.com/ncp/payment/5ZZUTJ98X9E78']],
  }),
  text({
    heading: 'Report bugs and issues',
    subheading: "Tell me if there's something wrong!",
    body: rich(p(`This tool was built with the help of Claude AI. It is not an AI tool, nor does it need to be. It's a simple processor for images — does what it says on the tin: compression for the web. If you find any bugs, please report them on the [GitHub repo](${REPO}) or drop me a message at [hello@shad.digital](mailto:hello@shad.digital) and I'll review what's going wrong!`)),
  }),
  text({
    heading: 'Terms & Conditions',
    subheading: 'Simple. Just use the tool, and maybe mention me on Reddit.',
    body: rich(p(`I'm not asking for much here. Use the tool; if it's helpful, share it with friends and family, or post it on your social media or Reddit. I don't want to be paid for this — I just want people to stop thinking everything needs to be about money. It's under the [MIT license](${REPO}/blob/main/LICENSE), so whatever that says, just obey those rules and we're all good, homie.`)),
  }),
  text({
    body: rich(p('[← Back to the tool](/)')),
    buttons: [['Try Scalir', '/'], ['See features', '/features', 'secondary']],
  }),
]

const privacy = (): Raw[] => [
  pageIntro('Privacy Policy', 'Short version: your images never leave your device, and the little bit of usage data we collect is anonymous and cookieless.'),
  text({
    heading: 'Your images never leave your device',
    subheading: 'Everything happens in your browser.',
    body: rich(p("Scalir compresses, resizes and converts your images entirely on your own computer. Your files are **never uploaded** to a server, never stored by us, and never seen by anyone but you. When a run finishes you get a ZIP back — that's the whole story.")),
  }),
  text({
    heading: 'Analytics we use',
    subheading: 'Self-hosted, cookieless, no personal data.',
    body: rich(
      p("To understand how the site is used, we run our own instance of [Umami](https://umami.is) at **analytics.scalir.org**. It's a privacy-first analytics tool: it uses **no cookies**, collects **no personal data**, and does **no cross-site tracking**. It also **honours your browser's “Do Not Track” setting** — if that's on, you're not counted at all."),
      p('Analytics only runs on the public website (scalir.org and its preview host). The **desktop app and self-hosted copies collect nothing whatsoever**.'),
    ),
  }),
  text({
    heading: 'Search performance monitoring',
    subheading: 'Domain-level, via Google Search Console — no scripts on the site.',
    body: rich(p("To see how Scalir performs in Google Search — which pages get shown, how often they're clicked, and their average ranking — we use [Google Search Console](https://search.google.com/search-console/about). This works at the **domain level** through site verification: **no Google scripts, tags or cookies are added to the site**, and nothing runs in your browser. Search Console only reports on data Google already holds as a search engine — aggregate, anonymised search queries and impressions — and it never sees your images or anything you do inside the tool.")),
  }),
  text({
    heading: 'What we collect',
    subheading: 'Aggregate, anonymous usage — nothing that identifies you.',
    body: rich(p('In aggregate, Umami records: which pages are viewed, the referring site, an approximate country (worked out from your IP address, which is **not stored**), and your browser, operating system and device type. On top of that we log a few anonymous events so we can improve the tool: how far down a page people scroll, when a batch is optimised, and the **number** of images added in a batch.')),
  }),
  text({
    heading: 'What we never collect',
    subheading: 'The important part.',
    body: rich(p('We never collect your images or their filenames — only a plain count of how many were added. There are no accounts, no cookies and no advertising trackers, and we never sell or share any data with third parties.')),
  }),
  text({
    heading: 'Questions?',
    subheading: 'Happy to help.',
    body: rich(p(`Ask away at [hello@shad.digital](mailto:hello@shad.digital) or open an issue on the [GitHub repo](${REPO}). Scalir is open source, so you can read exactly what it does for yourself.`)),
  }),
  text({ body: rich(p('[← Back to the tool](/)')) }),
]

export const BESPOKE: Record<string, { slug: string; layout: () => Raw[] }> = {
  '/': { slug: 'home', layout: home },
  '/features': { slug: 'features', layout: features },
  '/roadmap': { slug: 'roadmap', layout: roadmap },
  '/self-hosting': { slug: 'self-hosting', layout: selfHosting },
  '/download': { slug: 'download', layout: download },
  '/about': { slug: 'about', layout: about },
  '/privacy': { slug: 'privacy', layout: privacy },
}
